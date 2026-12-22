import { TICK_MS } from './constants.ts';
import { roundTime } from './pause.ts';
import type { Intent, Snapshot } from './protocol.ts';

const delay = 100;
function interpolate<T extends Intent>(from: T | undefined, to: T, t: number): T {
  if (!from || Math.hypot(to.x - from.x, to.z - from.z) > 1) return to;
  const angle = to.yaw - from.yaw;
  return { ...to, x: from.x + t * (to.x - from.x), z: from.z + t * (to.z - from.z),
    yaw: from.yaw + t * Math.atan2(Math.sin(angle), Math.cos(angle)) };
}

// Keep a playout clock in server ticks. Nudge its epoch slowly to absorb Wi-Fi jitter.
export function timeline(first: Snapshot, now = performance.now()) {
  const queue = [first];
  // On the round's clock (M-046): after a pause the pictures go on where they stood.
  let epoch = roundTime(now) - first.tick * TICK_MS;
  let cursor = first.tick;
  function push(state: Snapshot, at = performance.now()) {
    const latest = queue.at(-1)!;
    if (state.tick < latest.tick) return;
    if (state.tick === latest.tick) { queue[queue.length - 1] = state; return; }
    const error = roundTime(at) - state.tick * TICK_MS - epoch;
    if (Math.abs(error) > 500 || state.tick - latest.tick > 10) {
      queue.length = 0;
      epoch += error;
      cursor = state.tick;
    } else epoch += Math.max(-1, Math.min(1, error * .04));
    queue.push(state);
    if (queue.length > 12) queue.shift();
  }
  function sample(at: number): Snapshot {
    cursor = Math.max(cursor, Math.min(queue.at(-1)!.tick, (roundTime(at) - epoch - delay) / TICK_MS));
    while (queue.length > 1 && queue[1].tick <= cursor) queue.shift();
    const [a, b] = queue;
    if (!b || cursor <= a.tick) return a;
    const t = (cursor - a.tick) / (b.tick - a.tick);
    return { ...a,
      sebi: b.sebi && interpolate(a.sebi, b.sebi, t),
      players: b.players.map((p) => interpolate(a.players.find((prior) => prior.character === p.character), p, t)),
    };
  }
  return { push, sample };
}
