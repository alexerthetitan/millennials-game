// M-201: `clip`: the part of the arm pull (seconds, from his hand on the arm on) and how much quicker than it was filmed. Ticks: `after`: he looks at them through the crack (client/omens.ts HIT.eye, HIT.face, as in the trial Xer approved), then his hand is on them; `out`: the pull; `film`: how long the TV shows it on its whole
// page; `stands`: then he stands there: their start.
import { HZ } from '../constants.ts';
const CLIP = { from: .95, to: 2.5, rate: 1.35 } as const, OUT = Math.round((CLIP.to - CLIP.from) / CLIP.rate * HZ);
export const FLING = { clip: CLIP, after: .75 * HZ, out: OUT, film: OUT + HZ * .8, stands: 6 * HZ, looks: 14 * HZ } as const;
