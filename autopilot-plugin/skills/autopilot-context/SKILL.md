# Autopilot Context

This skill auto-activates when a `.autopilot/` directory exists in the project.
It loads project context to inform your responses.

## Activation
Trigger: `.autopilot/` directory exists in the project root.

## What to load
When activated, read and internalize:
1. `.autopilot/vision/vision.md` — product vision
2. `.autopilot/vision/personas.json` — user personas
3. `.autopilot/vision/journeys.json` — user journeys
4. `.autopilot/uxr/history.md` — accumulated UXR insights
5. `.autopilot/steering.md` — current human steering input
6. `.autopilot/briefs/active.json` — active feature brief (if any)

## How to use
- Reference the vision when making product decisions
- Consider persona needs when designing UI/UX
- Check UXR history before suggesting UX changes (don't repeat past failures)
- Respect the steering file — it's direct instructions from the product owner
- If a brief is active, scope your work to the brief's boundaries

## Commands available
- `/autopilot-vision` — run a full product vision session
- `/autopilot-brief` — create a feature brief for iteration
- `autopilot run` — start the autonomous development loop (CLI)
- `autopilot status` — check current progress (CLI)
- `autopilot brief list` — list all feature briefs (CLI)
