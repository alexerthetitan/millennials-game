import { HZ } from '../constants.ts';

// Metres above the enamel. Advance on the round clock even when no camera sees the bath.
// The snapshot carries tap IDs only. A new page starts from its first observation.
export function fillLevel() {
  let last: number | undefined, depth = 0, running = false;
  return (tick: number, on: boolean, reset = false) => {
    if (reset || last === undefined || tick < last) depth = 0;
    else depth = Math.max(0, Math.min(.25, depth + (tick - last) / HZ * (running ? .025 : -.016)));
    running = on && !reset;
    last = tick;
    return depth;
  };
}
