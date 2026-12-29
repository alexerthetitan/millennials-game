// M-027: what the players open and carry, drawn over the baked flat: a door leaf that swings, a drawer that slides
// out, a lid that lifts (the baked piece stays as it is, a dark opening covers its front while it is open); the items
// as small icons (in an open piece, or lying loose); the toolbox and the fuse box.
import { flowTick, portholeAt, VERMIN } from './vermin.ts';
import { roundNow } from './pause.ts';
import * as THREE from 'three';
import { HZ, ITEMS, NOTEBOOK } from './constants.ts';
import { DOOR_ROOMS, doors, furniture, roomAt, type RoomId } from './level/apartment.ts';
import { toRoom } from './act5/fridge/fall.ts';
import { paintInside } from './act5/fridge/inside.ts';
import { onCoffeeTable, sweptOff, tableAt } from './act2/stage.ts';
import { brokenSax, itemModel, loadItems } from './items/models.ts';
import { outsideOf, STACK } from './balcony/stage.ts';
import { containers, frontPoint, fusePoint, ICONS, TOOLBOX, type Container, type ItemKind, FRIDGE } from './level/items.ts';
import { CARTON_SIZE, createCarton, type Carton } from './carton.ts';
import { SEARCHED, TOP } from './level/stairs.ts';
import { coverSwitch } from './level/kitchen.ts';
import { deskDrawer } from './drawer.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Snapshot } from './protocol.ts';
import type { ApartmentModel } from './level/model.ts';

const ease = (t: number) => t * t * (3 - 2 * t);

/** A canvas texture with `text` drawn in the middle (an emoji icon, or a "2/3" label). */
function label(text: string, { size = 128, font = 92, pill = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size * (pill ? 2 : 1);
  canvas.height = size;
  const g = canvas.getContext('2d')!;
  if (pill) {
    g.fillStyle = 'rgba(15, 18, 30, .78)';
    g.beginPath();
    g.roundRect(4, size * .12, canvas.width - 8, size * .76, size * .38);
    g.fill();
    g.fillStyle = '#ffe2a8';
  }
  g.font = `700 ${font}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, canvas.width / 2, size / 2 + font * .04);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface Opening {
  c: Container;
  /** 0 shut … 1 open, eased on the screen. */
  t: number;
  open: boolean;
  /** Moves with the opening: the swinging leaf, the drawer, the lid. */
  moving: THREE.Object3D;
  /** The dark inside, over the baked front, while it is open. */
  hole: THREE.Mesh;
  root: THREE.Group;
  /** M-030 step 7: the piece's own moving parts from the GLB (drawers slide, doors and flaps swing on their hinge). */
  parts: Part[];
  /** World offset a drawer's contents ride out by when fully open, and the top of the drawer they lie in. */
  slide?: THREE.Vector3;
  top?: number;
  /** M-044: a piece with drawers over flaps (the shoe cabinets): its upper drawer, where a page lies in sight. */
  upper?: { slide: THREE.Vector3; top: number };
  /** M-100: a drawer built for a piece that has none in its model: always drawn, and it slides this far. */
  travel?: number;
  /** M-075: the balcony's top carton draws itself. */
  carton?: Carton;
}

/** Of 1: how tall a thing may stand on a drawer that is `k` open and has come `out` metres. What stands higher than the worktop over it is
 *  pressed under it until it is clear of the front, and grows as it comes out. `deep`: how far behind the front it stands. */
export const standing = (tall: number, room: number, out: number, deep: number, k: number) => {
  const low = Math.min(1, Math.max(.08, room / tall));
  return low + (1 - low) * ease(Math.min(1, Math.max(0, (out - deep) / .08, (k - .75) / .25)));
};

/** One moving part: a pivot group the GLB node now hangs from (at its hinge line, or at the origin for a drawer). */
export interface Part { pivot: THREE.Group; offset?: THREE.Vector3; axis?: THREE.Vector3; angle?: number }

/** Blender's local axes in glTF space (tools/rooms README: X → x, Y → −z, Z → y). */
const AXES: Record<string, THREE.Vector3> = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 0, -1), z: new THREE.Vector3(0, 1, 0) };

/** A drawer's or flap's body (the tray or shelf behind its front panel) was baked inside the cabinet, black: it
 *  takes the light of the front panel (the centre of its largest front-facing triangle, which is always inside its
 *  lightmap island). Only the lightmap uv changes; the colour stays its own. Phones carry no normals, so faces go
 *  by position along `out` (world, unit). */
function relight(node: THREE.Object3D, out: THREE.Vector3, geo: <T extends THREE.BufferGeometry>(g: T) => T) {
  const meshes: THREE.Mesh[] = [];
  node.traverse((m) => { if (m instanceof THREE.Mesh && m.geometry.attributes.uv1) meshes.push(m); });
  const v = new THREE.Vector3();
  const spans = new Map(meshes.map((m) => {
    m.updateMatrixWorld(true);
    const position = m.geometry.attributes.position, ds: number[] = [], box = new THREE.Box3();
    for (let i = 0; i < position.count; i++) {
      box.expandByPoint(v.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld));
      ds.push(v.dot(out));
    }
    const size = box.getSize(new THREE.Vector3());
    return [m, { ds, depth: Math.max(...ds) - Math.min(...ds), area: size.x * size.y + size.y * size.z + size.x * size.z }] as const;
  }));
  const panel = meshes.filter((m) => spans.get(m)!.depth < .1).sort((a, b) => spans.get(b)!.area - spans.get(a)!.area)[0];
  if (!panel) return;
  const { ds } = spans.get(panel)!, top = Math.max(...ds), uv1 = panel.geometry.attributes.uv1;
  const position = panel.geometry.attributes.position, index = panel.geometry.index;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let light: [number, number] | undefined, largest = 0;
  const triangles = (index ? index.count : position.count) / 3;
  for (let t = 0; t < triangles; t++) {
    const [i, j, k] = [0, 1, 2].map((n) => index ? index.getX(t * 3 + n) : t * 3 + n);
    if (ds[i] < top - .003 || ds[j] < top - .003 || ds[k] < top - .003) continue;
    a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, j); c.fromBufferAttribute(position, k);
    const area = b.sub(a).cross(c.sub(a)).length();
    if (area > largest) {
      largest = area;
      light = [(uv1.getX(i) + uv1.getX(j) + uv1.getX(k)) / 3, (uv1.getY(i) + uv1.getY(j) + uv1.getY(k)) / 3];
    }
  }
  if (!light) return;
  for (const m of meshes) {
    if (spans.get(m)!.depth < .1) continue;
    const g = geo(m.geometry.clone()), uv = g.attributes.uv1;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, light[0], light[1]);
    uv.needsUpdate = true;
    m.geometry = g;
  }
}

/** Hang `node` from a new pivot under its parent: a drawer slides `open_max` metres along its axis; a hinge turns
 *  `open_max` degrees about its axis through the edge of the part that makes it swing out of the front (the GLB was
 *  quantized, so the origin is no longer on the hinge line). `front`: the piece's front, world, unit. */
/** M-054: a find thrown on the floor lies tipped over in this. */
const SPILT: Partial<Record<ItemKind, string>> = { sclipici: '#ff7ad9', ulei: '#c98a1e' };
export function rig(node: THREE.Object3D, front: THREE.Vector3, geo: <T extends THREE.BufferGeometry>(g: T) => T): Part | undefined {
  const parent = node.parent;
  const kind = node.userData.open_kind, axis = AXES[node.userData.open_axis as string], max = Number(node.userData.open_max);
  if (!parent || !axis || !Number.isFinite(max) || (kind !== 'drawer' && kind !== 'hinge' && kind !== 'lid')) return undefined;
  parent.updateMatrixWorld(true);
  relight(node, front, geo);
  const inverse = parent.matrixWorld.clone().invert();
  const world = new THREE.Box3().setFromObject(node);
  const box = new THREE.Box3();
  for (let i = 0; i < 8; i++) {
    box.expandByPoint(new THREE.Vector3(i & 1 ? world.max.x : world.min.x, i & 2 ? world.max.y : world.min.y, i & 4 ? world.max.z : world.min.z)
      .applyMatrix4(inverse));
  }
  const pivot = new THREE.Group();
  pivot.name = node.name + '__pivot';
  parent.add(pivot);
  const move = (at: THREE.Vector3) => {
    node.matrix.premultiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    node.matrix.decompose(node.position, node.quaternion, node.scale);
    pivot.position.copy(at);
    pivot.add(node);
  };
  if (kind === 'drawer') {
    move(new THREE.Vector3());
    // Out of the front whatever the sign says: a piece the layout turned round would slide into its wall.
    const offset = axis.clone().multiplyScalar(max);
    if (offset.clone().transformDirection(parent.matrixWorld).dot(front) < 0) offset.negate();
    return { pivot, offset };
  }
  const angle = THREE.MathUtils.degToRad(max);
  const centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const local = front.clone().transformDirection(inverse);
  // The leaf's width: the larger of the two directions across the hinge axis.
  const across = (['x', 'y', 'z'] as const).filter((k) => Math.abs(axis[k]) < .5).sort((a, b) => size[b] - size[a])[0];
  const w = new THREE.Vector3().setComponent('xyz'.indexOf(across), size[across] / 2);
  const swing = (p: THREE.Vector3) => centre.clone().sub(p).applyAxisAngle(axis, angle).add(p).sub(centre).dot(local);
  const a = centre.clone().add(w), b = centre.clone().sub(w);
  move(swing(a) >= swing(b) ? a : b);
  return { pivot, axis, angle };
}

/** A copy of `g` that samples one texel of a piece's own maps (`skin`): its colour and its baked light. A hair of
 *  spread keeps the UV derivatives non-zero (normal maps need them). */
function skinned(g: THREE.BufferGeometry, skin: { uv?: [number, number]; uv1?: [number, number] }) {
  const uv = g.attributes.uv;
  for (const [name, at] of [['uv', skin.uv], ['uv1', skin.uv1]] as const) {
    if (!at || !uv) continue;
    const list = new Float32Array(uv.count * 2);
    for (let i = 0; i < uv.count; i++) { list[i * 2] = at[0] + (uv.getX(i) - .5) * .004; list[i * 2 + 1] = at[1] + (uv.getY(i) - .5) * .004; }
    g.setAttribute(name, new THREE.BufferAttribute(list, 2));
  }
  return g;
}

/** M-164: with the boxes, which stand the other way round while the chase on the balcony is on. */
const turnRound = (o: THREE.Object3D) => { o.position.set(STACK.x - o.position.x, o.position.y, STACK.z - o.position.z); o.rotation.y += Math.PI; };
export function createProps(profile: 'tv' | 'phone' = 'phone') {
  const group = new THREE.Group();
  group.name = 'props';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  const mat = <T extends THREE.Material>(m: T) => { materials.push(m); return m; };
  const wood = mat(new THREE.MeshStandardMaterial({ color: '#b48a5a', roughness: .8 }));
  const white = mat(new THREE.MeshStandardMaterial({ color: '#eceae4', roughness: .6 }));
  const dark = mat(new THREE.MeshBasicMaterial({ color: '#0d0b09' }));
  const red = mat(new THREE.MeshStandardMaterial({ color: '#c33b2e', roughness: .55, metalness: .2 }));
  const grey = mat(new THREE.MeshStandardMaterial({ color: '#8b9097', roughness: .5, metalness: .3 }));
  // A fridge is lit inside (a black void read as a hole, tester M-027); a cardboard box has cardboard walls.
  const fridgeLight = mat(new THREE.MeshBasicMaterial({ color: '#d9e6ec' }));
  /** M-169: the same in its chase, where the picture looks right into it: less of it, or it is a white hole. */
  const fridgeDim = mat(new THREE.MeshBasicMaterial({ color: '#767c7a' }));
  const shelfGlass = mat(new THREE.MeshBasicMaterial({ color: '#b7c9d2' }));
  const cardboard = mat(new THREE.MeshStandardMaterial({ color: '#a27c4e', roughness: .9 }));
  const shapes = new Map<string, THREE.BufferGeometry>();
  const roomOf = new Map<THREE.Object3D, RoomId>();

  // ── The pieces that open ──
  const openings = new Map<string, Opening>();
  for (const c of containers) {
    const n = c.front, along = n.x !== 0;
    const length = (along ? c.box.d : c.box.w) * (c.style === 'drawer' ? Math.min(1, (c.span[1] - c.span[0]) + .15) : 1);
    const width = Math.min(length, c.style === 'drawer' ? 1.2 : 1.6);
    const height = c.high - c.low;
    const f = frontPoint(c);
    const root = new THREE.Group();
    // Local frame: +z out of the front, x along it.
    root.position.set(f.x + n.x * .004, c.low, f.z + n.z * .004);
    root.rotation.y = Math.atan2(n.x, n.z);
    const hole = new THREE.Mesh(geo(new THREE.PlaneGeometry(width * .94, height * .92)), c.id === 'fridge' ? fridgeLight : dark);
    hole.position.set(0, height / 2, .002);
    hole.visible = false;
    root.add(hole);
    if (c.id === 'fridge') {
      // Two glass shelves across the lit inside.
      for (const y of [.36, .66]) {
        const shelf = new THREE.Mesh(geo(new THREE.PlaneGeometry(width * .9, .025)), shelfGlass);
        shelf.position.set(0, height * y - height / 2, .001);
        hole.add(shelf);
      }
    }
    let moving: THREE.Object3D;
    if (c.style === 'doors') {
      // One leaf, hinged at its left edge (M-100: at the right one where the model's is).
      const hinge = new THREE.Group();
      const side = c.flip ? -1 : 1;
      hinge.position.set(-side * width / 2, 0, .01);
      const leaf = new THREE.Mesh(geo(new THREE.BoxGeometry(width, height, .02)), c.id === 'fridge' || c.id === 'washingMachine' ? white : wood);
      leaf.position.set(side * width / 2, height / 2, 0);
      hinge.add(leaf);
      moving = hinge;
    } else if (c.style === 'drawer') {
      const tray = new THREE.Group();
      const depth = Math.min(.4, (along ? c.box.w : c.box.d) * .8);
      const bottom = new THREE.Mesh(geo(new THREE.BoxGeometry(width * .9, .015, depth)), wood);
      bottom.position.set(0, .01, -depth / 2);
      const face = new THREE.Mesh(geo(new THREE.BoxGeometry(width * .94, height * .92, .02)), wood);
      face.position.set(0, height / 2, .01);
      tray.add(bottom, face);
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(geo(new THREE.BoxGeometry(.012, height * .6, depth)), wood);
        wall.position.set(side * width * .45, height * .3, -depth / 2);
        tray.add(wall);
      }
      moving = tray;
    } else {
      // A lid hinged at the back edge of the top. The balcony stack's collider is wider than the box on top of it: its
      // opening is that top box's size, with cardboard walls so it reads as a box opened (tester M-027).
      const shrink = c.id === TOOLBOX ? 1 : .62;
      const depth = (along ? c.box.w : c.box.d) * shrink;
      const hinge = new THREE.Group();
      hinge.position.set(0, height, -depth);
      const lid = new THREE.Mesh(geo(new THREE.BoxGeometry(width, .015, depth)), c.id === TOOLBOX ? red : wood);
      lid.position.set(0, 0, depth / 2);
      hinge.add(lid);
      moving = hinge;
      const across = width * shrink;
      lid.scale.x = shrink;
      hole.geometry = geo(new THREE.PlaneGeometry(across * .94, depth * .94));
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(0, height + .003, -depth / 2);
      if (c.id !== TOOLBOX) {
        const rim = new THREE.Group();
        const wall = (w: number, d: number, x: number, z: number) => {
          const m = new THREE.Mesh(geo(new THREE.BoxGeometry(w, .09, d)), cardboard);
          m.position.set(x, height + .045, z);
          rim.add(m);
        };
        wall(across, .012, 0, 0);
        wall(across, .012, 0, -depth);
        wall(.012, depth, -across / 2, -depth / 2);
        wall(.012, depth, across / 2, -depth / 2);
        hole.userData.rim = rim;
        rim.visible = false;
        root.add(rim);
      }
      if (c.id === TOOLBOX) {
        const body = new THREE.Mesh(geo(new THREE.BoxGeometry(width, height, depth)), red);
        body.position.set(0, height / 2, -depth / 2);
        const handle = new THREE.Mesh(geo(new THREE.BoxGeometry(width * .4, .03, .03)), grey);
        handle.position.set(0, height + .03, -depth / 2);
        root.add(body, handle);
      }
    }
    moving.visible = false;
    root.add(moving);
    group.add(root);
    roomOf.set(root, c.room);
    openings.set(c.id, { c, t: 0, open: false, moving, hole, root, parts: [] });
    // The outline: the piece's front band (from the floor to the top of the opening).
    const shape = geo(new THREE.BoxGeometry(c.box.w, c.high, c.box.d));
    shape.translate(c.box.x + c.box.w / 2, c.high / 2, c.box.z + c.box.d / 2);
    shapes.set(`open:${c.id}`, shape);
  }
  // M-051: Bunica's cabinet, all of it.
  {
    const { box: b, height } = furniture.find((f) => f.id === SEARCHED)!, shape = geo(new THREE.BoxGeometry(b.w, height, b.d));
    shape.translate(b.x + b.w / 2, height / 2, b.z + b.d / 2);
    shapes.set(`search:${SEARCHED}`, shape);
  }

  // ── The fuse box on the hall wall ──
  const fuse = fusePoint();
  const box = new THREE.Mesh(geo(new THREE.BoxGeometry(.06, .34, .26)), grey);
  box.position.set(fuse.x, fuse.y, fuse.z);
  group.add(box);
  roomOf.set(box, 'hall');
  // A yellow bolt on its face, so it reads as the fuse box among the coats.
  const bolt = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: (() => { const t = label('⚡'); textures.push(t); return t; })(), transparent: true })));
  bolt.scale.setScalar(.16);
  bolt.position.set(fuse.x + .05, fuse.y, fuse.z);
  group.add(bolt);
  roomOf.set(bolt, 'hall');

  // ── Items ──
  const icons = new Map<ItemKind, THREE.SpriteMaterial>();
  const icon = (kind: ItemKind) => {
    if (!icons.has(kind)) {
      const map = label(ICONS[kind]);
      textures.push(map);
      icons.set(kind, mat(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })));
    }
    return icons.get(kind)!;
  };
  // M-030 step 10: each item as its low-poly model once items.glb is in, the emoji sprite until then (or for good).
  /** By kind and id: another floor's items count from 1 again (M-032). */
  const sprites = new Map<string, THREE.Object3D>();
  let wreck: THREE.Object3D | undefined;
  // One wrench under the floor, for good: the items' shader compiles with the flat (prepare()), not when the first
  // drawer opens. Frustum-culled, never drawn.
  void loadItems(profile).then((found) => {
    const spanner = found && itemModel('cheie');
    if (!spanner) return;
    spanner.position.set(0, -20, 0);
    group.add(spanner);
    // M-126: the saxophone's own kind of material (colours on its points).
    const horn = itemModel('saxofon');
    if (horn) { horn.position.set(0, -20, 0); group.add(horn); }
  });

  // ── M-044: a page of Sebi's notebook ── one leaf of squared paper, the same for every page; which one it is shows
  // only once it is taken. One waits under the floor, as the wrench does.
  const paper = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 128;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#efe7d4';
    g.fillRect(0, 0, 96, 128);
    g.fillStyle = '#7f9ab8';
    for (let x = 6; x < 96; x += 10) g.fillRect(x, 0, 1, 128);
    for (let y = 6; y < 128; y += 10) g.fillRect(0, y, 96, 1);
    g.fillStyle = '#c0394a';
    g.fillRect(18, 0, 2, 128);
    // Lines of handwriting, too small to read.
    g.strokeStyle = '#1d2a55';
    g.lineWidth = 3;
    for (let y = 24; y < 100; y += 18) {
      g.beginPath();
      g.moveTo(26, y);
      for (let x = 30; x < (y > 80 ? 60 : 88); x += 4) g.lineTo(x, y + (x % 8 ? -4 : 3));
      g.stroke();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    textures.push(map);
    return mat(new THREE.MeshStandardMaterial({ map, roughness: .9, side: THREE.DoubleSide }));
  })();
  const sheet = geo(new THREE.PlaneGeometry(.17, .225, 1, 6));
  // Curled a little, so it catches the light and does not read as a tile.
  for (let i = 0, p = sheet.attributes.position; i < p.count; i++) p.setZ(i, .018 * (p.getY(i) / .1125) ** 2);
  sheet.computeVertexNormals();
  const spare = new THREE.Mesh(sheet, paper);
  spare.position.set(0, -20, 0);
  group.add(spare);
  const pages = new Map<number, THREE.Mesh>();

  /** On `door`, facing the hall. */
  function across(o: THREE.Object3D, door: string) {
    const { x, z, w, d } = doors.find((other) => other.id === door)!.box, wide = w > d;
    // The two rooms are on its minus and its plus side.
    const plus = DOOR_ROOMS.get(door)![1] === 'hall';
    o.position.set(x + w / 2, 0, z + d / 2);
    o.rotation.y = (wide ? 0 : Math.PI / 2) + (plus ? 0 : Math.PI);
    return Math.max(w, d);
  }
  // M-054: the bicycle chain, hung across the door at handle height.
  const chain = new THREE.Group(), LINKS = 15;
  const link = geo(new THREE.TorusGeometry(.036, .011, 6, 12)), steel = mat(new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: .35, metalness: .7 }));
  for (let i = 0; i < LINKS; i++) {
    const ring = new THREE.Mesh(link, steel), t = i / (LINKS - 1) * 2 - 1;
    ring.position.set(t * .42, 1.16 + t * t * .14, .075);
    ring.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, t * .5);
    ring.scale.x = 1.35;
    chain.add(ring);
  }
  // M-103: on both sides of the door, for whoever is shut in with it.
  const within = chain.clone();
  chain.visible = within.visible = false;
  group.add(chain, within);
  roomOf.set(chain, 'hall');
  const blot = geo(new THREE.CircleGeometry(.24, 24)), spills = new Map<string, THREE.Material>();
  const spill = (color: string) => {
    if (!spills.has(color)) spills.set(color, mat(new THREE.MeshStandardMaterial({ color, roughness: .25, metalness: .1 })));
    return spills.get(color)!;
  };
  /** M-110: the oil: see-through gold with a wavy rim, darker towards it, and two bent gleams. The light is in the vertices. */
  const oil = (() => {
    const rim = (a: number) => .45 * (1 + .1 * Math.sin(a * 3 + .6) + .06 * Math.sin(a * 5 + 2)), at: number[] = [], colour: number[] = [], face: number[] = [];
    const strip = (around: number, from: number, to: number, rows: (readonly [share: number, r: number, g: number, b: number, alpha: number])[], y: number) => {
      const first = at.length / 3;
      for (const [share, ...c] of rows) for (let i = 0; i <= around; i++) {
        const a = from + (to - from) * i / around, fade = to - from < 6 ? Math.sin(i / around * Math.PI) : 1;
        at.push(Math.cos(a) * rim(a) * share, y, -Math.sin(a) * rim(a) * share);
        colour.push(c[0], c[1], c[2], c[3] * fade);
      }
      const wide = around + 1;
      for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < around; i++) {
        const p = first + r * wide + i;
        face.push(p, p + wide, p + 1, p + 1, p + wide, p + wide + 1);
      }
    };
    strip(48, 0, Math.PI * 2, [[0, .85, .5, .06, .5], [.7, .8, .44, .04, .58], [.93, .5, .23, .01, .78], [1, .4, .17, 0, 0]], 0);
    strip(12, .5, 1.9, [[.7, 1, .95, .75, 0], [.77, 1, .95, .75, .85], [.83, 1, .95, .75, 0]], .002);
    strip(10, 3.7, 4.5, [[.5, 1, .95, .75, 0], [.56, 1, .95, .75, .6], [.61, 1, .95, .75, 0]], .002);
    const shape = geo(new THREE.BufferGeometry());
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    shape.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4));
    shape.setIndex(face);
    const material = mat(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: .15 })), waiting = new THREE.Mesh(shape, material);
    // Under the floor, as the wrench.
    waiting.position.y = -20;
    group.add(waiting);
    return { shape, material };
  })();

  /** `standing` for a thing `tall` from `base` up, at `at` in that piece's drawer. */
  function pressed(o: Opening, slide: THREE.Vector3, at: { x: number; z: number }, tall: number, base: number) {
    const k = ease(o.t), n = o.c.front, f = frontPoint(o.c), lid = furniture.find((it) => it.id === o.c.id)?.height ?? o.c.high;
    return standing(tall, lid - base - .01, slide.length() * k, (f.x - at.x) * n.x + (f.z - at.z) * n.z, k);
  }
  /** What update() wants shown; a TV feed (show()) hides further what is not in its rooms. */
  const want = (o: THREE.Object3D, v: boolean) => { o.userData.want = v; o.visible = v; };
  let last = roundNow(), tick = -Infinity, flat: number | undefined;
  /** M-169: the fridge in its chase: how far its door is open (1: all the way), and the whole of it over its foot (radians). */
  let fridge: { open: number; tilt: number } | undefined;
  function lean(to?: { open: number; tilt: number }) {
    const o = openings.get(FRIDGE);
    if (!o || !to && !fridge) return;
    fridge = to;
    // What shines in it goes with it.
    const f = frontPoint(o.c), at = toRoom({ x: f.x, y: o.c.low, z: f.z + .004 }, to?.tilt ?? 0);
    o.root.position.set(at.x, at.y, at.z); o.root.rotation.z = -(to?.tilt ?? 0);
    // (After update(): the door is where the hands are in the same picture.)
    if (to && !fridgeDim.map) { fridgeDim.map = paintInside(); fridgeDim.needsUpdate = true; }
    o.hole.material = to ? fridgeDim : fridgeLight;
    for (const shelf of o.hole.children) shelf.visible = !to;
    // (M-197: shut in it, whatever the server has.)
    if (to) o.hole.visible = to.open > .02;
    if (to) for (const part of o.parts) if (part.axis) part.pivot.quaternion.setFromAxisAngle(part.axis, part.angle! * to.open);
  }
  /** `filming`: this page shows the washing machine's film (M-129). */
  function update(state: Snapshot, now: number, fine = state.tick, filming = false) {
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    const view = state.items;
    // The first picture, another round, another flat, or a page that slept: things are where they ended up.
    const away = state.tick < tick || state.tick - tick > HZ || state.stairs?.floor !== flat;
    tick = state.tick;
    flat = state.stairs?.floor;
    const turned = state.phase === 'playing' && outsideOf(state.moment);
    // Openings ease towards open or shut.
    for (const o of openings.values()) {
      o.open = !!view?.open.includes(o.c.id);
      if (o.carton) {
        const floor = state.stairs?.floor, horror = state.act === 3;
        o.carton.update({ open: o.open, untaped: !!view?.untaped, now, snap: away, horror, dark: !horror && state.dark.includes(o.c.room), note: floor === undefined || floor === 0 || floor >= TOP });
        // M-164: with the stack it is on.
        o.carton.group.position.set(turned ? STACK.x : 0, 0, turned ? STACK.z : 0);
        o.carton.group.rotation.y = turned ? Math.PI : 0;
        o.moving.visible = o.hole.visible = false;
        continue;
      }
      const step = dt * 1000 / ITEMS.swingMs;
      o.t = Math.max(0, Math.min(1, o.t + (o.open ? step : -step)));
      const k = o.c.id === FRIDGE && fridge ? fridge.open : ease(o.t);
      // M-129: in the washing machine's film the porthole follows the hand that pulls it.
      const film = o.c.id === VERMIN.washer ? state.vermin?.film : undefined;
      if (film) { o.t = 1; for (const part of o.parts) if (part.axis) part.pivot.quaternion.setFromAxisAngle(part.axis, Math.sign(part.angle!) * portholeAt((flowTick(state.tick, now) - film.since) / HZ, filming ? undefined : Math.abs(part.angle!))); continue; }
      for (const part of o.parts) {
        if (part.offset) part.pivot.position.copy(part.offset).multiplyScalar(k);
        else part.pivot.quaternion.setFromAxisAngle(part.axis!, part.angle! * k);
      }
      // (The world shows every prop once at load to compile it: the stand-ins are hidden again here every frame.)
      if (o.parts.length) { o.moving.visible = false; o.hole.visible = o.c.id === 'fridge' && o.t > 0; continue; }
      // The balcony lid hangs from the props group itself (the feeds' show() reads `want`).
      if (o.moving.parent === group) want(o.moving, o.t > 0); else o.moving.visible = !!o.travel || o.t > 0;
      o.hole.visible = o.t > 0;
      if (o.hole.userData.rim) (o.hole.userData.rim as THREE.Object3D).visible = o.t > 0;
      // Swung well back, so the leaf does not cover the view of the inside (tester M-027).
      if (o.c.style === 'doors') o.moving.rotation.y = (o.c.flip ? k : -k) * 2.25;
      else if (o.c.style === 'drawer') o.moving.position.z = k * (o.travel ?? .32);
      else o.moving.rotation.x = -k * 1.9;
    }
    // Items: loose ones always, the ones inside only once their piece is open.
    const seen = new Set<string>();
    let shelved = 0;
    // M-131: what lies on the coffee table goes with it.
    const shoved = state.moment?.kind === 'chase' ? tableAt(state.moment, fine) : undefined, off = shoved?.z && state.moment?.kind === 'chase' ? sweptOff(state.moment, fine) : undefined;
    for (const thing of view?.things ?? []) {
      // M-129: what lies in the washing machine would hide the rat: it is there once the film is over.
      if (state.vermin?.film && thing.in === VERMIN.washer) continue;
      // M-169: nor does anything stand in the fridge while they fight over its door: right before the first camera, and it goes over.
      if (thing.in === FRIDGE && state.moment?.kind === 'chase' && state.moment.id === 'fridge') continue;
      const o = thing.in ? openings.get(thing.in) : undefined;
      // In a drawer that slides it lies from the first moment it moves, both ways.
      if (o && !o.carton && (o.slide ? o.t <= 0 : o.t < .5)) continue;
      const key = thing.kind + thing.id;
      seen.add(key);
      let sprite = sprites.get(key);
      if (sprite && (sprite as THREE.Sprite).isSprite && itemModel(thing.kind)) {
        group.remove(sprite);
        roomOf.delete(sprite);
        sprite = undefined;
      }
      if (!sprite) {
        const model = o?.carton ? itemModel(thing.kind, .16, CARTON_SIZE[thing.kind]) : itemModel(thing.kind);
        const spilt = thing.thrown && SPILT[thing.kind];
        if (model && spilt) {
          // M-054: tipped over in what came out of it.
          const wide = thing.kind === 'ulei', pool = wide ? new THREE.Mesh(oil.shape, oil.material) : new THREE.Mesh(blot, spill(spilt));
          if (!wide) pool.rotation.x = -Math.PI / 2;
          pool.position.y = -.004;
          model.rotation.z = Math.PI / 2;
          model.position.set(.05, .05, 0);
          sprite = new THREE.Group().add(pool, model);
          sprite.rotation.y = thing.id * 2.399;
        } else if (model) {
          model.rotation.y = thing.id * 2.399; // the golden angle: neighbours never lie alike
          sprite = model;
        } else {
          sprite = new THREE.Sprite(icon(thing.kind));
          sprite.scale.setScalar(.2);
        }
        sprite.userData.size = { tall: new THREE.Box3().setFromObject(sprite).getSize(new THREE.Vector3()).y, y: sprite.scale.y };
        sprites.set(key, sprite);
        group.add(sprite);
      }
      roomOf.set(sprite, roomAt(thing));
      if (o?.carton) { want(sprite, o.carton.place(thing.kind, sprite)); if (turned) turnRound(sprite); continue; }
      // A sprite is drawn around its centre, a model stands on its base: the base goes where the icon's middle was,
      // less its half height.
      const sink = (sprite as THREE.Sprite).isSprite ? 0 : .09;
      // In a drawer, it rides out with it. Behind a door it would sit under the dark inside (a plane on the front),
      // so it floats just in front of it; in a box it sits in the open mouth, over the lid's hole.
      const style = o?.c.style, { tall, y: full } = sprite.userData.size as { tall: number; y: number };
      sprite.scale.y = full * (o?.slide ? pressed(o, o.slide, thing, tall, (o.top ?? thing.y) - .02) : 1);
      if (o?.slide) {
        // M-030: in a real drawer, on its bottom, riding out with it.
        const k = ease(o.t);
        sprite.position.set(thing.x + o.slide.x * k, (o.top ?? thing.y) + .07 - sink, thing.z + o.slide.z * k);
      } else if (o?.c.id === 'fridge' && o.parts.length) {
        // On the fridge's two lit shelves, every other one up a shelf.
        const n = o.c.front, index = shelved++;
        sprite.position.set(thing.x + n.x * .19, o.c.low + (index % 2 ? .48 : .18) - sink, thing.z + n.z * .19);
      } else {
        const out = style === 'drawer' ? ease(o!.t) * .32 : style === 'doors' ? .17 : 0;
        const lift = style === 'box' ? (o!.top ?? o!.c.high) - thing.y + .07 : thing.in ? .08 : .1;
        sprite.position.set(thing.x + (o ? o.c.front.x * out : 0), thing.y + lift - sink, thing.z + (o ? o.c.front.z * out : 0));
        if (shoved?.z && !thing.in && !thing.thrown && onCoffeeTable(thing)) {
          sprite.position.x += shoved.x + off!.aside; sprite.position.z += shoved.z - off!.far;
          sprite.position.y = Math.max(lift - sink, sprite.position.y - off!.down);
        }
      }
    }
    for (const [id, sprite] of sprites) {
      if (seen.has(id)) continue;
      group.remove(sprite);
      roomOf.delete(sprite);
      sprites.delete(id);
    }
    // M-192: the saxophone, once it has broken: it falls from their hands and stays.
    const broken = view?.broken;
    if (broken && !wreck) { wreck = brokenSax(); if (wreck) { for (const part of wreck.children) part.traverse((o) => { if ((o as THREE.Mesh).isMesh) geo((o as THREE.Mesh).geometry); }); group.add(wreck); } }
    if (wreck) {
      want(wreck, !!broken);
      if (broken) {
        roomOf.set(wreck, roomAt(broken));
        const t = Math.max(0, (state.tick - broken.tick) / HZ);
        wreck.position.set(broken.x, .01 + Math.max(0, 1.05 - 4.9 * t * t), broken.z);
        wreck.rotation.y = broken.yaw;
      }
    }
    // M-044: the pages, leaning in the open piece with their face to whoever opened it.
    const lying = new Set<number>();
    for (const page of view?.pages ?? []) {
      const o = openings.get(page.in);
      if (!o || !o.carton && (o.slide || o.upper ? o.t <= 0 : o.t < .5) || state.vermin?.film && page.in === VERMIN.washer) continue;
      lying.add(page.id);
      let leaf = pages.get(page.id);
      if (!leaf) {
        leaf = new THREE.Mesh(sheet, paper);
        leaf.rotation.order = 'YXZ';
        pages.set(page.id, leaf);
        group.add(leaf);
      }
      if (o.carton) { want(leaf, o.carton.placePage(leaf)); if (turned) turnRound(leaf); roomOf.set(leaf, o.c.room); continue; }
      const n = o.c.front, k = ease(o.t), at = leaf.position, drawer = o.slide ? { slide: o.slide, top: o.top ?? page.y } : o.upper;
      const stands = drawer ? pressed(o, drawer.slide, page, .2, drawer.top) : 1;
      leaf.scale.y = stands;
      if (drawer) at.set(page.x + drawer.slide.x * k, drawer.top + .1 * stands, page.z + drawer.slide.z * k);
      else if (o.c.id === 'fridge' && o.parts.length) at.set(page.x + n.x * .2, o.c.low + .34, page.z + n.z * .2);
      else {
        const out = o.c.style === 'drawer' ? k * .32 : o.c.style === 'doors' ? .18 : 0;
        at.set(page.x + n.x * out, (o.c.style === 'box' ? o.top ?? o.c.high : page.y) + .12, page.z + n.z * out);
      }
      // Steeper where it is seen from the front, flatter in a drawer or a box, seen from above.
      const upright = o.c.style === 'doors' && !drawer;
      // On an item's spot in a drawer or a box it lies behind it, so what is taken first is in sight.
      if (!upright && view!.things.some((t) => t.in === page.in && !t.thrown && Math.hypot(t.x - page.x, t.z - page.z) < NOTEBOOK.beside)) { at.x -= n.x * .13; at.z -= n.z * .13; }
      leaf.rotation.set(upright ? -.35 : -.85, Math.atan2(n.x, n.z), .12);
      roomOf.set(leaf, o.c.room);
    }
    for (const [id, leaf] of pages) {
      if (lying.has(id)) continue;
      group.remove(leaf);
      roomOf.delete(leaf);
      pages.delete(id);
    }
    if (view?.chain) {
      const { door } = view.chain;
      across(chain, door);
      across(within, door);
      within.rotation.y += Math.PI;
      roomOf.set(within, DOOR_ROOMS.get(door)!.find((room) => room !== 'hall')!);
    }
    want(chain, !!view?.chain);
    want(within, !!view?.chain);
  }

  /** TV feeds: only what is in a room the feed sees. */
  function show(seen: ReadonlySet<RoomId>) {
    for (const child of group.children) {
      const room = roomOf.get(child);
      child.visible = (child.userData.want ?? true) && (!room || seen.has(room));
    }
  }

  /** M-118: how far the open drawer `id` has brought its things out, and the height they lie at; undefined while it is shut. */
  function drawer(id: string) {
    const o = openings.get(id);
    if (!o?.slide || o.t <= .02) return undefined;
    const k = ease(o.t);
    return { x: o.slide.x * k, z: o.slide.z * k, top: o.top ?? o.c.high, open: k };
  }
  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    for (const o of openings.values()) o.carton?.dispose();
  }
  /** M-030 step 7: the loaded flat's own moving parts and skins replace the stand-in leaf, drawer and lid. Called once
   *  the model is in the scene. */
  function attach(model: ApartmentModel) {
    coverSwitch(model, geo);
    model.relight();
    for (const o of openings.values()) {
      const c = o.c, front = new THREE.Vector3(c.front.x, 0, c.front.z);
      const nodes = (model.openParts ?? []).filter((p) => p.id === c.id);
      if (nodes.length) {
        // M-100: the outline of a bank of drawers is the drawers themselves.
        if (c.piece) {
          const boxes = nodes.map(({ node }) => {
            const b = new THREE.Box3().setFromObject(node), size = b.getSize(new THREE.Vector3()), at = b.getCenter(new THREE.Vector3());
            return new THREE.BoxGeometry(size.x, size.y, size.z).translate(at.x, at.y, at.z);
          });
          shapes.set(`open:${c.id}`, geo(mergeGeometries(boxes)));
          for (const b of boxes) b.dispose();
        }
        o.parts = nodes.map((p) => rig(p.node, front, geo)).filter((p): p is Part => !!p);
        const drawers = o.parts.filter((p) => p.offset);
        if (drawers.length && drawers.length < o.parts.length) {
          const [first] = drawers.map((d) => ({ d, top: new THREE.Box3().setFromObject(d.pivot).max.y })).sort((a, b) => b.top - a.top);
          o.upper = { top: first.top, slide: first.d.offset!.clone().transformDirection(first.d.pivot.parent!.matrixWorld).multiplyScalar(first.d.offset!.length()) };
        }
        if (drawers.length && drawers.length === o.parts.length) {
          // Their contents ride out with the drawers (the mean slide, in world space) and lie on the drawer's floor.
          const slide = new THREE.Vector3();
          for (const d of drawers) slide.add(d.offset!.clone().transformDirection(d.pivot.parent!.matrixWorld).multiplyScalar(d.offset!.length()));
          o.slide = slide.divideScalar(drawers.length);
          // On the drawer: its body is a closed box in the model, an item inside would not show.
          o.top = Math.max(...nodes.map((p) => new THREE.Box3().setFromObject(p.node).max.y));
        }
        o.moving.visible = false;
        if (c.id === 'fridge') {
          // The inside: a lit box on the body's front, the door's size, with two glass shelves (the door keeps its photo).
          const door = new THREE.Box3().setFromObject(nodes[0].node), size = door.getSize(new THREE.Vector3());
          const width = Math.max(size.x, size.z) * .92, height = size.y * .9;
          o.hole.geometry = geo(new THREE.BoxGeometry(width, height, .05));
          o.hole.material = fridgeLight;
          o.root.updateMatrixWorld(true);
          o.hole.position.set(o.root.worldToLocal(door.getCenter(new THREE.Vector3())).x, (door.min.y + door.max.y) / 2 - c.low, -.02);
          for (const shelf of o.hole.children) shelf.position.z = .026;
          (o.hole.children[0] as THREE.Mesh).position.y = .18 + c.low - (door.min.y + door.max.y) / 2 - .04;
          (o.hole.children[1] as THREE.Mesh).position.y = .48 + c.low - (door.min.y + door.max.y) / 2 - .04;
        }
        continue;
      }
      const skin = model.skins?.get(c.id);
      if (!skin) continue;
      o.carton = createCarton(model, skin);
      if (o.carton) {
        group.add(o.carton.group);
        roomOf.set(o.carton.group, c.room);
        o.moving.visible = o.hole.visible = false;
        if (o.hole.userData.rim) (o.hole.userData.rim as THREE.Object3D).removeFromParent();
        continue;
      }
      if (c.piece) {
        const made = deskDrawer(c, skin, model, geo);
        o.root.remove(o.moving);
        o.root.add(made.drawer);
        o.moving = made.drawer;
        model.relight();
        o.travel = made.travel;
        o.slide = front.clone().multiplyScalar(made.travel);
        o.top = made.floor;
        // The dark of the compartment behind it: what stands in there does not show over the open drawer.
        o.hole.geometry = geo(new THREE.PlaneGeometry(made.width, c.high - c.low));
        o.hole.position.set(0, (c.high - c.low) / 2, -.03);
        shapes.set(`open:${c.id}`, geo(new THREE.BoxGeometry(front.x ? .03 : made.width, c.high - c.low, front.x ? made.width : .03)
          .translate(o.root.position.x, (c.low + c.high) / 2, o.root.position.z)));
        continue;
      }
      const material = mat(skin.material.clone());
      materials.pop(); // shared with the flat: a clone would compile a new program; use the piece's own
      material.dispose();
      const own = skin.material;
      if (c.style === 'box' && c.id !== TOOLBOX) {
        // The balcony stack: the lid is the top box's own size and look, hinged at its back (no tray wider than it).
        const b = skin.box, n = c.front, size = b.getSize(new THREE.Vector3());
        const along = n.x !== 0, across = along ? size.z : size.x, depth = along ? size.x : size.z;
        const centre = b.getCenter(new THREE.Vector3());
        const hinge = new THREE.Group();
        hinge.position.set(centre.x - n.x * depth / 2, b.max.y + .008, centre.z - n.z * depth / 2);
        // Yaw first, then the lid's lift about its own hinge line (update() sets rotation.x).
        hinge.rotation.order = 'YXZ';
        hinge.rotation.y = Math.atan2(n.x, n.z);
        const lid = new THREE.Mesh(skinned(geo(new THREE.BoxGeometry(across, .012, depth)), skin), own);
        lid.position.set(0, 0, depth / 2);
        hinge.add(lid);
        hinge.visible = false;
        o.root.remove(o.moving);
        group.add(hinge);
        roomOf.set(hinge, c.room);
        o.moving = hinge;
        o.top = b.max.y;
        o.hole.geometry = geo(new THREE.PlaneGeometry(across * .9, depth * .9));
        o.hole.rotation.x = -Math.PI / 2;
        // The dark mouth: over the top box itself (the collider is wider than the box).
        o.root.updateMatrixWorld(true);
        o.hole.position.copy(o.root.worldToLocal(new THREE.Vector3(centre.x, b.max.y + .004, centre.z)));
        const rim = o.hole.userData.rim as THREE.Object3D | undefined;
        if (rim) { rim.removeFromParent(); o.hole.userData.rim = undefined; }
      } else {
        // A drawer (or leaf) of the piece's own material and colour.
        o.moving.traverse((m) => {
          if (!(m instanceof THREE.Mesh)) return;
          m.geometry = skinned(m.geometry, skin);
          m.material = own;
        });
      }
    }
    for (const { c, slide } of openings.values()) {
      const shut = shapes.get(`open:${c.id}`);
      if (c.piece && slide && shut) shapes.set(`open:${c.id}:out`, geo(shut.clone().translate(slide.x, slide.y, slide.z)));
    }
  }

  return { group, update, lean, show, shapes, drawer, dispose, attach };
}
