// M-050: geometry laid on the flat's baked surfaces. Every piece carries `uv1`, the lightmap coordinates of what it lies
// on, so it stands in the room's own light. World space throughout; the walls and floors have a handful of triangles,
// so each piece is cut from them once, when the flat loads.
import * as THREE from 'three';

export type V = readonly [number, number, number];

/** Calls `each` with every triangle of `mesh`: its corners in world space and their vertex numbers. */
function triangles(mesh: THREE.Mesh, each: (corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3], ids: [number, number, number]) => void) {
  const { index } = mesh.geometry, position = mesh.geometry.getAttribute('position');
  const corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], ids: [number, number, number] = [0, 0, 0];
  for (let t = 0, n = index ? index.count : position.count; t < n; t += 3) {
    for (let k = 0; k < 3; k++) {
      ids[k] = index ? index.getX(t + k) : t + k;
      corners[k].fromBufferAttribute(position, ids[k]).applyMatrix4(mesh.matrixWorld);
    }
    each(corners, ids);
  }
}

/** The way a picture lies: `right` and `up` of its own plane, seen from the side `normal` points to. */
export function frame(normal: V, turn = 0) {
  const n = new THREE.Vector3(...normal), top = Math.abs(n.y) > .5 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(top, n).normalize(), c = Math.cos(turn), s = Math.sin(turn);
  return { n, right: side.clone().multiplyScalar(c).addScaledVector(top, s), up: top.clone().multiplyScalar(c).addScaledVector(side, -s) };
}

export interface Spot { uv1: [number, number]; at: THREE.Vector3 }
/** The baked surface facing `normal` that is nearest to `at` along it, at most `reach` metres away on either side. */
export function lit(meshes: readonly THREE.Mesh[], at: V, normal: V = [0, 1, 0], reach = 3): Spot | undefined {
  const { n } = frame(normal), p = new THREE.Vector3(...at), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), face = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  let best: Spot | undefined, near = reach;
  for (const mesh of meshes) {
    const light = mesh.geometry.getAttribute('uv1');
    triangles(mesh, ([a, b, c], [i, j, k]) => {
      face.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      const slope = face.dot(n);
      if (slope <= face.length() * .3) return;
      // Möller and Trumbore's weights, along the normal.
      d.subVectors(p, a);
      const far = d.dot(face) / slope;
      if (Math.abs(far) >= near) return;
      q.crossVectors(e1, d);
      const v = q.dot(n) / slope, u = -q.crossVectors(e2, d).dot(n) / slope;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) return;
      near = Math.abs(far);
      const w = 1 - u - v;
      best = { at: p.clone().addScaledVector(n, -far), uv1: [light.getX(i) * w + light.getX(j) * u + light.getX(k) * v, light.getY(i) * w + light.getY(j) * u + light.getY(k) * v] };
    });
  }
  return best;
}

export interface Patch {
  at: V; normal: V;
  /** Metres. */
  w: number; h: number;
  /** Radians, anticlockwise as seen. */
  turn?: number;
  /** How far from its plane the surface may be (cushions, a blanket), and how far off the surface the picture lies. */
  deep?: number; off?: number;
  /** The part of the picture: left, bottom, right, top. 'own': the surface's own texture goes on through it. */
  part?: readonly [number, number, number, number] | 'own';
  /** One light for all of it: from this point, where the lightmap has no shadow of something that was taken away. */
  light?: V;
}

/** The part of `meshes` under a rectangle, as a sheet of its own just in front of them. */
export function cling(meshes: readonly THREE.Mesh[], { at, normal, w, h, turn = 0, deep = .12, off = .006, part = [0, 0, 1, 1], light }: Patch) {
  const { n, right, up } = frame(normal, turn), middle = new THREE.Vector3(...at), fixed = light && lit(meshes, light, normal);
  const position: number[] = [], normals: number[] = [], uv: number[] = [], uv1: number[] = [];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), face = new THREE.Vector3(), d = new THREE.Vector3();
  // A corner: x, y, z, then across and up the sheet, its distance, the lightmap's u and v, the texture's u and v.
  type Corner = number[];
  const cut = (shape: Corner[], axis: number, limit: number, sign: number) => shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length], da = (a[axis] - limit) * sign, db = (b[axis] - limit) * sign, out: Corner[] = da <= 0 ? [a] : [];
    if (da <= 0 !== db <= 0) out.push(a.map((value, k) => value + (b[k] - value) * da / (da - db)));
    return out;
  });
  for (const mesh of meshes) {
    const light1 = mesh.geometry.getAttribute('uv1'), own = mesh.geometry.getAttribute('uv');
    triangles(mesh, (corners, ids) => {
      face.crossVectors(e1.subVectors(corners[1], corners[0]), e2.subVectors(corners[2], corners[0])).normalize();
      if (!(face.dot(n) > .3)) return;
      let shape: Corner[] = corners.map((v, k) => {
        d.subVectors(v, middle);
        return [v.x, v.y, v.z, d.dot(right), d.dot(up), d.dot(n), light1.getX(ids[k]), light1.getY(ids[k]), own.getX(ids[k]), own.getY(ids[k])];
      });
      for (const [axis, limit] of [[3, w / 2], [4, h / 2], [5, deep]]) for (const sign of [1, -1]) if (shape.length) shape = cut(shape, axis, limit * sign, sign);
      for (let k = 1; k < shape.length - 1; k++) for (const c of [shape[0], shape[k], shape[k + 1]]) {
        position.push(c[0] + n.x * off, c[1] + n.y * off, c[2] + n.z * off);
        normals.push(face.x, face.y, face.z);
        uv1.push(...fixed?.uv1 ?? [c[6], c[7]]);
        if (part === 'own') uv.push(c[8], c[9]);
        else uv.push(part[0] + (part[2] - part[0]) * (c[3] / w + .5), part[1] + (part[3] - part[1]) * (c[4] / h + .5));
      }
    });
  }
  if (!position.length) return undefined;
  return sheet(position, normals, uv, uv1);
}

function sheet(position: ArrayLike<number>, normals: ArrayLike<number>, uv: ArrayLike<number>, uv1: ArrayLike<number>) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  return geometry;
}

/** A mesh's geometry without the triangles whose middle is in one of `boxes` (world space); undefined when it loses none. */
export function outside(mesh: THREE.Mesh, boxes: readonly THREE.Box3[]) {
  const kept: number[] = [], middle = new THREE.Vector3();
  let lost = false;
  mesh.updateWorldMatrix(true, false);
  triangles(mesh, ([a, b, c], ids) => {
    middle.copy(a).add(b).add(c).divideScalar(3);
    if (boxes.some((box) => box.containsPoint(middle))) lost = true; else kept.push(...ids);
  });
  if (!lost) return undefined;
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(kept);
  return geometry;
}

/** A copy that can be moved: the packed corners are 16-bit fractions, which hold nothing beyond one metre. */
export function loose(source: THREE.BufferGeometry) {
  const geometry = source.clone(), packed = source.getAttribute('position'), at = new Float32Array(packed.count * 3);
  for (let i = 0; i < packed.count; i++) at.set([packed.getX(i), packed.getY(i), packed.getZ(i)], i * 3);
  return geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
}

/** The whole geometry in the light of one point. */
export function inLight<T extends THREE.BufferGeometry>(geometry: T, [u, v]: readonly [number, number]) {
  const light = new Float32Array(geometry.getAttribute('position').count * 2);
  for (let i = 0; i < light.length; i += 2) { light[i] = u; light[i + 1] = v; }
  geometry.setAttribute('uv1', new THREE.BufferAttribute(light, 2));
  return geometry;
}

/** A mesh's geometry with a tiled picture, `wide` by `high` metres a tile, laid flat on each face from its own side. */
export function tiled(mesh: THREE.Mesh, wide: number, high: number) {
  const source = mesh.geometry, flat = source.index ? source.toNonIndexed() : source.clone(), uv = new Float32Array(flat.getAttribute('position').count * 2);
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), plain = new THREE.Mesh(flat);
  plain.matrixWorld = mesh.matrixWorld;
  triangles(plain, ([a, b, c], ids) => {
    e1.subVectors(b, a).cross(e2.subVectors(c, a));
    const x = Math.abs(e1.x), y = Math.abs(e1.y), z = Math.abs(e1.z);
    [a, b, c].forEach((v, k) => {
      // Upright and never mirrored on a wall, whichever way it faces.
      const across = y > x && y > z ? v.x : x > z ? -v.z * Math.sign(e1.x) : v.x * Math.sign(e1.z), up = y > x && y > z ? -v.z : v.y;
      uv.set([across / wide, up / high], ids[k] * 2);
    });
  });
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return flat;
}

/** A mesh's geometry showing one part of a picture (glTF pictures lie upside down beside the ones loaded here). */
export function cropped(mesh: THREE.Mesh, [left, bottom, right, top]: readonly [number, number, number, number]) {
  const flat = mesh.geometry.clone(), own = flat.getAttribute('uv'), uv = new Float32Array(own.count * 2);
  for (let i = 0; i < own.count; i++) uv.set([left + (right - left) * own.getX(i), top + (bottom - top) * own.getY(i)], i * 2);
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return flat;
}
