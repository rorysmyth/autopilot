import { resolve } from 'node:path';

const COMMANDS = {
  init: () => import('./commands/init.js'),
  run: () => import('./commands/run.js'),
  stop: () => import('./commands/stop.js'),
  pause: () => import('./commands/pause.js'),
  resume: () => import('./commands/resume.js'),
  status: () => import('./commands/status.js'),
  history: () => import('./commands/history.js'),
  scores: () => import('./commands/scores.js'),
  diff: () => import('./commands/diff.js'),
  logs: () => import('./commands/logs.js'),
  steer: () => import('./commands/steer.js'),
  reset: () => import('./commands/reset.js'),
  config: () => import('./commands/config.js'),
  brief: () => import('./commands/brief.js'),
};

const HELP = `
autopilot — autonomous product development

Usage: autopilot <command> [options]

Commands:
  init                 Initialize .autopilot/ in current directory
  run                  Start the autonomous development loop
  stop                 Stop a running autopilot process
  pause                Pause the loop after current operation
  resume               Resume a paused loop
  status               Show current status and scores
  history              Show spec version history
  scores [--version N] Show detailed score breakdown
  diff <v1> <v2>       Diff specs and code between versions
  logs [--follow]      View orchestrator logs
  steer                Edit the steering file
  reset --to <version> Reset to a specific version
  config [--edit]      View or edit configuration
  brief <sub>         Manage feature briefs (list, active, new)

Run options:
  --from <phase>       Start from a specific phase (research/spec/build/test/eval)
  --max-versions <N>   Override max spec versions
  --verbose            Print Claude's raw output
  --dry-run            Show what would happen without calling Claude

Init options:
  --force              Overwrite existing .autopilot/
`;

export async function run(argv) {
  const command = argv[0];
  const args = argv.slice(1);

  if (!command || command === '--help' || command === '-h') {
    console.log(HELP);
    process.exit(0);
  }

  if (command === '--version' || command === '-v') {
    const { readFile } = await import('node:fs/promises');
    const { dirname, join } = await import('node:path');
    const { fileURLToPath } = await import('node:url');
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json');
    const pkg = JSON.parse(await readFile(pkgPath, 'utf-8'));
    console.log(`autopilot v${pkg.version}`);
    process.exit(0);
  }

  const loader = COMMANDS[command];
  if (!loader) {
    console.error(`Unknown command: ${command}`);
    console.error('Run `autopilot --help` for usage.');
    process.exit(1);
  }

  const root = resolve(process.cwd());
  const mod = await loader();

  // Each command module exports its function with the same name as the command
  const fn = mod[command] || mod.default;
  if (!fn) {
    console.error(`Command module for '${command}' has no export.`);
    process.exit(1);
  }

  try {
    await fn(root, args);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    if (args.includes('--verbose')) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}
