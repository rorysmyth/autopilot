import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { getBriefsDir, getBriefPath, getActiveBriefPath } from '../state/paths.js';
import { updateState } from '../state/index.js';

export async function brief(root, args) {
  const subcommand = args[0];

  switch (subcommand) {
    case 'list':
      return await listBriefs(root);
    case 'active':
      return await showActiveBrief(root);
    case 'new':
      return await createBrief(root, args.slice(1).join(' '));
    case 'clear':
      return await clearActiveBrief(root);
    default:
      console.log(`Usage:
  autopilot brief list              List all briefs
  autopilot brief active            Show the active brief
  autopilot brief new "description" Create a new feature brief
  autopilot brief clear             Clear the active brief`);
  }
}

async function listBriefs(root) {
  const briefsDir = getBriefsDir(root);
  if (!existsSync(briefsDir)) {
    console.log('No briefs directory. Run `autopilot init` first.');
    return;
  }

  try {
    const files = await readdir(briefsDir);
    const briefs = files.filter((f) => f.endsWith('.md'));

    if (briefs.length === 0) {
      console.log('No briefs yet. Create one with `autopilot brief new "description"`');
      return;
    }

    // Check active
    let activeId = null;
    const activePath = getActiveBriefPath(root);
    if (existsSync(activePath)) {
      try {
        const active = JSON.parse(await readFile(activePath, 'utf-8'));
        activeId = active.briefId;
      } catch {}
    }

    console.log('Feature Briefs:');
    for (const file of briefs) {
      const id = file.replace('.md', '');
      const isActive = id === activeId;
      const content = await readFile(getBriefPath(root, id), 'utf-8');
      const firstLine = content.split('\n').find((l) => l.trim()) || '(empty)';
      console.log(`  ${isActive ? '→' : ' '} ${id}: ${firstLine.replace(/^#\s*/, '')}`);
    }
  } catch (e) {
    console.error(`Error listing briefs: ${e.message}`);
  }
}

async function showActiveBrief(root) {
  const activePath = getActiveBriefPath(root);
  if (!existsSync(activePath)) {
    console.log('No active brief. Create one with `autopilot brief new "description"`');
    return;
  }

  try {
    const active = JSON.parse(await readFile(activePath, 'utf-8'));
    console.log(`Active brief: ${active.briefId}`);
    console.log(`Created: ${active.createdAt}`);
    console.log('');

    const briefContent = await readFile(getBriefPath(root, active.briefId), 'utf-8');
    console.log(briefContent);
  } catch (e) {
    console.error(`Error reading active brief: ${e.message}`);
  }
}

async function createBrief(root, description) {
  if (!description?.trim()) {
    console.error('Usage: autopilot brief new "feature description"');
    process.exit(1);
  }

  const briefsDir = getBriefsDir(root);
  await mkdir(briefsDir, { recursive: true });

  // Generate ID from description
  const briefId = description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

  const briefPath = getBriefPath(root, briefId);
  await writeFile(
    briefPath,
    `# ${description}\n\nCreated: ${new Date().toISOString()}\n\n## Description\n${description}\n`
  );

  // Set as active
  const activePath = getActiveBriefPath(root);
  await writeFile(
    activePath,
    JSON.stringify(
      {
        briefId,
        description,
        createdAt: new Date().toISOString(),
      },
      null,
      2
    ) + '\n'
  );

  // Update state
  await updateState(root, (state) => {
    state.activeBrief = briefId;
  });

  console.log(`Brief created: ${briefId}`);
  console.log(`Set as active. Run \`autopilot run\` to start brief-scoped development.`);
}

async function clearActiveBrief(root) {
  const activePath = getActiveBriefPath(root);
  try {
    const { unlink } = await import('node:fs/promises');
    await unlink(activePath);
  } catch {}

  await updateState(root, (state) => {
    state.activeBrief = null;
  });

  console.log('Active brief cleared.');
}
