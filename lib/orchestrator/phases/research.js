import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry } from '../../services/claude.js';
import {
  getVisionPath,
  getPersonasPath,
  getJourneysPath,
  getSteeringPath,
  getResearchFindingsPath,
  getPersonaSessionsDir,
  getResearchDir,
  getUxrHistoryPath,
} from '../../state/paths.js';
import { info, error as logError } from '../../output/logger.js';

export async function runResearch(root, state, config, options = {}) {
  const version = state.specVersion;

  await info(`Starting research phase (v${version})`);

  // Ensure output directories exist
  await mkdir(getResearchDir(root, version), { recursive: true });
  await mkdir(getPersonaSessionsDir(root, version), { recursive: true });

  const vision = await loadFileContent(getVisionPath(root));
  const personas = await loadFileContent(getPersonasPath(root));
  const journeys = await loadFileContent(getJourneysPath(root));
  const steering = await loadFileContent(getSteeringPath(root));
  const uxrHistory = await loadFileContent(getUxrHistoryPath(root));

  const prompt = await loadPrompt(root, 'research.md', {
    vision,
    personas,
    journeys,
    steering,
    uxr_history: uxrHistory || '(No UXR history yet)',
    version: String(version),
  });

  const result = await runClaudeWithRetry(prompt, {
    cwd: root,
    verbose: options.verbose,
    dryRun: options.dryRun,
  });

  if (result.exitCode !== 0) {
    await logError(`Research phase failed (exit code ${result.exitCode})`);
    return false;
  }

  // Verify output
  const findingsPath = getResearchFindingsPath(root, version);
  if (!options.dryRun && !existsSync(findingsPath)) {
    await logError(`Research phase produced no findings.md`);
    // Retry with corrective prompt
    const retryPrompt = prompt + '\n\nIMPORTANT: You must write the file `.autopilot/research/v' + version + '/findings.md`. This file was not found after your last attempt.';
    const retry = await runClaudeWithRetry(retryPrompt, {
      cwd: root,
      verbose: options.verbose,
    });
    if (!existsSync(findingsPath)) {
      await logError(`Research phase still produced no findings.md after retry`);
      return false;
    }
  }

  await info(`Research phase complete (v${version})`);
  return true;
}
