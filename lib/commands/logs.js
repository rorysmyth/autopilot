import { readFile } from 'node:fs/promises';
import { existsSync, createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { getLogPath } from '../state/paths.js';

export async function logs(root, args) {
  const follow = args.includes('--follow') || args.includes('-f');
  const logPath = getLogPath(root);

  if (!existsSync(logPath)) {
    console.log('No logs yet.');
    return;
  }

  if (follow) {
    // Tail-follow mode
    const { spawn } = await import('node:child_process');
    const tail = spawn('tail', ['-f', logPath], { stdio: 'inherit' });
    tail.on('close', () => process.exit(0));
  } else {
    const content = await readFile(logPath, 'utf-8');
    console.log(content);
  }
}
