// M-195: the drawings the Proprietara's grandchild left all over the block. Each shows one step of its floor's puzzle, never the whole
// trick. Pure data: where each one is; the server knows nothing of who looks at one.
import { furniture, onStairs, roomAt, type Point, type RoomId } from './apartment.ts';
import { throughWall } from './motion.ts';
import { TOP } from './stairs.ts';

/** In the order of the small ones in shared/papers/all.webp (tools/papers/page.js). */
export const PAPER_IDS = ['yellow', 'blue', 'red', 'aerial', 'alone', 'laugh', 'torch', 'dots', 'wrong', 'holds'] as const;
export type PaperId = typeof PAPER_IDS[number];
/** Its size, metres; from how near USE looks at it, and from how far away it is put back by itself. */
export const PAPER = { w: .3, h: .225, reach: 1.15, leave: 1.5 } as const;
/** `normal`: the way it faces; `lean`: how far its top is tipped back, radians; `turn`: how crooked it hangs or stands. `y`: its middle. */
export interface PaperPlace extends Point { id: PaperId; room: RoomId; y: number; normal: Point; lean: number; turn: number }

type Lies = { floor: number; turn: number } & (
  /** Taped to a wall. */
  | { room: RoomId; x: number; z: number; y: number; normal: Point }
  /** Standing on a piece of furniture against the wall behind it, `t` of the way along it. */
  | { on: string; t: number; normal: Point });
const EAST = { x: 1, z: 0 }, SOUTH = { x: 0, z: 1 }, WEST = { x: -1, z: 0 }, LEAN = .2;
const LIES: Record<PaperId, Lies> = {
  yellow: { floor: 1, on: 'shoeCabinet', t: .22, normal: EAST, turn: .04 },
  blue: { floor: 1, room: 'hall', x: 5.345, z: 4.95, y: 1.4, normal: EAST, turn: -.05 },
  // Not by the lamp itself: USE has to find that one.
  red: { floor: 1, room: 'hall', x: 8.35, z: 7.6, y: 1.4, normal: WEST, turn: .03 },
  aerial: { floor: 2, on: 'shoeCabinet2', t: .22, normal: EAST, turn: -.04 },
  alone: { floor: 2, on: 'livingDesk', t: .3, normal: SOUTH, turn: .05 },
  laugh: { floor: 2, room: 'hall', x: 6.99, z: 4.75, y: 1.4, normal: SOUTH, turn: -.03 },
  torch: { floor: 3, on: 'shoeCabinet', t: .22, normal: EAST, turn: .05 },
  dots: { floor: 3, on: 'shoeCabinet2', t: .22, normal: EAST, turn: -.04 },
  wrong: { floor: TOP, on: 'shoeCabinet2', t: .22, normal: EAST, turn: .03 },
  holds: { floor: TOP, room: 'hall', x: 8.35, z: 7.6, y: 1.4, normal: WEST, turn: -.04 },
};

function place(id: PaperId): PaperPlace | undefined {
  const it = LIES[id], { normal, turn } = it;
  if ('room' in it) return { id, room: it.room, x: it.x + normal.x * .008, y: it.y, z: it.z + normal.z * .008, normal, lean: 0, turn };
  const piece = furniture.find((f) => f.id === it.on);
  if (!piece) return undefined;
  const { x, z, w, d } = piece.box, back = PAPER.h / 2 * Math.sin(LEAN) + .012;
  const at = normal.x ? { x: x + back, z: z + d * it.t } : { x: x + w * it.t, z: z + back };
  return { id, room: roomAt({ x: x + w / 2 + normal.x * w, z: z + d / 2 + normal.z * d }), ...at, y: piece.height + PAPER.h / 2 * Math.cos(LEAN) + .012, normal, lean: LEAN, turn };
}
/** The ones of floor `floor` of the climb, where the furniture is now. */
export const papersOn = (floor: number | undefined) => floor === undefined ? [] : PAPER_IDS.filter((id) => LIES[id].floor === floor).flatMap((id) => place(id) ?? []);
/** Can somebody at `at` look at it? */
export const legible = (at: Point, paper: PaperPlace, reach: number = PAPER.reach) => !onStairs(at) && roomAt(at) === paper.room && Math.hypot(paper.x - at.x, paper.z - at.z) <= reach
  && !throughWall(at, { x: paper.x + paper.normal.x * .05, z: paper.z + paper.normal.z * .05, w: 0, d: 0 });
