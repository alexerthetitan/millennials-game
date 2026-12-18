import { COLORS, HZ, ROUND, type Character } from '../shared/constants.ts';
import { monitor, ro, roomNames } from '../shared/strings.ro.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { feeds, roomOccupants, timer, two } from './cameras.ts';

const cream = '#fff6db';
const navy = '#111e2c';
const mint = '#76e2c2';

export function createOverlay(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  let previous = '';
  const debug = new URLSearchParams(location.search).has('debug');
  let lastAlerts = 0;
  let flashUntil = 0;

  function pill(x: number, y: number, w: number, h: number, color: string, radius = h / 2) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  function text(value: string, x: number, y: number, size: number, color: string,
    align: CanvasTextAlign = 'left', mono = false) {
    ctx.fillStyle = color;
    ctx.font = mono ? 'bold ' + size + 'px ui-monospace, monospace' : '800 ' + size + 'px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function hud(w: number, h: number, remaining: string, state: Snapshot) {
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, w, h);
    const x = w / 2;
    const top = h / 2 - 180;
    ctx.save();
    ctx.translate(x - 320, top);
    const npc = state.sebi;
    const heading = debug && npc
      ? ro.sebi + ' · ' + monitor.states[npc.state] + ' · ' + monitor.visible + ' ' + npc.seen.length
      : monitor.time.toLocaleUpperCase('ro');
    text(heading, 320, 38, 22, '#b3c9d6', 'center');
    text(remaining, 320, 104, 96, cream, 'center', true);
    const hot = state.heating;
    const accent = hot ? '#ffae65' : '#8adbf9';
    const status = hot && state.temperature >= ROUND.target
      ? monitor.hold(Math.ceil((ROUND.holdTicks - state.holdTicks) / HZ))
      : hot ? monitor.heating : monitor.cooling;
    text(status, 43, 186, 28, cream);
    text(monitor.degrees(state.temperature), 595, 186, 34, accent, 'right');
    pill(43, 217, 450, 18, '#35475a');
    const width = 450 * state.temperature / ROUND.target;
    if (width) pill(43, 217, width, 18, accent);
    for (let i = 1; i < ROUND.target; i++) {
      ctx.fillStyle = navy;
      ctx.fillRect(43 + i * 450 / ROUND.target, 217, 2, 18);
    }
    pill(37 + width, 211, 13, 30, accent);
    text(monitor.degrees(ROUND.target), 597, 228, 28, '#ffb076', 'right');
    pill(38, 266, 564, 66, '#203449', 17);
    pill(69, 274, 17, 50, mint, 4);
    pill(60, 281, 35, 36, mint, 9);
    pill(64, 285, 27, 28, navy, 6);
    ctx.strokeStyle = mint;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(77, 290);
    ctx.lineTo(77, 299);
    ctx.lineTo(85, 303);
    ctx.stroke();
    text(monitor.watch, 114, 301, 26, cream);
    const urgent = state.tick < flashUntil || npc?.state === 'GoToThermostat';
    const watch = state.tick < flashUntil ? monitor.alert
      : npc?.state === 'GoToThermostat' ? monitor.approaching
      : npc?.nextAlert ? monitor.next(npc.nextAlert) : monitor.calm;
    text(watch, 576, 301, 25, urgent ? '#ff795d' : mint, 'right');
    ctx.restore();
  }

  // A hidden player keeps their chip, dimmed, with a closed-eye icon: the TV knows, Sebi does not.
  function closedEye(x: number, y: number) {
    ctx.save();
    ctx.strokeStyle = navy;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 3);
    ctx.quadraticCurveTo(x, y + 8, x + 11, y - 3);
    for (const dx of [-7, 0, 7]) {
      ctx.moveTo(x + dx, y + 3);
      ctx.lineTo(x + dx * 1.3, y + 8);
    }
    ctx.stroke();
    ctx.restore();
  }

  function occupants(list: Character[], hiding: Set<Character>, away: Set<Character>, h: number) {
    let x = 20;
    for (const id of list) {
      const label = ro.characters[id];
      const hidden = hiding.has(id);
      ctx.font = '800 23px "Avenir Next", system-ui, sans-serif';
      const icon = hidden ? 30 : 0;
      const width = Math.ceil(ctx.measureText(label).width) + 32 + icon;
      // A phone that dropped mid-round keeps its chip, faded, until it is back.
      ctx.globalAlpha = away.has(id) ? .4 : hidden ? .72 : 1;
      pill(x, h - 57, width, 38, COLORS[id], 11);
      ctx.globalAlpha = 1;
      if (hidden) closedEye(x + 24, h - 40);
      text(label, x + icon + (width - icon) / 2, h - 37, 23, navy, 'center');
      x += width + 6;
    }
  }

  return (state: Snapshot) => {
    const date = new Date();
    const stamp = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join(':');
    const remaining = timer(state.tick);
    const roster = feeds.map((feed) => roomOccupants(state, feed.id));
    const hiding = new Set(state.players.filter((p) => p.hidden).map((p) => p.character));
    const away = new Set(state.players.filter((p) => !p.connected).map((p) => p.character));
    const npc = state.sebi;
    if (npc && npc.alerts > lastAlerts) {
      lastAlerts = npc.alerts;
      flashUntil = state.tick + 2 * HZ;
    }
    const key = [canvas.width, canvas.height, remaining, stamp, state.temperature, state.heating,
      Math.floor(state.holdTicks / HZ), npc?.state, npc?.nextAlert, state.tick < flashUntil,
      debug && npc?.seen.length, ...roster, [...hiding].join(), [...away].join()].join('|');
    if (key === previous) return;
    previous = key;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / 1920, canvas.height / 1080);
    const w = canvas.width / 3 / scale;
    const h = canvas.height / 3 / scale;
    ctx.save();
    ctx.scale(scale, scale);
    for (let i = 0; i < feeds.length; i++) {
      const { slot, id } = feeds[i];
      ctx.save();
      ctx.translate(slot % 3 * w, Math.floor(slot / 3) * h);
      const fade = ctx.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, '#07101ad9');
      fade.addColorStop(.26, '#07101a00');
      fade.addColorStop(.73, '#07101a00');
      fade.addColorStop(1, '#07101aaa');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);
      text(roomNames[id], 22, 38, 30, '#ffffff');
      pill(w - 129, 19, 110, 36, '#101925d9', 10);
      pill(w - 116, 30, 14, 14, '#ff574c');
      text(monitor.recording, w - 92, 38, 18, '#ffffff');
      text(stamp, w - 21, h - 35, 23, '#ffffff', 'right', true);
      occupants(roster[i], hiding, away, h);
      ctx.strokeStyle = navy;
      ctx.lineWidth = 7;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }
    ctx.translate(w, h);
    hud(w, h, remaining, state);
    ctx.restore();
  };
}
