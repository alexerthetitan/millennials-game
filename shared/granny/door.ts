// M-096: what is said at the front door, and when: the same on the server and on every page.
import { HZ, VISIT } from '../constants.ts';
import { frontDoor, inRed, onStairs, roomAt, type Point } from '../level/apartment.ts';
import type { Snapshot } from '../protocol.ts';
import { LINE_SECONDS } from '../voice-lines.ts';

/** Her lines: seconds, and how loud each tenth of a second is (0 to 9), for her mouth. */
export const HER_LINES: Record<string, { seconds: number; loud: string }> = {
  PR1: { seconds: 4.31, loud: '04666100155167765640007518248472661657569610' },
  PR2: { seconds: 1.98, loud: '24601565666466798220' },
  PR3: { seconds: 2.33, loud: '377321695589734454635210' },
  PR4: { seconds: 4.68, loud: '47756795101375976165644686100125253545554535540' },
};
/** His old lines are heard again here; O1 is the only one made for it, O2 is the first word of P2 (Xer: it ends well). */
export const DOOR_TALK: readonly { by: 'granny' | 'sebi'; id: string }[] = [
  { by: 'granny', id: 'PR1' }, { by: 'sebi', id: 'O1' }, { by: 'granny', id: 'PR2' }, { by: 'sebi', id: 'D5' },
  { by: 'granny', id: 'PR3' }, { by: 'sebi', id: 'L09' }, { by: 'granny', id: 'PR4' }, { by: 'sebi', id: 'O2' },
];
/** Ticks from the door's opening to line `n`; after the last one: to its shutting. */
export function talkTicks(n: number) {
  let t = VISIT.helloTicks;
  for (const { by, id } of DOOR_TALK.slice(0, n)) t += Math.ceil((by === 'sebi' ? LINE_SECONDS[id] : HER_LINES[id].seconds) * HZ) + VISIT.gapTicks;
  return t;
}
/** Where she stands on the landing. */
export const DOORSTEP = { x: frontDoor.x + frontDoor.w / 2 - VISIT.herSide, z: frontDoor.z + frontDoor.d / 2 + VISIT.herStep } as const;
/** M-098: how loud (0 to 1) the two of them at the front door are for a player at `ear`, and what comes through (Hz): clear in the hall
 *  and lower along it, dull from the rooms beside it, nothing from far. */
export function heardAtDoor(ear: Point): { level: number; top: number } {
  const far = Math.hypot(ear.x - DOORSTEP.x, ear.z - DOORSTEP.z);
  if (inRed(ear)) return { level: 0, top: 900 };
  if (onStairs(ear)) return { level: 1, top: 18000 };
  if (roomAt(ear) === 'hall') return { level: Math.max(.3, Math.min(1, 1 - (far - 1.5) / 5)), top: 18000 };
  return { level: Math.max(0, .45 * (1 - far / 7)), top: 900 };
}
/** The same for a page: a player's from where they are; the TV's, lower, as the player nearest to the door hears it. */
export function doorHeard(state: Snapshot, ear?: Point) {
  if (ear) return heardAtDoor(ear);
  const best = state.players.filter((p) => !p.ghost).map((p) => heardAtDoor(p)).sort((a, b) => b.level - a.level)[0];
  return best ? { level: best.level * .5, top: best.top } : { level: 0, top: 900 };
}
/** 0 to 1, `t` seconds into her line. */
export const loudAt = (id: string, t: number) => Number(HER_LINES[id]?.loud[Math.floor(t * 10)] ?? 0) / 9;
