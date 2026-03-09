import { join } from 'node:path';

export function getAutopilotDir(root) {
  return join(root, '.autopilot');
}

export function getConfigPath(root) {
  return join(root, '.autopilot', 'config.json');
}

export function getStatePath(root) {
  return join(root, '.autopilot', 'state.json');
}

export function getSteeringPath(root) {
  return join(root, '.autopilot', 'steering.md');
}

export function getVisionPath(root) {
  return join(root, '.autopilot', 'vision', 'vision.md');
}

export function getPersonasPath(root) {
  return join(root, '.autopilot', 'vision', 'personas.json');
}

export function getJourneysPath(root) {
  return join(root, '.autopilot', 'vision', 'journeys.json');
}

export function getSpecPath(root, version) {
  return join(root, '.autopilot', 'spec', `v${version}.md`);
}

export function getChangelogPath(root) {
  return join(root, '.autopilot', 'spec', 'changelog.md');
}

export function getResearchDir(root, version) {
  return join(root, '.autopilot', 'research', `v${version}`);
}

export function getResearchFindingsPath(root, version) {
  return join(root, '.autopilot', 'research', `v${version}`, 'findings.md');
}

export function getPersonaSessionsDir(root, version) {
  return join(root, '.autopilot', 'research', `v${version}`, 'persona-sessions');
}

export function getBuildDir(root, version) {
  return join(root, '.autopilot', 'build', `v${version}`);
}

export function getBuildPlanPath(root, version) {
  return join(root, '.autopilot', 'build', `v${version}`, 'plan.md');
}

export function getBuildLogPath(root, version) {
  return join(root, '.autopilot', 'build', `v${version}`, 'build-log.md');
}

export function getBuildStatusPath(root, version) {
  return join(root, '.autopilot', 'build', `v${version}`, 'status.json');
}

export function getTestDir(root, version, run) {
  return join(root, '.autopilot', 'test', `v${version}`, `run-${run}`);
}

export function getTestJourneyDir(root, version, run, journeyId) {
  return join(root, '.autopilot', 'test', `v${version}`, `run-${run}`, journeyId);
}

export function getTestScreenshotsDir(root, version, run) {
  return join(root, '.autopilot', 'test', `v${version}`, `run-${run}`, 'screenshots');
}

export function getScoresPath(root, version, run) {
  return join(root, '.autopilot', 'test', `v${version}`, `run-${run}`, 'scores.json');
}

export function getEvalDir(root, version) {
  return join(root, '.autopilot', 'eval', `v${version}`);
}

export function getEvaluationPath(root, version) {
  return join(root, '.autopilot', 'eval', `v${version}`, 'evaluation.md');
}

export function getDecisionPath(root, version) {
  return join(root, '.autopilot', 'eval', `v${version}`, 'decision.json');
}

export function getPromptsDir(root) {
  return join(root, '.autopilot', 'prompts');
}

export function getLogsDir(root) {
  return join(root, '.autopilot', 'logs');
}

export function getLogPath(root) {
  return join(root, '.autopilot', 'logs', 'orchestrator.log');
}

export function getPidPath(root) {
  return join(root, '.autopilot', 'orchestrator.pid');
}

export function getDevServerPidPath(root) {
  return join(root, '.autopilot', 'devserver.pid');
}

export function getDevServerLogPath(root) {
  return join(root, '.autopilot', 'logs', 'devserver.log');
}

export function getClaudeMdPath(root) {
  return join(root, 'CLAUDE.md');
}

// UXR paths
export function getUxrDir(root) {
  return join(root, '.autopilot', 'uxr');
}

export function getUxrHistoryPath(root) {
  return join(root, '.autopilot', 'uxr', 'history.md');
}

export function getUxrCycleDir(root, cycle) {
  return join(root, '.autopilot', 'uxr', 'cycles', `cycle-${cycle}`);
}

export function getUxrSessionsDir(root, cycle) {
  return join(root, '.autopilot', 'uxr', 'cycles', `cycle-${cycle}`, 'sessions');
}

export function getUxrSynthesisPath(root, cycle) {
  return join(root, '.autopilot', 'uxr', 'cycles', `cycle-${cycle}`, 'synthesis.md');
}

export function getUxrDecisionsPath(root, cycle) {
  return join(root, '.autopilot', 'uxr', 'cycles', `cycle-${cycle}`, 'decisions.json');
}

// Functional test paths
export function getFunctionalTestDir(root, version, run) {
  return join(root, '.autopilot', 'functional-test', `v${version}`, `run-${run}`);
}

export function getFunctionalTestScoresPath(root, version, run) {
  return join(root, '.autopilot', 'functional-test', `v${version}`, `run-${run}`, 'results.json');
}

// Brief paths
export function getBriefsDir(root) {
  return join(root, '.autopilot', 'briefs');
}

export function getBriefPath(root, briefId) {
  return join(root, '.autopilot', 'briefs', `${briefId}.md`);
}

export function getActiveBriefPath(root) {
  return join(root, '.autopilot', 'briefs', 'active.json');
}
