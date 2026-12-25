// M-100: the drawer of the living room's desk. The model has an open compartment there; this fits it: a front in the desk's own
// wood with a steel bar, and a box that slides out from behind it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Container } from './level/items.ts';
import type { ApartmentModel, PieceSkin } from './level/model.ts';

/** Metres: the gap round the front, its board, the box's sides, how deep the box is and how far it comes out. */
const GAP = .003, BOARD = .018, SIDE = .012, DEEP = .36, TRAVEL = .3, WALL = .11;
/** How much less light reaches the bottom of the box than its front. */
const SHADE = .62;

/** In the frame of the opening: x along its front, y up from its foot, z out of it. */
export function deskDrawer(c: Container, skin: PieceSkin, model: Pick<ApartmentModel, 'coat' | 'surfaces'>, keep: <T extends THREE.BufferGeometry>(g: T) => T) {
  const width = c.front.x ? c.box.d : c.box.w, height = c.high - c.low, light = skin.face ?? skin.uv1 ?? [0, 0], from = skin.uv ?? [0, 0], scale = skin.scale ?? 1;
  const drawer = new THREE.Group(), steel = model.surfaces(c.room).find((s) => s.name === 'liv_steel');
  /** Its picture laid flat on every side at the desk's size, the grain along its length, in the light of the desk's front. */
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, shade = 1) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), { position: p, normal: n, uv } = g.attributes;
    const uv1 = new Float32Array(p.count * 2), color = new Float32Array(p.count * 3).fill(shade);
    for (let i = 0; i < p.count; i++) {
      const across = Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), up = Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i);
      uv.setXY(i, from[0] + across * scale, from[1] + up * scale);
      uv1.set(light, i * 2);
    }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    return g;
  };
  const add = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
    drawer.add(new THREE.Mesh(keep(mergeGeometries(parts)), material));
    for (const part of parts) part.dispose();
  };
  const face = width - 2 * GAP, inner = face - .02;
  add([box(face, height - 2 * GAP, BOARD, 0, height / 2, -BOARD / 2)], model.coat(c.room, { vertexColors: true }, skin.material));
  // The box: plain light wood, as the inside of a drawer is.
  add([
    box(inner, .008, DEEP, 0, .012, -BOARD - DEEP / 2, SHADE),
    box(SIDE, WALL, DEEP, SIDE / 2 - inner / 2, .008 + WALL / 2, -BOARD - DEEP / 2, .85), box(SIDE, WALL, DEEP, inner / 2 - SIDE / 2, .008 + WALL / 2, -BOARD - DEEP / 2, .85),
    box(inner, WALL, SIDE, 0, .008 + WALL / 2, -BOARD - DEEP + SIDE / 2, .8),
  ], model.coat(c.room, { vertexColors: true, color: '#b89a74', roughness: .8 }));
  // The bar on its two feet.
  const bar = .16, y = height / 2;
  add([box(bar, .011, .009, 0, y, .026), box(.01, .01, .024, -bar / 2 + .018, y, .012), box(.01, .01, .024, bar / 2 - .018, y, .012)],
    steel ? model.coat(c.room, { vertexColors: true }, steel.mesh.material as THREE.Material) : model.coat(c.room, { vertexColors: true, color: '#b9bcc0', roughness: .4 }));
  // A thing stands .02 under the "top" of the drawer it lies in (props.ts).
  return { drawer, width, travel: TRAVEL, floor: c.low + .016 + .02 };
}
