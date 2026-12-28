// M-082: the one door for friends who join from their own homes. A tunnel (scripts/online.ts) points at it; it hands out
// the built phone page and passes /socket.io/ on to the game server, and knows nothing else. The files are listed once at
// the start, so a request can only name one of them: no path of the disk ever comes from a request.
import { createServer, request, type IncomingHttpHeaders, type IncomingMessage, type Server } from 'node:http';
import { createReadStream, globSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { connect } from 'node:net';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';

/** Set by the gateway on everything it passes on (the player's address); a phone cannot set it. bind.ts: never a TV. */
export const REMOTE = 'x-millennials-remote';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.bin': 'application/octet-stream',
};
/** What brotli makes smaller; pictures, sound and video already are. */
const PACKED = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.wasm', '.glb', '.bin']);

interface Served { file: string; size: number; type: string; packed?: string; packedSize?: number }

/** Every file of a built page by its address. Unknown kinds of files (source maps too) are left out. */
export function pageFiles(root: string): Map<string, Served> {
  const files = new Map<string, Served>();
  for (const entry of globSync('**/*', { cwd: root, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name), type = TYPES[extname(file)];
    if (type) files.set('/' + file.slice(root.length).replace(/^[\\/]+/, '').replaceAll('\\', '/'), { file, size: statSync(file).size, type });
  }
  const index = files.get('/index.html');
  if (index) files.set('/', index);
  return files;
}

/** Brotli copies for the files that gain from it, kept in `cache` by content, so only the first start waits for them. */
export async function pack(files: Map<string, Served>, cache: string) {
  mkdirSync(cache, { recursive: true });
  const todo = [...new Set(files.values())].filter(({ file }) => PACKED.has(extname(file)));
  const next = async (): Promise<void> => {
    const served = todo.pop();
    if (!served) return;
    const bytes = readFileSync(served.file);
    const packed = join(cache, createHash('sha256').update(bytes).digest('hex').slice(0, 32) + '.br');
    let size = 0;
    try { size = statSync(packed).size; } catch {
      const small = await promisify(brotliCompress)(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length } });
      writeFileSync(packed + '.part', small);
      renameSync(packed + '.part', packed);
      size = small.length;
    }
    if (size < served.size * .95) Object.assign(served, { packed, packedSize: size });
    return next();
  };
  await Promise.all(Array.from({ length: 4 }, next));
}

/** The headers for the game server: the page's address is always the phone's, whatever the request claims. */
export function passedOn(headers: IncomingHttpHeaders, remote: string): IncomingHttpHeaders {
  // A `trailer` header makes Node throw while it passes the request on.
  const { [REMOTE]: _claimed, trailer: _trailer, ...rest } = headers;
  // Cloudflare's own header first; the other tunnels append the address they saw to x-forwarded-for.
  const seen = [headers['cf-connecting-ip'], headers['x-forwarded-for']].flat().find(Boolean)?.split(',').at(-1)?.trim();
  return { ...rest, origin: 'http://online:5174', [REMOTE]: (seen || remote).slice(0, 64) };
}

const isGame = (url = '') => /^\/socket\.io\/(\?|$|socket\.io\.js$)/.test(url);


export function gateway(files: Map<string, Served>, gamePort: number): Server {
  const remote = (req: IncomingMessage) => req.socket.remoteAddress ?? '';
  const server = createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (isGame(req.url)) {
      const passed = request({ host: '127.0.0.1', port: gamePort, method: req.method, path: req.url, headers: passedOn(req.headers, remote(req)) }, (reply) => {
        res.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.on('close', () => { if (!reply.complete) res.destroy(); });
        reply.pipe(res);
      });
      passed.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
      res.on('close', () => passed.destroy());
      req.pipe(passed);
      return;
    }
    const served = files.get((req.url ?? '').split('?')[0]!);
    if (!served) { res.writeHead(404).end(); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    // Built names carry their content's hash; the page itself and the icons do not.
    res.setHeader('Cache-Control', req.url!.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.setHeader('Content-Type', served.type);
    let file = served.file, start = 0, end = served.size - 1;
    if (served.packed) res.setHeader('Vary', 'Accept-Encoding');
    if (served.packed && /\bbr\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
      file = served.packed;
      end = served.packedSize! - 1;
      res.setHeader('Content-Encoding', 'br');
      // three.js counts unpacked bytes for the loading bar.
      res.setHeader('X-File-Size', served.size);
    } else {
      res.setHeader('Accept-Ranges', 'bytes');
      // iPhones play a video only from a server that knows ranges.
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      if (range && (range[1] || range[2])) {
        const from = range[1] ? Number(range[1]) : Math.max(0, served.size - Number(range[2]));
        const to = range[1] && range[2] ? Math.min(Number(range[2]), end) : end;
        if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${served.size}` }).end(); return; }
        start = from;
        end = to;
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${served.size}`);
      }
    }
    res.setHeader('Content-Length', end - start + 1);
    if (req.method === 'HEAD' || !served.size) { res.end(); return; }
    const stream = createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (!isGame(req.url)) { socket.destroy(); return; }
    const game = connect(gamePort, '127.0.0.1', () => {
      const lines = Object.entries(passedOn(req.headers, remote(req))).flatMap(([name, value]) => [value ?? []].flat().map((one) => `${name}: ${one}`));
      game.write([`GET ${req.url} HTTP/1.1`, ...lines, '', ''].join('\r\n'));
      game.write(head);
      socket.pipe(game).pipe(socket);
    });
    game.setNoDelay(true);
    (socket as typeof game).setNoDelay?.(true);
    game.on('error', () => socket.destroy());
    game.on('close', () => socket.destroy());
    socket.on('close', () => game.destroy());
  });
  return server;
}
