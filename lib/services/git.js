import { execFile } from 'node:child_process';
import { info } from '../output/logger.js';

function git(args, cwd) {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(`git ${args.join(' ')} failed: ${stderr || err.message}`));
      } else {
        resolve(stdout.trim());
      }
    });
  });
}

export async function isClean(root) {
  const output = await git(['status', '--porcelain'], root);
  return output === '';
}

export async function currentBranch(root) {
  return git(['rev-parse', '--abbrev-ref', 'HEAD'], root);
}

export async function createBranch(root, name, from) {
  await info(`Creating branch: ${name}${from ? ` from ${from}` : ''}`);
  if (from) {
    await git(['checkout', '-b', name, from], root);
  } else {
    await git(['checkout', '-b', name], root);
  }
}

export async function checkout(root, branch) {
  await info(`Checking out: ${branch}`);
  await git(['checkout', branch], root);
}

export async function branchExists(root, name) {
  try {
    await git(['rev-parse', '--verify', name], root);
    return true;
  } catch {
    return false;
  }
}

export async function commitAll(root, message) {
  await info(`Committing: ${message}`);
  await git(['add', '-A'], root);
  try {
    await git(['commit', '-m', message], root);
  } catch (e) {
    // "nothing to commit" is fine
    if (!e.message.includes('nothing to commit')) {
      throw e;
    }
  }
}

export async function diffBranches(root, branch1, branch2) {
  return git(['diff', `${branch1}..${branch2}`], root);
}

export async function logBranch(root, branch, maxCount = 20) {
  return git(['log', '--oneline', `-${maxCount}`, branch], root);
}
