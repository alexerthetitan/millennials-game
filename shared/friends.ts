// M-200: the friends nobody plays are in the flat before 16 °C, each in one place: at Marică's PC, on the sofa, in the bed beside it. They are no
// players: `Snapshot.players` never has them, so nothing counts them, aims at them or hunts them. From the flip on they hide.
import { partOf, turnOf, type ChaseView } from './chases.ts';
import type { Character } from './constants.ts';
import { comesIn, friendSeen } from './friendplace.ts';
import { furniture, roomAt } from './level/apartment.ts';
import { throughWall } from './level/motion.ts';
import { PC_SEAT } from './level/seats.ts';
import type { SlapClip } from './players/slaps.ts';
import type { SlapPose } from './players/slapping.ts';
import type { Intent, Player, Snapshot } from './protocol.ts';

export type FriendPlace = 'pc' | 'sofa' | 'bed';
export interface Friend extends Intent { character: Character; /** They sit there (level/seats.ts). */ seat?: string; /** They lie on their back in the bed beside Marică's PC. */ lies?: true }

/** As in the opening scene (Alex moves from the sofa to the bed). Rada has the place of whoever is played: one of the three always is. */
const HOMES: readonly (readonly [Character, FriendPlace])[] = [['marica', 'pc'], ['klax', 'sofa'], ['alex', 'bed']];
export function placesFor(played: readonly Character[]): [Character, FriendPlace][] {
  const there = HOMES.filter(([who]) => !played.includes(who)), free = HOMES.find(([who]) => played.includes(who));
  return [...there, ...!played.includes('rada') && free ? [['rada', free[1]] as const] : []].map(([who, place]) => [who, place]);
}

export const SOFA_SEAT = 'livingSofaWest';
/** Seats a friend keeps. (Marică's chair they give to whoever wants it.) */
export const keptSeats = (friends: readonly Friend[] | undefined) => (friends ?? []).filter((it) => it.seat && it.seat !== PC_SEAT);

/** That bed (Andrei's has a folded blanket on it, in the way): how far the hips are from its head's end. (Clear of the cushions along the wall.) */
const HIPS = .92;
export function bedSpot(): Intent {
  const { box } = furniture.find((it) => it.id === 'gamingBed')!;
  return { x: box.x + HIPS, z: box.z + box.d / 2 - .04, yaw: -Math.PI / 2 };
}

/** On a phone they cost as little as can be without a look of it: not drawn behind a wall (`span`: metres to either side of them that
 *  are looked for), no shadow map where they sit or lie, and moved every so many ms only, near and further off than `close`. */
export const THRIFT = { span: .9, walls: true, shadow: false, near: 30, far: 50, close: 1.8 };
/** Whether any of them can be seen past the walls. */
export function inSight(eye: { x: number; z: number }, at: { x: number; z: number }) {
  if (!THRIFT.walls || roomAt(eye) === roomAt(at)) return true;
  return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => !throughWall(eye, { x: at.x + x * THRIFT.span, z: at.z + z * THRIFT.span, w: 0, d: 0 }));
}

/** One of them as the world draws a player. In a chase they are left out of the picture, as every player is who is not in it; the one who
 *  helps in it (friendplace.ts) is there while they do. */
export function friendIn(state: Snapshot, who: Character): Player & Pick<Friend, 'lies'> | undefined {
  const it = state.phase === 'playing' && (state.moment?.kind !== 'chase' || friendSeen(state.moment) === who || comesIn(state.moment) === who) ? state.friends?.find((friend) => friend.character === who) : undefined;
  return it && { ...it, connected: true };
}

/** Seconds of tools/moves/friends.mjs' clip; to and fro, slowing down at both ends. */
export const LIE_CLIP = 'Lie';
const LIE = { from: .8, to: 4.3, over: 9 } as const;
/** Metres: the mattress over the floor, for hips filmed on a mat. */
const MATTRESS = .335;
/** `now`, ms. */
export function lying(clip: SlapClip | undefined, now: number): SlapPose | undefined {
  if (!clip) return undefined;
  const k = (1 - Math.cos(now / 1000 / LIE.over * 2 * Math.PI)) / 2;
  return { clip, t: LIE.from + (LIE.to - LIE.from) * k, weight: 1, x: 0, z: 0, turn: 0, whole: true, rise: MATTRESS, aloft: true };
}
const FILES: Record<Character, string> = {
  alex: new URL('./friends/moves/alex.glb', import.meta.url).href,
  rada: new URL('./friends/moves/rada.glb', import.meta.url).href,
  marica: new URL('./friends/moves/marica.glb', import.meta.url).href,
  klax: new URL('./friends/moves/klax.glb', import.meta.url).href,
};
export const lyingFile = (who: Character) => FILES[who];
/** M-200: the chase as its buttons show it: what the game presses for whoever nobody plays has no ring, and alone nobody needs their name. */
export function buttonOf(it: ChaseView | undefined, { players }: Pick<Snapshot, 'players'>): ChaseView | undefined {
  const nobody = (who?: Character) => !!who && !players.some((p) => p.character === who);
  if (!it || nobody(turnOf(it)) && it.friend) return undefined;
  if (!nobody(it.cast?.[1])) return it;
  const part = partOf(it), by = part.do === 'press' && typeof part.by === 'object' ? part.by : undefined;
  return { ...it, cast: undefined, ...(it.marks ? { marks: it.marks.filter((_, n) => !nobody(it.cast?.[by?.[n] ?? 0])) } : {}) };
}
/** Who of them is there for the kitchen's finale when no player can be. */
export const lastFriend = (played: readonly Character[]): Character | undefined => placesFor(played)[0]?.[0];
