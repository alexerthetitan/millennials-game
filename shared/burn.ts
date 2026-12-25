// M-105, floor 23: how a wrong thing goes when it is found: it burns to ash from one end, a thin glowing edge runs over it, the flakes
// rise and go out. Only triangles in another order and draw ranges, no shader: the same on phones, laptops and the TV.
import * as THREE from 'three';
import { HZ, LAST } from './constants.ts';

/** Seconds: all of it, and until the edge has run over the whole thing. */
export const BURNS = LAST.breakTicks / HZ;
const RUN = 1.45, PAST = 1.06;
/** How finely the triangles are put in order; how many flakes a fire has. */
const STEPS = 1024, FLAKES = 900;
/** Triangles between two looks at the clock. */
const SLICE = 150;
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number, z: number, f: number) {
  x *= f; y *= f; z *= f;
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), soft = (t: number) => t * t * (3 - 2 * t), u = soft(x - i), v = soft(y - j), w = soft(z - k);
  const at = (a: number, b: number, c: number) => hash((i + a) * 1.13 + (j + b) * 57.31 + (k + c) * 113.7), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const face = (c: number) => mix(mix(at(0, 0, c), at(1, 0, c), u), mix(at(0, 1, c), at(1, 1, c), u), v);
  return mix(face(0), face(1), w);
}

interface Shape { attributes: Record<string, THREE.BufferAttribute>; /** [k]: how many vertices burn at step k or later. */ later: Uint32Array; seeds: { x: number; y: number; z: number; t: number }[]; ball: THREE.Sphere }
/** `mesh` in the world, no edge longer than `most`, the triangles that burn last (`key` 0 to 1) first. Stops now and then for the caller
 *  to go on later. `only`: so many of its triangles. */
function* cut(mesh: THREE.Mesh, most: number, key: (x: number, y: number, z: number) => number, seeds: number, only = Infinity): Generator<void, Shape> {
  const g = mesh.geometry, names = ['position', ...Object.keys(g.attributes).filter((name) => name !== 'position').sort()], from = names.map((name) => g.getAttribute(name) as THREE.BufferAttribute);
  const sizes = from.map((a) => a.itemSize), wide = sizes.reduce((a, b) => a + b, 0), index = g.index, count = Math.min(only * 3, index ? index.count : from[0].count);
  const flat = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld), v = new THREE.Vector3(), points: number[] = [], steps: number[] = [], sum = new Uint32Array(STEPS + 1);
  const read = (i: number) => {
    const out: number[] = [];
    from.forEach((a, n) => {
      if (names[n] === 'position') v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld).toArray(out, 0);
      else if (names[n] === 'normal') { v.fromBufferAttribute(a, i).applyMatrix3(flat).normalize(); out.push(v.x, v.y, v.z); }
      else for (let k = 0; k < sizes[n]; k++) out.push(a.getComponent(i, k));
    });
    return out;
  };
  const far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), half = (a: number[], b: number[]) => a.map((x, k) => (x + b[k]) / 2);
  const split = (a: number[], b: number[], c: number[], deep: number) => {
    const ab = far(a, b), bc = far(b, c), ca = far(c, a), long = Math.max(ab, bc, ca);
    if (long < most || deep > 9) {
      for (const p of [a, b, c]) for (let k = 0; k < wide; k++) points.push(p[k]);
      const step = Math.min(STEPS - 1, Math.floor(STEPS * key((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3)));
      steps.push(step);
      sum[step]++;
    } else if (long === ab) { const m = half(a, b); split(a, m, c, deep + 1); split(m, b, c, deep + 1); }
    else if (long === bc) { const m = half(b, c); split(a, b, m, deep + 1); split(a, m, c, deep + 1); }
    else { const m = half(c, a); split(a, b, m, deep + 1); split(m, b, c, deep + 1); }
  };
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => read(index ? index.getX(i + k) : i + k));
    split(a, b, c, 0);
    if (i / 3 % SLICE === SLICE - 1) yield;
  }
  const n = steps.length, later = new Uint32Array(STEPS + 1), place = new Uint32Array(STEPS);
  for (let k = STEPS - 1; k >= 0; k--) { place[k] = later[k + 1]; later[k] = later[k + 1] + sum[k]; }
  // The normal is a byte for each axis, as in the models' own files.
  const to = names.map((name, k) => name === 'normal' ? new THREE.BufferAttribute(new Int8Array(n * 9), 3, true) : new THREE.BufferAttribute(new Float32Array(n * 3 * sizes[k]), sizes[k]));
  const each = Math.max(1, Math.ceil(n / seeds)), sown: Shape['seeds'] = [], box = new THREE.Box3();
  for (let t = 0; t < n; t++) {
    const slot = place[steps[t]]++ * 3;
    let p = t * 3 * wide;
    for (let corner = 0; corner < 3; corner++) for (const [k, a] of to.entries()) {
      const at = (slot + corner) * sizes[k], byte = a.normalized ? 127 : 1;
      for (let e = 0; e < sizes[k]; e++) a.array[at + e] = points[p++] * byte;
    }
    const x = points[t * 3 * wide], y = points[t * 3 * wide + 1], z = points[t * 3 * wide + 2];
    box.expandByPoint(v.set(x, y, z));
    if (t % each === 0) sown.push({ x, y, z, t: steps[t] / STEPS });
    if (t % (SLICE * 8) === SLICE * 8 - 1) yield;
  }
  for (let k = 0; k <= STEPS; k++) later[k] *= 3;
  return { attributes: Object.fromEntries(names.map((name, k) => [name, to[k]])), later, seeds: sown, ball: box.expandByScalar(most).getBoundingSphere(new THREE.Sphere()) };
}

/** Where a fire starts: this share of the thing's box along each axis. */
export type Start = readonly [x: number, y: number, z: number];
export interface Ash { group: THREE.Group; /** Does it take the thing's whole shape already? */ readonly ready: boolean; /** Ready, but no frame has drawn it yet: one triangle, where the thing has the same one, takes its numbers to the graphics card before it burns. */ readonly unseen: boolean; /** Works on it for `ms`; true: done. */ work(ms: number): boolean; /** `t` seconds into the fire; only once it is ready. */ burn(t: number): void; /** Out, and its shape forgotten. */ rest(): void }

export function createFire(phone: boolean) {
  const bright = phone ? 1 : .35, group = new THREE.Group(), all: { stubs: THREE.BufferGeometry[]; rest: () => void }[] = [];
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4 * bright, .62 * bright, .1 * bright), polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
  const char = new THREE.MeshBasicMaterial({ color: '#0b0807', polygonOffset: true, polygonOffsetFactor: -1, side: THREE.DoubleSide });
  const flake = new THREE.BufferGeometry(), paper = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  flake.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.3, 0, .4, -.45, .05, .5, .35, 0, -.5, -.3, 0, .5, .35, 0, -.25, .5, .06], 3));
  // Two fires at a time have flakes: two things found at once. They are there from the start, so nothing compiles when one begins.
  const clouds = [0, 1].map(() => {
    const mesh = new THREE.InstancedMesh(flake, paper, FLAKES);
    mesh.setColorAt(0, new THREE.Color());
    for (const a of [mesh.instanceMatrix, mesh.instanceColor!]) a.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, of: undefined as THREE.Object3D | undefined };
  });
  const dummy = new THREE.Object3D(), hue = new THREE.Color();

  /** What `thing` (standing where it stands) burns as. Its shape is made later, by work(). */
  function ash(thing: THREE.Object3D, start: Start, without: readonly THREE.Object3D[] = []): Ash {
    const own = new THREE.Group();
    group.add(own);
    own.visible = false;
    const meshes: THREE.Mesh[] = [];
    thing.updateWorldMatrix(true, true);
    thing.traverse((node) => { if (node instanceof THREE.Mesh && !without.includes(node)) meshes.push(node); });
    // One triangle of each for now: it has the look and the kind of numbers the whole will have, so the loading bar compiles it.
    const whole = <T>(it: Generator<void, T>) => { let step = it.next(); while (!step.done) step = it.next(); return step.value; };
    const wear = (g: THREE.BufferGeometry, { attributes, ball }: Shape) => { g.dispose(); for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a); g.setDrawRange(0, 3); g.boundingSphere = ball; };
    const parts = meshes.map((mesh) => {
      const stub = whole(cut(mesh, Infinity, () => 0, 1, 1));
      const [body, burnt, rim] = [mesh.material as THREE.Material, char, hot].map((material) => { const it = new THREE.Mesh(new THREE.BufferGeometry(), material); wear(it.geometry, stub); own.add(it); return it; });
      return { mesh, stub, body, burnt, rim, shape: undefined as Shape | undefined };
    });
    // Each part tells when it was drawn, whichever room is in view.
    const undrawn = new Set<THREE.Mesh>();
    for (const { body } of parts) { body.frustumCulled = false; body.onAfterRender = () => { undrawn.delete(body); }; }
    let making: Generator<void, void> | undefined, ready = false, from = new THREE.Vector3(), grain = 1, seeds: Shape['seeds'] = [];
    function* make() {
      const box = new THREE.Box3();
      thing.updateWorldMatrix(true, true);
      for (const { mesh } of parts) box.union(new THREE.Box3().setFromObject(mesh));
      const size = box.getSize(new THREE.Vector3()), high = size.length();
      from = new THREE.Vector3(...start).multiply(size).add(box.min);
      grain = Math.min(1, Math.max(.4, high * .75));
      const key = (x: number, y: number, z: number) => Math.max(0, Math.min(1, Math.hypot(x - from.x, y - from.y, z - from.z) / high * .62 + noise(x, y, z, 9) * .3 + noise(x, y, z, 31) * .1));
      for (const part of parts) {
        const shape: Shape = yield* cut(part.mesh, Math.min(.03, Math.max(phone ? .015 : .011, high * .025)), key, Math.floor(FLAKES / parts.length));
        part.shape = shape;
        for (const it of [part.body, part.burnt, part.rim]) wear(it.geometry, shape);
        yield;
      }
      seeds = parts.flatMap(({ shape }) => shape!.seeds);
      for (const { body, burnt, rim } of parts) { undrawn.add(body); burnt.visible = rim.visible = false; }
    }
    function work(ms: number) {
      if (ready) return true;
      making ??= make();
      const until = performance.now() + ms;
      do if (making.next().done) { ready = true; making = undefined; return true; } while (performance.now() < until);
      return false;
    }
    function burn(t: number) {
      if (!ready) return;
      own.visible = true;
      const p = t / RUN * PAST;
      for (const { shape, body, burnt, rim } of parts) {
        const left = (k: number) => shape!.later[Math.min(STEPS, Math.ceil(k * STEPS))], n = left(p), a = left(p + .018), b = left(p + .075);
        for (const [mesh, first, last] of [[body, 0, n], [rim, a, n], [burnt, b, a]] as const) { mesh.geometry.setDrawRange(first, last - first); mesh.visible = last > first; }
      }
      const cloud = clouds.find((c) => c.of === own) ?? clouds.find((c) => !c.of);
      if (!cloud) return;
      cloud.of = own;
      for (let i = 0; i < FLAKES; i++) {
        const seed = seeds[i], age = seed ? t - seed.t * RUN / PAST : -1, k = age / (.45 + hash(i) * .65);
        if (!seed || k < 0 || k > 1) { dummy.scale.setScalar(0); dummy.position.copy(from); }
        else {
          const w = hash(i + 50) * 6.3;
          dummy.position.set(seed.x + Math.sin(w + age * 3.1) * .1 * age + Math.sin(age * 7 + i) * .02, seed.y + (.05 + .3 * hash(i + 9)) * age * (from.y > seed.y ? .9 : 1) - .1 * age * age, seed.z + Math.cos(w + age * 2.7) * .1 * age);
          dummy.rotation.set(age * 5 + i, age * 4 + i * 2, i);
          dummy.scale.setScalar(grain * (.006 + .013 * hash(i + 3) ** 2) * (1 - k * k));
        }
        dummy.updateMatrix();
        cloud.mesh.setMatrixAt(i, dummy.matrix);
        const heat = Math.max(0, 1 - k * (1.5 + hash(i + 7) * 2.5));
        cloud.mesh.setColorAt(i, hue.setRGB(.03 + 2.2 * heat * bright, .027 + .55 * heat * heat * bright, .025 + .06 * heat * bright));
      }
      cloud.mesh.instanceMatrix.needsUpdate = cloud.mesh.instanceColor!.needsUpdate = true;
    }
    function rest() {
      own.visible = false;
      const cloud = clouds.find((c) => c.of === own);
      if (cloud) cloud.of = undefined;
      if (!ready && !making) return;
      ready = false;
      making = undefined;
      seeds = [];
      undrawn.clear();
      for (const part of parts) { part.shape = undefined; for (const it of [part.body, part.burnt, part.rim]) { wear(it.geometry, part.stub); it.visible = true; } }
    }
    all.push({ stubs: parts.flatMap(({ body, burnt, rim }) => [body.geometry, burnt.geometry, rim.geometry]), rest });
    return { group: own, get ready() { return ready; }, get unseen() { return undrawn.size > 0; }, work, burn, rest };
  }
  return {
    group, ash,
    /** After each fire's group was shown or hidden: the flakes go with it. */
    show() { for (const { mesh, of } of clouds) mesh.visible = !!of?.visible; },
    dispose() { for (const { stubs, rest } of all) { rest(); for (const g of stubs) g.dispose(); } for (const { mesh } of clouds) mesh.dispose(); for (const it of [flake, paper, hot, char]) it.dispose(); },
  };
}
