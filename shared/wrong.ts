// M-051, floor 23: its seven wrong things and the glow of a hint. M-105: real-looking ones, and each burns to ash when it is found
// (burn.ts). What is wrong is in ANOMALIES (shared/level/stairs.ts), what is left of it in the snapshot.
import * as THREE from 'three';
import { createFire, BURNS, type Ash, type Start } from './burn.ts';
import { HZ } from './constants.ts';
import { WALL_HEIGHT, type RoomId } from './level/apartment.ts';
import type { ApartmentModel } from './level/model.ts';
import { PC_SEAT } from './level/seats.ts';
import { ANOMALIES, TOP, type Anomaly } from './level/stairs.ts';
import { NIGHT_TV, solid } from './lowpoly.ts';
import { DOOR_PICTURE, type Real } from './real/models.ts';
import { canvas, prop } from './redroom.ts';
import type { Snapshot } from './protocol.ts';

type Ctx = CanvasRenderingContext2D;
type V = [number, number, number];
type Id = Anomaly['id'];

/** The red door, 62 x 190 cm about the middle of its foot: the frame stands out of the wall, the leaf lies back in it, its four panels
 *  further back. One picture over it all. */
function door() {
  const W = .62, H = 1.9, at: number[] = [], uv: number[] = [];
  type Edge = readonly [x0: number, y0: number, x1: number, y1: number];
  const corners = ([x0, y0, x1, y1]: Edge, z: number): V[] => ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const).map(([x, y]) => [x / 100 - W / 2, y / 100, z / 100]);
  const quad = (p: V[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { at.push(...p[i]); uv.push((p[i][0] + W / 2) / W, p[i][1] / H); } };
  /** The four sides between two outlines at two depths. */
  const step = (a: Edge, za: number, b: Edge, zb: number) => { const p = corners(a, za), q = corners(b, zb); for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; quad([p[i], p[n], q[n], q[i]]); } };
  const inner = ([x0, y0, x1, y1]: Edge, by: number): Edge => [x0 + by, y0 + by, x1 - by, y1 - by];
  const front: Edge = [.3, 0, 61.7, 189.7], leaf: Edge = [5.5, .8, 56.5, 184.5];
  step([0, 0, 62, 190], 0, front, 4.5);
  step(front, 4.5, [5.2, .6, 56.8, 184.8], 4.5);
  step([5.2, .6, 56.8, 184.8], 4.5, leaf, 2);
  const xs = [leaf[0], 11, 28.6, 33.4, 51, leaf[2]], ys = [leaf[1], 14, 82, 104, 176, leaf[3]];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const field: Edge = [xs[i], ys[j], xs[i + 1], ys[j + 1]];
    if (i % 2 === 0 || j % 2 === 0) { quad(corners(field, 2)); continue; }
    step(field, 2, inner(field, 1.2), .6);
    step(inner(field, 1.2), .6, inner(field, 4.6), 1.6);
    quad(corners(inner(field, 4.6), 1.6));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
function clock(c: Ctx) {
  c.fillStyle = '#0a0000'; c.fillRect(0, 0, 128, 60);
  c.fillStyle = '#ff2a1a'; c.font = '700 46px ui-monospace, Menlo, monospace'; c.textAlign = 'center'; c.fillText('23:00', 64, 46);
}
function halo(c: Ctx) { for (let r = 64; r > 0; r--) { c.fillStyle = 'rgba(255,214,90,.03)'; c.beginPath(); c.arc(64, 64, r, 0, 7); c.fill(); } }

/** How bright each is painted. */
const GAIN = { feet: 1.25, tub: 1.3, cake: 1.35, door: .8 };
/** Where the fire takes hold of each: a share of its box, west to east, foot to top, north to south. */
const LIT_AT: Record<Id, Start> = { portrait: [0, 0, .5], clock: [1, .5, .5], door: [.5, 0, .5], tub: [0, 1, .5], feet: [.5, 1, .5], chair: [.5, 1, .5], cake: [.5, 1, .5] };
/** Milliseconds of a frame that may go into what they will burn as. */
const WORK_MS = 3;
/** `photo`: a picture from its files, `portrait`: the one that hangs in the living room. Both are freed by the stairwell. */
export function createWrong(model: ApartmentModel, phone: boolean, real: Real, photo: (files: readonly string[], plain: string) => THREE.Texture, portrait: THREE.Texture) {
  const group = new THREE.Group(), textures: THREE.Texture[] = [], geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  group.name = 'floor-23';
  const picture = (w: number, h: number, draw: (c: Ctx) => void) => { const t = canvas(w, h, draw); textures.push(t); return t; };
  const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => { const mesh = new THREE.Mesh(geometry, material); parent.add(mesh); geometries.push(geometry); return mesh; };
  const paint = <M extends THREE.MeshBasicMaterial>(material: M, by = 1) => { material.color.multiplyScalar(by); materials.push(material); return material; };
  /** Unlit on the TV, whose night grade brightens every feed. */
  const dim = <M extends THREE.MeshBasicMaterial>(material: M, by: number) => paint(material, phone ? 1 : NIGHT_TV * by);
  const place = (id: Id) => ANOMALIES.find((a) => a.id === id)!;
  const fire = createFire(phone), flames: THREE.Mesh[] = [];
  group.add(fire.group);
  const things = new Map<Id, { node: THREE.Group; room: RoomId; ash: Ash }>();
  /** What burns, and since when: two can be found within one fire's time. */
  const burning = new Map<Id, number>();
  /** Its file came after all: what it burns as is made anew. */
  const again = (id: Id) => () => { if (!burning.has(id)) things.get(id)?.ash.rest(); };
  const add = (id: Id, y: number, build: (node: THREE.Group, a: Anomaly) => void) => {
    const a = place(id), node = new THREE.Group();
    node.position.set(a.x, y, a.z);
    node.rotation.y = Math.atan2(a.normal.x, a.normal.z);
    build(node, a);
    group.add(node);
    things.set(id, { node, room: a.room, ash: fire.ash(node, LIT_AT[id], flames) });
  };
  const painted = (id: keyof typeof GAIN, map?: THREE.Texture) => paint(prop(map ? { map } : { vertexColors: true }, phone, .3), GAIN[id]);
  const wood = paint(prop({ vertexColors: true }, phone, .22));
  // The portrait hangs in a thin frame, like the room's other pictures.
  add('portrait', place('portrait').y, (node, { w, h }) => {
    put(node, new THREE.PlaneGeometry(w, h).translate(0, 0, .03), dim(prop({ map: portrait }, phone, .22), 2.4));
    put(node, solid([-1, 1].flatMap((k) => [{ at: [k * w / 2, 0, .03] as V, size: [.022, h + .022, .03] as V, color: '#2a1c14' }, { at: [0, k * h / 2, .03] as V, size: [w, .022, .03] as V, color: '#2a1c14' }])), wood);
  });
  add('clock', place('clock').y, (node, { w, h }) => {
    put(node, new THREE.PlaneGeometry(w, h).translate(0, 0, .03), dim(new THREE.MeshBasicMaterial({ map: picture(128, 60, clock) }), 2.4));
    put(node, solid([{ at: [0, 0, -.015], size: [w + .03, h + .03, .08], color: '#17171b' }]), wood);
  });
  add('door', 0, (node) => {
    put(node, door(), painted('door', photo(DOOR_PICTURE, '#4a1216')));
    put(node, real.piece('knob', 'all', [0, 0, .03, .025, .025, .03, '#6b5a34'], again('door')), painted('door')).position.set(.213, .975, .02);
  });
  add('tub', .46, (node) => { put(node, real.piece('tub', 'all', [0, 0, -.27, .76, .03, .28, '#050607'], again('tub')), painted('tub')); });
  add('feet', 0, (node) => { put(node, real.piece('feet', 'all', [0, .06, 0, .15, .06, .13, '#cfa996'], again('feet')), painted('feet')); });
  add('cake', .86, (node) => {
    node.scale.setScalar(.92);
    put(node, real.piece('cake', 'all', [0, .1, 0, .15, .1, .15, '#5b3322'], again('cake')), painted('cake'));
    const light = paint(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), phone ? 1 : 1.2), flame = real.piece('flame', 'all', [0, .012, 0, .005, .012, .005, '#ffc24a']);
    for (let i = 0; i < 5; i++) {
      const one = put(node, flame, light), turn = i / 5 * Math.PI * 2;
      one.position.set(Math.cos(turn) * .085, .245, Math.sin(turn) * .085);
      flames.push(one);
    }
  });
  // The room's own gaming chair, from its ceiling: as long as it hangs there it is gone from the desk.
  const desk: THREE.Mesh[] = [];
  model.root.updateMatrixWorld(true);
  // Not what hangs on its meshes: floor 1's cloth over them comes and goes with its floor (decor/dresser.ts).
  const own = (node: THREE.Object3D) => { if (node instanceof THREE.Mesh) desk.push(node); else node.children.forEach(own); };
  model.root.traverse((node) => { if (node.userData.furniture === PC_SEAT && node.parent?.userData.furniture !== PC_SEAT) own(node); });
  add('chair', WALL_HEIGHT, (node) => {
    node.rotation.set(Math.PI, .7, 0, 'YXZ');
    const box = new THREE.Box3();
    for (const mesh of desk) box.expandByObject(mesh);
    // A flat without that chair (its layout, a test) still has something to find.
    if (!desk.length) { put(node, solid([{ at: [0, .5, 0], size: [.5, 1, .5], color: '#26262c' }]), wood); return; }
    const down = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    for (const mesh of desk) {
      const twin = new THREE.Mesh(mesh.geometry, mesh.material);
      twin.matrixAutoUpdate = false;
      twin.matrix.multiplyMatrices(down, mesh.matrixWorld);
      node.add(twin);
    }
  });

  // The glow: a soft light around it and a small mark above, for the TV too.
  const shine = dim(new THREE.SpriteMaterial({ map: picture(128, 128, halo), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }) as never, 3) as unknown as THREE.SpriteMaterial;
  const aura = new THREE.Sprite(shine), pin = put(group, new THREE.OctahedronGeometry(.06), dim(new THREE.MeshBasicMaterial({ color: '#ffd21f' }), 3.4));
  aura.renderOrder = 3;
  group.add(aura);

  let on = false, odd: readonly string[] = [], lit: Anomaly | undefined;
  return {
    group, textures,
    /** The USE outline around each. */
    shape({ id, x, y, z, w, h, normal }: Anomaly) {
      if (id === 'chair') return new THREE.BoxGeometry(.6, 1.05, .6).rotateY(.7).translate(x, WALL_HEIGHT - .525, z);
      if (id === 'tub') return new THREE.BoxGeometry(1.62, .05, .6).translate(x, .535, z - .275);
      if (id === 'feet') return new THREE.BoxGeometry(.19, .09, .3).translate(x - .07, .045, z);
      if (id === 'cake') return new THREE.CylinderGeometry(.19, .19, .28, 16).translate(x, y, z);
      return new THREE.BoxGeometry(w, h, .05).rotateY(Math.atan2(normal.x, normal.z)).translate(x + normal.x * .03, y, z + normal.z * .03);
    },
    update(state: Snapshot, time: number) {
      const s = state.stairs;
      const was = on;
      on = s?.floor === TOP;
      if (!on) {
        odd = [];
        lit = undefined;
        burning.clear();
        for (const { ash } of things.values()) ash.rest();
        return;
      }
      const before = odd, find = s!.find;
      odd = s!.odd ?? [];
      for (const [id, { ash }] of things) {
        const since = find?.id === id ? find.tick / HZ : undefined;
        if (odd.includes(id)) { if (burning.delete(id)) ash.rest(); }
        // The snapshot names only the last find: of two at once the other is known by being gone. A page that comes later sees the last one burn.
        else if (!burning.has(id) && (was ? before.includes(id) : since !== undefined && time - since < BURNS)) burning.set(id, since ?? time);
      }
      for (const [id, start] of burning) {
        const { ash } = things.get(id)!;
        // Found before its fire was made (a page that has just come): it stands there until it is, and burns then.
        if (!ash.ready) { if (ash.work(WORK_MS * 2)) burning.set(id, Math.max(start, time)); }
        else if (time - start < BURNS) ash.burn(Math.max(0, time - start));
        else { burning.delete(id); ash.rest(); }
      }
      // What they burn as is made while nobody has found them yet, a little every frame, one after the other.
      if (![...things.values()].some(({ ash }) => ash.unseen)) for (const [id, { ash }] of things) if (odd.includes(id) && !ash.ready) { ash.work(WORK_MS); break; }
      flames.forEach((flame, i) => {
        flame.scale.set(1 - .08 * Math.sin(time * 13 + i), .9 + .2 * Math.sin(time * 9 + i * 2), 1);
        flame.rotation.set(.12 * Math.sin(time * 5 + i), 0, .12 * Math.sin(time * 6.3 + i * 3));
      });
      lit = s!.glow && place(s!.glow.id as Id);
      if (lit) {
        const beat = .8 + .2 * Math.sin(time * 4);
        aura.position.set(lit.x + lit.normal.x * .1, lit.y, lit.z + lit.normal.z * .1);
        aura.scale.setScalar((Math.max(lit.w, lit.h) + .7) * beat);
        pin.position.set(lit.x + lit.normal.x * .12, Math.min(WALL_HEIGHT - .15, lit.y + lit.h / 2 + .2 + .04 * Math.sin(time * 5)), lit.z + lit.normal.z * .12);
        pin.rotation.y = time * 2;
      }
    },
    show(seen: ReadonlySet<RoomId> | undefined) {
      const drawn = (room: RoomId) => on && (!seen || seen.has(room));
      for (const [id, { node, room, ash }] of things) {
        const fires = burning.has(id) && ash.ready;
        node.visible = drawn(room) && (odd.includes(id) || burning.has(id)) && !fires;
        ash.group.visible = on && (fires ? drawn(room) : ash.unseen);
      }
      fire.show();
      const hangs = on && (odd.includes('chair') || burning.has('chair'));
      for (const mesh of desk) mesh.visible = !hangs;
      aura.visible = pin.visible = !!lit && drawn(lit.room);
    },
    /** The room as it is on every other floor, until the next show(). */
    bare() { for (const mesh of desk) mesh.visible = true; },
    dispose() { fire.dispose(); for (const it of [...geometries, ...materials]) it.dispose(); },
  };
}
