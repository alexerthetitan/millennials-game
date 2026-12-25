// M-125: black fingers over the edges of the player's own picture, as if somebody held it from behind: there with the scream, and
// drawn back off it at once. Flat black with a thin cold rim, so that they read on the dark edges of a torch's picture.
interface Finger { /** Where it comes over the edge, and which way it points; lengths in picture heights. */ x: number; y: number; a: number; long: number; wide: number; bend: number; late: number }

/** A hand's four fingers over an edge. `x`, `y`: the middle of it on the edge, 0..1; `a`: the way they point. */
function hand(x: number, y: number, a: number, size: number, side: 1 | -1): Finger[] {
  const along = a + Math.PI / 2;
  return [[-1.5, .8, .09], [-.5, 1.04, .03], [.5, 1, 0], [1.45, .74, .05]].map(([i, long, late]) => ({
    x: x + Math.cos(along) * i * .098 * size * side * 9 / 16, y: y + Math.sin(along) * i * .098 * size * side,
    a: a + i * .1 * side, long: .5 * long * size, wide: .088 * size, bend: side * (.2 + i * .07), late,
  }));
}
const HANDS = [...hand(0, .4, .14, 1, 1), ...hand(1, .52, Math.PI - .1, 1.05, -1), ...hand(.66, 0, Math.PI / 2 + .14, .66, 1)];

/** Seconds from the scream: they come over the edge in `come`, hold so long, and are off the picture at `end`. */
export const FINGERS = { come: .08, hold: .3, slip: .3, end: .7 };

/** `t`: seconds since they are there. Draws nothing before and after. */
export function drawFingers(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  if (t < 0 || t >= FINGERS.end) return;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const it of HANDS) {
    const k = Math.min(1, Math.max(0, (t - FINGERS.hold - it.late) / FINGERS.slip)), out = Math.max(k * k * (3 - 2 * k), (1 - Math.min(1, t / FINGERS.come)) ** 2 * .9);
    if (out < 1) finger(ctx, it, w, h, out);
  }
  ctx.restore();
}

/** The outline goes up one side of a bent line and down the other: thick at the joints, thin between, a long nail at the end. */
function finger(ctx: CanvasRenderingContext2D, { x, y, a, long, wide, bend }: Finger, w: number, h: number, out: number) {
  const N = 26, back = (long + wide * 2) * h * out, left: [number, number][] = [], right: [number, number][] = [];
  let way = a - bend * 1.1, px = x * w - Math.cos(a) * (h * .07 + back), py = y * h - Math.sin(a) * (h * .07 + back);
  const step = (long + .07) * h / N;
  for (let i = 0; i <= N; i++) {
    const s = i / N, knuckle = (c: number, r: number) => Math.exp(-(((s - c) / r) ** 2));
    // Bent at its joints, and more so as it lets go.
    way += bend * (1 + out * 1.6) * (knuckle(.42, .05) + knuckle(.7, .045)) * .42;
    const nail = s > .86 ? 1 - ((s - .86) / .14) ** 1.5 : 1, half = wide * h * .5 * (1 - .34 * s + .2 * knuckle(.42, .06) + .18 * knuckle(.7, .06)) * nail;
    const nx = -Math.sin(way), ny = Math.cos(way);
    left.push([px + nx * half, py + ny * half]);
    right.push([px - nx * half, py - ny * half]);
    px += Math.cos(way) * step; py += Math.sin(way) * step;
  }
  ctx.beginPath();
  for (const [i, [ex, ey]] of [...left, ...right.reverse()].entries()) if (i) ctx.lineTo(ex, ey); else ctx.moveTo(ex, ey);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = h * .03;
  ctx.fillStyle = '#030304'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(120,134,150,.2)'; ctx.lineWidth = h * .0022; ctx.stroke();
}
