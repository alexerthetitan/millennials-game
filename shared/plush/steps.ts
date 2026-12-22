// M-056: the only sound of the plush animals: soft fabric feet behind a player's back, on the phone of the one nearest to it,
// seldom, and gone the moment they turn.
import { PLUSH } from '../constants.ts';
import { clearLine, inPicture } from '../level/plush.ts';
import type { Intent, Snapshot } from '../protocol.ts';

/** Radians a player may look about before it counts as turning round. */
const TURNED = .3;
export function createSteps(play: (spot: { x: number; z: number }, volume: number) => () => void) {
  let last = -Infinity, playing: { stop: () => void; of: number; yaw: number; until: number } | undefined;
  const end = () => { playing?.stop(); playing = undefined; };
  /** `eye`: this phone's player, awake and not hidden; undefined: nobody who could hear them. */
  return (state: Snapshot, me: string | null, eye: (Intent & { pitch?: number }) | undefined, now: number) => {
    const animals = state.stairs?.plush?.animals;
    if (!animals || !eye || state.paused) { end(); return; }
    if (playing) {
      const a = animals[playing.of], turned = eye.yaw - playing.yaw;
      if (now > playing.until) playing = undefined;
      else if (a?.pose !== 'walk' || Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) > TURNED || inPicture(eye, a, state.closed)) end();
      return;
    }
    if (now - last < PLUSH.stepsMs) return;
    const of = animals.findIndex((a) => {
      const far = Math.hypot(a.x - eye.x, a.z - eye.z);
      return a.pose === 'walk' && far < PLUSH.stepsRange && -Math.sin(eye.yaw) * (a.x - eye.x) - Math.cos(eye.yaw) * (a.z - eye.z) < 0
        && !inPicture(eye, a, state.closed) && clearLine(eye, a, state.closed)
        && !state.players.some((p) => p.character !== me && p.connected && !p.ghost && Math.hypot(a.x - p.x, a.z - p.z) < far);
    });
    if (of < 0) return;
    last = now;
    const { x, z } = animals[of];
    playing = { of, yaw: eye.yaw, until: now + 1600, stop: play({ x, z }, .3 * (1 - .5 * Math.hypot(x - eye.x, z - eye.z) / PLUSH.stepsRange)) };
  };
}
