import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { readState } from '../state/index.js';
import { getScoresPath, getFunctionalTestScoresPath, getUxrSessionsDir } from '../state/paths.js';
import { displayScores } from '../output/display.js';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseJsonSafe } from '../services/claude.js';

export async function scores(root, args) {
  const state = await readState(root);

  // Parse --version flag
  let version = state.specVersion;
  const vIdx = args.indexOf('--version');
  if (vIdx !== -1 && vIdx + 1 < args.length) {
    version = parseInt(args[vIdx + 1], 10);
  }

  // Load functional test results
  let functionalResults = null;
  for (let run = state.functionalTestRun; run >= 1; run--) {
    const path = getFunctionalTestScoresPath(root, version, run);
    if (existsSync(path)) {
      try {
        functionalResults = JSON.parse(await readFile(path, 'utf-8'));
        break;
      } catch {}
    }
  }

  // Load legacy scores
  let legacyScores = null;
  for (let run = state.testRun; run >= 1; run--) {
    const path = getScoresPath(root, version, run);
    if (existsSync(path)) {
      try {
        legacyScores = JSON.parse(await readFile(path, 'utf-8'));
        break;
      } catch {}
    }
  }

  // Load UXR satisfaction scores
  let uxrScores = null;
  if (state.uxrCycle > 0) {
    const sessionsDir = getUxrSessionsDir(root, state.uxrCycle);
    if (existsSync(sessionsDir)) {
      uxrScores = [];
      try {
        const files = (await readdir(sessionsDir)).filter((f) => f.endsWith('.json'));
        for (const file of files) {
          try {
            const raw = await readFile(join(sessionsDir, file), 'utf-8');
            const result = parseJsonSafe(raw);
            if (result?.satisfactionScore) {
              uxrScores.push({
                personaId: result.personaId,
                journeyId: result.journeyId,
                satisfaction: result.satisfactionScore,
                wouldUseAgain: result.wouldUseAgain,
              });
            }
          } catch {}
        }
      } catch {}
    }
  }

  displayScores(legacyScores, functionalResults, uxrScores);
}
