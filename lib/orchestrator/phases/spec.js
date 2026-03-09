import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry } from '../../services/claude.js';
import {
  getVisionPath,
  getJourneysPath,
  getSteeringPath,
  getResearchFindingsPath,
  getSpecPath,
  getBuildDir,
  getBuildPlanPath,
  getScoresPath,
  getEvaluationPath,
  getDecisionPath,
  getTestDir,
  getUxrSynthesisPath,
  getUxrHistoryPath,
} from '../../state/paths.js';
import { info, error as logError } from '../../output/logger.js';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function runSpecWrite(root, state, config, options = {}) {
  const version = state.specVersion;

  await info(`Writing spec v${version}`);
  await mkdir(getBuildDir(root, version), { recursive: true });

  const vision = await loadFileContent(getVisionPath(root));
  const researchFindings = await loadFileContent(getResearchFindingsPath(root, version));
  const journeys = await loadFileContent(getJourneysPath(root));
  const steering = await loadFileContent(getSteeringPath(root));

  const prompt = await loadPrompt(root, 'spec-write.md', {
    vision,
    research_findings: researchFindings,
    journeys,
    steering,
    version: String(version),
  });

  const result = await runClaudeWithRetry(prompt, {
    cwd: root,
    verbose: options.verbose,
    dryRun: options.dryRun,
  });

  if (result.exitCode !== 0) {
    await logError(`Spec write failed (exit code ${result.exitCode})`);
    return false;
  }

  if (!options.dryRun && !existsSync(getSpecPath(root, version))) {
    await logError(`Spec write produced no spec file`);
    return false;
  }

  await info(`Spec v${version} written`);
  return true;
}

export async function runSpecEvolve(root, state, config, options = {}) {
  const version = state.specVersion;
  const prevVersion = version - 1;

  await info(`Evolving spec to v${version}`);
  await mkdir(getBuildDir(root, version), { recursive: true });

  const previousSpec = await loadFileContent(getSpecPath(root, prevVersion));
  const steering = await loadFileContent(getSteeringPath(root));

  // Load latest scores and evaluation from previous version
  const scores = await loadFileContent(getScoresPath(root, prevVersion, state.testRun));
  const evaluation = await loadFileContent(getEvaluationPath(root, prevVersion));
  const decision = await loadFileContent(getDecisionPath(root, prevVersion));

  // Load persona transcripts from previous version
  const personaTranscripts = await loadPersonaTranscripts(root, prevVersion, state.testRun);

  // Load UXR data
  const uxrSynthesis = await loadFileContent(getUxrSynthesisPath(root, state.uxrCycle));
  const uxrHistory = await loadFileContent(getUxrHistoryPath(root));

  // If this is a fork direction, append fork context
  let forkContext = '';
  if (options.forkDirection) {
    forkContext = `\n\n## Fork Direction\nYou are building fork variant. Focus on this approach:\n${options.forkDirection}`;
  }

  const prompt = await loadPrompt(root, 'spec-evolve.md', {
    previous_spec: previousSpec,
    scores,
    persona_transcripts: personaTranscripts,
    evaluation,
    decision,
    steering,
    uxr_synthesis: uxrSynthesis || '(No UXR synthesis yet)',
    uxr_history: uxrHistory || '(No UXR history yet)',
    version: String(version),
  }) + forkContext;

  const result = await runClaudeWithRetry(prompt, {
    cwd: root,
    verbose: options.verbose,
    dryRun: options.dryRun,
  });

  if (result.exitCode !== 0) {
    await logError(`Spec evolve failed (exit code ${result.exitCode})`);
    return false;
  }

  if (!options.dryRun && !existsSync(getSpecPath(root, version))) {
    await logError(`Spec evolve produced no spec file`);
    return false;
  }

  await info(`Spec v${version} evolved`);
  return true;
}

async function loadPersonaTranscripts(root, version, testRun) {
  const testDir = getTestDir(root, version, testRun);
  const transcripts = [];

  try {
    const journeyDirs = await readdir(testDir, { withFileTypes: true });
    for (const entry of journeyDirs) {
      if (!entry.isDirectory() || entry.name === 'screenshots') continue;

      const journeyDir = join(testDir, entry.name);
      const files = await readdir(journeyDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const content = await readFile(join(journeyDir, file), 'utf-8');
            transcripts.push(content);
          } catch {}
        }
      }
    }
  } catch {}

  return transcripts.join('\n\n---\n\n');
}
