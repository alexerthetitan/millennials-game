// M-095: the TV after the film of the snatch: black, and the same eyes as on the phones (M-081, client/dark.ts, drawn there by blood.ts)
// open on the camera wall, where everybody gets up from the floor.
import { DARK, waking } from '../client/dark.ts';
import { roundNow } from '../shared/pause.ts';

/** The pixels across: the edges are soft, the page scales it up. */
const W = 160, H = 90;
const ss = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function createLids() {
  const canvas = document.createElement('canvas');
  canvas.className = 'snatch-lids';
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!, picture = ctx.createImageData(W, H);
  let frame = 0;
  function draw(t: number, soft: boolean) {
    const { shut, lid, veil } = waking(t, soft);
    for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const a = (x + .5) / W * 2 - 1, b = (y + .5) / H * 2 - 1;
      // As in blood.ts.
      const slit = 1.75 * (1 - lid) * (1 - .22 * a * a) - .08, eye = lid > 0 ? ss(slit - .28, slit + .08, Math.abs(b)) : 0;
      picture.data[i] = Math.max(eye, veil, shut) * 255;
    }
    ctx.putImageData(picture, 0, 0);
  }
  function stop() { cancelAnimationFrame(frame); canvas.remove(); }
  return {
    /** Shut now, open from `end` (ms on the round's clock) on. */
    open(host: HTMLElement, end: number, soft: boolean) {
      stop();
      host.append(canvas);
      const step = () => {
        const t = (roundNow() - end) / 1000;
        if (t > (soft ? DARK.calm : DARK.open[1])) { stop(); return; }
        draw(t, soft);
        frame = requestAnimationFrame(step);
      };
      step();
    },
    stop,
  };
}
