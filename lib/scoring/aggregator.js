import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { getTestDir, getScoresPath, getTestJourneyDir, getUxrSessionsDir } from '../state/paths.js';
import { getJourneysPath } from '../state/paths.js';
import { parseJsonSafe } from '../services/claude.js';
import { validatePersonaResult, validateUxrResult } from './validator.js';
import { warn, info } from '../output/logger.js';

export async function aggregateScores(root, config, specVersion, testRun) {
  const journeys = JSON.parse(await readFile(getJourneysPath(root), 'utf-8'));
  const testDir = getTestDir(root, specVersion, testRun);

  const journeyScores = {};
  const allScores = [];

  for (const journey of journeys.journeys) {
    const journeyDir = getTestJourneyDir(root, specVersion, testRun, journey.id);
    const scores = {};

    for (const personaId of journey.personaIds) {
      const resultPath = join(journeyDir, `${personaId}.json`);
      try {
        const raw = await readFile(resultPath, 'utf-8');
        const result = parseJsonSafe(raw);
        if (!result) {
          await warn(`Failed to parse result: ${resultPath}`);
          continue;
        }

        const validation = validatePersonaResult(result);
        if (!validation.valid) {
          await warn(`Validation issues for ${personaId}/${journey.id}: ${validation.issues.join(', ')}`);
        }

        scores[personaId] = {
          score: result.score,
          completed: result.completed,
        };
        allScores.push(result.score);
      } catch {
        await warn(`Missing test result: ${resultPath}`);
      }
    }

    const scoreValues = Object.values(scores).map((s) => s.score);
    const minScore = scoreValues.length > 0 ? Math.min(...scoreValues) : 0;
    const avgScore =
      scoreValues.length > 0 ? scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length : 0;

    const threshold = getThreshold(journey.priority, config);
    const passed = scoreValues.length > 0 && minScore >= threshold;

    journeyScores[journey.id] = {
      name: journey.name,
      priority: journey.priority,
      scores,
      minScore,
      averageScore: avgScore,
      passed,
    };
  }

  const criticalJourneys = journeys.journeys.filter((j) => j.priority === 'critical');
  const criticalJourneysPassed = criticalJourneys.every(
    (j) => journeyScores[j.id]?.passed
  );

  const overallAverage =
    allScores.length > 0
      ? allScores.reduce((a, b) => a + b, 0) / allScores.length
      : 0;

  const result = {
    specVersion,
    testRun,
    timestamp: new Date().toISOString(),
    journeyScores,
    criticalJourneysPassed,
    overallAverage,
  };

  const scoresPath = getScoresPath(root, specVersion, testRun);
  await mkdir(join(scoresPath, '..'), { recursive: true });
  await writeFile(scoresPath, JSON.stringify(result, null, 2) + '\n');

  await info(`Scores aggregated: overall=${overallAverage.toFixed(1)}, criticalPassed=${criticalJourneysPassed}`);

  return result;
}

function getThreshold(priority, config) {
  const s = config.scoring;
  switch (priority) {
    case 'critical':
      return s.criticalThreshold;
    case 'important':
      return s.importantThreshold;
    case 'nice-to-have':
      return s.niceToHaveThreshold;
    default:
      return s.importantThreshold;
  }
}

export async function aggregateUxrScores(root, config, uxrCycle) {
  const journeys = JSON.parse(await readFile(getJourneysPath(root), 'utf-8'));
  const sessionsDir = getUxrSessionsDir(root, uxrCycle);

  const sessionScores = {};
  const allSatisfaction = [];

  // Read all UXR session JSON files
  let files = [];
  try {
    files = (await readdir(sessionsDir)).filter((f) => f.endsWith('.json'));
  } catch {
    await warn(`No UXR sessions directory found for cycle ${uxrCycle}`);
    return { uxrPassed: false, satisfactionScores: {}, minSatisfaction: 0 };
  }

  for (const file of files) {
    try {
      const raw = await readFile(join(sessionsDir, file), 'utf-8');
      const result = parseJsonSafe(raw);
      if (!result) continue;

      const validation = validateUxrResult(result);
      if (!validation.valid) {
        await warn(`UXR validation issues for ${file}: ${validation.issues.join(', ')}`);
      }

      const key = `${result.journeyId}/${result.personaId}`;
      sessionScores[key] = {
        satisfactionScore: result.satisfactionScore,
        taskCompleted: result.taskCompleted,
        wouldUseAgain: result.wouldUseAgain,
        wouldRecommend: result.wouldRecommend,
      };
      allSatisfaction.push(result.satisfactionScore);
    } catch {}
  }

  // Compute min satisfaction across critical journeys
  const threshold = config.uxr.satisfactionThreshold;
  const criticalJourneys = journeys.journeys.filter((j) => j.priority === 'critical');
  let minCriticalSatisfaction = Infinity;

  for (const journey of criticalJourneys) {
    for (const personaId of journey.personaIds) {
      const key = `${journey.id}/${personaId}`;
      const score = sessionScores[key]?.satisfactionScore;
      if (score !== undefined) {
        minCriticalSatisfaction = Math.min(minCriticalSatisfaction, score);
      }
    }
  }

  if (minCriticalSatisfaction === Infinity) minCriticalSatisfaction = 0;

  const uxrPassed = minCriticalSatisfaction >= threshold;
  const avgSatisfaction =
    allSatisfaction.length > 0
      ? allSatisfaction.reduce((a, b) => a + b, 0) / allSatisfaction.length
      : 0;

  await info(
    `UXR scores: min_critical=${minCriticalSatisfaction}, avg=${avgSatisfaction.toFixed(1)}, passed=${uxrPassed}`
  );

  return {
    uxrPassed,
    satisfactionScores: sessionScores,
    minCriticalSatisfaction,
    avgSatisfaction,
    threshold,
  };
}
