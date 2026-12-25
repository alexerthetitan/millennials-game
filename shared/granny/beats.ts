// M-106: what is heard in her attack, and when (the card's snd.py). `at`: the film's second; `level`: 1 = as loud as its file.
import type { SoundName } from '../sound.ts';
import { FILM, strokesOf } from './attack.ts';

export interface Beat { id: string; at: number; level: number;
  /** One of the game's sounds, or one of hers (shared/granny/audio). */
  game?: SoundName; own?: string;
  /** Counted from the grab; everything else from the throw. */
  early?: true;
  /** Only for whoever she has. */
  near?: true;
  /** Loud, out of nowhere: not with the scares off. */
  sudden?: true }
const lists = new Map<number, readonly Beat[]>();
/** `extra`: how much longer than the film she holds them (attack.ts): the teeth, the throat and the heart go on for as long. */
export function beatsOf(extra: number): readonly Beat[] {
  const known = lists.get(extra);
  if (known) return known;
  const list: Beat[] = [
    { id: 'grab', at: FILM.grab - .05, level: .9, game: 'earGrab', early: true }, { id: 'flesh', at: FILM.grab - .05, level: .5, game: 'bloodHit', sudden: true, early: true }, { id: 'hit', at: FILM.grab, level: .55, game: 'omenHit', near: true, sudden: true, early: true },
    { id: 'breath', at: .75, level: .4, game: 'omenBreath', near: true, early: true }, { id: 'choke', at: .72, level: .6, own: 'choke-1', early: true },
    { id: 'whoosh', at: 3.48, level: .7, own: 'throw-whoosh' }, { id: 'push', at: 3.47, level: .4, game: 'bloodHit', sudden: true },
    { id: 'thud', at: FILM.land - .03, level: .9, game: 'dropThud' }, { id: 'latch', at: FILM.slam - .06, level: .8, game: 'doorClose' }, { id: 'slam', at: FILM.slam - .03, level: .9, game: 'omenSlam', near: true, sudden: true },
    { id: 'heart-a', at: 4.75, level: .7, game: 'heartbeat', near: true }, { id: 'heart-b', at: 5.2, level: .5, game: 'heartbeat', near: true },
  ];
  strokesOf(extra).forEach((at, i) => {
    list.push({ id: 'teeth' + i, at, level: Math.min(1, .6 + .05 * i), own: `teeth-${i % 6 + 1}` });
    if (i % 3 === 1) list.push({ id: 'grind' + i, at, level: .25, game: 'teethGrind', near: true });
  });
  const more = (list_: readonly number[], every: number) => [...Array.from({ length: Math.round(extra / every) }, (_, i, all = Math.round(extra / every)) => list_[0] - extra + i * extra / all), ...list_];
  more([1.45, 2.08, 2.66], .7).forEach((at, i) => list.push({ id: 'choke' + i, at, level: .6, own: `choke-${(i + 1) % 4 + 1}` }));
  more([.95, 1.54, 2.13, 2.72], .59).forEach((at, i) => list.push({ id: 'heart' + i, at, level: Math.min(.9, .5 + .08 * i), game: 'heartbeat', near: true }));
  if (lists.size > 8) lists.clear();
  lists.set(extra, list);
  return list;
}
