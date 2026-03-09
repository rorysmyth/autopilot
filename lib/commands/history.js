import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readState } from '../state/index.js';
import {
  getAutopilotDir,
  getDecisionPath,
  getScoresPath,
  getUxrDir,
  getUxrSynthesisPath,
} from '../state/paths.js';
import { displayHistory } from '../output/display.js';

export async function history(root) {
  const state = await readState(root);
  const versions = [];

  for (let v = 1; v <= state.specVersion; v++) {
    const entry = {
      version: v,
      branch: `autopilot/v${v}`,
      shipped: false,
      paused: false,
      decision: null,
      overallAverage: undefined,
    };

    // Load decision
    const decisionPath = getDecisionPath(root, v);
    if (existsSync(decisionPath)) {
      try {
        const raw = await readFile(decisionPath, 'utf-8');
        const decision = JSON.parse(raw);
        entry.decision = decision.action;
        if (decision.action === 'ship') entry.shipped = true;
        if (decision.action === 'pause') entry.paused = true;
      } catch {}
    }

    // Load scores
    const scoresPath = getScoresPath(root, v, 1);
    if (existsSync(scoresPath)) {
      try {
        const raw = await readFile(scoresPath, 'utf-8');
        const scores = JSON.parse(raw);
        entry.overallAverage = scores.overallAverage;
      } catch {}
    }

    versions.push(entry);
  }

  // Load UXR cycle info
  const uxrCycles = [];
  const uxrCyclesDir = join(getUxrDir(root), 'cycles');
  if (existsSync(uxrCyclesDir)) {
    try {
      const cycleDirs = await readdir(uxrCyclesDir);
      for (const dir of cycleDirs.sort()) {
        const cycleNum = parseInt(dir.replace('cycle-', ''), 10);
        if (isNaN(cycleNum)) continue;

        const synthPath = getUxrSynthesisPath(root, cycleNum);
        let hasSynthesis = existsSync(synthPath);

        uxrCycles.push({
          cycle: cycleNum,
          hasSynthesis,
        });
      }
    } catch {}
  }

  displayHistory(root, versions, uxrCycles);
}
