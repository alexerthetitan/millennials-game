import { randomInt } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { PORT, TICK_MS } from '../shared/constants.ts';
import { bind, type Hub } from './bind.ts';
import { Room } from './room.ts';

const require = createRequire(import.meta.url);
const { Server } = require('socket.io');
const QRCode = require('qrcode-terminal/vendor/QRCode');
const interfaces = networkInterfaces();
const addresses = Object.entries(interfaces)
  .sort(([a], [b]) => Number(b === 'en0') - Number(a === 'en0'))
  .flatMap(([, entries]) => entries ?? [])
  .filter((entry) => entry.family === 'IPv4' && !entry.internal)
  .map((entry) => entry.address);
const lan = process.env.LAN_IP || addresses[0] || '127.0.0.1';
const url = 'http://' + lan + ':5174/';
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const room = new Room(Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join(''));
const qr = new QRCode(-1, 0);
qr.addData(url);
qr.make();
const matrix = (qr.modules as boolean[][]).map((row) => row.map(Number).join('')).join('\n');

const http = createServer();
const io: Hub = new Server(http, {
  cors: { origin: /^http:\/\/[^/]+:517[34]$/ },
  maxHttpBufferSize: 8192,
});
const tick = bind(io, room, url, matrix);
http.listen(PORT, '0.0.0.0', () => {
  console.log('\nHost     http://' + lan + ':5173/\nPhone    ' + url + '\nRoom     ' + room.code + '\n');
  setInterval(tick, TICK_MS);
});
