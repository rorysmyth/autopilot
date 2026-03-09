import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { readState } from '../state/index.js';
import { readConfig } from '../state/config.js';
import {
  getSteeringPath,
  getScoresPath,
  getAutopilotDir,
  getActiveBriefPath,
  getFunctionalTestScoresPath,
} from '../state/paths.js';
import { displayStatus } from '../output/display.js';
import { readPid, isProcessRunning } from '../services/process.js';

export async function status(root) {
  if (!existsSync(getAutopilotDir(root))) {
    console.log('No .autopilot/ directory found. Run `autopilot init` first.');
    return;
  }

  const state = await readState(root);

  // Load latest scores (try functional test results first, then legacy)
  let scores = null;
  const functionalPath = getFunctionalTestScoresPath(root, state.specVersion, state.functionalTestRun);
  if (existsSync(functionalPath)) {
    try {
      scores = JSON.parse(await readFile(functionalPath, 'utf-8'));
    } catch {}
  }
  if (!scores) {
    const scoresPath = getScoresPath(root, state.specVersion, state.testRun);
    if (existsSync(scoresPath)) {
      try {
        scores = JSON.parse(await readFile(scoresPath, 'utf-8'));
      } catch {}
    }
  }
  // Try previous test run if current doesn't exist
  if (!scores && state.testRun > 1) {
    const prevPath = getScoresPath(root, state.specVersion, state.testRun - 1);
    if (existsSync(prevPath)) {
      try {
        scores = JSON.parse(await readFile(prevPath, 'utf-8'));
      } catch {}
    }
  }
  // Try previous version
  if (!scores && state.specVersion > 1) {
    const prevPath = getScoresPath(root, state.specVersion - 1, 1);
    if (existsSync(prevPath)) {
      try {
        scores = JSON.parse(await readFile(prevPath, 'utf-8'));
      } catch {}
    }
  }

  // Steering
  let steering = '';
  try {
    steering = await readFile(getSteeringPath(root), 'utf-8');
  } catch {}

  // Active brief
  let activeBrief = null;
  const activeBriefPath = getActiveBriefPath(root);
  if (existsSync(activeBriefPath)) {
    try {
      activeBrief = JSON.parse(await readFile(activeBriefPath, 'utf-8'));
    } catch {}
  }

  // Running status
  const pid = await readPid(root);
  const running = pid && isProcessRunning(pid);

  if (running) {
    console.log(`Process: running (PID ${pid})\n`);
  }

  displayStatus(state, scores, steering, activeBrief);
}
