// M-037: who stands where in the win scene. With four players everybody has the place they have in the video; with
// fewer the coffee table fills first, then the sides. Sebi is always in the middle.
import type { Character } from '../../shared/constants.ts';

/** `up`: the floor under them (the coffee table's top is at 0.45 m). */
export interface Place { x: number; z: number; yaw: number; up: number }
/** The order of every list and rhythm in the scene. */
export const LINE: readonly Character[] = ['alex', 'rada', 'marica', 'klax'];

const TABLE = { klax: { x: 9.76, z: 1.95, yaw: .15, up: .45 }, alex: { x: 10.44, z: 1.95, yaw: -.15, up: .45 } };
const SIDES = { rada: { x: 9.0, z: 2.15, yaw: .3, up: 0 }, marica: { x: 11.2, z: 2.15, yaw: -.35, up: 0 } };

/** The party's places. */
export function partyPlaces(cast: readonly Character[]): Map<Character, Place> {
  const places = new Map<Character, Place>();
  const own: Record<Character, Place> = { ...TABLE, ...SIDES };
  const waiting = LINE.filter((c) => cast.includes(c));
  const take = (c: Character, place: Place) => { places.set(c, place); waiting.splice(waiting.indexOf(c), 1); };
  for (const c of ['klax', 'alex'] as const) if (waiting.includes(c)) take(c, own[c]);
  for (const c of ['klax', 'alex'] as const) if (!places.has(c) && waiting.length) take(waiting[0], own[c]);
  for (const c of [...waiting]) take(c, own[c]);
  return places;
}

/** The walk out of the door, first to last. The last of them, however few they are, is the one who finds Adiță. */
export function walkOrder(cast: readonly Character[]): Map<Character, number> {
  const line = LINE.filter((c) => cast.includes(c));
  return new Map(line.map((c, i) => [c, i === line.length - 1 ? LINE.length - 1 : i]));
}

/** Shot 1, facing the last of the horror. */
export const OPENING: Record<Character, Place> = {
  alex: { x: 7.98, z: 2.5, yaw: .25, up: 0 }, rada: { x: 9.12, z: 2.55, yaw: -.25, up: 0 },
  marica: { x: 9.6, z: 2.2, yaw: -.35, up: 0 }, klax: { x: 7.6, z: 2.1, yaw: .4, up: 0 },
};
/** Shot 7, down from the table on Sebi's west side: "o împărțim la toți". */
const SPLIT: Record<Character, { x: number; z: number }> = {
  alex: { x: 8.62, z: 2.12 }, rada: { x: 8.98, z: 1.62 }, marica: { x: 9.42, z: 1.32 }, klax: { x: 8.2, z: 2.65 },
};
/** The same places from the most to the least visible: Sebi, close to the camera, covers the last ones. */
const IN_SIGHT: readonly Character[] = ['alex', 'klax', 'rada', 'marica'];
/** Shot 7's places: their own with four players; with fewer, the ones Sebi does not hide. */
export function splitPlaces(cast: readonly Character[]) {
  const open = IN_SIGHT.slice(0, cast.length);
  const places = new Map<Character, { x: number; z: number }>();
  const line = LINE.filter((c) => cast.includes(c));
  for (const c of line) if (open.includes(c)) places.set(c, SPLIT[c]);
  const free = open.filter((c) => !places.has(c));
  for (const c of line) if (!places.has(c)) places.set(c, SPLIT[free.shift()!]);
  return places;
}
/** Sebi, in front of the coffee table. */
export const SEBI = { x: 10.09, z: 2.55 };
/** The living room's door. */
export const DOOR = { x: 7.92, z: 4.45 };
