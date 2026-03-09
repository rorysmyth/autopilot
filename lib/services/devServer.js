import { spawn } from 'node:child_process';
import { readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createWriteStream } from 'node:fs';
import { getDevServerPidPath, getDevServerLogPath, getLogsDir } from '../state/paths.js';
import { info, error as logError } from '../output/logger.js';

export async function startDevServer(root, config) {
  const { startCommand, healthCheck, startupTimeoutMs = 30000 } = config.devServer;

  await info(`Starting dev server: ${startCommand}`);
  await mkdir(getLogsDir(root), { recursive: true });

  const logStream = createWriteStream(getDevServerLogPath(root), { flags: 'a' });

  const [cmd, ...args] = startCommand.split(' ');
  const child = spawn(cmd, args, {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
    env: { ...process.env },
  });

  child.stdout.pipe(logStream);
  child.stderr.pipe(logStream);
  child.unref();

  const pidPath = getDevServerPidPath(root);
  await writeFile(pidPath, String(child.pid));

  // Poll health check
  const deadline = Date.now() + startupTimeoutMs;
  const pollInterval = 1000;

  while (Date.now() < deadline) {
    try {
      const ok = await httpGet(healthCheck);
      if (ok) {
        await info(`Dev server ready at ${healthCheck}`);
        return child.pid;
      }
    } catch {}
    await sleep(pollInterval);
  }

  // Timeout — kill and throw
  await stopDevServer(root);
  throw new Error(`Dev server didn't respond at ${healthCheck} within ${startupTimeoutMs}ms`);
}

export async function stopDevServer(root) {
  const pidPath = getDevServerPidPath(root);
  let pid;
  try {
    pid = parseInt(await readFile(pidPath, 'utf-8'), 10);
  } catch {
    return; // No PID file, nothing to stop
  }

  await info(`Stopping dev server (PID ${pid})`);

  try {
    // Kill the process group (negative PID)
    process.kill(-pid, 'SIGTERM');
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {}
  }

  // Wait up to 5s for graceful shutdown
  for (let i = 0; i < 10; i++) {
    await sleep(500);
    if (!isRunning(pid)) {
      await cleanupPid(pidPath);
      return;
    }
  }

  // Force kill
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {}
  }

  await cleanupPid(pidPath);
}

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function cleanupPid(pidPath) {
  try {
    await unlink(pidPath);
  } catch {}
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? 'node:https' : 'node:http';
    import(mod).then(({ default: http }) => {
      const req = http.get(url, { timeout: 5000 }, (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 400);
      });
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('timeout'));
      });
    });
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
