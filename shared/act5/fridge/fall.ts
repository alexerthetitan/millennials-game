// M-169: how the fridge goes over in chase 11, as numbers for everybody who draws it (and for the bake of the bodies, tools/moves/fridge):
// its door on the hinge, its tilt about its foot, by the seconds of the film. `saved`: over on him. `missed`: he lets go, and it takes them along.
export type End = 'saved' | 'missed';
/** The film's clock: he throws himself against the door; they have it; the two rings; and when nobody's hands are on it any more. */
export const FILM = { shove: 1.3, hold: 1.55, choice: 2.1, first: 3.6, second: 4.6, lets: { saved: 5.14, missed: 4.86 }, /** Missed: until there they go along with it. */ falls: 5.14, end: { saved: 8, missed: 8.6 } } as const;
/** Its door's hinge, and the door's two faces from there (metres); the foot it goes over, to the table's side. */
export const HINGE = { x: 9.207, z: 5.524 } as const, LEAF = { inner: .028, outer: .02, long: .718, low: .64, high: 1.745 } as const, FOOT = 9.207;
/** Where the clips are laid from, and how long the run down the hall is. */
export const SPOT = { x: 9.2, z: 5.56 } as const, OUT = 1.5;
const RAD = Math.PI / 180, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** As far as its hinges go, and where he has pushed it to and they hold it. */
export const OPEN = 110 * RAD; const HELD = 103 * RAD, /** Down: on his body, or with a corner on the floor. */ LAID = { saved: 79 * RAD, missed: 103 * RAD } as const;
/** It lies on the edge of the corner bench. Over its own balance it falls by itself: `PULL` is g over how its weight sits. */
export const LIES = 74 * RAD; const BALANCE = 22.4 * RAD, PULL = 7.7;
/** From `from` radians on with `speed`, falling: its tilt every hundredth of a second, with one small bounce. */
function falling(from: number, speed: number) { const list: number[] = []; let a = from, w = speed; for (let i = 0; i < 300; i++) { list.push(a); w += PULL * Math.sin(a - BALANCE) * .01; a += w * .01; if (a > LIES) { a = LIES; w = w > .5 ? -w * .13 : 0; } } return list; }
const FROM = { saved: 25 * RAD, missed: 23.5 * RAD } as const, FALLS = { saved: falling(FROM.saved, 1.25), missed: falling(FROM.missed, .95) } as const;
/** The second it is over its balance and goes. */
export const GOES = { saved: FILM.second + .5, missed: FILM.lets.missed + .36 } as const;
export const LANDS = { saved: GOES.saved + FALLS.saved.findIndex((a) => a >= LIES) / 100, missed: GOES.missed + FALLS.missed.findIndex((a) => a >= LIES) / 100 } as const;
const later = (end: End, t: number) => { const list = FALLS[end], i = clamp(t * 100, 0, list.length - 1.001), k = Math.floor(i); return mix(list[k], list[k + 1], i - k); };
/** Its tilt to the table's side, radians. */
export function tiltAt(g: number, end: End) {
  if (g >= GOES[end]) return later(end, g - GOES[end]);
  const rock = (at: number, high: number, up: number, down: number, stays: number) => g < at - up ? 0 : g < at + .08 ? high * smooth((g - at + up) / (up + .08)) : mix(high, stays, smooth((g - at - .08) / down));
  if (end === 'saved') { const one = rock(FILM.first + .26, 9 * RAD, .26, .4, 3 * RAD); return g < FILM.second ? one : mix(one, FROM.saved, ((g - FILM.second) / .5) ** 1.7); }
  const one = rock(FILM.first + .2, 2.5 * RAD, .2, .3, 0); return g < FILM.lets.missed + .1 ? one : mix(one, FROM.missed, ((g - FILM.lets.missed - .1) / .26) ** 1.6);
}
/** How far its door is open, radians. */
export function leafAt(g: number, end: End) {
  const shoved = mix(OPEN, HELD, smooth((g - FILM.shove) / .22)), trembles = .35 * RAD * Math.sin(g * 23) * smooth((g - 1.6) / .3);
  if (end === 'saved') { const back = smooth((g - FILM.first + .5) / .35); return mix(mix(shoved + trembles, OPEN, back), LAID.saved, smooth((g - FILM.lets.saved) / .4)); }
  // He is the stronger one until he lets go.
  const tries = smooth((g - FILM.first + .5) / .35) * (1 - smooth((g - FILM.first - .16) / .4)), loses = 3 * RAD * smooth((g - FILM.first - .2) / .6), free = smooth((g - FILM.lets.missed) / .16);
  return mix(mix(shoved + trembles, OPEN, tries) - loses, mix(OPEN, LAID.missed, smooth((g - LANDS.missed + .2) / .2)), free);
}
/** A point of the fridge as it stood, to where it is at that tilt. */
export function toRoom({ x, y, z }: { x: number; y: number; z: number }, tilt: number) { const c = Math.cos(tilt), s = Math.sin(tilt), dx = x - FOOT; return { x: FOOT + c * dx + s * y, y: -s * dx + c * y, z }; }
