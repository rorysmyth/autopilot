import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry, parseJsonSafe } from '../../services/claude.js';
import {
  getSpecPath,
  getSteeringPath,
  getBuildPlanPath,
  getBuildLogPath,
  getBuildStatusPath,
  getBuildDir,
} from '../../state/paths.js';
import { info, error as logError } from '../../output/logger.js';

export async function runBuild(root, state, config, options = {}) {
  const version = state.specVersion;

  await info(`Starting build phase (v${version})`);
  await mkdir(getBuildDir(root, version), { recursive: true });

  const planPath = getBuildPlanPath(root, version);
  if (!existsSync(planPath)) {
    await logError(`No build plan found at ${planPath}`);
    return false;
  }

  const planContent = await readFile(planPath, 'utf-8');
  const steps = parseBuildPlan(planContent);

  if (steps.length === 0) {
    await logError(`Build plan has no steps`);
    return false;
  }

  await info(`Build plan has ${steps.length} steps`);

  const spec = await loadFileContent(getSpecPath(root, version));
  const steering = await loadFileContent(getSteeringPath(root));

  // Execute each step
  for (let i = 0; i < steps.length; i++) {
    const stepNum = i + 1;
    await info(`Building step ${stepNum}/${steps.length}: ${steps[i].title}`);

    const buildLogSummary = await loadFileContent(getBuildLogPath(root, version));

    const prompt = await loadPrompt(root, 'build-step.md', {
      step_number: String(stepNum),
      total_steps: String(steps.length),
      spec,
      step_instructions: steps[i].content,
      build_log_summary: buildLogSummary || '(No previous steps completed)',
      steering,
      version: String(version),
    });

    const result = await runClaudeWithRetry(prompt, {
      cwd: root,
      verbose: options.verbose,
      dryRun: options.dryRun,
    });

    if (result.exitCode !== 0) {
      await logError(`Build step ${stepNum} failed (exit code ${result.exitCode})`);
      return false;
    }
  }

  // Run verification
  await info(`Verifying build v${version}`);
  const verifySuccess = await runBuildVerify(root, state, config, options);

  return verifySuccess;
}

async function runBuildVerify(root, state, config, options) {
  const version = state.specVersion;

  const prompt = await loadPrompt(root, 'build-verify.md', {
    test_command: config.testCommand,
    dev_command: config.devServer.startCommand,
    dev_url: config.devServer.url,
    version: String(version),
  });

  const result = await runClaudeWithRetry(prompt, {
    cwd: root,
    verbose: options.verbose,
    dryRun: options.dryRun,
  });

  if (options.dryRun) return true;

  // Check status.json
  const statusPath = getBuildStatusPath(root, version);
  if (!existsSync(statusPath)) {
    await logError(`Build verify produced no status.json`);
    return false;
  }

  try {
    const raw = await readFile(statusPath, 'utf-8');
    const status = parseJsonSafe(raw);
    if (!status) {
      await logError(`Failed to parse build status.json`);
      return false;
    }

    if (status.completed && status.devServerStarts) {
      await info(`Build v${version} verified successfully`);
      return true;
    }

    await logError(`Build v${version} verification failed: ${JSON.stringify(status.blockers || [])}`);
    return false;
  } catch (e) {
    await logError(`Error reading build status: ${e.message}`);
    return false;
  }
}

export function parseBuildPlan(content) {
  const steps = [];

  // Split by ## Step N or ### Step N headings
  const headingPattern = /^#{2,3}\s+Step\s+\d+[:\s]*(.*)/gm;
  const matches = [...content.matchAll(headingPattern)];

  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index;
      const end = i + 1 < matches.length ? matches[i + 1].index : content.length;
      const title = matches[i][1].trim();
      const sectionContent = content.slice(start, end).trim();
      steps.push({ title, content: sectionContent });
    }
    return steps;
  }

  // Fallback: split on top-level numbered items
  const lines = content.split('\n');
  let currentStep = null;

  for (const line of lines) {
    const numMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      if (currentStep) steps.push(currentStep);
      currentStep = { title: numMatch[2].trim(), content: line };
    } else if (currentStep) {
      currentStep.content += '\n' + line;
    }
  }
  if (currentStep) steps.push(currentStep);

  return steps;
}
