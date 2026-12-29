// M-026 step 6: how loud the chase layer plays (0–1). A phone hears it while Sebi chases its player, or hunts and
// sees them; louder the closer he is. The TV plays it quieter whenever anyone is in danger.
import type { ChaseId } from './chases.ts';
import { HZ, type Character } from './constants.ts';
import { inRed, roomAt } from './level/apartment.ts';
import { chaseOf } from './moment.ts';
import type { Snapshot } from './protocol.ts';
import { bursting, second, times } from './reddoor/scene.ts';
import { AFTER_FILM } from './sound.ts';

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

/** M-179: the music of a filmed chase (shared/chases.ts), on every page: any chase has it from its first tick to its end, by itself. `out`: seconds
 *  to silence once they are away; `caught`: once he has them, so that this is heard; `still`: into a part of STILL. */
export const FILMED = { tv: 1, player: .55, out: AFTER_FILM, caught: .3, still: 1.5 } as const;
/** Parts without it: in hiding, and where his voice and his teeth are what is heard. */
export const STILL: Partial<Record<ChaseId, readonly string[]>> = {
  redDoor: ['under', 'underHush', 'underStare', 'underLeaves', 'behind', 'behindHush', 'behindStare', 'behindLeaves'],
  hammer: ['fall', 'glare', 'hand'],
  // Nothing says that he is there.
  rail: ['run'],
  // Behind the boxes, under the sill.
  balcony: ['low', 'lowLeaves', 'hang'],
  // Nothing is heard before he is at the door.
  fridge: ['meets'],
  // M-130: the song, and hiding in the dark until he has gone; on the radiator, from when he turns to go: the cry comes out of the quiet.
  // (M-198: and a friend's knock, while he stands in there.)
  bath: ['song', 'dark', 'goes', 'called', 'fooled'],
  bill: ['sniffs'],
};
/** What createChase().set() takes, from every snapshot. `me`: the page's player; none for the TV. */
export function chaseScore(state: Snapshot, me?: Character): [level: number, away?: number, film?: number] {
  const it = state.phase === 'playing' ? chaseOf(state.moment) : undefined;
  if (!it) return [chaseLevel(state, me)];
  const film = Math.max(0, (state.tick - it.since) / HZ);
  if (it.end) return [0, it.end.won ? FILMED.out : FILMED.caught, film];
  // M-160: nothing tells that the red door is about to break: the music begins with the blow that splits it.
  if (bursting(it)) { const since = second(it, state.tick) - times.split; return since < 0 ? [0, FILMED.caught, 0] : [me ? FILMED.player : FILMED.tv, undefined, since]; }
  if (STILL[it.id]?.includes(it.part)) return [0, FILMED.still, film];
  return [me ? FILMED.player : FILMED.tv, undefined, film];
}
