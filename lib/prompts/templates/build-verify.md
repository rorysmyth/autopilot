Verify the build:
1. Run the test command: `{{test_command}}`
2. Start the dev server: `{{dev_command}}`
3. Check it responds at {{dev_url}}
4. Stop the dev server.

Write `.autopilot/build/v{{version}}/status.json`:
```json
{
  "completed": true or false,
  "testsPass": true or false,
  "devServerStarts": true or false,
  "deviations": ["list any deviations from spec"],
  "blockers": ["list any blockers"]
}
```

If the build has issues, try to fix them. Update the status.json with the final result.
