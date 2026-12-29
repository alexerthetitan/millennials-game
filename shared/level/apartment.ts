// Sebi's apartment, plan v3 (Apartment/plan/apartment-plan-v3.png, 956×1113 px).
// Every number below is a plan pixel, measured with tools/plan/measure.py and tools/plan/walls.py.
// Scale: 66 px per metre (checked against all seven room sizes in the legend, ±2 %).
// Origin: the apartment's top-left outer corner (73, 73) px. World +x points right, +z down the plan.
import { CHARACTERS, type Character } from '../constants.ts';

export type Point = { x: number; z: number };
export type Rect = Point & { w: number; d: number };
export const WALL_HEIGHT = 2.6;
export const PLAN = { pxPerMetre: 66, origin: { x: 73, z: 73 } } as const;
const m = (px: number, origin: number) => Math.round((px - origin) / PLAN.pxPerMetre * 1000) / 1000;
/** Gameplay v2 §6b: the wall between the inner hall and the entrance hall (it holds the mirror) is five times as
 *  thick, about 0.6 m. Nothing gets smaller: everything east of it (entrance hall, kitchen, living room) moves east
 *  by `by` plan pixels, so the flat is half a metre wider. Plan x between `from` and `to` (the east 5 px of that
 *  wall line, which runs the whole depth of the flat) is stretched; the plan image and the numbers below stay as
 *  measured. The loaded model gets the same stretch (model.ts), until the Blender scene is rebuilt this way. */
export const WIDEN = { from: 515, to: 520, by: 32 } as const;
const wide = (px: number) => px + WIDEN.by * Math.min(1, Math.max(0, (px - WIDEN.from) / (WIDEN.to - WIDEN.from)));
/** The same stretch for a world x in metres (the model's vertices, camera mounts). */
export function widen(x: number) {
  return (wide(x * PLAN.pxPerMetre + PLAN.origin.x) - PLAN.origin.x) / PLAN.pxPerMetre;
}
/** The inverse: a game x (metres) back to the plan as measured, the space the Blender scene is built in (M-030). */
export function unwiden(x: number) {
  const px = x * PLAN.pxPerMetre + PLAN.origin.x, end = WIDEN.to + WIDEN.by;
  const plan = px <= WIDEN.from ? px : px >= end ? px - WIDEN.by
    : WIDEN.from + (px - WIDEN.from) * (WIDEN.to - WIDEN.from) / (end - WIDEN.from);
  return (plan - PLAN.origin.x) / PLAN.pxPerMetre;
}
export const p = (x: number, z: number): Point => ({ x: m(wide(x), PLAN.origin.x), z: m(z, PLAN.origin.z) });
/** Box from plan pixel corners [x0, z0) to [x1, z1). */
const box = (x0: number, z0: number, x1: number, z1: number): Rect =>
  ({ ...p(x0, z0), w: Math.round((wide(x1) - wide(x0)) / PLAN.pxPerMetre * 1e6) / 1e6, d: (z1 - z0) / PLAN.pxPerMetre });

/** Furniture that stands across the stretched band keeps its size: it stays or moves as a whole, by its middle.
 *  `straddlers` lists those pieces as they were measured (metres), for the model's same decision. */
export const straddlers: { x: number; z: number; w: number; d: number; moved: boolean }[] = [];
const rigid = (x0: number, z0: number, x1: number, z1: number): Rect => {
  const moved = (x0 + x1) / 2 >= (WIDEN.from + WIDEN.to) / 2;
  const w = (x1 - x0) / PLAN.pxPerMetre, d = (z1 - z0) / PLAN.pxPerMetre;
  straddlers.push({ x: m(x0, PLAN.origin.x), z: m(z0, PLAN.origin.z), w, d, moved });
  return { x: m(x0 + (moved ? WIDEN.by : 0), PLAN.origin.x), z: m(z0, PLAN.origin.z), w, d };
};

/** The red room (act 3) is a copy of Sebi's room that stands `dx` metres east of the flat, far outside it, reached
 *  only through the red door (a teleport). `door`: the hall door that turns red. */
export const RED = { dx: 30, door: 'andrei' } as const;
export const inRed = (at: Point) => at.x >= RED.dx - 1;
export const toRed = <T extends Point>(at: T): T => ({ ...at, x: at.x + RED.dx });
export const fromRed = <T extends Point>(at: T): T => ({ ...at, x: at.x - RED.dx });

/** M-032: the stairwell landing, right outside the front door (metres). Every floor of the climb uses this one landing
 *  and the flat's own coordinates. `w`, `d`: the floor one can walk on; the two flights go off its east side. */
export const LANDING = { x: 7.258, z: 10.318, w: 3, d: 2.98 } as const;
/** In the round's `closed` list: the front door stands open (it is the one door that is shut by default). */
export const FRONT_OPEN = 'front:open';
/** What was torn down or knocked over stays so for the rest of the game (Xer, 26 Dec): in the round's `closed` list from then on, so in
 *  every snapshot and checkpoint after it, for whoever comes in later too (server/room.ts, `fallen`). The other floors' flats have their own.
 *  M-131: Sebi's south balcony curtain, half off its rod: nobody can hide behind it any more. */
export const CURTAIN_TORN = 'sebi:curtain';
/** M-131: the living room's coffee table, kicked into his legs: how far (metres). It stays there. */
export const TABLE_SHOVED = 'living:table', SHOVED = { x: 0, z: .8 } as const;
/** M-145: in the round's `closed` list from the moment the gaming room's bookcase has come down: it lies there for the rest of the game
 *  (in every checkpoint after it, for whoever comes in later), and everybody walks round it. */
export const CASE_DOWN = 'gaming:case';
/** M-169: the fridge, over on its side against the corner bench since chase 11: the floor it lies on, and nothing is in it any more. */
export const FRIDGE_DOWN = 'kitchen:fridge', FRIDGE_LIES = { x: 9.2, z: 4.85, w: 1.75, d: .68 } as const;
/** M-160: the red door is in two since he came through it: its halves hang in the frame, and nobody gets past them. */
export const RED_BROKEN = 'andrei:broken';
/** M-197: his arm has been through the kitchen's door beside this one's neck: the hole stays in it, open or shut (Xer, 29 Dec). */
export const holeOf = (who: Character) => `kitchen:hole:${who}`;
export const FALLEN: readonly string[] = [...CHARACTERS.map(holeOf), CURTAIN_TORN, CASE_DOWN, FRIDGE_DOWN, TABLE_SHOVED, RED_BROKEN];
/** M-048, in the `closed` list a ghost moves with: no door of the flat stops it, shut or open. */
export const NO_DOORS = 'doors:none';
/** M-075: in a list of shut doors: the balcony door's leaf is only a picture (the red room, a copy where it never moves). */
export const NO_BALCONY = 'balcon:none';
/** M-115c: in the round's `closed` list from the end of the scene in which Sebi goes over the kitchen's chair: it lies there for the rest
 *  of the game (in every checkpoint after it, for whoever comes in later). Under the table, where nobody walks: nobody's way changes. */
export const CHAIR_DOWN = 'kitchen:chair';
export const stairPoints = {
  middle: { x: 8.75, z: 11.9 } as Point,
  /** The foot of the flight up: USE here takes everyone up. */
  up: { x: 10.2, z: 11.08 } as Point,
  /** Sebi comes up the other flight: out of sight, and the top of it. */
  below: { x: 12.7, z: 12.55 } as Point,
  top: { x: 9.95, z: 12.55 } as Point,
  /** M-053: the other flight, the one up: he comes down it from floor 23. */
  above: { x: 12.7, z: 11.08 } as Point,
  foot: { x: 9.95, z: 11.08 } as Point,
  /** Where the four stand on arrival, facing the flat's door. */
  arrive: [{ x: 8.1, z: 11.9 }, { x: 8.75, z: 11.9 }, { x: 8.4, z: 12.6 }, { x: 9.1, z: 12.6 }] as Point[],
  /** On the landing of floor 23: in front of its sofa (M-050). */
  arriveTop: [{ x: 8.1, z: 11.5 }, { x: 8.75, z: 11.5 }, { x: 8.4, z: 12.15 }, { x: 9.1, z: 12.15 }] as Point[],
};
export const landingWalls: Rect[] = [
  { x: LANDING.x + 1.1, z: 10.242, w: 2, d: .076 }, { x: LANDING.x - .08, z: LANDING.z, w: .08, d: LANDING.d },
  { x: LANDING.x - .08, z: LANDING.z + LANDING.d, w: LANDING.w + .2, d: .08 }, { x: LANDING.x + LANDING.w, z: LANDING.z, w: .08, d: LANDING.d },
];
/** On the landing or its flights. */
export const onStairs = (at: Point) => at.z >= LANDING.z - .02 && at.x >= LANDING.x && at.x < RED.dx - 1;
/** M-102: the well beside the landing, `x` its near end: two lanes of ten steps (north: up, south: down), a half-landing behind them, where
 *  one turns. `rise`: from a landing to a half-landing; `storey`: from floor to floor. */
export const WELL = { x: LANDING.x + LANDING.w, run: 2.8, half: 1.2, middle: LANDING.z + LANDING.d / 2, rise: 1.7, storey: 3.4 } as const;
/** In the list of shut doors somebody walks with: this lane of the stairs is free (server and phones add it for each player: lanes()). */
export const LANE = { north: 'lane:north', south: 'lane:south' } as const;
/** The well's own walls, solid for players only: outer walls, the railing between the lanes. */
export const wellWalls: Rect[] = [
  { x: WELL.x - .1, z: 10.242, w: WELL.run + WELL.half + .18, d: .076 }, { x: WELL.x, z: LANDING.z + LANDING.d, w: WELL.run + WELL.half + .08, d: .08 },
  { x: WELL.x + WELL.run + WELL.half, z: LANDING.z, w: .08, d: LANDING.d }, { x: WELL.x, z: WELL.middle - .03, w: WELL.run, d: .06 },
];
/** What shuts a lane at its foot. */
export const laneGates = [
  { id: LANE.north, box: { x: WELL.x, z: LANDING.z, w: .08, d: LANDING.d / 2 } }, { id: LANE.south, box: { x: WELL.x, z: WELL.middle, w: .08, d: LANDING.d / 2 } },
] as const;
/** Height of the flights at `at` (Sebi on them): the one down is the southern half of the well, the one up the northern. */
export const stairHeight = (at: Point) => onStairs(at) ? (at.z < LANDING.z + LANDING.d / 2 ? 1 : -1) * Math.min(WELL.rise, Math.max(0, at.x - LANDING.x - LANDING.w) * .62) : 0;
/** The flights' steps (drawn in stairwell.ts). */
export const STEP = { run: .28, rise: .17, count: 10 } as const;
/** M-068: the step a foot stands on, in the same flight (stairHeight is the slope his body goes along). */
export const stepHeight = (at: Point) => {
  const past = at.x - LANDING.x - LANDING.w, step = Math.floor(past / STEP.run) + 1;
  if (past <= 0 || !onStairs(at)) return 0;
  return step <= STEP.count ? Math.sign(stairHeight(at)) * STEP.rise * step : stairHeight(at);
};

// Areas run to the middle of the walls, so a doorway belongs to one side or the other.
// The balcony (closed, glazed) is part of Sebi's room; both halls are one room, 'hall'.
export const rooms = [
  { id: 'living', areas: [box(517, 75, 828, 385)], switch: p(591, 380), color: '#3f6fa8' },
  { id: 'kitchen', areas: [box(597, 386, 882, 548)], switch: p(603, 517), color: '#7fb5a6' },
  { id: 'bath', areas: [box(396, 143, 517, 318)], switch: p(427, 312), color: '#8cc4d6' },
  { id: 'sebi', areas: [box(75, 102, 391, 399)], switch: p(387, 326), color: '#b9a7d8' },
  { id: 'andrei', areas: [box(191, 409, 420, 645)], switch: p(414, 516), color: '#c9a48f' },
  { id: 'gaming', areas: [box(191, 645, 420, 875)], switch: p(414, 750), color: '#9db4d8' },
  { id: 'bath2', areas: [box(420, 751, 518, 875)], switch: p(500, 756), color: '#a9cfd6' },
  { id: 'hall', areas: [box(398, 318, 517, 386), box(420, 386, 596, 751)], switch: p(591, 735), color: '#d8c39a' },
] as const;
export type RoomId = typeof rooms[number]['id'];

export function roomAt({ x, z }: Point): RoomId {
  // The red room takes Andrei's place: his door leads there, his camera shows it.
  if (x >= RED.dx - 1) return RED.door;
  // M-032: so does the landing (his camera shows the stairwell during the climb).
  if (onStairs({ x, z })) return RED.door;
  return rooms.find((room) => room.areas.some((r) =>
    x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d))?.id ?? 'hall';
}

// The plan draws a wall between the hall and the nook in front of Sebi's door (416-425 × 323-386);
// video 2 walks straight through it, so the nook is open to the hall here.
/** The front door: a wall for movement until the stairwell opens (M-032: FRONT_OPEN in the round's `closed` list). The
 *  Blender shell draws it. */
export const frontDoor = box(529, 749, 583, 754);
export const walls = [
  // Sebi's room and the closed balcony
  box(73, 100, 394, 105), box(73, 105, 78, 401), box(73, 396, 394, 401),
  box(130, 105, 139, 168), box(130, 231, 139, 396),
  box(389, 105, 394, 332), box(389, 386, 394, 401),
  // Bath
  box(394, 141, 520, 146), box(394, 146, 398, 332), box(394, 314, 434, 323), box(489, 314, 520, 322),
  // Living room
  box(515, 73, 831, 78), box(515, 78, 520, 386), box(826, 78, 831, 382),
  // Not on the plan (Xer, living-room photos): the white pilaster in the corner between the window wall and the
  // TV wall, with the heating riser pipe in front of it (pipe drawn by tools/blender/shell.py, no collider).
  box(801, 364, 826, 382),
  // The glass door is 42 px (0.64 m) on the plan; widened to a real 0.8 m door, centred on the plan's.
  box(520, 382, 537, 389), box(590, 382, 831, 389),
  // Kitchen
  box(829, 386, 883, 389), box(880, 389, 883, 550), box(593, 545, 883, 550),
  box(593, 389, 601, 454), box(593, 509, 601, 545),
  // Halls: nook under Sebi's door, the entrance hall and its dividing wall
  box(398, 382, 416, 387), box(593, 550, 598, 754), box(520, 749, 529, 754), box(583, 749, 598, 754),
  box(511, 486, 520, 754),
  // Andrei and the gaming room
  box(189, 401, 425, 418), box(189, 418, 194, 877), box(189, 642, 425, 648), box(189, 872, 421, 877),
  box(416, 387, 425, 454), box(416, 509, 425, 685), box(416, 741, 425, 754),
  // Bath 2 (filmed in video 3, plan v3.5)
  box(416, 754, 421, 872), box(416, 749, 440, 754), box(495, 749, 520, 754), box(515, 754, 520, 877),
  box(421, 872, 520, 877),
  frontDoor,
];

/** The way from Sebi's room to its closed balcony. */
export const balconyDoorway = box(130, 168, 139, 231);
/** M-075: the balcony's door. The one id in `doors` that is no room: Sebi's room is on both sides of it. */
export const BALCONY = 'balcon';
// Door id = the room it leads into (but BALCONY). The hall sees every door; a room only its own.
export const doors = [
  { id: 'living', box: box(537, 382, 590, 389), glass: true },
  { id: 'kitchen', box: box(593, 454, 601, 509), glass: false },
  { id: 'bath', box: box(434, 314, 489, 322), glass: false }, // solid wood (Xer, 2026-12-26); the model's pane goes in woodDoor (model.ts)
  { id: 'sebi', box: box(389, 332, 394, 386), glass: false },
  { id: 'andrei', box: box(416, 454, 425, 509), glass: false },
  { id: 'gaming', box: box(416, 685, 425, 741), glass: false },
  { id: 'bath2', box: box(440, 749, 495, 754), glass: false },
  { id: BALCONY, box: balconyDoorway, glass: true },
] as const;

/** Glazing for the look and the daylight bake. `sill`/`top` in metres above the floor. */
export const windows = [
  { room: 'living', box: box(826, 160, 831, 300), sill: .85, top: 2.3 },
  { room: 'kitchen', box: box(880, 420, 883, 520), sill: 1.0, top: 2.3 },
  { room: 'sebi', box: box(73, 115, 78, 385), sill: .9, top: 2.4 },
  { room: 'andrei', box: box(189, 440, 194, 600), sill: .85, top: 2.3 },
  { room: 'gaming', box: box(189, 690, 194, 850), sill: .85, top: 2.3 },
] as const;

/** M-100: the television and all that was placed with it (Proprietara's radio, the frost on the drawers, the bare wall) stand
 *  round a line this far from the middle of the TV unit. */
export const TV_OFF = -15.5 / 66;
type Kind = 'wardrobe' | 'sofa' | 'table' | 'tv' | 'rug' | 'counter' | 'chair' | 'washer' | 'tub' | 'sink'
  | 'toilet' | 'bed' | 'thermostat' | 'desk' | 'fridge' | 'bench' | 'shelf' | 'bookcase' | 'plant' | 'dresser'
  | 'crate' | 'dryer' | 'cabinet' | 'shower' | 'boxes' | 'vacuum' | 'bin' | 'nightstand' | 'column' | 'rack';
function item(id: string, kind: Kind, r: Rect, height: number) {
  // `hidden`: taken out of the flat by the F2 layout editor (shared/level/layout.ts): no collider, no hiding spot.
  return { id, kind, box: r, height, solid: kind !== 'rug' && kind !== 'thermostat', hidden: false };
}

export const furniture = [
  // Living room (sofa folded, as in the renders)
  item('livingDesk', 'desk', box(523, 81, 617, 121), .75),
  item('livingSofa', 'sofa', box(631, 81, 780, 141), .85),
  item('livingWardrobe', 'wardrobe', box(788, 81, 825, 121), 2.0),
  item('livingRug', 'rug', box(632, 156, 780, 264), .015),
  item('coffeeTable', 'table', box(673, 183, 740, 223), .45),
  item('livingTvUnit', 'tv', box(642, 356, 799, 382), .5), // M-100: from where the furniture starts (it stood .47 m further west)
  // Kitchen
  item('fridge', 'fridge', box(601, 390, 648, 440), 1.75),
  item('cornerBench', 'bench', box(747, 390, 879, 423), .45),
  item('cornerBenchSide', 'bench', box(836, 423, 872, 498), .45), // stops at the radiator under the window
  item('kitchenTable', 'table', box(754, 428, 828, 478), .75),
  item('kitchenStoolWest', 'chair', box(717, 438, 746, 468), .45),
  item('kitchenStoolSouth', 'chair', box(778, 482, 807, 508), .45),
  // M-030 step 9 (Xer): a second black chair, the same as kitchenStoolWest, at the table's free west end facing it:
  // the black one's measured spot (apartment-layout.json moved that one to the table's north-west corner). Any
  // closer to the wall and the lecture spot (landmarks.lecture.player) would stand in it.
  item('kitchenStoolWest2', 'chair', box(717, 438, 746, 468), .45),
  item('kitchenBins', 'bin', box(602, 515, 624, 545), .45),
  item('kitchenCounter', 'counter', box(625, 513, 879, 545), .9),
  // Halls (the cube shelf sits 10 px left of the plan so the glass door keeps a 0.68 m way through)
  item('cubeShelf', 'shelf', rigid(486, 395, 545, 419), .8),
  item('washingMachine', 'washer', box(475, 326, 508, 362), .85),
  item('builtInWardrobe', 'wardrobe', box(482, 659, 511, 733), 2.4),
  item('shoeRack', 'rack', box(530, 600, 552, 640), .5),
  item('shoeCabinet', 'cabinet', box(520, 664, 539, 739), 1.0),
  // M-030 step 9 (Xer): a second shoe cabinet, the same, on the divider wall north of the shoe rack (the rack stands
  // between the two in apartment-layout.json; it is moved off this spot there).
  item('shoeCabinet2', 'cabinet', box(520, 547, 539, 622), 1.0),
  // Bath
  item('bathtub', 'tub', box(401, 146, 512, 192), .55),
  // Against the east wall (the plan draws them 10 cm off it; the renders and the room model have them on the wall).
  item('bathSink', 'sink', box(481, 224, 514, 253), .85),
  item('bathToilet', 'toilet', box(481, 271, 514, 311), .78),
  // Sebi's room (the thermostat stays here, on the wall left of his door)
  item('sebiShelf', 'shelf', box(139, 105, 168, 134), 1.8),
  item('sebiBed', 'bed', box(210, 105, 318, 240), .55),
  item('sebiPlant', 'plant', box(139, 319, 172, 352), 1.1),
  item('sebiDresser', 'dresser', box(176, 367, 325, 396), .8),
  item('sebiNightstand', 'nightstand', box(322, 108, 350, 136), .5),
  // The closed balcony (inventory, 2026-12-18): stacked boxes at the south end, the yellow vacuum at the north end.
  item('balconyBoxes', 'boxes', box(80, 318, 126, 392), 1.15),
  item('balconyVacuum', 'vacuum', box(84, 110, 112, 140), .35),
  item('thermostat', 'thermostat', box(385, 283, 389, 298), .12),
  // Andrei's room (red door)
  item('andreiOpenWardrobe', 'shelf', box(231, 418, 352, 454), 1.9),
  item('andreiBrickColumn', 'column', box(352, 418, 380, 454), 2.6),
  item('andreiCrate', 'crate', box(397, 418, 416, 454), .5),
  item('clothesDryer', 'dryer', box(194, 503, 226, 570), 1.0),
  item('andreiRug', 'rug', box(258, 482, 352, 563), .015),
  item('andreiChair', 'chair', box(363, 567, 393, 597), .9),
  item('andreiBed', 'bed', box(203, 584, 338, 641), .5),
  item('andreiDesk', 'desk', box(343, 605, 413, 641), .75),
  // Gaming room
  item('gamingWardrobe', 'wardrobe', box(197, 649, 264, 688), 2.1),
  item('gamingBookcase', 'bookcase', box(271, 649, 352, 675), 1.9),
  item('gamingBed', 'bed', box(203, 812, 328, 872), .5), // clear of the radiator under the window
  item('gamingChair', 'chair', box(333, 812, 366, 845), .9),
  item('gamingDesk', 'desk', box(377, 788, 416, 872), .75),
  // Bath 2 (plan v3.5, video 3): WC on the east wall by the door, open shower tray in the SE corner,
  // sink on a blue vanity in the SW corner.
  item('bath2Toilet', 'toilet', box(483, 787, 515, 820), .78),
  item('bath2Shower', 'shower', box(459, 821, 515, 872), .15),
  item('bath2Sink', 'sink', box(421, 838, 457, 872), .85),
];
export type Piece = typeof furniture[number];
/** M-026: one radiator per room, the core of the round (USE turns its valve open, Sebi closes it). `box`: its
 *  footprint against the wall (not solid). `shell`: the Blender shell already draws it (the panel radiator under each
 *  window, tools/blender/shell.py); the other three (towel rails in both bathrooms, a panel in the hall) are drawn
 *  by world.ts. `normal`: the way its front faces, into the room. `reach`: further than HEAT.reach where furniture
 *  keeps players away from it (the kitchen's is behind the kitchen furniture: the nearest floor a player
 *  can walk to is 1.65 m off). */
export const heaters = [
  { room: 'living', box: box(819, 174, 824, 286), shell: true, normal: { x: -1, z: 0 } },
  { room: 'kitchen', box: box(873, 430, 878, 510), shell: true, normal: { x: -1, z: 0 }, reach: 1.9 },
  { room: 'sebi', box: box(80, 142, 85, 358), shell: true, normal: { x: 1, z: 0 } },
  { room: 'andrei', box: box(196, 456, 201, 584), shell: true, normal: { x: 1, z: 0 } },
  { room: 'gaming', box: box(196, 706, 201, 834), shell: true, normal: { x: 1, z: 0 } },
  { room: 'bath', box: box(398, 215, 403, 265), shell: false, normal: { x: 1, z: 0 } },
  { room: 'bath2', box: box(421, 772, 426, 818), shell: false, normal: { x: 1, z: 0 } },
  { room: 'hall', box: box(588, 595, 593, 665), shell: false, normal: { x: -1, z: 0 } },
] as const satisfies readonly { room: RoomId; box: Rect; shell: boolean; normal: Point; reach?: number }[];
export type Heater = typeof heaters[number];
/** Rooms with a radiator that a ghost can knock on (every room since M-026). */
export const radiators: readonly RoomId[] = heaters.map((h) => h.room);

/** M-026: where the thermostat can hang, one wall spot per room, 1.45 m up, near the light switch but not over a
 *  door or behind tall furniture. Sebi's room is its own wall mount (the model's thermostat); in acts 2–3 he moves
 *  it to another room after every switch-off. `normal`: the way the wall faces, into the room. */
export const mounts: Record<RoomId, { box: Rect; normal: Point }> = {
  sebi: { box: box(385, 283, 389, 298), normal: { x: -1, z: 0 } },
  // On the bare wall beside the door, where the TV's camera has it too: over the TV unit the long shelf with the books covered it (Xer's playtest, 28 Dec).
  living: { box: { x: 7.258, z: 3, w: .03, d: .212 }, normal: { x: 1, z: 0 } },
  kitchen: { box: box(655, 389, 669, 391), normal: { x: 0, z: 1 } },
  bath: { box: box(403, 312, 417, 314), normal: { x: 0, z: -1 } },
  andrei: { box: box(414, 533, 416, 547), normal: { x: -1, z: 0 } },
  gaming: { box: box(414, 765, 416, 779), normal: { x: -1, z: 0 } },
  bath2: { box: box(513, 765, 515, 779), normal: { x: -1, z: 0 } },
  // M-191: on the bare wall between Andrei's door and the gaming room's, where the race through the hall begins.
  hall: { box: { x: 5.32, z: 8.1, w: .03, d: .212 }, normal: { x: 1, z: 0 } },
};
/** The middle of a mount, on the wall face. */
export const mountPoint = (room: RoomId): Point => {
  const { box: b } = mounts[room];
  return { x: b.x + b.w / 2, z: b.z + b.d / 2 };
};
/** Sinks and showers whose water can be left running (a lure). */
export const taps = furniture.filter((piece) => ['bathSink', 'bathtub', 'bath2Sink', 'bath2Shower'].includes(piece.id));
/** Sebi's clothes are taken from his dresser. */
export const CLOTHES_FROM = 'sebiDresser';
/** M-092: the middle of his TV's screen (tools/rooms/sebi/build.py: on that dresser). */
export const SEBI_SCREEN = { x: 2.74, z: 4.71 } as const;
/** M-121: the middle of the living room's, on its unit, wherever the layout has that. */
export const livingScreen = (): Point => { const { box } = furniture.find((piece) => piece.id === 'livingTvUnit')!; return { x: box.x + box.w / 2 - .05, z: box.z + .1 }; };

// Four players stand on the green rug between the folded sofa and the coffee table, facing the TV.
export const spawns = [650, 690, 730, 770].map((x) => ({ ...p(x, 160), yaw: Math.PI }));

/** Named spots the server and tests use instead of raw coordinates. */
export const landmarks = {
  /** Sebi at the foot of his bed watching anime on the dresser TV. */
  anime: { ...p(263, 262), yaw: Math.PI },
  /** Where Sebi stands to reach the thermostat. */
  thermostat: p(370, 291),
  /** The hallway point just outside Sebi's door where an ear eject ends. */
  ejectDrop: p(488, 376),
  cooking: { ...p(690, 498), yaw: Math.PI },
  clothes: { ...p(466, 705), yaw: -Math.PI / 2 },
  mirror: { ...p(548, 520), yaw: Math.PI / 2 },
  /** Straightening the LIVE LAUGH LOVE letters on the kitchen's north wall. */
  letters: { ...p(697, 418), yaw: 0 },
  /** Reading the gas bill at the kitchen table. */
  bill: { ...p(735, 493), yaw: -Math.PI / 2 },
  /** Opening a window to air the flat out. */
  // West of the south stool: the pocket between that stool and the bench, right under the window, is closed in.
  airKitchen: { ...p(764, 494), yaw: -Math.PI / 2 },
  airLiving: { ...p(806, 230), yaw: -Math.PI / 2 },
  /** Every lecture happens in the kitchen: Sebi by the fridge, the player in front of him. */
  lecture: { sebi: { ...p(672, 453), yaw: -Math.PI / 2 }, player: { ...p(700, 453), yaw: Math.PI / 2 } },
  /** Where he stops to look around in each room when he has no routine (act 3). */
  patrol: {
    living: p(700, 300), kitchen: p(690, 470), hall: p(490, 560), bath: p(440, 250), bath2: p(456, 800),
    sebi: p(300, 300), andrei: p(300, 520), gaming: p(300, 750),
  },
} as const;

/** The rooms on both sides of each door: door leaves are not baked, they take the light of those rooms. */
export const DOOR_ROOMS = new Map<string, readonly RoomId[]>(doors.map(({ id, box }) => {
  const vertical = box.w < box.d;
  const a = vertical ? { x: box.x - .1, z: box.z + box.d / 2 } : { x: box.x + box.w / 2, z: box.z - .1 };
  const b = vertical ? { x: box.x + box.w + .1, z: box.z + box.d / 2 } : { x: box.x + box.w / 2, z: box.z + box.d + .1 };
  return [id, [roomAt(a), roomAt(b)]] as const;
}));
