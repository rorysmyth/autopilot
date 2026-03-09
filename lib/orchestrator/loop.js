import { readState, writeState } from '../state/index.js';
import { readConfig } from '../state/config.js';
import { loadFileContent } from '../prompts/loader.js';
import { getSteeringPath, getScoresPath, getFunctionalTestScoresPath } from '../state/paths.js';
import { commitAll, createBranch, branchExists, checkout } from '../services/git.js';
import { writePid, removePid, setupSignalHandlers } from '../services/process.js';
import { stopDevServer } from '../services/devServer.js';
import { info, warn, error as logError, initLogger } from '../output/logger.js';
import { print } from '../output/logger.js';

import { runResearch } from './phases/research.js';
import { runSpecWrite, runSpecEvolve } from './phases/spec.js';
import { runBuild } from './phases/build.js';
import { runFunctionalTests } from './phases/functional-test.js';
import { runUxrTests } from './phases/uxr-test.js';
import { runUxrSynthesis } from './phases/uxr-synthesize.js';
import { runEvaluation } from './phases/eval.js';
import { runFork } from './fork.js';

export async function runLoop(root, options = {}) {
  initLogger(root, options.verbose);

  const config = await readConfig(root);
  let state = await readState(root);

  // Apply --from override
  if (options.from) {
    state.phase = options.from;
    await writeState(root, state);
  }

  // Apply --max-versions override
  const maxVersions = options.maxVersions || config.maxSpecVersions;

  // PID lock
  await writePid(root);

  // Signal handling
  let interrupted = false;
  const removeHandlers = setupSignalHandlers(async () => {
    interrupted = true;
    await info('Shutting down gracefully...');
    await stopDevServer(root);
    await removePid(root);
  });

  try {
    if (!state.startedAt) {
      state.startedAt = new Date().toISOString();
    }

    print(`Autopilot starting: phase=${state.phase}, specVersion=v${state.specVersion}, loopType=${state.loopType}`);

    while (!state.paused && !state.completedAt && !interrupted) {
      if (state.specVersion > maxVersions) {
        state.paused = true;
        state.error = `Reached max spec versions (${maxVersions}). Review and resume.`;
        await writeState(root, state);
        break;
      }

      await info(`--- Phase: ${state.phase} (v${state.specVersion}, ${state.loopType} loop) ---`);

      switch (state.phase) {
        case 'research': {
          const ok = await runResearch(root, state, config, options);
          if (!ok) {
            state.paused = true;
            state.error = 'Research phase failed. Check logs.';
            await writeState(root, state);
            break;
          }
          state.phase = 'spec';
          await writeState(root, state);
          await commitAll(root, `autopilot: research v${state.specVersion}`);
          break;
        }

        case 'spec': {
          let ok;
          if (state.specVersion === 1) {
            ok = await runSpecWrite(root, state, config, options);
          } else {
            ok = await runSpecEvolve(root, state, config, options);
          }
          if (!ok) {
            state.paused = true;
            state.error = 'Spec phase failed. Check logs.';
            await writeState(root, state);
            break;
          }
          state.phase = 'inner-loop';
          state.innerLoopIteration = 0;
          state.functionalTestRun = 1;
          state.consecutiveBuildFailures = 0;
          await writeState(root, state);
          await commitAll(root, `autopilot: spec v${state.specVersion}`);
          break;
        }

        case 'inner-loop': {
          const innerResult = await runInnerLoop(root, state, config, options);
          if (innerResult.paused) {
            state.paused = true;
            state.error = innerResult.error;
            await writeState(root, state);
            break;
          }
          if (!innerResult.passed) {
            state.paused = true;
            state.error = 'Inner loop exhausted retries without passing functional tests.';
            await writeState(root, state);
            break;
          }
          // Inner loop passed — move to UXR
          state.uxrCycle++;
          state.phase = 'uxr-test';
          state.loopType = 'outer';
          await writeState(root, state);
          await commitAll(root, `autopilot: inner loop passed v${state.specVersion}`);
          break;
        }

        case 'uxr-test': {
          const ok = await runUxrTests(root, state, config, options);
          if (!ok && !options.dryRun) {
            state.paused = true;
            state.error = 'UXR test phase failed. Check logs.';
            await writeState(root, state);
            break;
          }
          state.phase = 'uxr-synthesize';
          await writeState(root, state);
          await commitAll(root, `autopilot: uxr-test cycle ${state.uxrCycle}`);
          break;
        }

        case 'uxr-synthesize': {
          const ok = await runUxrSynthesis(root, state, config, options);
          if (!ok && !options.dryRun) {
            state.paused = true;
            state.error = 'UXR synthesis phase failed. Check logs.';
            await writeState(root, state);
            break;
          }
          state.phase = 'eval';
          await writeState(root, state);
          await commitAll(root, `autopilot: uxr-synthesize cycle ${state.uxrCycle}`);
          break;
        }

        case 'eval': {
          const decision = await runEvaluation(root, state, config, options);
          if (!decision) {
            state.paused = true;
            state.error = 'Evaluation phase failed. Check logs.';
            await writeState(root, state);
            break;
          }

          await commitAll(root, `autopilot: eval v${state.specVersion}`);

          switch (decision.action) {
            case 'iterate': {
              await checkForStall(state, root);
              if (state.paused) break;
              state.specVersion++;
              state.testRun = 1;
              state.functionalTestRun = 1;
              state.phase = 'spec';
              state.loopType = 'outer';
              const newBranch = `autopilot/v${state.specVersion}`;
              if (!(await branchExists(root, newBranch))) {
                await createBranch(root, newBranch);
              } else {
                await checkout(root, newBranch);
              }
              state.currentBranch = newBranch;
              break;
            }

            case 'fork': {
              const forkResult = await runFork(root, state, config, decision, options);
              state.specVersion++;
              state.testRun = 1;
              state.functionalTestRun = 1;
              state.phase = 'spec';
              state.loopType = 'outer';
              state.currentBranch = forkResult.branch;
              await commitAll(root, `autopilot: fork resolved v${state.specVersion}`);
              break;
            }

            case 'retest': {
              // Re-run inner loop then UXR
              state.phase = 'inner-loop';
              state.innerLoopIteration = 0;
              state.functionalTestRun = 1;
              break;
            }

            case 'ship': {
              state.completedAt = new Date().toISOString();
              print(`\nProduct shipped at spec v${state.specVersion}!`);
              break;
            }

            case 'pause': {
              state.paused = true;
              state.error = decision.rationale;
              break;
            }

            default:
              await logError(`Unknown decision action: ${decision.action}`);
              state.paused = true;
              state.error = `Unknown decision action: ${decision.action}`;
          }

          await writeState(root, state);
          break;
        }

        // Legacy phase mapping: route old 'build' and 'test' to inner-loop
        case 'build':
        case 'test': {
          await info(`Migrating legacy phase '${state.phase}' to inner-loop`);
          state.phase = 'inner-loop';
          state.innerLoopIteration = 0;
          await writeState(root, state);
          break;
        }

        default:
          await logError(`Unknown phase: ${state.phase}`);
          state.paused = true;
          state.error = `Unknown phase: ${state.phase}`;
          await writeState(root, state);
      }
    }

    if (state.paused) {
      print(`\nAutopilot paused: ${state.error}`);
    }
    if (state.completedAt) {
      print(`\nAutopilot complete. Product is at branch: ${state.currentBranch}`);
    }
  } finally {
    removeHandlers();
    await removePid(root);
  }
}

/**
 * Inner loop: build → functional-test → [fix bugs → rebuild → retest]*
 * Returns { passed: boolean, paused?: boolean, error?: string }
 */
async function runInnerLoop(root, state, config, options) {
  const maxRetries = config.functionalTest.maxRetries;

  while (state.innerLoopIteration < maxRetries) {
    state.innerLoopIteration++;
    state.loopType = 'inner';
    await writeState(root, state);

    await info(`--- Inner loop iteration ${state.innerLoopIteration}/${maxRetries} (v${state.specVersion}) ---`);

    // Build
    const buildSuccess = await runBuild(root, state, config, options);
    if (!buildSuccess) {
      state.consecutiveBuildFailures++;
      if (state.consecutiveBuildFailures >= config.maxConsecutiveFailedBuilds) {
        return {
          passed: false,
          paused: true,
          error: `Build stuck after ${state.consecutiveBuildFailures} consecutive failures.`,
        };
      }
      await warn(
        `Build failed (attempt ${state.consecutiveBuildFailures}/${config.maxConsecutiveFailedBuilds}). Retrying...`
      );
      await commitAll(root, `autopilot: build v${state.specVersion} (failed attempt ${state.consecutiveBuildFailures})`);
      continue;
    }

    state.consecutiveBuildFailures = 0;
    await commitAll(root, `autopilot: build v${state.specVersion}`);

    // Functional test
    const functionalResult = await runFunctionalTests(root, state, config, options);

    if (options.dryRun) {
      return { passed: true };
    }

    if (!functionalResult) {
      return {
        passed: false,
        paused: true,
        error: 'Functional test phase failed. Check logs.',
      };
    }

    await commitAll(root, `autopilot: functional-test v${state.specVersion} run ${state.functionalTestRun}`);

    if (functionalResult.passed) {
      await info(`Inner loop passed: no blocker/major bugs`);
      return { passed: true };
    }

    // Bugs found — log them and retry
    const { blockers, majors } = functionalResult.summary;
    await warn(
      `Functional test failed: ${blockers} blockers, ${majors} major bugs. Iteration ${state.innerLoopIteration}/${maxRetries}`
    );

    state.functionalTestRun++;
    await writeState(root, state);
  }

  return { passed: false };
}

async function checkForStall(state, root) {
  try {
    const currentScoresRaw = await loadFileContent(
      getScoresPath(root, state.specVersion, state.testRun)
    );
    const currentScores = JSON.parse(currentScoresRaw);

    let previousAvg = 0;
    if (state.specVersion > 1) {
      try {
        const prevRaw = await loadFileContent(
          getScoresPath(root, state.specVersion - 1, 1)
        );
        const prevScores = JSON.parse(prevRaw);
        previousAvg = prevScores.overallAverage;
      } catch {}
    }

    if (currentScores.overallAverage < previousAvg + 0.5) {
      state.consecutiveNoImprovement++;
    } else {
      state.consecutiveNoImprovement = 0;
    }

    if (state.consecutiveNoImprovement >= 3) {
      state.paused = true;
      state.error = 'Scores plateaued after 3 iterations. Human input needed.';
    }
  } catch {
    // Can't read scores — don't stall-detect
  }
}
