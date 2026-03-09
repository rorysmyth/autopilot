import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { readState, updateState } from '../state/index.js';
import { readConfig } from '../state/config.js';
import {
  getAutopilotDir,
  getVisionPath,
  getPersonasPath,
  getJourneysPath,
  getConfigPath,
  getActiveBriefPath,
} from '../state/paths.js';
import { readPid, isProcessRunning } from '../services/process.js';
import { runLoop } from '../orchestrator/loop.js';

export async function run(root, args) {
  // Parse flags
  const from = getFlag(args, '--from');
  const maxVersions = getFlag(args, '--max-versions');
  const verbose = args.includes('--verbose');
  const dryRun = args.includes('--dry-run');

  // Validate prerequisites
  await validatePrerequisites(root);

  // Check if already running
  const existingPid = await readPid(root);
  if (existingPid && isProcessRunning(existingPid)) {
    console.error(`Autopilot is already running (PID ${existingPid}). Use 'autopilot stop' first.`);
    process.exit(1);
  }

  // Detect active brief
  let activeBrief = null;
  const activeBriefPath = getActiveBriefPath(root);
  if (existsSync(activeBriefPath)) {
    try {
      const briefData = JSON.parse(await readFile(activeBriefPath, 'utf-8'));
      activeBrief = briefData.briefId;
      console.log(`Active brief: ${activeBrief}`);
    } catch {}
  }

  if (activeBrief) {
    await updateState(root, (state) => {
      state.activeBrief = activeBrief;
    });
  }

  const options = {
    from: from || undefined,
    maxVersions: maxVersions ? parseInt(maxVersions, 10) : undefined,
    verbose,
    dryRun,
    activeBrief,
  };

  if (dryRun) {
    console.log('DRY RUN — no Claude invocations will be made\n');
  }

  await runLoop(root, options);
}

async function validatePrerequisites(root) {
  const errors = [];

  // .autopilot/ exists
  if (!existsSync(getAutopilotDir(root))) {
    errors.push('.autopilot/ not found. Run `autopilot init` first.');
  }

  // Vision files exist
  if (!existsSync(getVisionPath(root))) {
    errors.push('vision.md not found. Complete the vision session first (run `claude`).');
  }

  // Personas
  if (existsSync(getPersonasPath(root))) {
    try {
      const raw = await import('node:fs/promises').then((fs) => fs.readFile(getPersonasPath(root), 'utf-8'));
      const personas = JSON.parse(raw);
      if (!personas.personas || personas.personas.length === 0) {
        errors.push('personas.json has no personas.');
      }
    } catch {
      errors.push('personas.json is invalid JSON.');
    }
  } else {
    errors.push('personas.json not found.');
  }

  // Journeys
  if (existsSync(getJourneysPath(root))) {
    try {
      const raw = await import('node:fs/promises').then((fs) => fs.readFile(getJourneysPath(root), 'utf-8'));
      const journeys = JSON.parse(raw);
      if (!journeys.journeys || journeys.journeys.length === 0) {
        errors.push('journeys.json has no journeys.');
      }
      const hasCritical = journeys.journeys.some((j) => j.priority === 'critical');
      if (!hasCritical) {
        errors.push('journeys.json has no critical journeys.');
      }
    } catch {
      errors.push('journeys.json is invalid JSON.');
    }
  } else {
    errors.push('journeys.json not found.');
  }

  // Config
  if (!existsSync(getConfigPath(root))) {
    errors.push('config.json not found.');
  }

  // Check external tools
  checkCommand('claude', '--version', 'Claude CLI not found. Install from https://claude.ai/cli');
  checkCommand('git', '--version', 'Git not found.');

  if (errors.length > 0) {
    console.error('Prerequisites not met:\n');
    for (const err of errors) {
      console.error(`  ✗ ${err}`);
    }
    console.error('');
    process.exit(1);
  }

  console.log('Prerequisites validated ✓');
}

function checkCommand(cmd, arg, errorMsg) {
  try {
    execFileSync(cmd, [arg], { stdio: 'ignore' });
  } catch {
    console.error(`  ✗ ${errorMsg}`);
  }
}

function getFlag(args, flag) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return null;
  return args[idx + 1];
}
