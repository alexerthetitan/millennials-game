// M-051's cold sign, drawn again (M-087): frost that grows in from the edges of each front, and a cold light that comes out
// of the gaps between them and falls on the floor. Everything stays on the furniture: no sheet hangs in front of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Floor } from './level/stairs.ts';
import { canvas } from './redroom.ts';

export interface Rect { x: number; y: number; w: number; h: number }
/** All in metres on the front the sign is on (level/hideouts.ts): x to the right of its middle as somebody in front of it
 *  sees it, y up from the floor. `out`: how far before that front the ice lies; `deep`: how far it grows in. */
export interface Cold { fronts: Rect[]; gaps: Rect[]; floor: { x: number; w: number; d: number }; out: number; deep?: number }

/** Ice on one front of `w` by `h` metres. */
export function frost(w: number, h: number, deep = .07) {
  const k = h > 1 ? 400 : 660, W = Math.round(w * k), H = Math.round(h * k), deepest = Math.min(deep, h * .36) * k;
  const map = canvas(W, H, (g) => {
  let seed = 11; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // A bloom along each edge, a pixel at a time: thick at the rim, gone where the ferns end.
  const D = Math.round(deepest * .8);
  for (let i = 0; i < D; i++) {
    const f = i / D;
    g.fillStyle = `rgba(193,230,255,${(f < .35 ? .62 - 1.2 * f : .2 * (1 - f) / .65).toFixed(3)})`;
    g.fillRect(0, i, W, 1); g.fillRect(0, H - 1 - i, W, 1); g.fillRect(i, 0, 1, H); g.fillRect(W - 1 - i, 0, 1, H);
  }
  // Ferns: a stem inwards from the edge, with side twigs.
  const round = 2 * (W + H), n = Math.round(round / 5);
  for (let i = 0; i < n; i++) {
    const s = random() * round, side = s < W ? 0 : s < 2 * W ? 1 : s < 2 * W + H ? 2 : 3, a = side < 2 ? s % W : (s - 2 * W) % H;
    let x = side < 2 ? a : side === 2 ? 0 : W, y = side === 0 ? 0 : side === 1 ? H : a;
    const long = deepest * (.18 + .82 * random() ** 2.2), way = (side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI) + (random() - .5) * 1.3, steps = 7;
    for (let q = 0; q < steps; q++) {
      const f = q / steps, nx = x + Math.cos(way) * long / steps, ny = y + Math.sin(way) * long / steps;
      g.strokeStyle = `rgba(226,245,255,${(.95 * (1 - f)).toFixed(2)})`; g.lineWidth = 1.5 * (1 - f * .6);
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      for (const turn of [1, -1]) { const t = long * .3 * (1 - f); g.lineWidth = .8; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(way + turn) * t, ny + Math.sin(way + turn) * t); g.stroke(); }
      x = nx; y = ny;
    }
  }
  });
  map.anisotropy = 4;
  return map;
}
/** Light out of a slit: brightest along the middle line, soft to all sides. */
export function slit() {
  const nx = 64, ny = 64, data = new Uint8Array(nx * ny * 4);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const y = Math.abs((j + .5) / ny * 2 - 1), x = Math.abs((i + .5) / nx * 2 - 1), ends = Math.min(1, (1 - x) * 5), v = ends * ends * (3 - 2 * ends) * (.8 * Math.exp(-y * 5) + .55 * Math.exp(-((y / .05) ** 2))) * Math.min(1, (1 - y) * 3);
    data.set([110 * v, 200 * v, 255 * v, 255].map((c) => Math.min(255, c)), (j * nx + i) * 4);
  }
  const map = new THREE.DataTexture(data, nx, ny); map.colorSpace = THREE.SRGBColorSpace; map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; return map;
}
const REACH = .11;
/** The lower edge of an upright sheet cut off at the floor, its picture with it. */
function overFloor(sheet: THREE.PlaneGeometry) {
  const at = sheet.getAttribute('position'), uv = sheet.getAttribute('uv'), high = at.getY(0), low = at.getY(2), floor = .003;
  if (low < floor) for (const i of [2, 3]) { at.setY(i, floor); uv.setY(i, (floor - low) / (high - low)); }
  return sheet;
}
/** Shapes standing at z = 0 and facing +z: the ice, one for each size of front (they share its picture), and all the light. */
export function coldShapes({ fronts, gaps, floor }: Cold) {
  const sizes = new Map<string, Rect[]>();
  for (const r of fronts) sizes.set(`${r.w} ${r.h}`, [...sizes.get(`${r.w} ${r.h}`) ?? [], r]);
  const ice = [...sizes.values()].map((same) => ({ w: same[0].w, h: same[0].h, shape: mergeGeometries(same.map((r) => new THREE.PlaneGeometry(r.w, r.h).translate(r.x, r.y, 0)))! }));
  const pool = new THREE.PlaneGeometry(floor.w, floor.d * 2).rotateX(-Math.PI / 2).translate(floor.x, .02, 0);
  // Only the half in front of the furniture.
  const half = pool.getAttribute('position'), uv = pool.getAttribute('uv');
  for (let i = 0; i < half.count; i++) if (half.getZ(i) < 0) { half.setZ(i, 0); uv.setY(i, .46); }
  const light = mergeGeometries([...gaps.map((r) => r.w >= r.h
    ? overFloor(new THREE.PlaneGeometry(r.w, r.h + 2 * REACH).translate(r.x, r.y, .002))
    : new THREE.PlaneGeometry(r.h, r.w + 2 * REACH).rotateZ(Math.PI / 2).translate(r.x, r.y, .002)), pool])!;
  return { ice, light };
}
const rects = (xs: number[], ys: [y: number, h: number][], w: number) => xs.flatMap((x) => ys.map(([y, h]) => ({ x, y, w, h })));
/** By floor: the bathroom's door, with the light under it; the television's cabinet, four drawers beside open shelves; the
 *  shoe cabinet, two columns of a drawer over two flaps (tools/rooms/hall/build.py). */
export const COLD: Record<Floor['id'], Cold> = {
  // On the leaf, which stands in the middle of the wall.
  unicorn: { fronts: [{ x: 0, y: 1.035, w: .82, h: 2.05 }], gaps: [{ x: 0, y: .01, w: .82, h: .03 }], floor: { x: 0, w: 1.05, d: 1.3 }, out: -.032, deep: .16 },
  bunica: { fronts: rects([-.56, .65], [[.155, .17], [.345, .17]], .58), gaps: rects([-.56, .65], [[.25, .012], [.435, .012]], .58), floor: { x: .045, w: 1.9, d: .55 }, out: .002 },
  gore: { fronts: rects([-.284, .284], [[.2375, .382], [.6275, .382], [.9055, .14]], .562),
    gaps: [...rects([-.284, .284], [[.4325, .012], [.827, .012]], .562), { x: 0, y: .51, w: .012, h: .93 }], floor: { x: 0, w: 1.25, d: .55 }, out: -.02 },
};
