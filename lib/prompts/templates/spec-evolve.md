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
### Human steering (READ THIS FIRST — direct instructions from the product owner)
{{steering}}
### UXR synthesis (latest blind user testing analysis)
{{uxr_synthesis}}
### UXR history (accumulated insights from all user testing cycles)
{{uxr_history}}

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
3. Write `.autopilot/build/v{{version}}/plan.md`:
   - Ordered implementation steps
   - Each step should be a heading like `## Step 1: Description`
   - Each step completable in a single Claude session (~15-30 files)
   - Focus on the changes, not rebuilding everything
