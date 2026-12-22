import { COLORS, HZ, REDROOM, ROUND, type Character } from '../shared/constants.ts';
import { monitor, redDoor, ro, roomNames, stairwell, voice } from '../shared/strings.ro.ts';
import { heaters, RED, roomAt } from '../shared/level/apartment.ts';
import { redObjective } from '../shared/highlight.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { feeds, roomOccupants, timer, two } from './cameras.ts';
import { lost } from './focus.ts';
import { floorName } from './floorsign.ts';
import { FACES } from '../shared/lobby.ts';
import { heatLogo } from '../shared/levels.ts';

const cream = '#fff6db';
const navy = '#111e2c';
const mint = '#76e2c2';
/** Act 3: the centre panel is the same panel on a taped sheet of squared paper, colour for colour
 *  (reference: Art/UI/Horror/tv-camera-wall-horror.png). */
const HORROR: Record<string, string> = {
  // Heating stays blood red, cooling goes cold grey-blue, calm is dark green ink: three states that read apart
  // from the sofa. The empty bar track is dark enough to see on the paper.
  [cream]: '#5e0b10', [navy]: '#0d0a0a', [mint]: '#1f5a3a', '#b3c9d6': '#6b5a4e', '#35475a': '#8f8168',
  '#ffae65': '#b3151d', '#8adbf9': '#3f5a73', '#ffb076': '#5e0b10', '#203449': '#d6c9ad', '#ff795d': '#b3151d',
  '#9fd8ff': '#3a2a26',
};

export function createOverlay(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  let previous = '';
  // M-035: acts 1 and 2 are set in Nunito on glass; act 3 keeps its own letters and paper. The canvas cannot blur what
  // is under it, so the middle tile has a still of the room, blurred when it was made.
  let night = false;
  const face = (px: number) => night ? `800 ${px}px "Avenir Next", system-ui, sans-serif` : `900 ${px}px Nunito, "Avenir Next", system-ui, sans-serif`;
  const picture = (src: string) => { const image = new Image(); image.onload = () => { previous = ''; }; image.src = src; return image; };
  const still = picture(new URL('../shared/brand/room.jpg', import.meta.url).href);
  const logo = picture(heatLogo);
  const faces = Object.fromEntries((Object.keys(FACES) as Character[]).map((id) => [id, picture(FACES[id])])) as Record<Character, HTMLImageElement>;
  // The players' colours in act 3: the same ones, dimmed (Xer: saturation .6, brightness .74).
  const dim = ([r, g, b]: number[]) => {
    const grey = .213 * r + .715 * g + .072 * b;
    return [r, g, b].map((v) => Math.round((grey + (v - grey) * .6) * .74));
  };
  const dimmed = (hex: string) => `rgb(${dim([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))).join(' ')})`;
  const shade = (hex: string) => night ? dimmed(hex) : hex;
  /** Each face as a round picture on its colour, bright and dimmed, drawn once. */
  const badges = new Map<string, HTMLCanvasElement>();
  function badge(id: Character) {
    const key = id + night, face = faces[id];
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
    if (night) {
      const pixels = c.getImageData(0, 0, size, size);
      for (let i = 0; i < pixels.data.length; i += 4) pixels.data.set(dim([...pixels.data.subarray(i, i + 3)]), i);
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
  // True while the centre panel of the horror act is being painted: its colours go through HORROR.
  let paper = false;
  const tone = (color: string) => paper ? HORROR[color] ?? color : color;

  function pill(x: number, y: number, w: number, h: number, color: string, radius = h / 2) {
    ctx.fillStyle = tone(color);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  function text(value: string, x: number, y: number, size: number, color: string,
    align: CanvasTextAlign = 'left', mono = false) {
    ctx.fillStyle = tone(color);
    ctx.font = mono ? 'bold ' + size + 'px ui-monospace, monospace' : face(size);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  /** The squared sheet behind the horror panel: torn edge, grid, old stains, tape on the corners. */
  function sheet(w: number, h: number) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-.012);
    const a = w / 2 - 14, b = h / 2 - 12;
    const edge: [number, number][] = [[-a, -b + 6], [-a * .55, -b], [-a * .1, -b + 5], [a * .4, -b + 1], [a, -b + 7],
      [a - 4, -b * .2], [a, b * .45], [a - 6, b], [a * .3, b - 5], [-a * .35, b], [-a, b - 6], [-a + 5, b * .1]];
    ctx.beginPath();
    edge.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = '#e8dfc8';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#56789a33';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -a; x < a; x += 24) { ctx.moveTo(x, -b); ctx.lineTo(x, b); }
    for (let y = -b; y < b; y += 24) { ctx.moveTo(-a, y); ctx.lineTo(a, y); }
    ctx.stroke();
    for (const [x, y, r] of [[a * .78, -b * .62, 70], [-a * .82, b * .7, 54], [a * .1, b * .9, 40]]) {
      const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, '#7a0f1630');
      stain.addColorStop(1, '#7a0f1600');
      ctx.fillStyle = stain;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    ctx.fillStyle = '#d9c58fd9';
    for (const [x, y, turn] of [[-a + 8, -b + 8, -.7], [a - 8, -b + 8, .7], [-a + 8, b - 8, .7], [a - 8, b - 8, -.7]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.fillRect(-42, -13, 84, 26);
      ctx.restore();
    }
    ctx.restore();
  }

  /** Acts 1 and 2: the still of the room, and the pane over it. */
  function glass(w: number, h: number) {
    ctx.fillStyle = '#0d1a36';
    ctx.fillRect(0, 0, w, h);
    if (still.complete && still.naturalWidth) ctx.drawImage(still, 0, 0, w, h);
    ctx.beginPath();
    ctx.roundRect(11, 11, w - 22, h - 22, 30);
    ctx.fillStyle = 'rgb(13 24 50 / .66)';
    ctx.fill();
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
      text(char, x - width / 2, y, size, cream, 'center');
      x -= width;
    }
  }

  function hud(w: number, h: number, remaining: string, state: Snapshot) {
    paper = state.act === 3;
    if (paper) {
      ctx.fillStyle = tone(navy);
      ctx.fillRect(0, 0, w, h);
      sheet(w, h);
    } else glass(w, h);
    const x = w / 2;
    const top = h / 2 - 180;
    ctx.save();
    ctx.translate(x - 320, top);
    const npc = state.sebi;
    const heading = debug && npc
      ? ro.sebi + ' · ' + monitor.states[npc.state] + ' · ' + monitor.visible + ' ' + npc.seen.length
      : monitor.time.toLocaleUpperCase('ro');
    if (paper) {
      text(heading, 320, 38, 22, '#b3c9d6', 'center');
      text(remaining, 320, 104, 96, cream, 'center', true);
    } else {
      if (debug && npc) text(heading, 320, 14, 18, cream, 'center');
      if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 34, 24, 116 * logo.naturalWidth / logo.naturalHeight, 116);
      clock(remaining, 606, 84, 100);
    }
    const hot = state.heating;
    const accent = hot ? '#ffae65' : '#8adbf9';
    const stat = state.heat?.thermostat;
    const where = stat && (roomNames[stat.room as keyof typeof roomNames] ?? stat.room);
    // M-026 step 7: where he moved it is shown for 2 s only; afterwards the TV names no room (on his own wall it is no
    // secret).
    const told = stat && (stat.room === 'sebi' || !!stat.shown) ? where : undefined;
    const away = state.red && state.red.thermostat !== 'hung' && state.red.thermostat !== 'wall';
    const opened = state.heat?.open.length ?? 0;
    // M-026: the heating, most pressing first: the finale, the thermostat (moving, just moved, taped, off), the radiators.
    const status = hot && state.temperature >= ROUND.target ? monitor.hold(Math.ceil((ROUND.holdTicks - state.holdTicks) / HZ))
      : state.stairs && state.red?.thermostat === 'carried' ? stairwell.carried
      : away ? redDoor.behind
      : stat?.carried ? monitor.thermostatMoving
      : stat?.shown && where ? monitor.thermostatMoved(where)
      : stat?.tape ? monitor.thermostatTaped(told)
      : stat && !stat.on ? monitor.thermostatOff(told)
      // M-030 step 6: with the speed (this round's pace for its player count, over the open radiators).
      : hot ? monitor.radiators(opened, heaters.length) + (state.heat?.degreeSeconds && opened
        ? ' · ' + monitor.pace(state.heat.degreeSeconds / opened) : '') : monitor.cooling;
    const fitted = [28, 24, 20].find((px) => { ctx.font = face(px);
      return ctx.measureText(status).width <= (paper ? 440 : 410); }) ?? 18;
    const width = 450 * state.temperature / ROUND.target;
    if (paper) {
      text(status, 43, 186, fitted, stat?.shown || stat?.carried || stat?.tape ? '#ff795d' : cream);
      text(monitor.degrees(state.temperature), 595, 186, 34, accent, 'right');
      pill(43, 217, 450, 18, '#35475a');
      if (width) pill(43, 217, width, 18, accent);
      for (let i = 1; i < ROUND.target; i++) {
        ctx.fillStyle = '#e8dfc8';
        ctx.fillRect(43 + i * 450 / ROUND.target, 217, 2, 18);
      }
      pill(37 + width, 211, 13, 30, accent);
      text(monitor.degrees(ROUND.target), 597, 228, 28, '#ffb076', 'right');
      pill(38, 266, 564, 66, '#203449', 17);
      pill(69, 274, 17, 50, mint, 4);
      pill(60, 281, 35, 36, mint, 9);
      pill(64, 285, 27, 28, '#d6c9ad', 6);
      ctx.strokeStyle = tone(mint);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(77, 290);
      ctx.lineTo(77, 299);
      ctx.lineTo(85, 303);
      ctx.stroke();
    } else {
      text(status, 34, 178, fitted, stat?.shown || stat?.carried || stat?.tape ? '#ffb0a0' : cream);
      const goal = ' / ' + monitor.degrees(ROUND.target);
      text(goal, 606, 178, 30, cream, 'right');
      text(String(state.temperature), 606 - ctx.measureText(goal).width, 178, 30, hot ? '#ffd92e' : '#8adbf9', 'right');
      pill(34, 206, 572, 22, '#ffffff38');
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(34, 206, 572, 22, 11);
      ctx.clip();
      const warm = ctx.createLinearGradient(34, 0, 34 + Math.max(1, 572 * state.temperature / ROUND.target), 0);
      warm.addColorStop(0, '#4db4ff');
      warm.addColorStop(1, '#ffd92e');
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.roundRect(34, 206, 572 * state.temperature / ROUND.target, 22, 11);
      ctx.fill();
      ctx.restore();
      pill(34, 254, 572, 76, '#ffffff1f', 21);
      ctx.strokeStyle = '#5fe3a1';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(70, 292, 15, 0, 7);
      ctx.moveTo(70, 283);
      ctx.lineTo(70, 292);
      ctx.lineTo(76, 296);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    const phase = npc?.cycle?.phase;
    const urgent = state.tick < flashUntil || npc?.state === 'GoToThermostat' || phase === 'signs' || phase === 'hunt';
    const open = state.windows.map((id) => roomNames[id as keyof typeof roomNames]).join(', ');
    // Act 3: where the thermostat is, with the ice counter while it is frozen in.
    const objective = state.red && redObjective(state)
      + (state.red.thermostat === 'ice' ? ' · ' + redDoor.ice(Math.min(state.red.found.length, REDROOM.need), REDROOM.need) : '');
    // One line, most pressing first: the alert, the gas-bill safe window, an open window, the next alert.
    // M-032: on the climb the objective comes first, and Sebi on the stairs before it.
    const watch = state.stairs && objective ? npc?.state === 'Stairs' && !npc.away ? stairwell.sebi : objective
      : state.tick < flashUntil ? monitor.alert
      // M-026: the signs and the hunt beat everything; the tea is a safe window like the gas bill.
      : phase === 'signs' ? monitor.signs
      : phase === 'hunt' ? monitor.hunting
      : phase === 'release' && npc?.cycle ? monitor.tea(npc.cycle.left)
      : objective ? objective
      : npc?.state === 'GoToThermostat' ? monitor.approaching
      : npc?.left ? monitor.safe(npc.left)
      : npc?.state === 'Stuck' ? monitor.stuck
      : open ? monitor.draft(open)
      : npc?.nextAlert ? monitor.next(npc.nextAlert) : monitor.calm;
    const calm = !urgent && (npc?.left || npc?.state === 'Stuck' || phase === 'release' || !open);
    // The label keeps its place while the line fits beside it; a long line gets the whole row.
    ctx.font = face(26);
    const [labelAt, endAt, row] = paper ? [114, 576, 301] : [98, 586, 294];
    const room = endAt - labelAt - ctx.measureText(monitor.watch).width - 22;
    const size = [25, 21].find((px) => { ctx.font = face(px); return ctx.measureText(watch).width <= room; });
    if (size) text(monitor.watch, labelAt, row, 26, cream);
    else ctx.font = face(21);
    const fits = size ?? (ctx.measureText(watch).width <= endAt - labelAt ? 21 : 18);
    text(watch, endAt, row, fits, urgent ? paper ? '#ff795d' : '#ffb0a0' : calm ? mint : '#9fd8ff', 'right');
    if (paper) {
      // One drop of blood hangs from the level of the bar.
      ctx.fillStyle = '#8d1017';
      ctx.beginPath();
      ctx.roundRect(43 + width - 9, 229, 7, 26, [2, 2, 4, 4]);
      ctx.fill();
    }
    paper = false;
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
  /** Their names with their faces, bottom left; a second row when one would run into the clock. Returns the height. */
  function occupants(list: Character[], hiding: Set<Character>, away: Set<Character>, w: number, h: number) {
    ctx.font = face(26);
    const chips = list.map((id) => ({ id, hidden: hiding.has(id), text: ctx.measureText(ro.characters[id]).width }))
      .map((chip) => ({ ...chip, width: Math.ceil(chip.text) + 82 + (chip.hidden ? 30 : 0) }));
    const rows: (typeof chips)[] = [];
    let used = Infinity;
    for (const chip of chips) {
      if (used + chip.width > w - 190) { rows.push([]); used = 15; }
      rows[rows.length - 1].push(chip);
      used += chip.width + 8;
    }
    rows.reverse().forEach((row, n) => {
      let x = 15;
      const y = h - 70 - n * 61;
      for (const { id, hidden, width } of row) {
        // A phone that dropped mid-round keeps its chip, faded, until it is back.
        ctx.globalAlpha = away.has(id) ? .4 : hidden ? .72 : 1;
        pill(x, y, width, 55, shade(COLORS[id]));
        const art = badge(id);
        if (art) ctx.drawImage(art, x + 4, y + 4, 47, 47);
        ctx.globalAlpha = 1;
        if (hidden) closedEye(x + 72, y + 26);
        text(ro.characters[id], x + 61 + (hidden ? 30 : 0), y + 29, 26, navy);
        x += width + 8;
      }
    });
    return rows.length * 61;
  }

  /** M-026: the room's radiator under the REC tag, glowing orange while open. */
  /** The radiator of this room: grey bars + OPRIT when closed; orange bars when open, with heat waves while it heats
   *  (open but the thermostat off or taped: no waves, nothing comes out). */
  function radiator(w: number, open: boolean, warm: boolean, shown: boolean) {
    if (!shown) return;
    const x = w - 129, y = 64;
    pill(x, y, 110, 36, open ? '#5a1f0cd9' : '#101925d9', 10);
    const bars = open ? 5 : 3;
    for (let k = 0; k < bars; k++) pill(x + 12 + k * 9, y + 8, 6, 20, open ? warm ? '#ff8a4c' : '#a8603e' : '#6d7f92', 2);
    if (open && warm) {
      ctx.strokeStyle = '#ffc27a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const dx of [70, 82, 94]) {
        ctx.moveTo(x + dx, y + 30);
        ctx.bezierCurveTo(x + dx - 5, y + 22, x + dx + 5, y + 14, x + dx, y + 6);
      }
      ctx.stroke();
    } else if (!open) text(monitor.off, x + 72, y + 19, 14, '#8fa1b3', 'center');
  }
  /** The thermostat hangs in this room: a small dial, green when it heats, red when off, taped when Sebi taped it. */
  function thermostatTag(w: number, on: boolean, taped: boolean, flash: boolean) {
    const x = w - 129, y = 106;
    pill(x, y, 110, 36, flash ? '#c81b25' : '#101925d9', 10);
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
    text(on ? monitor.on : taped ? monitor.tape : monitor.off, x + 74, y + 19, 15, '#ffffff', 'center');
  }

  return (state: Snapshot) => {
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
      caption = voice[npc.say.id] ?? '';
      captionUntil = state.tick + Math.max(3 * HZ, caption.length * 1.4);
    }
    // M-026: in an act 3 hunt the cameras lose him; no caption on a feed either (it would give his room away: the
    // phones still hear him, positioned).
    const speaking = npc && state.tick < captionUntil && !lost(state) ? roomAt(npc) : undefined;
    const key = [canvas.width, canvas.height, remaining, stamp, state.temperature, state.heating,
      Math.floor(state.holdTicks / HZ), npc?.state, npc?.nextAlert, state.tick < flashUntil, npc?.cycle?.phase, npc?.cycle?.left,
      debug && npc?.seen.length, ...roster, [...hiding].join(), [...away].join(), state.windows.join(), npc?.left, state.knock && state.tick - state.knock.tick < 2 * HZ && state.knock.tick,
      speaking && said, state.act, state.red?.thermostat, state.red?.found.length,
      state.heat?.open.join(), JSON.stringify(state.heat?.thermostat), state.heat?.thermostat.shown && state.tick % 10 < 6,
      state.players.find((p) => p.carrying === 'thermostat')?.character, JSON.stringify(state.stairs), npc?.away].join('|');
    if (key === previous) return;
    previous = key;
    night = state.act === 3;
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
      // The camera behind the red door has no name, and its picture is red.
      const landing = !!state.stairs && id === RED.door;
      const behind = state.act === 3 && id === RED.door && !landing;
      if (behind) {
        ctx.fillStyle = '#7a000030';
        ctx.fillRect(0, 0, w, h);
      }
      strip(roster[i], away, w);
      const name = landing ? stairwell.room + (state.stairs!.floor ? ' · ' + floorName(state.stairs!.floor) : '') : behind ? redDoor.room : roomNames[id];
      if (state.act === 3) {
        // Room names on torn strips of paper, a red dot in front.
        ctx.font = face(28);
        const tag = ctx.measureText(name).width + 62;
        ctx.save();
        ctx.translate(14, 16);
        ctx.rotate(-.014);
        ctx.fillStyle = '#e8dfc8';
        ctx.beginPath();
        for (const [i, [x, y]] of ([[0, 4], [tag * .3, 0], [tag * .7, 3], [tag, 0], [tag - 3, 24], [tag, 46], [tag * .6, 43],
          [tag * .25, 46], [2, 44], [4, 22]] as [number, number][]).entries()) i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        ctx.fill();
        pill(14, 15, 16, 16, '#c81b25');
        text(name, 40, 24, 28, behind ? '#9a1219' : '#2a1512');
        ctx.restore();
      } else text(name, 22, 38, 30, '#ffffff');
      pill(w - 129, 19, 110, 36, '#101925d9', 10);
      pill(w - 116, 30, 14, 14, '#ff574c');
      text(monitor.recording, w - 92, 38, 18, '#ffffff');
      text(stamp, w - 21, h - 35, 23, '#ffffff', 'right', true);
      const chips = occupants(roster[i], hiding, away, w, h);
      radiator(w, !!state.heat?.open.includes(id), state.heating, !(state.act === 3 && id === RED.door));
      const stat = state.heat?.thermostat;
      if (stat && stat.room === id && !stat.carried && (stat.room === 'sebi' || stat.shown) && (!state.red || state.red.thermostat === 'hung')) {
        thermostatTag(w, stat.on && !stat.tape, !!stat.tape, !!stat.shown && state.tick % 10 < 6);
      }
      if (state.knock?.room === id && state.tick - state.knock.tick < 2 * HZ) {
        pill(w / 2 - 120, h / 2 - 34, 240, 68, '#07101ad9', 14);
        text(monitor.knock, w / 2, h / 2, 40, '#ffd658', 'center');
      }
      if (speaking === id && caption) {
        ctx.font = face(22);
        const lines = wrap(ro.sebi + ': ' + caption, w - 80);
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
