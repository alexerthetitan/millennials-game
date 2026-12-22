// M-033 B: the black silhouette on this phone: it is there when you turn, and gone when you look. Server/shades.ts says where and when;
// this page knows where you look. No sound, no vibration, no message.
import { roundNow } from '../shared/pause.ts';
import { HZ, SCARES, SHADES } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { offMiddle, shadeAim, shadeSeen, shadeSpot, type ShadeSpot } from '../shared/level/shades.ts';
import type { Shade } from '../shared/protocol.ts';
import type { Double } from '../shared/sebi/double.ts';
import { MIRRORS } from '../shared/level/mirrors.ts';
import { reflected } from './omens.ts';

/** Seconds: it comes, and it sinks into the dark with the torch, which then comes back. */
const COME = .35, GO = .28, BACK = .5, DIM = .25;

interface World { shade(where?: 'mirror' | 'seen', level?: number): Double | undefined; setShadeDim(level: number): void }

/** Where it stands and looks, flat behind a window. Also for the TV. */
export function stand(it: Double, spot: ShadeSpot, eye: Point, k = 0) {
  const x = spot.to ? spot.x + (spot.to.x - spot.x) * k : spot.x, z = spot.to ? spot.z + (spot.to.z - spot.z) * k : spot.z;
  const yaw = spot.window ? Math.sign(spot.x - eye.x) * Math.PI / 2 : spot.to ? Math.atan2(spot.x - spot.to.x, spot.z - spot.to.z) : Math.atan2(-(eye.x - x), -(eye.z - z));
  it.stand(x, 0, z, yaw, SHADES.size, spot.window ? .004 : 1);
}

export function createShades(world: World, random: () => number = Math.random) {
  let now: { n: number; spot: ShadeSpot; from: number; look: number; looked: number; turn: number; place?: Point & { yaw: number }; going?: number } | undefined;
  let back = -Infinity, last = 0;
  const gone = () => { now = undefined; world.shade(); };
  return {
    tell(it: Shade) {
      if (it.spot === undefined) { if (now?.n === it.n && now.going === undefined) now.going = roundNow(); return; }
      const spot = shadeSpot(it.spot);
      gone();
      if (spot) now = { n: it.n, spot, from: roundNow(), look: SHADES.look[0] + random() * (SHADES.look[1] - SHADES.look[0]), looked: 0, turn: random() < .5 ? (random() < .5 ? -1 : 1) * (35 + random() * 25) : 0 };
    },
    /** Every frame. `free`: nobody holds, hunts or hides them, and they work on nothing. */
    frame(time: number, me: Point & { yaw: number }, closed: readonly string[], free: boolean) {
      const dt = Math.min(.1, Math.max(0, (time - last) / 1000));
      last = time;
      if (!now) { const since = (time - back) / 1000; world.setShadeDim(since < BACK ? DIM + (1 - DIM) * since / BACK : 1); return; }
      const { spot } = now, t = (time - now.from) / 1000;
      if (!free) { gone(); back = -Infinity; world.setShadeDim(1); return; }
      if (spot.to) {
        const k = t * HZ / SHADES.slide, it = world.shade('seen');
        if (k >= 1 || !it) { gone(); return; }
        it.pose('stand');
        stand(it, spot, me, k);
        return;
      }
      if (spot.mirror && !now.place) now.place = reflected(me, MIRRORS.find((m) => m.room === spot.room)!, 'doorway', closed);
      const at = spot.mirror ? MIRRORS.find((m) => m.room === spot.room)! : shadeAim(spot, me, closed), seen = shadeSeen(spot, me, closed, SCARES.reach + .4, SCARES.cone + .3);
      if (seen && at && offMiddle(me, at) < (spot.mirror ? SCARES.cone : SHADES.straight)) now.looked += dt;
      const near = !spot.mirror && Math.hypot(spot.x - me.x, spot.z - me.z) < SHADES.near;
      if (now.going === undefined && (now.looked >= now.look || near || t >= SHADES.stay / HZ)) now.going = time;
      const going = now.going === undefined ? 0 : (time - now.going) / 1000 / GO;
      // Behind a wall by now, or it was the light that went.
      if (going >= 1 || going && !seen) { gone(); if (seen) back = time; world.setShadeDim(seen ? DIM : 1); return; }
      const it = world.shade(spot.mirror ? 'mirror' : 'seen', Math.min(1, t / COME) * (1 - going));
      world.setShadeDim(1 - (1 - DIM) * going);
      if (!it) return;
      // Only its head turns, slowly, until it looks at them.
      it.pose('stand', { turn: now.turn * Math.max(0, 1 - t / 2.5) });
      if (now.place) it.stand(now.place.x, 0, now.place.z, now.place.yaw, SHADES.size); else stand(it, spot, me);
    },
    clear() { gone(); back = -Infinity; world.setShadeDim(1); },
  };
}
