// M-169: what chase 11 sounds like: only recordings the game has, all of them low. Seconds of the film (fall.ts) as ticks of a part.
import { HZ } from '../../constants.ts';
import type { ChaseView } from '../../chases.ts';
import type { SoundName } from '../../sound.ts';
import { FILM, GOES, LANDS } from './fall.ts';
import { FALLS_LONGER } from './stage.ts';
import { lastSounds } from '../../last/sounds.ts';

const ticks = (sec: number) => Math.round(sec * HZ);
/** [part, ticks into it, sound, volume]. Nothing before he is at the door: it is quiet until then. */
const HEARD: [string, number, SoundName, number][] = [
  ['push', 1, 'doorShove', 1], ['push', 1, 'omenSlam', .6], ['push', 6, 'sebiGrowl', .6],
  ['over', ticks(GOES - FILM.second), 'omenCreak', .9], ['over', ticks(LANDS + FALLS_LONGER - FILM.second) - 5, 'bodyFall', .7], ['over', ticks(LANDS + FALLS_LONGER - FILM.second), 'hammerSmash', 1], ['over', ticks(LANDS + FALLS_LONGER - FILM.second), 'omenHit', .6],
  // It stands again; the door pulled aside; his fists in their shirt.
  ['under', 2, 'omenCreak', .9], ['under', ticks(FILM.stands - FILM.second), 'dropThud', 1], ['under', ticks(FILM.leaves - FILM.second) + 5, 'doorShove', .7], ['under', ticks(FILM.grabs - FILM.second), 'clothesDrop', 1], ['under', ticks(FILM.grabs - FILM.second) + 2, 'gasp', .8], ['under', ticks(FILM.grabs - FILM.second) + 9, 'sebiGrowl', .8],
  ['out', 1, 'footstep', .9], ['out', 7, 'footstep', .9], ['out', 12, 'footstep', 1],
];
/** What is heard now, `had` and `has` ticks into the part. Their heart as long as they hold the door. */
export function fridgeSounds(it: ChaseView, had: number, has: number): [SoundName, number][] {
  const list = [...lastSounds(it, had, has)];
  list.push(...HEARD.filter(([part, at]) => part === it.part && had < at && has >= at).map(([, , name, volume]): [SoundName, number] => [name, volume]));
  if ((it.part === 'what' || it.part === 'table' || it.part === 'arm' || it.part === 'push') && Math.floor(has / HZ) !== Math.floor(had / HZ)) list.push(['heartbeat', .7]);
  // It rocks as they push.
  for (const mark of it.marks ?? []) if (mark.hit && had < mark.at - it.at + 4 && has >= mark.at - it.at + 4) list.push(['omenCreak', .7]);
  return list;
}
