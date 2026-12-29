// M-130: the bathroom's chase, second by second: when his fists meet the door, for the bodies (shared/players/bathing.ts), the leaf and the sound.
import type { Mood } from '../characters/face.ts';
import type { ChaseView } from '../chases.ts';
import { HZ } from '../constants.ts';
import { hinges } from '../level/swing.ts';

/** Seconds of his clip `Knock` at which a fist lands: right and left in turn. Before them both hands lie on the door. */
const FISTS = [2.5, 2.98, 3.42, 3.85, 4.3], /** With one arm, the other hanging. */ RIGHTS = [2.5, 3.42, 4.3];
/** The clip starts over from here, after its last knock. */
export const LOOP = { from: 1.6, to: 4.55 } as const;
/** Seconds of `Knock` a part begins at. */
export const KNOCK: Readonly<Record<string, number>> = { handle: .6, pick: 3.8, dark: 1.9, caught: 3.3, /** M-198 */ knocks: 3.3 };
/** After a miss he bangs again: from here in the clip, so many seconds of it. */
export const AGAIN = { from: 2.2, for: 1.35 } as const;
/** Ticks into `caught` until the door flies open; and he is done. */
export const OPENS = 9;
/** Ticks into `caught` at which he comes in at them. The film ends as he reaches them: from there the round's own catch goes on. */
export const STORM = 40;

/** Ticks into `dark`: they shut the water; the light goes out, and he stops to listen. */
export const TAP = 13, LIGHT = 41;
/** On from there: they step behind the door; he opens it, is inside, turns to go, and shuts it behind him. */
export const HIDES = 45, ENTERS = 62, /** From here on they have to hold. */ HUSH = 84, INSIDE = 90, LEAVES = 146, SHUTS = 170;
/** Ticks into `found`: he has turned to the leaf and his hand is at its edge, it comes away from the wall, he comes at them. */
export const GRABS = 22, PULLS = 24, FINDS = 40;
const PULLED = .72;
/** M-198: ticks into `fooled` at which he turns to go, after the knock from the front door. `called` and `fooled` are `dark`, held where he
 *  stands in there and then gone on with: its tick, so many ticks into them. */
export const HEEDS = 33;
const STOOD = INSIDE + 30;
export const inDark = (part: string, t: number): number | undefined => part === 'dark' ? t : part === 'called' ? STOOD : part === 'fooled' ? t < HEEDS ? STOOD + (LEAVES - STOOD) * Math.max(0, t) / HEEDS : LEAVES + t - HEEDS : undefined;
/** How far the bathroom's leaf stands open (radians) while the scene has it; undefined: as doors do. */
export function leafAt(it: Pick<ChaseView, 'part' | 'at'> & { stand?: { chose?: string; room: string } }, tick: number): number | undefined {
  const t = tick - it.at, wide = hinges.get('bath')!.max, ease = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
  const n = inDark(it.part, t);
  if (n !== undefined) return (wide - .2) * ease((n - ENTERS) / 18) * (1 - ease((n - SHUTS) / 10));
  if (it.part === 'found') return wide - .2 - PULLED * ease((t - PULLS) / 12);
  return undefined;
}
/** A point of the leaf, so many metres from its hinge, when it stands open by `angle`. */
export function onLeaf(angle: number, far: number) {
  const h = hinges.get('bath')!;
  return { x: h.x + (h.along.x * Math.cos(angle) + h.out.x * Math.sin(angle)) * far, z: h.z + (h.along.z * Math.cos(angle) + h.out.z * Math.sin(angle)) * far };
}
/** How high the light switch is, metres. */
export const SWITCH = 1.2;
/** The recording they sing with (showerAria in shared/sound.ts): it begins `from` ticks into `song`, the presses are its long high note, the
 *  same again, and the run down. Its last line, gone flat, is over `goes`. */
export const ARIA = { from: 8, marks: [23, 43, 73], ticks: 126 } as const;
/** Mouths for it, ten a second (measured from its loudness). */
const VOWELS = 'ABCBBCBBCEDEDDECCEEDDDEEDDEEECCCECBCCCCCCCCBBBCBBBCCBBCCCBBAABCDDDDEECCEDDDEDEDDDEEECCCCBB';
/** Which second of the recording is heard, `t` ticks into the part; none after a wrong note, until the next right one. */
export function sung(it: Pick<ChaseView, 'part' | 'marks' | 'at'>, t: number): number | undefined {
  if (it.part === 'goes') return (ARIA.ticks - ARIA.from + t) / HZ;
  if (it.part !== 'song') return undefined;
  let from: number | undefined = ARIA.from, second = 0;
  for (const mark of it.marks ?? []) {
    const said = (mark.said ?? mark.at) - it.at;
    if (mark.hit === undefined || said > t) continue;
    if (!mark.hit) from = undefined;
    else if (from === undefined) { from = said; second = (mark.at - it.at - ARIA.from) / HZ; }
  }
  return from === undefined || t < from ? undefined : second + (t - from) / HZ;
}
export const vowel = (second: number | undefined) => second === undefined ? 'A' : (VOWELS[Math.round(second * 10)] ?? 'A') as 'A' | 'B' | 'C' | 'D' | 'E';

/** Seconds of the clip, `t` seconds into a part. */
export const knockAt = (part: string, t: number) => { const { from, to } = LOOP, at = (KNOCK[part] ?? 0) + t; return at < to ? at : from + (at - from) % (to - from); };
/** Ticks of a part at which a fist has landed, up to `ticks`. */
export function fists(it: Pick<ChaseView, 'part' | 'marks' | 'at'>, ticks: number): number[] {
  const out: number[] = [];
  if (it.part === 'song') for (const mark of it.marks ?? []) if (mark.hit === false) for (const f of FISTS) { const s = f - AGAIN.from; const n = (mark.said ?? mark.at) - it.at + Math.round(s * HZ); if (s > 0 && s < AGAIN.for && n <= ticks) out.push(n); }
  if (!(it.part in KNOCK)) return out;
  for (let n = 1; n <= ticks; n++) {
    const a = knockAt(it.part, (n - 1) / HZ), b = knockAt(it.part, n / HZ);
    if (RIGHTS.some((f) => f > a && f <= b)) out.push(n);
  }
  return it.part === 'caught' ? out.filter((n) => n < OPENS) : it.part === 'dark' ? out.filter((n) => n < LIGHT) : out;
}

/** They let go behind the door: the hand comes off their mouth, and a breath with it. */
export const lets = (it: Pick<ChaseView, 'part' | 'at' | 'held' | 'waits'>, tick: number) => it.part === 'dark' && !it.held && !it.waits && tick - it.at >= HUSH && tick - it.at < LEAVES;

/** Their face, so many seconds into a part: the knock startles them, they sing scared, and scared he has them; in between they play innocent. */
export function faceIn(it: Pick<ChaseView, 'part' | 'marks' | 'at' | 'held' | 'waits'>, tick: number): { mood: Mood; strength?: number } | undefined {
  const t = (tick - it.at) / HZ, wrong = (it.marks ?? []).some((mark) => mark.hit === false && tick - (mark.said ?? mark.at) >= 0 && tick - (mark.said ?? mark.at) < HZ);
  switch (it.part) {
    case 'handle': return t < 2.3 ? undefined : t < 3 ? { mood: 'surprised' } : { mood: 'worried', strength: 1.2 };
    case 'pick': return { mood: 'worried', strength: 1.2 };
    case 'song': return wrong ? { mood: 'scared' } : { mood: 'worried', strength: 1.5 };
    case 'dark': return lets(it, tick) ? { mood: 'surprised' } : { mood: 'worried', strength: 1.5 };
    case 'called': case 'fooled': return { mood: 'worried', strength: 1.5 };
    case 'goes': return t < 1 ? { mood: 'worried' } : { mood: 'amused' };
    case 'found': return { mood: 'scared' };
    case 'caught': return t < OPENS / HZ ? { mood: 'worried', strength: 1.2 } : t < 1.1 || t > STORM / HZ - .1 ? { mood: 'scared' } : { mood: 'surprised', strength: .8 };
  }
}
