# Autopilot Brief — Feature Iteration

You are running a mini vision session for a new feature within an existing product.
This is for post-ship iteration — the product already works, and we're adding/improving a specific feature.

## Step 1 — Understand the feature
Ask the user:
- What feature do you want to add or improve?
- Why now? What triggered this?
- Which users care most about this?

## Step 2 — Quick context check
Read these files if they exist:
- `.autopilot/vision/vision.md` — original product vision
- `.autopilot/vision/personas.json` — existing personas
- `.autopilot/vision/journeys.json` — existing journeys
- `.autopilot/uxr/history.md` — UXR history (what users have said)

Summarize relevant context back to the user.

## Step 3 — Define scope
With the user, define:
- What's in scope for this brief?
- What's explicitly out of scope?
- Which existing journeys are affected?
- Any new journeys needed?
- Success criteria (how do we know it's good?)

## Step 4 — Write the brief
Write `.autopilot/briefs/{brief-id}.md` with:
- Feature name
- Problem statement
- Affected personas and journeys
- Scope (in/out)
- Success criteria
- Relevant UXR insights

## Step 5 — Activate
Write `.autopilot/briefs/active.json`:
```json
{
  "briefId": "feature-name-slug",
  "description": "One-line description",
  "createdAt": "ISO timestamp"
}
```

Tell the user: "Brief created and activated. Run `autopilot run` to start brief-scoped development, or `autopilot brief clear` to deactivate."
