import { spawn } from 'node:child_process';
import { getSteeringPath } from '../state/paths.js';

export async function steer(root) {
  const editor = process.env.EDITOR || process.env.VISUAL || 'vi';
  const steeringPath = getSteeringPath(root);

  console.log(`Opening ${steeringPath} in ${editor}...`);

  return new Promise((resolve, reject) => {
    const child = spawn(editor, [steeringPath], { stdio: 'inherit' });
    child.on('close', (code) => {
      if (code === 0) {
        console.log('Steering updated. Changes take effect on the next cycle.');
        resolve();
      } else {
        reject(new Error(`Editor exited with code ${code}`));
      }
    });
  });
}
