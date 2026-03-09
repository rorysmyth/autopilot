import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { diffBranches } from '../services/git.js';
import { getSpecPath } from '../state/paths.js';

export async function diff(root, args) {
  if (args.length < 2) {
    console.error('Usage: autopilot diff <v1> <v2>');
    console.error('Example: autopilot diff 1 2');
    process.exit(1);
  }

  const v1 = parseInt(args[0], 10);
  const v2 = parseInt(args[1], 10);

  // Spec diff
  const spec1Path = getSpecPath(root, v1);
  const spec2Path = getSpecPath(root, v2);

  if (existsSync(spec1Path) && existsSync(spec2Path)) {
    const spec1 = await readFile(spec1Path, 'utf-8');
    const spec2 = await readFile(spec2Path, 'utf-8');

    console.log('=== Spec Diff ===\n');
    if (spec1 === spec2) {
      console.log('(no changes)');
    } else {
      console.log(`--- v${v1}`);
      console.log(`+++ v${v2}`);
      console.log('(Use git diff for detailed comparison)\n');
    }
  }

  // Code diff
  const branch1 = `autopilot/v${v1}`;
  const branch2 = `autopilot/v${v2}`;

  console.log(`\n=== Code Diff (${branch1}..${branch2}) ===\n`);

  try {
    const codeDiff = await diffBranches(root, branch1, branch2);
    if (codeDiff) {
      console.log(codeDiff);
    } else {
      console.log('(no code changes)');
    }
  } catch (e) {
    console.error(`Could not diff branches: ${e.message}`);
    console.log(`Run manually: git diff ${branch1}..${branch2}`);
  }
}
