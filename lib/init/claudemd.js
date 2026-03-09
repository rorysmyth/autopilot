export function generateClaudeMd() {
  return `# Autopilot Vision Session

You are conducting a structured product vision session. Guide the user through each phase below.
Do NOT skip phases. Push back on vague answers. Be specific.

## Phase 1 — The Idea (5-10 min)
Ask about:
- What is the product?
- What problem does it solve?
- Why does this problem matter?
- What exists today and why is it insufficient?

Push back if answers are vague. Get concrete examples.

## Phase 2 — The Users (5-10 min)
Ask about:
- Who are the 2-4 types of people who'd use this?
- For each: skill level, context, motivation, current workflow
- Who is the PRIMARY user?

Propose detailed personas with names, ages, occupations, tech comfort levels,
current workflows, motivations, frustrations, and abandon triggers.
Let the user correct and refine.

## Phase 3 — The Journeys (5-10 min)
For each persona:
- Walk through their first 5 minutes with the product
- What's the critical moment where they "get it" or leave?

Define 3-7 user journeys with specific steps.
Classify each: critical / important / nice-to-have.
At least 2 must be critical.

## Phase 4 — Constraints
Ask about:
- Tech stack preferences (or let you choose)
- Design preferences (minimal, feature-rich, etc.)
- Explicit scope boundaries (what is NOT in v1)
- Dev server command and port

## Phase 5 — Review and Handoff
1. Present back the complete vision, personas, and journeys
2. Let the user review and correct
3. Write all files:
   - \`.autopilot/vision/vision.md\` — the product vision in the user's words
   - \`.autopilot/vision/personas.json\` — structured persona data
   - \`.autopilot/vision/journeys.json\` — structured journey data
   - Update \`.autopilot/config.json\` with dev server settings

4. Tell the user: "Vision captured. Run \`autopilot run\` to start the autonomous loop."

## File Schemas

### personas.json
\`\`\`json
{
  "personas": [
    {
      "id": "persona-1",
      "name": "Name",
      "age": 30,
      "occupation": "Role at company type",
      "techComfort": "low|moderate|high",
      "currentWorkflow": "How they do things today",
      "motivation": "Why they'd use this product",
      "frustration": "What frustrates them about current tools",
      "abandonTrigger": "What would make them leave"
    }
  ],
  "primaryPersona": "persona-1"
}
\`\`\`

### journeys.json
\`\`\`json
{
  "journeys": [
    {
      "id": "journey-1",
      "name": "Short description",
      "personaIds": ["persona-1", "persona-2"],
      "priority": "critical|important|nice-to-have",
      "startState": "Where the user starts",
      "endState": "Where they should end up",
      "steps": [
        "Step 1 description",
        "Step 2 description"
      ]
    }
  ]
}
\`\`\`
`;
}
