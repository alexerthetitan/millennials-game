// M-074: the leaves of the two wardrobes with doors, on every screen. The server only says who is hidden where (`hidden`): the doors open
// for them, close to a crack behind them, and open again when they come out or are found. Sebi's logic knows nothing of it.
import * as THREE from 'three';
import { board, cloth, plain } from './covers.ts';
import { ajar, DOORED, HIDING, nookOf, toNook, WIDE, type Nook } from './level/hiding.ts';
import { RADIUS } from './level/motion.ts';
import type { Snapshot } from './protocol.ts';

interface Leaf { pivot: THREE.Group; inside: THREE.Mesh; sign: 1 | -1; width: number; hinge: number; angle: number }
interface Wardrobe {
  nook: Nook; leaves: Leaf[]; plane: number; lining: THREE.Group; cell: THREE.Group; paint: THREE.MeshBasicMaterial[];
  /** 0 shut, 1 ajar, 2 wide. */
  v: number; who?: string; since: number; mode: 'shut' | 'in' | 'out' | 'found';
}
/** The boards inside each, in its own wood. */
const WOOD: Readonly<Record<string, readonly number[]>> = { gamingWardrobe: [92, 74, 64], livingWardrobe: [150, 116, 78] };
const CLOTHES = [[150, 60, 66], [74, 92, 128], [178, 168, 150], [66, 104, 78], [120, 84, 132]];

/** Whoever hides there. A dropped phone holds nothing: whoever came in after it counts. */
export function whoIsIn(players: Snapshot['players'], id: string, was?: string): string | undefined {
  const all = players.filter((p) => p.hidden === id && !p.ghost), here = all.filter((p) => p.connected);
  return (here.find((p) => p.character === was) ?? here[0] ?? all[0])?.character ?? undefined;
}

/** How far the doors stand open `t` seconds after the change, from `v0`. */
export function doorsAt(mode: Wardrobe['mode'], t: number, v0: number) {
  const to = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k)), H = HIDING;
  if (mode === 'in') return t < H.hold ? to(v0, 2, t / H.open) : to(2, 1, (t - H.hold) / H.close);
  if (mode === 'out') return t < H.stay ? to(v0, 2, t / H.leave) : to(2, 0, (t - H.stay) / H.close);
  if (mode === 'found') return t < H.gape ? to(v0, 2, t / H.burst) : to(2, 0, (t - H.gape) / H.close);
  return 0;
}

export function createWardrobes(root: THREE.Object3D) {
  const list: Wardrobe[] = [];
  root.updateMatrixWorld(true);
  for (const id of DOORED) {
    const nodes: THREE.Object3D[] = [];
    // The leaf itself, not its meshes (`…_left_1`, one per material).
    root.traverse((node) => { if (new RegExp(`__${id}__open_door_(left|right)$`).test(node.name)) nodes.push(node); });
    const nook = nookOf(id);
    if (!nook || nodes.length !== 2 || !nodes[0].parent) continue;
    // Its own axes: +z is the way out. Under the piece itself, so it is moved, shown and hidden with it.
    const anchor = new THREE.Group();
    anchor.name = 'doors__' + id;
    anchor.position.set(nook.x, 0, nook.z);
    anchor.rotation.y = nook.turn;
    anchor.updateMatrixWorld(true);
    const into = anchor.matrixWorld.clone().invert(), v = new THREE.Vector3();
    const boxes = nodes.map((node) => {
      const box = new THREE.Box3();
      node.traverse((mesh) => {
        if (!(mesh instanceof THREE.Mesh)) return;
        const p = mesh.geometry.attributes.position, m = into.clone().multiply(mesh.matrixWorld);
        for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
      });
      return { node, box };
    }).sort((a, b) => a.box.min.x - b.box.min.x);
    nodes[0].parent.attach(anchor);
    const [a, b] = boxes.map((x) => x.box), plane = Math.min(a.min.z, b.min.z), middle = (a.max.x + b.min.x) / 2;
    const low = a.min.y, top = a.max.y, wide = b.max.x - a.min.x, wood = WOOD[id], paint: THREE.MeshBasicMaterial[] = [];
    const leaves = boxes.map(({ node, box }, i): Leaf => {
      const pivot = new THREE.Group(), width = box.max.x - box.min.x, hinge = i ? box.max.x : box.min.x, sign = i ? 1 : -1;
      pivot.position.set(hinge, 0, plane);
      anchor.add(pivot);
      pivot.updateWorldMatrix(true, false);
      pivot.attach(node);
      node.updateMatrix();
      const inside = new THREE.Mesh(new THREE.PlaneGeometry(width - .004, box.max.y - box.min.y - .01), plain({ map: board(wood, !i), side: THREE.DoubleSide }));
      inside.position.set(-sign * width / 2, (box.max.y + box.min.y) / 2, -.003);
      pivot.add(inside);
      paint.push(inside.material);
      return { pivot, inside, sign, width, hinge, angle: 0 };
    });
    // Seen from the room while they are open: the back, and a few things on the rail with a little light on them.
    const lining = new THREE.Group(), h = top - low, dark = wood.map((c) => c * .55);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(wide - .05, h - .06), plain({ map: board(dark.map((c) => c * 1.6), true) }));
    back.position.set(middle, low + h / 2, plane - (wide > .8 ? .34 : .22));
    lining.add(back);
    paint.push(back.material);
    const n = wide > .8 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const piece = cloth(CLOTHES[i], (wide - .16) / n * .92, .78 + .07 * (i * 3 % 4), undefined, .55), tall = (piece.geometry as THREE.PlaneGeometry).parameters.height;
      piece.position.set(middle + (i - (n - 1) / 2) * (wide - .16) / n, top - .2 - tall / 2, back.position.z + .05 + .012 * (i % 2));
      lining.add(piece);
      paint.push(piece.material);
    }
    // The own phone's: nothing of the room past the leaves' edges.
    const cell = new THREE.Group(), black = plain({ color: '#040303' });
    const wall = (w: number, tall: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, tall, d), black); m.position.set(x, y, z); cell.add(m); };
    for (const side of [-1, 1]) wall(.05, 2.4, .5, middle + side * (wide / 2 - .015), 1.2, plane - .25);
    wall(wide + .06, .6, .02, middle, top + .29, plane + .01);
    wall(wide + .06, .3, .02, middle, low - .14, plane + .01);
    lining.visible = cell.visible = false;
    anchor.add(lining, cell);
    const width = leaves[0].width;
    list.push({ nook: { ...nook, side: middle, out: plane - .021, gap: .021 + width * Math.sin(ajar(width)), room: width - (width > .4 ? .17 : .08) }, leaves, plane, lining, cell, paint, v: 0, since: -Infinity, mode: 'shut' });
  }
  const from = new Map<string, number>();
  let last: number | undefined, floor: number | undefined;

  function pose(w: Wardrobe, bodies: readonly { side: number; out: number }[], dt: number) {
    for (const leaf of w.leaves) {
      const small = ajar(leaf.width), goal = w.v <= 1 ? small * w.v : small + (WIDE - small) * (w.v - 1);
      let angle = goal;
      // Nobody is swept through: a leaf stops at whoever stands before it.
      for (const at of bodies) {
        const x = (leaf.hinge - at.side) * leaf.sign, z = at.out - w.plane, far = Math.hypot(x, z);
        if (z <= 0 || far > leaf.width + RADIUS) continue;
        angle = Math.min(angle, Math.max(leaf.angle < goal ? leaf.angle : 0, Math.atan2(z, x) - Math.asin(Math.min(1, RADIUS / far))));
      }
      // Held back and free again: on at its own pace, no jump.
      if (dt >= 0 && angle > leaf.angle) angle = Math.min(angle, leaf.angle + dt * WIDE / HIDING.burst);
      leaf.angle = angle;
      leaf.pivot.rotation.y = leaf.sign * angle;
      leaf.inside.visible = angle > 0;
    }
    w.lining.visible = w.v > 0;
    // prepare() showed it: only the eye inside sees it (inside()).
    w.cell.visible = false;
  }

  /** `me`: the own phone's player, whose doors do not stop at themself.
   *  `now`: the round's clock, ms. `mine`: the spot of this phone's own player, and what the picture does with it. */
  function update(state: Pick<Snapshot, 'players' | 'sebi' | 'stairs' | 'act' | 'dark'>, now: number, mine?: { id?: string; calm?: boolean; shut?: boolean }, me?: string) {
    const dt = last === undefined ? 0 : (now - last) / 1000, jump = last === undefined || dt > 1 || dt < 0 || state.stairs?.floor !== floor;
    last = now;
    floor = state.stairs?.floor;
    for (const w of list) {
      const id = w.nook.id, who = whoIsIn(state.players, id, w.who);
      if (jump) Object.assign(w, { who, mode: who ? 'in' : 'shut', since: now - 60_000 });
      else if (who !== w.who) {
        const before = w.who, gone = who ? undefined : state.players.find((p) => p.character === before);
        from.set(id, w.v);
        Object.assign(w, { mode: who ? 'in' : gone?.held ? 'found' : 'out', since: now });
        w.who = who;
      }
      w.v = doorsAt(w.mode, (now - w.since) / 1000, from.get(id) ?? 0);
      if (mine?.id === id && mine.calm) w.v = 1;
      if (mine?.id === id && mine.shut) w.v = 0;
      const bodies = [...state.players.filter((p) => !p.hidden && !p.ghost && p.character !== me), ...state.sebi && !state.sebi.away && !state.sebi.ceiling ? [state.sebi] : []]
        .map((p) => toNook(w.nook, p));
      pose(w, w.v || w.leaves[0].angle ? bodies : [], jump ? -1 : dt);
      const dim = (state.act === 3 ? .35 : 1) * (state.dark.includes(id.startsWith('gaming') ? 'gaming' : 'living') ? .6 : 1);
      for (const m of w.paint) m.color.setScalar(dim);
    }
  }
  return {
    update,
    /** Measured from the model: the crack's own middle and plane. */
    nook: (id: string) => list.find((w) => w.nook.id === id)?.nook,
    /** The own phone's eye is inside this one. */
    inside(id: string | undefined) { for (const w of list) { w.cell.visible = w.nook.id === id; if (w.cell.visible) w.lining.visible = false; } },
    prepare() { for (const w of list) { w.lining.visible = w.cell.visible = true; for (const leaf of w.leaves) leaf.inside.visible = true; } },
    /** Everybody is out and the doors stand shut (the win scene). */
    still() { for (const w of list) { w.v = 0; w.mode = 'shut'; w.who = undefined; w.cell.visible = false; for (const leaf of w.leaves) leaf.angle = 0; pose(w, [], -1); } },
  };
}
export type Wardrobes = ReturnType<typeof createWardrobes>;
