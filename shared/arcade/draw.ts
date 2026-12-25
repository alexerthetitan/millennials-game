// M-125: the picture of the retro game, 384 x 216. Everything that stands up is drawn as its top, pushed up by its height, and its
// front under it, from the back of the flat to the front, so a person behind a wall or a wardrobe is half hidden.
import { doors, furniture, heaters, rooms, walls, windows, type Rect, type RoomId } from '../level/apartment.ts';
import type { Arcade } from './game.ts';
import { RULES } from './game.ts';
import { area, H, OX, OY, px, roomOf, S, W } from './flat.ts';
import { person, SKIN, stranger, type Way, type Who } from './sprites.ts';

type Ctx = CanvasRenderingContext2D;
interface Tall { base: number; draw(ctx: Ctx): void }
const WALL = 8;
const FLOOR: Record<RoomId, readonly [string, string, 'wood' | 'tile']> = {
  living: ['#b98352', '#a87447', 'wood'], sebi: ['#a98a6a', '#997b5d', 'wood'], andrei: ['#a5694c', '#955c42', 'wood'], gaming: ['#9c7f9e', '#8d7190', 'wood'],
  hall: ['#caa468', '#ba955b', 'wood'], kitchen: ['#8fc0ab', '#7eb09b', 'tile'], bath: ['#8fc4d8', '#7db4c9', 'tile'], bath2: ['#9ccbd2', '#8abac2', 'tile'],
};
const NIGHT = '#141a33', INK = '#1b1626';
const rect = (ctx: Ctx, colour: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); };
/** The same numbers every time. */
const dice = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Colours of a piece: its top, the light edge, its front. */
const LOOKS: Partial<Record<string, readonly [string, string, string, number]>> = {
  wardrobe: ['#8a5a3a', '#a36d47', '#6e4530', 9], sofa: ['#4b3a44', '#61505a', '#372a33', 4], table: ['#c08a55', '#d8a56c', '#8d6038', 4], tv: ['#5a4438', '#73594a', '#40302a', 4], counter: ['#e6dfcf', '#f8f3e6', '#7f9aa6', 5],
  chair: ['#2f2b38', '#4a4556', '#201c28', 3], washer: ['#e8eaf0', '#ffffff', '#b5bac8', 5], tub: ['#f3f6fa', '#ffffff', '#c1cbd8', 3], sink: ['#f3f6fa', '#ffffff', '#8aa0b4', 4], toilet: ['#f3f6fa', '#ffffff', '#c1cbd8', 3],
  desk: ['#c77f4a', '#dc9860', '#96592f', 4], fridge: ['#dfe4ec', '#ffffff', '#aab3c2', 9], bench: ['#7a5230', '#94683f', '#5b3b22', 3], shelf: ['#9c6b43', '#b58155', '#6f4a2e', 7], bookcase: ['#7a4e33', '#936141', '#573623', 8],
  dresser: ['#9c6b43', '#b58155', '#6f4a2e', 4], crate: ['#a87a49', '#c4935c', '#7a5632', 3], dryer: ['#d5d9e4', '#eef1f7', '#8f96a8', 3], cabinet: ['#e4dcca', '#f6f0e1', '#aa9f88', 5], shower: ['#cfe7ef', '#ecf8fb', '#a3c6d2', 1],
  boxes: ['#c49a62', '#dbb47c', '#96723f', 5], vacuum: ['#f0c93a', '#ffe27a', '#b08f1f', 2], bin: ['#4f7d55', '#699a6f', '#38593d', 3], nightstand: ['#9c6b43', '#b58155', '#6f4a2e', 3], column: ['#a4513f', '#bd6a55', '#7d3a2d', 8], rack: ['#6b5a4c', '#837060', '#4b3e34', 3],
};
const SHEET: Record<string, readonly [string, string]> = { sebiBed: ['#6e86c9', '#5871b6'], andreiBed: ['#b5524c', '#9c433f'], gamingBed: ['#4f9d86', '#418773'] };

function block(box: Rect, h: number, [top, light, front]: readonly [string, string, string, ...unknown[]], more?: (ctx: Ctx, x: number, y: number, w: number, d: number) => void): Tall {
  const { x, y, w, h: d } = area(box);
  return { base: y + d, draw(ctx) { rect(ctx, INK, x - 1, y - h - 1, w + 2, d + h + 2); rect(ctx, front, x, y - h + d, w, h); rect(ctx, top, x, y - h, w, d); rect(ctx, light, x, y - h, w, 1); more?.(ctx, x, y - h, w, d); } };
}

function scenery(): Tall[] {
  const list: Tall[] = [];
  for (const wall of walls) {
    const { x, y, w, h: d } = area(wall), width = Math.max(2, w), deep = Math.max(2, d);
    // Seen from the south: a dark top and the papered front.
    list.push({ base: y + deep, draw(ctx) { rect(ctx, '#e3d3bd', x, y + deep - WALL, width, WALL); rect(ctx, '#c4b096', x, y + deep - 1, width, 1); rect(ctx, '#3a3350', x, y - WALL, width, deep); rect(ctx, '#57507a', x, y - WALL, width, 1); } });
  }
  for (const glass of windows) {
    const { x, y, w, h: d } = area(glass.box);
    list.push({ base: y + d + .5, draw(ctx) { rect(ctx, '#7fb7e6', x, y - WALL, Math.max(2, w), d); for (let i = 0; i < d; i += 6) rect(ctx, '#e8f4ff', x, y - WALL + i, Math.max(2, w), 1); } });
  }
  for (const it of furniture) {
    if (it.hidden || it.kind === 'rug' || it.kind === 'thermostat') continue;
    if (it.kind === 'bed') {
      const [a, b] = SHEET[it.id];
      const pillow = it.id === 'sebiBed';
      list.push(block(it.box, 3, [a, a, '#6b472f'], (ctx, x, y, w, d) => {
        if (pillow) { rect(ctx, '#f4f1ea', x + 2, y + 2, w / 2 - 3, 5); rect(ctx, '#f4f1ea', x + w / 2 + 1, y + 2, w / 2 - 3, 5); rect(ctx, b, x, y + 11, w, 1); } else { rect(ctx, '#f4f1ea', x + 2, y + 2, 5, d - 4); rect(ctx, b, x + 10, y, 1, d); }
        for (let i = 0; i < 7; i++) rect(ctx, b, x + 12 + Math.floor(dice(i + x) * (w - 14)), y + 12 % d + Math.floor(dice(i + 40) * Math.max(1, d - 14)), 2, 1);
      }));
      continue;
    }
    if (it.kind === 'plant') { const { x, y, w, h: d } = area(it.box); list.push({ base: y + d, draw(ctx) { rect(ctx, '#a65a3a', x + 2, y + d - 4, w - 4, 4); for (let i = 0; i < 22; i++) rect(ctx, i % 3 ? '#3f8f4f' : '#67b565', x + Math.floor(dice(i) * (w - 2)), y - 6 + Math.floor(dice(i + 9) * d), 2, 2); } }); continue; }
    const look = LOOKS[it.kind];
    if (!look) continue;
    list.push(block(it.box, look[3], look, (ctx, x, y, w, d) => {
      if (it.kind === 'sofa') { rect(ctx, '#61505a', x + 1, y + 1, w - 2, 3); for (let i = 1; i < 3; i++) rect(ctx, '#372a33', x + Math.round(w * i / 3), y + 4, 1, d - 4); }
      if (it.kind === 'tv') { rect(ctx, INK, x + 9, y - 6, w - 18, 9); rect(ctx, '#27304a', x + 10, y - 5, w - 20, 7); }
      if (it.kind === 'wardrobe') rect(ctx, '#4c2f20', x + (w >> 1), y + d, 1, look[3]);
      if (it.kind === 'bookcase' || it.id === 'andreiOpenWardrobe') for (let i = 1; i < w - 1; i += 2) rect(ctx, ['#d85a4a', '#e8b93a', '#4f8fd0', '#5fae6c', '#efe7d6'][Math.floor(dice(i + x) * 5)], x + i, y + d + 1, 2, 4);
      if (it.kind === 'counter') { rect(ctx, '#2c2f3a', x + Math.round(w * .62), y + 1, 9, d - 2); for (const [a, b] of [[2, 2], [6, 2], [2, 5], [6, 5]]) rect(ctx, '#8a4a3a', x + Math.round(w * .62) + a, y + b, 1, 1); rect(ctx, '#9fb0bd', x + Math.round(w * .25), y + 2, 8, d - 4); }
      if (it.kind === 'fridge') rect(ctx, '#aab3c2', x + w - 2, y + d + 2, 1, 4);
      if (it.kind === 'washer' || it.kind === 'tub') rect(ctx, it.kind === 'tub' ? '#a9d6ea' : '#7d8aa3', x + 2, y + 2, w - 4, d - 4);
      if (it.kind === 'dryer') for (let i = 1; i < d - 1; i += 2) rect(ctx, ['#d85a4a', '#8fc4ea', '#f4f1ea', '#e8b93a'][i % 4], x + 1, y + i, w - 2, 1);
      if (it.kind === 'boxes') rect(ctx, '#96723f', x + (w >> 1), y, 1, d);
      if (it.kind === 'shower') for (let i = 0; i < 9; i++) rect(ctx, '#a3c6d2', x + 2 + (i % 3) * 4, y + 3 + Math.floor(i / 3) * 4, 1, 1);
      // Marică's own screen stands with its back to the wall, on the side of the flat's middle.
      if (it.kind === 'desk') { if (it.id === 'gamingDesk') { rect(ctx, INK, x + 5, y + 2, 3, 13); rect(ctx, '#9fe0ff', x + 4, y + 3, 1, 11); rect(ctx, '#5b6a78', x + 1, y + 5, 2, 7); } else { rect(ctx, INK, x + 4, y + 1, 9, 5); rect(ctx, '#46618a', x + 5, y + 2, 7, 3); } }
    }));
  }
  return list;
}

function ground(ctx: Ctx) {
  for (const room of rooms) for (const r of room.areas) {
    const { x, y, w, h } = area(r), [a, b, kind] = FLOOR[room.id];
    rect(ctx, a, x, y, w, h);
    if (kind === 'tile') { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((Math.floor((x + i) / 4) + Math.floor((y + j) / 4)) % 2) rect(ctx, b, x + i, y + j, 1, 1); } else for (let j = 3; j < h; j += 4) { rect(ctx, b, x, y + j, w, 1); for (let i = 0; i < w; i++) if ((x + i + Math.floor(j / 4) * 11) % 23 === 0) rect(ctx, b, x + i, y + j - 3, 1, 3); }
  }
  for (const door of doors) { const { x, y, w, h } = area(door.box); rect(ctx, '#d9b67c', x, y, Math.max(2, w), Math.max(2, h)); }
  for (const it of furniture) if (it.kind === 'rug' && !it.hidden) {
    const { x, y, w, h } = area(it.box), green = it.id === 'livingRug';
    rect(ctx, green ? '#5f9a57' : '#7c7f92', x, y, w, h); rect(ctx, green ? '#86bd74' : '#9a9db0', x + 1, y + 1, w - 2, h - 2); rect(ctx, green ? '#6fa963' : '#888b9e', x + 3, y + 3, w - 6, h - 6);
  }
}

export interface Figure { who: Who; x: number; z: number; way: Way; step?: number; sits?: boolean }
export interface Scene {
  time: number;
  people: readonly Figure[];
  /** The one more, where it stands. */
  stranger?: { x: number; z: number };
  /** Which radiators are open. */
  open?: ReadonlySet<number>;
  /** After 16 °C: dark, with a little light round each of them. */
  dark?: boolean;
}

/** Ordered dither: how much light a pixel needs. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DARK = [[26, 22, 48], [70, 62, 110]] as const;

export function painter(make: () => HTMLCanvasElement) {
  const base = Object.assign(make(), { width: W, height: H }), floor = base.getContext('2d')!;
  ground(floor);
  const stands = scenery();
  /** What the flat covers: the night is outside it. */
  const flat = rooms.flatMap((room) => room.areas.map(area));
  const inFlat = (x: number, y: number) => flat.some((r) => x >= r.x - 2 && x < r.x + r.w + 2 && y >= r.y - WALL - 2 && y < r.y + r.h + 2);
  /** The room of every pixel: no light goes through a wall. What stands up belongs to the floor under it. */
  const mask = Array.from({ length: W * H }, (_, i) => roomOf({ x: (i % W + .5 - OX) / S, z: (Math.floor(i / W) + .5 + 3 - OY) / S }));
  const snow = Array.from({ length: 90 }, (_, i) => ({ x: dice(i) * W, y: dice(i + 200) * H, v: 7 + dice(i + 400) * 13 }));

  return function paint(ctx: Ctx, scene: Scene) {
    ctx.imageSmoothingEnabled = false;
    rect(ctx, NIGHT, 0, 0, W, H);
    for (const flake of snow) { const x = Math.floor(flake.x + Math.sin(scene.time * .7 + flake.x) * 3), y = Math.floor((flake.y + scene.time * flake.v) % H); if (!inFlat(x, y)) rect(ctx, flake.v > 14 ? '#dfe8ff' : '#6d7bab', x, y, 1, 1); }
    ctx.drawImage(base, 0, 0);
    const list: Tall[] = [...stands];
    heaters.forEach((h, i) => {
      const { x, y, w, h: d } = area(h.box), on = scene.open?.has(i), hot = on && Math.floor(scene.time * 4) % 2;
      // On a side wall: whoever stands at it is in front of it.
      list.push({ base: y - 1, draw(c) {
        rect(c, INK, x - 1, y - 5, w + 2, d + 6); rect(c, on ? '#ff7a3c' : '#eef1f6', x, y - 4, w, d + 4);
        for (let k = 0; k < d + 4; k += 2) rect(c, on ? '#ffc35a' : '#a9b2c4', x, y - 4 + k, w, 1);
        // Warm air into the room.
        if (on) for (let k = 0; k < d; k += 5) rect(c, hot ? '#ffd98a' : '#ff9d57', x + (h.normal.x > 0 ? w + 1 + (hot ? 2 : 1) : -2 - (hot ? 2 : 1)), y - 3 + k, 1, 2);
      } });
    });
    for (const it of scene.people) { const at = px(it); list.push({ base: at.y + (it.sits ? 3 : 0), draw(c) { person(c, it.who, at.x, at.y, it.way, it.step ?? 0, it.sits); } }); }
    list.sort((a, b) => a.base - b.base);
    for (const it of list) it.draw(ctx);
    // Last of all and past the light: it takes none.
    const more = () => { if (scene.stranger) { const at = px(scene.stranger); stranger(ctx, at.x, at.y); } };
    if (!scene.dark) { more(); return; }
    // The light of the monitor, and a small one round everybody.
    const desk = area(furniture.find((it) => it.id === 'gamingDesk')!.box), lights = [{ x: desk.x + 1, y: desk.y + 3, r: 46, room: 'gaming' as RoomId | undefined }, ...scene.people.map((it) => ({ ...px(it), r: 23, room: roomOf(it) }))];
    const picture = ctx.getImageData(0, 0, W, H), data = picture.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let light = 0;
      const where = mask[y * W + x];
      for (const it of lights) if (it.room === where) light = Math.max(light, 1.5 - Math.hypot(x - it.x, (y + 6 - it.y) * 1.15) / it.r * 1.5);
      const need = (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16, step = light > need + .5 ? 2 : light > need ? 1 : 0;
      if (step === 2) continue;
      const i = (y * W + x) * 4, [r, g, b] = DARK[step], k = step ? .62 : .3;
      // Never as black as the one who should not be there.
      data[i] = data[i] * k * .8 + r * .28; data[i + 1] = data[i + 1] * k * .85 + g * .28; data[i + 2] = data[i + 2] * k + b * .3;
    }
    ctx.putImageData(picture, 0, 0);
    more();
  };
}

const DIGITS = ['755557', '262227', '717447', '717117', '557111', '747117', '747557', '711111', '757557', '757117'];
function digits(ctx: Ctx, text: string, x: number, y: number, colour: string, size = 2) {
  ctx.fillStyle = colour;
  for (const c of text) {
    if (c === '°') { ctx.fillRect(x, y, size * 2, size * 2); ctx.clearRect(x + 1, y + 1, size * 2 - 2, size * 2 - 2); rect(ctx, NIGHT, x + 1, y + 1, size * 2 - 2, size * 2 - 2); ctx.fillStyle = colour; continue; }
    [...DIGITS[+c]].forEach((row, r) => { for (let b = 0; b < 3; b++) if (+row & 4 >> b) ctx.fillRect(x + b * size, y + r * size, size, size); });
    x += 4 * size;
  }
}
/** Beside the flat: how warm it is, and which radiators are on. No words. */
export function gauges(ctx: Ctx, game: Arcade) {
  const share = (game.degrees - RULES.from) / (RULES.goal - RULES.from), x = 36, top = 58, tall = 92;
  rect(ctx, '#0a0d1c', x - 2, top - 2, 14, tall + 4); rect(ctx, '#f4f1ea', x - 1, top - 1, 12, tall + 2); rect(ctx, '#2a3157', x + 1, top + 1, 8, tall - 2);
  const full = Math.round((tall - 2) * Math.min(1, share)), colour = share > .66 ? '#ff5a3c' : share > .33 ? '#ffb13c' : '#59c7ff';
  rect(ctx, colour, x + 1, top + tall - 1 - full, 8, full);
  rect(ctx, '#f4f1ea', x - 4, top + tall + 1, 18, 14); rect(ctx, colour, x - 2, top + tall + 1, 14, 12);
  for (let i = 1; i < 6; i++) rect(ctx, '#8a93bd', x + 13, top + Math.round(tall * i / 6), i % 2 ? 3 : 5, 1);
  digits(ctx, Math.floor(game.degrees) + '°', Math.floor(game.degrees) > 9 ? 29 : 34, 36, '#fff3cf');
  heaters.forEach((_, i) => { const X = 322 + (i % 2) * 20, Y = 60 + (i >> 1) * 20, on = game.open.has(i); rect(ctx, '#0a0d1c', X - 1, Y - 1, 15, 13); for (let k = 0; k < 4; k++) { rect(ctx, on ? '#ff7a3c' : '#5a648f', X + k * 3 + 1, Y + 1, 2, 9); if (on) rect(ctx, '#ffd98a', X + k * 3 + 1, Y + 1, 1, 8); } });
}
/** The game as it is now. */
export function peopleOf(game: Arcade): Figure[] {
  const step = (it: { gone: number; moves: boolean }) => it.moves ? 1 + Math.floor(it.gone * 3.4) % 2 : 0, { marica, sebi } = game;
  return [...(game.under ? [] : [{ who: 'marica' as const, x: marica.x, z: marica.z, way: marica.way, step: step(marica) }]), { who: 'sebi' as const, x: sebi.x, z: sebi.z, way: sebi.way, step: step(sebi) }];
}
/** Signs over heads: he has seen somebody, he has them, two eyes under a bed. */
export function signs(ctx: Ctx, game: Arcade) {
  const he = px(game.sebi);
  if (game.sebi.mood === 'chases' || game.caughtUntil) { rect(ctx, INK, he.x - 3, he.y - 26, 6, 11); rect(ctx, '#ff4a4a', he.x - 1, he.y - 25, 2, 5); rect(ctx, '#ff4a4a', he.x - 1, he.y - 18, 2, 2); }
  if (game.under) { const b = area(furniture.find((it) => it.id === game.under)!.box), y = b.y + b.h - 2, x = b.x + (b.w >> 1), blink = game.time % 2.4 < .12; if (!blink) for (const dx of [-3, 2]) { rect(ctx, '#ffffff', x + dx, y, 2, 2); rect(ctx, INK, x + dx + (Math.floor(game.time) % 2), y, 1, 1); } }
  if (game.wonUntil) for (let i = 0; i < 70; i++) rect(ctx, [SKIN.alex.t, '#ffd23f', '#ff7a3c', '#59c7ff'][i % 4], Math.floor(dice(i) * W), Math.floor((dice(i + 70) * H + game.time * (30 + 40 * dice(i + 9))) % H), 2, 2);
}
