// M-100: a body turned for a moment towards what its hand does (Player.act `yaw`), whatever its player looks at.
import type { Character } from '../constants.ts';
import type { Player } from '../protocol.ts';

/** Seconds for most of a turn, there and back. */
const EASE = .09;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function createTurning() {
  const bodies = new Map<Character, { turn: number; now: number }>();
  return {
    drop(who: Character) { bodies.delete(who); },
    /** How far from `yaw`, where they look, the body is drawn. */
    at(player: Pick<Player, 'character' | 'act'>, yaw: number, now: number) {
      const to = player.act?.yaw === undefined ? 0 : wrap(player.act.yaw - yaw), was = bodies.get(player.character);
      if (!was && !to) return 0;
      const k = was ? 1 - Math.exp(-Math.max(0, now - was.now) / 1000 / EASE) : 0, turn = (was?.turn ?? 0) + wrap(to - (was?.turn ?? 0)) * k;
      if (!to && Math.abs(turn) < .005) { bodies.delete(player.character); return 0; }
      bodies.set(player.character, { turn, now });
      return turn;
    },
  };
}
