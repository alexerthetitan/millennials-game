// M-160: the red door as a thing that breaks: the flat's own leaf, cut along the grain into two halves with the bare wood between them. In the
// scene they fly round against the wall of the hall; afterwards they hang in the frame as somebody has pushed them back, for the rest of the game.
import * as THREE from 'three';
import { hinges } from '../level/swing.ts';
import { times } from './scene.ts';

const h = hinges.get('andrei')!;
/** Always the same roughness, -1 to 1. */
const rough = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
/** The crack: height, metres off the middle; it only goes up. Its large turns, and the fibres between them. */
const TURNS: readonly (readonly [number, number])[] = [[-1, 0], [.05, .006], [.3, -.016], [.36, .008], [.62, .02], [.7, .002], [.86, .01], [.93, -.03], [1.02, -.056], [1.08, -.03], [1.14, -.01], [1.22, .014], [1.28, .032], [1.55, .02], [1.62, -.004], [1.8, -.012], [1.88, .008], [3, 0]];
const EDGE = TURNS.flatMap(([y, x], i): [number, number][] => {
  const next = TURNS[i + 1];
  if (!next || y < 0) return [[y, x]];
  const n = Math.max(1, Math.round((Math.min(next[0], 2.3) - y) / .022));
  return Array.from({ length: n }, (_, k) => [y + (next[0] - y) * k / n, x + (next[1] - x) * k / n + (k ? .009 * rough(i * 41 + k) : 0)]);
});
const crack = (y: number) => { const n = Math.max(1, EDGE.findIndex(([high]) => high >= y)), [a, x] = EDGE[n - 1], [b, z] = EDGE[n]; return x + (z - x) * (y - a) / (b - a); };
type Corner = number[];
/** Keeps the part of a flat shape where `far` is not below 0. */
function cut(shape: Corner[], far: (c: Corner) => number) {
  return shape.flatMap((c, i) => {
    const next = shape[(i + 1) % shape.length], a = far(c), b = far(next), out = a >= 0 ? [c] : [];
    if (a >= 0 !== b >= 0) { const k = a / (a - b); out.push(c.map((v, n) => v + (next[n] - v) * k)); }
    return out;
  });
}

/** One half of a mesh of the leaf, in the hinge's own space (z along the leaf, y up). */
function half(mesh: THREE.Mesh, into: THREE.Matrix4, side: -1 | 1) {
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, names = Object.keys(geometry.attributes), sizes = names.map((name) => geometry.getAttribute(name).itemSize);
  const at = names.indexOf('position'), first = sizes.slice(0, at).reduce((a, b) => a + b, 0), turned = names.indexOf('normal'), up = sizes.slice(0, turned).reduce((a, b) => a + b, 0), straight = new THREE.Matrix3().getNormalMatrix(into), v = new THREE.Vector3();
  const out: number[] = [];
  for (let i = 0; i < geometry.getAttribute('position').count; i += 3) {
    const face = [0, 1, 2].map((n) => {
      const c = names.flatMap((name, a) => Array.from({ length: sizes[a] }, (_, k) => geometry.getAttribute(name).getComponent(i + n, k)));
      v.set(c[first], c[first + 1], c[first + 2]).applyMatrix4(into).toArray(c, first);
      if (turned >= 0) v.set(c[up], c[up + 1], c[up + 2]).applyMatrix3(straight).normalize().toArray(c, up);
      return c;
    });
    const heights = face.map((c) => c[first + 1]), low = Math.min(...heights), high = Math.max(...heights);
    for (let n = 1; n < EDGE.length; n++) {
      const [a, x] = EDGE[n - 1], [b, z] = EDGE[n];
      if (b < low || a > high) continue;
      // (A level triangle lies in one band only.)
      if (high - low < 1e-6 && !(low >= a && low < b)) continue;
      let shape = cut(cut(face, (c) => c[first + 1] - a), (c) => b - c[first + 1]);
      shape = cut(shape, (c) => side * (c[first + 2] - h.length / 2 * h.along.z - (x + (z - x) * (c[first + 1] - a) / (b - a))));
      for (let k = 2; k < shape.length; k++) out.push(...shape[0], ...shape[k - 1], ...shape[k]);
    }
  }
  const stride = sizes.reduce((a, b) => a + b, 0), made = new THREE.BufferGeometry(), data = new THREE.InterleavedBuffer(new Float32Array(out), stride);
  let offset = 0;
  // (Plain arrays: the materials of the flat were made for those.)
  names.forEach((name, n) => { const from = new THREE.InterleavedBufferAttribute(data, sizes[n], offset), plain = new Float32Array(from.count * sizes[n]); for (let i = 0; i < from.count; i++) for (let k = 0; k < sizes[n]; k++) plain[i * sizes[n] + k] = from.getComponent(i, k); made.setAttribute(name, new THREE.BufferAttribute(plain, sizes[n])); offset += sizes[n]; });
  if (geometry !== mesh.geometry) geometry.dispose();
  return made;
}
/** The wood in the crack, and what stands out of it. */
function core(box: THREE.Box3, side: -1 | 1) {
  const at: number[] = [], light: number[] = [], middle = h.length / 2 * h.along.z, { min, max } = box, inset = .003, COLUMNS = 6;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let faces = 0;
  // The material is not lit: which way a sliver looks, and that no two are alike, is in its colour.
  const face = (...p: number[][]) => {
    at.push(...p.flat());
    b.fromArray(p[1]).sub(a.fromArray(p[0])); c.fromArray(p[2]).sub(a); b.cross(c).normalize();
    const v = (.42 + .34 * Math.abs(b.y * .5 + b.x * .8) + .2 * Math.abs(b.z)) * (.8 + .28 * rough(++faces));
    for (let i = 0; i < 3; i++) light.push(v, v * .95, v * .88);
  };
  const heights = [min.y, ...EDGE.map(([y]) => y).filter((y) => y > min.y + .004 && y < max.y - .004), max.y];
  const node = (n: number, k: number) => [min.x + inset + (max.x - min.x - 2 * inset) * k / COLUMNS, heights[n], middle + crack(heights[n]) - (k && k < COLUMNS ? side * (.004 + .017 * Math.abs(rough(n * 7 + k * 3))) : 0)];
  for (let n = 0; n + 1 < heights.length; n++) for (let k = 0; k < COLUMNS; k++) { face(node(n, k), node(n, k + 1), node(n + 1, k + 1)); face(node(n, k), node(n + 1, k + 1), node(n + 1, k)); }
  for (let n = 0; n < 70; n++) {
    const y = min.y + .06 + (n * .618 % 1) * (max.y - min.y - .12), z = middle + crack(y), long = .012 + .07 * (n * .377 % 1) ** 3, wide = .0016 + .003 * (n * .731 % 1), x = min.x + (max.x - min.x) * (.1 + .8 * (n * .271 % 1)), lean = (n % 2 ? 1 : -1) * long * (1 + 1.6 * (n * .13 % 1));
    const tip = [x + rough(n) * .006, y + lean, z - side * long], l = [x - wide, y, z + side * .012], r = [x + wide, y, z + side * .012], up = [x, y + wide * 3, z + side * .012];
    face(l, r, tip); face(r, up, tip); face(up, l, tip);
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  made.setAttribute('color', new THREE.Float32BufferAttribute(light, 3));
  made.computeVertexNormals();
  return made;
}
const smooth = (a: number, b: number, v: number) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Radians the shut leaf is open at that second: it shuts behind them; the blow; undefined: it is in two. */
export const leafAngle = (t: number) => t >= times.split ? undefined : h.max * (1 - smooth(4.26, times.shut, t) + (t < times.hit ? 0 : .025 * Math.exp(-8 * (t - times.hit))));
/** How far the halves have come round, radians, and metres out of the wall. In the frame again: ajar, no way through. */
const AJAR = [.42, .3] as const, WIDE = 2.96, PROUD = .115;

/** `wood`: the material of the bare wood (vertex colours). The leaf hangs on its hinge already (doors.ts). */
export function createBrokenDoor(leaf: THREE.Object3D, wood: THREE.Material) {
  const pivot = leaf.parent!, shown = new THREE.Group(), meshes: THREE.Mesh[] = [];
  shown.name = 'red-door-broken';
  pivot.updateWorldMatrix(true, false); leaf.updateWorldMatrix(false, true);
  leaf.traverse((it) => { if (it instanceof THREE.Mesh) meshes.push(it); });
  // As it hangs shut.
  const back = new THREE.Matrix4().copy(pivot.matrixWorld).invert(), box = new THREE.Box3();
  for (const mesh of meshes) { mesh.geometry.computeBoundingBox(); box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, mesh.matrixWorld))); }
  const sides = ([-1, 1] as const).map((side) => {
    const near = side * h.along.z < 0, hinge = new THREE.Group(), z = near ? 0 : h.length * h.along.z;
    hinge.position.z = z;
    for (const mesh of meshes) {
      const it = new THREE.Mesh(half(mesh, new THREE.Matrix4().multiplyMatrices(back, mesh.matrixWorld), side).translate(0, 0, -z), mesh.material);
      it.castShadow = it.receiveShadow = true;
      hinge.add(it);
    }
    const bare = new THREE.Mesh(core(new THREE.Box3(new THREE.Vector3(Math.max(box.min.x, -.05), box.min.y, 0), new THREE.Vector3(Math.min(box.max.x, .05), box.max.y, 0)), side).translate(0, 0, -z), wood);
    bare.castShadow = true;
    hinge.add(bare);
    shown.add(hinge);
    // Both open into the hall.
    return { hinge, turn: (near ? 1 : -1) * h.along.z * -h.out.x, ajar: AJAR[near ? 0 : 1], late: near ? .26 : .22 };
  });
  // Splinters over the floor; they stay in the scene only.
  const chips = Array.from({ length: 30 }, (_, i) => {
    const long = .03 + .14 * ((i * 7 % 13) / 12) ** 2, it = new THREE.Mesh(new THREE.ConeGeometry(.005 + (i * 11 % 17) * .0011, long, 3 + i % 3), wood), n = it.geometry.getAttribute('position').count;
    if (!it.geometry.getAttribute('color')) it.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(.55 + .2 * (i % 3) / 2), 3));
    const y = .4 + (i * 13 % 30) * .048, vy = (i % 6 - 2) * .46;
    shown.add(it);
    return { it, y, vy, stop: (vy + Math.sqrt(vy * vy + 19.62 * y)) / 9.81, vx: .34 + i % 5 * .25, vz: Math.sin(i * 43) * 1.65 };
  });
  shown.visible = false;
  pivot.add(shown);
  const hall = -h.out.x;
  return {
    group: shown,
    /** `t`: the second of the scene, while it is on; `broken`: it has been. */
    update(t: number | undefined, broken: boolean) {
      const u = t === undefined ? undefined : t - times.split, on = u === undefined ? broken : u >= 0;
      shown.visible = on;
      leaf.visible = !on;
      if (!on) return;
      pivot.rotation.y = 0;
      for (const { hinge, turn, ajar, late } of sides) {
        const k = u === undefined ? 0 : Math.min(1, (u + .021) / late), far = 1 - (1 - k) ** 2;
        hinge.position.x = hall * PROUD * far;
        hinge.rotation.y = turn * (u === undefined ? ajar : far * WIDE);
      }
      for (const { it, y, vy, stop, vx, vz } of chips) {
        it.visible = u !== undefined;
        if (u === undefined) continue;
        const s = Math.min(stop, u);
        it.position.set(hall * (.12 + vx * s), .008 + y + vy * s - 4.905 * s * s, h.along.z * h.length / 2 + vz * s);
        it.rotation.set(0, s * 11 * vz, Math.PI / 2 + (1 - s / stop) * 2 * Math.PI);
      }
    },
    dispose() { shown.removeFromParent(); shown.traverse((it) => { if (it instanceof THREE.Mesh) it.geometry.dispose(); }); wood.dispose(); },
  };
}
