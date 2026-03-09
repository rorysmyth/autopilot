import { spawn } from 'node:child_process';
import { readConfig } from '../state/config.js';
import { getConfigPath } from '../state/paths.js';

export async function config(root, args) {
  const edit = args.includes('--edit');

  if (edit) {
    const editor = process.env.EDITOR || process.env.VISUAL || 'vi';
    const configPath = getConfigPath(root);

    return new Promise((resolve, reject) => {
      const child = spawn(editor, [configPath], { stdio: 'inherit' });
      child.on('close', (code) => {
        if (code === 0) {
          console.log('Config updated.');
          resolve();
        } else {
          reject(new Error(`Editor exited with code ${code}`));
        }
      });
    });
  }

  const cfg = await readConfig(root);
  console.log(JSON.stringify(cfg, null, 2));
}
