import { readPid, isProcessRunning } from '../services/process.js';

export async function stop(root) {
  const pid = await readPid(root);

  if (!pid) {
    console.log('No running autopilot process found.');
    return;
  }

  if (!isProcessRunning(pid)) {
    console.log(`Stale PID file (process ${pid} not running). Cleaning up.`);
    const { removePid } = await import('../services/process.js');
    await removePid(root);
    return;
  }

  console.log(`Sending SIGTERM to autopilot process (PID ${pid})...`);
  process.kill(pid, 'SIGTERM');
  console.log('Stop signal sent. The current operation will finish before shutdown.');
}
