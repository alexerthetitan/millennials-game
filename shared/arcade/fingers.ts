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

/** Seconds from the scream: each comes over the edge in `come`, straight, and closes on it by `hold`; they let go then, and are off
 *  the picture at `end`. */
export const FINGERS = { come: .17, hold: .36, slip: .25, end: .7 };

/** `t`: seconds since they are there. Draws nothing before and after. */
export function drawFingers(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  if (t < 0 || t >= FINGERS.end) return;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const it of HANDS) {
    const k = Math.min(1, Math.max(0, (t - FINGERS.hold - it.late) / FINGERS.slip)), gone = k * k * (3 - 2 * k);
    // The longest first, the others just after it.
    const c = Math.min(1, Math.max(0, (t - it.late * .7) / FINGERS.come)), away = (1 - c) ** 2, grip = Math.min(1, Math.max(0, (t - .06) / (FINGERS.hold - .06)));
    if (Math.max(gone, away) < 1) finger(ctx, it, w, h, Math.max(gone, away), k ? 1.2 + gone * 1.4 : .15 + 1.05 * grip * (2 - grip));
  }
  ctx.restore();
}

/** The outline goes up one side of a bent line and down the other: thick at the joints, thin between, a long nail at the end. */
function finger(ctx: CanvasRenderingContext2D, { x, y, a, long, wide, bend }: Finger, w: number, h: number, out: number, curl: number) {
  const N = 26, back = (long + wide * 2) * h * out, left: [number, number][] = [], right: [number, number][] = [];
  let way = a - bend * 1.1, px = x * w - Math.cos(a) * (h * .07 + back), py = y * h - Math.sin(a) * (h * .07 + back);
  const step = (long + .07) * h / N;
  for (let i = 0; i <= N; i++) {
    const s = i / N, knuckle = (c: number, r: number) => Math.exp(-(((s - c) / r) ** 2));
    // Bent at its joints: more so as it closes, and as it lets go.
    way += bend * curl * (knuckle(.42, .05) + knuckle(.7, .045)) * .42;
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
