// M-055: what a phone's torch does beyond its plain beam. Out of Baia 2 and charged, it flares up by itself while Sebi is in view
// (the only clue what it is good for); once he ran from it, it dies for a while and only an outline of what is near is left.
// Pure: shared/world.ts puts the two numbers into the shader.
import type { Player, Snapshot } from './protocol.ts';
import { doors, fromRed, inRed, RED, rooms, walls, type Point } from './level/apartment.ts';
import { crosses, distanceTo, entry, throughWall } from './level/motion.ts';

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

/** M-110: from 16 °C on everybody has a torch in the hand: is this one's to be seen? */
export const shines = (p: Pick<Player, 'hidden' | 'ghost' | 'blind' | 'connected'>) => !p.hidden && !p.ghost && !p.blind && p.connected;
/** M-110: how far its beam goes: to the first wall or shut door ahead, whatever stands in the room; the part of the flat it
 *  is in (x and z, from and to); and does it leave that through a door. */
export function beamOf(at: Point & { yaw: number }, closed: readonly string[], most = 8): { reach: number; area: readonly [number, number, number, number]; leaves: boolean } {
  if (inRed(at)) {
    // Sebi's room again, with every door shut.
    const { reach, area: [x, z, w, d] } = beamOf(fromRed(at), doors.map((door) => door.id), most);
    return { reach, area: [x + RED.dx, z, w + RED.dx, d], leaves: false };
  }
  const shut = doors.filter((door) => closed.includes(door.id)), to = (d: number) => ({ x: at.x - Math.sin(at.yaw) * d, z: at.z - Math.cos(at.yaw) * d });
  const cut = (d: number) => { const end = to(d); return throughWall(at, { ...end, w: 0, d: 0 }) || shut.some((door) => crosses(at, end, door.box)); };
  let reach = most;
  if (cut(most)) for (let lo = 0, i = 0; i < 9; i++) { const mid = (lo + reach) / 2; if (cut(mid)) reach = mid; else lo = mid; }
  type Area = (typeof rooms)[number]['areas'][number];
  const holds = (a: Area, p: Point) => p.x >= a.x && p.x <= a.x + a.w && p.z >= a.z && p.z <= a.z + a.d;
  const end = to(reach), room = rooms.find((r) => r.areas.some((a) => holds(a, at)));
  // The hall is of two pieces: the one it stands in, and any other of the same room that the beam goes into.
  const own = room?.areas.filter((a) => holds(a, at) || [.25, .5, .75, .98].some((k) => holds(a, to(reach * k)))) ?? [];
  const area = own.length ? [Math.min(...own.map((a) => a.x)) - .06, Math.min(...own.map((a) => a.z)) - .06, Math.max(...own.map((a) => a.x + a.w)) + .06, Math.max(...own.map((a) => a.z + a.d)) + .06] as const
    : [-1e3, -1e3, 1e3, 1e3] as const;
  return { reach, area, leaves: end.x < area[0] || end.z < area[1] || end.x > area[2] || end.z > area[3] };
}

/** The beam in the air, from the lamp in the hand (`at`; the body is at `body`): how far it goes, `far` at most, and how wide it
 *  gets to its left and its right for each metre, `wide` at most, so that no part of it comes out behind a wall or a shut door. */
export function airOf(body: Point, at: Point & { yaw: number }, closed: readonly string[], far: number, wide: number): { reach: number; left: number; right: number } {
  if (inRed(body)) return airOf(fromRed(body), fromRed(at), doors.map((door) => door.id), far, wide);
  const solid = [...walls, ...doors.filter((door) => closed.includes(door.id)).map((door) => door.box)];
  const first = (a: Point, b: Point) => solid.reduce((least, box) => Math.min(least, entry(a, b, box)), 1);
  // The hand itself is in the wall, or past it.
  if (first(body, at) < 1) return { reach: 0, left: wide, right: wide };
  const sin = Math.sin(at.yaw), cos = Math.cos(at.yaw), to = (d: number, side: number) => ({ x: at.x - sin * d + cos * side, z: at.z - cos * d - sin * side });
  const reach = far * first(at, to(far, 0));
  const edge = (way: number) => Math.min(...[.5, 1].map((part) => { const k = first(at, to(reach, way * wide * part * reach)); return k < 1 ? wide * part * k : wide; }));
  return { reach, left: edge(-1), right: edge(1) };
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
