import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { getLogPath } from '../state/paths.js';

let _root = null;
let _verbose = false;

export function initLogger(root, verbose = false) {
  _root = root;
  _verbose = verbose;
}

export async function log(level, message) {
  const ts = new Date().toISOString();
  const line = `[${ts}] [${level.toUpperCase()}] ${message}\n`;

  if (_root) {
    const logPath = getLogPath(_root);
    await mkdir(dirname(logPath), { recursive: true });
    await appendFile(logPath, line);
  }

  if (level === 'error') {
    console.error(message);
  } else if (_verbose || level === 'warn') {
    console.log(message);
  }
}

export async function info(message) {
  await log('info', message);
}

export async function warn(message) {
  await log('warn', message);
}

export async function error(message) {
  await log('error', message);
}

export function print(message) {
  console.log(message);
}
