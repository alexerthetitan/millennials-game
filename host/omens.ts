// M-033 B: the TV's side of the scare director (server/scares.ts): a camera that cuts out and comes back,
// now and then with Sebi at its lens. Only ever the camera of the room he is really in, for under a second, with one cut and no strobe;
// with the calm switch it fades to black instead of static. The tile is copied out of the wall's canvas like the inset's, so no camera
// renders twice, and he is the world's second Sebi (shared/sebi/double.ts): nothing is loaded or compiled here.
import type { PerspectiveCamera } from 'three';
import { feeds } from '../shared/level/cameras.ts';
import { roomAt, type RoomId } from '../shared/level/apartment.ts';
import { roundNow } from '../shared/pause.ts';
import type { FalseVariant, Omen, ScareVariant, Snapshot } from '../shared/protocol.ts';
import type { Double } from '../shared/sebi/double.ts';
import { play as sound } from '../shared/sound.ts';

type Region = { x: number; y: number; w: number; h: number };
/** What a tile shows from `from` seconds on: snow, the camera's own picture, that picture held still, him looking up, him at the lens. */
export type Shot = 'snow' | 'live' | 'still' | 'looks' | 'lens';
type Plan = readonly { from: number; shot: Shot; full?: true }[];

/** Seconds. The snow is long enough for the wall to have drawn what comes after it. */
export function planOf(variant: ScareVariant | FalseVariant): Plan {
  switch (variant) {
    case 'tile': return [{ from: 0, shot: 'lens' }, { from: .95, shot: 'snow' }, { from: 1.1, shot: 'live' }];
    // M-211: no snow before his face: nothing says he is coming.
    case 'full': return [{ from: 0, shot: 'lens', full: true }, { from: .95, shot: 'snow' }, { from: 1.1, shot: 'live' }];
    case 'cut': return [{ from: 0, shot: 'snow' }, { from: .3, shot: 'looks' }, { from: 1.95, shot: 'lens', full: true }, { from: 2.5, shot: 'snow' }, { from: 2.65, shot: 'live' }];
    case 'frozen': return [{ from: 0, shot: 'snow' }, { from: .3, shot: 'still' }, { from: 1.3, shot: 'live' }];
    // The door swings under the snow.
    case 'door': return [{ from: 0, shot: 'snow' }, { from: .6, shot: 'live' }];
    default: return [{ from: 0, shot: 'snow' }, { from: .35, shot: 'live' }];
  }
}
export const shotAt = (plan: Plan, t: number) => plan.findLast((part) => part.from <= t) ?? plan[0];
/** How black the calm fade is: in over .15 s, and out over the last .15 s before the picture is back. */
export function veil(plan: Plan, t: number) {
  const i = plan.indexOf(shotAt(plan, t)), part = plan[i], end = plan[i + 1]?.from ?? Infinity;
  return part.shot === 'snow' ? Math.min(1, (t - part.from) / .15) : t - part.from < .15 && plan[i - 1]?.shot === 'snow' ? 1 - (t - part.from) / .15 : end - t < 0 ? 1 : 0;
}

interface World { double(where?: RoomId): Double | undefined }

export function createOmens(host: HTMLElement, world: World, cameras: readonly PerspectiveCamera[]) {
  const sheet = (() => {
    const canvas = document.createElement('canvas');
    canvas.className = 'tv-omen';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    canvas.width = 480;
    canvas.height = 270;
    // Under the wall's labels and names.
    host.querySelector('#overlay')!.before(canvas);
    return { canvas, ctx: canvas.getContext('2d', { alpha: false })!, index: -1 };
  })();
  const noise = document.createElement('canvas');
  noise.width = 480;
  noise.height = 270;
  {
    const ctx = noise.getContext('2d')!, image = ctx.createImageData(noise.width, noise.height);
    // Coarse, in pairs, darker than the flip's: on the wall the night picture is lifted by the filter.
    for (let y = 0; y < noise.height; y++) for (let x = 0; x < noise.width; x += 2) {
      const v = Math.random() ** 1.6 * 150 * (y % 3 ? 1 : .6);
      for (const o of [0, 4]) { const i = (y * noise.width + x) * 4 + o; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = 255; }
    }
    ctx.putImageData(image, 0, 0);
  }
  /** M-211: a phone's scare, seen by all: he is at the lens although the game has him elsewhere. */
  let close: Omen['scare'] | undefined;
  let n = -1, room: RoomId | undefined, paused = false, plan: Plan | undefined, since = 0, calm = false, shown: Shot | undefined, stop: (() => void) | undefined;
  const place = (index: number) => {
    if (sheet.index === index) return;
    sheet.index = index;
    if (index < 0) { sheet.canvas.hidden = true; return; }
    const { slot } = feeds[index];
    Object.assign(sheet.canvas.style, { left: slot % 3 * 100 / 3 + '%', top: Math.floor(slot / 3) * 100 / 3 + '%' });
  };
  function over() {
    close = undefined;
    plan = undefined;
    shown = undefined;
    stop?.();
    stop = undefined;
    world.double();
    place(-1); sheet.canvas.classList.remove('full');
  }
  return {
    tell(omen: Omen) {
      const now = roundNow();
      if (omen.step === 'build') {
        over();
        n = omen.n;
        room = omen.room;
        // M-211: nothing is seen or heard of it on the wall (the camera used to jitter).
        place(feeds.findIndex((feed) => feed.id === room));
        return;
      }
      if (omen.step === 'near') { sound('mirrorHit', .8); return; }
      if (omen.scare !== 'tv') {
        if (omen.step !== 'hit' || omen.room === undefined) return;
        over();
        n = omen.n;
        room = omen.room;
        close = omen.scare;
        since = now;
        place(feeds.findIndex((feed) => feed.id === room));
        plan = [{ from: 0, shot: 'lens', full: true }, { from: 1, shot: 'live' }];
        return;
      }
      if (omen.n !== n) return;
      if (omen.step === 'drop') { over(); return; }
      plan = planOf(omen.variant!);
      since = now;
    },
    /** Before the wall is drawn: he is there, or not. */
    before(state: Snapshot) {
      calm = !!state.calm;
      paused = !!state.paused;
      if (!plan) return;
      const t = (roundNow() - since) / 1000, sebi = state.sebi;
      // The wall never shows him where he is not (a false alarm shows nobody).
      const lies = !close && (!sebi || sebi.away || roomAt(sebi) !== room);
      // A hunt, the end of the round, an end that never came: at once.
      if (state.phase !== 'playing' || sebi?.cycle?.phase === 'hunt' || lies && plan.some((part) => part.shot === 'lens') || t > plan.at(-1)!.from + .2) { over(); return; }
      // What the snow uncovers is there before it goes.
      const { shot } = shotAt(plan, t), next = shot === 'snow' ? shotAt(plan, t + .22).shot : shot;
      if (next !== 'looks' && next !== 'lens') { world.double(); return; }
      const him = world.double(room), camera = cameras[feeds.findIndex((feed) => feed.id === room)];
      if (!him || !camera || !sebi) return;
      if (next === 'looks') {
        him.pose('stare');
        him.stand(sebi.x, 0, sebi.z, Math.atan2(-(camera.position.x - sebi.x), -(camera.position.z - sebi.z)));
      } else {
        him.pose('face', { mouth: 1 });
        him.before(camera, 'face', .26, 0, .01, .12, .5);
      }
    },
    /** After it: the tiles. */
    frame(source: HTMLCanvasElement, regions: readonly Region[]) {
      // (In a pause the clock stands still: so does what is on.)
      if (!plan || paused) return;
      const now = roundNow();
      const copy = () => {
        const { ctx, canvas, index } = sheet;
        const { x, y, w, h: tall } = regions[index], top = source.height - y - tall;
        ctx.drawImage(source, x, top, w, tall, 0, 0, canvas.width, canvas.height);
      };
      const t = (now - since) / 1000, part = shotAt(plan, t), { ctx, canvas } = sheet;
      if (sheet.index < 0) return;
      if (part.shot !== shown) {
        shown = part.shot;
        stop?.();
        stop = undefined;
        // M-141: not before his face: a crackle would say it is coming.
        if (shown === 'snow' && !calm && !plan!.some((next) => next.from > t && next.shot === 'lens')) stop = sound('staticBurst', .5);
        if (shown === 'lens') sound(close === 'hiding' ? 'scareHit' : close ? 'mirrorHit' : 'lensHit');
        canvas.classList.toggle('full', !!part.full);
        // The held picture is the one from before the cut.
        if (shown === 'still') copy();
      }
      const dark = calm ? veil(plan!, t) : 0;
      canvas.hidden = part.shot === 'live' && !dark;
      if (canvas.hidden) return;
      if (part.shot === 'snow' && !calm) {
        // It rolls; no two frames of it are alike.
        const flip = Math.random() < .5 ? -1 : 1;
        ctx.setTransform(flip, 0, 0, 1, flip < 0 ? canvas.width : 0, 0);
        const roll = Math.floor(Math.random() * canvas.height);
        ctx.drawImage(noise, 0, roll - canvas.height);
        ctx.drawImage(noise, 0, roll);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        return;
      }
      if (part.shot !== 'still') copy();
      if (dark) { ctx.fillStyle = `rgb(0 0 0 / ${dark})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    },
    clear: over,
    dispose() { over(); sheet.canvas.remove(); },
  };
}
