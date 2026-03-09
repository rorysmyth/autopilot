import { readFile, writeFile, rename } from 'node:fs/promises';
import { getStatePath } from './paths.js';

const DEFAULT_STATE = {
  phase: 'research',
  specVersion: 1,
  testRun: 1,
  forkActive: false,
  forkBranches: null,
  currentBranch: 'autopilot/v1',
  consecutiveNoImprovement: 0,
  consecutiveBuildFailures: 0,
  startedAt: null,
  lastActivityAt: null,
  completedAt: null,
  error: null,
  paused: false,
  uxrCycle: 0,
  innerLoopIteration: 0,
  activeBrief: null,
  loopType: 'outer',
  functionalTestRun: 1,
};

export function getDefaultState() {
  return structuredClone(DEFAULT_STATE);
}

export async function readState(root) {
  const path = getStatePath(root);
  try {
    const raw = await readFile(path, 'utf-8');
    return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export async function writeState(root, state) {
  const path = getStatePath(root);
  const tmp = path + '.tmp';
  state.lastActivityAt = new Date().toISOString();
  await writeFile(tmp, JSON.stringify(state, null, 2) + '\n');
  await rename(tmp, path);
}

export async function updateState(root, fn) {
  const state = await readState(root);
  fn(state);
  await writeState(root, state);
  return state;
}
