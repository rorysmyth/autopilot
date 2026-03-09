import { existsSync } from 'node:fs';
import { scaffold } from '../init/scaffold.js';
import { getAutopilotDir } from '../state/paths.js';

export async function init(root, args) {
  const force = args.includes('--force');
  const autopilotDir = getAutopilotDir(root);

  if (existsSync(autopilotDir) && !force) {
    console.error(`.autopilot/ already exists. Use --force to overwrite.`);
    process.exit(1);
  }

  await scaffold(root, force);

  console.log(`Initialized .autopilot/ in ${root}`);
  console.log('');
  console.log('Next steps:');
  console.log('  1. Run `claude` in this directory to start the vision session');
  console.log('  2. After the vision session, run `autopilot run` to start the autonomous loop');
}
