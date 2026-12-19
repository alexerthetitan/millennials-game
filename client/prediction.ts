import { TICK_MS, WALK_SPEED } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { move } from '../shared/level/motion.ts';
import type { Intent, Player } from '../shared/protocol.ts';

export function prediction(initial: Player, now = performance.now()) {
  let pos: Point = { x: initial.x, z: initial.z };
  let residual = { x: 0, z: 0 };
  let last = now;
  let lastAck = -1;
  const sentAt = new Map<number, number>();
  const frames: { start: number; end: number; vx: number; vz: number }[] = [];

  function sent(seq: number, at: number) {
    sentAt.set(seq, at);
    for (const [key, time] of sentAt) if (at - time > 1500) sentAt.delete(key);
  }

  /** `factor`: the speed share while something slows the player (Sebi's sweater). */
  function frame(input: Intent, closed: string[], at: number, factor = 1): Point {
    const dt = Math.max(0, Math.min(80, at - last));
    last = at;
    const scale = WALK_SPEED * factor / 1000 / Math.max(1, Math.hypot(input.x, input.z));
    const vx = input.x * scale, vz = input.z * scale;
    frames.push({ start: at - dt, end: at, vx, vz });
    while (frames.length && frames[0].end < at - 1500) frames.shift();
    const blend = 1 - Math.exp(-dt / 125);
    pos = move(pos, vx * dt + residual.x * blend, vz * dt + residual.z * blend, closed);
    residual.x *= 1 - blend;
    residual.z *= 1 - blend;
    return pos;
  }

  function reconcile(authority: Player, closed: string[], at: number) {
    if (authority.ack !== undefined) {
      if (authority.ack < lastAck) return;
      lastAck = authority.ack;
    }
    const acknowledged = authority.ack === undefined ? undefined : sentAt.get(authority.ack);
    if (acknowledged === undefined && at - last < 500 && Math.hypot(authority.x - pos.x, authority.z - pos.z) < 1) return;
    let target: Point = { x: authority.x, z: authority.z };
    if (acknowledged !== undefined) {
      // The server already applied one tick of the acknowledged command.
      const through = acknowledged + TICK_MS;
      for (const f of frames) {
        const dt = f.end - Math.max(through, f.start);
        if (dt > 0) target = move(target, f.vx * dt, f.vz * dt, closed);
      }
    }
    residual = { x: target.x - pos.x, z: target.z - pos.z };
    if (Math.hypot(residual.x, residual.z) > .85 || at - last > 500) {
      pos = target;
      residual = { x: 0, z: 0 };
    }
  }
  return { sent, frame, reconcile };
}
