import { readFile, writeFile } from 'node:fs/promises';
import { getConfigPath } from './paths.js';

const DEFAULTS = {
  projectName: 'my-app',
  devServer: {
    startCommand: 'npm run dev',
    url: 'http://localhost:5173',
    healthCheck: 'http://localhost:5173',
    startupTimeoutMs: 30000,
  },
  testCommand: 'npm test',
  maxSpecVersions: 10,
  maxTestRunsPerVersion: 3,
  maxConsecutiveFailedBuilds: 3,
  scoring: {
    criticalThreshold: 7,
    importantThreshold: 5,
    niceToHaveThreshold: 3,
    passingRequirement: 'all_critical_pass',
  },
  uxr: {
    maxCycles: 5,
    satisfactionThreshold: 7,
  },
  functionalTest: {
    maxRetries: 3,
  },
};

export function getDefaultConfig() {
  return structuredClone(DEFAULTS);
}

export async function readConfig(root) {
  const path = getConfigPath(root);
  try {
    const raw = await readFile(path, 'utf-8');
    const config = JSON.parse(raw);
    return deepMerge(structuredClone(DEFAULTS), config);
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export async function writeConfig(root, config) {
  const path = getConfigPath(root);
  await writeFile(path, JSON.stringify(config, null, 2) + '\n');
}

function deepMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === 'object'
    ) {
      deepMerge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}
