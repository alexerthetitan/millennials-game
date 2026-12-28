// M-129: the washing machine inside: a round hole in its front behind the porthole, the drum and a little washing in it. The flat's
// model has a flat front there. Always there: the shut porthole covers it.
import * as THREE from 'three';
import { prop } from '../redroom.ts';

/** The middle of its porthole, and where its white front is. */
export const MOUTH = { x: 6.236, y: .43, z: 4.103, front: 6.267, r: .158 } as const;
const off = (p: THREE.Vector3) => Math.hypot(p.y - MOUTH.y, p.z - MOUTH.z);

/** Takes the front away inside the ring. The meshes get geometries of their own; `made` collects them. False: no such machine there. */
function hole(root: THREE.Object3D, porthole: THREE.Object3D | undefined, made: THREE.BufferGeometry[]) {
  const middle = new THREE.Vector3(MOUTH.x, MOUTH.y, MOUTH.z), box = new THREE.Box3(), meshes: THREE.Mesh[] = [];
  let found = false;
  root.updateMatrixWorld(true);
  const walk = (o: THREE.Object3D) => {
    if (o === porthole) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material)) meshes.push(m);
    o.children.forEach(walk);
  };
  walk(root);
  for (const mesh of meshes) {
    const G = mesh.geometry as THREE.BufferGeometry;
    if (!G.boundingBox) G.computeBoundingBox();
    if (box.copy(G.boundingBox!).applyMatrix4(mesh.matrixWorld).distanceToPoint(middle) > .1) continue;
    const position = G.getAttribute('position'), index = G.index, count = index ? index.count : position.count, whole: number[] = [], fronts: number[][] = [];
    const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    let gone = 0;
    for (let i = 0; i < count; i += 3) {
      const ids = [0, 1, 2].map((k) => index ? index.getX(i + k) : i + k), p = ids.map(at), x = (p[0].x + p[1].x + p[2].x) / 3;
      if (x > 6.15 && x < 6.72 && Math.max(...p.map(off)) < .172) gone++;
      // Large triangles right through the ring: cut below.
      else if ((mesh.material as THREE.Material).name === 'hall_washer_white' && p.every((q) => Math.abs(q.x - MOUTH.front) < .02)) fronts.push(ids);
      else whole.push(...ids);
    }
    if (!gone && !fronts.length) continue;
    found = true;
    const names = Object.keys(G.attributes), size = names.map((n) => G.getAttribute(n).itemSize);
    const data = names.map((n) => { const a = G.getAttribute(n), all: number[] = []; for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) all.push(a.getComponent(i, k)); return all; });
    let next = position.count;
    const points = new Map<number, THREE.Vector3>(), point = (i: number) => { let p = points.get(i); if (!p) points.set(i, p = at(i)); return p; };
    const between = (a: number, b: number) => {
      data.forEach((all, n) => { for (let k = 0; k < size[n]; k++) all.push((all[a * size[n] + k] + all[b * size[n] + k]) / 2); });
      points.set(next, point(a).clone().lerp(point(b), .5));
      return next++;
    };
    const halve = (t: number[], deep: number) => {
      const p = t.map(point), long = [0, 1, 2].map((k) => p[k].distanceTo(p[(k + 1) % 3])), most = Math.max(...long);
      if (Math.max(...p.map(off)) < MOUTH.r) return;
      const r = off(p[0].clone().add(p[1]).add(p[2]).divideScalar(3));
      if (r - most > MOUTH.r || deep > 16) { whole.push(...t); return; }
      if (most < .008) { if (r > MOUTH.r) whole.push(...t); return; }
      const k = long.indexOf(most), x = t[k], y = t[(k + 1) % 3], z = t[(k + 2) % 3], h = between(x, y);
      halve([x, h, z], deep + 1);
      halve([h, y, z], deep + 1);
    };
    for (const t of fronts) halve(t, 0);
    const cut = new THREE.BufferGeometry();
    names.forEach((n, i) => cut.setAttribute(n, new THREE.Float32BufferAttribute(data[i], size[i])));
    cut.setIndex(whole);
    made.push(cut);
    mesh.geometry = cut;
  }
  return found;
}

export function createWasher(root: THREE.Object3D, porthole: THREE.Object3D | undefined, phone: boolean) {
  const made: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [], group = new THREE.Group();
  group.name = 'washer-inside';
  let picture: THREE.CanvasTexture | undefined;
  if (hole(root, porthole, made)) {
    // Its +z goes into the machine (+x).
    group.position.set(MOUTH.x, MOUTH.y, MOUTH.z);
    group.rotation.y = Math.PI / 2;
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, z = 0, x = 0, y = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      made.push(geometry);
      materials.push(material);
      group.add(mesh);
    };
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
      canvas.width = canvas.height = 512;
      if (c) {
        const steel = c.createLinearGradient(0, 0, 0, 512);
        for (const [at, colour] of [[0, '#686c6e'], [.3, '#35393b'], [.75, '#17191a'], [1, '#08090a']] as const) steel.addColorStop(at, colour);
        c.fillStyle = steel;
        c.fillRect(0, 0, 512, 512);
        c.fillStyle = 'rgba(0,0,0,.75)';
        for (let y = 0; y < 14; y++) for (let x = 0; x < 28; x++) { c.beginPath(); c.arc(x * 18.3 + y % 2 * 9, y * 36 + 20, 4.4, 0, 7); c.fill(); }
      }
      picture = new THREE.CanvasTexture(canvas);
      picture.colorSpace = THREE.SRGBColorSpace;
      picture.wrapS = THREE.RepeatWrapping;
    }
    const lit = (options: THREE.MeshBasicMaterialParameters) => prop({ ...options, side: THREE.DoubleSide }, phone, .5);
    add(new THREE.CylinderGeometry(.19, .158, .34, 40, 1, true).rotateX(-Math.PI / 2), lit(picture ? { map: picture } : { color: '#35393b' }), .19);
    add(new THREE.CircleGeometry(.21, 40), lit({ color: '#08090a' }), .355);
    add(new THREE.TorusGeometry(.156, .019, 14, 60), lit({ color: '#4a4e52' }), .02);
    for (const [x, y, z, r, colour] of [[.04, -.1, .2, .062, '#39465c'], [-.06, -.105, .16, .05, '#6d6458'], [0, -.1, .27, .055, '#4a2a2c']] as const) {
      const cloth = new THREE.IcosahedronGeometry(r, 4), p = cloth.getAttribute('position'), n = cloth.getAttribute('normal'), shade = new Float32Array(p.count * 3), base = new THREE.Color(colour);
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i), b = p.getY(i), d = p.getZ(i), fold = 1 + .16 * Math.sin(a * 90 + d * 40) + .12 * Math.sin(b * 110 + a * 60);
        // Lit from above, darker in the folds.
        const k = (.45 + .55 * Math.max(0, n.getY(i))) * (.5 + .6 * (fold - .72) / .56);
        p.setXYZ(i, a * fold * 1.3, b * fold * .55, d * fold);
        shade.set([base.r * k, base.g * k, base.b * k], i * 3);
      }
      cloth.setAttribute('color', new THREE.BufferAttribute(shade, 3));
      add(cloth, lit({ vertexColors: true }), z, x, y);
    }
  }
  return { group, dispose() { for (const g of made) g.dispose(); for (const m of materials) m.dispose(); picture?.dispose(); } };
}
