// M-025 step 0: the F2 editor's save, a Vite plugin for the TV page's DEV server only (`apply: 'serve'`): a
// production build (`npm run build`) has no endpoint and no editor. POST /__dev/layout with the layout JSON writes
// public/levels/apartment-layout.json; the game server sees the file change and sends it to every page.
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { LAYOUT_FILE, parseLayout } from '../shared/level/layout.ts';

export const LAYOUT_ENDPOINT = '/__dev/layout';
const file = fileURLToPath(new URL('../' + LAYOUT_FILE, import.meta.url));
const LOOPBACK = /^(?:127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/;

export function layoutEndpoint(target = file): Plugin {
  return {
    name: 'm025-layout-endpoint',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(LAYOUT_ENDPOINT, (req, res) => {
        const reply = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(body));
        };
        if (req.method !== 'POST') { reply(405, { ok: false, error: 'method' }); return; }
        // The dev server listens on the LAN (phones); only the machine running the game may write the file.
        if (!LOOPBACK.test(req.socket.remoteAddress ?? '')) { reply(403, { ok: false, error: 'remote' }); return; }
        // Only the TV page itself (same origin, JSON): another site open in the same browser cannot write it.
        const origin = req.headers.origin, host = req.headers.host;
        if (!origin || !host || origin !== `http://${host}` || !/^application\/json\b/.test(req.headers['content-type'] ?? '')) {
          reply(403, { ok: false, error: 'origin' });
          return;
        }
        let body = '';
        let size = 0;
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
          size += chunk.length;
          if (size > 256 * 1024) { reply(413, { ok: false, error: 'size' }); req.destroy(); return; }
          body += chunk;
        });
        req.on('end', async () => {
          if (res.writableEnded) return;
          let layout;
          try { layout = parseLayout(JSON.parse(body)); } catch { layout = undefined; }
          if (!layout) { reply(400, { ok: false, error: 'invalid' }); return; }
          try {
            await mkdir(dirname(target), { recursive: true });
            // Whole or not at all: the game server polls the file and must never read it half written.
            const temporary = target + '.tmp';
            await writeFile(temporary, JSON.stringify(layout, null, 2) + '\n');
            await rename(temporary, target);
            reply(200, { ok: true, pieces: layout.pieces.length });
          } catch (error) {
            reply(500, { ok: false, error: (error as Error).message });
          }
        });
      });
    },
  };
}
