import { updateState } from '../state/index.js';
import { run } from './run.js';

export async function resume(root, args) {
  await updateState(root, (s) => {
    s.paused = false;
    s.error = null;
  });
  console.log('Autopilot resumed. Starting loop...\n');
  await run(root, args);
}
