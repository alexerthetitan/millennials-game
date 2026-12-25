// M-114: what client/film.ts knows about its films: which picture belongs to which moment, and how they are fetched.
import { CHARACTERS } from '../shared/constants.ts';
import { openingPlan, type OpeningPlan } from '../shared/opening.ts';
import { SHORT_FROM, SHOTS } from '../host/losing/timeline.ts';

/** A piece, and the rest after each: about 1.3 Mbit/s for each player, so that the round's own messages always get through. */
const PIECE = 160 * 1024, REST_MS = 1000;
/** The whole opening scene, seconds. */
const OPENING = 30.5;

const ALL_SHOTS = openingPlan(CHARACTERS).cuts;
/** Where the opening's video is at `t`: the shots of whoever does not play are left out. */
export function openingFrame(plan: OpeningPlan, t: number) {
  if (t >= plan.logo) return Math.min(OPENING, OPENING - plan.seconds + t);
  const i = Math.max(0, plan.cuts.findLastIndex(({ from }) => from <= t)), cut = plan.cuts[i], whole = cut.whole + t - cut.from;
  // In the video the others' shots are on both sides of it: one made longer waits on its last picture.
  const own = ALL_SHOTS.find(({ id }) => id === cut.id)!;
  return Math.max(own.from, Math.min(whole, own.to - .05));
}

/** `gentle`: no scares, or no flashing lights, in this room. Seconds of a loss that may be shown then; undefined: all of it. */
export const lossPart = (gentle: boolean) => gentle ? { from: SHOTS.morning, to: SHORT_FROM } : undefined;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A file in pieces, with a rest after each. A server that knows no pieces gives it whole. */
export async function fetchGently(url: string, alive: () => boolean, { piece = PIECE, rest = REST_MS } = {}): Promise<Blob | undefined> {
  const parts: Blob[] = [];
  for (let from = 0, total = Infinity; from < total;) {
    if (!alive()) return undefined;
    const answer = await fetch(url, { headers: { Range: `bytes=${from}-${from + piece - 1}` } });
    if (!answer.ok) throw new Error(`${answer.status}`);
    const type = answer.headers.get('content-type') ?? '';
    // A dev server answers a missing file with a page.
    if (type.startsWith('text/')) throw new Error('not a film: ' + type);
    const part = await answer.blob();
    if (answer.status !== 206) return part;
    total = Number(answer.headers.get('content-range')?.split('/')[1]);
    if (!part.size || !Number.isFinite(total)) throw new Error('no length');
    parts.push(part);
    from += part.size;
    if (from < total) await wait(rest);
  }
  return new Blob(parts, { type: parts[0].type });
}
