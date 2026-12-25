// M-026 step 6: how loud the chase layer plays (0–1). A phone hears it while Sebi chases its player, or hunts and
// sees them; louder the closer he is. The TV plays it quieter whenever anyone is in danger.
import type { Character } from './constants.ts';
import { inRed, roomAt } from './level/apartment.ts';
import type { Snapshot } from './protocol.ts';

export const CHASE = { near: 2, far: 12, floor: .25, tv: .4,
  /** M-090: the red edge's beats a second, far and near (under 3, for sensitive eyes); its strength before 16 °C. */
  beat: [.8, 2.5], soft: .4 } as const;

/** `seen`: only while he has really seen them, not when he merely heads for their room. */
function danger(state: Snapshot, character: Character, seen = false): number {
  const sebi = state.sebi;
  const player = state.players.find((p) => p.character === character);
  // Held by the ear, or wearing the cap's sweater (he leaves them alone): no chase for them.
  if (!sebi || !player || player.ghost || !player.connected || player.held || player.sweater || player.cold) return 0;
  const chased = sebi.state === 'EjectPlayer' && sebi.target === character;
  const hunted = sebi.cycle?.phase === 'hunt' && (sebi.state === 'Hunt' || sebi.state === 'Check')
    && (sebi.seen.includes(character) || !seen && !inRed(player) && sebi.heading === roomAt(player));
  if (!chased && !hunted) return 0;
  const distance = inRed(sebi) !== inRed(player) ? CHASE.far : Math.hypot(sebi.x - player.x, sebi.z - player.z);
  return Math.max(CHASE.floor, Math.min(1, 1 - (distance - CHASE.near) / (CHASE.far - CHASE.near)));
}

/** M-090: the red edge of this player's screen while he is after them: how strong (0: none) and how fast. */
export function chaseEdge(state: Snapshot, me: Character) {
  const near = state.phase === 'playing' ? danger(state, me, true) : 0;
  return { strength: near && (state.act === 3 ? 1 : CHASE.soft), beat: CHASE.beat[0] + (CHASE.beat[1] - CHASE.beat[0]) * near };
}

/** `me`: the phone's player; none for the TV. */
export function chaseLevel(state: Snapshot, me?: Character): number {
  if (state.phase !== 'playing') return 0;
  // M-116: nor does the music tell a player that he is only on his way: it starts when he has seen them.
  if (me) return danger(state, me, true);
  return CHASE.tv * Math.max(0, ...state.players.map((p) => danger(state, p.character)));
}
