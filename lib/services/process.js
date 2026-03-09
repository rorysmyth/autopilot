import { readFile, writeFile, unlink } from 'node:fs/promises';
import { getPidPath } from '../state/paths.js';

export async function writePid(root) {
  await writeFile(getPidPath(root), String(process.pid));
}

export async function readPid(root) {
  try {
    const raw = await readFile(getPidPath(root), 'utf-8');
    return parseInt(raw.trim(), 10);
  } catch {
    return null;
  }
}

export async function removePid(root) {
  try {
    await unlink(getPidPath(root));
  } catch {}
}

export function isProcessRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function setupSignalHandlers(cleanup) {
  let shuttingDown = false;

  const handler = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\nReceived ${signal}. Finishing current operation and cleaning up...`);
    await cleanup();
    process.exit(0);
  };

  process.on('SIGINT', handler);
  process.on('SIGTERM', handler);

  return () => {
    process.off('SIGINT', handler);
    process.off('SIGTERM', handler);
  };
}
