// M-130: what act 1's chases are about, so that it can be seen when its word comes: the bill in his hand, the blanket beside the radiator
// and then over it, the slipper in his hand and through the air. Made once, in code; nothing loads and nothing compiles mid-round.
import * as THREE from 'three';
import type { ChaseView } from '../chases.ts';
import type { Point, RoomId } from '../level/apartment.ts';
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { createBathAir } from './steam.ts';
import { FLIES, GRABS, LANDS, pair, reaches } from './slipper.ts';
import { foldedAt, FOLDED, HUNG, radiatorAt } from './blanket.ts';

/** How high it passes: over somebody who ducks. */
const OVER = 1.42, HEAD = 1.58;
/** Metres it goes on past them; and how far it springs back from a head. */
const PAST = 1.3, BACK = .45;
const EDGE = .02;

/** The gas bill: red head, lines, the sum in a box. (No canvas: the node tests have none.) */
function paper() {
  const w = 48, h = 68, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const up = h - 1 - y, line = up > 18 && up < 44 && up % 5 < 2 && x > 5 && x < (up % 3 ? 42 : 30), sum = up > 49 && up < 61 && x > 18 && x < 43, inner = up > 51 && up < 59 && x > 20 && x < 41;
    const c = up < 13 ? [196, 40, 34] : sum && !inner ? [196, 40, 34] : inner && (x + 2) % 6 < 4 && up > 53 && up < 57 ? [30, 30, 34] : line ? [120, 124, 134] : [244, 241, 232];
    data.set([...c, 255], (y * w + x) * 4);
  }
  const map = new THREE.DataTexture(data, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const sheet = new THREE.PlaneGeometry(.21, .297, 1, 8), at = sheet.attributes.position;
  // Folded in three: it never hangs flat.
  for (let i = 0; i < at.count; i++) at.setZ(i, .018 * Math.abs(Math.sin((at.getY(i) / .297 + .5) * Math.PI * 1.5)));
  sheet.computeVertexNormals();
  return new THREE.Mesh(sheet, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .9 }));
}
/** A check in two colours, woven coarsely. */
function wool() {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = x % 32 < 12, b = y % 32 < 12, k = .9 + .1 * ((x + y) % 2), c = a && b ? [92, 34, 30] : a || b ? [150, 62, 46] : [214, 178, 128];
    data.set([c[0] * k, c[1] * k, c[2] * k, 255], (y * n + x) * 4);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide });
}
/** Three layers, each a rounded slab, not quite one on the other. */
function folded(cloth: THREE.Material) {
  const group = new THREE.Group(), high = FOLDED.h / 3;
  for (let i = 0; i < 3; i++) {
    const slab = new THREE.BoxGeometry(FOLDED.w - i * .012, high, FOLDED.d - i * .01, 10, 4, 8), at = slab.attributes.position;
    for (let k = 0; k < at.count; k++) {
      const x = at.getX(k) / FOLDED.w * 2, z = at.getZ(k) / FOLDED.d * 2, edge = Math.max(Math.abs(x) ** 6, Math.abs(z) ** 6);
      at.setY(k, at.getY(k) * (1 - .55 * edge) + .006 * Math.sin(x * 5 + i * 2) * Math.cos(z * 4));
    }
    slab.computeVertexNormals();
    const layer = new THREE.Mesh(slab, cloth);
    layer.position.set(.008 * (i - 1), high * (i + .5), .006 * (1 - i));
    layer.rotation.y = .05 * (i - 1);
    group.add(layer);
  }
  return group;
}
/** Over the radiator: up its back, over the top, down the front in soft folds, the hem not straight. Its origin: the floor under the front. */
function hung(cloth: THREE.Material) {
  const { w, out, top, down } = HUNG, deep = .1, rows = 26, sheet = new THREE.PlaneGeometry(w, 1, 28, rows), at = sheet.attributes.position, uv = sheet.attributes.uv;
  const length = deep + down;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), s = (.5 - at.getY(i)) * length, fall = Math.max(0, s - deep) / down, fold = Math.sin(x * 17 + .8) * .6 + Math.sin(x * 31 + 2) * .4;
    const round = Math.min(1, Math.max(0, (s - deep + .05) / .1)), hem = fall ** 3 * .03 * Math.sin(x * 9 + 1);
    at.setXYZ(i, x * (1 + .03 * fall), top - .05 * round * round - Math.max(0, s - deep - .02) + hem, s < deep ? -deep + s + EDGE : EDGE + out * .35 * Math.sin(Math.PI * Math.min(1, fall * .8 + .1)) * .5 + fold * .02 * fall);
    uv.setXY(i, x * 1.6, s * 1.6);
  }
  sheet.computeVertexNormals();
  return new THREE.Mesh(sheet, cloth);
}
/** A felt slipper: a sole, and the upper over the front half. Its toe towards +z. */
function slipper() {
  const shape = new THREE.Shape();
  shape.moveTo(-.036, -.12);
  shape.bezierCurveTo(-.045, -.155, .045, -.155, .036, -.12);
  shape.bezierCurveTo(.034, -.05, .058, .03, .05, .09);
  shape.bezierCurveTo(.04, .15, -.04, .15, -.05, .09);
  shape.bezierCurveTo(-.058, .03, -.034, -.05, -.036, -.12);
  const sole = new THREE.ExtrudeGeometry(shape, { depth: .014, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 10 });
  sole.rotateX(Math.PI / 2);
  const upper = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  upper.scale(.054, .062, .1);
  upper.translate(0, 0, .044);
  const group = new THREE.Group(), felt = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 }), rim = new THREE.TorusGeometry(.043, .013, 8, 20);
  // A woolly rim round the opening, leaning back over it.
  rim.rotateX(-.5);
  rim.translate(0, .022, -.022);
  group.add(new THREE.Mesh(sole, felt('#c9b48c')), new THREE.Mesh(upper, felt('#8c2f39')), new THREE.Mesh(rim, felt('#e9e0cc')));
  return group;
}

export function createAct1Props() {
  const group = new THREE.Group(), cloth = wool(), bill = paper(), pile = folded(cloth), spread = hung(cloth), shoe = slipper(), other = slipper(), air = createBathAir();
  group.name = 'act1';
  group.add(air.group);
  for (const it of [bill, pile, spread, shoe, other]) { it.visible = false; group.add(it); }
  let where: RoomId | undefined;
  const step = new THREE.Vector3(), palm = new THREE.Vector3(), turn = new THREE.Quaternion(), thrown = new THREE.Vector3();
  /** The mark of the last throw, and where it flies to. */
  let threw: string | undefined;
  const to = { x: 0, z: 0 };

  /** `hand`: his right one, if he is drawn; `feet` too; `beat`: the tick with the part between two. */
  function update(state: Snapshot, hand?: THREE.Object3D, feet: readonly THREE.Object3D[] = [], beat = state.tick) {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' ? state.moment as ChaseView : undefined, you = it && state.players.find((p) => p.character === it.who), room = it?.stand?.room;
    for (const one of [bill, pile, spread, shoe, other]) one.visible = false;
    where = room;
    const bath = it?.id === 'bath' && !!room;
    air.update({ on: bath, tick: beat, water: state.water.includes('bathtub'), lit: !state.dark.includes('bath'), hall: !state.dark.includes('hall'), shut: state.closed.includes('bath'), feet: bath ? feet.map((foot) => { foot.getWorldPosition(step); return { x: step.x, z: step.z }; }) : [] });
    if (!it || !you || !room || it.id !== 'bill' && it.id !== 'slipper') { threw = undefined; return; }
    if (hand) { hand.getWorldPosition(palm); hand.getWorldQuaternion(turn); }
    if (it.id === 'bill') {
      bill.visible = !!hand;
      // Between his fingers, its face up to him.
      bill.position.copy(palm);
      bill.position.y += .06;
      bill.rotation.set(-.5, (state.sebi?.yaw ?? 0), .12, 'YXZ');
      const over = it.stand!.chose === 'cover';
      const lie = over ? radiatorAt(room, you) : foldedAt(room, it.stand!, state.closed), shown = over ? spread : pile;
      shown.visible = true;
      shown.position.set(lie.x, 0, lie.z);
      shown.rotation.y = lie.yaw;
      return;
    }
    const { lies } = pair(), hits = reaches(it), t = state.tick - it.at, age = hits === undefined ? -1 : t - (hits - FLIES), flat = (one: THREE.Object3D, at: Point, yaw: number) => { one.visible = true; one.position.set(at.x, .016, at.z); one.rotation.set(0, yaw, 0); };
    // The pair by the door, toes to the room; one of them stays.
    flat(other, { x: lies.x + .03, z: lies.z - .13 }, 1.75);
    if (hits !== undefined && age >= 0) {
      const mark = it.marks![0], one = it.part + (mark.at - it.at);
      if (threw !== one) {
        threw = one;
        thrown.copy(palm);
        // Where their head will be: out in the hall they run on.
        const on = it.part === 'door' ? 2.2 * FLIES / HZ : 0;
        to.x = you.x - Math.sin(you.yaw) * on; to.z = you.z - Math.cos(you.yaw) * on;
      }
      const far = Math.hypot(to.x - thrown.x, to.z - thrown.z) || 1, x = (to.x - thrown.x) / far, z = (to.z - thrown.z) / far, bonk = mark.hit === false, high = bonk ? HEAD : OVER, short = bonk ? .12 : 0, k = Math.min(1, age / FLIES), after = Math.min(1, Math.max(0, age - FLIES) / LANDS);
      const gone = (far - short) * k + (bonk ? -BACK : it.part === 'door' ? PAST * .75 : PAST) * after, y = after > 0 ? Math.max(.016, high + (bonk ? .12 * Math.sin(Math.PI * Math.min(1, after * 2)) : 0) - high * after * after) : thrown.y + (high - thrown.y) * k + .1 * Math.sin(Math.PI * k);
      shoe.visible = true;
      shoe.position.set(thrown.x + x * gone, y, thrown.z + z * gone);
      shoe.rotation.set(after < 1 ? Math.min(age, FLIES + LANDS) * .9 : 0, Math.atan2(x, z) + (after < 1 ? 0 : .7), 0, 'YXZ');
    } else if (threw !== undefined && (it.part === 'over' || it.part === 'thud' || it.part === 'caught')) shoe.visible = true;
    else if (it.part === 'aims' && t < GRABS) flat(shoe, lies, 1.5);
    else if (hand) {
      threw = undefined;
      shoe.visible = true;
      shoe.position.copy(palm);
      shoe.position.y += .03;
      shoe.quaternion.copy(turn);
    }
  }
  return {
    group, update,
    show(seen: ReadonlySet<RoomId>) { group.visible = where !== undefined && (seen.has(where) || where === 'bath' && seen.has('hall')); },
    /** Everything drawn once, before the round. */
    prepare() { group.visible = true; air.prepare(); for (const one of [bill, pile, spread, shoe, other]) one.visible = true; },
    /** (The world frees geometries and materials.) */
    dispose() { air.dispose(); bill.material.map!.dispose(); cloth.map!.dispose(); },
  };
}
