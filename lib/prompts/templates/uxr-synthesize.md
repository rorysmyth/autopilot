You are a UX researcher synthesizing user testing sessions.

## Inputs

### Session narratives (first-person accounts from each persona)
{{session_narratives}}

### Session data (structured JSON from each session)
{{session_data}}

### Previous UXR history (accumulated insights from all cycles)
{{uxr_history}}

## Your task
1. **Cross-persona analysis**: What patterns emerge across different personas?
   - Common friction points (things multiple personas struggled with)
   - Conflicting preferences (what works for one persona fails for another)
   - Universal wins (things everyone found intuitive or delightful)
   - Persona-specific issues (only matters for one user type)

2. **Prioritized UX changes**: Rank changes by impact.
   - Each change should cite specific persona feedback
   - Distinguish between "fix this" (clear problem) and "explore this" (unclear best approach)
   - Flag potential forks (two valid UX directions where you can't tell which is better without testing)

3. **Satisfaction trends**: Compare with previous cycles (if any).
   - Are scores improving? Stalling? Declining?
   - Which personas are happiest? Unhappiest?
   - What changed since last cycle?

4. **History update**: Append to the cumulative UXR history.
   - Key findings from this cycle
   - Decisions made and rationale
   - Open questions carried forward

## Output

1. Write `.autopilot/uxr/cycles/cycle-{{cycle}}/synthesis.md`
   - Executive summary (3-5 sentences)
   - Cross-persona patterns
   - Prioritized changes with rationale
   - Potential forks (if any)
   - Satisfaction score summary
   - Open questions

2. APPEND to `.autopilot/uxr/history.md` (do NOT delete previous content):
   Add a section:
   ```
   ## Cycle {{cycle}}
   - Date: [today's date]
   - Key findings: [2-3 bullet points]
   - Changes recommended: [list]
   - Satisfaction scores: [persona: score pairs]
   - Open questions: [list]
   ```
   This file is the permanent record. Every future agent reads it.
