// M-033: Sebi's flat after the power cut (act 3). It comes with the dark, all at once, and tells one story: somebody was
// washed in the bathtub and dragged down the hall to the red door; on the way they held on to things. Placed by hand,
// off everything that lies about, opens or is hidden in. Metres, the flat's own coordinates.
import type { RoomId } from '../level/apartment.ts';
import type { Dresser, GorePiece, Stained } from './dresser.ts';
import type { V } from './surface.ts';

const UP: V = [0, 1, 0], DOWN: V = [0, -1, 0], EAST: V = [1, 0, 0], WEST: V = [-1, 0, 0], NORTH: V = [0, 0, -1], SOUTH: V = [0, 0, 1];
const FLOOR = /^floor_/, CEILING = /^paint_ceiling$/, TILES = /^tiles_wall_/, HALL = /^paint_hall$/;
export type HomeMark = Stained & { room: RoomId };
const HALF = Math.PI / 2;

/** Blood, then what was always there and nobody saw with the lights on. */
export const HOME_MARKS: readonly HomeMark[] = [
  // ── The bath: where it began ──
  { room: 'bath', id: 'blood_pool_1', on: /^floor_|^bath_mat_grey$/, at: [5.52, 0, 2.2], normal: UP, size: 1.15, turn: .4 },
  { room: 'bath', id: 'blood_drag_1', on: FLOOR, at: [5.82, 0, 2.98], normal: UP, size: .95, turn: -HALF - .12 },
  { room: 'bath', id: 'blood_splatter_3', on: FLOOR, at: [5.25, 0, 2.95], normal: UP, size: 1.1 },
  { room: 'bath', id: 'blood_drip_1', on: /^bath_enamel$|^tiles_wall_4x3$/, at: [5.42, .28, 1.81], normal: SOUTH, size: .66, deep: .06 },
  { room: 'bath', id: 'blood_splatter_2', on: TILES, at: [5.5, 1.25, 1.106], normal: SOUTH, size: .95 },
  { room: 'bath', id: 'blood_hand_2', on: TILES, at: [4.925, 1.02, 2.05], normal: EAST, size: 1.15, turn: .15 },
  { room: 'bath', id: 'blood_hand_1', on: TILES, at: [4.925, .78, 2.42], normal: EAST, size: 1.1, turn: -.35 },
  { room: 'bath', id: 'blood_drip_2', on: TILES, at: [6.697, 1.12, 2.24], normal: WEST, size: 1.1 },
  { room: 'bath', id: 'mould_corner', on: TILES, at: [6.36, 2.18, 1.106], normal: SOUTH, size: .95 },
  { room: 'bath', id: 'mould_corner', on: TILES, at: [5.27, 2.2, 1.106], normal: SOUTH, size: .9, flip: true },
  { room: 'bath', id: 'mould_band', on: TILES, at: [5.8, .66, 1.106], normal: SOUTH, size: 1.25 },
  { room: 'bath', id: 'mould_spots', on: CEILING, at: [5.35, 2.6, 1.6], normal: DOWN, size: 1.5 },
  { room: 'bath', id: 'rust_run', on: TILES, at: [6.697, .62, 2.5], normal: WEST, size: .8 },
  { room: 'bath', id: 'dirt_run', on: TILES, at: [4.925, 1.9, 2.9], normal: EAST, size: 1.6 },
  { room: 'bath', id: 'dirt_edge', on: TILES, at: [4.925, .2, 2.7], normal: EAST, size: 1.2 },
  { room: 'bath', id: 'dirt_edge', on: TILES, at: [6.697, .2, 2.95], normal: WEST, size: .95, flip: true },
  { room: 'bath', id: 'leak_ring', on: FLOOR, at: [6.05, 0, 2.5], normal: UP, size: .9, tint: '#8a7a68' },
  // ── The hall: from the bath's door to the red one ──
  { room: 'hall', id: 'blood_drag_1', on: FLOOR, at: [5.88, 0, 4.3], normal: UP, size: 1, turn: -HALF },
  { room: 'hall', id: 'blood_drag_2', on: FLOOR, at: [5.84, 0, 5.18], normal: UP, size: 1.1, turn: -HALF - .08 },
  { room: 'hall', id: 'blood_drag_1', on: FLOOR, at: [5.62, 0, 5.95], normal: UP, size: .8, turn: -HALF - .75 },
  { room: 'hall', id: 'blood_pool_2', on: FLOOR, at: [5.66, 0, 6.42], normal: UP, size: .95, turn: 2.7 },
  { room: 'hall', id: 'blood_hand_2', on: HALL, at: [5.335, 1.02, 6.82], normal: EAST, size: 1.2, turn: -.5 },
  { room: 'hall', id: 'blood_hand_1', on: HALL, at: [5.335, .72, 5.5], normal: EAST, size: 1.15, turn: .3 },
  { room: 'hall', id: 'blood_splatter_3', on: HALL, at: [5.335, 1.3, 7.2], normal: EAST, size: 1 },
  { room: 'hall', id: 'mould_corner', on: HALL, at: [5.335, 2.15, 8.7], normal: EAST, size: 1 },
  { room: 'hall', id: 'leak_ring', on: CEILING, at: [6, 2.6, 6.6], normal: DOWN, size: 1.4, tint: '#a08868' },
  // ── The living room: he sat here first ──
  { room: 'living', id: 'blood_splatter_4', on: /^paint_living$/, at: [7.258, 1.25, 1.75], normal: EAST, size: 1.35 },
  { room: 'living', id: 'blood_hand_2', on: /^paint_living$/, at: [7.258, .98, 3.95], normal: EAST, size: 1.2, turn: .35 },
  { room: 'living', id: 'blood_splatter_1', on: FLOOR, at: [8.35, 0, 1.45], normal: UP, size: .85 },
  { room: 'living', id: 'blood_drag_2', on: FLOOR, at: [8.0, 0, 2.75], normal: UP, size: 1.35, turn: -HALF + .2 },
  { room: 'living', id: 'mould_corner', on: /^paint_living$/, at: [11.52, 2.16, .078], normal: SOUTH, size: 1 },
  { room: 'living', id: 'dirt_run', on: /^paint_living$/, at: [9.9, 2.25, .078], normal: SOUTH, size: 1.2 },
  // ── The kitchen: hands on everything, and something under the fridge ──
  { room: 'kitchen', id: 'blood_pool_2', on: FLOOR, at: [9.42, 0, 5.62], normal: UP, size: .8, turn: 3.4 },
  { room: 'kitchen', id: 'blood_splatter_2', on: TILES, at: [10.45, 1.4, 4.788], normal: SOUTH, size: .75 },
  { room: 'kitchen', id: 'blood_hand_3', on: TILES, at: [9.52, 1.05, 4.788], normal: SOUTH, size: 1.3, turn: -.2 },
  { room: 'kitchen', id: 'blood_splatter_3', on: FLOOR, at: [10.6, 0, 6.35], normal: UP, size: 1.2 },
  { room: 'kitchen', id: 'mould_corner', on: TILES, at: [12.36, 2.15, 4.788], normal: SOUTH, size: .9 },
  { room: 'kitchen', id: 'dirt_run', on: TILES, at: [11.6, 1.75, 4.788], normal: SOUTH, size: 1.2 },
  // ── Sebi's room: his bed, his door ──
  { room: 'sebi', id: 'soaked_1', on: /^sebi_duvet$/, tint: '#7c4438', at: [3.05, .55, 1.85], normal: UP, size: 2.3, deep: .3, turn: .3 },
  { room: 'sebi', id: 'blood_hand_1', on: /^paint_sebi$/, at: [4.788, 1.08, 3.2], normal: WEST, size: 1.15, turn: .4 },
  { room: 'sebi', id: 'blood_drip_1', on: /^paint_sebi$/, at: [1.7, 1.6, .485], normal: SOUTH, size: .85 },
  { room: 'sebi', id: 'blood_splatter_3', on: FLOOR, at: [3.9, 0, 2.6], normal: UP, size: 1.2 },
  { room: 'sebi', id: 'mould_spots', on: CEILING, at: [3.4, 2.6, 1.6], normal: DOWN, size: 1.8 },
  // ── Marică's: his bed, and a hand by the door ──
  { room: 'gaming', id: 'soaked_4', on: /^gaming_duvet$/, tint: '#7c4438', at: [2.9, .5, 11.6], normal: UP, size: 1.8, deep: .3 },
  { room: 'gaming', id: 'blood_hand_2', on: /^paint_gaming$/, at: [5.195, 1.15, 10.62], normal: WEST, size: 1.2, turn: -.3 },
  { room: 'gaming', id: 'blood_splatter_4', on: /^paint_gaming$/, at: [3.6, 1.35, 12.106], normal: NORTH, size: 1.1 },
  { room: 'gaming', id: 'mould_corner', on: /^paint_gaming$/, at: [2.2, 2.15, 12.106], normal: NORTH, size: .95 },
  // ── Bath 2: whoever was locked in here before you ──
  { room: 'bath2', id: 'blood_hand_3', on: TILES, at: [6.7, 1.15, 10.55], normal: WEST, size: 1.5, turn: .1 },
  { room: 'bath2', id: 'blood_hand_3', on: TILES, at: [6.7, .82, 10.7], normal: WEST, size: 1.5, turn: -.25 },
  { room: 'bath2', id: 'blood_splatter_3', on: FLOOR, at: [5.8, 0, 10.8], normal: UP, size: 1 },
  { room: 'bath2', id: 'mould_corner', on: TILES, at: [6.34, 2.18, 12.13], normal: NORTH, size: 1, flip: true },
  { room: 'bath2', id: 'mould_band', on: TILES, at: [6.7, .4, 11.72], normal: WEST, size: .7 },
  { room: 'bath2', id: 'rust_run', on: TILES, at: [5.27, 1, 11.2], normal: EAST, size: 1.1 },
  { room: 'bath2', id: 'leak_ring', on: FLOOR, at: [5.95, 0, 11.1], normal: UP, size: 1, tint: '#8a7a68' },
];

/** The red room, in Sebi's room's coordinates: here the trail ends. Off the ten things to look at, the ice and the way there. */
export const RED_MARKS: readonly HomeMark[] = [
  { room: 'sebi', id: 'blood_drag_1', on: FLOOR, at: [3.75, 0, 3.9], normal: UP, size: .95, turn: -.49 },
  { room: 'sebi', id: 'blood_drag_2', on: FLOOR, at: [2.95, 0, 3.5], normal: UP, size: 1.1, turn: -.4 },
  { room: 'sebi', id: 'blood_pool_1', on: FLOOR, at: [2.2, 0, 3.32], normal: UP, size: 1.7, turn: .5 },
  { room: 'sebi', id: 'blood_splatter_1', on: FLOOR, at: [1.75, 0, 2.95], normal: UP, size: 1.1 },
  { room: 'sebi', id: 'blood_hand_1', on: FLOOR, at: [3.05, 0, 3.02], normal: UP, size: 1.15, turn: 1.9 },
  { room: 'sebi', id: 'blood_hand_2', on: FLOOR, at: [3.42, 0, 3.32], normal: UP, size: 1.2, turn: 2.2 },
  { room: 'sebi', id: 'blood_splatter_4', on: /^paint_sebi$/, at: [4.788, 1.15, 3.42], normal: WEST, size: 1.1 },
  { room: 'sebi', id: 'blood_drip_2', on: /^paint_sebi$/, at: [4.1, 1.9, .485], normal: SOUTH, size: 1.6 },
  { room: 'sebi', id: 'mould_spots', on: CEILING, at: [2.4, 2.6, 3.2], normal: DOWN, size: 2.2 },
  { room: 'sebi', id: 'leak_ring', on: CEILING, at: [3.6, 2.6, 1.8], normal: DOWN, size: 1.5, tint: '#a08868' },
];
export const RED_SET: readonly GorePiece[] = [
  { room: 'sebi', id: 'cloth', at: [2.3, 0, 3.2], turn: .5 },
  { room: 'sebi', id: 'saw', at: [1.66, 0, 2.9], turn: 1.25 },
  { room: 'sebi', id: 'lump1', at: [2.72, 0, 3.5], turn: .3 },
  { room: 'sebi', id: 'lump2', at: [1.95, 0, 3.62], turn: 2 },
  { room: 'sebi', id: 'lump3', at: [2.5, 0, 2.85], turn: 1.1 },
  { room: 'sebi', id: 'bones', at: [2.3, 0, 3.78], turn: .8 },
  { room: 'sebi', id: 'bandage', at: [1.62, 0, 3.42], turn: -.9 },
];

/** How bright the pictures are, blood and grime, and how much of the blood on a floor a camera sees without any light. */
export const TONES = { phone: { blood: 1.25, grime: .8 }, tv: { blood: 1.5, grime: .8 }, glow: .25, tint: '#f0cdb8' } as const;

function paint(dresser: Dresser, theme: 'home' | 'red', marks: readonly HomeMark[], phone: boolean) {
  const f = dresser.floor(theme), { blood, grime } = phone ? TONES.phone : TONES.tv;
  for (const { room, ...mark } of marks) {
    const red = /^blood|^soaked/.test(mark.id);
    f.stain(room, { tint: red ? TONES.tint : undefined, ...mark, gain: red ? blood : grime, glow: red && mark.normal === UP && !phone ? TONES.glow : undefined });
  }
}
export const home = (dresser: Dresser, phone: boolean) => paint(dresser, 'home', HOME_MARKS, phone);
export function redRoom(dresser: Dresser, phone: boolean) {
  paint(dresser, 'red', RED_MARKS, phone);
  for (const piece of RED_SET) dresser.floor('red').gore(piece, phone ? TONES.phone.blood : TONES.tv.blood, phone ? 0 : TONES.glow);
}
