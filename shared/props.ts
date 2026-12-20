// M-027: what the players open and carry, drawn over the baked flat: a door leaf that swings, a drawer that slides
// out, a lid that lifts (the baked piece stays as it is, a dark opening covers its front while it is open); the items
// as small icons (in an open piece, or lying loose); the build spots' "N/3"; the toolbox and the fuse box.
import * as THREE from 'three';
import { ITEMS } from './constants.ts';
import { doors, roomAt, type RoomId } from './level/apartment.ts';
import { BARRICADE_DOOR, BUILD_HEIGHT, buildPoint, containers, frontPoint, fusePoint, ICONS, TOOLBOX, type Container, type ItemKind } from './level/items.ts';
import { mountPoint } from './level/apartment.ts';
import type { Snapshot } from './protocol.ts';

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
}

export function createProps() {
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
      // One leaf, hinged at its left edge.
      const hinge = new THREE.Group();
      hinge.position.set(-width / 2, 0, .01);
      const leaf = new THREE.Mesh(geo(new THREE.BoxGeometry(width, height, .02)), c.id === 'fridge' || c.id === 'washingMachine' ? white : wood);
      leaf.position.set(width / 2, height / 2, 0);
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
    openings.set(c.id, { c, t: 0, open: false, moving, hole, root });
    // The outline: the piece's front band (from the floor to the top of the opening).
    const shape = geo(new THREE.BoxGeometry(c.box.w, c.high, c.box.d));
    shape.translate(c.box.x + c.box.w / 2, c.high / 2, c.box.z + c.box.d / 2);
    shapes.set(`open:${c.id}`, shape);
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
  const sprites = new Map<number, THREE.Sprite>();

  // ── Build spots ──
  const counts = new Map<string, THREE.SpriteMaterial>();
  const count = (text: string) => {
    if (!counts.has(text)) {
      const map = label(text, { size: 64, font: 40, pill: true });
      textures.push(map);
      counts.set(text, mat(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })));
    }
    return counts.get(text)!;
  };
  const tags = new Map<string, THREE.Sprite>();
  // The barricade's boards across the door, the trap's socks and oil.
  const leaf = doors.find((d) => d.id === BARRICADE_DOOR)!.box;
  const boards = new THREE.Group();
  const across = leaf.w > leaf.d;
  for (const y of [.75, 1.35]) {
    const board = new THREE.Mesh(geo(new THREE.BoxGeometry(across ? leaf.w + .2 : .03, .14, across ? .03 : leaf.d + .2)), wood);
    board.position.set(leaf.x + leaf.w / 2 + (across ? 0 : .06), y, leaf.z + leaf.d / 2 + (across ? .06 : 0));
    board.rotation[across ? 'z' : 'x'] = y > 1 ? .12 : -.1;
    boards.add(board);
  }
  boards.visible = false;
  group.add(boards);
  roomOf.set(boards, 'hall');
  const trap = buildPoint('trap');
  const puddle = new THREE.Mesh(geo(new THREE.CircleGeometry(.32, 20)),
    mat(new THREE.MeshStandardMaterial({ color: '#d8b84a', roughness: .05, metalness: .3, transparent: true, opacity: .7 })));
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(trap.x, .006, trap.z);
  puddle.visible = false;
  group.add(puddle);
  roomOf.set(puddle, 'living');

  /** What update() wants shown; a TV feed (show()) hides further what is not in its rooms. */
  const want = (o: THREE.Object3D, v: boolean) => { o.userData.want = v; o.visible = v; };
  let last = performance.now();
  /** `eye`: the phone's own player (build tags show up close, or once a part is in); none on the TV. */
  function update(state: Snapshot, now: number, eye?: { x: number; z: number }) {
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    const view = state.items;
    // Openings ease towards open or shut.
    for (const o of openings.values()) {
      o.open = !!view?.open.includes(o.c.id);
      const step = dt * 1000 / ITEMS.swingMs;
      o.t = Math.max(0, Math.min(1, o.t + (o.open ? step : -step)));
      const k = ease(o.t);
      o.moving.visible = o.t > 0;
      o.hole.visible = o.t > 0;
      if (o.hole.userData.rim) (o.hole.userData.rim as THREE.Object3D).visible = o.t > 0;
      // Swung well back, so the leaf does not cover the view of the inside (tester M-027).
      if (o.c.style === 'doors') o.moving.rotation.y = -k * 2.25;
      else if (o.c.style === 'drawer') o.moving.position.z = k * .32;
      else o.moving.rotation.x = -k * 1.9;
    }
    // Items: loose ones always, the ones inside only once their piece is open.
    const seen = new Set<number>();
    for (const thing of view?.things ?? []) {
      const o = thing.in ? openings.get(thing.in) : undefined;
      if (o && o.t < .5) continue;
      seen.add(thing.id);
      let sprite = sprites.get(thing.id);
      if (!sprite) {
        sprite = new THREE.Sprite(icon(thing.kind));
        sprite.scale.setScalar(.2);
        sprites.set(thing.id, sprite);
        group.add(sprite);
      }
      // In a drawer, it rides out with it. Behind a door it would sit under the dark inside (a plane on the front),
      // so it floats just in front of it; in a box it sits in the open mouth, over the lid's hole.
      const style = o?.c.style;
      const out = style === 'drawer' ? ease(o!.t) * .32 : style === 'doors' ? .17 : 0;
      const lift = style === 'box' ? o!.c.high - thing.y + .07 : thing.in ? .08 : .1;
      sprite.position.set(thing.x + (o ? o.c.front.x * out : 0), thing.y + lift, thing.z + (o ? o.c.front.z * out : 0));
      roomOf.set(sprite, roomAt(thing));
    }
    for (const [id, sprite] of sprites) {
      if (seen.has(id)) continue;
      group.remove(sprite);
      roomOf.delete(sprite);
      sprites.delete(id);
    }
    // Build spots: "N/total" over each one still in play (the jam's follows the thermostat).
    const stat = state.heat?.thermostat;
    for (const build of view?.builds ?? []) {
      let tag = tags.get(build.id);
      if (!tag) {
        tag = new THREE.Sprite(count('0/3'));
        tag.scale.set(.36, .18, 1);
        tag.renderOrder = 5;
        tags.set(build.id, tag);
        group.add(tag);
      }
      const at = buildPoint(build.id, stat?.room, mountPoint);
      // Up close, or once someone has put a part in: a room full of "0/3" tags read as clutter (tester M-027).
      const near = !!eye && Math.hypot(eye.x - at.x, eye.z - at.z) <= 2.5;
      const gone = build.done || build.until !== undefined || build.n === 0 && !near
        || build.id === 'jam' && (!stat || stat.carried || state.red && state.red.thermostat !== 'hung');
      want(tag, !gone);
      if (gone) continue;
      tag.material = count(`${build.n}/${build.total}`);
      tag.position.set(at.x, BUILD_HEIGHT[build.id], at.z);
      roomOf.set(tag, build.id === 'barricade' ? 'hall' : roomAt(at));
    }
    const barricade = view?.builds.find((b) => b.id === 'barricade');
    want(boards, !!barricade?.until);
    want(puddle, !!view?.builds.find((b) => b.id === 'trap')?.until);
  }

  /** TV feeds: only what is in a room the feed sees. */
  function show(seen: ReadonlySet<RoomId>) {
    for (const child of group.children) {
      const room = roomOf.get(child);
      child.visible = (child.userData.want ?? true) && (!room || seen.has(room));
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  }
  return { group, update, show, shapes, dispose };
}
