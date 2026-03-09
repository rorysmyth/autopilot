import { spawn } from 'node:child_process';
import { writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { info, error as logError } from '../output/logger.js';

export async function runClaude(prompt, options = {}) {
  const { cwd = process.cwd(), verbose = false, dryRun = false, allowedTools } = options;

  if (dryRun) {
    await info(`[DRY RUN] Would invoke claude -p (${prompt.length} chars)`);
    return { exitCode: 0, stdout: '', stderr: '' };
  }

  // Write prompt to a temp file to avoid argument length limits
  const tmpFile = join(tmpdir(), `autopilot-prompt-${randomBytes(4).toString('hex')}.md`);
  await writeFile(tmpFile, prompt);

  const args = ['-p', '--dangerously-skip-permissions', '--verbose'];
  if (allowedTools) {
    for (const tool of allowedTools) {
      args.push('--allowedTools', tool);
    }
  }

  await info(`Invoking claude -p (${prompt.length} chars)`);

  return new Promise((resolve, reject) => {
    const child = spawn('claude', args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: (() => { const e = { ...process.env }; delete e.CLAUDECODE; return e; })(),
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
      if (verbose) process.stdout.write(data);
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
      if (verbose) process.stderr.write(data);
    });

    // Pipe the prompt through stdin
    child.stdin.write(prompt);
    child.stdin.end();

    child.on('error', async (err) => {
      await cleanup(tmpFile);
      reject(new Error(`Failed to start claude: ${err.message}`));
    });

    child.on('close', async (code) => {
      await cleanup(tmpFile);
      resolve({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}

export async function runClaudeWithRetry(prompt, options = {}) {
  const result = await runClaude(prompt, options);

  if (result.exitCode !== 0) {
    await logError(`claude -p exited with code ${result.exitCode}, retrying once...`);
    const retry = await runClaude(prompt, options);
    if (retry.exitCode !== 0) {
      await logError(`claude -p retry also failed (code ${retry.exitCode})`);
    }
    return retry;
  }

  return result;
}

export function cleanJsonOutput(raw) {
  let cleaned = raw.trim();

  // Strip markdown code fences
  cleaned = cleaned.replace(/^```json\s*/m, '');
  cleaned = cleaned.replace(/^```\s*$/m, '');
  cleaned = cleaned.replace(/```$/m, '');

  // Fix trailing commas before } or ]
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  return cleaned;
}

export function parseJsonSafe(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return JSON.parse(cleanJsonOutput(raw));
    } catch (e) {
      return null;
    }
  }
}

async function cleanup(tmpFile) {
  try {
    await unlink(tmpFile);
  } catch {}
}
