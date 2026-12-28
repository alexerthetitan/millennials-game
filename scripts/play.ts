// M-181: `npm run play` = an evening on the home network. The pages are built first, so a phone asks for one script instead of the
// 1,259 small files `npm run dev` gives it, keeps what it has (the names carry their content's hash) and downloads the whole game
// ahead (client/download.ts). Same addresses as `npm run dev`; for working on the game stay with that one. Ctrl+C stops it.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gateway, pack, pageFiles } from '../server/gateway.ts';

const at = (path: string) => fileURLToPath(new URL('../' + path, import.meta.url));
// The phones' and the TV's addresses are fixed: the game server lets only these two in (server/index.ts).
const pages = [['client', 5174], ['host', 5173]] as const;
const GAME = 3000;

console.log('Building the pages…');
for (const [page] of pages) {
  const done = spawnSync(process.execPath, [at('node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error'], { cwd: at(page), stdio: 'inherit' });
  if (done.status !== 0) { console.error(`The ${page} page could not be built.`); process.exit(1); }
}
for (const [page, port] of pages) {
  const files = pageFiles(at(page + '/dist'));
  // The TV's page is on this computer: nothing to gain from smaller files. The first time the phones' take a moment.
  if (page === 'client') await pack(files, at('logs/.online'));
  const server = gateway(files, GAME);
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(port, '0.0.0.0', resolve); })
    .catch((error: Error) => { console.error(`${error.message}\nIs the game running already (npm run dev)? Stop it there first.`); process.exit(1); });
}
process.on('uncaughtException', (error) => console.error(error));
const game = spawn(process.execPath, [at('server/index.ts')], { stdio: 'inherit' });
const stop = () => { game.kill('SIGTERM'); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('SIGHUP', stop);
game.on('exit', (code) => process.exit(code ?? 0));
