import { updateState } from '../state/index.js';
import { checkout, branchExists } from '../services/git.js';

export async function reset(root, args) {
  const toIdx = args.indexOf('--to');
  if (toIdx === -1 || toIdx + 1 >= args.length) {
    console.error('Usage: autopilot reset --to <version>');
    console.error('Example: autopilot reset --to 2');
    process.exit(1);
  }

  const version = parseInt(args[toIdx + 1], 10);
  if (isNaN(version) || version < 1) {
    console.error('Version must be a positive integer.');
    process.exit(1);
  }

  const branch = `autopilot/v${version}`;

  if (!(await branchExists(root, branch))) {
    console.error(`Branch ${branch} does not exist.`);
    process.exit(1);
  }

  await checkout(root, branch);

  await updateState(root, (s) => {
    s.specVersion = version;
    s.testRun = 1;
    s.phase = 'spec';
    s.currentBranch = branch;
    s.paused = false;
    s.error = null;
    s.completedAt = null;
    s.consecutiveNoImprovement = 0;
    s.consecutiveBuildFailures = 0;
  });

  console.log(`Reset to spec v${version} (branch: ${branch})`);
  console.log('Run `autopilot run` to continue from the spec phase.');
}
