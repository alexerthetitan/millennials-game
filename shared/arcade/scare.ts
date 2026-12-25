// M-125: the one time Marică's PC comes on by itself: the same game, with the players in it, each where they really stand, and one
// more behind who sits there. A pure picture of the time since it began, so every page shows the same one.
import { drawBroken, drawCracks, drawDead } from '../cracks.ts';
import type { Point } from '../level/apartment.ts';
import { H, px, W } from './flat.ts';
import type { Figure, painter } from './draw.ts';
import type { Way } from './sprites.ts';

/** Seconds from the screen coming on. */
export const SCARE = { on: .35, stranger: 3.4, near: 5.2, turns: 6.9, back: 7.75, crack: 8.05, dead: 8.6, end: 10.4 } as const;
/** The picture close to them: this much larger. */
const NEAR = 3;

export interface Haunted { people: readonly Figure[]; /** Whom it stands behind. */ victim: number; /** The glass went once before (HINT): it comes on behind the old cracks. */ cracked?: boolean }
const BACK: Record<Way, Way> = { left: 'right', right: 'left', up: 'down', down: 'up' };
/** Behind somebody, for the way they face. */
export const behind = ({ x, z, way }: Point & { way: Way }): Point => ({ x: x + (way === 'left' ? .62 : way === 'right' ? -.62 : 0), z: z + (way === 'up' ? .55 : -.34) });

/** `small`: a 384 x 216 canvas to draw in; `ctx`: the page's, `w` x `h`. */
export function drawScare(ctx: CanvasRenderingContext2D, w: number, h: number, small: HTMLCanvasElement, paint: ReturnType<typeof painter>, t: number, now: Haunted, clock = t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04050a';
  ctx.fillRect(0, 0, w, h);
  if (t < 0 || t >= SCARE.end) return;
  if (t >= SCARE.dead) { drawDead(ctx, w, h, 'marica'); return; }
  const pixels = small.getContext('2d', { willReadFrequently: true })!, him = now.victim, who = now.people[him], turned = t >= SCARE.turns && t < SCARE.back;
  const people = now.people.map((it, i) => i === him && turned ? { ...it, way: BACK[it.way] } : it);
  paint(pixels, { time: clock, people, dark: true, stranger: t >= SCARE.stranger && t < SCARE.turns ? behind(who) : undefined });
  const near = t >= SCARE.near, zoom = near ? NEAR : 1, at = px(who), sw = W / zoom, sh = H / zoom;
  const sx = Math.round(Math.max(0, Math.min(W - sw, at.x - sw / 2 - 5))), sy = Math.round(Math.max(0, Math.min(H - sh, at.y - 12 - sh / 2)));
  ctx.imageSmoothingEnabled = false;
  if (t < SCARE.on) {
    // Switched on: a line, then the picture.
    const open = Math.max(.01, (t / SCARE.on - .35) / .65), high = h * Math.min(1, open);
    ctx.fillStyle = '#bfe6ff';
    if (t < SCARE.on * .35) ctx.fillRect(w * (.5 - .5 * t / SCARE.on / .35), h / 2 - h / 300, w * t / SCARE.on / .35, h / 150); else ctx.drawImage(small, sx, sy, sw, sh, 0, (h - high) / 2, w, high);
    return;
  }
  if (t < SCARE.crack) { ctx.drawImage(small, sx, sy, sw, sh, 0, 0, w, h); if (now.cracked) drawCracks(ctx, w, h, 1); return; }
  tear(ctx, w, h, small, t - SCARE.crack, sx, sy, sw, sh);
}

/** The glass goes: the picture tears in rows, the web over it. */
function tear(ctx: CanvasRenderingContext2D, w: number, h: number, small: HTMLCanvasElement, t: number, sx = 0, sy = 0, sw = W, sh = H) {
  const rows = 18, frame = Math.floor(t * 24);
  for (let i = 0; i < rows; i++) { const off = ((Math.sin(i * 91.7 + frame * 37.3) * 43758.5) % 1) * w * .09 * (i % 3 ? .35 : 1); ctx.drawImage(small, sx, sy + sh * i / rows, sw, sh / rows, off, h * i / rows, w, Math.ceil(h / rows)); }
  drawBroken(ctx, w, h, 'marica');
}

/** Before 16 °C, a taste of it: whoever warms the little flat to 16° has their moment of joy, and the glass goes. Seconds from the
 *  win; then they are back in the room, and `hands` seconds later the fingers (fingers.ts) are on their picture. No scream. */
export const HINT = { crack: .9, dead: 1.45, end: 2.3, hands: 1.1 } as const;
/** `small`: the game's own picture, drawn already. */
export function drawHint(ctx: CanvasRenderingContext2D, w: number, h: number, small: HTMLCanvasElement, t: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (t >= HINT.dead) drawDead(ctx, w, h, 'marica'); else if (t >= HINT.crack) tear(ctx, w, h, small, t - HINT.crack); else ctx.drawImage(small, 0, 0, w, h);
}
