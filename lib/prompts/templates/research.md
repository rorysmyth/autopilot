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
### Human steering (READ THIS FIRST — direct instructions from the product owner)
{{steering}}
### UXR History (accumulated user research insights from previous cycles)
{{uxr_history}}

## Output
1. For each persona, write a research session to:
   `.autopilot/research/v{{version}}/persona-sessions/{{persona_id}}.md`

   Write one file per persona. Use each persona's `id` field as the filename.

2. Write a synthesis to:
   `.autopilot/research/v{{version}}/findings.md`
   Contents: common themes, conflicting needs, prioritized features, recommended MVP scope, open questions.
