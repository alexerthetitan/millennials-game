// M-050, Xer's floors: the same flat, changed. Floor 1 as a six-year-old would want it, floor 2 as Bunica has it after
// forty years, floor 3 after one body and one trail. Metres, the flat's own coordinates.
import * as THREE from 'three';
import { furniture, TV_OFF, type Point, type RoomId } from '../level/apartment.ts';
import { unicornSpot } from '../level/plush.ts';
import type { Dresser, GorePiece, Hands, Lamp } from './dresser.ts';
import { crochet, oilcloth, throwCloth, type PictureId, type StainId } from './pictures.ts';
import type { Real } from '../real/models.ts';
import { basin, bunting, horn, jar, laundry, pillows, sewingMachine, yarn, type Part } from './shapes.ts';
import { cropped, loose, tiled, type V } from './surface.ts';

const UP: V = [0, 1, 0], EAST: V = [1, 0, 0], WEST: V = [-1, 0, 0], SOUTH: V = [0, 0, 1];
/** The middle of a piece of furniture, and its top. */
const piece = (id: string) => { const { box, height } = furniture.find((f) => f.id === id)!; return { x: box.x + box.w / 2, z: box.z + box.d / 2, y: height, w: box.w, d: box.d }; };

/** Free floor of the living room: the lightmap under its rug is dark. */
const OPEN_FLOOR = { at: [8.4, 0, 2.2] as V };
const RUG = /^liv_rug_(shag|tuft)$/, FRONTS = /^kit_front_(cherry|gloss)$/;
/** The five frames on the hall's divider wall: the middle of each picture and its side. */
export const FRAMES: readonly { y: number; z: number; size: number }[] = [
  { y: 1.42, z: 9.8, size: .15 }, { y: 1.72, z: 9.47, size: .19 }, { y: 1.36, z: 9.12, size: .15 }, { y: 1.7, z: 8.8, size: .15 }, { y: 1.4, z: 8.42, size: .19 }];
const inFrame = ({ y, z, size }: typeof FRAMES[number]) => ({ at: [7.287, y, z] as V, normal: EAST, w: size, h: size });
const beside = (z: number) => ({ at: [7.6, 1.95, z] as V, on: /^paint_hall$/, normal: EAST });
/** On top of the thing called `on` under this point. */
function onTop(f: Hands, room: RoomId, at: V, on: RegExp): { at: V; from: Lamp } {
  const from = { at, on };
  return { from, at: [at[0], (f.light(room, from)?.at.y ?? at[1]) + .002, at[2]] };
}
/** The water in the bath: its own light is the tub's. */
const water = (color: string, y: number): Part[] => { const tub = piece('bathtub'); return [{ g: new THREE.PlaneGeometry(tub.w - .22, tub.d - .16).rotateX(-Math.PI / 2).translate(0, y, 0), color, look: 'shiny' }]; };
const TUB = /^bath_enamel$/;

export function unicorns(dresser: Dresser, texture: (id: PictureId) => THREE.Texture, real: Real) {
  const f = dresser.floor('unicorn'), tub = piece('bathtub');
  // Living room: his sofa, rug, accent wall and painting; one guest.
  f.paper('living', RUG, 'fur', { color: '#ffa6d2' }, 1, OPEN_FLOOR);
  f.swap('living', /^liv_sofa_fabric$/, { map: null, color: '#e79ac4' });
  f.swap('living', /^paint_living_accent$/, { map: null, color: '#b79be0' });
  f.swap('living', /^liv_leaf_painting$/, { picture: 'poster' }, (mesh) => cropped(mesh, [0, 0, 1, 1]));
  // M-056: the sofa belongs to four smaller ones now; it sits on the floor beside it.
  const guest = unicornSpot();
  f.stand('living', [guest.x, 0, guest.z], (lit) => real.piece('unicorn', 'all', [0, .3, 0, .2, .3, .2, '#d9c9d0'], lit), { turn: .5, from: { at: [guest.x, .5, guest.z] }, gain: 1.35 });
  // Kitchen: the same fronts and fridge.
  f.swap('kitchen', FRONTS, { map: null, color: '#f58fbd' });
  f.swap('kitchen', /^kit_lamp_shade$/, { map: null, color: '#ffb3d6' });
  f.swap('kitchen', /^kit_white_enamel$/, { map: null, color: '#ffc4de' });
  // Sebi's room: his three scrolls stay on their nails, one unicorn across them.
  for (const k of [0, 1, 2]) f.swap('sebi', new RegExp(`^sebi_scroll_${k + 1}$`), { picture: 'poster', color: '#f2e2c6' }, (mesh) => cropped(mesh, [k / 3, .22, (k + 1) / 3, .88]));
  f.paper('sebi', /^sebi_duvet$/, 'unicorns', { color: '#ffe3f0' }, 1.1);
  f.swap('sebi', /^paint_sebi_accent$/, { map: null, color: '#e88fbd' });
  f.swap('sebi', /^sebi_curtain$/, { map: null, color: '#f3b7d6' });
  // Marică's room: the only unicorn wallpaper.
  f.paper('gaming', /^paint_gaming$/, 'unicorns');
  f.swap('gaming', /^gaming_duvet$/, { map: null, color: '#c9a8ee' });
  f.swap('gaming', /^gaming_leather_black$/, { map: null, color: '#f07fb5' });
  // Hall: other pictures in the five frames, flags, pink coats. Its floor stays empty (M-051).
  f.swap('hall', /^hall_coat_(grey|black|brown)$/, { map: null, color: '#e58bb8' });
  const parts = [[.25, .505, .75, .88], [.1, .605, .6, .98], [.35, .125, .85, .5], [.5, .325, 1, .7], [0, .075, .5, .45]] as const;
  FRAMES.forEach((frame, i) => f.hang('hall', texture('poster'), { ...inFrame(frame), part: parts[i] }, beside(frame.z)));
  f.put('hall', [0, 0, 0], bunting(7.27, 8.36, [8.6, 7.6, 6.6, 5.6]), { from: { at: [7.95, .5, 8] }, gain: 1.3 });
  // Both bathrooms: pink all over (Xer), nothing on the floor, no unicorn. The slippers are an item: they keep their blue.
  for (const room of ['bath', 'bath2'] as const) f.swap(room, /^(?!.*(mirror|water|glass|bulb|tube|duck|mat_grey|curtain))/, { tint: '#ff86bd', gain: 1.12 });
  f.swap('bath', /^bath_curtain$/, { map: null, color: '#ff7fb8' });
  bareFloor(dresser);
  // Pink water and the duck's family.
  f.put('bath', [tub.x, 0, tub.z], water('#ff9fce', .37), { from: { at: [tub.x, .4, tub.z], on: TUB } });
  const [duck] = dresser.on('bath', /^rubber_duck_toy$/);
  if (duck) {
    const g = loose(duck.geometry).applyMatrix4(duck.matrixWorld);
    g.computeBoundingBox();
    const box = g.boundingBox!, size = 1.5, high = (box.max.y - box.min.y) * size;
    g.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2).scale(size, size, size);
    for (let i = 0; i < 9; i++) {
      const back = i > 4, x = tub.x + tub.w * (-.36 + i % 5 * .17) + (back ? .1 : 0), z = tub.z + (back ? .11 : -.09);
      f.copy('bath', duck, g, [x, .355, z], i * 1.3, { at: [x, .4, z], on: TUB }, 1.3);
      f.put('bath', [x, .355, z], [horn(.09, [0, high * 1.18, 0])], { from: { at: [x, .4, z], on: TUB } });
    }
    g.dispose();
  }
}

/** The bath mat goes; its shadow stays in the lightmap, so the same tiles lie over it, in the light beside it. */
function bareFloor(dresser: Dresser) {
  const f = dresser.floor('unicorn'), [mat] = dresser.on('bath', /^bath_mat_grey$/);
  f.gone('bath', /^bath_mat_grey$/);
  if (!mat) return;
  const box = new THREE.Box3().setFromObject(mat), middle = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  f.lay('bath', /^floor_/, 'own', { at: [middle.x, 0, middle.z], normal: UP, w: size.x + .16, h: size.z + .16, off: .002, light: [middle.x + .05, 0, box.max.z + .3] },
    { tint: '#ff86bd', gain: 1.12 });
}

export function bunica(dresser: Dresser, texture: (id: PictureId) => THREE.Texture, drawn: (t: THREE.Texture) => THREE.Texture) {
  const f = dresser.floor('bunica'), sofa = piece('livingSofa'), rug = piece('livingRug'), tv = piece('livingTvUnit'), table = piece('kitchenTable'),
    bed = piece('sebiBed'), dresserTop = piece('sebiDresser'), tub = piece('bathtub'), desk = piece('gamingDesk'), low = piece('gamingBed');
  // Living room: the only Persian rug, over Sebi's (its pile would show through), Răpirea din Serai over the sofa.
  f.swap('living', RUG, { map: null, color: '#3a1512' }, undefined, OPEN_FLOOR);
  f.lay('living', /^floor_/, texture('persian'), { at: [rug.x, 0, rug.z + .25], normal: UP, w: 2.8, h: 1.89, off: .034, light: OPEN_FLOOR.at }, { color: '#d9cdc6', roughness: .95 }, 0);
  f.lay('living', /^paint_living$/, texture('serai'), { at: [sofa.x - .1, 1.72, .08], normal: SOUTH, w: 1.65, h: 1.108, off: .02 }, { roughness: .95 });
  f.swap('living', /^liv_sofa_fabric$/, { map: drawn(throwCloth()) }, (mesh) => tiled(mesh, .72, .72));
  noScreens(f, { ...tv, x: tv.x + TV_OFF }, piece('livingDesk'));
  // Kitchen: oilcloth, brown fronts, pickles on the cupboards and the table.
  f.lay('kitchen', /^kit_table_wood$/, drawn(oilcloth()), { at: [table.x, table.y, table.z], normal: UP, w: table.w + .02, h: table.d + .02, deep: .03, off: .006, part: [0, 0, 2.6, 1.8] }, { roughness: .45 }, 0);
  f.swap('kitchen', FRONTS, { map: null, color: '#8a6238' });
  f.swap('kitchen', /^kit_lamp_shade$/, { map: null, color: '#e8a860' });
  const pickles = ['#6f7f2c', '#a8322a', '#d08a2e', '#5d7030', '#8c2338', '#c9742a'];
  const shelf = onTop(f, 'kitchen', [10.6, 2.3, 7], /^kit_oak_light$/), cloth = onTop(f, 'kitchen', [table.x + .2, table.y, table.z - .1], /^kit_table_wood$/);
  f.put('kitchen', shelf.at, pickles.concat(pickles, pickles[0]).flatMap((color, i) => jar([-1 + i * .165, 0, i % 3 * .035], color, i % 4 === 1 ? 1.35 : 1.1)), shelf);
  f.put('kitchen', cloth.at, [...jar([0, .006, 0], pickles[0], 1.2), ...jar([.17, .006, .06], pickles[1])], cloth);
  // Hall (Xer): herself in all five frames, always the good one.
  (['bunica2', 'bunica1', 'bunica3', 'bunica4', 'bunica5'] as const).forEach((id, i) => f.hang('hall', texture(id), inFrame(FRAMES[i]), beside(FRAMES[i].z), { gain: 1.05 }));
  // Sebi's room (Xer): the scrolls are gone, the Nativity hangs over the bed, on flowered paper.
  f.paper('sebi', /^paint_sebi$/, 'roses', { color: '#efe6d6' });
  f.gone('sebi', /^sebi_scroll_[123]$/);
  f.hang('sebi', texture('nativity'), { at: [2.89, 1.72, .512], normal: SOUTH, w: 1.5, h: 1.015 }, { at: [3.95, 1.75, .6], on: /^paint_sebi$/, normal: SOUTH }, { gain: 1.15, roughness: .95 });
  f.swap('sebi', /^sebi_duvet$/, { map: null, color: '#9c4a4e' });
  f.lay('sebi', /^sebi_duvet$/, texture('doily'), { at: [bed.x, .5, bed.z + .25], normal: UP, w: 1.1, h: 1.1, deep: .3, off: .01 });
  f.put('sebi', [bed.x, .6, bed.z - bed.d * .3], pillows(), { from: { at: [bed.x, .6, bed.z + .3], on: /^sebi_duvet$/ } });
  const chest = onTop(f, 'sebi', [dresserTop.x - .3, dresserTop.y, dresserTop.z], /^sebi_oak_light$/);
  f.doily('sebi', texture('doily'), chest.at, .4, chest.from);
  // Marică's room: her sewing has moved in.
  f.swap('gaming', /^gaming_duvet$/, { map: null, color: '#7a5a3a' });
  f.paper('gaming', /^gaming_curtain$/, 'roses');
  const top = onTop(f, 'gaming', [desk.x - .06, desk.y, desk.z + .42], /^gaming_desk_top$/), quilt = onTop(f, 'gaming', [low.x + .2, low.y + .1, low.z - .1], /^gaming_duvet$/);
  f.put('gaming', top.at, sewingMachine(), { turn: -Math.PI / 2, from: top.from });
  f.put('gaming', quilt.at, yarn(), quilt);
  // The bath: an enamel basin, washing over the curtain's rail. Bath 2: a crocheted lid.
  f.put('bath', [tub.x + .15, .42, tub.z + .02], basin(), { from: { at: [tub.x, .4, tub.z], on: TUB } });
  f.put('bath', [5.53, 1.985, 1.785], laundry(), { from: { at: [tub.x, 1.2, 2], on: /^tiles_wall_4x3$/, normal: SOUTH }, gain: 1.5 });
  f.swap('bath', /^bath_mat_grey$/, { map: null, color: '#8c4a3c' });
  f.swap('bath2', /^bath2_seat_cream$/, { map: drawn(crochet()) }, (mesh) => tiled(mesh, .2, .2));
}

/** M-087: no flat television and no computer up here (her own things: granny/parlour.ts). Their shadows stay in the bake: the
 *  same wall lies over them, in the light beside them. */
function noScreens(f: Hands, tv: Point, desk: Point) {
  const box = (at: Point, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(at.x + x0, y0, at.z + z0), new THREE.Vector3(at.x + x1, y1, at.z + z1));
  f.without('living', /^(liv_black_plastic|liv_steel|liv_graphite|kit_black_glass|liv_ac_vent|liv_keycap)$/, [
    // The television; what stands on the desk (the keyboard's mat lies at .75); the computer under it, not the desk's own drawers.
    { box: box(tv, -.56, .465, -.085, .49, 1.15, .1), mesh: NOT_OPEN }, { box: box(desk, -.755, .74, -.424, .735, 1.3, .296), mesh: NOT_OPEN },
    { box: box(desk, .085, .03, -.324, .735, .752, .296), mesh: /^batch/ }]);
  const x = tv.x - .06, wall = tv.z + .195;
  f.lay('living', /^paint_living_accent$/, 'own', { at: [x, .87, wall], normal: [0, 0, -1], w: 1.5, h: .84, off: .004, light: [x - 1, 1.05, wall] });
  // The light changes along this wall: a strip at a time. `gain` keeps it apart from the blue wall's piece (one pile, one paint).
  for (let i = 0; i < 11; i++) {
    const at = desk.x - .545 + i * .07;
    f.lay('living', /^paint_living$/, 'own', { at: [at, .925, .08], normal: SOUTH, w: .07, h: .37, off: .004, light: [at, 1.15, .08] }, { gain: .93 });
  }
}
const NOT_OPEN = /^(?!.*open_drawer)/;

// ── Floor 3: from the sofa through the hall into the bathtub ──────────────────────────────────────────────────────────
export interface Mark { room: RoomId; id: StainId; on: RegExp; at: V; normal: V; size: number; turn?: number; deep?: number }
const FLOOR = /^floor_/, HALL = /^paint_hall$/, TILES = /^tiles_wall_4x3$/;
/** Every stain of floor 3. None may cover a digit of the padlock's code (M-042): tests/m050-decor.test.ts. */
export const MARKS = (): readonly Mark[] => {
  const sofa = piece('livingSofa'), rug = piece('livingRug'), tub = piece('bathtub'), fridge = piece('fridge'), bed = piece('sebiBed'), wc = piece('bath2Toilet');
  const back = tub.z - tub.d / 2 + .1, front = tub.z + tub.d / 2;
  return [
    { room: 'living', id: 'soaked_4', on: /^liv_sofa_fabric$/, at: [sofa.x - .35, .5, sofa.z + .1], normal: UP, size: 2.6, deep: .4 },
    { room: 'living', id: 'blood_pool_1', on: FLOOR, at: [rug.x - .75, 0, rug.z + 1.05], normal: UP, size: 1.5 },
    { room: 'living', id: 'blood_splatter_1', on: /^paint_living$/, at: [7.27, 1.05, 3.05], normal: EAST, size: 1.2 },
    { room: 'living', id: 'blood_drag_1', on: FLOOR, at: [8.3, 0, 3.55], normal: UP, size: 1.35, turn: 1 + Math.PI },
    { room: 'hall', id: 'blood_drag_1', on: FLOOR, at: [7.75, 0, 5.35], normal: UP, size: 1, turn: 1.35 },
    { room: 'hall', id: 'blood_drag_2', on: FLOOR, at: [6.75, 0, 5.62], normal: UP, size: 1.25 },
    { room: 'hall', id: 'blood_drag_1', on: FLOOR, at: [5.95, 0, 4.75], normal: UP, size: 1.1, turn: -1.45 },
    { room: 'hall', id: 'blood_hand_1', on: HALL, at: [6.5, 1, 3.8], normal: SOUTH, size: 1.2 },
    { room: 'hall', id: 'blood_hand_2', on: HALL, at: [8.36, 1.05, 6.95], normal: WEST, size: 1.3 },
    { room: 'hall', id: 'blood_hand_1', on: HALL, at: [8.36, .8, 7.3], normal: WEST, size: 1.3, turn: .5 },
    { room: 'bath', id: 'blood_drag_1', on: FLOOR, at: [5.98, 0, 2.55], normal: UP, size: 1, turn: Math.PI / 2 },
    { room: 'bath', id: 'blood_pool_2', on: FLOOR, at: [5.95, 0, 1.95], normal: UP, size: 1.25 },
    { room: 'bath', id: 'blood_drip_1', on: TILES, at: [tub.x + .1, .24, front], normal: SOUTH, size: .56 },
    { room: 'bath', id: 'blood_hand_1', on: TILES, at: [tub.x - .35, 1.05, back - .1], normal: SOUTH, size: 1.15 },
    { room: 'bath', id: 'blood_hand_2', on: TILES, at: [tub.x - .1, .9, back - .1], normal: SOUTH, size: 1.15, turn: .3 },
    { room: 'kitchen', id: 'blood_pool_2', on: FLOOR, at: [fridge.x + .15, 0, fridge.z + .52], normal: UP, size: 1.5 },
    { room: 'kitchen', id: 'mould_corner', on: /^tiles_wall_7x7$/, at: [11.6, 2.15, 4.79], normal: SOUTH, size: 1.1 },
    { room: 'sebi', id: 'blood_drip_2', on: /^paint_sebi$/, at: [bed.x + .75, 2.25, .5], normal: SOUTH, size: 2 },
    // Bath 2: no blood, only rot.
    { room: 'bath2', id: 'mould_corner', on: /^tiles_wall_4x3_bath2$/, at: [6.7, 2.08, 11.67], normal: WEST, size: 1.3 },
    { room: 'bath2', id: 'rust_run', on: /^tiles_wall_4x3_bath2$/, at: [6.7, 1.3, wc.z], normal: WEST, size: 1.6 },
    { room: 'bath2', id: 'mould_band', on: /^tiles_wall_4x3_bath2$/, at: [6.7, .35, 11.7], normal: WEST, size: 1 },
    { room: 'bath2', id: 'leak_ring', on: FLOOR, at: [6, 0, 11.4], normal: UP, size: 1.2 },
  ];
};

/** M-033: what he left lying on floor 3, off the rats' ways (tests/m033-look.test.ts). */
export const GORE_FLOOR: readonly GorePiece[] = [
  { room: 'living', id: 'cloth', at: [8.45, 0, 3.15], turn: .5 },
  { room: 'living', id: 'lump2', at: [8.2, 0, 2.6], turn: 1 },
  { room: 'kitchen', id: 'lump1', at: [9.12, 0, 5.78], turn: .4 },
  { room: 'kitchen', id: 'bones', at: [9.45, 0, 5.6], turn: 2 },
  { room: 'bath', id: 'saw', at: [5.22, 0, 2.35], turn: 1.4 },
  { room: 'bath', id: 'lump3', at: [5.8, 0, 2.05], turn: .7 },
  { room: 'sebi', id: 'bandage', at: [4.15, 0, 2.3], turn: 1.9 },
];

/** `bright`: how much brighter than its picture the blood is. `glow`: what of it a camera sees on a floor without light
 *  (on a wall it is darker than the paint anyway). */
export function gore(dresser: Dresser, bright: number, glow: number, set: boolean) {
  if (set) for (const piece of GORE_FLOOR) dresser.floor('gore').gore(piece, bright, glow * .5);
  const f = dresser.floor('gore'), tub = piece('bathtub');
  f.swap('living', RUG, { tint: '#a08468' }, undefined, OPEN_FLOOR);
  f.paper('hall', HALL, 'peeling', { color: '#cfc4d2' });
  f.paper('gaming', /^paint_gaming$/, 'peeling', { color: '#a59bc0' });
  f.paper('sebi', /^sebi_duvet$/, 'bandage', { color: '#d8c7b4' });
  f.paper('gaming', /^gaming_duvet$/, 'bandage', {}, .9);
  f.put('bath', [tub.x, 0, tub.z], water('#4a0608', .44), { from: { at: [tub.x, .4, tub.z], on: TUB }, gain: bright });
  for (const { room, size, turn, deep, ...mark } of MARKS()) {
    const blood = /^blood|^soaked/.test(mark.id);
    f.stain(room, { ...mark, size, turn, deep, gain: blood ? bright : 1.2, glow: blood && mark.normal === UP ? glow : undefined });
  }
}
