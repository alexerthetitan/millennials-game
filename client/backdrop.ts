// M-179: the quiet under acts 1 and 2 on a player's page, where there was nothing at all between two sounds: a block of flats behind the
// walls by day, and from act 2 on something low under it. From 16 °C on client/haunt.ts has its own. It is always the same, whatever Sebi does,
// so that nothing can be told from it. The TV has the act's music instead.
import type { Snapshot } from '../shared/protocol.ts';
import { CALM, createBed } from '../shared/sound.ts';

/** dBFS rms, as it leaves the page. */
export const BACKDROP = { 1: -40, 2: -38 } as const;

export function createBackdrop() {
  const beds = { 1: createBed(CALM[1]), 2: createBed(CALM[2]) };
  function only(act: 1 | 2 | undefined, seconds: number) { for (const n of [1, 2] as const) beds[n].set(n === act ? BACKDROP[n] : -Infinity, seconds); }
  return {
    /** Every frame. `alive`: this player sees and hears the flat (no ghost, no film). `song`: Proprietara's flat has its own. */
    frame(state: Snapshot, alive: boolean, song: boolean) {
      // The lights go out at 16 °C, and this with them.
      if (state.act === 3) only(undefined, .1);
      else only(state.phase === 'playing' && alive && !song ? state.act : undefined, 3);
    },
    rest() { only(undefined, .6); },
    dispose() { beds[1].dispose(); beds[2].dispose(); },
  };
}
