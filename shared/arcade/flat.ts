// M-125: the flat of Marică's retro game: Sebi's own, from the same walls and furniture as the real one (level/apartment.ts),
// so whoever plays it learns the way round, and a layout that moves a piece moves it here too.
import { doors, furniture, heaters, rooms, walls, type Point, type Rect, type RoomId } from '../level/apartment.ts';

/** The picture, in its own pixels; pages show it enlarged without smoothing. */
export const W = 384, H = 216;
/** Pixels a metre, and where the flat's corner lies. */
export const S = 16.4, OX = 88, OY = 11;
export const px = (at: Point) => ({ x: Math.round(OX + at.x * S), y: Math.round(OY + at.z * S) });
export const area = (r: Rect) => {
  const x = Math.round(OX + r.x * S), y = Math.round(OY + r.z * S);
  return { x, y, w: Math.max(1, Math.round(OX + (r.x + r.w) * S) - x), h: Math.max(1, Math.round(OY + (r.z + r.d) * S) - y) };
};
export const middle = (r: Rect): Point => ({ x: r.x + r.w / 2, z: r.z + r.d / 2 });
export const piece = (id: string) => furniture.find((it) => it.id === id)!;

/** The room a point of the floor is in; none outside the flat. */
export const roomOf = (at: Point): RoomId | undefined => rooms.find((room) => room.areas.some((r) => at.x >= r.x && at.x < r.x + r.w && at.z >= r.z && at.z < r.z + r.d))?.id;

export const CELL = .2;
const COLS = Math.ceil(13 / CELL), ROWS = Math.ceil(12.4 / CELL), BODY = .17;
export interface Ground {
  free(at: Point): boolean;
  /** Nothing tall between them. */
  sees(a: Point, b: Point): boolean;
  /** The next point on the shortest way, and how long that way is. */
  way(from: Point, to: Point): { next: Point; far: number } | undefined;
}
/** Where one can walk. All its doors stand open. */
export function ground(): Ground {
  const inside = (r: Rect, at: Point, by: number) => at.x > r.x - by && at.x < r.x + r.w + by && at.z > r.z - by && at.z < r.z + r.d + by;
  const solid = [...walls, ...furniture.filter((it) => it.solid && !it.hidden).map((it) => it.box)];
  const free = (at: Point) => (!!roomOf(at) || doors.some((door) => inside(door.box, at, .05))) && !solid.some((r) => inside(r, at, BODY));
  const open = Array.from({ length: COLS * ROWS }, (_, i) => free({ x: (i % COLS + .5) * CELL, z: (Math.floor(i / COLS) + .5) * CELL }));
  const cell = (at: Point) => {
    const c = Math.floor(at.x / CELL), r = Math.floor(at.z / CELL);
    let best = -1, far = Infinity;
    for (let y = r - 4; y <= r + 4; y++) for (let x = c - 4; x <= c + 4; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS || !open[y * COLS + x]) continue;
      const d = Math.hypot((x + .5) * CELL - at.x, (y + .5) * CELL - at.z);
      if (d < far) { far = d; best = y * COLS + x; }
    }
    return best;
  };
  const flows = new Map<number, Float32Array>();
  /** How far every cell is from this one. */
  function flow(goal: number) {
    let far = flows.get(goal);
    if (far) return far;
    far = new Float32Array(COLS * ROWS).fill(Infinity);
    far[goal] = 0;
    const next = [goal];
    for (let i = 0; i < next.length; i++) {
      const at = next[i], c = at % COLS;
      for (const to of [at - COLS, at + COLS, c ? at - 1 : -1, c < COLS - 1 ? at + 1 : -1]) if (to >= 0 && to < open.length && open[to] && far[to] === Infinity) { far[to] = far[at] + CELL; next.push(to); }
    }
    flows.set(goal, far);
    return far;
  }
  return {
    free,
    sees(a, b) {
      const far = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(far / .1);
      for (let i = 1; i < n; i++) { const at = { x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }; if (walls.some((r) => inside(r, at, 0))) return false; }
      return true;
    },
    way(from, to) {
      const goal = cell(to), start = cell(from);
      if (goal < 0 || start < 0) return undefined;
      const far = flow(goal);
      if (far[start] === Infinity) return undefined;
      // A few cells ahead, as long as the straight line there is free.
      let at = start, next = start;
      for (let i = 0; i < 6 && at !== goal; i++) {
        const c = at % COLS;
        const best = [at - COLS, at + COLS, c ? at - 1 : -1, c < COLS - 1 ? at + 1 : -1].filter((k) => k >= 0 && k < open.length && open[k]).sort((a, b) => far[a] - far[b])[0];
        const point = { x: (best % COLS + .5) * CELL, z: (Math.floor(best / COLS) + .5) * CELL };
        let clear = true;
        for (let k = 1; k <= 8 && clear; k++) clear = free({ x: from.x + (point.x - from.x) * k / 8, z: from.z + (point.z - from.z) * k / 8 });
        at = best;
        if (clear || !i) next = best;
      }
      return { next: { x: (next % COLS + .5) * CELL, z: (Math.floor(next / COLS) + .5) * CELL }, far: far[start] };
    },
  };
}

/** What a small Marică can crawl under. */
export const beds = () => furniture.filter((it) => it.kind === 'bed' && !it.hidden);
export { heaters };
