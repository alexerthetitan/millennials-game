// M-025 step 6: the TV's GPU budget. One feed at a time gets the heavy effects (ambient occlusion and screen-space
// reflections): the one where something happens, Sebi first, then the most players. The other seven keep TAA, bloom
// and the grade. The focus moves at most every HOLD ms, so a player crossing a doorway does not make it flicker.
import { roomAt, type RoomId } from '../shared/level/apartment.ts';
import type { Snapshot } from '../shared/protocol.ts';

export const FOCUS = { hold: 2500, sebi: 3, player: 1 } as const;

export interface Focus { index: number; since: number }

/** Interest of each feed's room right now. */
export function interest(state: Pick<Snapshot, 'players' | 'sebi'>, rooms: readonly RoomId[]) {
  const score = rooms.map(() => 0);
  const add = (at: { x: number; z: number }, points: number) => {
    const room = roomAt(at);
    rooms.forEach((id, i) => { if (id === room) score[i] += points; });
  };
  if (state.sebi) add(state.sebi, FOCUS.sebi);
  for (const player of state.players) if (!player.hidden && !player.ghost) add(player, FOCUS.player);
  return score;
}

/** The next focus: the most interesting feed, once the current one has held for FOCUS.hold and is beaten. */
export function nextFocus(state: Pick<Snapshot, 'players' | 'sebi'>, rooms: readonly RoomId[], current: Focus, now: number): Focus {
  const score = interest(state, rooms);
  let best = current.index;
  score.forEach((s, i) => { if (s > score[best]) best = i; });
  if (best === current.index || now - current.since < FOCUS.hold) return current;
  return { index: best, since: now };
}
