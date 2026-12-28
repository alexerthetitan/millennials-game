// M-145: what is heard in the bookcase's chase: the film's own mix, low and only with what is seen, nothing before it. [tick of the part, what, how loud, from where]
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import { behind } from '../slowmo.ts';
import { AJAR, LATE, SLAM, TEAR } from './chases.ts';
import type { SoundName } from '../sound.ts';
import type { Point } from '../level/apartment.ts';

const CASE: Point = { x: 3.6, z: 9.3 }, HALL: Point = { x: 6.2, z: 8.3 }, LEAF: Point = { x: 5.26, z: 9.7 }, FLOOR: Point = { x: 3.9, z: 10.3 }, BED: Point = { x: 2.9, z: 11 };
type Cue = readonly [at: number, name: SoundName, volume: number, from: Point];
const taken = (from: Point, late = 0): readonly Cue[] => ([[14, 'clothesDrop', .7, from], [16, 'dropThud', .35, from], [25, 'clothesDrop', .5, from], [51, 'dropThud', .35, from], [53, 'clothesDrop', .3, from], [66, 'dropThud', .35, from], [68, 'clothesDrop', .3, from]] as const).map(([at, ...rest]) => [at - late, ...rest] as const).filter(([at]) => at >= 0);
/** Ticks of the door's film that lie before `again`. */
const BACK = Math.round((AJAR - TEAR) * HZ);
const SOUNDS: Readonly<Record<string, readonly Cue[]>> = {
  dive: [[4, 'clothesDrop', .8, BED]],
  under: [[34, 'sebiGrowl', .8, BED], [54, 'clothesDrop', 1, BED]],
  falls: [[1, 'sebiAuHorror', 1, FLOOR], [6, 'dropThud', 1, FLOOR], [7, 'clothesDrop', 1, FLOOR], [11, 'omenSlam', 1, FLOOR], [11, 'dropThud', 1, CASE], [12, 'cupboardClose', 1, CASE], [16, 'drawerClose', .8, FLOOR], [20, 'dropThud', .4, FLOOR]],
  out: [[14, 'drawerOpen', .5, CASE]],
  door: [[1, 'dropThud', .4, FLOOR], [17, 'drawerOpen', .7, CASE]],
  slam: [[14, 'doorClose', 1, LEAF], [15, 'dropThud', .7, LEAF]],
  shut: [[22 - SLAM, 'doorShove', .6, LEAF], [29 - SLAM, 'doorShove', .9, LEAF], [30 - SLAM, 'drawerOpen', .8, LEAF], [46 - SLAM, 'doorShove', 1, LEAF], [47 - SLAM, 'drawerOpen', .8, LEAF]],
  // He has it open a little again; then as above.
  again: [[1, 'doorShove', 1, LEAF], [2, 'drawerOpen', .8, LEAF], [46 - BACK, 'doorShove', 1, LEAF], [47 - BACK, 'drawerOpen', .8, LEAF]],
  closed: [[0, 'dropThud', 1, LEAF]],
  // Cloth as he has them round the legs and as he comes up with them, then his steps under both.
  lifted: taken(CASE), burst: [[1, 'doorShove', 1, LEAF], [2, 'drawerOpen', .8, LEAF]], borne: taken(HALL, LATE),
};
const HEART = /^(where|under|door|gripped)$/;

/** Between two pictures; `prior`: the chase as it was in the one before. */
export function chaseSounds(it: ChaseView, tick: number, prior: ChaseView | undefined, was: number, add: (name: SoundName, volume: number, from: Point) => void) {
  const same = prior && prior.part === it.part && prior.at - prior.since === it.at - it.since, 
    // (He pulls at the door on the picture's time, which is slow until they hold.)
    into = (of: ChaseView, by: number) => by - of.at - (of.part === 'shut' || of.part === 'again' ? behind(of, by) : 0), had = same ? into(prior, was) : -1, has = into(it, tick);
  for (const [at, name, volume, from] of SOUNDS[it.part] ?? []) if (had < at && has >= at) add(name, volume, from);
  // How a press went, when it is seen: at the ring at the earliest; known only as the part ends, the next part says it.
  const told = (of: ChaseView, by: number, at: number) => of.marks?.find((m) => m.at === at && m.hit !== undefined && by >= at)?.hit;
  const press = (part: string, hit: boolean) => {
    if (!part.startsWith('pull')) add(hit ? 'clothesDrop' : 'dropThud', .9, FLOOR);
    else if (hit) { add('drawerOpen', 1, CASE); add('cupboardClose', .6, CASE); } else { add('cupboardClose', .8, CASE); add('clothesDrop', .8, CASE); }
  };
  // (By its place in the part: while the scene waits for a phone, all of its ticks move on.)
  for (const mark of it.marks ?? []) { const hit = told(it, tick, mark.at); if (hit !== undefined && !(same && told(prior, was, mark.at - it.at + prior.at) !== undefined)) press(it.part, hit); }
  if (prior && !same) prior.marks?.forEach((mark, i) => { if (told(prior, was, mark.at) !== undefined) return; const hit = it.before?.[i]?.hit ?? (prior.part.startsWith('pull') ? !(it.part.startsWith('slip') || it.end && !it.end.won) : undefined); if (hit !== undefined) press(prior.part, hit); });
  if (HEART.test(it.part) && Math.floor(has / HZ) !== Math.floor(had / HZ)) add('heartbeat', .8, CASE);
}
