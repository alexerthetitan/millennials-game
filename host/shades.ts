// M-033 B: the black silhouette on one camera of the wall, for a second or two (server/shades.ts). It has no name and no colour; the
// real Sebi keeps both, and he is never in that room then.
import type { PerspectiveCamera } from 'three';
import { stand } from '../client/shades.ts';
import { HZ } from '../shared/constants.ts';
import type { RoomId } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import { shadeSpot, type ShadeSpot } from '../shared/level/shades.ts';
import { roundNow } from '../shared/pause.ts';
import type { Shade, Snapshot } from '../shared/protocol.ts';
import type { Double } from '../shared/sebi/double.ts';

/** Seconds it takes to come and to go. */
const FADE = .18;
/** The camera of a dark room opens up for it (the picture laid over itself so many times): a black shape needs a wall behind it. */
const GAIN = 3;
type Region = { x: number; y: number; w: number; h: number };

export function createShades(host: HTMLElement, world: { shade(where?: RoomId, level?: number): Double | undefined }, cameras: readonly PerspectiveCamera[]) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { alpha: false })!;
  canvas.className = 'tv-omen';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.hidden = true;
  canvas.width = 480;
  canvas.height = 270;
  host.querySelector('#overlay')!.before(canvas);
  let gain = 0;
  let now: { n: number; spot: ShadeSpot; from: number; until: number } | undefined;
  const clear = () => { now = undefined; gain = 0; canvas.hidden = true; world.shade(); };
  return {
    tell(it: Shade) {
      if (it.spot === undefined) { if (now?.n === it.n) now.until = Math.min(now.until, roundNow() + FADE * 1000); return; }
      const spot = shadeSpot(it.spot), from = roundNow();
      clear();
      if (spot) now = { n: it.n, spot, from, until: from + (it.ticks ?? HZ) * 1000 / HZ };
    },
    /** Before the wall is drawn. */
    before(state: Snapshot) {
      if (!now) return;
      const time = roundNow(), { spot, from, until } = now, camera = cameras[feeds.findIndex(({ id }) => id === spot.room)];
      if (time >= until || state.phase !== 'playing' || state.sebi?.cycle?.phase === 'hunt' || !camera) { clear(); return; }
      const level = Math.max(0, Math.min(1, (time - from) / 1000 / FADE, (until - time) / 1000 / FADE)), it = world.shade(spot.room, level);
      if (!it) return;
      gain = state.dark.includes(spot.room) ? GAIN * level : 0;
      it.pose('stand');
      stand(it, spot, camera.position);
    },
    /** After it: the tile, opened up. */
    frame(source: HTMLCanvasElement, regions: readonly Region[]) {
      canvas.hidden = !now || !gain;
      if (!now || !gain) return;
      const index = feeds.findIndex(({ id }) => id === now!.spot.room), { x, y, w, h } = regions[index], { slot } = feeds[index];
      Object.assign(canvas.style, { left: slot % 3 * 100 / 3 + '%', top: Math.floor(slot / 3) * 100 / 3 + '%' });
      const draw = () => ctx.drawImage(source, x, source.height - y - h, w, h, 0, 0, canvas.width, canvas.height);
      draw();
      ctx.globalCompositeOperation = 'lighter';
      for (let left = gain; left > 0; left--) { ctx.globalAlpha = Math.min(1, left); draw(); }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    },
    clear,
    dispose() { clear(); canvas.remove(); },
  };
}
