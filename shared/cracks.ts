// M-096: broken glass: the cracks of Marică's monitor, one step more with every hint, and the two dead screens. The same
// lines on the phone that sits there (client/pc.ts) and on the glass in the room (shared/pc.ts): thin ones, dark beside
// light, so that whatever is under them can still be read.

export type Point2 = readonly [number, number];
export interface Crack { points: Point2[]; /** Share of the full width of a line. */ width: number }
/** The last step the glass is still on. */
export const LAST = 3;

/** The same numbers on every page. */
function dice(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

/** Where it was hit: how far its lines reach (shares of the height) and how many there are. */
interface Hit { x: number; y: number; reach: number; rays: number; rings: number; seed: number }
/** Step 1 is a corner, beside the hints; 2 goes through the empty middle; 3 is the other side. */
const STEPS: readonly (readonly Hit[])[] = [
  [],
  [{ x: .955, y: .955, reach: .34, rays: 9, rings: 1, seed: 7 }],
  [{ x: .955, y: .955, reach: .85, rays: 11, rings: 2, seed: 7 }],
  [{ x: .955, y: .955, reach: 1.05, rays: 12, rings: 3, seed: 7 }, { x: .04, y: .03, reach: .72, rays: 9, rings: 2, seed: 23 }],
];
const DEAD: Record<Desk, readonly Hit[]> = {
  marica: [{ x: .62, y: .42, reach: 2, rays: 19, rings: 6, seed: 41 }, { x: .955, y: .955, reach: 1.05, rays: 12, rings: 3, seed: 7 }, { x: .04, y: .03, reach: .72, rays: 9, rings: 2, seed: 23 }],
  andrei: [{ x: .36, y: .46, reach: 2, rays: 21, rings: 7, seed: 5 }],
};
export type Desk = 'marica' | 'andrei';

/** `aspect`: width over height; the points are shares of both. */
export function cracksOf(hits: readonly Hit[], aspect = 16 / 9): Crack[] {
  const list: Crack[] = [];
  for (const hit of hits) {
    const roll = dice(hit.seed), at = (angle: number, far: number): Point2 => [hit.x + Math.cos(angle) * far / aspect, hit.y + Math.sin(angle) * far];
    const rays = Array.from({ length: hit.rays }, (_, i) => ({ angle: (i + .7 * roll()) / hit.rays * Math.PI * 2, far: hit.reach * (.45 + .55 * roll()) }));
    for (const ray of rays) {
      const points: Point2[] = [[hit.x, hit.y]];
      let bend = 0;
      for (let k = 1; k <= 5; k++) {
        bend += (roll() - .5) * .16;
        points.push(at(ray.angle + bend, ray.far * k / 5));
        // A splinter off to the side.
        if (k === 3 && roll() < .6) {
          const side = ray.angle + bend + (roll() < .5 ? -1 : 1) * (.45 + .4 * roll()), from = points[3], long = ray.far * (.15 + .2 * roll());
          list.push({ width: .5, points: [from, [from[0] + Math.cos(side) * long / aspect, from[1] + Math.sin(side) * long]] });
        }
      }
      list.push({ points, width: 1 });
    }
    // The web between neighbouring lines, with gaps in it.
    for (let r = 1; r <= hit.rings; r++) rays.forEach((ray, i) => {
      const next = rays[(i + 1) % rays.length], far = hit.reach * .085 * r ** 1.35;
      if (roll() < .3 || far > Math.min(ray.far, next.far)) return;
      list.push({ width: .55, points: [at(ray.angle, far * (.9 + .2 * roll())), at(next.angle, far * (.9 + .2 * roll()))] });
    });
  }
  return list;
}

function lines(ctx: CanvasRenderingContext2D, w: number, h: number, hits: readonly Hit[], thick: number, dark: string, light: string) {
  ctx.lineCap = ctx.lineJoin = 'round';
  const cracks = cracksOf(hits, w / h);
  for (const [colour, off, share] of [[dark, 0, 1], [light, thick * .8, .6]] as const) {
    ctx.strokeStyle = colour;
    for (const { points, width } of cracks) {
      ctx.lineWidth = Math.max(.5, thick * width * share);
      ctx.beginPath();
      points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * w + off, y * h + off));
      ctx.stroke();
    }
  }
}

/** Over what the screen shows. `step`: 0 to LAST. */
export function drawCracks(ctx: CanvasRenderingContext2D, w: number, h: number, step: number) {
  lines(ctx, w, h, STEPS[Math.max(0, Math.min(LAST, step))], h / 260, '#1a222bcc', '#ffffffd9');
}

/** Andrei's, the moment it breaks: the whole web over what it still shows. */
export function drawBroken(ctx: CanvasRenderingContext2D, w: number, h: number, desk: Desk) {
  lines(ctx, w, h, DEAD[desk], h / 230, '#1a222bcc', '#ffffffd9');
}

/** Nothing on it any more: black, a few dead stripes, and the web. */
export function drawDead(ctx: CanvasRenderingContext2D, w: number, h: number, desk: Desk) {
  const [hit] = DEAD[desk], roll = dice(hit.seed + 1);
  ctx.fillStyle = '#07090c';
  ctx.fillRect(0, 0, w, h);
  for (const colour of ['#3d5f7a', '#6d3f72', '#3f6b52', '#7a6a3d']) {
    ctx.fillStyle = colour;
    ctx.globalAlpha = .55;
    ctx.fillRect(w * (hit.x + (roll() - .5) * .5), 0, Math.max(1, w * .003 * (1 + 2 * roll())), h);
  }
  ctx.globalAlpha = 1;
  // Where it was hit the picture has run out.
  const ink = ctx.createRadialGradient(hit.x * w, hit.y * h, 0, hit.x * w, hit.y * h, h * .5);
  ink.addColorStop(0, '#000'); ink.addColorStop(.6, '#000000d9'); ink.addColorStop(1, '#0000');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);
  lines(ctx, w, h, DEAD[desk], h / 220, '#000000', '#a9b8c4');
}
