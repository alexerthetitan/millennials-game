// M-040 B4: a phone that cannot keep up gets a lighter picture, one step at a time and never back in the same round (no
// flicker between two looks): first the fine grain, then the shine on tiles and lacquer, then fewer pixels. The baked
// light always stays. Only numbers change, nothing compiles.
export const LIGHTER = {
  /** The middle frame time of the window, ms: a little over 33.3, a phone that saves power shows 30 pictures a second
   *  and drops one now and then. */
  slow: 34.5, windowMs: 3000,
  /** A longer gap is not a slow frame: the page was hidden, turned or paused. */
  gap: 400,
  /** Pixel ratios of the last steps, at most. */
  ratios: [1.2, 1],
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
