// M-198: whose turn it is in a chase with a friend in it, and where the friend stands (the server puts them there behind the cut).
import type { ChaseId, ChaseView } from './chases.ts';
import type { Character } from './constants.ts';

export type FriendWord = 'knock' | 'throw' | 'light';
export const FRIEND: Partial<Record<ChaseId, { x: number; z: number; yaw: number }>> = {
  // Inside at the front door, a fist's reach from it.
  bath: { x: 7.88, z: 9.55, yaw: Math.PI },
  // Up on the landing, looking down the flight.
  stairs: { x: 8.75, z: 11.7, yaw: -1.967 },
  // Where the chased one stood when they first shone on him: now he has his back to it.
  roachman: { x: 7.88, z: 6.2, yaw: Math.PI },
};
/** The friend's button. */
export const FRIENDS_TURN: ReadonlySet<string> = new Set(['knocks', 'called', 'throw', 'beam']);
const SEEN: ReadonlySet<string> = new Set([...FRIENDS_TURN, 'lured', 'fooled', 'thrown', 'tumbles', 'shone']);
/** The friend, while they are in the picture: after it they stand where a camera is. */
export const friendSeen = (it: Pick<ChaseView, 'friend' | 'part'>) => SEEN.has(it.part) ? it.friend : undefined;
/** The one who has the button now. */
export const turnOf = (it: Pick<ChaseView, 'who' | 'friend' | 'part'>): Character => it.friend && FRIENDS_TURN.has(it.part) ? it.friend : it.who;
/** M-197, M-200: the parts of the kitchen's finale in which the second of its cast is in the picture, and where the server has whoever nobody plays then. */
const COMES: ReadonlySet<string> = new Set(['bursts', 'dives', 'table', 'pull', 'push', 'over', 'under', 'takes', 'out']);
export const comesIn = (it: Pick<ChaseView, 'id' | 'cast' | 'part'>) => it.id === 'fridge' && COMES.has(it.part) ? it.cast?.[1] : undefined;
export const COMES_TO = { x: 9, z: 6.25, yaw: Math.PI };
/** Seconds into `thrown` at which the slipper leaves the hand, and at which it is at his head. */
export const LEAVES = .33, LANDS = .53;
/** Ticks into `lured` and `fooled` at which their fist is on the front door (the clip `Knock`: tools/moves/friend.mjs). */
export const KNOCKS = [2, 8, 14] as const;
