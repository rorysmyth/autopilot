import { updateState } from '../state/index.js';

export async function pause(root) {
  const state = await updateState(root, (s) => {
    s.paused = true;
  });
  console.log(`Autopilot paused at phase: ${state.phase}, spec v${state.specVersion}`);
  console.log('The current operation will finish, then the loop will stop.');
  console.log('Run `autopilot resume` to continue.');
}
