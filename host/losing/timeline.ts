// M-083: the losing scene's one clock, in seconds: "The morning after". The 3D scene and the fallback video share it. No picture and
// no sound here: only when things happen, who sits where, and which way this loss ends.
import { CHARACTERS, type Character } from '../../shared/constants.ts';

/** When each shot starts: midnight on the sofa, the morning, Adiță's face, Sebi comes in, the tea, the four, his own eyes, he leaves,
 *  the door again. */
export const SHOTS = { night: 0, morning: 2.5, face: 3.8, enter: 4.9, tea: 7.2, four: 10.4, degree: 12.1, leave: 14, door: 18.5 } as const;
/** The red clock: 23:59 becomes 00:00, and the light dies. */
export const CLOCK = 1.2, DIES = 1.55;
export const DOOR = { in: 5, beep: 12.9, leave: 14.1, close: 15.7 } as const;
/** The door opens again, and what looks round it. */
export const VISIT = { open: 17.5, head: 17.75, tilt: 19.35, grin: 19.95 } as const;
export const TITLE = 17.55;
export const SLAM = 21, LOSS_SECONDS = 22.2;
/** From the second loss of an evening on: only this. */
export const SHORT_FROM = 17;
/** The video starts here with the switch against flashing lights: after the light has died. */
export const CALM_FROM = SHOTS.morning;

/** The three ways it ends: where the head comes from. The first is the approved film's. */
export const VISITS = ['side', 'low', 'over'] as const;
export type Visit = typeof VISITS[number];

/** A piece of a recorded line: at second `at`, the recording from `from` to `to`. */
export interface Said { id: string; at: number; from: number; to: number; horror?: boolean }
/** In the morning; both are in the morning's sound. */
export const MORNING_LINES: readonly Said[] = [{ id: 'L14', at: 6.1, from: 0, to: .8 }, { id: 'E2', at: 8.35, from: 0, to: 4.95 }];
export const VISIT_LINES: Readonly<Record<Visit, readonly Said[]>> = {
  side: [{ id: 'L20', at: 18.75, from: 3.4, to: 4.7, horror: true }],
  low: [{ id: 'X1', at: 18.5, from: 0, to: 2.4, horror: true }],
  // Without the long breath between its two sentences.
  over: [{ id: 'M4', at: 18.5, from: 1.15, to: 2.4, horror: true }, { id: 'M4', at: 19.95, from: 3.5, to: 4.24, horror: true }],
};

/** The loss before this one: when, and how it ended. */
export interface Before { at: number; visit: Visit }
/** After this long without a loss it is another evening, ms. */
export const EVENING_MS = 8 * 3600_000;
export interface Loss { from: number; visit: Visit }
/** The whole scene for an evening's first loss, then its end, never the same one twice in a row. */
export function pickLoss(before: Before | undefined, now: number, random: () => number = Math.random): Loss {
  if (!before || now - before.at > EVENING_MS || now < before.at) return { from: 0, visit: 'side' };
  const others = VISITS.filter((visit) => visit !== before.visit);
  return { from: SHORT_FROM, visit: others[Math.min(others.length - 1, Math.floor(random() * others.length))] };
}

const KEY = 'millennials.lastLoss';
/** What this page remembers of the evening: a reload in the middle of it does not bring the whole scene back. */
export function createEvening(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => sessionStorage) {
  let before: Before | undefined;
  function read() {
    try {
      const kept = JSON.parse(storage().getItem(KEY) ?? 'null') as Before | null;
      if (kept && Number.isFinite(kept.at) && VISITS.includes(kept.visit)) before = kept;
    } catch { /* Only this page's own memory. */ }
    return before;
  }
  return {
    next: (now: number, random?: () => number) => pickLoss(read(), now, random),
    /** It was shown. */
    shown(visit: Visit, now: number) {
      before = { at: now, visit };
      try { storage().setItem(KEY, JSON.stringify(before)); } catch { /* Kept in memory. */ }
    },
  };
}

export type LossEnding = 'scene' | 'video';
/** The video shows all four and the possessed face: only when all four played, and never with the scares switched off. */
export const videoFits = (who: readonly Character[], spared: boolean) => who.length === CHARACTERS.length && !spared;
/** What shows a loss; undefined: straight to the recap. */
export function pickLossEnding(ready: { scene: boolean; video: boolean }): LossEnding | undefined {
  return ready.scene ? 'scene' : ready.video ? 'video' : undefined;
}

/** Where each of them sits on the sofa and which way they are turned: x, z, degrees. */
export type Seat = readonly [x: number, z: number, degrees: number];
const ROW: readonly Character[] = ['klax', 'alex', 'marica', 'rada'];
const FOUR: readonly Seat[] = [[9.24, .74, 9], [9.8, .72, 3], [10.37, .73, -4], [10.92, .74, -10]];
const MIDDLE = 10.08, APART = .56;
/** Fewer than four sit in the middle. */
export function seats(who: readonly Character[]): Map<Character, Seat> {
  const row = ROW.filter((character) => who.includes(character));
  return new Map(row.map((character, i) => {
    if (row.length === FOUR.length) return [character, FOUR[i]];
    const off = (i - (row.length - 1) / 2) * APART;
    return [character, [MIDDLE + off, .73, -11 * off]];
  }));
}
/** Their own number on the sofa, whoever is missing: a way to shiver, a tilt of the head. */
export const seatOf = (who: Character) => ROW.indexOf(who);

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 before `a`, 1 after `b`, smooth between. */
export const ss = (a: number, b: number, t: number) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };

/** How far the living room's door stands open. */
export function doorAt(t: number) {
  if (t < DOOR.leave) return ss(DOOR.in, DOOR.in + .45, t);
  if (t < VISIT.open) return 1 - ss(DOOR.close, DOOR.close + 1, t);
  // Open again in one swing, and slammed under the black.
  return .86 * (1 - (1 - clamp((t - VISIT.open) / .8)) ** 2.2);
}
