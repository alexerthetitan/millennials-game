// M-026 step 6: how loud the chase layer plays (0–1). A phone hears it while Sebi chases its player, or hunts and
// sees them or heads for their room; louder the closer he is. The TV plays it quieter whenever anyone is in danger.
import type { Character } from './constants.ts';
import { inRed, roomAt } from './level/apartment.ts';
import type { Snapshot } from './protocol.ts';

export const CHASE = { near: 2, far: 12, floor: .25, tv: .4 } as const;

function danger(state: Snapshot, character: Character): number {
  const sebi = state.sebi;
  const player = state.players.find((p) => p.character === character);
  // Held by the ear, or wearing the cap's sweater (he leaves them alone): no chase for them.
  if (!sebi || !player || player.ghost || !player.connected || player.held || player.sweater || player.cold) return 0;
  const chased = sebi.state === 'EjectPlayer' && sebi.target === character;
  const hunted = sebi.cycle?.phase === 'hunt' && (sebi.state === 'Hunt' || sebi.state === 'Check')
    && (sebi.seen.includes(character) || !inRed(player) && sebi.heading === roomAt(player));
  if (!chased && !hunted) return 0;
  const distance = inRed(sebi) !== inRed(player) ? CHASE.far : Math.hypot(sebi.x - player.x, sebi.z - player.z);
  return Math.max(CHASE.floor, Math.min(1, 1 - (distance - CHASE.near) / (CHASE.far - CHASE.near)));
}

/** `me`: the phone's player; none for the TV. */
export function chaseLevel(state: Snapshot, me?: Character): number {
  if (state.phase !== 'playing') return 0;
  if (me) return danger(state, me);
  return CHASE.tv * Math.max(0, ...state.players.map((p) => danger(state, p.character)));
}
