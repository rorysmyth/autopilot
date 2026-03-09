import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry, parseJsonSafe } from '../../services/claude.js';
import {
  getSteeringPath,
  getSpecPath,
  getScoresPath,
  getBuildLogPath,
  getEvalDir,
  getEvaluationPath,
  getDecisionPath,
  getTestDir,
  getUxrSynthesisPath,
  getUxrHistoryPath,
  getFunctionalTestScoresPath,
} from '../../state/paths.js';
import { info, error as logError } from '../../output/logger.js';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function runEvaluation(root, state, config, options = {}) {
  const version = state.specVersion;

  await info(`Starting evaluation phase (v${version})`);
  await mkdir(getEvalDir(root, version), { recursive: true });

  const steering = await loadFileContent(getSteeringPath(root));
  const currentSpec = await loadFileContent(getSpecPath(root, version));
  const buildLog = await loadFileContent(getBuildLogPath(root, version));

  // Load UXR synthesis + history (new in v2)
  const uxrSynthesis = await loadFileContent(getUxrSynthesisPath(root, state.uxrCycle));
  const uxrHistory = await loadFileContent(getUxrHistoryPath(root));

  // Load functional test results
  const functionalResults = await loadFileContent(
    getFunctionalTestScoresPath(root, version, state.functionalTestRun)
  );

  // Current scores (legacy format, still used for backwards compat)
  const currentScores = await loadFileContent(getScoresPath(root, version, state.testRun));

  // Previous scores (if exists)
  let previousScores = '';
  if (version > 1) {
    previousScores = await loadFileContent(getScoresPath(root, version - 1, 1));
  }

  const prompt = await loadPrompt(root, 'evaluate.md', {
    scores: currentScores || functionalResults || '(No test scores available)',
    previous_scores: previousScores || '(First version — no previous scores)',
    uxr_synthesis: uxrSynthesis || '(No UXR synthesis available)',
    uxr_history: uxrHistory || '(No UXR history)',
    functional_results: functionalResults || '(No functional test results)',
    current_spec: currentSpec,
    build_log: buildLog,
    steering,
    version: String(version),
  });

  const result = await runClaudeWithRetry(prompt, {
    cwd: root,
    verbose: options.verbose,
    dryRun: options.dryRun,
  });

  if (result.exitCode !== 0) {
    await logError(`Evaluation failed (exit code ${result.exitCode})`);
    return null;
  }

  if (options.dryRun) {
    return { action: 'iterate', rationale: 'dry run', specChanges: [] };
  }

  // Read decision
  const decisionPath = getDecisionPath(root, version);
  if (!existsSync(decisionPath)) {
    await logError(`Evaluation produced no decision.json`);
    return null;
  }

  try {
    const raw = await readFile(decisionPath, 'utf-8');
    const decision = parseJsonSafe(raw);
    if (!decision) {
      await logError(`Failed to parse decision.json`);
      return null;
    }

    await info(`Evaluation decision: ${decision.action} — ${decision.rationale}`);
    return decision;
  } catch (e) {
    await logError(`Error reading decision: ${e.message}`);
    return null;
  }
}
