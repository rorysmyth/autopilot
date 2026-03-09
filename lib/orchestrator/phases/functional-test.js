import { readFile, mkdir } from 'node:fs/promises';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry } from '../../services/claude.js';
import { startDevServer, stopDevServer } from '../../services/devServer.js';
import { aggregateFunctionalScores } from '../../scoring/functional-aggregator.js';
import {
  getPersonasPath,
  getJourneysPath,
  getSteeringPath,
  getSpecPath,
  getFunctionalTestDir,
} from '../../state/paths.js';
import { info, error as logError, warn } from '../../output/logger.js';
import { join } from 'node:path';

export async function runFunctionalTests(root, state, config, options = {}) {
  const version = state.specVersion;
  const run = state.functionalTestRun;

  await info(`Starting functional test phase (v${version}, run ${run})`);

  const testDir = getFunctionalTestDir(root, version, run);
  await mkdir(testDir, { recursive: true });

  // Check for agent-browser
  const hasAgentBrowser = await checkAgentBrowser();
  if (!hasAgentBrowser) {
    await warn('agent-browser not found. Functional tests will use code-review mode.');
  }

  // Start dev server
  let serverPid;
  if (!options.dryRun) {
    try {
      serverPid = await startDevServer(root, config);
    } catch (e) {
      await logError(`Failed to start dev server: ${e.message}`);
      return null;
    }
  }

  try {
    const personas = JSON.parse(await readFile(getPersonasPath(root), 'utf-8'));
    const journeys = JSON.parse(await readFile(getJourneysPath(root), 'utf-8'));
    const spec = await loadFileContent(getSpecPath(root, version));
    const steering = await loadFileContent(getSteeringPath(root));

    for (const journey of journeys.journeys) {
      const journeyDir = join(testDir, journey.id);
      await mkdir(journeyDir, { recursive: true });

      for (const personaId of journey.personaIds) {
        const persona = personas.personas.find((p) => p.id === personaId);
        if (!persona) {
          await warn(`Persona ${personaId} not found for journey ${journey.id}`);
          continue;
        }

        await info(`Functional test: ${persona.name} -> ${journey.name}`);

        const journeySteps = journey.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');

        const prompt = await loadPrompt(root, 'functional-test.md', {
          persona_name: persona.name,
          journey_name: journey.name,
          journey_description: `${journey.name}\nStart state: ${journey.startState}\nEnd state: ${journey.endState}`,
          journey_steps: journeySteps,
          dev_url: config.devServer.url,
          version: String(version),
          run: String(run),
          journey_id: journey.id,
          persona_id: personaId,
        });

        const result = await runClaudeWithRetry(prompt, {
          cwd: root,
          verbose: options.verbose,
          dryRun: options.dryRun,
          allowedTools: hasAgentBrowser
            ? ['Bash', 'Read', 'Write', 'Glob', 'Grep']
            : ['Read', 'Write', 'Glob', 'Grep'],
        });

        if (result.exitCode !== 0) {
          await warn(`Functional test for ${persona.name}/${journey.name} exited with code ${result.exitCode}`);
        }
      }
    }

    if (!options.dryRun) {
      return await aggregateFunctionalScores(root, config, version, run);
    }
    return null;
  } finally {
    if (!options.dryRun) {
      await stopDevServer(root);
    }
  }
}

async function checkAgentBrowser() {
  const { execFile } = await import('node:child_process');
  return new Promise((resolve) => {
    execFile('which', ['agent-browser'], (err) => {
      resolve(!err);
    });
  });
}
