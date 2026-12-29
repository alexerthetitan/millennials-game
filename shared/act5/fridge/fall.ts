// M-169: how the fridge goes over in chase 11, as numbers for everybody who draws it (and for the bake of the bodies, tools/moves/fridge):
// its door on the hinge, its tilt about its foot, by the seconds of the film. `saved`: over on him. `missed`: it rocks and stands again, their arms give, and he comes round the door.
export type End = 'saved' | 'missed';
/** The film's clock: he throws himself against the door; they have it; the two rings; and when nobody's hands are on it any more. */
export const FILM = { shove: 1.3, hold: 1.55, choice: 2.1, first: 3.6, second: 4.6, lets: { saved: 5.14, missed: 4.86 }, /** Missed: it stands again; he leaves the door; his hands are on their shirt; the picture is black. */ stands: 5.24, leaves: 5, grabs: 5.95, black: 7.45, end: { saved: 8, missed: 8.2 } } as const;
/** Its door's hinge, and the door's two faces from there (metres); the foot it goes over, to the table's side. */
export const HINGE = { x: 9.207, z: 5.524 } as const, LEAF = { inner: .028, outer: .02, long: .718, low: .64, high: 1.745 } as const, FOOT = 9.207;
/** Where the clips are laid from, and how long the run down the hall is. */
export const SPOT = { x: 9.2, z: 5.56 } as const, OUT = 1.5;
const RAD = Math.PI / 180, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** As far as its hinges go, and where he has pushed it to and they hold it. */
export const OPEN = 110 * RAD; const HELD = 103 * RAD, /** Pulled aside. */ ASIDE = 148 * RAD; /** Down, on his body. */ export const LAID = 79 * RAD;
/** It lies on the edge of the corner bench. Over its own balance it falls by itself: `PULL` is g over how its weight sits. */
export const LIES = 74 * RAD; const BALANCE = 22.4 * RAD, PULL = 7.7;
/** From `from` radians on with `speed`, falling: its tilt every hundredth of a second, with one small bounce. */
function falling(from: number, speed: number) { const list: number[] = []; let a = from, w = speed; for (let i = 0; i < 300; i++) { list.push(a); w += PULL * Math.sin(a - BALANCE) * .01; a += w * .01; if (a > LIES) { a = LIES; w = w > .5 ? -w * .13 : 0; } } return list; }
const FROM = 25 * RAD, FALLS = falling(FROM, 1.25);
/** The second it is over its balance and goes, and the one it is down (saved). */
export const GOES = FILM.second + .5, LANDS = GOES + FALLS.findIndex((a) => a >= LIES) / 100;
const later = (t: number) => { const i = clamp(t * 100, 0, FALLS.length - 1.001), k = Math.floor(i); return mix(FALLS[k], FALLS[k + 1], i - k); };
/** Its tilt to the table's side, radians. */
export function tiltAt(g: number, end: End) {
  const rock = (at: number, high: number, up: number, down: number, stays: number) => g < at - up ? 0 : g < at + .08 ? high * smooth((g - at + up) / (up + .08)) : mix(high, stays, smooth((g - at - .08) / down));
  if (end === 'saved') { if (g >= GOES) return later(g - GOES); const one = rock(FILM.first + .26, 9 * RAD, .26, .4, 3 * RAD); return g < FILM.second ? one : mix(one, FROM, ((g - FILM.second) / .5) ** 1.7); }
  // Up a little, up a little more, and back on its feet.
  return rock(FILM.first + .2, 3 * RAD, .2, .3, 0) + rock(FILM.stands - .36, 6.5 * RAD, .24, .28, 0) + (g > FILM.stands ? .9 * RAD * Math.abs(Math.sin((g - FILM.stands) * 14)) * Math.exp(-(g - FILM.stands) * 7) : 0);
}
/** How far its door is open, radians. */
export function leafAt(g: number, end: End) {
  const shoved = mix(OPEN, HELD, smooth((g - FILM.shove) / .22)), trembles = .35 * RAD * Math.sin(g * 23) * smooth((g - 1.6) / .3);
  if (end === 'saved') { const back = smooth((g - FILM.first + .5) / .35); return mix(mix(shoved + trembles, OPEN, back), LAID, smooth((g - FILM.lets.saved) / .4)); }
  // They get it back once; then their arms give, and he steps to its end and pulls it out of his way, to the table's side.
  const tries = smooth((g - FILM.first + .5) / .35) * (1 - smooth((g - FILM.lets.missed + .3) / .4)), past = smooth((g - FILM.leaves - .24) / .54);
  return mix(mix(shoved + trembles, OPEN, tries), ASIDE, past);
}
/** M-197: whoever pushes with them is so far behind them, and a little later; as it goes over they lurch back into them: there the friend keeps further off. */
export const beside = (g: number) => ({ x: mix(-.54, -.8, smooth((g - FILM.second - .1) / .4)), z: .2, late: .05 });
/** After its chase, until a new game: on its side, its door fallen shut behind him as he got out. */
export const DOWN = { tilt: LIES, leaf: 0 } as const;
/** A point of the fridge as it stood, to where it is at that tilt. */
export function toRoom({ x, y, z }: { x: number; y: number; z: number }, tilt: number) { const c = Math.cos(tilt), s = Math.sin(tilt), dx = x - FOOT; return { x: FOOT + c * dx + s * y, y: -s * dx + c * y, z }; }
