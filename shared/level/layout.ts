// M-025 step 0: the furniture layout Xer arranges with the TV's F2 editor (dev only, host/editor.ts), saved to
// public/levels/apartment-layout.json. The server reads that file at start (and again when it changes) and sends it to
// every page; each page applies it before it builds the flat. No file, or an empty one: the flat as measured in
// apartment.ts, untouched.
//
// SPACE: every position is in GAME WORLD METRES, the space apartment.ts p()/box() produce, i.e. AFTER the hall
// widening (WIDEN): x east, z south, origin at the plan's outer top-left corner (plan pixel 73, 73). `x`/`z` is the
// centre of the piece's footprint; `rot` is degrees about the vertical, counter-clockwise seen from above, relative
// to the piece as modelled. `from` is where that centre was when the piece was moved: a later Blender rebuild or
// re-bake that already places the piece at `x`/`z` is recognised (its centre is no longer at `from`) and the move is
// not applied a second time.
import { furniture, type Point, type Rect } from './apartment.ts';

export interface LayoutPiece {
  /** A gameplay furniture id (apartment.ts `furniture`, e.g. 'livingSofa'), or a model node name for a piece of
   *  decor that has no collider (e.g. 'living__decor__display_cabinet'). */
  id: string;
  x: number;
  z: number;
  /** Degrees, counter-clockwise seen from above. */
  rot: number;
  hidden?: boolean;
  from: Point;
}
export interface Layout {
  version: 1;
  /** Free text that names the coordinate space (see the top of this file), so the file explains itself. */
  space: string;
  pieces: LayoutPiece[];
}
export const LAYOUT_SPACE = 'game world metres after WIDEN (apartment.ts p()), x east, z south, origin plan px (73,73); '
  + 'x/z = footprint centre, rot = degrees counter-clockwise from above, from = centre before the move';
export const LAYOUT_FILE = 'public/levels/apartment-layout.json';

/** Furniture the editor will not move: the thermostat hangs on a wall; Sebi's dresser, nightstand and shelf carry
 *  red-room clues (the ice, the clock, the bonsai) that stand at fixed points in red.ts; the
 *  climb's padlock (stairs.ts) needs its cupboard in the hall (M-042). */
export const LOCKED: ReadonlySet<string> = new Set(['thermostat', 'sebiDresser', 'sebiNightstand', 'sebiShelf', 'shoeCabinet2']);

/** A centre is "the same place" within this many metres (the `from` check). */
const SAME = .05;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** The layout from untrusted JSON (a file, a socket message, a POST), or undefined when it is not one. Pieces with
 *  bad numbers are dropped, positions far outside the flat are refused. */
export function parseLayout(value: unknown): Layout | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as { version?: unknown; pieces?: unknown };
  if (raw.version !== 1 || !Array.isArray(raw.pieces)) return undefined;
  const pieces: LayoutPiece[] = [];
  const seen = new Set<string>();
  for (const entry of raw.pieces as unknown[]) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const from = e.from as Record<string, unknown> | undefined;
    if (typeof e.id !== 'string' || !/^[A-Za-z0-9_]{1,80}$/.test(e.id) || seen.has(e.id)) continue;
    if (!finite(e.x) || !finite(e.z) || !finite(e.rot) || !from || !finite(from.x) || !finite(from.z)) continue;
    if ([e.x, e.z, from.x, from.z].some((n) => (n as number) < -2 || (n as number) > 20)) continue;
    if (LOCKED.has(e.id)) continue;
    seen.add(e.id);
    pieces.push({ id: e.id, x: e.x, z: e.z, rot: ((e.rot % 360) + 360) % 360, from: { x: from.x, z: from.z },
      ...(e.hidden === true ? { hidden: true } : {}) });
  }
  return { version: 1, space: LAYOUT_SPACE, pieces };
}

/** The footprint a box gets when its piece turns by `rot` degrees about its centre and that centre moves to `to`:
 *  the axis-aligned box around the turned rectangle (a collider is always axis-aligned; at 90° steps it is exact,
 *  in between a little larger than the piece). */
export function placedBox(box: Rect, to: Point, rot: number): Rect {
  const a = rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const w = Math.round((box.w * c + box.d * s) * 1e6) / 1e6, d = Math.round((box.w * s + box.d * c) * 1e6) / 1e6;
  return { x: Math.round((to.x - w / 2) * 1e6) / 1e6, z: Math.round((to.z - d / 2) * 1e6) / 1e6, w, d };
}
export const centreOf = (box: Rect): Point => ({ x: box.x + box.w / 2, z: box.z + box.d / 2 });

/** Whether a move still has to be applied to something whose centre is at `now`: no when it already stands at the
 *  target and not at `from` (a rebuilt model or updated apartment.ts already has it there). */
export function pending(piece: LayoutPiece, now: Point) {
  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z) <= SAME;
  return !(near(now, piece) && !near(now, piece.from));
}

// As measured, before any layout: every apply starts from these.
const defaults = new Map(furniture.map((piece) => [piece.id, { ...piece.box }]));
const listeners: (() => void)[] = [];
let current: Layout | undefined;
let currentJson = 'null';

/** Modules with data built from the furniture (colliders, sight lines, Sebi's grid, hiding spots) register here to
 *  rebuild it when a layout is applied. */
export function onLayout(rebuild: () => void) {
  listeners.push(rebuild);
  /** Stop listening (per-round state, M-027). */
  return () => { const i = listeners.indexOf(rebuild); if (i >= 0) listeners.splice(i, 1); };
}
/** The layout in force (undefined: the flat as measured). */
export function currentLayout() {
  return current;
}
/** The furniture box as measured in apartment.ts (before any layout). */
export function defaultBox(id: string): Rect | undefined {
  const box = defaults.get(id);
  return box && { ...box };
}

/** Make `layout` the flat's furniture: every piece back to its measured box first, then each listed one moved,
 *  turned or hidden. Returns false (and changes nothing) when it is the layout already in force. */
export function useLayout(layout: Layout | null | undefined): boolean {
  const json = JSON.stringify(layout?.pieces.length ? layout.pieces : null);
  if (json === currentJson) return false;
  currentJson = json;
  current = layout?.pieces.length ? layout : undefined;
  const byId = new Map((current?.pieces ?? []).map((piece) => [piece.id, piece]));
  for (const piece of furniture) {
    const box = defaults.get(piece.id)!;
    const entry = LOCKED.has(piece.id) ? undefined : byId.get(piece.id);
    const placed = entry && pending(entry, centreOf(box)) ? placedBox(box, entry, entry.rot) : box;
    Object.assign(piece.box, placed);
    piece.hidden = !!entry?.hidden;
  }
  for (const rebuild of listeners) rebuild();
  return true;
}
