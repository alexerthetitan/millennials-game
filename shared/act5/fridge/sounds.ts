// M-169: what chase 11 sounds like: only recordings the game has, all of them low. Seconds of the film (fall.ts) as ticks of a part.
import { HZ } from '../../constants.ts';
import type { ChaseView } from '../../chases.ts';
import type { SoundName } from '../../sound.ts';
import { FILM, GOES, LANDS } from './fall.ts';

const ticks = (sec: number) => Math.round(sec * HZ);
/** [part, ticks into it, sound, volume]. Nothing before he is at the door: it is quiet until then. */
const HEARD: [string, number, SoundName, number][] = [
  ['meets', ticks(FILM.shove), 'doorShove', 1], ['meets', ticks(FILM.shove), 'omenSlam', .6], ['meets', ticks(FILM.hold) + 3, 'sebiGrowl', .6],
  ['over', ticks(GOES.saved - FILM.second), 'omenCreak', .9], ['over', ticks(LANDS.saved - FILM.second) - 5, 'bodyFall', .7], ['over', ticks(LANDS.saved - FILM.second), 'hammerSmash', 1], ['over', ticks(LANDS.saved - FILM.second), 'omenHit', .6],
  ['under', ticks(GOES.missed - FILM.lets.missed), 'omenCreak', .9], ['under', ticks(LANDS.missed - FILM.second) - 2, 'hammerSmash', 1], ['under', ticks(LANDS.missed - FILM.second) - 2, 'omenHit', .6], ['under', ticks(LANDS.missed - FILM.second) + 6, 'gasp', .8],
  ['out', 1, 'footstep', .9], ['out', 5, 'footstep', .9], ['out', 9, 'footstep', 1],
];
/** What is heard now, `had` and `has` ticks into the part. Their heart as long as they hold the door. */
export function fridgeSounds(it: ChaseView, had: number, has: number): [SoundName, number][] {
  const list = HEARD.filter(([part, at]) => part === it.part && had < at && has >= at).map(([, , name, volume]): [SoundName, number] => [name, volume]);
  if ((it.part === 'what' || it.part === 'push') && Math.floor(has / HZ) !== Math.floor(had / HZ)) list.push(['heartbeat', .7]);
  // It rocks as they push.
  for (const mark of it.marks ?? []) if (mark.hit && had < mark.at - it.at + 4 && has >= mark.at - it.at + 4) list.push(['omenCreak', .7]);
  return list;
}
