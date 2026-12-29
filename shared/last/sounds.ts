// M-197: what the finale sounds like before the fridge goes: only recordings the game has, all of them low. Ticks of the part it is heard in.
import { HZ } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { SoundName } from '../sound.ts';
import { TAKES } from './scene.ts';

/** [part, second of its clip, sound, volume]. */
const HEARD: readonly [string, number, SoundName, number][] = [
  ['run', .1, 'footstep', 1], ['run', .4, 'footstep', 1], ['run', .7, 'footstep', 1], ['run', 1, 'footstep', 1], ['run', .8, 'sebiGrowl', .6],
  ['duo', .1, 'footstep', 1], ['duo', .4, 'footstep', 1], ['duo', .7, 'footstep', 1], ['duo', 1, 'footstep', 1], ['duo', .8, 'sebiGrowl', .6],
  ['mid', .1, 'sebiGrowl', .5], ['end', .1, 'sebiGrowl', .5], ['pair', .1, 'sebiGrowl', .5], ['back', .95, 'clothesDrop', 1], ['back', 1.1, 'sebiGrowl', .8],
  ['slip', .2, 'footstep', 1], ['slip', .5, 'footstep', 1], ['slip', .8, 'footstep', 1], ['slip', 1.6, 'footstep', 1], ['slip', 1.9, 'footstep', 1],
  ['place', .1, 'footstep', .8], ['place', .35, 'footstep', .8], ['place', 1.5, 'clothesDrop', .5], ['bangs', 2.45, 'dropThud', .6], ['bangs', 2.8, 'doorShove', 1], ['bangs', 3.25, 'doorShove', 1], ['bangs', 3.7, 'doorShove', 1], ['bangs', 3.7, 'omenSlam', .5],
  ['backs', .4, 'doorShove', 1], ['what', 1.5, 'doorShove', 1], ['arm', .62, 'hammerSmash', .8], ['arm', .7, 'doorShove', 1], ['arm', 1.1, 'gasp', .8], ['arm', 3.1, 'gasp', .7],
  ['takes', .3, 'footstep', .8], ['takes', .6, 'footstep', .8], ['takes', 1.28, 'clothesDrop', .8], ['takes', 1.7, 'sebiGrowl', .4], ['takes', 2.25, 'footstep', .9], ['takes', 2.5, 'footstep', .9], ['takes', 2.75, 'footstep', .9],
  ['choked', .1, 'sebiGrowl', .8], ['bursts', .2, 'footstep', .8], ['bursts', .5, 'footstep', .8], ['bursts', .9, 'doorShove', 1], ['bursts', .95, 'omenSlam', .8], ['bursts', 1.6, 'footstep', .9], ['bursts', 2.2, 'footstep', .9], ['bursts', 2.5, 'footstep', .7], ['bursts', 2.75, 'footstep', .7], ['bursts', 3.15, 'clothesDrop', .5], ['bursts', 3.6, 'sebiGrowl', 1],
  ['dives', .1, 'omenSlam', .8], ['dives', .5, 'footstep', .9], ['dives', .9, 'footstep', .9], ['dives', 1.3, 'footstep', 1], ['found', .3, 'sebiGrowl', 1], ['found', .7, 'clothesDrop', 1], ['pull', .3, 'clothesDrop', .8], ['pull', 1.4, 'clothesDrop', .6], ['pull', 2.3, 'footstep', .7], ['pull', 2.6, 'footstep', .7], ['pull', 3.15, 'clothesDrop', .5], ['pull', 3.6, 'sebiGrowl', 1],
];
export function lastSounds(it: ChaseView, had: number, has: number): [SoundName, number][] {
  const like = it.part.replace(/^backe/, 'back').replace(/\d$/, ''), from = (TAKES[it.part]?.from ?? 0) * HZ, list = HEARD.filter(([part, sec]) => { const at = Math.round(sec * HZ - from); return part === like && had < at && has >= at; }).map(([, , name, volume]): [SoundName, number] => [name, volume]);
  // It is in their hands, or on the floor.
  const throws = ['left', 'right', 'across', 'last'].includes(like), mark = it.marks?.[0];
  if (throws && mark?.hit && had < mark.at - it.at && has >= mark.at - it.at) list.push(['clothesDrop', .5]);
  if (throws && mark?.hit === false && had < mark.at - it.at + 8 && has >= mark.at - it.at + 8) list.push(['dropThud', 1]);
  return list;
}
