// M-073: where a player's body is drawn while they sit down and get up. The server puts them on the seat and off it in one tick: the
// picture takes a moment, and a sitting body faces out of the seat, wherever its player looks.
import type { Character } from '../constants.ts';
import { seatById } from '../level/seats.ts';
import type { Player } from '../protocol.ts';

const DOWN = 450, UP = 350;
interface Spot { x: number; z: number; yaw: number }
export interface Seated extends Spot { /** The feet are not walking, whatever the spot does. */ still?: boolean }
/** Faster than anybody runs: put there. */
const PUT = 3.5;

export function createSeating() {
  const bodies = new Map<Character, { seat?: string; at: Spot; raw: Spot; now: number; from?: Spot; since: number; walks: number }>();
  return {
    /** Not in the picture: when they are again, they sit there already. */
    drop(who: Character) { bodies.delete(who); },
    at(player: Player, live: Spot, now: number): Seated {
      const was = bodies.get(player.character), seat = seatById(player.seat);
      if (!was && !seat) return live;
      const goal = seat ?? live, dt = was ? (now - was.now) / 1000 : 0, gone = was ? Math.hypot(live.x - was.raw.x, live.z - was.raw.z) : 0;
      const body = was ?? { seat: player.seat, at: goal, raw: live, now, since: -Infinity, walks: 0 };
      if (dt > 0) body.walks = seat || gone / dt > PUT ? 0 : gone / dt;
      if (body.seat !== player.seat) { body.seat = player.seat; body.from = body.at; body.since = now; }
      const t = Math.min(1, (now - body.since) / (seat ? DOWN : UP)), k = t * t * (3 - 2 * t), from = t < 1 ? body.from : undefined;
      const turn = from ? Math.atan2(Math.sin(goal.yaw - from.yaw), Math.cos(goal.yaw - from.yaw)) : 0;
      body.at = from ? { x: from.x + (goal.x - from.x) * k, z: from.z + (goal.z - from.z) * k, yaw: from.yaw + turn * k } : { x: goal.x, z: goal.z, yaw: goal.yaw };
      body.raw = { x: live.x, z: live.z, yaw: live.yaw };
      body.now = now;
      // On their feet, and there: like anybody again.
      if (!seat && !from) bodies.delete(player.character); else bodies.set(player.character, body);
      return { ...body.at, ...(seat || from && body.walks < .3 ? { still: true } : {}) };
    },
  };
}
