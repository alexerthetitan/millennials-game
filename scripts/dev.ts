import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
const processes = [
  spawn(process.execPath, ['server/index.ts'], { stdio: 'inherit' }),
  ...['host', 'client'].map((cwd, index) =>
    spawn(process.execPath, [vite, '--host', '0.0.0.0', '--strictPort', '--port', String(5173 + index)],
      { cwd, stdio: 'inherit' })),
];
let stopping = false;
function shutdown(code: number) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of processes) child.kill('SIGTERM');
}
for (const child of processes) child.on('exit', (code) => shutdown(code ?? 1));
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
