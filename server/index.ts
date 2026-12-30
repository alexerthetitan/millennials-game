import { randomInt } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { PORT, TICK_MS, LEVELS } from '../shared/constants.ts';
import { bind, HEARTBEAT, type Hub } from './bind.ts';
import { errorLog } from './errors.ts';
import { Room } from './room.ts';
import { keepTicking } from './ticker.ts';
import { FALSES, HITS, type Force } from './scares.ts';
import { shadeSpot } from '../shared/level/shades.ts';
import type { Scare } from '../shared/protocol.ts';
import { readLayout, watchLayout } from './layout.ts';
import { currentLayout, useLayout } from '../shared/level/layout.ts';

const require = createRequire(import.meta.url);
// M-046: whatever nobody caught is logged and the round goes on. Before the server listens (the port is taken) it is the
// end, as ever: there is no round yet.
const failed = errorLog(fileURLToPath(new URL('../logs/server-errors.log', import.meta.url)));
let listening = false;
process.on('uncaughtException', (error) => {
  if (listening) { failed(error, 'uncaught'); return; }
  console.error(error);
  process.exit(1);
});
const { Server } = require('socket.io');
const QRCode = require('qrcode-terminal/vendor/QRCode');
const interfaces = networkInterfaces();
const addresses = Object.entries(interfaces)
  .sort(([a], [b]) => Number(b === 'en0') - Number(a === 'en0'))
  .flatMap(([, entries]) => entries ?? [])
  .filter((entry) => entry.family === 'IPv4' && !entry.internal)
  .map((entry) => entry.address);
const lan = process.env.LAN_IP || addresses[0] || '127.0.0.1';
// M-082 (scripts/online.ts): the link of the evening. The server then listens to this machine only: the TV page is on
// it, and the players come through the gateway.
const online = process.env.ONLINE_URL;
const port = Number(process.env.SERVER_PORT) || PORT, tvPort = Number(process.env.TV_PORT) || 5173;
const url = online || 'http://' + lan + ':5174/';
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
// M-030 step 11: the TV opens on the mode screen; START goes through a loading screen with READY, then the opening scene
// (M-076; NO_OPENING=1 leaves it out, for browser checks).
const room = new Room(Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join(''), Date.now, { flow: true, opening: !process.env.NO_OPENING, levels: LEVELS });
// Dev: SCARE=mirror/behind npm run dev plays that scare (or false alarm: SCARE=tv/frozen) whenever its moment comes, without the
// director's clocks. The names: HITS and FALSES in scares.ts. SCARE=shade/hall-west: the black silhouette (SHADE_SPOTS).
const [scare, variant] = (process.env.SCARE ?? '').split('/');
if (scare) {
  if (scare === 'shade' && shadeSpot(variant)) room.shades.force = variant;
  else if (scare in HITS && (!variant || ([...HITS[scare as Scare], ...FALSES[scare as Scare]] as string[]).includes(variant))) room.force({ scare, variant } as Force);
  else console.error('SCARE: there is no ' + process.env.SCARE);
}
const qr = new QRCode(-1, 0);
qr.addData(url);
qr.make();
const matrix = (qr.modules as boolean[][]).map((row) => row.map(Number).join('')).join('\n');

const http = createServer();
const io: Hub = new Server(http, {
  cors: { origin: online ? `http://localhost:${tvPort}` : /^http:\/\/[^/]+:517[34]$/ },
  maxHttpBufferSize: 8192,
  ...HEARTBEAT,
});
// M-025: the furniture layout from the F2 editor, before the first page connects; a saved change reaches every page.
useLayout(readLayout());
if (currentLayout()) console.log(`layout: ${currentLayout()!.pieces.length} pieces moved or hidden`);
watchLayout((layout) => {
  if (!useLayout(layout)) return;
  console.log(`layout: changed, ${layout?.pieces.length ?? 0} pieces moved or hidden`);
  room.relayout();
  io.to('layout').emit('layout', layout ?? null);
});
// (Read anew each time: the laptop may change its Wi-Fi during the evening.)
const own = () => Object.values(networkInterfaces()).flatMap((entries) => entries ?? []).map(({ address }) => address);
const tick = bind(io, room, url, matrix, { layout: currentLayout, failed, tvPort, own });
http.listen(port, online ? '127.0.0.1' : '0.0.0.0', () => {
  listening = true;
  console.log('\nHost     http://' + (online ? 'localhost:' + tvPort : lan + ':5173') + '/\nPhone    ' + url + '\nRoom     ' + room.code + '\n');
  keepTicking(tick, TICK_MS);
});
