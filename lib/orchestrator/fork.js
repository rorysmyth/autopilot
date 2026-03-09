import { runSpecEvolve } from './phases/spec.js';
import { runBuild } from './phases/build.js';
import { runFunctionalTests } from './phases/functional-test.js';
import { runUxrTests } from './phases/uxr-test.js';
import { runUxrSynthesis } from './phases/uxr-synthesize.js';
import { aggregateUxrScores } from '../scoring/aggregator.js';
import { createBranch, checkout, branchExists } from '../services/git.js';
import { writeState } from '../state/index.js';
import { info } from '../output/logger.js';
import { writeFile, mkdir } from 'node:fs/promises';
import { getEvalDir } from '../state/paths.js';
import { join } from 'node:path';

export async function runFork(root, state, config, decision, options = {}) {
  const baseBranch = state.currentBranch;
  const nextVersion = state.specVersion + 1;

  await info(`Starting fork: ${decision.forkDescriptions.a} vs ${decision.forkDescriptions.b}`);

  // --- Fork A: inner loop (build + functional) then UXR ---
  const branchA = `autopilot/v${nextVersion}-fork-a`;
  await info(`Building fork A: ${decision.forkDescriptions.a}`);

  if (await branchExists(root, branchA)) {
    await checkout(root, branchA);
  } else {
    await createBranch(root, branchA, baseBranch);
  }

  const stateA = { ...state, specVersion: nextVersion, testRun: 1, functionalTestRun: 1, uxrCycle: state.uxrCycle + 1 };
  await writeState(root, stateA);

  await runSpecEvolve(root, stateA, config, {
    ...options,
    forkDirection: decision.forkDescriptions.a,
  });

  const buildSuccessA = await runBuild(root, stateA, config, options);
  let uxrScoresA = null;
  if (buildSuccessA) {
    const functionalA = await runFunctionalTests(root, stateA, config, options);
    if (functionalA?.passed) {
      await runUxrTests(root, stateA, config, options);
      await runUxrSynthesis(root, stateA, config, options);
      uxrScoresA = await aggregateUxrScores(root, config, stateA.uxrCycle);
    }
  }

  // --- Fork B: inner loop (build + functional) then UXR ---
  await checkout(root, baseBranch);
  const branchB = `autopilot/v${nextVersion}-fork-b`;
  await info(`Building fork B: ${decision.forkDescriptions.b}`);

  if (await branchExists(root, branchB)) {
    await checkout(root, branchB);
  } else {
    await createBranch(root, branchB, baseBranch);
  }

  const stateB = { ...state, specVersion: nextVersion, testRun: 1, functionalTestRun: 1, uxrCycle: state.uxrCycle + 2 };
  await writeState(root, stateB);

  await runSpecEvolve(root, stateB, config, {
    ...options,
    forkDirection: decision.forkDescriptions.b,
  });

  const buildSuccessB = await runBuild(root, stateB, config, options);
  let uxrScoresB = null;
  if (buildSuccessB) {
    const functionalB = await runFunctionalTests(root, stateB, config, options);
    if (functionalB?.passed) {
      await runUxrTests(root, stateB, config, options);
      await runUxrSynthesis(root, stateB, config, options);
      uxrScoresB = await aggregateUxrScores(root, config, stateB.uxrCycle);
    }
  }

  // --- Compare using UXR satisfaction scores ---
  const winner = compareUxrScores(uxrScoresA, uxrScoresB);
  const winnerBranch = winner === 'a' ? branchA : branchB;

  await info(`Fork winner: ${winner} (${winner === 'a' ? decision.forkDescriptions.a : decision.forkDescriptions.b})`);

  // Create final branch from winner
  const newBranch = `autopilot/v${nextVersion}`;
  await checkout(root, winnerBranch);

  if (await branchExists(root, newBranch)) {
    await checkout(root, newBranch);
  } else {
    await createBranch(root, newBranch, winnerBranch);
  }

  // Update uxrCycle to the winner's cycle
  state.uxrCycle = winner === 'a' ? stateA.uxrCycle : stateB.uxrCycle;

  // Log fork results
  await mkdir(getEvalDir(root, nextVersion), { recursive: true });
  const forkLog = {
    fork: true,
    descriptions: decision.forkDescriptions,
    winner,
    uxrScoresA: uxrScoresA
      ? { avgSatisfaction: uxrScoresA.avgSatisfaction, minCritical: uxrScoresA.minCriticalSatisfaction, passed: uxrScoresA.uxrPassed }
      : null,
    uxrScoresB: uxrScoresB
      ? { avgSatisfaction: uxrScoresB.avgSatisfaction, minCritical: uxrScoresB.minCriticalSatisfaction, passed: uxrScoresB.uxrPassed }
      : null,
  };
  await writeFile(
    join(getEvalDir(root, nextVersion), 'fork-result.json'),
    JSON.stringify(forkLog, null, 2) + '\n'
  );

  return { winner, branch: newBranch, uxrScores: winner === 'a' ? uxrScoresA : uxrScoresB };
}

function compareUxrScores(scoresA, scoresB) {
  // If one failed entirely, the other wins
  if (!scoresA && !scoresB) return 'a';
  if (!scoresA) return 'b';
  if (!scoresB) return 'a';

  // Compare by: UXR passed first
  if (scoresA.uxrPassed && !scoresB.uxrPassed) return 'a';
  if (scoresB.uxrPassed && !scoresA.uxrPassed) return 'b';

  // Then by min critical satisfaction
  if (scoresA.minCriticalSatisfaction !== scoresB.minCriticalSatisfaction) {
    return scoresA.minCriticalSatisfaction > scoresB.minCriticalSatisfaction ? 'a' : 'b';
  }

  // Then by average satisfaction
  return scoresA.avgSatisfaction >= scoresB.avgSatisfaction ? 'a' : 'b';
}
