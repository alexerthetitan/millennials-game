// M-130: the bathroom's chase, second by second: when his fists meet the door, for the bodies (shared/players/bathing.ts), the leaf and the sound.
import type { Mood } from '../characters/face.ts';
import type { ChaseView } from '../chases.ts';
import { HZ } from '../constants.ts';

/** Seconds of his clip `Knock` at which a fist lands: right and left in turn. Before them both hands lie on the glass. */
const FISTS = [2.5, 2.98, 3.42, 3.85, 4.3];
/** The clip starts over from here, after its last knock. */
export const LOOP = { from: 1.6, to: 4.55 } as const;
/** Seconds of `Knock` a part begins at. */
export const KNOCK: Readonly<Record<string, number>> = { handle: .6, pick: 3.4, flush: .4, caught: 3.3 };
/** After a miss he bangs again: from here in the clip, so many seconds of it. */
export const AGAIN = { from: 2.2, for: 1.35 } as const;
/** Ticks into `caught` until the door flies open; and he is done. */
export const OPENS = 9;
/** Ticks into `caught` at which he comes in at them. The film ends as he reaches them: from there the round's own catch goes on. */
export const STORM = 40;

/** Seconds of the clip, `t` seconds into a part. */
export const knockAt = (part: string, t: number) => { const { from, to } = LOOP, at = (KNOCK[part] ?? 0) + t; return at < to ? at : from + (at - from) % (to - from); };
/** Ticks of a part at which a fist has landed, up to `ticks`. */
export function fists(it: Pick<ChaseView, 'part' | 'marks' | 'at'>, ticks: number): number[] {
  const out: number[] = [];
  if (it.part === 'song') for (const mark of it.marks ?? []) if (mark.hit === false) for (const f of FISTS) { const s = f - AGAIN.from; const n = (mark.said ?? mark.at) - it.at + Math.round(s * HZ); if (s > 0 && s < AGAIN.for && n <= ticks) out.push(n); }
  if (!(it.part in KNOCK)) return out;
  for (let n = 1; n <= ticks; n++) {
    const a = knockAt(it.part, (n - 1) / HZ), b = knockAt(it.part, n / HZ);
    if (FISTS.some((f) => f > a && f <= b)) out.push(n);
  }
  return it.part === 'caught' ? out.filter((n) => n < OPENS) : out;
}

/** Their face, so many seconds into a part: the knock startles them, they sing scared, and scared he has them; in between they play innocent. */
export function faceIn(it: Pick<ChaseView, 'part' | 'marks' | 'at'>, tick: number): { mood: Mood; strength?: number } | undefined {
  const t = (tick - it.at) / HZ, wrong = (it.marks ?? []).some((mark) => mark.hit === false && tick - (mark.said ?? mark.at) >= 0 && tick - (mark.said ?? mark.at) < HZ);
  switch (it.part) {
    case 'handle': return t < 1.9 ? undefined : t < 2.6 ? { mood: 'surprised' } : { mood: 'worried', strength: 1.2 };
    case 'pick': return { mood: 'worried', strength: 1.2 };
    case 'song': return wrong ? { mood: 'scared' } : { mood: 'worried', strength: 1.5 };
    case 'flush': return { mood: 'worried', strength: 1.2 };
    case 'goes': return t < 1 ? { mood: 'worried' } : { mood: 'amused' };
    case 'caught': return t < OPENS / HZ ? { mood: 'worried', strength: 1.2 } : t < 1.1 || t > STORM / HZ - .1 ? { mood: 'scared' } : { mood: 'surprised', strength: .8 };
  }
}
