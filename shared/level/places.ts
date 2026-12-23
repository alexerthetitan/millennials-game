// M-074: one player per hiding place, and a rest after it. The server decides with it; the phone shows it before anybody presses.
import { HIDE, type Character } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';

type People = readonly { character: Character | null; hidden?: string; ghost?: boolean; connected: boolean }[];
type Rests = NonNullable<Snapshot['rests']>;

/** Who holds `spot`. A dropped phone stays hidden, but holds nothing: a round never times a seat out. */
export const holders = (players: People, spot: string) =>
  players.filter((p) => p.character && p.hidden === spot && p.connected && !p.ghost).map((p) => p.character!);

/** Sebi turns full circle in the red room and finds everyone who is not hidden: two fit into each of its two places. */
export const fits = (spot: string) => spot.startsWith('red') ? HIDE.redFits : 1;

/** Why nobody can go into `spot` now: who is in it, or the ticks left of its rest. */
export function placeShut(spot: string, players: People, rests: Rests | undefined, tick: number): { by: Character } | { rest: number } | undefined {
  const inside = holders(players, spot);
  if (inside.length >= fits(spot)) return { by: inside[0] };
  const rest = (rests?.[spot] ?? 0) - tick;
  return !inside.length && rest > 0 ? { rest } : undefined;
}
