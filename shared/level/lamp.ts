// M-109, floor 1: the coloured lamp in the hall. Where it stands, what each of its colours brings out and where those marks lie.
// Pure numbers: the server lays the ways, every screen draws the same marks along them, the bots read them.
import { LAMP } from '../constants.ts';
import { doors, frontDoor, furniture, onStairs, roomAt, walls, type Point, type RoomId } from './apartment.ts';
import { distanceTo } from './motion.ts';
import { hinges } from './swing.ts';

/** As it stands when they come in, and the three it goes through, round and round. */
export const LAMP_COLOURS = ['plain', 'yellow', 'blue', 'red'] as const;
export type LampColour = typeof LAMP_COLOURS[number];
export const after = (colour: LampColour): LampColour => LAMP_COLOURS[LAMP_COLOURS.indexOf(colour) % 3 + 1];

/** On the cube shelf, at its east end: seen from the front door, down the corridor. `y`: the shelf's top. */
export function lampSpot(): Point & { y: number } {
  const { box, height } = furniture.find((f) => f.id === 'cubeShelf')!;
  return { x: box.x + box.w - .16, y: height, z: box.z + box.d / 2 };
}
/** The floor in front of it: every way begins here. */
export function lampFoot(): Point {
  const { box } = furniture.find((f) => f.id === 'cubeShelf')!;
  return { x: box.x + box.w - .2, z: box.z + box.d + .3 };
}
/** The door without a handle: the one its sign is on. */
export const LAMP_DOOR = 'bath';
/** Where the handle belongs, on the hall's side of the leaf. */
export function handlePlace(): Point & { y: number; normal: Point } {
  const h = hinges.get(LAMP_DOOR)!, { box } = doors.find((d) => d.id === LAMP_DOOR)!, far = h.length - .085;
  return { x: h.x + h.along.x * far, y: 1.035, z: box.z + box.d / 2 + .024, normal: { x: 0, z: 1 } };
}
/** The rooms the handle may lie in (Baia 2 has no floor free of its door). */
export const HANDLE_ROOMS = ['sebi', 'living', 'kitchen', 'gaming'] as const satisfies readonly RoomId[];

/** One mark: its middle, the way its face looks (`normal`, y up on a floor), the way its tip points, and which foot or hand. */
export interface Print { x: number; y: number; z: number; normal: [number, number, number]; tip: [number, number, number]; left: boolean }

/** x, z, x, z… in centimetres, as the snapshot has them. */
export const packWay = (way: readonly Point[]) => way.flatMap(({ x, z }) => [Math.round(x * 100), Math.round(z * 100)]);
export function* along(way: readonly number[], step: number, first = step / 2): Generator<Point & { dx: number; dz: number }> {
  let left = first;
  for (let i = 0; i + 3 < way.length; i += 2) {
    const a = { x: way[i] / 100, z: way[i + 1] / 100 }, b = { x: way[i + 2] / 100, z: way[i + 3] / 100 }, long = Math.hypot(b.x - a.x, b.z - a.z);
    if (long < 1e-6) continue;
    const dx = (b.x - a.x) / long, dz = (b.z - a.z) / long;
    for (; left <= long; left += step) yield { x: a.x + dx * left, z: a.z + dz * left, dx, dz };
    left -= long;
  }
}

/** Yellow: hooves on the floor, in pairs of steps. */
export function hoofPrints(way: readonly number[]): Print[] {
  let left = false;
  return [...along(way, .24, .1)].slice(0, LAMP.prints).map(({ x, z, dx, dz }) => {
    left = !left;
    const k = left ? .075 : -.075;
    return { x: x + dz * k, y: .024, z: z - dx * k, normal: [0, 1, 0], tip: [dx, 0, dz], left };
  });
}

/** How far a palm's wall may be from the way, and how high the hands go. */
const REACH = 1.05, HIGH = 1.28;
/** Tall things standing against a wall: no hand behind them. */
const tall = () => furniture.filter((f) => !f.hidden && (f.height ?? 2) > HIGH - .25);
type Near = { walls: readonly (typeof walls)[number][]; doors: readonly (typeof doors)[number][]; things: ReturnType<typeof tall> };
/** The wall `side` of somebody walking (dx, dz) at `at`: the point on it, or none (a doorway, too far, something before it). */
function wallBeside(at: Point, nx: number, nz: number, { walls, doors, things }: Near): Point | undefined {
  const hit = (p: Point) => {
    for (let d = .1; d <= REACH; d += .02) {
      const q = { x: p.x + nx * d, z: p.z + nz * d };
      if (doors.some((door) => distanceTo(q, door.box) < .04) || distanceTo(q, frontDoor) < .04 || things.some((f) => distanceTo(q, f.box) < .02)) return;
      const wall = walls.find((w) => w !== frontDoor && distanceTo(q, w) === 0);
      if (!wall) continue;
      // Its own face, to the millimetre.
      return nx ? { x: nx > 0 ? wall.x : wall.x + wall.w, z: p.z } : { x: p.x, z: nz > 0 ? wall.z : wall.z + wall.d };
    }
  };
  // Flat for the width of a hand.
  const [a, b, c] = [-.11, 0, .11].map((k) => hit({ x: at.x + nz * k, z: at.z + nx * k }));
  return a && b && c && Math.abs(a.x * nx + a.z * nz - b.x * nx - b.z * nz) < .01 && Math.abs(c.x * nx + c.z * nz - b.x * nx - b.z * nz) < .01 ? b : undefined;
}
/** Blue: hands along the walls; where there is no wall to touch, and before what they lead to, on the floor. */
export function palmPrints(way: readonly number[]): Print[] {
  const steps = [...along(way, .46, .2)].slice(0, LAMP.prints), out: Print[] = [];
  // Only what stands along the way: a phone lays them all in one frame.
  const xs = way.filter((_, i) => !(i % 2)).map((v) => v / 100), zs = way.filter((_, i) => i % 2).map((v) => v / 100), far = REACH + .2;
  const by = (b: { x: number; z: number; w: number; d: number }) => b.x < Math.max(...xs) + far && b.x + b.w > Math.min(...xs) - far && b.z < Math.max(...zs) + far && b.z + b.d > Math.min(...zs) - far;
  const near: Near = { walls: walls.filter(by), doors: doors.filter((d) => by(d.box)), things: tall().filter((f) => by(f.box)) };
  let side = 1, left = false;
  steps.forEach(({ x, z, dx, dz }, i) => {
    left = !left;
    const straight = Math.abs(dx) > .92 ? [0, Math.sign(dx)] : Math.abs(dz) > .92 ? [Math.sign(dz), 0] : undefined;
    if (straight && i < steps.length - 2 && roomAt({ x, z }) === 'hall' && !onStairs({ x, z })) {
      for (const k of [side, -side]) {
        // To their left and to their right: a quarter turn from the way they walk.
        const nx = dz * k > .5 ? 1 : dz * k < -.5 ? -1 : 0, nz = nx ? 0 : dx * k > 0 ? -1 : 1, at = wallBeside({ x, z }, nx, nz, near);
        if (!at) continue;
        side = k;
        const slope = left ? .35 : .6, flat = Math.sqrt(1 - slope * slope);
        out.push({ x: at.x - nx * .012, y: HIGH + (left ? .12 : -.06), z: at.z - nz * .012, normal: [-nx, 0, -nz], tip: [dx * flat * (nx ? 0 : 1), slope, dz * flat * (nx ? 1 : 0)], left: k > 0 });
        return;
      }
    }
    const k = left ? .11 : -.11;
    out.push({ x: x + dz * k, y: .024, z: z - dx * k, normal: [0, 1, 0], tip: [dx, 0, dz], left });
  });
  return out;
}
