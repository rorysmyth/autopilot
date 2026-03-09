
const isTTY = process.stdout.isTTY;

const colors = {
  bold: (s) => (isTTY ? `\x1b[1m${s}\x1b[0m` : s),
  green: (s) => (isTTY ? `\x1b[32m${s}\x1b[0m` : s),
  red: (s) => (isTTY ? `\x1b[31m${s}\x1b[0m` : s),
  yellow: (s) => (isTTY ? `\x1b[33m${s}\x1b[0m` : s),
  dim: (s) => (isTTY ? `\x1b[2m${s}\x1b[0m` : s),
  cyan: (s) => (isTTY ? `\x1b[36m${s}\x1b[0m` : s),
  magenta: (s) => (isTTY ? `\x1b[35m${s}\x1b[0m` : s),
};

export function displayStatus(state, scores, steeringContent, activeBrief) {
  const lines = [];
  lines.push(colors.bold('Autopilot Status'));
  lines.push('================');
  lines.push(`Phase:          ${formatPhase(state)}`);
  lines.push(`Loop:           ${state.loopType === 'inner' ? colors.cyan('INNER (functional)') : colors.magenta('OUTER (UXR)')}`);
  lines.push(`Branch:         ${state.currentBranch}`);

  if (state.uxrCycle > 0) {
    lines.push(`UXR cycle:      ${state.uxrCycle}`);
  }
  if (state.innerLoopIteration > 0) {
    lines.push(`Inner iteration: ${state.innerLoopIteration}`);
  }

  if (activeBrief) {
    lines.push(`Active brief:   ${colors.cyan(activeBrief.briefId || activeBrief.description || 'set')}`);
  }

  if (state.startedAt) {
    lines.push(`Running since:  ${timeAgo(state.startedAt)}`);
  }
  if (state.lastActivityAt) {
    lines.push(`Last activity:  ${timeAgo(state.lastActivityAt)}`);
  }
  if (state.paused) {
    lines.push(colors.yellow(`Status:         PAUSED`));
    if (state.error) {
      lines.push(colors.red(`Error:          ${state.error}`));
    }
  }
  if (state.completedAt) {
    lines.push(colors.green(`Completed:      ${new Date(state.completedAt).toLocaleString()}`));
  }

  if (scores?.journeyScores) {
    lines.push('');
    lines.push(
      colors.bold(`Journey Scores (v${scores.specVersion}, run ${scores.testRun}):`)
    );
    for (const [id, journey] of Object.entries(scores.journeyScores)) {
      const icon = journey.passed ? colors.green('✓') : colors.red('✗');
      const threshold = getThreshold(journey.priority);
      const scoreStr = `min=${journey.minScore}  avg=${journey.averageScore.toFixed(1)}`;
      lines.push(
        `  ${icon} ${journey.name.padEnd(35)} [${journey.priority}]  ${scoreStr}  (need ${threshold})`
      );
    }
  } else if (scores?.journeyResults) {
    // Functional test results format
    lines.push('');
    lines.push(colors.bold(`Functional Test Results (v${scores.specVersion}, run ${scores.run}):`));
    for (const [id, journey] of Object.entries(scores.journeyResults)) {
      const icon = journey.passed ? colors.green('✓') : colors.red('✗');
      const bugStr = journey.bugs?.length ? `${journey.bugs.length} bugs` : 'clean';
      lines.push(`  ${icon} ${journey.name.padEnd(35)} [${journey.priority}]  ${bugStr}`);
    }
    if (scores.summary) {
      lines.push(`  Total: ${scores.summary.totalBugs} bugs (${scores.summary.blockers} blockers, ${scores.summary.majors} major)`);
    }
  }

  if (steeringContent?.trim()) {
    lines.push('');
    const content = steeringContent
      .split('---')
      .pop()
      .trim();
    if (content) {
      lines.push(colors.bold('Steering:'));
      lines.push(`  "${content.split('\n')[0]}"`);
    }
  }

  console.log(lines.join('\n'));
}

export function displayScores(legacyScores, functionalResults, uxrScores) {
  const lines = [];

  // Functional test results
  if (functionalResults) {
    lines.push(colors.bold(`Functional Tests — v${functionalResults.specVersion}, Run ${functionalResults.run}`));
    lines.push(`Passed: ${functionalResults.passed ? colors.green('YES') : colors.red('NO')}`);
    lines.push(`Bugs: ${functionalResults.summary.totalBugs} (${functionalResults.summary.blockers} blockers, ${functionalResults.summary.majors} major, ${functionalResults.summary.minors} minor)`);
    lines.push('');

    for (const [id, journey] of Object.entries(functionalResults.journeyResults)) {
      const icon = journey.passed ? colors.green('✓') : colors.red('✗');
      lines.push(`${icon} ${colors.bold(journey.name)} [${journey.priority}]`);
      if (journey.bugs?.length) {
        for (const bug of journey.bugs) {
          const sevColor = bug.severity === 'blocker' ? colors.red : bug.severity === 'major' ? colors.yellow : colors.dim;
          lines.push(`    ${sevColor(bug.severity)}: ${bug.description}`);
        }
      } else {
        lines.push(`    ${colors.green('No bugs')}`);
      }
      lines.push('');
    }
  }

  // UXR satisfaction scores
  if (uxrScores && uxrScores.length > 0) {
    lines.push(colors.bold('UXR Satisfaction Scores'));
    lines.push('─'.repeat(50));
    for (const s of uxrScores) {
      const scoreColor = s.satisfaction >= 7 ? colors.green : s.satisfaction >= 5 ? colors.yellow : colors.red;
      const useAgain = s.wouldUseAgain ? colors.green('yes') : colors.red('no');
      lines.push(`  ${s.journeyId}/${s.personaId}: ${scoreColor(s.satisfaction + '/10')}  would use again: ${useAgain}`);
    }
    lines.push('');
  }

  // Legacy scores
  if (legacyScores) {
    lines.push(colors.bold(`Legacy Scores — Spec v${legacyScores.specVersion}, Run ${legacyScores.testRun}`));
    lines.push(`Timestamp: ${legacyScores.timestamp}`);
    lines.push(`Overall average: ${legacyScores.overallAverage.toFixed(1)}`);
    lines.push(
      `Critical journeys passed: ${legacyScores.criticalJourneysPassed ? colors.green('YES') : colors.red('NO')}`
    );
    lines.push('');

    for (const [id, journey] of Object.entries(legacyScores.journeyScores)) {
      const icon = journey.passed ? colors.green('✓') : colors.red('✗');
      lines.push(`${icon} ${colors.bold(journey.name)} [${journey.priority}]`);
      lines.push(`  Min: ${journey.minScore}  Avg: ${journey.averageScore.toFixed(1)}  Passed: ${journey.passed}`);

      if (journey.scores) {
        for (const [personaId, result] of Object.entries(journey.scores)) {
          const completedStr = result.completed ? colors.green('completed') : colors.red('incomplete');
          lines.push(`    ${personaId}: ${result.score}/10 (${completedStr})`);
        }
      }
      lines.push('');
    }
  }

  if (!functionalResults && !uxrScores && !legacyScores) {
    console.log('No scores available.');
    return;
  }

  console.log(lines.join('\n'));
}

export function displayHistory(root, versions, uxrCycles) {
  const lines = [];
  lines.push(colors.bold('Spec Version History'));
  lines.push('====================');

  for (const v of versions) {
    const icon = v.shipped
      ? colors.green('✓')
      : v.paused
        ? colors.yellow('⏸')
        : colors.dim('○');
    lines.push(`${icon} v${v.version}  ${colors.dim(v.branch)}`);
    if (v.decision) {
      lines.push(`    Decision: ${v.decision}`);
    }
    if (v.overallAverage !== undefined) {
      lines.push(`    Score: ${v.overallAverage.toFixed(1)}`);
    }
  }

  if (uxrCycles && uxrCycles.length > 0) {
    lines.push('');
    lines.push(colors.bold('UXR Cycles'));
    lines.push('==========');
    for (const c of uxrCycles) {
      const icon = c.hasSynthesis ? colors.green('✓') : colors.dim('○');
      lines.push(`${icon} Cycle ${c.cycle}${c.hasSynthesis ? ' (synthesized)' : ' (in progress)'}`);
    }
  }

  console.log(lines.join('\n'));
}

function formatPhase(state) {
  const phase = state.phase;
  const v = state.specVersion;
  let extra = '';
  if (phase === 'inner-loop') {
    extra = `, iteration ${state.innerLoopIteration}`;
  } else if (phase === 'uxr-test' || phase === 'uxr-synthesize') {
    extra = `, UXR cycle ${state.uxrCycle}`;
  } else if (phase === 'test') {
    extra = `, test run ${state.testRun}`;
  }
  return `${phase} (spec v${v}${extra})`;
}

function getThreshold(priority) {
  switch (priority) {
    case 'critical':
      return 7;
    case 'important':
      return 5;
    case 'nice-to-have':
      return 3;
    default:
      return 5;
  }
}

function timeAgo(isoString) {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
