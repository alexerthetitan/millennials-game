// M-106: what the possessed head can do: grind its jaw from side to side, look at somebody, and lower two heavy lids. The model has no shapes for it, so
// its loose pieces (face, teeth, tongue, the two eyes) are told apart by where they are, and their points moved on the page. The lids are
// two pieces of a ball round the eyes, with the skin that lies above them on her face.
import * as THREE from 'three';
import { clamp, ss } from './attack.ts';
import type { Face } from './grapple.ts';

const V = THREE.Vector3;
/** The pieces: their boxes, in the head's own units. The phone's file is the same head a little aside. */
const PIECES = {
  face: [[-.546, -1, -.593], [.576, .929, .787]], teeth: [[-.189, -.232, .254], [.21, -.018, .64]], tongue: [[-.118, -.226, .175], [.14, -.086, .563]],
  right: [[-.264, .187, .488], [-.098, .35, .584]], left: [[.106, .18, .488], [.273, .343, .585]],
} as const;
type Piece = keyof typeof PIECES;
const TEETH_AT = .0105, EYE_Z = .497;

/** How much of the jaw's way a point goes. */
function follows(piece: Piece | undefined, x: number, y: number, z: number) {
  if (piece === 'tongue') return .6;
  if (piece === 'teeth') return ss(0, .003, -.1605 + (.62 - z) * .1 - y);
  if (piece !== 'face') return 0;
  const line = -.153 + (.62 - z) * .17 + .81 * x * x;
  return ss(-.01, .05, line - y) * ss(-.05, .32, z) * (1 - ss(.42, .72, -y)) * (1 - ss(.3, .5, Math.abs(x)));
}

export type Head = ReturnType<typeof createHead>;
/** `skin`: the lids' material: her head's, with vertex colours. Before the head's first draw. */
export function createHead(mesh: THREE.SkinnedMesh, skin: THREE.Material) {
  const g = mesh.geometry, from = g.attributes.position, uv = g.attributes.uv, count = from.count, index = g.index!.array;
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { base[i * 3] = from.getX(i); base[i * 3 + 1] = from.getY(i); base[i * 3 + 2] = from.getZ(i); }
  // ── Its pieces: what hangs together by a face or by a shared place ──
  const parent = Int32Array.from({ length: count }, (_, i) => i), find = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const seen = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(base[i * 3] * 1e4)},${Math.round(base[i * 3 + 1] * 1e4)},${Math.round(base[i * 3 + 2] * 1e4)}`, other = seen.get(key);
    if (other === undefined) seen.set(key, i); else parent[find(i)] = find(other);
  }
  for (let i = 0; i < index.length; i += 3) { parent[find(index[i])] = find(index[i + 1]); parent[find(index[i + 1])] = find(index[i + 2]); }
  const boxes = new Map<number, THREE.Box3>(), p = new V();
  for (let i = 0; i < count; i++) {
    const root = find(i);
    let box = boxes.get(root);
    if (!box) boxes.set(root, box = new THREE.Box3());
    box.expandByPoint(p.fromArray(base, i * 3));
  }
  const list = [...boxes], middle = (box: THREE.Box3) => (box.min.x + box.max.x) / 2;
  const off = (box: THREE.Box3, [min, max]: (typeof PIECES)[Piece], aside?: number) => Math.abs(box.min.y - min[1]) + Math.abs(box.max.y - max[1]) + Math.abs(box.min.z - min[2]) + Math.abs(box.max.z - max[2])
    + Math.abs(box.max.x - box.min.x - max[0] + min[0]) + (aside === undefined ? 0 : Math.abs(middle(box) - (min[0] + max[0]) / 2 - aside));
  const nearest = (piece: Piece, aside?: number) => list.reduce((a, b) => off(b[1], PIECES[piece], aside) < off(a[1], PIECES[piece], aside) ? b : a);
  const teeth = nearest('teeth'), shift = middle(teeth[1]) - TEETH_AT, roots = new Map<number, Piece>();
  const box = {} as Record<Piece, THREE.Box3>;
  for (const piece of Object.keys(PIECES) as Piece[]) {
    const [root, its] = nearest(piece, shift);
    // Another model than the one this was measured on: better a still face than a torn one.
    if (off(its, PIECES[piece], shift) > .15) { console.warn(`granny: her ${piece} is not where it was`); continue; }
    roots.set(root, piece);
    box[piece] = its;
  }
  const whole = roots.size === Object.keys(PIECES).length, moving: number[] = [], share: number[] = [], balls: Record<'left' | 'right', number[]> = { left: [], right: [] };
  if (whole) for (let i = 0; i < count; i++) {
    const piece = roots.get(find(i));
    if (piece === 'left' || piece === 'right') { balls[piece].push(i); continue; }
    const k = follows(piece, base[i * 3] - shift, base[i * 3 + 1], base[i * 3 + 2]);
    if (k > 0) { moving.push(i); share.push(k); }
  }
  // Points of its own: the file's are 16-bit, in one buffer with everything else.
  const points = new THREE.BufferAttribute(base.slice(), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', points);
  const to = points.array as Float32Array;

  const bone = mesh.skeleton.bones.findIndex((b) => b.name === 'Head'), holder = mesh.skeleton.bones[bone];
  /** From the head's own units into its bone. */
  const fit = mesh.skeleton.boneInverses[bone].clone().multiply(mesh.bindMatrix), rest = new THREE.Quaternion();
  mesh.skeleton.boneInverses[bone].clone().invert().decompose(new V(), rest, new V());

  // ── The eyes and their lids ──
  const eyes = whole ? (['right', 'left'] as const).map((side) => {
    const its = box[side], c = new V(middle(its), (its.min.y + its.max.y) / 2, EYE_Z), ids = balls[side];
    let r = 0;
    for (const i of ids) r = Math.max(r, p.fromArray(base, i * 3).distanceTo(c));
    // Her skin's place in the picture at (x, y): the nearest to whoever looks at her.
    const faces: number[] = [];
    for (let i = 0; i < index.length; i += 3) if (roots.get(find(index[i])) === 'face') {
      const [a, b, d] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      if (Math.max(base[a + 2], base[b + 2], base[d + 2]) > 0 && Math.min(base[a], base[b], base[d]) < c.x + r && Math.max(base[a], base[b], base[d]) > c.x - r && Math.max(base[a + 1], base[b + 1], base[d + 1]) > c.y + r) faces.push(i);
    }
    const place = (x: number, y: number) => {
      let best = -Infinity, u = 0, v = 0;
      for (const i of faces) {
        const a = index[i], b = index[i + 1], d = index[i + 2], ax = base[a * 3], ay = base[a * 3 + 1], bx = base[b * 3] - ax, by = base[b * 3 + 1] - ay, dx = base[d * 3] - ax, dy = base[d * 3 + 1] - ay;
        const area = bx * dy - by * dx;
        if (!area) continue;
        const k = ((x - ax) * dy - (y - ay) * dx) / area, l = (bx * (y - ay) - by * (x - ax)) / area;
        if (k < 0 || l < 0 || k + l > 1) continue;
        const z = base[a * 3 + 2] * (1 - k - l) + base[b * 3 + 2] * k + base[d * 3 + 2] * l;
        if (z > best) { best = z; u = uv.getX(a) * (1 - k - l) + uv.getX(b) * k + uv.getX(d) * l; v = uv.getY(a) * (1 - k - l) + uv.getY(b) * k + uv.getY(d) * l; }
      }
      return [u, v];
    };
    const nx = 16, ny = 10, at: number[] = [], its2d: number[] = [], colour: number[] = [], order: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const a = (i / nx - .5) * 2.5, b = j / ny * 1.75, far = r * (j ? 1.075 : 1.045);
      at.push(Math.sin(a) * far, Math.sin(b) * Math.cos(a) * far, Math.cos(b) * Math.cos(a) * far);
      its2d.push(...place(c.x + Math.sin(a) * r * .95, c.y + r * (1.12 + .75 * j / ny)));
      // Darker at its edge and in the corners.
      const k = (j === 0 ? .25 : j === 1 ? .7 : 1) * (1 - .45 * Math.pow(Math.abs(i / nx - .5) * 2, 2));
      colour.push(.8 * k, .5 * k, .41 * k);
      if (j < ny && i < nx) { const o = j * (nx + 1) + i, over = o + nx + 1; order.push(o, o + 1, over, o + 1, over + 1, over); }
    }
    const piece = new THREE.BufferGeometry();
    piece.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    piece.setAttribute('uv', new THREE.Float32BufferAttribute(its2d, 2));
    piece.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    piece.setIndex(order);
    piece.computeVertexNormals();
    return { c, ids, piece };
  }) : [];
  let moved = false;
  const look = new V(), way = new V(), turned = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), world = new THREE.Matrix4();
  const lids = eyes.map(({ piece, c }, i) => {
    const lid = new THREE.Mesh(piece, skin);
    lid.name = 'Lid' + i;
    lid.visible = lid.matrixAutoUpdate = false;
    lid.matrix.copy(fit).multiply(world.makeTranslation(c));
    holder.add(lid);
    return lid;
  });
  return {
    rest, lids,
    /** Every frame while she has somebody; then once without a word. After her bones are where they stay. */
    set(it: Face | undefined) {
      if (!whole || !it && !moved) return;
      moved = !!it;
      const { x, y } = it?.jaw ?? { x: 0, y: 0 };
      for (let n = 0; n < moving.length; n++) { const i = moving[n] * 3; to[i] = base[i] + x * share[n]; to[i + 1] = base[i + 1] + y * share[n]; }
      if (it) look.copy(it.look).applyMatrix4(world.multiplyMatrices(holder.matrixWorld, fit).invert());
      eyes.forEach(({ c, ids }, n) => {
        if (it) {
          way.copy(look).sub(c).normalize();
          turned.setFromEuler(euler.set(-clamp(-.24, .24, Math.asin(way.y)) - it.pitch, clamp(-.3, .3, Math.atan2(way.x, way.z)) + it.yaw, 0));
        } else turned.identity();
        for (const i of ids) p.fromArray(base, i * 3).sub(c).applyQuaternion(turned).add(c).toArray(to, i * 3);
        const lid = lids[n], shut = it?.shut ?? 0;
        lid.visible = shut > .02;
        if (!lid.visible) return;
        lid.matrix.compose(c, turned.setFromAxisAngle(way.set(1, 0, 0), 1.75 * shut - 1.02), way.set(1, 1, 1)).premultiply(fit);
        lid.matrixWorldNeedsUpdate = true;
      });
      points.needsUpdate = true;
    },
  };
}
