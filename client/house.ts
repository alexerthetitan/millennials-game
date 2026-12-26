// M-112: what the house's own events sound like on a player's page: only the last one does. Bare hands and feet over the ceiling, from
// where he is, fast. The eyes and the one at the door frame make no sound at all.
import { HZ } from '../shared/constants.ts';
import { FRONT_OPEN } from '../shared/level/apartment.ts';
import { along, HOUSE, LEAF, run, WAY_LENGTH } from '../shared/level/house.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { foley, play } from '../shared/sound.ts';

/** dB as in M-116; metres between two touches. */
const TOUCH = { db: -27, every: .62 };

export function createHouseSound() {
  let ran: number | undefined, waits: ReturnType<typeof setTimeout>[] = [];
  const quiet = () => { for (const wait of waits) clearTimeout(wait); waits = []; };
  return {
    /** Every frame; `hears`: they do (no ghost, no film, connected). */
    frame(state: Snapshot, hears: boolean) {
      const it = state.house?.crawl;
      if (!hears || state.phase !== 'playing' || state.paused) { if (waits.length) { quiet(); ran = undefined; } return; }
      if (it?.out === undefined || ran === it.since) return;
      ran = it.since;
      // Old news after a reconnect.
      const age = (state.tick - it.out) / HZ;
      if (age > HOUSE.crawl.gone) return;
      const front = along(WAY_LENGTH * .57), leaf = (s: number, name: 'redDoorCreak' | 'doorClose', loud: number) => { if (s > age) waits.push(setTimeout(() => play(name, loud, front), (s - age) * 1000)); };
      // (Back home it stands open; what the server does with it is heard as ever, shared/cues.ts.)
      if (!state.closed.includes(FRONT_OPEN)) { leaf(LEAF.open, 'redDoorCreak', .8); leaf(LEAF.shut + .1, 'doorClose', 1); }
      let last = 0;
      for (let s = .1; s < HOUSE.crawl.gone; s += 1 / 60) {
        const m = run(s);
        if (m - last < TOUCH.every) continue;
        last = m;
        const { x, z } = along(m);
        if (s > age) waits.push(setTimeout(() => foley('bare', TOUCH.db, { x, z }, 1.25 + Math.random() * .2), (s - age) * 1000));
        if (m >= WAY_LENGTH) break;
      }
    },
    dispose: quiet,
  };
}
