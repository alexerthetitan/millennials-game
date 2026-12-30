// M-179: while the chased player has to decide, their heart is heard, and what they choose clicks. It is read from the snapshot alone, so
// every chase has it by itself (shared/chases.ts), on every page. The heart: as long as two words wait for an answer, and wherever the
// picture is slow because of a ring or a hold (`slow: true`, M-128). It stops the moment that is over.
import { CHASE, partOf, type ChaseView } from './chases.ts';
import { closeUp, readyCloseUp } from './sound.ts';

export const PULSE = {
  /** Seconds between two beats with all the time left, and with none. */
  slow: 1, fast: .6,
  /** How loud: whose choice it is, the others' pages, the TV. */
  heart: { mine: 1.25, theirs: .6, tv: .9 }, choice: { mine: 1, theirs: .5, tv: .7 }, /** A ring pressed, on their own page. */ press: .45,
} as const;

/** How much of the time to decide is left, 1 to 0; undefined: nothing to decide now. `tick`: the real one, not the slow picture's. */
export function deciding(it: ChaseView | undefined, tick: number): number | undefined {
  if (!it || it.end || it.waits) return undefined;
  const part = partOf(it), t = tick - it.at;
  if (part.do === 'choose') return it.picked === undefined && t >= 0 && t <= part.ticks + CHASE.late ? Math.max(0, 1 - t / part.ticks) : undefined;
  // (`slow` and `asks` come with M-128's slow motion, shared/slowmo.ts; before it there are none.)
  const slow: { marks?: readonly { at: number; said?: number; slow?: true }[]; asks?: readonly { from: number; to?: number }[] } = it;
  const mark = slow.marks?.find((m) => m.slow && m.said === undefined && tick >= m.at - CHASE.lead);
  if (mark) return Math.max(0, Math.min(1, (mark.at - tick) / CHASE.lead));
  return slow.asks?.some((ask) => tick >= ask.from && ask.to === undefined) ? .5 : undefined;
}

/** `tv`: the wall. */
export function createPulse({ tv = false, sound = closeUp }: { tv?: boolean; sound?: typeof closeUp } = {}) {
  readyCloseUp();
  let next: number | undefined, still: (() => void) | undefined, clicked: string | undefined;
  /** This choice, however long the server waits for a phone that is gone (`at` and `since` move on together then). M-206: and whose, in which part: one
   *  throw follows on another in the same tick, with its choice as far in. */
  const which = (it: ChaseView) => [it.id, it.who, it.part, it.at - it.since].join();
  function rest() { next = undefined; still?.(); still = undefined; }
  return {
    /** Every frame: the page's time in ms, the chase, the picture's real tick, whether it is this page's player. */
    frame(now: number, it: ChaseView | undefined, tick: number, mine = false) {
      const who = tv ? 'tv' : mine ? 'mine' : 'theirs';
      if (!it) clicked = undefined;
      else if (it.picked !== undefined && !it.end && clicked !== which(it)) { clicked = which(it); sound('choice', PULSE.choice[who]); }
      // (Pressed here already: the server's word on it is still on its way.)
      const left = it && partOf(it).do === 'choose' && clicked === which(it) ? undefined : deciding(it, tick);
      if (left === undefined) { if (next !== undefined) rest(); return; }
      if (next !== undefined && now < next) return;
      still = sound('heart', PULSE.heart[who]);
      next = now + 1000 * (PULSE.fast + (PULSE.slow - PULSE.fast) * left);
    },
    /** This page's player has just pressed: at once, not when the server knows. */
    press(it: ChaseView | undefined, choice: boolean) {
      if (choice && it) { if (clicked === which(it)) return; clicked = which(it); rest(); }
      sound('choice', choice ? PULSE.choice.mine : PULSE.press);
    },
    rest,
  };
}
