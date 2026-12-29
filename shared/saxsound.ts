// M-126: the saxophone is heard on every page as long as somebody plays it: the same start for all, and it breaks off with the player.
import { ITEMS, type Character } from './constants.ts';
import { near } from './cues.ts';
import { inRed } from './level/apartment.ts';
import type { Snapshot } from './protocol.ts';
import { filmOn } from './snatch/story.ts';
import { play, type SoundName } from './sound.ts';

export const TUNES = { 1: 'saxTune1', 2: 'saxTune2' } as const satisfies Record<1 | 2, SoundName>;
/** Heard this far on a phone; whoever comes this many ticks late to it does not hear it at all. */
const RANGE = 14, LATE = 6;

/** `me`: a phone's own player; without it (the TV) an even volume. `start`: for the tests. */
export function createSaxSound(me?: Character, start: typeof play = play) {
  let at: number | undefined, squawked = false, stop: (() => void) | undefined;
  const quiet = () => { stop?.(); stop = undefined; };
  return {
    /** `muted`: something else has the page's ears (a scare, a film). */
    update(state: Snapshot, muted = false) {
      const tune = state.phase === 'playing' && !filmOn(state.stairs?.taken, state.tick) ? state.items?.tune : undefined;
      if (!tune || muted) {
        // Over by itself: the last note rings out.
        if (at !== undefined && (muted || !tune && state.tick < at)) quiet();
        if (!tune) at = undefined;
        return;
      }
      // M-192: the end of the second one: it breaks.
      const breaks = tune.take === 2 ? tune.until - ITEMS.squawkTicks : Infinity, from = state.tick >= breaks ? breaks : tune.tick;
      if (state.tick < tune.tick || at === tune.until && (squawked || from !== breaks)) return;
      quiet();
      at = tune.until;
      squawked = from === breaks;
      if (state.tick - from > LATE) return;
      const by = state.players.find((p) => p.character === tune.by), ear = me && state.players.find((p) => p.character === me);
      if (!by || ear && !ear.ghost && inRed(ear)) return;
      const own = by.character === me, volume = !me ? .6 : own ? .8 : near(ear || undefined, by, RANGE);
      if (volume > .02) stop = start(squawked ? 'saxSquawk' : TUNES[tune.take], volume, own || !me ? undefined : { x: by.x, z: by.z });
    },
    quiet,
  };
}
