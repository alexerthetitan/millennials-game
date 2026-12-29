import { TICK_MS } from './constants.ts';
import { roundTime } from './pause.ts';
import type { Intent, PlushAnimal, Snapshot } from './protocol.ts';

const delay = 100;
/** Over this many ms late a snapshot comes when the one before it has all but run out. */
const LATE = 45;
function interpolate<T extends Intent>(from: T | undefined, to: T, t: number): T {
  if (!from || Math.hypot(to.x - from.x, to.z - from.z) > 1) return to;
  const angle = to.yaw - from.yaw;
  return { ...to, x: from.x + t * (to.x - from.x), z: from.z + t * (to.z - from.z),
    yaw: from.yaw + t * Math.atan2(Math.sin(angle), Math.cos(angle)) };
}

/** M-056: a step of the waddle and the head between two ticks; from one pose to another there is nothing between. */
function animal(from: PlushAnimal | undefined, to: PlushAnimal, t: number): PlushAnimal {
  if (!from || from.pose !== to.pose || Math.hypot(to.x - from.x, to.z - from.z) > .3) return from ?? to;
  const mix = (a: number, b: number) => a + t * (b - a);
  return { ...interpolate(from, to, t), turn: mix(from.turn, to.turn), nod: mix(from.nod, to.nod), step: mix(from.step, to.step) };
}
/** M-117: the film of the one in the red room's bed between two ticks: the TV's camera creeps by it, and stood still in every third picture. */
function bed(a: Snapshot['red'], b: Snapshot['red'], t: number): Snapshot['red'] {
  if (!a?.bed || !b?.bed || a.bed.who !== b.bed.who || a.bed.up !== b.bed.up || Math.abs(b.bed.t - a.bed.t) > 1) return a;
  return { ...a, bed: { ...a.bed, t: a.bed.t + t * (b.bed.t - a.bed.t) } };
}
// Keep a playout clock in server ticks. Nudge its epoch slowly to absorb Wi-Fi jitter.
export function timeline(first: Snapshot, now = performance.now()) {
  const queue = [first];
  // On the round's clock (M-046): after a pause the pictures go on where they stood.
  let epoch = roundTime(now) - first.tick * TICK_MS;
  let cursor = first.tick;
  /** How much longer than TICK_MS a tick of this server takes, learned. */
  let drift = 0;
  /** So many snapshots in a row came too late to be drawn between, and by how much the least late of them. */
  let late = 0, least = Infinity;
  function push(state: Snapshot, at = performance.now()) {
    const latest = queue.at(-1)!;
    if (state.tick < latest.tick) return;
    if (state.tick === latest.tick) { queue[queue.length - 1] = state; return; }
    const error = roundTime(at) - state.tick * TICK_MS - epoch;
    if (Math.abs(error) > 500 || state.tick - latest.tick > 10) {
      queue.length = 0;
      epoch += error;
      cursor = state.tick;
    } else {
      // M-117: the server's timer took 51 to 52 ms for a tick of 50 (until M-175; a net now). Without `drift` this clock ran ahead of it, was
      // out of snapshots within seconds, and everything on it went on at 20 steps a second.
      const nudge = Math.max(-2, Math.min(2, error * .05));
      drift = Math.max(-5, Math.min(5, drift + nudge * .015));
      epoch += nudge + drift;
    }
    // The server stood still for a moment: once back to `delay` behind it, not seconds of catching up. One late packet has early ones after it.
    if (error > LATE) { late++; least = Math.min(least, error); } else { late = 0; least = Infinity; }
    if (late === 8) { epoch += least; late = 0; least = Infinity; }
    queue.push(state);
    if (queue.length > 12) queue.shift();
  }
  function sample(at: number): Snapshot {
    cursor = Math.max(cursor, Math.min(queue.at(-1)!.tick, (roundTime(at) - epoch - delay) / TICK_MS));
    while (queue.length > 1 && queue[1].tick <= cursor) queue.shift();
    const [a, b] = queue;
    if (!b || cursor <= a.tick) return a;
    const t = (cursor - a.tick) / (b.tick - a.tick);
    // M-115a: a film begins or ends with the later one: nobody is in their new place before the cut. M-165: nor dead, nor without what they hold.
    // M-145: so does a part of a chase that has them somewhere else at once.
    const cut = a.moment?.since !== b.moment?.since, parts = a.moment?.kind === 'chase' && b.moment?.kind === 'chase' && a.moment.part !== b.moment.part;
    const between = <T extends Intent>(from: T | undefined, to: T) => cut && from ? from : from && parts && Math.hypot(to.x - from.x, to.z - from.z) > .3 ? { ...to, x: from.x, z: from.z, yaw: from.yaw } : interpolate(from, to, t);
    return { ...a,
      ...(a.red?.bed ? { red: bed(a.red, b.red, t) } : {}),
      sebi: b.sebi && between(a.sebi, b.sebi),
      ...(a.stairs?.plush && b.stairs?.plush ? { stairs: { ...a.stairs, plush: { ...a.stairs.plush, animals: b.stairs.plush.animals.map((to, i) => animal(a.stairs!.plush!.animals[i], to, t)) } } } : {}),
      ...(a.friends && b.friends ? { friends: b.friends.map((to) => between(a.friends!.find((it) => it.character === to.character), to)) } : {}),
      // Whoever dies of a film is in its picture to the last.
      players: b.players.map((p) => {
        const from = a.players.find((prior) => prior.character === p.character), at = between(from, p);
        return cut && from && at.ghost !== from.ghost ? { ...at, ghost: from.ghost } : at;
      }),
    };
  }
  return { push, sample,
    /** Where in time the last sample was, with the part of the tick: a camera by the whole tick moves only 20 times a second. */
    get at() { return cursor; } };
}
