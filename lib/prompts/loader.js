import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPromptsDir } from '../state/paths.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EMBEDDED_DIR = join(__dirname, 'templates');

export async function loadPrompt(root, templateName, variables = {}) {
  // Try project-local prompts first, fall back to embedded
  let template;
  const projectPath = join(getPromptsDir(root), templateName);
  try {
    template = await readFile(projectPath, 'utf-8');
  } catch {
    template = await readFile(join(EMBEDDED_DIR, templateName), 'utf-8');
  }

  return substituteVariables(template, variables);
}

export function substituteVariables(template, variables) {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    if (key in variables) {
      return variables[key];
    }
    return match; // Leave unmatched placeholders as-is
  });
}

export async function loadFileContent(path) {
  try {
    return await readFile(path, 'utf-8');
  } catch {
    return '';
  }
}
