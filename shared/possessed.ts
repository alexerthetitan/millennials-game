// M-117: who lies in the bed of the red room: one of the players' characters, possessed. It uncovers itself slowly, sits up, looks at
// whoever is in there, and gets up once the ice is broken or they stay too long. One film (tools/redbed) for every screen; the
// server (server/bed.ts) says where in it we are.
import { HZ, type Character } from './constants.ts';
import type { NookId } from './level/red.ts';

/** The film's marks, in its seconds: the hand is out, it sits, its feet are on the floor, it has leaned forward, it stands. Between
 *  `seated` and `lean` nothing moves but its head. (`leant` is a little of the way: bent further, a head that looks at somebody lies on its side.) */
export const FILM = { out: 4.6, sat: 10.2, seated: 14.9, lean: 15, leant: 15.9, up: 19.7, end: 20.5 } as const;

/** M-182 (Xer, 28 Dec): it is Sebi who lies there, and the longer somebody searches the further the sheet slides off him; he sits and looks, and never gets up in here: he comes
 *  as they leave (M-160's break through the door). `true`: M-117's friend again, who catches them. */
export const WAKES = false;

/** All of them are starting values. */
export const BED = {
  /** Seconds somebody has been in there when the film goes on, and how far it goes then. */
  stages: [{ from: 12, to: FILM.out }, { from: 24, to: FILM.sat }, { from: 38, to: FILM.seated }, { from: 75, to: FILM.leant }],
  /** So much sooner with each blow, and with a bare hand on the ice, seconds. */
  blow: 7, knock: 3,
  /** Still there by then: it gets up. */
  patience: 100,
  /** M-182: how far it has slid after so many seconds in there: [seconds, the film's], never still; and so much sooner with each place they search. */
  slides: [[0, 0], [20, FILM.out], [42, FILM.sat], [65, FILM.seated]], search: 3,
  /** From the ice breaking, or from the end of its patience, until it has them. */
  riseTicks: 4 * HZ,
} as const;

/** How far the film is to be after `seconds` in there. */
export function stageAt(seconds: number) {
  let to = 0;
  for (const stage of BED.stages) if (seconds >= stage.from) to = stage.to;
  return to;
}

/** M-182: the same while he only slides out from under it. */
export function slidTo(seconds: number) {
  const { slides } = BED;
  const next = slides.findIndex(([at]) => seconds < at);
  if (next < 0) return slides[slides.length - 1][1];
  const [a, from] = slides[Math.max(0, next - 1)], [b, to] = slides[next];
  return from + (to - from) * (seconds - a) / (b - a);
}

export interface BedView {
  who: Character | 'sebi';
  /** Seconds into the film. */
  t: number;
  /** It is getting up: nothing stops it now. */
  up?: true;
  /** M-161: under the blanket they once hid the hot radiator with. */
  blanket?: true;
}

/** The red room's part of the snapshot that belongs to the one in there now. */
export interface RedVisit {
  /** Blows the ice has had. */
  hits: number;
  /** Bare hands on the ice. */
  knocks: number;
  searched: NookId[];
  /** The hammer has been found. */
  hammer?: true;
  /** It shows where it is: a glint. */
  glint?: NookId;
  bed?: BedView;
}
