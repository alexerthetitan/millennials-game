// M-109 (M-056): the plush animals are heard before they are seen: soft feet of the nearest one that walks where this phone does not
// look, from its real side, louder and quicker with every metre. Far off they die away when it stops; close by they stop dead.
import { PLUSH } from '../constants.ts';
import { clearLine, inPicture } from '../level/plush.ts';
import type { Intent, Snapshot } from '../protocol.ts';

/** Milliseconds between two feet, close by and at the edge of hearing; how many more after it has stopped far off. */
const PACE = [210, 470] as const, TAIL = 2;
/** How loud a foot is `far` metres away, and how long until the next. */
export function footfall(far: number, clear: boolean) {
  const near = Math.max(0, 1 - far / PLUSH.stepsRange);
  return { volume: (.1 + .75 * near ** 1.4) * (clear ? 1 : .55), wait: PACE[1] + (PACE[0] - PACE[1]) * near };
}
/** `stopped` (M-116): the one there has just stopped dead, close by. */
export function createSteps(play: (spot: { x: number; z: number }, volume: number) => () => void, stopped?: (spot: { x: number; z: number }) => void) {
  let next = 0, tail = 0, foot: { stop: () => void; until: number } | undefined, last: { x: number; z: number; volume: number; who: number } | undefined;
  const dead = () => { if (foot) foot.stop(); foot = undefined; last = undefined; tail = 0; };
  /** `eye`: this phone's player, awake and not hidden; undefined: nobody who could hear them. */
  return (state: Snapshot, eye: (Intent & { pitch?: number }) | undefined, now: number) => {
    const animals = state.stairs?.plush?.animals;
    if (!animals || !eye || state.paused) { dead(); return; }
    if (foot && now > foot.until) foot = undefined;
    const all = animals.map((a, who) => ({ a, who, far: Math.hypot(a.x - eye.x, a.z - eye.z) })).sort((p, q) => p.far - q.far);
    // One right behind them, walking or not: nothing at all is heard.
    if (all.some(({ a, far }) => a.pose !== 'sit' && far <= PLUSH.stepsHush && clearLine(eye, a, state.closed))) { if (last) stopped?.({ x: last.x, z: last.z }); dead(); return; }
    const it = all.find(({ a, far }) => a.pose === 'walk' && far < PLUSH.stepsRange && !inPicture(eye, a, state.closed));
    if (now < next) return;
    const step = (x: number, z: number, volume: number, wait: number) => { next = now + wait; foot = { stop: play({ x, z }, volume), until: now + 300 }; };
    if (it) {
      const { volume, wait } = footfall(it.far, clearLine(eye, it.a, state.closed));
      last = { x: it.a.x, z: it.a.z, volume, who: it.who };
      tail = TAIL;
      step(it.a.x, it.a.z, volume, wait);
    } else if (last && tail > 0) {
      // Seen at last: it stands as if it had never moved.
      if (animals[last.who] && inPicture(eye, animals[last.who], state.closed)) { dead(); return; }
      step(last.x, last.z, last.volume * (tail === 2 ? .5 : .22), PACE[1] + (TAIL - tail) * 140);
      if (!--tail) last = undefined;
    }
  };
}
