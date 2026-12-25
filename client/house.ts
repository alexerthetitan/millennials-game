// M-112: what the house's own events sound like on a player's page. The eyes come without a sound. Once they stand, somebody breathes
// over there; when they have gone out, bare feet run from that room to whoever listens, and stop. No text, no vibration.
import { HZ } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { EYE_SPOTS, RISEN } from '../shared/level/house.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { foley } from '../shared/sound.ts';

/** dB as in M-116. `steps`: seconds after they went out. */
const BREATH = -33, STEPS = [.55, .8, 1.03, 1.25, 1.46], NEAR = 1.3;

export function createHouseSound() {
  let breathed: number | undefined, ran: number | undefined, waits: ReturnType<typeof setTimeout>[] = [], stop = () => {};
  const quiet = () => { for (const wait of waits) clearTimeout(wait); waits = []; stop(); stop = () => {}; };
  return {
    /** Every frame; `ears`: where this player stands now, undefined: they hear nothing (a ghost, a film, no connection). */
    frame(state: Snapshot, ears: Point | undefined) {
      const eyes = state.house?.eyes, spot = eyes && EYE_SPOTS.find((s) => s.id === eyes.spot);
      if (!eyes || !spot || !ears || state.phase !== 'playing' || state.paused) { if (waits.length) quiet(); return; }
      const age = state.tick - eyes.since;
      // Old news after a reconnect: not played late.
      if (breathed !== eyes.since && eyes.out === undefined && age >= RISEN) { breathed = eyes.since; if (age < RISEN + HZ) stop = foley('breath', BREATH, { x: spot.x, z: spot.z }); }
      if (eyes.out === undefined || ran === eyes.since) return;
      ran = eyes.since;
      stop();
      // Only if they were left alone: when Sebi comes, his steps are the ones to listen for.
      if (!state.sebi?.away || state.noScares || state.tick - eyes.out > HZ) return;
      const { x, z } = ears, far = Math.hypot(spot.x - x, spot.z - z) || 1, reach = Math.min(1, NEAR / far);
      STEPS.forEach((s, i) => waits.push(setTimeout(() => {
        const k = 1 - (1 - reach) * (i / (STEPS.length - 1));
        foley('bare', -34 + i * 2.2, { x: x + (spot.x - x) * k, z: z + (spot.z - z) * k });
        if (i === STEPS.length - 1) waits = [];
      }, s * 1000)));
    },
    dispose: quiet,
  };
}
