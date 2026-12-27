// M-131: the two chases of act 2 (plan: numbers 4 and 5), as data. How deadly they are: DANGER in shared/chases.ts, with all the others.
// Where everybody is during them and the cameras: stage.ts. When they begin and what they lead to: server/act2.ts.
import { HZ } from '../constants.ts';
import type { ChaseScript } from '../chases.ts';

/** `race`: both run for the living room's radiator. `redDoor`: he comes into his room and only looks towards the red door. */
export type Act2Chase = 'race' | 'redDoor';
export type Act2Word = 'run' | 'left' | 'right' | 'fake' | 'bed' | 'curtain' | 'hold' | 'hush';

/** When each may begin: from this many degrees on (before 16), once in a game. */
export const ACT2 = {
  /** Which of them the game plays: one that waits for the animation checker or for Xer is left out here (now: the race). */
  plays: ['redDoor'] as readonly Act2Chase[],
  from: { race: 11, redDoor: 13 } satisfies Record<Act2Chase, number>,
  /** Who had the last one leaves the next to somebody else, for so long. */
  yieldTicks: 60 * HZ,
  /** Got away: he takes nobody's ear for so long. */
  spareTicks: 15 * HZ,
} as const;

/** Ticks into `valve` at which the radiator is on. */
export const TURNED = { on: 24 } as const;

export const ACT2_CHASES: Record<Act2Chase, ChaseScript> = {
  race: { first: 'seen', caught: 'taken', parts: {
    // He is behind them in the inner hall, and both know where to.
    seen: { do: 'watch', ticks: 20, next: 'run' },
    run: { do: 'watch', ticks: 46, next: 'into' },
    // Round behind the coffee table; he stops on the other side of it.
    into: { do: 'watch', ticks: 38, next: 'circle' },
    // He leans to one side, to come round there: away from him. Left and right as they are in the picture.
    circle: { do: 'choose', ticks: 60, ways: [{ word: 'left', to: 'lap' }, { word: 'right', to: 'wrong', costs: 1 }], silent: 1 },
    lap: { do: 'watch', ticks: 25, next: 'fake' },
    wrong: { do: 'watch', ticks: 40, next: 'fake' },
    // As if they shoved the table at him. Over as soon as it is pressed.
    fake: { do: 'press', ticks: 1, word: 'fake', marks: [[36], [40]], next: 'leap', missed: 'round' },
    // He does not fall for it, and comes round.
    round: { do: 'watch', ticks: 66, next: 'fake' },
    // He does: over a table that never moved.
    leap: { do: 'watch', ticks: 40, next: 'valve' },
    valve: { do: 'watch', ticks: 44, next: 'flee' },
    flee: { do: 'press', ticks: 1, word: 'run', marks: [[24], [27]], next: 'out' },
    out: { do: 'watch', ticks: 34, next: 'away' },
    taken: { do: 'watch', ticks: 36, next: 'away' },
  } },
  redDoor: { first: 'steps', caught: 'foundUnder', caughtIn: { underHush: 'foundLow', behind: 'foundBehind', behindHush: 'foundBehind' }, parts: {
    // They are in his room, and he is in the hall outside the door.
    steps: { do: 'watch', ticks: 40, next: 'where' },
    where: { do: 'choose', ticks: 60, ways: [{ word: 'curtain', to: 'slip' }, { word: 'bed', to: 'dive' }], silent: 1 },
    // His shoes, or his face, and nothing happens for five seconds.
    dive: { do: 'watch', ticks: 11, next: 'under' },
    slip: { do: 'watch', ticks: 18, next: 'behind' },
    under: { do: 'hold', ticks: 124, word: 'hold', from: 40, next: 'underHush' },
    underHush: { do: 'press', ticks: 46, word: 'hush', marks: [[22], [26]], next: 'underLeaves', missed: 'underStare' },
    // Missed: he goes on looking, right into their face.
    underStare: { do: 'watch', ticks: 34, next: 'underLeaves' },
    underLeaves: { do: 'watch', ticks: 66, next: 'away' },
    behind: { do: 'hold', ticks: 124, word: 'hold', from: 40, next: 'behindHush' },
    behindHush: { do: 'press', ticks: 46, word: 'hush', marks: [[22], [26]], next: 'behindLeaves', missed: 'behindStare' },
    behindStare: { do: 'watch', ticks: 40, next: 'behindLeaves' },
    behindLeaves: { do: 'watch', ticks: 48, next: 'away' },
    // He comes, looks, and his hand reaches in, or tears the curtain aside.
    foundUnder: { do: 'watch', ticks: 40, next: 'away' },
    // He was down there already: the same shot goes on.
    foundLow: { do: 'watch', ticks: 40, next: 'away' },
    foundBehind: { do: 'watch', ticks: 25, next: 'away' },
  } },
};

/** Slow motion, a part's own (SKETCH; M-128's shared one takes its place): from so many seconds on, until, at this rate; it eases in and out. */
const SLOW: Readonly<Record<string, { from: number; till: number; rate: number }>> = { fake: { from: .9, till: 9, rate: .25 }, leap: { from: .36, till: 1.35, rate: .27 }, flee: { from: .35, till: 9, rate: .3 } };
const RAMP = .16;
/** Seconds of the scene after `t` real seconds of a part. */
export function story(it: { id: string; part: string }, t: number) {
  const slow = it.id === 'race' ? SLOW[it.part] : undefined;
  if (!slow || t <= slow.from) return t;
  // How long it has been slow, the ramps by half.
  const ramp = (u: number) => u <= 0 ? 0 : u < RAMP ? u * u / 2 / RAMP : u - RAMP / 2;
  return t - (1 - slow.rate) * (ramp(t - slow.from) - ramp(t - slow.till));
}
