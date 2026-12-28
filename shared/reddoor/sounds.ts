// M-160: what the red door's scene sounds like: recordings the game has, all of them low. Until the blow only what one hears of people who
// think it is over: their steps, the door, a breath. Then one blow, the wood, him.
import type { ChaseView } from '../chases.ts';
import type { SoundName } from '../sound.ts';
import { ticks, times } from './scene.ts';

/** [second of the scene, sound, volume, not before so many others are there]. */
const HEARD: readonly (readonly [number, SoundName, number, number?])[] = [
  [3.3, 'footstep', .5], [3.85, 'footstep', .5], [4.4, 'footstep', .45], [times.shut, 'doorClose', .8], [5.7, 'clothesDrop', .25],
  // The blow: heavy, and deep under it; the wood gives.
  [times.hit, 'omenSlam', 1], [times.hit, 'doorShove', 1], [times.hit, 'omenHit', .9], [times.hit + .1, 'omenCreak', .7],
  [times.split, 'hammerSmash', 1], [times.split, 'omenSlam', .8], [times.split + .12, 'dropThud', .8], [times.split + .34, 'dropThud', .5],
  [8.75, 'sebiGrowl', .8], [times.grab, 'clothesDrop', .9], [9.45, 'heartbeat', .8], [times.rip, 'thermostatRip', .9],
  [times.fall, 'sebiGrowl', .55], [10.1, 'footstep', .8], [10.36, 'footstep', .9], [10.56, 'bodyFall', .7], [10.56, 'clothesDrop', 1], [11.35, 'bodyFall', 1],
  [11.7, 'footstep', 1], [12.05, 'footstep', 1], [12.1, 'doorShove', .7], [12.4, 'footstep', .85], [12.75, 'footstep', .65], [13.1, 'footstep', .45], [13.45, 'footstep', .3],
  [9.65, 'bodyFall', .6, 1], [11.4, 'bodyFall', .55, 2], [12.95, 'bodyFall', .7, 3],
  [13.2, 'heartbeat', .8],
];
/** What is heard now, `had` and `has` ticks into it. */
export function burstSounds(it: ChaseView, had: number, has: number): [SoundName, number][] {
  const others = (it.cast?.length ?? 1) - 1;
  return HEARD.filter(([sec, , , there = 0]) => others >= there && had < ticks(sec) && has >= ticks(sec)).map(([, name, volume]) => [name, volume]);
}
