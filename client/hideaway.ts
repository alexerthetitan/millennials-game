// M-074: the own phone's eye while its player is hidden: it goes into the wardrobe or under the bed, looks out through the crack with a
// little lean of the head, and comes back. Picture only: the player is hidden the moment the server says so, and walks again when they are
// out. It starts from the snapshot, never from the press.
import { MathUtils } from 'three';
import { fromNook, HIDING, toNook, type Nook } from '../shared/level/hiding.ts';
import type { Point } from '../shared/level/apartment.ts';

export interface View { x: number; y: number; z: number; yaw: number; pitch: number }
/** The player's own lean: metres to a side, the turn that goes with it (radians), up and down. Under a bed only the head turns. */
export const LEAN = { side: .09, turn: .47, under: 1.05, tilt: .12 } as const;
const smooth = MathUtils.smoothstep, clamp = MathUtils.clamp, mix = MathUtils.lerp;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the head goes to have `at` in the crack: to the other side, by as much as there is room. */
export function peek(nook: Nook, at: Point & { y?: number }) {
  const local = toNook(nook, at), left = local.side - nook.side, ahead = local.out - nook.out;
  if (nook.kind === 'under') return { side: 0, turn: clamp(Math.atan2(left, Math.max(.05, ahead)), -LEAN.under, LEAN.under), tilt: 0 };
  const side = clamp(-left * nook.gap / Math.max(.05, ahead - nook.gap), -nook.room, nook.room), most = nook.kind === 'cloth' ? LEAN.turn : .95;
  return { side, turn: clamp(Math.atan2(left - side, Math.max(.05, ahead)) * .8, -most, most),
    tilt: at.y === undefined ? 0 : clamp(Math.atan2(at.y - nook.eye, Math.max(.3, Math.hypot(left, ahead))), -.6, .25) };
}

export function createHideaway() {
  let state: 'free' | 'in' | 'inside' | 'found' | 'out' = 'free', nook: Nook | undefined, since = 0, last = 0;
  let from: View | undefined, view: View | undefined, on = 0, /** The cover there was when the way out began. */ most = 0, u = 0, v = 0, side = 0, turn = 0, tilt = 0, own = true, checked = false;
  /** The eye in its place, leaning. */
  const seat = (n: Nook, now: number): View => ({ ...fromNook(n, n.side + side, n.out), y: n.eye + (n.kind === 'under' ? .002 : .004) * Math.sin(now / 480),
    yaw: n.turn + Math.PI + turn, pitch: (n.kind === 'under' ? .04 : -.03) + tilt });
  /** From `a` (0) to the seat `b` (1), by way of the floor in front, never through the wood. */
  function between(n: Nook, a: View, b: View, k: { move: number; turn: number; drop: number }): View {
    const front = fromNook(n, n.side, n.out + .65), i = 1 - k.move, m = k.move;
    return { x: i * i * a.x + 2 * i * m * front.x + m * m * b.x, z: i * i * a.z + 2 * i * m * front.z + m * m * b.z,
      y: mix(a.y, b.y, k.drop), yaw: a.yaw + wrap(b.yaw - a.yaw) * k.turn, pitch: mix(a.pitch, b.pitch, k.drop) };
  }
  const go = (next: typeof state, now: number) => { state = next; since = now; most = on; };
  return {
    /** Turns the head instead of the player; false: nothing is hidden, the look is the player's own. Radians, as the look would turn. */
    look(yaw: number, pitch: number) {
      if (!nook || state === 'out' || state === 'found') return state !== 'free';
      if (!own) { own = true; u = clamp(turn / (nook.kind === 'under' ? LEAN.under : LEAN.turn), -1, 1); v = tilt / LEAN.tilt; }
      u = clamp(u + yaw * (nook.kind === 'under' ? 1 : 1.3), -1, 1);
      v = clamp(v + pitch * 2, -1, 1);
      return true;
    },
    /** The way in or out is still being drawn: the feet stand still. */
    get busy() { return state === 'out' || state === 'found'; },
    get spot() { return nook?.id; },
    /** `spot`: where the server says they are. `eyes`: the standing view. `sebi`: at the check of this very place. `steady`: a scare is at
     *  the crack, look straight at it. `pinned`: M-081, found, and it goes black in here: the eye stays. */
    frame(now: number, spot: string | undefined, find: (id: string) => Nook | undefined, eyes: View, more: { calm?: boolean; held?: boolean; gone?: boolean; sebi?: Point & { y?: number }; steady?: boolean; pinned?: boolean }): { view: View; nook?: Nook; cover: number } {
      const dt = last ? (now - last) / 1000 : Infinity, cut = !!more.calm || dt > 1 || dt < 0;
      last = now;
      if (more.gone) { state = 'free'; nook = undefined; }
      if (spot && !more.gone && nook?.id !== spot) {
        from = view ?? eyes;
        nook = find(spot);
        u = v = side = turn = tilt = 0;
        own = true;
        checked = false;
        go(cut ? 'inside' : 'in', now);
      } else if (spot && (state === 'out' || state === 'found')) { from = view ?? eyes; go(cut ? 'inside' : 'in', now); }
      else if (!spot && nook && (state === 'in' || state === 'inside')) {
        from = view ?? eyes;
        go(more.held ? 'found' : 'out', now);
      }
      if (cut && (state === 'out' || state === 'found') && !more.pinned) { state = 'free'; nook = undefined; }
      if (more.pinned && state === 'found' && now - since > HIDING.found * 1000) since = now - HIDING.found * 1000;
      if (!nook || state === 'free') { view = eyes; on = 0; return { view: eyes, cover: 0 }; }
      const n = nook, t = (now - since) / 1000;
      // His check: the head goes to him by itself, until the player moves it.
      if (!!more.sebi !== checked) { checked = !!more.sebi; own = !checked; if (own) u = v = 0; }
      const auto = more.steady ? { side: 0, turn: 0, tilt: 0 } : !own && more.sebi ? peek(n, more.sebi) : undefined;
      const goal = auto ?? { side: n.kind === 'under' ? 0 : -u * LEAN.side, turn: u * (n.kind === 'under' ? LEAN.under : LEAN.turn) }, ease = 1 - Math.exp(-Math.min(.1, Math.max(0, dt)) * (more.steady ? 40 : 7));
      side += (goal.side - side) * ease;
      turn += (goal.turn - turn) * ease;
      tilt += ((auto ? auto.tilt : v * LEAN.tilt) - tilt) * ease;
      if (state === 'in') {
        const T = n.into ?? HIDING.into[n.kind], k = n.kind === 'under' ? { drop: smooth(t, .1, .8), move: smooth(t, .55, T), turn: smooth(t, .6, T) }
          : n.kind === 'doors' ? { move: smooth(t, .3, 1.3), drop: smooth(t, .3, 1.3), turn: smooth(t, .5, T) } : { move: smooth(t, .05, 1), drop: smooth(t, .05, 1), turn: n.into ? smooth(t, .35, 1.4) : smooth(t, .25, T) };
        view = between(n, from!, seat(n, now), k);
        on = n.kind === 'cloth' ? smooth(t, n.into ? 1.2 : .85, T) : k.move > .9 ? 1 : 0;
        if (t >= T) state = 'inside';
      } else if (state === 'inside') { view = seat(n, now); on = 1; }
      else {
        // `eyes` is where they stand now: the server may have put them beside the place they went in from.
        const wait = state === 'found' ? HIDING.found : 0, T = state === 'found' ? HIDING.up : HIDING.back, k = clamp((t - wait) / T, 0, 1), s = smooth(k, 0, 1);
        view = between(n, eyes, from!, { move: 1 - s, turn: 1 - (n.kind === 'under' ? smooth(k, .1, 1) : s), drop: 1 - (n.kind === 'under' ? smooth(k, .35, 1) : s) });
        on = Math.min(most, n.kind === 'cloth' ? Math.max(0, 1 - t / .2) : s < .1 ? 1 : 0);
        if (k >= 1) { state = 'free'; nook = undefined; view = eyes; on = 0; }
      }
      return { view: view!, nook: n, cover: on };
    },
  };
}
