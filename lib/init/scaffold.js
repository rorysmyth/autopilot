import { mkdir, writeFile, copyFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getAutopilotDir,
  getConfigPath,
  getStatePath,
  getSteeringPath,
  getPromptsDir,
  getLogsDir,
  getUxrDir,
  getBriefsDir,
} from '../state/paths.js';
import { getDefaultConfig } from '../state/config.js';
import { getDefaultState } from '../state/index.js';
import { generateClaudeMd } from './claudemd.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = join(__dirname, '..', 'prompts', 'templates');

export async function scaffold(root, force = false) {
  const autopilotDir = getAutopilotDir(root);

  // Create directory structure
  const dirs = [
    join(autopilotDir, 'vision'),
    join(autopilotDir, 'research'),
    join(autopilotDir, 'spec'),
    join(autopilotDir, 'build'),
    join(autopilotDir, 'test'),
    join(autopilotDir, 'eval'),
    join(autopilotDir, 'prompts'),
    join(autopilotDir, 'logs'),
    join(autopilotDir, 'uxr'),
    join(autopilotDir, 'uxr', 'cycles'),
    join(autopilotDir, 'functional-test'),
    join(autopilotDir, 'briefs'),
  ];

  for (const dir of dirs) {
    await mkdir(dir, { recursive: true });
  }

  // Write default config
  await writeFile(getConfigPath(root), JSON.stringify(getDefaultConfig(), null, 2) + '\n');

  // Write initial state
  const state = getDefaultState();
  state.startedAt = new Date().toISOString();
  await writeFile(getStatePath(root), JSON.stringify(state, null, 2) + '\n');

  // Write steering file
  await writeFile(
    getSteeringPath(root),
    `# Steering

Write anything here. The product agent reads this at the start of every cycle.
Add priorities, change direction, veto decisions, request specific changes.
Delete or rewrite anytime — only current content matters.

---

(Write below this line)

`
  );

  // Copy prompt templates
  const promptsDir = getPromptsDir(root);
  const templates = await readdir(TEMPLATES_DIR);
  for (const file of templates) {
    await copyFile(join(TEMPLATES_DIR, file), join(promptsDir, file));
  }

  // Write CLAUDE.md in the project root
  const claudeMdPath = join(root, 'CLAUDE.md');
  await writeFile(claudeMdPath, generateClaudeMd());

  return autopilotDir;
}
