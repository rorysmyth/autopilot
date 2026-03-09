# Autopilot: Autonomous Product Development System

## What This Is

A CLI tool that automates the entire product development cycle. You describe an idea and your target users in an interactive conversation, then walk away. The system autonomously researches, writes specs, builds, tests with simulated user personas, evaluates, evolves the spec, and loops until quality thresholds are met.

You come back to a versioned history of a product that's been getting better on its own — with specs, scores, decision logs, and branches you can explore.

---

## The Cycle

```
You: "Here's my idea. Here are the people who'd use it."
         │
         ▼
   ┌─ User Research Agents ────────────────────┐
   │  One per persona. Simulated conversations  │
   │  about needs, pain points, workflows.      │
   └────────────────┬──────────────────────────-┘
                    ▼
         Product Agent synthesizes
         research into spec v1
                    │
         ┌──────── ▼ ────────┐
         │   Build (Ralph)   │
         │   Fresh context   │
         │   per invocation  │
         └──────── ┬ ────────┘
                   ▼
   ┌─ Persona Agents test the product ─────────┐
   │  Navigate with agent-browser               │
   │  Grade each critical journey 1-10          │
   │  Surface what's missing, wrong, confusing  │
   └────────────────┬──────────────────────────-┘
                    ▼
         Product Agent evaluates:
         - Root cause of low scores
         - What to change next
         - Fork if two valid directions
         - Ship if thresholds pass
         - Pause if stuck
                    │
                    ▼
         Writes spec v(N+1)
                    │
                    ▼
              Back to Build
```

---

## Architecture

### Two modes

1. **Bootstrap (interactive)**: A guided conversation in Claude Code. You talk about your idea, Claude extracts the vision, personas, and critical user journeys. You approve. This is the only part that requires your presence.

2. **Autonomous loop (headless)**: A Node.js orchestrator script that calls `claude -p` (fresh context each time) for each stage. State lives entirely in files. Git branches version everything.

### Why fresh context per invocation

Research on Ralph Wiggum loops shows that Stop-hook loops (same session) degrade after 3-4 iterations because context accumulates. The bash loop pattern (fresh `claude -p` each time) stays sharp indefinitely. Files are the memory between invocations.

### Why Node.js for the orchestrator

- Proper process management (start/stop dev servers, handle SIGINT)
- Native JSON parsing (scores, state, config)
- Async HTTP for dev server health checks
- Already installed on any web dev machine

---

## File Structure

### After bootstrap

```
project/
├── .autopilot/
│   ├── config.json                    # Dev server, thresholds, limits
│   ├── state.json                     # Current phase, iteration, branch
│   ├── steering.md                    # Human edits this anytime to steer
│   ├── vision/
│   │   ├── vision.md                  # Product vision (your words, immutable north star)
│   │   ├── personas.json              # Target user personas
│   │   └── journeys.json             # Critical user journeys with thresholds
│   ├── research/
│   │   └── v1/
│   │       ├── findings.md            # Research synthesis
│   │       └── persona-sessions/
│   │           ├── persona-1.md       # Individual research session
│   │           └── persona-2.md
│   ├── spec/
│   │   ├── v1.md                      # Versioned specs
│   │   └── changelog.md              # What changed between versions and why
│   ├── build/
│   │   └── v1/
│   │       ├── plan.md                # Ordered build steps
│   │       ├── build-log.md           # What was built, problems encountered
│   │       └── status.json            # Build completion status
│   ├── test/
│   │   └── v1/
│   │       └── run-1/
│   │           ├── journey-1/
│   │           │   ├── persona-1.json # Score + transcript + issues
│   │           │   └── persona-2.json
│   │           ├── scores.json        # Aggregated scores (written by orchestrator)
│   │           └── screenshots/       # Captured during testing
│   ├── eval/
│   │   └── v1/
│   │       ├── evaluation.md          # Product agent's analysis
│   │       └── decision.json          # Next action: iterate/fork/ship/pause
│   ├── prompts/                       # Prompt templates (installed by CLI)
│   │   ├── research.md
│   │   ├── spec-write.md
│   │   ├── spec-evolve.md
│   │   ├── build.md
│   │   ├── build-step.md
│   │   ├── build-verify.md
│   │   ├── test-persona.md
│   │   └── evaluate.md
│   └── logs/
│       └── orchestrator.log
├── src/                               # The actual product (built by Claude)
├── package.json
└── ...
```

### Format decisions

- **JSON** for anything the orchestrator reads programmatically: config, state, scores, decisions, personas, journeys
- **Markdown** for anything humans or Claude read: vision, specs, research, evaluations, build logs, steering
- **Prompt templates** are markdown with `{{variable}}` placeholders — the orchestrator does string substitution before passing to `claude -p`

---

## Key File Schemas

### config.json

```json
{
  "projectName": "my-app",
  "devServer": {
    "startCommand": "npm run dev",
    "url": "http://localhost:5173",
    "healthCheck": "http://localhost:5173",
    "startupTimeoutMs": 30000
  },
  "testCommand": "npm test",
  "maxSpecVersions": 10,
  "maxTestRunsPerVersion": 3,
  "maxConsecutiveFailedBuilds": 3,
  "scoring": {
    "criticalThreshold": 7,
    "importantThreshold": 5,
    "niceToHaveThreshold": 3,
    "passingRequirement": "all_critical_pass"
  }
}
```

### state.json

```json
{
  "phase": "testing",
  "specVersion": 2,
  "testRun": 1,
  "forkActive": false,
  "forkBranches": null,
  "currentBranch": "autopilot/v2",
  "consecutiveNoImprovement": 0,
  "consecutiveBuildFailures": 0,
  "startedAt": "2026-03-08T10:00:00Z",
  "lastActivityAt": "2026-03-08T14:23:00Z",
  "completedAt": null,
  "error": null,
  "paused": false
}
```

### personas.json

```json
{
  "personas": [
    {
      "id": "persona-1",
      "name": "Sarah Chen",
      "age": 34,
      "occupation": "Marketing manager at a 50-person startup",
      "techComfort": "moderate",
      "currentWorkflow": "Uses spreadsheets and email to coordinate campaigns",
      "motivation": "Wants a single place to see campaign performance",
      "frustration": "Spends 2 hours/day copying data between tools",
      "abandonTrigger": "Would leave if setup takes more than 10 minutes"
    }
  ],
  "primaryPersona": "persona-1"
}
```

### journeys.json

```json
{
  "journeys": [
    {
      "id": "journey-1",
      "name": "Sign up and create first project",
      "personaIds": ["persona-1", "persona-2"],
      "priority": "critical",
      "startState": "User has never seen the app",
      "endState": "User has created a project and sees the dashboard",
      "steps": [
        "Navigate to the landing page",
        "Click 'Get started'",
        "Fill in signup form",
        "See onboarding prompt",
        "Create a project with name and description",
        "See the project dashboard"
      ]
    }
  ]
}
```

### scores.json (written by orchestrator after testing)

```json
{
  "specVersion": 2,
  "testRun": 1,
  "timestamp": "2026-03-08T14:23:00Z",
  "journeyScores": {
    "journey-1": {
      "name": "Sign up and create first project",
      "priority": "critical",
      "scores": {
        "persona-1": { "score": 8, "completed": true },
        "persona-2": { "score": 5, "completed": false }
      },
      "minScore": 5,
      "averageScore": 6.5,
      "passed": false
    }
  },
  "criticalJourneysPassed": false,
  "overallAverage": 6.5
}
```

### decision.json (written by evaluation agent)

```json
{
  "action": "iterate",
  "rationale": "Sign-up journey fails for persona-2 because the form has no field validation and the error messages are invisible on mobile viewport.",
  "specChanges": [
    "Add inline field validation to signup form",
    "Make error messages visible at all viewport sizes",
    "Add progress indicator to onboarding flow"
  ]
}
```

Fork variant:
```json
{
  "action": "fork",
  "rationale": "Two valid approaches to the onboarding flow.",
  "forkDescriptions": {
    "a": "Guided wizard — 4-step walkthrough with progress bar",
    "b": "Template picker — skip setup, start from a pre-built template"
  }
}
```

---

## The Vision Session (Bootstrap)

### How it works

1. User runs `autopilot init` in a project folder
2. CLI creates `.autopilot/` structure and writes a `CLAUDE.md` that guides the vision conversation
3. User runs `claude` in that directory
4. Claude sees the CLAUDE.md and conducts a structured conversation:

**Phase 1 — The Idea (5-10 min)**
- What is the product?
- What problem does it solve?
- Why does this problem matter?
- What exists today and why is it insufficient?
- Push back on vague answers.

**Phase 2 — The Users (5-10 min)**
- Who are the 2-4 types of people who'd use this?
- For each: skill level, context, motivation, current workflow
- Who is the PRIMARY user?
- Claude fills in details, user corrects

**Phase 3 — The Journeys (5-10 min)**
- For each persona: walk through their first 5 minutes
- What's the critical moment where they "get it" or leave?
- Define 3-7 user journeys with steps
- Classify each: critical / important / nice-to-have
- At least 2 must be critical

**Phase 4 — Constraints**
- Tech stack preferences
- Design preferences
- Explicit scope boundaries
- Dev server command and port

**Phase 5 — Review and Handoff**
- Claude presents back the complete vision, personas, journeys
- User reviews and corrects
- Claude writes all files
- User exits and runs `autopilot run`

### The handoff validation

`autopilot run` checks before starting:
- `vision.md` exists and is non-empty
- `personas.json` parses and has at least 1 persona
- `journeys.json` parses and has at least 1 critical journey
- `config.json` has valid devServer config
- Git repo is clean (no uncommitted changes)

---

## Prompt Templates

### Research Prompt

**Reads:** vision.md, personas.json, journeys.json, steering.md

```markdown
You are a user researcher. For each persona, simulate a research session.

Think deeply about:
- What would this person's actual workflow look like today (without this product)?
- What are their pain points, frustrations, workarounds?
- What would make them actually switch to this product?
- What would make them abandon it?
- What existing tools do they use? What mental models do they have?

## Inputs
### Vision
{{vision}}
### Personas
{{personas}}
### Journeys
{{journeys}}
### Human steering
{{steering}}

## Output
1. For each persona, write a research session to:
   `.autopilot/research/v{{version}}/persona-sessions/{{persona_id}}.md`

2. Write a synthesis to:
   `.autopilot/research/v{{version}}/findings.md`
   Contents: common themes, conflicting needs, prioritized features, recommended MVP scope, open questions.
```

**Completion:** Orchestrator checks for `findings.md` + at least one persona session file.

### Spec Write Prompt (v1)

**Reads:** vision.md, research findings, journeys.json, steering.md, project files

```markdown
You are a product engineer writing a technical specification.

## Inputs
### Vision
{{vision}}
### Research findings
{{research_findings}}
### Critical user journeys
{{journeys}}
### Human steering
{{steering}}

Examine the project directory to understand what already exists.

## Output
Write `.autopilot/spec/v{{version}}.md` including:
1. Overview — one paragraph
2. Tech stack — specific frameworks, versions
3. Architecture — components, data flow, state management
4. Pages/screens — every screen, what's on it, navigation
5. Data model — entities, fields, relationships
6. User journeys mapped to implementation — for each critical journey, exact UI interactions and system responses
7. Edge cases — empty states, errors, loading

Write `.autopilot/build/v{{version}}/plan.md`:
- Ordered implementation steps
- Each step completable in a single Claude session (~15-30 files)
- Dependencies between steps
- Which journey each step enables
```

### Spec Evolve Prompt (v2+)

**Reads:** previous spec, evaluation, decision, test scores, persona transcripts, steering.md

```markdown
You are evolving a product specification based on user testing feedback.

## Inputs
### Previous spec
{{previous_spec}}
### Test scores
{{scores}}
### Persona feedback
{{persona_transcripts}}
### Product evaluation
{{evaluation}}
### Decision
{{decision}}
### Human steering
{{steering}}

## Rules
1. Do NOT rewrite from scratch. Evolve.
2. Focus on the lowest-scoring critical journeys first.
3. If a journey scored well, don't change what made it work.
4. Be specific about what changes and why.

## Output
1. Write `.autopilot/spec/v{{version}}.md`
2. Append to `.autopilot/spec/changelog.md`:
   - Version number
   - What changed from previous version
   - Why (linked to specific test feedback)
3. Write `.autopilot/build/v{{version}}/plan.md`
```

### Build Prompt

The build stage splits across multiple `claude -p` calls to avoid context exhaustion.

**Per-step prompt:**
```markdown
You are a software engineer. Build step {{step_number}} of {{total_steps}}.

### Specification (full, for reference)
{{spec}}

### This step
{{step_instructions}}

### What's been built so far
{{build_log_summary}}

### Human steering
{{steering}}

## Rules
1. Follow the spec exactly. Do not add features not in the spec.
2. Follow existing project conventions.
3. Write clean, working code. No placeholders.
4. Do NOT repeat work from previous steps.

Append your progress to `.autopilot/build/v{{version}}/build-log.md`.
```

**Verify prompt (after all steps):**
```markdown
Verify the build:
1. Run the test command: `{{test_command}}`
2. Start the dev server: `{{dev_command}}`
3. Check it responds at {{dev_url}}
4. Stop the dev server.

Write `.autopilot/build/v{{version}}/status.json`:
{
  "completed": true/false,
  "testsPass": true/false,
  "devServerStarts": true/false,
  "deviations": ["list any deviations from spec"],
  "blockers": ["list any blockers"]
}
```

### User Testing Prompt (per persona per journey)

**Reads:** persona definition, journey definition, spec

```markdown
You are simulating a real user testing a web application.
You are NOT a QA engineer. You are a real person trying to accomplish a goal.

## Who you are
{{persona_description}}

Think as this person. Consider their tech skill, patience, expectations,
and what they'd find confusing vs. intuitive.

## What you're trying to do
{{journey_description}}

## Steps
{{journey_steps}}

## How to test
1. `agent-browser open {{dev_url}}`
2. `agent-browser snapshot -i` to see the page
3. Try each step as your persona would
4. At each step:
   - Describe what you see (as this persona)
   - Use agent-browser to interact
   - Screenshot: `agent-browser screenshot .autopilot/test/v{{version}}/run-{{run}}/screenshots/{{journey_id}}-step-{{step}}.png`
   - Note whether it worked, was confusing, or was broken

## Scoring guide
- 10: Delightful. Would tell friends.
- 8-9: Works well. Minor rough edges.
- 6-7: Gets the job done but frustrating. Might use if no alternative.
- 4-5: Barely functional. Would look for alternatives.
- 2-3: Mostly broken. Would abandon.
- 1: Completely non-functional.

## Output
Write `.autopilot/test/v{{version}}/run-{{run}}/{{journey_id}}/{{persona_id}}.json`:
{
  "personaId": "...",
  "personaName": "...",
  "journeyId": "...",
  "journeyName": "...",
  "completed": true/false,
  "score": 1-10,
  "stepsCompleted": N,
  "stepsTotal": M,
  "qualitativeFeedback": "2-3 paragraphs in persona voice",
  "issues": [
    {
      "step": 3,
      "severity": "critical|major|minor|cosmetic",
      "description": "What went wrong",
      "expected": "What should have happened",
      "actual": "What actually happened"
    }
  ],
  "positives": ["Things that worked well"]
}
```

### Evaluation Prompt

**Reads:** scores, persona transcripts, current spec, build log, previous scores (for trends), steering.md

```markdown
You are a product manager evaluating test results.

## Inputs
### Current scores
{{scores}}
### Previous scores
{{previous_scores}}
### Persona feedback
{{persona_transcripts}}
### Current spec
{{current_spec}}
### Build log
{{build_log}}
### Human steering (READ THIS FIRST)
{{steering}}

## Your task
1. Analyze what's working and what isn't
2. Identify ROOT CAUSES of low scores (not symptoms)
3. Consider score trends (improving? stalled? declining?)
4. Decide the next action

## Possible actions
- **iterate**: Path is right, implementation needs improvement. List specific changes.
- **fork**: Two valid approaches. Describe both clearly.
- **retest**: Scores seem unreliable (agent-browser issues, not product problems). Justify.
- **ship**: All critical journeys pass threshold. Product is ready.
- **pause**: Something fundamental is wrong. Human needs to intervene.

## Critical journey hierarchy
Not all feedback is equal. A critical journey scoring 4/10 is more important than
an important journey scoring 2/10. Focus the next iteration on critical failures first.
Niche use cases from individual personas should be logged but not derail the roadmap.

## Output
1. Write `.autopilot/eval/v{{version}}/evaluation.md`
2. Write `.autopilot/eval/v{{version}}/decision.json`
```

---

## Orchestrator Logic

### Main loop (pseudocode)

```
function run():
  validatePrerequisites()
  state = readState()

  while not state.paused and not state.completedAt:
    steering = readSteeringFile()

    switch state.phase:
      case "research":
        runResearch(state, steering)
        state.phase = "spec"

      case "spec":
        if state.specVersion == 1:
          runSpecWrite(state, steering)
        else:
          runSpecEvolve(state, steering)
        state.phase = "build"

      case "build":
        success = runBuild(state, steering)
        if not success:
          state.consecutiveBuildFailures++
          if state.consecutiveBuildFailures >= config.maxConsecutiveFailedBuilds:
            state.paused = true
            state.error = "Build stuck. Check build log."
            break
          continue  // retry build
        state.consecutiveBuildFailures = 0
        state.phase = "test"

      case "test":
        startDevServer()
        runPersonaTests(state, steering)
        stopDevServer()
        aggregateScores(state)
        state.phase = "eval"

      case "eval":
        decision = runEvaluation(state, steering)

        switch decision.action:
          case "iterate":
            checkForStall(state)  // tracks consecutiveNoImprovement
            state.specVersion++
            state.testRun = 1
            state.phase = "spec"
            gitBranch("autopilot/v" + state.specVersion)

          case "fork":
            runFork(state, decision)  // sequential: build+test A, build+test B, compare
            state.specVersion++
            state.phase = "spec"

          case "retest":
            state.testRun++
            if state.testRun > config.maxTestRunsPerVersion:
              state.phase = "spec"  // force spec evolution
              state.specVersion++
            else:
              state.phase = "test"

          case "ship":
            state.completedAt = now()
            print("Product shipped at spec v" + state.specVersion)

          case "pause":
            state.paused = true
            state.error = decision.rationale

    saveState(state)
    commitProgress("autopilot: " + state.phase + " v" + state.specVersion)
```

### Dev server management

```
function startDevServer():
  process = spawn(config.devServer.startCommand)
  savePid(process.pid)

  // Poll health check
  for attempt in 1..30:
    try:
      response = httpGet(config.devServer.healthCheck)
      if response.status == 200: return
    catch: pass
    sleep(1000)

  throw "Dev server didn't start within 30s"

function stopDevServer():
  pid = readPid()
  kill(pid, SIGTERM)
  wait(5000)
  if stillAlive(pid): kill(pid, SIGKILL)
```

### Fork handling

```
function runFork(state, decision):
  baseBranch = state.currentBranch

  // Fork A
  branchA = "autopilot/v" + (state.specVersion+1) + "-fork-a"
  gitCheckout(branchA, from=baseBranch)
  runSpecEvolve(state, direction=decision.forkDescriptions.a)
  runBuild(state)
  startDevServer()
  runPersonaTests(state)
  stopDevServer()
  scoresA = aggregateScores(state)

  // Fork B
  gitCheckout(baseBranch)
  branchB = "autopilot/v" + (state.specVersion+1) + "-fork-b"
  gitCheckout(branchB, from=baseBranch)
  runSpecEvolve(state, direction=decision.forkDescriptions.b)
  runBuild(state)
  startDevServer()
  runPersonaTests(state)
  stopDevServer()
  scoresB = aggregateScores(state)

  // Compare
  winner = compareScores(scoresA, scoresB)  // min critical score, then avg
  winnerBranch = winner == "a" ? branchA : branchB

  // Merge winner
  newBranch = "autopilot/v" + (state.specVersion+1)
  gitCheckout(newBranch, from=winnerBranch)
  state.currentBranch = newBranch

  // Log the fork result
  writeForkResults(state.specVersion+1, scoresA, scoresB, winner)
```

### Stall detection

```
function checkForStall(state):
  currentAvg = readLatestScores().overallAverage
  previousAvg = readPreviousScores().overallAverage

  if currentAvg < previousAvg + 0.5:
    state.consecutiveNoImprovement++
  else:
    state.consecutiveNoImprovement = 0

  if state.consecutiveNoImprovement >= 3:
    state.paused = true
    state.error = "Scores plateaued after 3 iterations. Human input needed."
```

### Error handling

| Error | Response |
|-------|----------|
| `claude -p` exits non-zero | Log, retry once. If still fails, pause. |
| Claude writes no output files | Retry with "you must write file X". If still nothing, pause. |
| Dev server won't start | Increment build failures. After 3, pause. |
| `agent-browser` not found | Skip visual testing, degrade to code-review mode. Warn user. |
| Malformed JSON from Claude | Strip markdown fences, fix trailing commas, retry once. |
| Scores never improve | After 3 stall cycles, pause. |
| Git conflicts | Should never happen (sequential). If so, pause. |
| Rate limiting | `claude -p` handles backoff internally. |

---

## Scoring System

### How it works

Each persona grades each journey 1-10 from their subjective experience. The orchestrator aggregates scores programmatically (not Claude).

### Threshold logic

A journey **passes** when its **minimum score across all relevant personas** meets threshold:

| Priority | Min score per persona | Meaning |
|----------|----------------------|---------|
| critical | 7 | Core value. Must work for everyone. |
| important | 5 | Expected functionality. Below 5 = broken. |
| nice-to-have | 3 | Polish. Below 3 = actively harmful. |

**The product ships when all critical journeys pass.**

### Why minimum, not average

If Maria scores 9 and James scores 3, the average is 6 — "passing." But James can't use the product. Minimum score ensures *every* persona has an acceptable experience on critical journeys.

### Score validation

The orchestrator checks each persona result:
1. Score is integer 1-10
2. If `completed: false`, score must be ≤ 5
3. `stepsCompleted` ≤ `stepsTotal`
4. `qualitativeFeedback` is at least 100 characters
5. Score ≤ 4 must include at least one critical/major issue

If validation fails: retry that persona-journey test once with corrective prompt. If still fails, flag as low reliability.

---

## Steering

### The file: `.autopilot/steering.md`

```markdown
# Steering

Write anything here. The product agent reads this at the start of every cycle.
Add priorities, change direction, veto decisions, request specific changes.
Delete or rewrite anytime — only current content matters.

---

(Write below this line)

```

### How it's incorporated

Every prompt template includes `{{steering}}` presented as:
```
### Human steering (READ THIS FIRST — direct instructions from the product owner)
{{steering}}
```

Near the top, labeled as priority instructions.

### Contradicting the vision

If steering contradicts the vision document, steering wins. The evaluation agent notes the contradiction and updates accordingly. If the contradiction is severe enough to invalidate the entire approach, the agent chooses `action: "pause"`.

---

## Branch Strategy

```
main                          # User's branch, untouched
autopilot/v1                  # First spec version
autopilot/v2                  # Second (branched from v1)
autopilot/v2-fork-a           # Fork A (temporary)
autopilot/v2-fork-b           # Fork B (temporary)
autopilot/v3                  # Winner merged here
```

All work happens on `autopilot/*` branches. User's `main` is never touched. Each spec version gets a new branch. The user can:
- `git diff main..autopilot/v3` — see everything the system built
- `git diff autopilot/v1..autopilot/v3` — see evolution
- `git checkout autopilot/v2` — run any version

---

## CLI Commands

### `autopilot init`

Creates `.autopilot/` structure, writes CLAUDE.md for vision session, prompt templates, default config, empty steering file.

Flags:
- `--force` — overwrite existing `.autopilot/`

Then tells user: "Run `claude` in this directory to start the vision session."

### `autopilot run`

Starts the autonomous loop (foreground process).

Flags:
- `--from <phase>` — start from specific phase (research/spec/build/test/eval)
- `--max-versions <N>` — override max spec versions
- `--verbose` — print Claude's raw output
- `--dry-run` — show what would happen without calling Claude

Traps Ctrl+C: finishes current `claude -p` call, saves state, stops dev server, exits cleanly.

### `autopilot stop`

Sends SIGTERM to running orchestrator (reads PID from `.autopilot/orchestrator.pid`).

### `autopilot pause` / `autopilot resume`

Sets `state.paused` flag. Resume calls `autopilot run`.

### `autopilot status`

```
Autopilot Status
================
Phase:          testing (spec v3, test run 2)
Branch:         autopilot/v3
Running since:  2h 34m ago
Last activity:  12m ago

Journey Scores (v3, run 1):
  ✗ Sign up and create project  [critical]  min=5  avg=6.3  (need 7)
  ✓ Share with team             [important]  min=6  avg=7.5  (need 5)
  ✓ Export to PDF               [nice-to-have] min=4 avg=5.0  (need 3)

Score Trend:
  v1: 3.2 → v2: 5.8 → v3: 6.3

Steering: (modified 45m ago)
  "Focus on the signup flow."
```

### `autopilot history`

Shows spec evolution with decisions and scores per version.

### `autopilot scores [--version N]`

Detailed score breakdown. Defaults to latest.

### `autopilot diff <v1> <v2>`

Spec diff + code diff between versions.

### `autopilot logs [--follow]`

Orchestrator log.

### `autopilot steer`

Opens steering.md in `$EDITOR`.

### `autopilot reset --to <version>`

Resets state to a version. Checks out its branch.

### `autopilot config [--edit]`

View or edit config.

---

## Dependencies

### Required

| Dependency | Purpose | Checked by |
|-----------|---------|------------|
| Node.js ≥ 18 | Orchestrator | `node --version` |
| Claude CLI | AI backbone | `claude --version` |
| Git | Versioning | `git --version` |

### Optional

| Dependency | Purpose | Without it |
|-----------|---------|------------|
| agent-browser | Visual user testing | Degrades to code-review testing |

`autopilot run` checks all prerequisites and prints status before starting.

---

## Honest Risks

### Simulated personas aren't real users
They catch functional breaks and navigation confusion, not taste issues. The steering file compensates — you inject taste judgments when you review.

### agent-browser + SPAs is fragile
React apps with complex state, animations, modals, and dynamic content can cause interaction failures. The system treats these as legitimate UX issues (if the tool can't figure out the UI, maybe a user can't either) — but this isn't always true. The evaluation agent can choose `retest` if it suspects infrastructure issues.

### Rate limiting on Max plan
A full cycle is ~15-20 `claude -p` invocations. Each cycle takes roughly 30-90 minutes depending on project complexity. `claude -p` handles backoff internally.

### Build determinism
Claude won't build identical code from the same spec twice. Fork comparison compares outcomes (scores), not implementations. This is fine.

### Context window on large builds
Mitigated by splitting builds into multiple `claude -p` calls (one per build plan step). Each gets the spec + its step + a summary of prior steps.
