// M-145: where the two are in every part of the bookcase's chase, and its cameras: those of the clip that passed the animation check
// (docs/cards/M-128-biblioteca-clip.ts.txt). What is drawn is baked (bookcase.ts) and stands on these places. Played by act2/stage.ts.
import type { Character } from '../constants.ts';
import type { Eye, Scene } from '../act2/stage.ts';
import type { Stand } from '../chases.ts';
import { struggleEye, struggling } from '../level/struggle.ts';

/** In front of the gaming room's bed, and where he stands to bend down to it; where the camera under it is. */
export const BED = { front: { x: 2.917, z: 11.197 }, dive: { x: 2.91, z: 9.63, yaw: Math.PI }, stand: { x: 2.91, z: 9.93 }, eye: [2.917, .13, 11.117] as const };
/** Where he has them by the arm once they are out from under it: the shot of the short struggle (players/struggling.ts). */
export const GRIP: Stand = { x: 3.5, z: 10.35, yaw: -Math.PI / 2, room: 'gaming', side: 1, far: 1.5 };
/** And where he drags them off by the arm, the same piece of film, once he has them: at the case, in the hall behind them, through the
 *  door. All of both has room there, and the camera sees both faces (tests/m145-bookcase.test.ts); found with M-128's own rules. */
export const HAULED: Record<'hauls' | 'grabbed' | 'torn', Stand> = {
  hauls: { x: 3.45, z: 10.05, yaw: -Math.PI / 2, room: 'gaming', side: 1, far: 1.6, short: true },
  // The one place of the hall with room for every limb of all of them, and for the camera: up the hall, the way he wants them.
  grabbed: { x: 5.95, z: 5.85, yaw: 15 * Math.PI / 180, room: 'hall', side: 1, far: 1.4, short: true },
  torn: { x: 5.95, z: 5.85, yaw: 15 * Math.PI / 180, room: 'hall', side: 1, far: 1.4, short: true },
};
/** Metres the film takes them his way: from here to there, in so many seconds. */
const HAUL = { from: -.12, to: .8, over: 1.55 } as const;
/** Seconds of that piece that are left out: they pull already in its first picture. */
export const UNDERWAY = .4;
const hauledOff = (on: Stand) => {
  const { sebi, victim } = struggling(on), go = (p: { x: number; z: number }) => ({ legs: [[0, ...by(p, HAUL.from)], [HAUL.over, ...by(p, HAUL.to)]] as const });
  function by(p: { x: number; z: number }, d: number) { return [p.x - Math.sin(on.yaw) * d, p.z - Math.cos(on.yaw) * d] as const; }
  return { you: go(victim), him: go(sebi) };
};
/** Beside them, on the side of the arm he has, at its height; it goes with them. It begins close on the hold and opens out: what comes before
 *  it has them elsewhere and otherwise. `after`: seconds of the part that are gone when it begins. */
const OPENS = { over: .5, fov: 14, y: 1.03 } as const;
const hauledEye = (on: Stand, after = 0): Eye => {
  const goes = (t: number) => struggleEye(on, HAUL.from + (HAUL.to - HAUL.from) * Math.min(1, t / HAUL.over)), a = goes(after), m = goes(after + OPENS.over), b = goes(HAUL.over), key = `hauls ${on.x} ${on.z}`;
  const wide = { at: [m.x, 1.42, m.z] as const, to: [m.tx, 1.25, m.tz] as const, fov: 57 };
  return { feed: on.room, key, at: [a.x, 1.42, a.z], to: [a.tx, OPENS.y, a.tz], fov: OPENS.fov, end: { over: OPENS.over, ...wide },
    then: { after: OPENS.over, eye: { feed: on.room, key, ...wide, end: { over: HAUL.over - OPENS.over - after, at: [b.x, 1.42, b.z], to: [b.tx, 1.25, b.tz], fov: 62 } } } };
};
/** First the face of whom he has, as the jerk goes through them: in the shot before they hang on to the case with their back to us and the arm
 *  up, in the one after they are round and the arm is down. Metres ahead of their feet and to their left, and how high by who it is. */
const FACE = { for: .35, ahead: .2, left: -.38, y: { klax: 1.46, alex: 1.51, rada: 1.6, marica: 1.6 }, sinks: .05, fov: 24 } as const;
const yanked = (on: Stand, who: Character): Eye => {
  const { victim } = struggling(on), sin = Math.sin(on.yaw), cos = Math.cos(on.yaw), e = struggleEye(on, HAUL.from);
  const face = (d: number, down = 0) => [victim.x - sin * (d + FACE.ahead) - cos * FACE.left, FACE.y[who] - down, victim.z - cos * (d + FACE.ahead) + sin * FACE.left] as const, goes = (HAUL.to - HAUL.from) / HAUL.over * FACE.for;
  return { feed: on.room, at: [e.x, 1.5, e.z], to: face(HAUL.from), fov: FACE.fov, end: { over: FACE.for, to: face(HAUL.from + goes, FACE.sinks) }, then: { after: FACE.for, eye: hauledEye(on, FACE.for) } };
};
const IN = { x: 5.92, z: 9.3 }, CASE = { x: 3.6, z: 9.1 }, DOOR = { x: 5.25, z: 9.7 };

export const BOOKCASE: Scene = { room: 'gaming', you: { x: 5.86, z: 6.1, yaw: Math.PI }, him: { x: 5.74, z: 3.95, yaw: Math.PI }, parts: {
  hall: { you: { legs: [[1.35, 5.86, 7.92], [1.85, 5.87, 9.07], [2.2, 5.92, 10.1]] }, him: { legs: [[1.3, 5.74, 3.97], [2, 5.76, 5.3], [3.1, 5.84, 8.6]] } },
  in: { you: { legs: [[0, 5, 9.75], [.75, 2.95, 10.2], [1.15, 2.7, 10.2]], look: IN }, him: { legs: [[0, 5.95, 7], [1.15, 5.93, 8.2]] } },
  where: { you: { look: IN }, him: { legs: [[2.85, 5.92, 9.3]] } },
  pull1: { you: { legs: [[.1, 2.72, 9.72]], look: CASE }, him: { legs: [[1.1, 5.2, 9.82]] } },
  slip1: { you: { look: CASE }, him: { legs: [[.8, 4.95, 9.92]] } },
  pull2: { you: { look: CASE }, him: { legs: [[1.1, 4.55, 10]] } },
  slip2: { you: { look: CASE }, him: { legs: [[.8, 4.4, 10.03]] } },
  pull3: { you: { look: CASE }, him: { legs: [[1.6, 4, 10.2]] } },
  slip3: { you: { look: CASE }, him: { legs: [[.8, 4.15, 10.05]] } },
  falls: { you: { legs: [[.1, 2.3, 9.72]], look: { x: 3.9, z: 10.5 } }, him: { legs: [[.3, 3.9, 10.45]] } },
  out: { you: { legs: [[0, 4.55, 10.05], [.8, 5.74, 9.72], [.85, 5.84, 9.7]] }, him: {} },
  door: { you: { legs: [[.15, 5.84, 9.7]], look: DOOR }, him: {} },
  shut: { you: { legs: [[0, 5.84, 9.7]], look: DOOR }, him: { legs: [[1.1, 4.55, 9.95]], look: DOOR } },
  closed: { you: { look: DOOR }, him: { look: DOOR } },
  dive: { you: { legs: [[0, BED.dive.x, BED.dive.z], [.7, BED.dive.x, 10.55]] }, him: { legs: [[.7, 5.05, 9.7]] } },
  under: { hides: { spot: 'gamingBed', at: .05 }, him: { legs: [[1.4, BED.stand.x, BED.stand.z]], look: BED.front } },
  gripped: {}, loose: {}, hauled: {},
  flee: { you: { legs: [[0, 5.85, 9], [1.55, 5.95, 6.2], [1.85, 6.4, 5.6], [2.3, 7.35, 5.42]], going: true }, him: { legs: [[0, 5.3, 9.7], [.45, 5.85, 9.15], [2.3, 5.95, 6.7]], nearer: true, going: true } },
  gone: { you: { legs: [[.5, 8.05, 5.4], [.9, 8.2, 6.1]] }, him: { legs: [[1, 6.05, 6]], look: { x: 7.6, z: 5.4 } } },
  dragged: { you: { legs: [[0, 2.72, 9.72]] }, him: { legs: [[.5, 3.6, 10]] } },
  hauls: hauledOff(HAULED.hauls), grabbed: hauledOff(HAULED.grabbed), torn: hauledOff(HAULED.torn),
} };

/** The camera at the case creeps in heave by heave (`k`, 0 to 1), one shot for all of them. */
const heaves = (k: number, to = k): Eye => {
  const at = (u: number): [number, number, number] => [2.35 + .05 * u, 1.38 - .08 * u, 11.75 - .15 * u], look = (u: number): [number, number, number] => [3.45 - .15 * u, 1.02 - .02 * u, 9.5 + .05 * u];
  return { feed: 'gaming', key: 'heaves', at: at(k), to: look(k), fov: 60 - 5 * k, end: { over: 1.1, at: at(to), to: look(to), fov: 60 - 5 * to } };
};
const where = (gone: number): Eye => ({ feed: 'gaming', at: [2.05, 1.52, 11.35], to: [4.42, .84, 10.22], fov: 73, gone, end: { after: .6, over: 3.4, at: [2.05, 1.5, 11.12], to: [4.45, .86, 10.26], fov: 68 } });
const out = (gone: number): Eye => ({ feed: 'hall', at: [5.96, 1.5, 8.35], to: [5.46, 1.15, 9.9], fov: 66, gone, end: { after: .4, over: 2.9, at: [5.96, 1.48, 8.5], to: [5.5, 1.22, 9.9], fov: 58 } });
const door = (gone = 0): Eye => ({ feed: 'hall', at: [6.15, 1.2, 8.88], to: [5.7, 1.12, 9.9], fov: 60, gone, end: { after: .4, over: 2.6, at: [6.13, 1.34, 9], to: [5.62, 1.24, 9.95], fov: 56 } });
/** Through the gap, over their shoulder: his face, and his fingers round the leaf. */
const GAP: Eye = { feed: 'hall', at: [5.86, 1.68, 9.58], to: [5.2, 1.3, 10.1], fov: 46, end: { over: 1.3, at: [5.84, 1.68, 9.62], fov: 43 } };
const LOW: Eye = { feed: 'gaming', at: [...BED.eye], to: [2.917, .16, 9.62], fov: 62 };
const grip: Eye = { feed: 'gaming', at: [3.3, 1.42, 11.85], to: [3.3, 1.18, 10.35], fov: 66, end: { over: 4, at: [3.3, 1.4, 11.7], fov: 62 } };
const CORRIDOR: Eye = { feed: 'hall', at: [5.45, 1.5, 4.95], to: [5.95, 1.1, 8.5], fov: 50 };

export const BOOKCASE_EYES: Record<string, (who: Character) => Eye> = {
  hall: () => ({ feed: 'hall', at: [5.62, 1.12, 10.05], to: [5.95, 1.2, 6], fov: 58, end: { over: 2.6, to: [5.9, 1.25, 6], fov: 50 } }),
  in: () => where(0), where: () => where(1.15),
  pull1: () => heaves(0, .3), slip1: () => heaves(.3), pull2: () => heaves(.3, .6), slip2: () => heaves(.6), pull3: () => heaves(.6, 1), slip3: () => heaves(1),
  // It lands: the floor shakes.
  falls: () => ({ feed: 'gaming', at: [1.95, .5, 11.1], to: [3.5, .62, 9.95], fov: 64, end: { over: 2, at: [1.95, .4, 11.05], to: [3.4, .42, 10.1], fov: 54 }, jolt: { at: .24, by: .06 } }),
  out: () => out(0), door: () => out(.85),
  shut: () => ({ ...door(), then: { after: 1.5, eye: GAP } }), closed: () => door(2.85),
  dive: () => ({ feed: 'gaming', at: [4.55, 1.05, 10.45], to: [2.9, .6, 10.6], fov: 60 }),
  // It is pulled along as his hand shuts.
  under: () => ({ ...LOW, end: { after: 1.5, over: .6, to: [2.917, .4, 10.22], fov: 68 }, pulled: { after: 3, over: .4, by: [-.03, .06, -.2] } }),
  gripped: () => grip, loose: () => grip, hauled: () => grip,
  flee: () => ({ ...CORRIDOR, end: { after: 1.45, over: .8, to: [7.4, 1.15, 5.9], fov: 58 } }),
  gone: () => ({ ...CORRIDOR, to: [7.4, 1.15, 5.9], fov: 58, end: { after: .2, over: .8, to: [6.1, 1.35, 7], fov: 50 } }),
  // Over their shoulder, on the arm that hangs on to the case, from the side his fingers close on.
  dragged: () => ({ feed: 'gaming', at: [2.3, 1.92, 10.3], to: [3.1, 1.27, 9.38], fov: 34 }),
  hauls: (who) => yanked(HAULED.hauls, who), grabbed: () => hauledEye(HAULED.grabbed), torn: () => hauledEye(HAULED.torn),
};
