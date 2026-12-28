// M-128: the kicks of the struggle on his shoulder, heard as the knee lands in the picture (slow motion and all), not as it is pressed.
import { TICK_MS } from './constants.ts';
import { told } from './level/shoulder.ts';
import type { Snapshot } from './protocol.ts';
import { onFilm } from './slowmo.ts';

/** The pictures are so many ticks behind the server (interpolation.ts). */
const BEHIND = 2;
/** Seconds the sound begins before that: its hit is .067 s into the file, and it can only begin with a snapshot, half a tick late on average. */
const LEAD = .067 + TICK_MS / 2000;
/** How many knees have landed by then. */
function landed(state: Snapshot) {
  const film = onFilm(state, state.tick - BEHIND), it = film.state.moment;
  if (it?.kind !== 'chase' || it.id !== 'struggle') return undefined;
  const { t, rings } = told(it, (film.tick - it.since) * TICK_MS / 1000);
  return { who: it.who, count: rings.filter((ring) => ring.hit && ring.at !== undefined && t >= ring.at - LEAD).length };
}
/** One of them does between the two snapshots. */
export function kneeLands(before: Snapshot, now: Snapshot) {
  const is = landed(now), was = landed(before);
  return !!is && was?.who === is.who && is.count > was.count;
}
