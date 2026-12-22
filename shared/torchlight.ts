// M-055: what a phone's torch does beyond its plain beam. Out of Baia 2 and charged, it flares up by itself while Sebi is in view
// (the only clue what it is good for); once he ran from it, it dies for a while and only an outline of what is near is left.
// Pure: shared/world.ts puts the two numbers into the shader.
import type { Player, Snapshot } from './protocol.ts';
import { doors, inRed, type Point } from './level/apartment.ts';
import { distanceTo, throughWall } from './level/motion.ts';

export const TORCHLIGHT = {
  /** How much brighter it burns with him in view: within `range` metres and `angle` radians of where the phone looks. */
  flare: 1.9, range: 7, angle: .7,
  /** It fades with the calm switch and flickers without; it comes back in `back` ms. */
  calmMs: 400, dieMs: 380, back: 400,
} as const;

/** Is he in the picture, with no wall and no shut door between? */
export function inView(from: Point & { yaw: number }, at: Point, closed: readonly string[]) {
  const dx = at.x - from.x, dz = at.z - from.z, far = Math.hypot(dx, dz);
  if (far > TORCHLIGHT.range || inRed(from) !== inRed(at) || (-Math.sin(from.yaw) * dx - Math.cos(from.yaw) * dz) < far * Math.cos(TORCHLIGHT.angle)) return false;
  if (throughWall(from, { ...at, w: 0, d: 0 })) return false;
  const shut = doors.filter((door) => closed.includes(door.id));
  for (let d = .1; d < far; d += .1) if (shut.some((door) => distanceTo({ x: from.x + dx * d / far, z: from.z + dz * d / far }, door.box) < .02)) return false;
  return true;
}

export function createTorchlight() {
  let gain = 1, last: number | undefined, dead = false, since = -Infinity;
  /** `beam`: times the torch; `glow`: 0 to 1, the outline of what is near. */
  return (state: Pick<Snapshot, 'sebi' | 'closed' | 'calm'>, me: Pick<Player, 'blind' | 'flare'> | undefined, eye: Point & { yaw: number }, now: number) => {
    const dt = last === undefined ? 0 : Math.max(0, now - last);
    last = now;
    if (!!me?.blind !== dead) { dead = !!me?.blind; since = dt ? now : -Infinity; }
    const him = state.sebi && !state.sebi.away && !state.sebi.ceiling && state.sebi.state !== 'Flee' ? state.sebi : undefined;
    const goal = !dead && me?.flare && him && inView(eye, him, state.closed) ? TORCHLIGHT.flare : 1;
    gain += (goal - gain) * (1 - Math.exp(-dt / 140));
    const t = now - since;
    if (!dead) { const k = Math.min(1, t / TORCHLIGHT.back); return { beam: gain * k, glow: 1 - k }; }
    if (state.calm) { const k = Math.min(1, t / TORCHLIGHT.calmMs); return { beam: gain * (1 - k), glow: k }; }
    // On, off, half, off.
    const k = t / TORCHLIGHT.dieMs, left = k >= 1 ? 0 : k < .18 ? 1 : k < .4 ? .05 : k < .62 ? .55 : k < .8 ? .02 : .2;
    return { beam: gain * left, glow: Math.min(1, k) };
  };
}
