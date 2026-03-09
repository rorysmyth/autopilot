import { readFile, mkdir } from 'node:fs/promises';
import { loadPrompt, loadFileContent } from '../../prompts/loader.js';
import { runClaudeWithRetry } from '../../services/claude.js';
import { startDevServer, stopDevServer } from '../../services/devServer.js';
import {
  getPersonasPath,
  getJourneysPath,
  getUxrSessionsDir,
  getUxrCycleDir,
  getUxrHistoryPath,
} from '../../state/paths.js';
import { info, error as logError, warn } from '../../output/logger.js';
import { join } from 'node:path';

export async function runUxrTests(root, state, config, options = {}) {
  const cycle = state.uxrCycle;

  await info(`Starting UXR test phase (cycle ${cycle})`);

  const cycleDir = getUxrCycleDir(root, cycle);
  const sessionsDir = getUxrSessionsDir(root, cycle);
  await mkdir(cycleDir, { recursive: true });
  await mkdir(sessionsDir, { recursive: true });

  // Start dev server
  let serverPid;
  if (!options.dryRun) {
    try {
      serverPid = await startDevServer(root, config);
    } catch (e) {
      await logError(`Failed to start dev server: ${e.message}`);
      return false;
    }
  }

  try {
    const personas = JSON.parse(await readFile(getPersonasPath(root), 'utf-8'));
    const journeys = JSON.parse(await readFile(getJourneysPath(root), 'utf-8'));
    const uxrHistory = await loadFileContent(getUxrHistoryPath(root));

    for (const journey of journeys.journeys) {
      for (const personaId of journey.personaIds) {
        const persona = personas.personas.find((p) => p.id === personaId);
        if (!persona) {
          await warn(`Persona ${personaId} not found for journey ${journey.id}`);
          continue;
        }

        await info(`UXR test: ${persona.name} -> ${journey.name}`);

        const personaDescription = formatPersona(persona);
        // Task-only: name + start/end state, NOT step-by-step
        const taskDescription = `${journey.name}\nStart state: ${journey.startState}\nEnd state: ${journey.endState}`;

        const prompt = await loadPrompt(root, 'uxr-test.md', {
          persona_description: personaDescription,
          task_description: taskDescription,
          dev_url: config.devServer.url,
          cycle: String(cycle),
          journey_id: journey.id,
          persona_id: personaId,
          uxr_history: uxrHistory || '(No previous UXR history)',
        });

        // UXR agents only get Bash and Write — no code inspection tools
        const result = await runClaudeWithRetry(prompt, {
          cwd: root,
          verbose: options.verbose,
          dryRun: options.dryRun,
          allowedTools: ['Bash', 'Write'],
        });

        if (result.exitCode !== 0) {
          await warn(`UXR test for ${persona.name}/${journey.name} exited with code ${result.exitCode}`);
        }
      }
    }

    await info(`UXR test phase complete (cycle ${cycle})`);
    return true;
  } finally {
    if (!options.dryRun) {
      await stopDevServer(root);
    }
  }
}

function formatPersona(persona) {
  return `Name: ${persona.name}
Age: ${persona.age}
Occupation: ${persona.occupation}
Tech comfort: ${persona.techComfort}
Current workflow: ${persona.currentWorkflow}
Motivation: ${persona.motivation}
Frustration: ${persona.frustration}
Would abandon if: ${persona.abandonTrigger}`;
}
