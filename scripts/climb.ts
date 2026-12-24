// M-102: the way over the stairs, for the bots and the tests: up the free lane, round the half-landing, up the other one.
import type { Room } from '../server/room.ts';
import { HZ } from '../shared/constants.ts';
import { WELL, type Point } from '../shared/level/apartment.ts';
import { TOP, type WalkView } from '../shared/level/stairs.ts';

const NORTH = 11.37, SOUTH = 12.5, TURN = WELL.x + WELL.run + .6;
/** The next point for somebody at `at`; `goal`: where they go once they are up. */
export function climbTo(at: Point, way: WalkView['way'], near: boolean, goal: Point): Point {
  const [first, second] = way === 'up' ? [NORTH, SOUTH] : [SOUTH, NORTH];
  if (near) {
    // Out of the doorway first: sideways in it is against its frame.
    if (at.x < WELL.x - .3 && at.z < 10.75) return { x: at.x, z: 11 };
    // Round the sofa of floor 23.
    if (way === 'down' && at.x < 9.7) return at.z > 12.15 ? { x: at.x, z: 12 } : { x: 9.85, z: at.z };
    if (at.x < WELL.x - .3 && Math.abs(at.z - first) > .1) return { x: Math.min(at.x + .2, 9.8), z: first };
    return at.x < TURN - .1 ? { x: TURN, z: first } : { x: TURN, z: second };
  }
  if (at.x > WELL.x - .35) return Math.abs(at.z - second) > .1 && at.x > TURN - .3 ? { x: TURN, z: second } : { x: 9.8, z: second };
  return goal;
}

let seq = 1e6;
/** Walks `who` (socket and character) to the next floor, as their phones would. Returns the ticks it took; stops at `most`. */
export function climb(room: Room, who: { socket: string; character: string }[], { most = 60 * HZ, each }: { most?: number; each?: () => void } = {}) {
  const from = room.snapshot().stairs!.floor, way = from === TOP ? 'down' as const : 'up' as const;
  for (let ticks = 0; ticks < most; ticks++) {
    const state = room.snapshot(), stairs = state.stairs!;
    if (!stairs.walk && (stairs.floor !== from || !stairs.gate)) return ticks;
    for (const { socket, character } of who) {
      const p = state.players.find((q) => q.character === character);
      if (!p || p.ghost) continue;
      const near = !stairs.walk || stairs.walk.under.includes(p.character), to = climbTo(p, way, near, { x: 9, z: 12 }), d = Math.hypot(to.x - p.x, to.z - p.z);
      room.input(socket, { x: d < .05 ? 0 : (to.x - p.x) / d, z: d < .05 ? 0 : (to.z - p.z) / d, yaw: 0, seq: ++seq });
    }
    room.tick();
    each?.();
  }
  return most;
}
