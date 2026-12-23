// M-082: `npm run online` = one evening with friends at home. Builds the pages, opens one temporary https link to the
// phone page (server/gateway.ts) and starts the game with that link in the lobby's QR code. The TV page stays on this
// computer. Ctrl+C stops the game and closes the link. TUNNEL=none leaves the link out (a local test);
// PORT_SHIFT moves every port.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { Resolver } from 'node:dns/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { gateway, pack, pageFiles } from '../server/gateway.ts';

const at = (path: string) => fileURLToPath(new URL('../' + path, import.meta.url));
const shift = Number(process.env.PORT_SHIFT) || 0;
const ports = { server: 3000 + shift, tv: 5173 + shift, page: 5175 + shift };
const children: ChildProcess[] = [];
let stopping = false;
function stop(code: number, why?: string) {
  if (stopping) return;
  stopping = true;
  if (why) console.error('\n' + why);
  for (const child of children) child.kill('SIGTERM');
  // cloudflared would let open connections run on for 30 seconds: the link closes with the game.
  setTimeout(() => { for (const child of children) child.kill('SIGKILL'); process.exit(code); }, 1000);
}
// Whatever a stranger's request may break: the evening goes on. Before the start it is the end, and nothing stays behind.
let started = false;
process.on('uncaughtException', (error) => { if (started) console.error(error); else stop(1, String(error.stack ?? error)); });
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
process.on('SIGHUP', () => stop(0));

function build(page: 'host' | 'client', online: string) {
  const done = spawnSync(process.execPath, [at('node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error'],
    { cwd: at(page), stdio: 'inherit', env: { ...process.env, VITE_ONLINE: online } });
  if (done.status !== 0) { console.error(`The ${page} page could not be built.`); process.exit(1); }
}

/** cloudflared's quick tunnel: no account, a new address every time. The address comes once the edge knows it. */
function tunnel(): Promise<string> {
  return new Promise((resolve, reject) => {
    // --config: a config file for a named tunnel in ~/.cloudflared would switch quick tunnels off.
    // http2, not the default quic: after 40 s without a line (or a sleeping laptop) quic took 2 minutes to come back while a
    // phone was downloading, http2 20 to 40 s.
    const child = spawn('cloudflared', ['tunnel', '--config', '/dev/null', '--no-autoupdate', '--protocol', 'http2', '--url', `http://127.0.0.1:${ports.page}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(child);
    let said = '', url = '';
    const log = createWriteStream(at('logs/online-link.log'));
    const hear = (chunk: Buffer) => {
      log.write(chunk);
      if (said.length > 200_000) return;
      said += chunk;
      url ||= /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(said)?.[0] ?? '';
      if (url && said.includes('Registered tunnel connection')) resolve(url + '/');
    };
    child.stdout.on('data', hear);
    child.stderr.on('data', hear);
    child.on('error', (error) => reject((error as NodeJS.ErrnoException).code === 'ENOENT'
      ? new Error('cloudflared is not installed: brew install cloudflared') : error));
    child.on('exit', (code) => {
      reject(new Error(`The link could not be opened (cloudflared ended with ${code}).\n` + said.slice(-1500)));
      if (url && !stopping) console.error('\nThe link has closed. The round goes on here, but friends at home are out: Ctrl+C and npm run online for a new link.');
    });
    setTimeout(() => reject(new Error('The link did not open in 40 seconds.\n' + said.slice(-1500))), 40_000).unref();
  });
}

/** Cloudflare puts a new address into DNS only minutes later (199 s, 2026-12-23). A phone that asks too early is told "no
 *  such address", and its network may remember that for long. So the link is shown only once Cloudflare's own name servers
 *  know it; they are asked directly, because asking anybody else would leave that "no" with them. */
async function known(url: string) {
  const zone = await new Resolver().resolveNs('trycloudflare.com');
  const servers = (await Promise.all(zone.map((name) => new Resolver().resolve4(name)))).flat();
  const asked = new Resolver({ timeout: 3000, tries: 1 });
  asked.setServers(servers);
  const start = Date.now();
  for (let said = 0; Date.now() - start < 15 * 60_000; await new Promise((next) => setTimeout(next, 4000))) {
    if (stopping) return;
    try { if ((await asked.resolve4(new URL(url).hostname)).length) return; } catch { /* not yet */ }
    const minute = Math.floor((Date.now() - start) / 60_000);
    if (minute > said) { said = minute; console.log(`  still waiting for the link (${minute} min)`); }
  }
  throw new Error('Cloudflare did not publish the link in 15 minutes. Try npm run online again later.');
}

const listen = (server: ReturnType<typeof createServer>, port: number) => new Promise<void>((resolve, reject) => {
  server.once('error', reject);
  server.listen(port, '127.0.0.1', resolve);
});

try {
  console.log('Building the pages…');
  build('client', 'page');
  build('host', String(ports.server));
  const phone = pageFiles(at('client/dist'));
  await pack(phone, at('logs/.online'));
  await listen(gateway(phone, ports.server), ports.page);
  // The same file server for the TV page, on a port of its own that the link does not reach.
  await listen(gateway(pageFiles(at('host/dist')), ports.server), ports.tv);
  let url = `http://127.0.0.1:${ports.page}/`;
  if (process.env.TUNNEL !== 'none') {
    url = await tunnel();
    console.log('Waiting until Cloudflare has published the link. This took 3 minutes in our tests…');
    await known(url);
  }
  const game = spawn(process.execPath, [at('server/index.ts')],
    { stdio: 'inherit', env: { ...process.env, ONLINE_URL: url, SERVER_PORT: String(ports.server), TV_PORT: String(ports.tv) } });
  children.push(game);
  game.on('exit', (code) => stop(code ?? 1, 'The game server has stopped.'));
  started = true;
  console.log(`\nTV, on this computer    http://localhost:${ports.tv}/\nLink for your friends   ${url}\nKeep this window open. Ctrl+C ends the game and closes the link.`);
} catch (error) {
  stop(1, error instanceof Error ? error.message : String(error));
}
