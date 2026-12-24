// M-081: caught from 16 °C on, the picture goes on this player's own screen: black closes in over the blood, all of the walk is only
// heard (darksound.ts), and the eyes open on the floor of Baia 2. The snapshots say what is black and until when; the clock only shapes
// the edges. Picture and controls of this page alone: the server, the TV and the others know nothing of it. blood.ts draws it.
import { EYE_HEIGHT, HZ, LOCKUP, SNATCH, type Character } from '../shared/constants.ts';
import { doors, frontDoor, furniture, roomAt, type Point } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { clearLine } from '../shared/level/plush.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { filmTime, snatching, steady } from '../shared/snatch/story.ts';

/** Seconds. After the hit: `close`. After the door is locked: `after`; from then on (the eyes open) a look that fails (`peek`: up, down),
 *  `open`, and `rise` to their feet. `gone`: let go on the way. `calm`: in and out without all that. `quick`: they move by themselves. */
export const DARK = { close: [.75, 1.75], pull: [.15, 1.5], after: 1.5, peek: [0, .5, .75, 1.05], ajar: .4, open: [1.3, 2.2], rise: [3.3, 4.8], quick: .5, gone: .4, calm: .4 } as const;
/** The eye on the floor: metres up, radians over. `near`: furniture as close as this is under the eye, by `over`, unless it can lie up to `aside` further. */
export const FLOOR = { eye: .3, roll: .5, near: .25, over: .12, aside: .2, pull: .3, sink: .2, pitch: -.13 } as const;

const ease = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

/** What there is to see: `shut` (black from the edges) and `lid` (the eyelids), 0 open to 1; `pull`: the head in his hand; `down`: 1 on the
 *  floor, 0 on their feet. `veil`: evenly black, without edges (the calm switch). */
export interface Look { shut: number; lid: number; pull: number; down: number; veil: number }
const OPEN: Look = { shut: 0, lid: 0, pull: 0, down: 0, veil: 0 };
/** `t` seconds after the hit. */
export function closing(t: number, soft: boolean): Look {
  if (soft) return { ...OPEN, veil: ease(DARK.close[0], DARK.close[0] + DARK.calm, t) };
  return { ...OPEN, shut: ease(...DARK.close, t), pull: ease(...DARK.pull, t) };
}
/** `t` seconds after the eyes begin to open (before 0: black). `moved`: when they moved by themselves. */
export function waking(t: number, soft: boolean, moved?: number): Look {
  if (soft) return { ...OPEN, veil: 1 - ease(0, DARK.calm, t) };
  if (t < 0) return { ...OPEN, shut: 1, down: 1 };
  const [a, b, c, d] = DARK.peek, up = moved === undefined ? 0 : ease(moved, moved + DARK.quick, t), own = ease(...DARK.rise, moved === undefined ? t : Math.min(t, moved));
  return { ...OPEN, lid: 1 - Math.max(DARK.ajar * ease(a, b, t) * (1 - ease(c, d, t)), ease(...DARK.open, t)), down: (1 - own) * (1 - up) };
}

const reach = (at: Point) => furniture.filter(({ solid, hidden, box }) => solid && !hidden && distanceTo(at, box) < FLOOR.near - 1e-6 && roomAt({ x: box.x + box.w / 2, z: box.z + box.d / 2 }) === roomAt(at));
/** Where the eye lies on the floor of Baia 2: a hand's breadth aside of what stands closer than `near`; where there is no room for that,
 *  over it, never in it. */
export function floorEye(at: Point): Point & { y: number } {
  const eye = { x: at.x, z: at.z };
  for (let i = 0; i < 3; i++) for (const { box } of reach(eye)) {
    const x = eye.x - Math.max(box.x, Math.min(box.x + box.w, eye.x)), z = eye.z - Math.max(box.z, Math.min(box.z + box.d, eye.z)), d = Math.hypot(x, z);
    if (d) { eye.x += x / d * (FLOOR.near - d); eye.z += z / d * (FLOOR.near - d); }
  }
  if (!reach(eye).length && !blocked(eye, [LOCKUP.room]) && roomAt(eye) === roomAt(at) && Math.hypot(eye.x - at.x, eye.z - at.z) < FLOOR.aside) return { ...eye, y: FLOOR.eye };
  return { x: at.x, z: at.z, y: Math.min(EYE_HEIGHT, Math.max(FLOOR.eye, ...reach(at).map((piece) => piece.height + FLOOR.over))) };
}
const leaf = doors.find((door) => door.id === LOCKUP.room)!.box;
/** The way to look to face its door. */
export const toDoor = (at: Point) => Math.atan2(-(leaf.x + leaf.w / 2 - at.x), -(leaf.z + leaf.d / 2 - at.z));
/** M-095: to the open front door, for whoever can see it from where they lie. */
export function toFront(at: Point, shut: readonly string[]) {
  const x = frontDoor.x + frontDoor.w / 2, z = frontDoor.z + frontDoor.d / 2;
  return clearLine(at, { x, z }, shut) ? Math.atan2(at.x - x, at.z - z) : undefined;
}

export function createDark() {
  /** ms on the round's clock. `hit`: the catch (-Infinity: it was dark before this page saw it). */
  /** `fell`: M-095, the snatch (its tick) that threw them down, not his hand. */
  let fell: number | undefined;
  let hit: number | undefined, wake: number | undefined, left: { at: number; from: Look } | undefined, moved: number | undefined, soft = false;
  const seconds = (from: number, now: number) => (now - from) / 1000;
  function look(now: number): Look {
    if (hit === undefined) return OPEN;
    if (left) {
      const k = 1 - ease(0, DARK.gone, seconds(left.at, now)), { from } = left;
      return { shut: from.shut * k, lid: from.lid * k, pull: from.pull * k, down: from.down * k, veil: from.veil * k };
    }
    // (Caught right at that door, they are locked in before it has closed.)
    return wake === undefined || now < wake && seconds(hit, now) < DARK.close[1] ? closing(seconds(hit, now), soft) : waking(seconds(wake, now), soft, moved);
  }
  const over = (now: number) => left ? seconds(left.at, now) >= DARK.gone || !left.from.shut && !left.from.lid && !left.from.pull && !left.from.down && !left.from.veil
    : wake !== undefined && (soft ? seconds(wake, now) >= DARK.calm : seconds(wake, now) >= (moved === undefined ? DARK.rise[1] : Math.min(DARK.rise[1], moved + DARK.quick)));
  function clear() { hit = wake = left = moved = fell = undefined; }
  return {
    /** With every snapshot. `held`, `caught`: grabbed() of blood.ts. `at`: when the blood hits, if this page saw the catch. `late`: seconds this snapshot is old. */
    update(state: Snapshot, me: Character, now: number, { held, at, calm, late = 0 }: { held: boolean; at?: number; calm: boolean; late?: number }) {
      const mine = state.players.find((p) => p.character === me), taken = state.stairs?.taken;
      // M-095: on the floor since the film; it ends, and their eyes open.
      if (snatching(taken, state.tick) && taken!.cast.includes(me)) {
        const at = now + (SNATCH.filmTicks / HZ - filmTime(taken!, state.tick) - late) * 1000;
        if (fell !== taken!.tick) { clear(); fell = taken!.tick; hit = -Infinity; wake = at; soft = calm; }
        else if (wake !== undefined) wake = steady(wake, at);
        return;
      }
      if (held) {
        if (hit === undefined || left || wake !== undefined) { clear(); hit = at ?? -Infinity; soft = calm; }
        return;
      }
      if (hit === undefined) return;
      // His for good, or another screen: that one comes at once.
      if (!mine || mine.ghost || state.phase !== 'playing') { clear(); return; }
      if (fell !== undefined) return;
      const inside = mine.locked === 'in' && !!state.lockup?.shut;
      if (wake === undefined && !left && inside) wake = now + (DARK.after - (state.tick - state.lockup!.since) / HZ - late) * 1000;
      else if (!left && !inside) left = { at: now, from: look(now) };
    },
    look(now: number) {
      if (hit !== undefined && over(now)) clear();
      return look(now);
    },
    /** Nothing at all to see: nothing is drawn. */
    black(now: number) { const { shut, lid, veil } = look(now); return shut >= 1 || lid >= 1 || veil >= 1; },
    /** From the first dark edge until the eyes are open: no controls, no words, no steps of their own. */
    blind(now: number) { const { shut, lid, veil } = look(now); return !left && (shut > 0 || lid > 0 || veil > 0); },
    /** On the floor, or getting up: what they do themselves is quicker (`move`). */
    get waking() { return hit !== undefined && wake !== undefined && !left; },
    move(now: number) { if (hit !== undefined && wake !== undefined && !left && !soft && !this.blind(now)) moved ??= seconds(wake, now); },
    /** Seconds since the hit, and until the eyes open (after it: below 0); undefined: no such thing. */
    since(now: number) { return hit === undefined || left || fell !== undefined && now < wake! ? undefined : seconds(fell === undefined ? hit : wake!, now); },
    until(now: number) { return wake === undefined || left ? undefined : -seconds(wake, now); },
    get on() { return hit !== undefined && !left; },
    get soft() { return soft; },
    /** M-095: thrown down by him, where they stood. */
    get fell() { return fell !== undefined; },
    /** No connection: they see again. */
    leave(now: number) { if (hit !== undefined) left ??= { at: now, from: look(now) }; },
  };
}
export type Dark = ReturnType<typeof createDark>;
