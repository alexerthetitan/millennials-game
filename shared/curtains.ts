// M-080: the shower curtain and Sebi's south balcony curtain, on every screen. While somebody hides behind them the one is drawn across
// the whole tub and the other is pushed out from the wall. As with the wardrobes, the server only says who is hidden where.
import * as THREE from 'three';
import { CURTAINS, fromNook, nookOf, toNook } from './level/hiding.ts';
import { TOP } from './level/stairs.ts';
import type { Snapshot } from './protocol.ts';
import { whoIsIn } from './wardrobes.ts';

/** Drawn, it is this many times as wide as it hangs. The balcony one stands out this much at the body, metres. */
const DRAWN = 2.42, BULGE = .19;
/** Seconds: drawn or pushed out, back again, torn aside when he finds you. */
export const PULL = { in: .7, out: .7, found: .12 } as const;
const smooth = THREE.MathUtils.smoothstep;

/** One mesh's vertices as they hang and as they are with somebody behind, both in the mesh's own space. */
interface Sheet { geometry: THREE.BufferGeometry; rest: Float32Array; full: Float32Array; /** Half off its rod (M-131). */ torn?: Float32Array; restN?: Float32Array; fullN?: Float32Array; /** Where its baked light is; `near`: for a camera behind it. */ lit?: Record<'own' | 'near', THREE.BufferAttribute | THREE.InterleavedBufferAttribute> }
interface Curtain { id: string; sheets: Sheet[]; meshes: THREE.Mesh[]; v: number; drawn: number; soft?: boolean; torn?: boolean; hungTorn?: boolean; who?: string; from: number; since: number; mode: keyof typeof PULL }

/** How far the balcony curtain stands out at height `y`, `t` −1…1 across it: the rod holds it, the hem swings a little. */
export const bulge = (y: number, t: number) => BULGE * (1 - smooth(y, 1.55, 2.2)) * (.45 + .55 * smooth(y, 0, .9)) * (1 - .6 * Math.min(1, Math.abs(t)) ** 2.5);

/** M-131: the south balcony curtain after he has torn it aside (CURTAIN_TORN): it hangs from the rings by the balcony door still, the rest has
 *  come off them and sags: the far corner so much lower, the whole so much narrower and in deeper folds; its foot stays where it was. `u`: 0 by the door to 1. */
const TORN = { sag: .85, wide: .62, foot: .97, folds: 1.9, out: .05 } as const;
export const sags = (y: number, u: number) => y * (1 - TORN.sag / 2.3 * u ** 1.4);

/** Floats: the file's own numbers are packed. */
function floats(from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const out = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i++) { out[i * 3] = from.getX(i); out[i * 3 + 1] = from.getY(i); out[i * 3 + 2] = from.getZ(i); }
  return out;
}

/** M-131: the side toward the wall is baked nearly black, every fold a stripe. Hung before a camera the whole cloth takes its light from one
 *  fold on the room's side, which is baked brighter from the hem up: each corner from a height that goes by its own and by the way it faces. */
function litFromFront(own: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, at: Float32Array, normal: ArrayLike<number>) {
  const n = own.count, near = new Float32Array(n * 2), rows = new Map<number, number[]>();
  let first = 0, low = Infinity, high = -Infinity;
  for (let i = 0; i < n; i++) { if (normal[i * 3] > normal[first * 3]) first = i; low = Math.min(low, at[i * 3 + 1]); high = Math.max(high, at[i * 3 + 1]); }
  const up = (i: number) => (at[i * 3 + 1] - low) / (high - low);
  for (let i = 0; i < n; i++) if (normal[i * 3] > .85 && Math.abs(at[i * 3 + 2] - at[first * 3 + 2]) < .02) {
    const row = Math.round(up(i) * 40), sum = rows.get(row) ?? [0, 0, 0];
    rows.set(row, [sum[0] + own.getX(i), sum[1] + own.getY(i), sum[2] + 1]);
  }
  const fold = [...rows].sort((a, b) => a[0] - b[0]).map(([row, [u, v, count]]) => [row / 40, u / count, v / count]);
  for (let i = 0; i < n; i++) {
    const h = THREE.MathUtils.clamp(.4 + .25 * up(i) + .3 * normal[i * 3 + 2], .05, .95), k = Math.max(1, fold.findIndex(([y]) => y >= h)), a = fold[k - 1], b = fold[k] ?? a;
    const mix = b[0] > a[0] ? THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    near[i * 2] = a[1] + (b[1] - a[1]) * mix; near[i * 2 + 1] = a[2] + (b[2] - a[2]) * mix;
  }
  return new THREE.BufferAttribute(near, 2);
}

/** The wall behind the south one is baked black where the cloth hangs. For when it is down: the same wall over it, lit as it is just beside. */
function bareWall(root: THREE.Object3D, south: readonly THREE.Mesh[]) {
  const box = new THREE.Box3();
  for (const mesh of south) box.expandByObject(mesh);
  if (box.isEmpty()) return;
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-1, 0, 0), 0, 1), from = box.min.x - .005, LOW = .14, ROWS = 24;
  const hit = (list: THREE.Object3D[], y: number, z: number) => { ray.ray.origin.set(from, y, z); return ray.intersectObjects(list, list.length > 1)[0]; };
  // Beside it, away from the window, where the shadow has ended.
  const beside = box.max.z + .16, first = hit(root.children, 1.2, beside), wall = first?.object as THREE.Mesh | undefined;
  if (!first?.uv1 || !wall || Array.isArray(wall.material)) return;
  const at: number[] = [], uv: number[] = [], uv1: number[] = [], normal: number[] = [], index: number[] = [];
  // As far as the wall goes: then comes the window.
  let ends = box.max.z - .02;
  while (ends > box.min.z - .2 && Math.abs((hit([wall], 1.2, ends - .01)?.point.x ?? 9) - first.point.x) < .02) ends -= .01;
  const columns = [beside, (beside + ends) / 2, ends + .002];
  let rows = 0;
  for (let i = 0; i <= ROWS; i++) {
    const y = LOW + (2.55 - LOW) * i / ROWS, lit = hit([wall], y, beside), hits = columns.map((z) => hit([wall], y, z));
    if (!lit?.uv1 || hits.some((h) => !h?.uv)) continue;
    for (const h of hits) { at.push(h.point.x + .003, y, h.point.z); uv.push(h.uv!.x, h.uv!.y); uv1.push(lit.uv1.x, lit.uv1.y); normal.push(1, 0, 0); }
    if (rows++) for (let c = 0; c < columns.length - 1; c++) { const a = (rows - 2) * columns.length + c, b = a + columns.length; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  if (rows < 2) return;
  const geometry = new THREE.BufferGeometry().setIndex(index);
  for (const [name, list, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['uv1', uv1, 2]] as const) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const mesh = new THREE.Mesh(geometry, wall.material);
  mesh.name = 'bare-wall'; mesh.visible = false; mesh.receiveShadow = wall.receiveShadow;
  // In the wall's own node: what hides the room hides it too.
  wall.add(mesh);
  wall.matrixWorld.clone().invert().decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.updateMatrixWorld(true);
  return mesh;
}

export function createCurtains(root: THREE.Object3D) {
  const list: Curtain[] = [], made: THREE.BufferGeometry[] = [];
  root.updateMatrixWorld(true);
  for (const id of Object.keys(CURTAINS)) {
    const nook = nookOf(id), meshes: THREE.Mesh[] = [], sheets: Sheet[] = [];
    if (!nook) continue;
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !(CURTAINS[id].test(node.name) || CURTAINS[id].test(node.parent?.name ?? '') && !(node.parent instanceof THREE.Mesh))) return;
      // The rod itself stays: only its rings go with the cloth.
      if (/curtain_rail/.test(node.name + node.parent?.name) && !/plastic/.test((node.material as THREE.Material).name)) return;
      // M-131: the cloth is a shell, its two sides nearly touching: with the inside drawn too they fight for the picture of a camera close by.
      if (id === 'sebiCurtain') (node.material as THREE.Material).side = THREE.FrontSide;
      meshes.push(node);
    });
    // The far end of the tub, where it hangs gathered.
    const v = new THREE.Vector3(), side = (mesh: THREE.Mesh, i: number, rest: Float32Array) => toNook(nook, v.fromArray(rest, i * 3).applyMatrix4(mesh.matrixWorld)).side;
    const rests = meshes.map((mesh) => floats(mesh.geometry.getAttribute('position')));
    let low = Infinity, high = -Infinity;
    meshes.forEach((mesh, m) => { for (let i = 0; i < rests[m].length / 3; i++) { const s = side(mesh, i, rests[m]); low = Math.min(low, s); high = Math.max(high, s); } });
    meshes.forEach((mesh, m) => {
      const old = mesh.geometry as THREE.BufferGeometry, rest = rests[m], n = rest.length / 3, ring = /curtain_rail/.test(mesh.name + mesh.parent?.name);
      const sides = Array.from({ length: n }, (_, i) => side(mesh, i, rest)), middle = new Float32Array(sides);
      if (ring) {
        // A ring moves whole: the vertices along the rod, cut where there is nothing between them.
        const order = sides.map((_, i) => i).sort((a, b) => sides[a] - sides[b]);
        for (let a = 0, b = 0; a < n; a = b) {
          for (b = a + 1; b < n && sides[order[b]] - sides[order[b - 1]] < .008;) b++;
          const mid = (sides[order[a]] + sides[order[b - 1]]) / 2;
          for (let i = a; i < b; i++) middle[order[i]] = mid;
        }
      }
      const back = mesh.matrixWorld.clone().invert(), full = new Float32Array(rest.length), w = new THREE.Vector3();
      const moved = (at: THREE.Vector3, s: number, mid: number) => {
        const { out } = toNook(nook, at);
        const p = id === 'bathCurtain' ? fromNook(nook, s + (high - mid) * (1 - DRAWN), out)
          : fromNook(nook, s, out + bulge(at.y, (s - (low + high) / 2) / ((high - low) / 2)));
        return at.set(p.x, at.y, p.z);
      };
      for (let i = 0; i < n; i++) moved(w.fromArray(rest, i * 3).applyMatrix4(mesh.matrixWorld), sides[i], middle[i]).applyMatrix4(back).toArray(full, i * 3);
      const torn = id === 'sebiCurtain' ? rest.slice() : undefined;
      if (torn) {
        // The rings stay on the rod. (The nook's `side` runs towards the door.)
        const metal = new Set<number>(), parts = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        if (parts.every((m) => /metal/.test((m as THREE.Material).name))) for (let i = 0; i < n; i++) metal.add(i);
        let mid = 0;
        for (let i = 0; i < n; i++) mid += toNook(nook, w.fromArray(rest, i * 3).applyMatrix4(mesh.matrixWorld)).out / n;
        for (let i = 0; i < n; i++) if (!metal.has(i)) {
          w.fromArray(rest, i * 3).applyMatrix4(mesh.matrixWorld);
          const { out } = toNook(nook, w), u = (high - sides[i]) / (high - low), p = fromNook(nook, high - u * (high - low) * (TORN.foot + (TORN.wide - TORN.foot) * smooth(w.y, 0, 1.2)), mid + (out - mid) * (1 + (TORN.folds - 1) * u) + TORN.out * u);
          w.set(p.x, sags(w.y, u), p.z).applyMatrix4(back).toArray(torn, i * 3);
        }
      }
      // Its own copy: the red room's Sebi has the same curtain, and stays as it is.
      const geometry = old.clone();
      geometry.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
      const sheet: Sheet = { geometry, rest, full, ...(torn ? { torn } : {}) }, was = old.getAttribute('normal');
      if (was && !ring) {
        // Light on the cloth: flatter folds when it is drawn, the round of a back when it is pushed out.
        const flat = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld), un = flat.clone().invert(), k = new THREE.Vector3(), restN = floats(was), fullN = new Float32Array(restN.length);
        for (let i = 0; i < n; i++) {
          k.fromArray(restN, i * 3).applyMatrix3(flat);
          const l = toNook({ x: 0, z: 0, turn: nook.turn }, k);
          if (id === 'bathCurtain') l.side /= DRAWN;
          else {
            const y = w.fromArray(rest, i * 3).applyMatrix4(mesh.matrixWorld).y, half = (high - low) / 2, t = (sides[i] - (low + high) / 2) / half, d = .02;
            l.side -= l.out * (bulge(y, t + d) - bulge(y, t - d)) / (2 * d * half);
            k.y -= l.out * (bulge(y + d, t) - bulge(y - d, t)) / (2 * d);
          }
          const g = fromNook({ x: 0, z: 0, turn: nook.turn }, l.side, l.out);
          k.set(g.x, k.y, g.z).normalize().applyMatrix3(un).normalize().toArray(fullN, i * 3);
        }
        geometry.setAttribute('normal', new THREE.BufferAttribute(restN.slice(), 3).setUsage(THREE.DynamicDrawUsage));
        Object.assign(sheet, { restN, fullN });
      }
      const packed = old.getAttribute('uv1');
      if (packed && id === 'sebiCurtain' && !ring && /curtain/.test((mesh.material as THREE.Material).name)) {
        // A phone's flat has no normals of its own.
        const faces = was ? undefined : old.clone();
        faces?.computeVertexNormals();
        // Both of the same kind of numbers: another kind is another pipeline, made in the middle of the scene.
        const own = new THREE.BufferAttribute(new Float32Array(packed.count * 2), 2);
        for (let i = 0; i < packed.count; i++) own.setXY(i, packed.getX(i), packed.getY(i));
        geometry.setAttribute('uv1', own);
        sheet.lit = { own, near: litFromFront(own, rest, sheet.restN ?? floats(faces!.getAttribute('normal'))) };
        faces?.dispose();
      }
      // Seen as long as either of the two is.
      const box = new THREE.Box3().setFromArray(rest).union(new THREE.Box3().setFromArray(full));
      if (torn) box.union(new THREE.Box3().setFromArray(torn));
      geometry.boundingBox = box;
      geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      // A floor's other cloth hangs under it and shares its shape (decor/dresser.ts).
      for (const child of mesh.children) if (child instanceof THREE.Mesh && child.geometry === old) child.geometry = geometry;
      mesh.geometry = geometry;
      made.push(geometry);
      sheets.push(sheet);
    });
    if (sheets.length) list.push({ id, sheets, meshes, v: 0, drawn: 0, from: 0, since: -Infinity, mode: 'out' });
  }

  // Made when it is first needed.
  let bare: THREE.Mesh | undefined | null = null;
  /** The south one hangs somewhere else for a camera (`stand`). */
  let out = false;
  function hang(c: Curtain) {
    // (While a picture of the scene has it in his hand it is whole.)
    const torn = !!c.torn && !out;
    if (c.v === c.drawn && c.soft === out && !!c.hungTorn === torn) return;
    c.drawn = c.v; c.soft = out; c.hungTorn = torn;
    if (c.id === 'sebiCurtain') {
      if (torn && bare === null) { bare = bareWall(root, c.meshes); if (bare) made.push(bare.geometry); }
      if (bare) bare.visible = torn;
    }
    const mix = (to: THREE.BufferAttribute, a: Float32Array, b: Float32Array) => {
      const array = to.array as Float32Array;
      for (let i = 0; i < a.length; i++) array[i] = a[i] + (b[i] - a[i]) * c.v;
      to.needsUpdate = true;
    };
    for (const { geometry, rest, full, torn: sagging, restN, fullN, lit } of c.sheets) {
      const from = torn && sagging || rest;
      mix(geometry.getAttribute('position') as THREE.BufferAttribute, from, torn && sagging || full);
      if (restN && fullN) mix(geometry.getAttribute('normal') as THREE.BufferAttribute, restN, fullN);
      if (lit) geometry.setAttribute('uv1', out ? lit.near : lit.own);
    }
  }
  /** M-131: hung somewhere else, for a camera that sees them behind the cloth (act2/stage.ts clothAt). The rod is out of that picture. */
  const places = new Map<THREE.Mesh, THREE.Matrix4>();
  function stand(to: { x: number; z: number; turn: number } | undefined) {
    if (!to && !out) return;
    out = !!to;
    const nook = nookOf('sebiCurtain')!, by = new THREE.Matrix4();
    if (to) by.makeTranslation(nook.x + to.x, 0, nook.z + to.z).multiply(new THREE.Matrix4().makeRotationY(to.turn)).multiply(new THREE.Matrix4().makeTranslation(-nook.x, 0, -nook.z));
    for (const c of list) if (c.id === 'sebiCurtain') for (const mesh of c.meshes) {
      const at = places.get(mesh) ?? mesh.matrix.clone(), up = mesh.parent?.matrixWorld ?? new THREE.Matrix4();
      places.set(mesh, at);
      mesh.matrix.copy(up).invert().multiply(by).multiply(up).multiply(at).decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.updateMatrix();
      mesh.updateMatrixWorld(true);
    }
  }
  /** M-105, floor 23: two feet under the south one push it out like a hider, until they are found. A real hider there changes nothing
   *  to see from outside. */
  const stood = (state: Pick<Snapshot, 'stairs'>) => state.stairs?.floor === TOP && state.stairs.odd?.includes('feet') ? 'feet' : undefined;
  let last: number | undefined, floor: number | undefined, eye: string | undefined;
  return {
    /** `now`: the round's clock, ms. `aside`: where the south one hangs, for a picture from behind it. `torn`: it is half down. `mine`: the hiding place of this phone's own player, whose curtain never moves through their eye. */
    update(state: Pick<Snapshot, 'players' | 'stairs'>, now: number, mine?: string, aside?: { x: number; z: number; turn: number }, torn = false) {
      stand(aside);
      for (const c of list) c.torn = torn && c.id === 'sebiCurtain';
      const dt = last === undefined ? 0 : (now - last) / 1000, jump = last === undefined || dt > 1 || dt < 0 || state.stairs?.floor !== floor;
      last = now;
      floor = state.stairs?.floor;
      for (const c of list) {
        const who = whoIsIn(state.players, c.id, c.who) ?? (c.id === 'sebiCurtain' ? stood(state) : undefined);
        if (who !== c.who || jump) {
          const before = c.who;
          Object.assign(c, { from: c.v, since: jump ? -Infinity : now, mode: who ? 'in' : state.players.find((p) => p.character === before)?.held ? 'found' : 'out' });
          c.who = who;
        }
        c.v = c.id === mine ? 0 : THREE.MathUtils.lerp(c.from, who ? 1 : 0, smooth((now - c.since) / 1000, 0, PULL[c.mode]));
        hang(c);
      }
    },
    /** The own phone's eye is behind this one: the cloth around it is drawn instead (covers.ts). */
    inside(id: string | undefined) {
      if (id === eye) return;
      eye = id;
      for (const c of list) for (const mesh of c.meshes) if (!/curtain_rail/.test(mesh.name + mesh.parent?.name)) mesh.visible = c.id !== id;
    },
    /** As they hang with nobody there (the win scene). */
    still() { this.inside(undefined); stand(undefined); for (const c of list) { c.v = 0; c.who = undefined; hang(c); } },
    dispose() { for (const geometry of made) geometry.dispose(); },
  };
}
export type Curtains = ReturnType<typeof createCurtains>;
