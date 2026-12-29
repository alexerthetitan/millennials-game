// M-127: the Santas at the building's door, once per game: a film of 50 seconds over the whole TV and every phone. The server keeps its
// time (Room.carol()); the pictures and the sound came finished (film v3): four openings of 5 s, one for whoever opens the door, then one
// rest for all; the sound is one piece, because the carol runs across the cut.
import { HZ } from '../constants.ts';
import { onStairs, WELL, type Point } from '../level/apartment.ts';
import type { StairsView } from '../protocol.ts';

type Santas = StairsView['santas'];
/** The film is on: the round stands still. */
export const carolOn = (santas: Santas, tick: number) => !!santas && tick < santas.end;
/** Seconds into the film. */
export const carolTime = (santas: NonNullable<Santas>, tick: number) => (tick - santas.tick) / HZ;

/** The door: in the wall of the half-landing under floor 0. `y`: that half-landing. */
export const STREET = { x: WELL.x + WELL.run + WELL.half, z: WELL.middle + .745, y: -WELL.rise, w: 1.24, h: 2.12 } as const;
/** The flight down to it is free: on floor 0, before and after the film (Xer, 2026-12-28: steps one sees are never shut without a word). */
export const downstairs = (stairs: { floor: number; walk?: unknown } | undefined) => stairs?.floor === 0 && !stairs.walk;
/** On that flight, or on the floor before the door. Only while nobody walks up: from then on the northern half there is the half-landing over it. */
export const isBelow = (at: Point) => onStairs(at) && (at.z > WELL.middle ? at.x > WELL.x - .16 : at.x >= WELL.x + WELL.run);

/** Seconds of the film between which the picture is black, for a room without flashing lights, or without scares; the sound goes on.
 *  The lamp fails at 32.0 and 46.0, the killing is 36 to 43, what he does to them is on show from 46 on, and he looks at them at 48.6. */
const DARK = { calm: [[31.75, 32.6], [35.95, 46.6]], spared: [[31.75, Infinity]] } as const;
const FADE = .25;
/** How dark the picture is at `t`, 0 to 1. Black from the first second of a span to its last, the fades are outside it. */
export function veil(t: number, { calm, noScares }: { calm?: boolean; noScares?: boolean }) {
  const spans = noScares ? DARK.spared : calm ? DARK.calm : [];
  return Math.max(0, ...spans.map(([from, to]) => Math.min(1, Math.max(0, 1 - Math.max(from - t, t - to) / FADE))));
}
/** Without scares the killing is not sprung on the ear either: from `from` to `to` the sound goes down to `level`, and stays there. */
export const HUSH = { from: 35, to: 36, level: .35 } as const;
export const loudness = (t: number, noScares: boolean) => noScares ? 1 - (1 - HUSH.level) * Math.min(1, Math.max(0, (t - HUSH.from) / (HUSH.to - HUSH.from))) : 1;
