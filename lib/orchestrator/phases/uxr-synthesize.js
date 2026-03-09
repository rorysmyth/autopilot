import { readFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry } from '../../services/claude.js';
import {
  getUxrSessionsDir,
  getUxrSynthesisPath,
  getUxrHistoryPath,
  getUxrCycleDir,
} from '../../state/paths.js';
import { info, error as logError } from '../../output/logger.js';
import { join } from 'node:path';

export async function runUxrSynthesis(root, state, config, options = {}) {
  const cycle = state.uxrCycle;

  await info(`Starting UXR synthesis phase (cycle ${cycle})`);

  const cycleDir = getUxrCycleDir(root, cycle);
  await mkdir(cycleDir, { recursive: true });

  // Load all session files from current cycle
  const sessionsDir = getUxrSessionsDir(root, cycle);
  const sessions = await loadSessionFiles(sessionsDir);

  if (sessions.narratives.length === 0 && !options.dryRun) {
    await logError('No UXR session files found');
    return false;
  }

  // Load UXR history
  const uxrHistory = await loadFileContent(getUxrHistoryPath(root));

  const prompt = await loadPrompt(root, 'uxr-synthesize.md', {
    cycle: String(cycle),
    session_narratives: sessions.narratives.join('\n\n---\n\n'),
    session_data: sessions.jsonData.join('\n\n'),
    uxr_history: uxrHistory || '(No previous UXR history)',
  });

  const result = await runClaudeWithRetry(prompt, {
    cwd: root,
    verbose: options.verbose,
    dryRun: options.dryRun,
  });

  if (result.exitCode !== 0) {
    await logError(`UXR synthesis failed (exit code ${result.exitCode})`);
    return false;
  }

  if (options.dryRun) {
    return true;
  }

  // Verify synthesis was written
  const synthesisPath = getUxrSynthesisPath(root, cycle);
  if (!existsSync(synthesisPath)) {
    await logError('UXR synthesis produced no synthesis.md');
    // Retry with corrective prompt
    const retryPrompt = prompt + `\n\nIMPORTANT: You must write the file .autopilot/uxr/cycles/cycle-${cycle}/synthesis.md. This file was not found after your last attempt.`;
    await runClaudeWithRetry(retryPrompt, {
      cwd: root,
      verbose: options.verbose,
    });

    if (!existsSync(synthesisPath)) {
      await logError('UXR synthesis still produced no synthesis.md after retry');
      return false;
    }
  }

  await info(`UXR synthesis complete (cycle ${cycle})`);
  return true;
}

async function loadSessionFiles(sessionsDir) {
  const narratives = [];
  const jsonData = [];

  try {
    const files = await readdir(sessionsDir);

    for (const file of files) {
      const filePath = join(sessionsDir, file);
      try {
        const content = await readFile(filePath, 'utf-8');
        if (file.endsWith('.md')) {
          narratives.push(content);
        } else if (file.endsWith('.json')) {
          jsonData.push(content);
        }
      } catch {}
    }
  } catch {}

  return { narratives, jsonData };
}
