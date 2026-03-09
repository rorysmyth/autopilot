import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { getFunctionalTestDir, getFunctionalTestScoresPath } from '../state/paths.js';
import { getJourneysPath } from '../state/paths.js';
import { parseJsonSafe } from '../services/claude.js';
import { warn, info } from '../output/logger.js';

export async function aggregateFunctionalScores(root, config, specVersion, run) {
  const journeys = JSON.parse(await readFile(getJourneysPath(root), 'utf-8'));
  const testDir = getFunctionalTestDir(root, specVersion, run);

  const journeyResults = {};
  let allPassed = true;
  const allBugs = [];

  for (const journey of journeys.journeys) {
    const journeyDir = join(testDir, journey.id);
    const personaResults = {};
    let journeyPassed = true;
    const journeyBugs = [];

    for (const personaId of journey.personaIds) {
      const resultPath = join(journeyDir, `${personaId}.json`);
      try {
        const raw = await readFile(resultPath, 'utf-8');
        const result = parseJsonSafe(raw);
        if (!result) {
          await warn(`Failed to parse functional result: ${resultPath}`);
          continue;
        }

        personaResults[personaId] = {
          passed: result.passed,
          stepsCompleted: result.stepsCompleted,
          stepsTotal: result.stepsTotal,
          bugCount: result.bugs?.length || 0,
        };

        if (!result.passed) {
          journeyPassed = false;
        }

        if (result.bugs) {
          for (const bug of result.bugs) {
            journeyBugs.push({
              ...bug,
              journeyId: journey.id,
              personaId,
            });
          }
        }
      } catch {
        await warn(`Missing functional test result: ${resultPath}`);
        journeyPassed = false;
      }
    }

    if (!journeyPassed) allPassed = false;
    allBugs.push(...journeyBugs);

    journeyResults[journey.id] = {
      name: journey.name,
      priority: journey.priority,
      passed: journeyPassed,
      personaResults,
      bugs: journeyBugs,
    };
  }

  const result = {
    specVersion,
    run,
    timestamp: new Date().toISOString(),
    passed: allPassed,
    journeyResults,
    bugs: allBugs,
    summary: {
      totalBugs: allBugs.length,
      blockers: allBugs.filter((b) => b.severity === 'blocker').length,
      majors: allBugs.filter((b) => b.severity === 'major').length,
      minors: allBugs.filter((b) => b.severity === 'minor').length,
    },
  };

  const scoresPath = getFunctionalTestScoresPath(root, specVersion, run);
  await mkdir(join(scoresPath, '..'), { recursive: true });
  await writeFile(scoresPath, JSON.stringify(result, null, 2) + '\n');

  await info(
    `Functional test: passed=${allPassed}, bugs=${allBugs.length} (${result.summary.blockers} blockers, ${result.summary.majors} major)`
  );

  return result;
}
