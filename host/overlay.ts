import { livesGone } from '../shared/lives.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';
import { darkRooms } from '../shared/level/plush.ts';
import { COLORS, HZ, NOTEBOOK, REDROOM, ROUND, type Character } from '../shared/constants.ts';
import { liftLine } from '../shared/adita/story.ts';
import { landlady, lockup, adita, monitor, notebook, redDoor, ro, roomNames, stairwell, voice, voiceCut } from '../shared/strings.ro.ts';
import { RED, roomAt } from '../shared/level/apartment.ts';
import { createWindowNews, currentGoal, lectureLine, radiatorCount, thermostatWarning, windowCount } from '../shared/goal.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { feeds, roomOccupants, timer, two } from './cameras.ts';
import { createCaptions } from './chat.ts';
import { lost } from './focus.ts';
import { floorName } from './floorsign.ts';
import { FACES } from '../shared/lobby.ts';
import { heatLogo } from '../shared/levels.ts';
import { lineSeconds } from '../shared/voice-lines.ts';
import { HER_LINES } from '../shared/granny/door.ts';

const cream = '#fff6db';
const navy = '#111e2c';
const mint = '#76e2c2';
/** Act 3's cream, on dark red glass. */
const bone = '#f0e6d4';
const drip = new Path2D('M2 0h22c-3 1-4 3-4 7 0 3-1 4-2 4s-2-1-2-4-1-4-3-4-3 3-3 9c0 5-1 8-2.5 8S5 17 5 11 5 1 2 0z');

export function createOverlay(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const captions = createCaptions();
  let previous = '';
  // M-035: Nunito on glass, blue in acts 1 and 2, dark red in act 3 (`night`). The canvas cannot blur what is under it,
  // so the middle tile has a still, blurred when it was made.
  let night = false;
  const face = (px: number) => `900 ${px}px Nunito, "Avenir Next", system-ui, sans-serif`;
  const picture = (src: string) => { const image = new Image(); image.onload = () => { previous = ''; }; image.src = src; return image; };
  const still = picture(new URL('../shared/brand/room.jpg', import.meta.url).href);
  const nightStill = picture(new URL('../shared/brand/centre-horror.jpg', import.meta.url).href);
  const logo = picture(heatLogo);
  const nightLogo = picture(new URL('../shared/brand/logo-da-caldura-blood.webp', import.meta.url).href);
  const faces = Object.fromEntries((Object.keys(FACES) as Character[]).map((id) => [id, picture(FACES[id])])) as Record<Character, HTMLImageElement>;
  // The players' colours in act 3: the same ones, dimmed (Xer: saturation .6, brightness .74).
  const dim = ([r, g, b]: number[]) => {
    const grey = .213 * r + .715 * g + .072 * b;
    return [r, g, b].map((v) => Math.round((grey + (v - grey) * .6) * .74));
  };
  const dimmed = (hex: string) => `rgb(${dim([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))).join(' ')})`;
  const shade = (hex: string) => night ? dimmed(hex) : hex;
  const greyed = ([r, g, b]: number[]) => Array(3).fill(Math.round((.213 * r + .715 * g + .072 * b) * .8 + 12));
  /** Each face as a round picture on its colour, bright and dimmed, drawn once. M-104: `lost`, how much of it has gone grey, from
   *  the top down, with no line between. */
  const badges = new Map<string, HTMLCanvasElement>(), FADE = .08;
  function badge(id: Character, lost = 0) {
    const key = id + night + lost, face = faces[id];
    if (badges.has(key) || !face.complete || !face.naturalWidth) return badges.get(key);
    const size = 128;
    const art = document.createElement('canvas');
    art.width = art.height = size;
    const c = art.getContext('2d')!;
    c.beginPath();
    c.arc(size / 2, size / 2, size / 2, 0, 7);
    c.fillStyle = cream;
    c.fill();
    c.beginPath();
    c.arc(size / 2, size / 2, size / 2 - 6, 0, 7);
    c.fillStyle = COLORS[id];
    c.fill();
    c.clip();
    c.drawImage(face, -.09 * size, -.03 * size, 1.18 * size, 1.18 * size);
    if (night || lost) {
      const pixels = c.getImageData(0, 0, size, size);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const seen = [...pixels.data.subarray(i, i + 3)], now = night ? dim(seen) : seen, grey = greyed(now);
        const k = lost && Math.min(1, Math.max(0, (lost - Math.floor(i / 4 / size) / size) / FADE + .5));
        pixels.data.set(now.map((v, n) => Math.round(v + (grey[n] - v) * k)), i);
      }
      c.putImageData(pixels, 0, 0);
    }
    badges.set(key, art);
    return art;
  }
  void document.fonts.load('900 30px Nunito', 'a\u0103\u021b').then(() => { previous = ''; });
  const debug = new URLSearchParams(location.search).has('debug');
  let lastAlerts = 0;
  let flashUntil = 0;
  // Sebi's latest line, shown as a subtitle on the feed he is in.
  let said = 0;
  let caption = '';
  let captionUntil = 0;
  // M-039: Adiță's, on the stairwell's.
  let drunkSaid = '';
  // M-042: the last mistake in a floor's puzzle, on the feed it was made in.
  let slip: { text: string; room: string } | undefined;
  function pill(x: number, y: number, w: number, h: number, color: string | CanvasGradient, radius = h / 2) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  function text(value: string, x: number, y: number, size: number, color: string,
    align: CanvasTextAlign = 'left', mono = false) {
    ctx.fillStyle = color;
    ctx.font = mono ? 'bold ' + size + 'px ui-monospace, monospace' : face(size);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  /** Act 3's glass: a dark red tint, a red rim, light along its top edge. */
  function redGlass(x: number, y: number, w: number, h: number, radius = h / 2, tint = 'rgb(38 10 15 / .62)') {
    pill(x, y, w, h, tint, radius);
    const rim = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 40));
    rim.addColorStop(0, 'rgb(255 170 160 / .5)');
    rim.addColorStop(.3, 'rgb(214 72 72 / .38)');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /** The middle tile: the still, and the pane over it. */
  function glass(w: number, h: number) {
    const image = night ? nightStill : still;
    ctx.fillStyle = night ? '#1c070b' : '#0d1a36';
    ctx.fillRect(0, 0, w, h);
    if (image.complete && image.naturalWidth) ctx.drawImage(image, 0, 0, w, h);
    if (night) return redGlass(11, 11, w - 22, h - 22, 30);
    pill(11, 11, w - 22, h - 22, 'rgb(13 24 50 / .66)', 30);
    ctx.strokeStyle = '#ffffff40';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  /** The time, every digit in a cell of the same width so that it does not jump about each second. */
  function clock(value: string, right: number, y: number, size: number) {
    ctx.font = face(size);
    const cell = ctx.measureText('0').width;
    let x = right;
    for (const char of [...value].reverse()) {
      const width = /\d/.test(char) ? cell : ctx.measureText(char).width;
      text(char, x - width / 2, y, size, night ? bone : cream, 'center');
      x -= width;
    }
  }

  /** M-090: that a window has just opened, for a moment. */
  const windowNews = createWindowNews();
  let opening = '';

  function hud(w: number, h: number, remaining: string, state: Snapshot) {
    const ink = night ? bone : cream;
    glass(w, h);
    const x = w / 2;
    const top = h / 2 - 180;
    ctx.save();
    ctx.translate(x - 320, top);
    const npc = state.sebi;
    if (debug && npc) text(ro.sebi + ' · ' + monitor.states[npc.state] + ' · ' + monitor.visible + ' ' + npc.seen.length, 320, 14, 18, ink, 'center');
    const art = night ? nightLogo : logo;
    if (art.complete && art.naturalWidth) ctx.drawImage(art, 34, 22, 92 * art.naturalWidth / art.naturalHeight, 92);
    clock(remaining, 606, 58, 76);
    const count = radiatorCount(state);
    if (count) {
      text(count, 606, 110, 25, ink, 'right');
      // The windows beside them, in the blue of the window's tag while one is open.
      text(windowCount(state), 606 - ctx.measureText(count).width - 22, 110, 25, state.windows.length ? '#8fd4ff' : ink, 'right');
    }
    const hot = state.heating;
    const away = state.red && state.red.thermostat !== 'hung' && state.red.thermostat !== 'wall';
    const opened = state.heat?.open.length ?? 0;
    // M-090: the thermostat's trouble, for as long as it lasts.
    const warning = thermostatWarning(state);
    // M-026: the heating, most pressing first: the finale, the thermostat, the speed.
    const it = state.red?.thermostat, bearer = state.finale && state.players.find((p) => p.carrying === 'thermostat')?.character;
    const status = state.finale ? state.finale.phase === 'rush' ? monitor.heating : bearer ? redDoor.carried(ro.characters[bearer]) : it === 'floor' ? redDoor.floor : it === 'sebi' || it === 'table' ? redDoor.taken : ''
      : hot && state.temperature >= ROUND.target ? monitor.hold(Math.ceil((ROUND.holdTicks - state.holdTicks) / HZ))
      : state.stairs && state.red?.thermostat === 'carried' ? stairwell.carried
      : state.stairs && state.red?.thermostat === 'floor' ? redDoor.floor
      : state.stairs && state.red?.thermostat === 'sebi' ? redDoor.taken
      : state.red?.thermostat === 'hidden' ? state.stairs?.hello !== undefined && state.stairs.floor === TOP ? stairwell.seen : stairwell.gone
      : away ? redDoor.taken
      : warning ? warning
      // M-030 step 6: this round's pace for its player count, over the open radiators.
      : hot ? monitor.heating + (state.heat?.degreeSeconds && opened ? ' · ' + monitor.pace(state.heat.degreeSeconds / opened) : '') : opened ? '' : monitor.cooling;
    const line = 150, bar = 173, goalTop = 206, goalHeight = 70, watchTop = 284, watchHeight = 48;
    const fitted = [27, 24, 21, 18].find((px) => { ctx.font = face(px); return ctx.measureText(status).width <= (warning ? 392 : 410); }) ?? 16;
    if (warning) {
      ctx.font = face(fitted);
      pill(28, line - 19, ctx.measureText(warning).width + 28, 37, night ? '#a01420' : '#d61f45');
      text(warning, 42, line + 1, fitted, '#fff');
    } else text(status, 34, line, fitted, ink);
    const target = ' / ' + monitor.degrees(ROUND.target);
    text(target, 606, line, 30, ink, 'right');
    text(String(state.temperature), 606 - ctx.measureText(target).width, line, 30,
      night ? hot ? '#ffb36b' : ink : hot ? '#ffd92e' : '#8adbf9', 'right');
    const width = 572 * state.temperature / ROUND.target;
    pill(34, bar, 572, 22, night ? 'rgb(255 220 210 / .16)' : '#ffffff38');
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(34, bar, 572, 22, 11);
    ctx.clip();
    const warm = ctx.createLinearGradient(34, 0, 34 + Math.max(1, width), 0);
    warm.addColorStop(0, night ? '#6d0c14' : '#4db4ff');
    warm.addColorStop(1, night ? '#d01c2a' : '#ffd92e');
    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.roundRect(34, bar, width, 22, 11);
    ctx.fill();
    ctx.restore();
    if (night) {
      // Blood hangs from the level of the bar.
      ctx.save();
      ctx.translate(34 + width - 14, bar + 21);
      ctx.scale(.5, .5);
      ctx.fillStyle = '#c01724';
      ctx.fill(drip);
      ctx.restore();
    }
    // M-090: what to do now, always there but for the moment that says a window has opened.
    const goal = currentGoal(state), alarm = !!opening, todo = opening || goal.text, also = alarm ? '' : goal.also;
    if (todo) {
      pill(34, goalTop, 572, goalHeight, alarm ? '#bfe6ff' : night ? 'rgb(255 220 210 / .14)' : '#ffd92e', 18);
      const say = todo + (!alarm && state.red?.thermostat === 'ice' && state.red.inside && state.red.found.length < REDROOM.need ? ' · ' + redDoor.ice(state.red.found.length, REDROOM.need) : '');
      const fits = [27, 25, 23, 21].find((n) => { ctx.font = face(n); return wrap(say, 536).length <= 2; }) ?? 19;
      ctx.font = face(fits);
      const rows = wrap(say, 536);
      rows.forEach((value, i) => text(value, 320, goalTop + goalHeight / 2 + (also ? -11 : 2) + (i - (rows.length - 1) / 2) * (fits + 3), fits, alarm || !night ? navy : bone, 'center'));
      if (also) text(also, 320, goalTop + goalHeight / 2 + 19, 21, night ? bone : navy, 'center');
    }
    pill(34, watchTop, 572, watchHeight, night ? 'rgb(150 18 30 / .5)' : '#ffffff1f', 21);
    const row = watchTop + watchHeight / 2;
    ctx.strokeStyle = night ? '#ff8a80' : '#5fe3a1';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(70, row, 15, 0, 7);
    ctx.moveTo(70, row - 9);
    ctx.lineTo(70, row);
    ctx.lineTo(76, row + 4);
    ctx.stroke();
    ctx.lineCap = 'butt';
    const phase = npc?.cycle?.phase;
    const urgent = !!state.lockup?.shut || !npc?.shut && (state.tick < flashUntil || npc?.state === 'GoToThermostat' || phase === 'signs' || phase === 'hunt' || !!npc?.sweep && !npc.way);
    // Sebi's own line, most pressing first: the alert, the gas-bill safe window, whom he lectures, the next alert.
    // M-032: on the climb only where he is; the objective has its own row (M-090).
    // M-055: somebody is locked in Baia 2: that comes before all of it.
    const locked = state.lockup?.shut ? state.players.filter((p) => p.locked === 'in').map((p) => ro.characters[p.character]) : [];
    const lecture = lectureLine(state);
    const watch = locked.length ? lockup.told(locked) : npc?.sweep && npc.sweep !== 'warn' && !npc.way ? stairwell.searching : npc?.state === 'Stairs' && !npc.away ? stairwell.sebi
      : npc?.shut ? monitor.shutIn(roomNames[npc.shut])
      : state.tick < flashUntil ? monitor.alert
      // M-026: the signs and the hunt beat everything; the tea is a safe window like the gas bill.
      : phase === 'signs' ? monitor.signs
      : phase === 'hunt' ? monitor.hunting
      : phase === 'release' && npc?.cycle ? monitor.tea(npc.cycle.left)
      : lecture ? lecture
      : npc?.away ? monitor.calm
      : npc?.state === 'GoToThermostat' ? monitor.approaching
      : npc?.left ? monitor.safe(npc.left)
      : npc?.nextAlert ? monitor.next(npc.nextAlert) : monitor.calm;
    // The label keeps its place while the line fits beside it; a long line gets the whole row, a very long one two lines.
    const labelAt = 98, endAt = 586;
    ctx.font = face(26);
    const room = endAt - labelAt - ctx.measureText(monitor.watch).width - 22;
    const wide = (px: number) => { ctx.font = face(px); return ctx.measureText(watch).width; };
    const size = [24, 21].find((px) => wide(px) <= room);
    const color = urgent ? '#ffb0a0' : night ? bone : mint;
    if (size) text(monitor.watch, labelAt, row + 2, 26, ink);
    const px = size ?? [25, 21].find((n) => wide(n) <= endAt - labelAt) ?? 20;
    ctx.font = face(px);
    const lines = size ? [watch] : wrap(watch, endAt - labelAt);
    // Act 3 starts a line without the label where the label would be.
    const left = night && !size;
    lines.forEach((value, i) => text(value, left ? labelAt : endAt, row + 2 + (i - (lines.length - 1) / 2) * 21, px, color, left ? 'left' : 'right'));
    ctx.restore();
  }

  /** Break `value` into lines no wider than `max` in the current font. */
  function wrap(value: string, max: number) {
    const lines: string[] = [];
    for (const word of value.split(' ')) {
      const next = lines.length ? lines[lines.length - 1] + ' ' + word : word;
      if (lines.length && ctx.measureText(next).width <= max) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    return lines;
  }

  // A hidden player's mark: the TV knows, Sebi does not.
  function closedEye(x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    pill(-15, -15, 30, 30, night ? bone : cream);
    ctx.strokeStyle = navy;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.quadraticCurveTo(0, 6, 9, -4);
    for (const dx of [-6, 0, 6]) {
      ctx.moveTo(dx, 1);
      ctx.lineTo(dx * 1.3, 6);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** M-035: the colour of everyone this camera shows, as a strip along its top, shared out between them. */
  function strip(list: Character[], away: Set<Character>, w: number) {
    const part = (w - 7 + 5) / list.length;
    list.forEach((id, i) => {
      ctx.globalAlpha = away.has(id) ? .4 : 1;
      ctx.fillStyle = shade(COLORS[id]);
      ctx.fillRect(3.5 + i * part, 3.5, part - 5, 13.5);
    });
    ctx.globalAlpha = 1;
  }
  /** M-041: their faces, each round on its player's colour, in one row bottom left: smaller from three on. No names.
   *  A hidden one is dimmed with a closed eye. Returns the height the row takes. */
  function occupants(list: Character[], hiding: Set<Character>, away: Set<Character>, h: number, lost: Map<Character, number>) {
    // M-104: from 16 °C on they stay large, to be read from the sofa: how grey a face is says how many lives are gone.
    const size = list.length > 2 && !night ? 37 : 55, y = h - 15 - size;
    list.forEach((id, i) => {
      const x = 15 + i * (size + 7), hidden = hiding.has(id), part = lost.get(id) ?? 0;
      // A phone that dropped mid-round keeps its face, faded, until it is back.
      ctx.globalAlpha = away.has(id) ? .4 : hidden ? .72 : 1;
      const own = shade(COLORS[id]), rgb = own.startsWith('#') ? [1, 3, 5].map((k) => parseInt(own.slice(k, k + 2), 16)) : own.match(/\d+/g)!.map(Number);
      const grey = `rgb(${greyed(rgb).join(' ')})`, fill = ctx.createLinearGradient(0, y, 0, y + size), rim = size * .07;
      const edge = part && (rim + part * (size - 2 * rim)) / size;
      fill.addColorStop(0, part ? grey : own);
      if (part) { fill.addColorStop(edge - FADE / 2, grey); fill.addColorStop(edge + FADE / 2, own); }
      fill.addColorStop(1, own);
      pill(x, y, size, size, fill);
      const art = badge(id, part);
      if (art) ctx.drawImage(art, x + rim, y + rim, size - 2 * rim, size - 2 * rim);
      ctx.globalAlpha = 1;
      if (hidden) closedEye(x + size * .8, y + size * .8, size / 55);
    });
    return list.length && size + 6;
  }

  /** M-026: the room's radiator under the REC tag, glowing orange while open. */
  /** The radiator of this room: grey bars + OPRIT when closed; orange bars when open, with heat waves while it heats
   *  (open but the thermostat off or taped: no waves, nothing comes out). */
  function radiator(w: number, open: boolean, warm: boolean, shown: boolean) {
    if (!shown) return;
    const x = w - 129, y = night ? 69 : 64;
    if (night) redGlass(x, y, 114, 39, undefined, open ? 'rgb(122 40 14 / .74)' : undefined);
    else pill(x, y, 110, 36, open ? '#5a1f0cd9' : '#101925d9', 10);
    const bars = open ? 5 : 3;
    for (let k = 0; k < bars; k++) pill(x + 12 + k * 9, y + 8, 6, 20, open ? warm ? '#ff8a4c' : '#a8603e' : night ? '#d3b9b0' : '#6d7f92', 2);
    if (open && warm) {
      ctx.strokeStyle = '#ffc27a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const dx of [70, 82, 94]) {
        ctx.moveTo(x + dx, y + 30);
        ctx.bezierCurveTo(x + dx - 5, y + 22, x + dx + 5, y + 14, x + dx, y + 6);
      }
      ctx.stroke();
    } else if (!open) text(monitor.off, x + (night ? 74 : 72), y + (night ? 21 : 19), night ? 17 : 14, night ? '#d3b9b0' : '#8fa1b3', 'center');
  }
  /** The thermostat hangs in this room: a small dial, green when it heats, red when off, taped when Sebi taped it. */
  function thermostatTag(w: number, on: boolean, taped: boolean, flash: boolean) {
    const x = w - 129, y = night ? 113 : 106;
    if (night) redGlass(x, y, 114, 39, undefined, flash ? '#c81b25' : undefined);
    else pill(x, y, 110, 36, flash ? '#c81b25' : '#101925d9', 10);
    pill(x + 10, y + 7, 30, 22, on ? '#2fe37a' : '#ff3348', 5);
    text(monitor.dial, x + 25, y + 19, 16, navy, 'center');
    if (taped) {
      ctx.fillStyle = '#d8c79a';
      ctx.save();
      ctx.translate(x + 25, y + 18);
      ctx.rotate(-.5);
      ctx.fillRect(-20, -4, 40, 8);
      ctx.restore();
    }
    text(on ? monitor.on : taped ? monitor.tape : monitor.off, x + 74, y + (night ? 21 : 19), 15, night ? bone : '#ffffff', 'center');
  }

  /** An open window in this room: a frame with one leaf swung in, under the tags that are there already. */
  function windowTag(w: number, slot: number) {
    const x = w - 129, y = (night ? 69 : 64) + slot * (night ? 44 : 42);
    if (night) redGlass(x, y, 114, 39);
    else pill(x, y, 110, 36, '#bfe6ff', 10);
    ctx.strokeStyle = night ? '#bfe6ff' : navy;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x + 10, y + 8, 24, 21);
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 8);
    ctx.lineTo(x + 22, y + 29);
    // The leaf that stands open.
    ctx.moveTo(x + 34, y + 8);
    ctx.lineTo(x + 27, y + 13);
    ctx.lineTo(x + 27, y + 33);
    ctx.lineTo(x + 34, y + 29);
    ctx.stroke();
    text(monitor.windowOpen, x + 73, y + (night ? 21 : 19), 14, night ? '#bfe6ff' : navy, 'center');
  }

  /** M-044: who found a page, on a scrap of squared paper under the room's name. */
  function scrap(value: string) {
    ctx.save();
    ctx.font = face(25);
    const w = ctx.measureText(value).width + 44, h = 52;
    ctx.translate(18, 92);
    ctx.rotate(-.012);
    ctx.beginPath();
    ctx.moveTo(0, 3);
    for (let x = 14; x < w; x += 14) ctx.lineTo(x, x % 28 ? 0 : 4);
    ctx.lineTo(w, 2);
    ctx.lineTo(w - 3, h * .5);
    ctx.lineTo(w, h - 2);
    for (let x = w - 14; x > 0; x -= 14) ctx.lineTo(x, Math.round(x) % 3 ? h : h - 4);
    ctx.lineTo(0, h - 3);
    ctx.closePath();
    ctx.shadowColor = '#000b';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#efe7d4';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    ctx.fillStyle = '#56789a33';
    for (let x = 10; x < w; x += 13) ctx.fillRect(x, 0, 1.5, h);
    for (let y = 10; y < h; y += 13) ctx.fillRect(0, y, w, 1.5);
    ctx.fillStyle = '#9a1219';
    ctx.fillRect(0, 0, 7, h);
    text(value, 24, h / 2 + 1, 25, '#2a1a16');
    ctx.restore();
  }

  /** `wide`: the landing fills the screen (M-052): only what is said is written on it. */
  return (state: Snapshot, wide = false) => {
    const date = new Date();
    const stamp = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join(':');
    const remaining = timer(state.tick, state.extra);
    const roster = feeds.map((feed) => roomOccupants(state, feed.id));
    const hiding = new Set(state.players.filter((p) => p.hidden).map((p) => p.character));
    const away = new Set(state.players.filter((p) => !p.connected).map((p) => p.character));
    const npc = state.sebi;
    if (npc && npc.alerts > lastAlerts) {
      lastAlerts = npc.alerts;
      flashUntil = state.tick + 2 * HZ;
    }
    // The fake voice (M-029) has no caption on the TV: it is heard only on the phones, from an empty room.
    if (npc?.say && npc.say.n !== said && !npc.say.from) {
      said = npc.say.n;
      caption = (npc.say.cut !== undefined && voiceCut[npc.say.id]) || (voice[npc.say.id] ?? '');
      // At least until the sound has ended (M-057).
      captionUntil = npc.say.tick + Math.max(3 * HZ, caption.length * 1.4, ((npc.say.cut ?? lineSeconds(npc.say.id, !!npc.say.horror) ?? 0) + .4) * HZ);
    }
    if (npc?.say?.off !== undefined) captionUntil = Math.min(captionUntil, npc.say.off);
    // M-026: in an act 3 hunt the cameras lose him; no caption on a feed either (it would give his room away: the
    // phones still hear him, positioned).
    const speaking = npc && state.tick < captionUntil && !lost(state) ? roomAt(npc) : undefined;
    // M-096: Proprietara in the front door, on the hall's camera; he answers after her.
    const hers = state.visit?.line, she = hers && state.tick - hers.tick < ((HER_LINES[hers.id]?.seconds ?? 0) + .4) * HZ ? landlady.name + ': ' + landlady.lines[hers.id] : '';
    // M-085: what the players say, under the camera that shows them. Sebi and Adiță come first.
    const chat = captions(state);
    const lift = state.stairs?.lift?.from, drunk = lift === undefined ? state.stairs?.adita?.line : liftLine((state.tick - lift) / HZ);
    drunkSaid = drunk ? adita.lines[drunk.id] ?? '' : '';
    const mistake = state.stairs?.mistake;
    slip = mistake && state.tick - mistake.tick < 2.5 * HZ ? { room: roomAt(mistake),
      text: stairwell.mistakes[mistake.kind] + (mistake.hurry ? ' ' + stairwell.hurry : '') } : undefined;
    const find = state.pages?.last && state.tick - state.pages.last.tick < NOTEBOOK.sayTicks ? state.pages.last : undefined;
    // M-056: the cameras of the rooms a plush animal goes from and to are gone for a moment: nobody sees it leave.
    const gone = darkRooms(state);
    opening = windowNews(state);
    const faded = new Map(state.players.map((p) => [p.character, livesGone(p)]));
    const key = [[...faded.values()].join(), opening, gone.join(), canvas.width, !!slip, find?.tick, canvas.height, remaining, stamp, state.temperature, state.heating,
      Math.floor(state.holdTicks / HZ), npc?.state, npc?.nextAlert, state.tick < flashUntil, npc?.cycle?.phase, npc?.cycle?.left,
      debug && npc?.seen.length, ...roster, [...hiding].join(), [...away].join(), state.windows.join(), npc?.left, state.knock && state.tick - state.knock.tick < 2 * HZ && state.knock.tick,
      speaking && said, state.act, state.red?.thermostat, state.red?.found.length, state.red?.inside,
      state.heat?.open.join(), JSON.stringify(state.heat?.thermostat), state.heat?.thermostat.shown && state.tick % 10 < 6,
      state.players.find((p) => p.carrying === 'thermostat')?.character, JSON.stringify(state.stairs && { ...state.stairs, plush: undefined }), npc?.away, npc?.sweep, wide, lectureLine(state), drunkSaid, JSON.stringify(chat)].join('|');
    if (key === previous) return;
    previous = key;
    night = state.act === 3;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / 1920, canvas.height / 1080);
    if (wide) {
      const spoken = drunkSaid ? adita.name + ': ' + drunkSaid : chat.find((one) => one.room === RED.door)?.text;
      if (!spoken) return;
      const middle = canvas.width / scale / 2, foot = canvas.height / scale - 90, line = spoken;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.font = face(42);
      const long = ctx.measureText(line).width + 72;
      pill(middle - long / 2, foot - 40, long, 80, '#07101ad9', 18);
      text(line, middle, foot, 42, cream, 'center');
      ctx.restore();
      return;
    }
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
      // The camera behind the red door has no name, and its picture is red.
      const landing = !!state.stairs && id === RED.door;
      if (gone.includes(id)) {
        ctx.fillStyle = '#050507';
        ctx.fillRect(0, 0, w, h);
      }
      const behind = state.act === 3 && id === RED.door && !landing;
      if (behind) {
        ctx.fillStyle = '#7a000030';
        ctx.fillRect(0, 0, w, h);
      }
      strip(roster[i], away, w);
      const name = landing ? stairwell.room + (state.stairs!.floor ? ' · ' + floorName(state.stairs!.floor) : '') : behind ? redDoor.room : roomNames[id];
      if (night) {
        ctx.font = face(31);
        redGlass(15, 25, ctx.measureText(name).width + 66, 54);
        pill(36, 44, 16, 16, '#ff3b41');
        text(name, 61, 54, 31, behind ? '#ff8a80' : bone);
        redGlass(w - 129, 25, 114, 39);
      } else {
        text(name, 22, 38, 30, '#ffffff');
        pill(w - 129, 19, 110, 36, '#101925d9', 10);
      }
      const rec = night ? 45 : 37;
      pill(w - 116, rec - 7, 14, 14, night ? '#ff3b41' : '#ff574c');
      text(monitor.recording, w - 92, rec + 1, 18, night ? bone : '#ffffff');
      text(stamp, w - 21, h - 35, 23, night ? bone : '#ffffff', 'right', true);
      const chips = occupants(roster[i], hiding, away, h, faded);
      // M-104: another floor's radiators and windows mean nothing.
      const ours = !state.stairs || state.stairs.floor === 0 || state.stairs.floor === HOME;
      radiator(w, !!state.heat?.open.includes(id), state.heating, ours && !(state.act === 3 && id === RED.door));
      const stat = state.heat?.thermostat;
      const dial = !!stat && stat.room === id && !stat.carried && (stat.room === 'sebi' || stat.shown || !stat.on || !!stat.tape) && (!state.red || state.red.thermostat === 'hung');
      if (ours && state.windows.includes(id as 'kitchen')) windowTag(w, dial ? 2 : 1);
      if (stat && dial) {
        thermostatTag(w, stat.on && !stat.tape, !!stat.tape, !!stat.shown && state.tick % 10 < 6);
      }
      if (find && roomAt(find) === id) scrap(notebook.found(ro.characters[find.character], state.pages!.found, state.pages!.total));
      if (state.knock?.room === id && state.tick - state.knock.tick < 2 * HZ) {
        pill(w / 2 - 120, h / 2 - 34, 240, 68, '#07101ad9', 14);
        text(monitor.knock, w / 2, h / 2, 40, '#ffd658', 'center');
      }
      const said = she && id === 'hall' ? she : speaking === id && caption ? ro.sebi + ': ' + caption : landing && drunkSaid ? adita.name + ': ' + drunkSaid : slip?.room === id ? slip.text : chat.find((one) => one.room === id)?.text ?? '';
      if (said) {
        ctx.font = face(22);
        const lines = wrap(said, w - 80);
        const top = h - 24 - Math.max(46, chips) - lines.length * 28;
        pill(26, top - 8, w - 52, lines.length * 28 + 14, '#07101ad9', 10);
        lines.forEach((line, n) => text(line, w / 2, top + 13 + n * 28, 22, cream, 'center'));
      }
      ctx.strokeStyle = state.act === 3 ? '#0d0a0a' : navy;
      ctx.lineWidth = 7;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }
    ctx.translate(w, h);
    hud(w, h, remaining, state);
    ctx.restore();
  };
}
