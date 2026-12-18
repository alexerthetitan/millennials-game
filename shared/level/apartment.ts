// SVG coordinates inside translate(31,36). World +x points right, +z down the plan.
export type Point = { x: number; z: number };
export type Rect = Point & { w: number; d: number };
export const WALL_HEIGHT = 2.6;
const p = (x: number, z: number): Point => ({ x: x / 100, z: z / 100 });
const rect = (x: number, z: number, w: number, d: number): Rect =>
  ({ ...p(x, z), w: w / 100, d: d / 100 });

export const rooms = [
  { id: 'living', areas: [rect(0, 0, 455, 440)], switch: p(451, 369), color: '#d78559' },
  { id: 'kitchen', areas: [rect(530, 0, 708, 370)], switch: p(727, 366), color: '#479b90' },
  { id: 'hall', areas: [rect(455, 0, 75, 370), rect(455, 370, 783, 60), rect(455, 430, 535, 365),
    rect(455, 795, 450, 20), rect(455, 815, 97, 7)], switch: p(459, 360), color: '#c99544' },
  { id: 'sebiBath', areas: [rect(0, 440, 455, 382)], switch: p(451, 780), color: '#5195ab' },
  { id: 'maricaBath', areas: [rect(990, 430, 248, 365)], switch: p(994, 544), color: '#419688' },
  { id: 'sebi', areas: [rect(0, 822, 552, 346)], switch: p(468, 826), color: '#557eb1' },
  { id: 'andrei', areas: [rect(552, 815, 353, 353)], switch: p(652, 819), color: '#78945c' },
  { id: 'marica', areas: [rect(905, 795, 333, 373)], switch: p(987, 799), color: '#8a72ae' },
] as const;
export type RoomId = typeof rooms[number]['id'];

export function roomAt({ x, z }: Point): RoomId {
  return rooms.find((room) => room.areas.some((r) =>
    x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d))?.id ?? 'hall';
}

const h = (z: number, a: number, b: number, t = 5) => rect(a - t / 2, z - t / 2, b - a + t, t);
const v = (x: number, a: number, b: number, t = 5) => rect(x - t / 2, a - t / 2, t, b - a + t);
export const walls = [
  h(0, 0, 1238, 8), h(1168, 0, 1238, 8), v(0, 0, 1168, 8), v(1238, 0, 1168, 8),
  v(455, 0, 380), v(455, 440, 700), v(455, 765, 822), h(440, 0, 455),
  v(530, 0, 370), h(370, 530, 645), h(370, 715, 1238),
  h(822, 0, 480), h(822, 540, 552), v(552, 815, 1168),
  h(815, 552, 665), h(815, 735, 905), v(905, 795, 1168),
  h(795, 905, 915), h(795, 975, 1238), v(990, 430, 470), v(990, 530, 795), h(430, 990, 1238),
];

export const doors = [
  { id: 'living', box: v(455, 380, 440) },
  { id: 'kitchen', box: h(370, 645, 715) },
  { id: 'sebiBath', box: v(455, 700, 765) },
  { id: 'sebi', box: h(822, 480, 540) },
  { id: 'andrei', box: h(815, 665, 735) },
  { id: 'marica', box: h(795, 915, 975) },
  { id: 'maricaBath', box: v(990, 470, 530) },
] as const;

type Kind = 'cabinet' | 'sofa' | 'table' | 'tv' | 'rug' | 'counter' | 'chair' | 'washer'
  | 'basket' | 'tub' | 'sink' | 'toilet' | 'shower' | 'bed' | 'thermostat' | 'desk' | 'wardrobe';
function item(id: string, kind: Kind, box: Rect, height: number, uncertain = false) {
  return { id, kind, box, height, uncertain, solid: kind !== 'rug' && kind !== 'thermostat' };
}

export const furniture = [
  item('cornerUnit', 'cabinet', rect(8, 8, 138, 122), 1.65, true),
  item('couch', 'sofa', rect(8, 175, 138, 215), .92),
  item('coffeeTable', 'table', rect(212, 215, 72, 135), .46),
  item('tvUnit', 'tv', rect(400, 140, 47, 215), .62),
  item('entryRunner', 'rug', rect(463, 8, 60, 355), .012, true),
  item('counterNorth', 'counter', rect(600, 8, 142, 40), .92),
  item('counterWest', 'counter', rect(600, 48, 45, 134), .92),
  item('kitchenCabinet', 'cabinet', rect(538, 275, 85, 88), 1.8),
  item('diningTable', 'table', rect(665, 80, 105, 165), .78),
  item('diningChairNorth', 'chair', rect(782, 92, 22, 34), .86),
  item('diningChairEast', 'chair', rect(782, 190, 22, 34), .86),
  item('diningChairSouth', 'chair', rect(700, 252, 34, 22), .86),
  item('breakfastBar', 'counter', rect(885, 8, 85, 347), 1.07, true),
  item('cookingArea', 'counter', rect(1010, 8, 220, 347), .92, true),
  item('shoeCabinet', 'cabinet', rect(463, 465, 58, 210), 1.1, true),
  item('washingMachine', 'washer', rect(8, 450, 92, 108), .9, true),
  item('laundryBasket', 'basket', rect(130, 480, 45, 36), .58, true),
  item('bathtub', 'tub', rect(15, 590, 430, 75), .55),
  item('sebiSink', 'sink', rect(222, 672, 78, 58), .88),
  item('sebiToiletTank', 'toilet', rect(345, 672, 44, 22), .79),
  item('sebiToiletBowl', 'toilet', rect(348, 694, 38, 48), .43),
  item('maricaSink', 'sink', rect(1180, 445, 50, 50), .88, true),
  item('maricaToiletTank', 'toilet', rect(1206, 520, 24, 46), .79, true),
  item('maricaToiletBowl', 'toilet', rect(1166, 525, 44, 36), .43, true),
  item('shower', 'shower', rect(1100, 595, 130, 140), 1.95, true),
  item('doubleBed', 'bed', rect(8, 905, 312, 205), .58),
  item('thermostat', 'thermostat', rect(532, 985, 16, 26), .24),
  item('andreiBed', 'bed', rect(612, 890, 92, 270), .55),
  item('andreiWardrobe', 'wardrobe', rect(765, 900, 132, 160), 2.05, true),
  item('computerDesk', 'desk', rect(1048, 803, 140, 62), .77),
  item('deskChair', 'chair', rect(1098, 882, 40, 40), 1.03),
  item('maricaWardrobe', 'wardrobe', rect(912, 895, 85, 200), 2.09, true),
  item('maricaBed', 'bed', rect(1100, 935, 130, 180), .55),
];
export type Piece = typeof furniture[number];

// Four standing positions along the front edge of the couch, looking toward the TV.
export const spawns = [197, 250, 303, 356].map((z) => ({ ...p(177, z), yaw: -Math.PI / 2 }));
