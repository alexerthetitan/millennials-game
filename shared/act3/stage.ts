// M-145: where the two are in every part of the bookcase's chase, and its cameras: those of the clip that passed the animation check
// (docs/cards/M-128-biblioteca-clip.ts.txt). What is drawn is baked (bookcase.ts) and stands on these places. Played by act2/stage.ts.
import { HZ, type Character } from '../constants.ts';
import { LATE, SLAM } from './chases.ts';
import type { Eye, Scene } from '../act2/stage.ts';
import type { ChaseView, Stand } from '../chases.ts';
import { shouldering } from '../level/shoulder.ts';
import { carriedOn, LIFTED, type CarryStand } from '../players/carrying.ts';

/** In front of the gaming room's bed, and where he stands to bend down to it; where the camera under it is. */
export const BED = { front: { x: 2.917, z: 11.197 }, dive: { x: 2.91, z: 9.63, yaw: Math.PI }, stand: { x: 2.91, z: 9.93 }, eye: [2.917, .13, 11.117] as const };
/** Where he takes them onto his shoulder once they are out from under it (M-128's struggle, players/shouldered.ts): the one place in the
 *  room where nobody comes near a wall or a cupboard, whichever way it goes, and the camera has room before them. */
export const HELD_AT: Stand = { x: 2.65, z: 10.45, yaw: -Math.PI / 2, room: 'gaming', side: 1, far: 1.7, still: true };
const HANGS: Record<string, string> = { held: 'held', loose: 'loose', carried: 'taken' };
/** Those parts as M-128's struggle: the same bodies and the same camera, from when it began here. */
export const asStruggle = (it: ChaseView): ChaseView | undefined => it.id === 'bookcase' && HANGS[it.part] ? { ...it, id: 'struggle', part: HANGS[it.part], since: it.part === 'held' ? it.at : it.began ?? it.at, stand: HELD_AT } : undefined;
/** Seconds into the catch in the room until it is seen from in front: whole ticks. */
export const FRONT = .3;
/** And where he takes them onto his shoulder (players/carrying.ts), once he has them: across the room toward its door, and down the middle of
 *  the hall, where nobody comes near a wall. */
export const TAKEN: Record<'lifted' | 'borne', CarryStand> = { lifted: { x: 2.95, z: 10.15, yaw: -Math.PI / 2 }, borne: { x: 6.2, z: 8.6, yaw: 0 } };
/** Metres: they stand so far before his place. */
const STANDS = .62;
const takenOff = (on: CarryStand) => {
  const late = LATE / HZ;
  const by = (d: number) => [on.x - Math.sin(on.yaw) * d, on.z - Math.cos(on.yaw) * d] as const, goes = (d: number) => { const p = carriedOn(on, LIFTED + 1.2); return [p.x - Math.sin(on.yaw) * d, p.z - Math.cos(on.yaw) * d] as const; };
  return { you: { legs: [[0, ...by(STANDS)], [LIFTED - .6 - late, ...by(.1)], [LIFTED - late, ...by(.1)], [LIFTED + 1.2 - late, ...goes(.1)]] as const }, him: { legs: [[0, ...by(0)], [.6, ...by(0)], [LIFTED - late, ...by(0)], [LIFTED + 1.2 - late, ...goes(0)]] as const, look: { x: on.x - Math.sin(on.yaw) * 9, z: on.z - Math.cos(on.yaw) * 9 } } };
};
const IN = { x: 5.92, z: 9.3 }, CASE = { x: 3.6, z: 9.1 }, DOOR = { x: 5.25, z: 9.7 };

const ON = shouldering(HELD_AT);
export const BOOKCASE: Scene = { room: 'gaming', you: { x: 5.86, z: 4.35, yaw: 0 }, him: { x: 5.86, z: 2.8, yaw: Math.PI }, parts: {
  opens: { you: { legs: [[.5, 5.86, 4.5], [1.4, 5.86, 7.05]] }, him: { legs: [[.65, 5.86, 2.8], [1.4, 5.74, 3.97]], look: { x: 5.86, z: 7 } } },
  hall: { you: { legs: [[0, 5.86, 7.05], [.6, 5.86, 7.86], [1, 5.87, 9.45], [1.3, 5.92, 10.1]] }, him: { legs: [[.6, 5.74, 3.97], [1.3, 5.76, 5.3], [2.4, 5.84, 8.6]] } },
  in: { you: { legs: [[0, 5.6, 9.68], [.35, 4.55, 9.86], [.7, 3.57, 10.04], [1.15, 2.8, 10.18]], look: IN }, him: { legs: [[0, 5.95, 7], [1.15, 5.93, 8.2]] } },
  where: { you: { look: IN }, him: { legs: [[2.85, 5.92, 9.3]] } },
  pull1: { you: { legs: [[.1, 2.89, 9.75]], look: CASE }, him: { legs: [[1.1, 5.2, 9.82]] } },
  slip1: { you: { look: CASE }, him: { legs: [[.8, 4.95, 9.92]] } },
  pull2: { you: { look: CASE }, him: { legs: [[1.1, 4.55, 10]] } },
  slip2: { you: { look: CASE }, him: { legs: [[.8, 4.4, 10.03]] } },
  pull3: { you: { look: CASE }, him: { legs: [[1.6, 4, 10.2]] } },
  slip3: { you: { look: CASE }, him: { legs: [[.8, 4.15, 10.05]] } },
  falls: { you: { legs: [[.1, 2.3, 9.72]], look: { x: 3.9, z: 10.5 } }, him: { legs: [[.3, 3.9, 10.45]] } },
  out: { you: { legs: [[0, 4.64, 10], [.3, 5.24, 9.85], [.6, 5.61, 9.76], [.85, 5.8, 9.71]] }, him: {} },
  door: { you: { legs: [[.15, 5.84, 9.7]], look: DOOR }, him: {} },
  free: { you: { legs: [[0, 4.64, 10], [.3, 5.24, 9.85], [.6, 5.61, 9.76], [.85, 5.8, 9.71]] }, him: { legs: [[0, 3.1, 10.25]], look: DOOR } },
  stands: { you: { legs: [[.15, 5.84, 9.7]], look: DOOR }, him: { legs: [[1, 3.1, 10.25], [2.6, 4.4, 10.1]], look: DOOR } },
  slam: { you: { legs: [[0, 5.84, 9.7]], look: DOOR }, him: { legs: [[1.1, 4.55, 9.95]], look: DOOR } },
  shut: { you: { look: DOOR }, him: { legs: [[.3, 4.55, 9.95]], look: DOOR } },
  again: { you: { look: DOOR }, him: { look: DOOR } },
  closed: { you: { look: DOOR }, him: { look: DOOR } }, burst: { you: { look: DOOR }, him: { look: DOOR } },
  dive: { you: { legs: [[0, BED.dive.x, BED.dive.z], [.7, BED.dive.x, 10.55]] }, him: { legs: [[.7, 5.05, 9.7]] } },
  under: { hides: { spot: 'gamingBed', at: .05 }, him: { legs: [[1.4, BED.stand.x, BED.stand.z]], look: BED.front } },
  held: { you: { legs: [[0, ON.victim.x, ON.victim.z]], look: ON.sebi }, him: { legs: [[0, ON.sebi.x, ON.sebi.z]], look: ON.victim } }, loose: {}, carried: {},
  // (Seconds of the film, which is slow while a ring closes: 1.4 of the 2.4. A missed ring takes more: then they are not so far when it ends.)
  flee: { you: { legs: [[0, 5.85, 9], [.75, 5.95, 6.2], [.95, 6.4, 5.6], [1.22, 7.35, 5.42]], going: true }, him: { legs: [[0, 5.3, 9.7], [.25, 5.8, 9.15], [1.25, 5.68, 6.7]], nearer: true, going: true } },
  gone: { you: { legs: [[.2, 8.05, 5.4], [.4, 8.2, 6.1]], pace: 3.6 }, him: { legs: [[1, 6.05, 6]], look: { x: 7.6, z: 5.4 } } },
  lifted: takenOff(TAKEN.lifted), borne: takenOff(TAKEN.borne),
} };

/** The camera at the case, beside them: their hands and arms on it. Heave by heave (`k`, 0 to 1) it goes round behind them, one shot for all of
 *  them: where it began he would stand before the case by the third. */
const heaves = (k: number, to = k): Eye => {
  const at = (u: number): [number, number, number] => [4.4 - .8 * u, 1.5 - .05 * u, 11.5 + .25 * u], look = (u: number): [number, number, number] => [3.4 - .05 * u, 1 + .05 * u, 9.6];
  return { feed: 'gaming', key: 'heaves', at: at(k), to: look(k), fov: 62 - 2 * k, end: { over: 1.1, at: at(to), to: look(to), fov: 62 - 2 * to } };
};
const where = (gone: number): Eye => ({ feed: 'gaming', at: [2.05, 1.52, 11.35], to: [4.42, .84, 10.22], fov: 73, gone, end: { after: .6, over: 3.4, at: [2.05, 1.5, 11.12], to: [4.45, .86, 10.26], fov: 68 } });
const out = (gone: number): Eye => ({ feed: 'hall', at: [5.96, 1.5, 8.35], to: [5.46, 1.15, 9.9], fov: 66, gone, end: { after: .4, over: 2.9, at: [5.96, 1.48, 8.5], to: [5.5, 1.22, 9.9], fov: 58 } });
const door = (gone = 0): Eye => ({ feed: 'hall', at: [6.15, 1.2, 8.88], to: [5.7, 1.12, 9.9], fov: 60, gone, end: { after: .4, over: 2.6, at: [6.13, 1.34, 9], to: [5.62, 1.24, 9.95], fov: 56 } });
/** Through the gap, over their shoulder: his face, and his fingers round the leaf. It stands still: a hold can be lost at any moment, and
 *  the next part goes on in this shot. */
// (Over Rada's hat, and over whoever is tall.)
const gap = (who: Character): Eye => { const up = { alex: 0, klax: 0, rada: .26, marica: .1 }[who]; return { feed: 'hall', at: [5.85, 1.68 + up, 9.6], to: [5.2, 1.3, 10.1], fov: 44.5 }; };
const LOW: Eye = { feed: 'gaming', at: [...BED.eye], to: [2.917, .16, 9.62], fov: 62 };
const CORRIDOR: Eye = { feed: 'hall', at: [5.45, 1.5, 4.95], to: [5.95, 1.1, 8.5], fov: 50 };

export const BOOKCASE_EYES: Record<string, (who: Character) => Eye> = {
  // They run past it, out of the picture: he is in the doorway.
  opens: () => ({ feed: 'hall', at: [6.7, 1.5, 6.1], to: [5.84, 1.2, 3.9], fov: 58, end: { after: .5, over: .9, at: [6.66, 1.5, 5.95], to: [5.84, 1.3, 3.7], fov: 48 } }),
  hall: () => ({ feed: 'hall', at: [5.62, 1.12, 10.05], to: [5.95, 1.2, 6], fov: 58, gone: .7, end: { over: 2.6, to: [5.9, 1.25, 6], fov: 50 } }),
  in: () => where(0), where: () => where(1.15),
  pull1: () => heaves(0, .3), slip1: () => heaves(.3), pull2: () => heaves(.3, .6), slip2: () => heaves(.6), pull3: () => heaves(.6, 1), slip3: () => heaves(1),
  // It lands: the floor shakes.
  falls: () => ({ feed: 'gaming', at: [1.95, .5, 11.1], to: [3.5, .62, 9.95], fov: 64, end: { over: 2, at: [1.95, .4, 11.05], to: [3.4, .42, 10.1], fov: 54 }, jolt: { at: .24, by: .06 } }),
  out: () => out(0), door: () => out(.85), free: () => out(0), stands: () => out(.85),
  slam: () => door(), shut: (who) => ({ ...door(SLAM / HZ), then: { after: 1.5 - SLAM / HZ, eye: gap(who) } }), again: gap, closed: () => door(2.85), burst: () => door(2.85),
  dive: () => ({ feed: 'gaming', at: [4.55, 1.05, 10.45], to: [2.9, .6, 10.6], fov: 60 }),
  // It is pulled along as his hand shuts.
  under: () => ({ ...LOW, end: { after: 1.5, over: .6, to: [2.917, .4, 10.22], fov: 68 }, pulled: { after: 3, over: .4, by: [-.03, .06, -.2] } }),
  flee: () => ({ ...CORRIDOR, end: { after: .75, over: .5, to: [7.4, 1.15, 5.9], fov: 58 } }),
  gone: () => ({ ...CORRIDOR, to: [7.4, 1.15, 5.9], fov: 58, end: { after: .2, over: .8, to: [6.1, 1.35, 7], fov: 50 } }),
  // From the side of the shoulder they come to lie on; it goes with him as he walks off.
  // Then from in front, as he comes up: his face, and his hand on their legs (from the side it lay hidden behind them).
  // Marica's jacket is all but black outside and light inside, and the lining comes through its back in stripes: it is drawn dark there.
  lifted: (who) => ({ feed: 'gaming', at: [3.3, 1.3, 11.92], to: [3.2, 1.05, 10.1], fov: 62, then: { after: FRONT, eye: { feed: 'gaming', at: [4.7, 1.35, 9.5], to: [3.3, 1.15, 10.15], fov: 66, ...(who === 'marica' ? { lining: .12 } : {}), end: { after: .45, over: 1.8, at: [5.15, 1.5, 9.6], to: [3.95, 1.35, 10.05] } } } }),
  // Behind him: their face before he bends down, and again as they hang there.
  borne: () => ({ feed: 'hall', at: [5.55, 1.4, 10.12], to: [6.1, 1.1, 8.2], fov: 62, end: { after: 1.3, over: 2.3, to: [6.05, 1.1, 7.6], fov: 50 } }),
};
