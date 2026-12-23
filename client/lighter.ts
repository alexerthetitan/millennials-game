// M-040 B4: a phone that cannot keep up gets a lighter picture, one step at a time and never back in the same round (no
// flicker between two looks): first the fine grain, then the shine on tiles and lacquer, then fewer pixels. The baked
// light always stays. Only numbers change, nothing compiles.
import { shouldStepDown, STEP_DOWN } from '../shared/quality.ts';

export const LIGHTER = {
  /** The middle frame time of the window, ms: a little over 33.3, a phone that saves power shows 30 pictures a second
   *  and drops one now and then. */
  slow: 34.5, windowMs: 3000,
  /** A longer gap is not a slow frame: the page was hidden, turned or paused. */
  gap: 400,
  /** M-062: a laptop's first seconds in the flat do not count, ms (Adiță and Bunica come in then too). */
  grace: 10000,
  /** Pixel ratios of the last steps, at most. */
  ratios: [1.2, 1],
  /** M-062: and of a laptop's: shares of its own full size (most have a ratio of 1). */
  laptop: [.8, .66, .55],
} as const;

/** `apply(step)`: 1 grain off, 2 shine off, 3 and 4 fewer pixels. frame(now) once a drawn frame; the step reached. */
export function createLighter(apply: (step: number) => void) {
  let last: number | undefined, sum = 0, times: number[] = [], step = 0;
  const steps = 2 + LIGHTER.ratios.length;
  return {
    get step() { return step; },
    frame(now: number) {
      const dt = last === undefined ? Infinity : now - last;
      last = now;
      if (dt > LIGHTER.gap) { sum = 0; times = []; return step; }
      sum += dt;
      times.push(dt);
      if (sum < LIGHTER.windowMs) return step;
      if (times.sort((a, b) => a - b)[times.length >> 1] > LIGHTER.slow && step < steps) apply(++step);
      sum = 0;
      times = [];
      return step;
    },
  };
}

/** M-062: a laptop with the detailed picture goes by the TV's rule (shared/quality.ts): two slow windows in a row, one step.
 *  `steps`: how many there are; `end`: the last one is not enough either (once);
 *  `steady`: it holds 30 pictures a second (a browser that saves the battery stops there). Never back up in the same round. */
export function createPace(steps: number, apply: (step: number) => void, end: (steady: boolean) => void) {
  let last: number | undefined, sum = 0, slow = 0, step = 0, over = false;
  const times: number[] = [];
  const clear = () => { sum = 0; times.length = 0; };
  return {
    get step() { return step; },
    frame(now: number) {
      const dt = last === undefined ? Infinity : now - last;
      last = now;
      if (over) return step;
      if (dt > LIGHTER.gap) { clear(); slow = 0; return step; }
      sum += dt;
      times.push(dt);
      if (sum < STEP_DOWN.windowMs) return step;
      slow = shouldStepDown(times) ? slow + 1 : 0;
      const steady = [...times].sort((a, b) => a - b)[times.length >> 1] < LIGHTER.slow;
      clear();
      if (slow < STEP_DOWN.windows) return step;
      slow = 0;
      if (step < steps) apply(++step);
      else { over = true; end(steady); }
      return step;
    },
  };
}
