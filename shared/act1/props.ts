// M-130: what act 1's chases are about, so that it can be seen when its word comes: the bill in his hand, the blanket beside the radiator
// and then over it, the slipper in his hand and through the air. Made once, in code; nothing loads and nothing compiles mid-round.
import * as THREE from 'three';
import type { ChaseView } from '../chases.ts';
import type { Point, RoomId } from '../level/apartment.ts';
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { createBathAir } from './steam.ts';
import { FLIES, GRABS, LANDS, pair, reaches } from './slipper.ts';
import { crooked, FLIGHT, TAKES, released } from './bill.ts';
import { foldedAt, FOLDED, HUNG, radiatorAt } from './blanket.ts';

/** How high it passes: over somebody who ducks. */
const OVER = 1.42, HEAD = 1.58;
/** Metres it goes on past them; and how far it springs back from a head. */
const PAST = 1.3, BACK = .45;
const EDGE = .02, UP = new THREE.Vector3(0, 1, 0);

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
  const { w, out, top, down } = HUNG, deep = .1, rows = 26, sheet = new THREE.PlaneGeometry(w, 1, 28, rows), at = sheet.attributes.position, uv = sheet.attributes.uv, count = at.count;
  const length = deep + down, flat = Float32Array.from(at.array), spot = new THREE.Vector3(), turn = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) uv.setXY(i, at.getX(i) * 1.6, (.5 - at.getY(i)) * length * 1.6);
  const mesh = new THREE.Mesh(sheet, cloth);
  let last = '';
  /** Between -1 and 1 and back, `folds` times over 0 to 1: how it lies folded. */
  const fold = (k: number, folds: number) => { const v = k * folds % 2; return 1 - 2 * Math.abs(1 - v); };
  /** `lop`: 0 straight, 1 half off it, one corner on the floor. `fly`: 0 folded at `from` (in the mesh's own room, turned by `yaw`), 1 there. */
  function lay(lop: number, fly = 1, from?: THREE.Vector3, yaw = 0) {
    const now = from && fly < 1 ? '' : lop.toFixed(3);
    if (now && now === last) return;
    last = now;
    for (let i = 0; i < count; i++) {
      const x = flat[i * 3], v = .5 - flat[i * 3 + 1], s = v * length + lop * (.09 + .2 * x / w), fall = Math.max(0, s - deep) / down, crease = Math.sin(x * 17 + .8) * .6 + Math.sin(x * 31 + 2) * .4;
      const round = Math.min(1, Math.max(0, (s - deep + .05) / .1)), hem = Math.min(1, fall) ** 3 * .03 * Math.sin(x * 9 + 1), back = Math.min(0, s);
      spot.set(x * (1 + .03 * fall) + lop * .1, Math.max(.01, top - .05 * round * round - Math.max(0, s - deep - .02) + hem + back), s < deep ? -deep + Math.max(0, s) + EDGE : EDGE + out * .35 * Math.sin(Math.PI * Math.min(1, fall * .8 + .1)) * .5 + crease * (.02 + .015 * lop) * fall);
      if (from && fly < 1) {
        // The front edge goes first, the rest is pulled out of the folds after it.
        const u = Math.max(0, Math.min(1, fly * 1.5 - .5 * (1 - v))), k = u * u * (3 - 2 * u);
        turn.set(fold(x / w + .5, 2) * FOLDED.w / 2, v * FOLDED.h, fold(v, 3) * FOLDED.d / 2).applyAxisAngle(up, yaw).add(from);
        spot.lerpVectors(turn, spot, k);
        spot.y += .16 * Math.sin(Math.PI * k);
      }
      at.setXYZ(i, spot.x, spot.y, spot.z);
    }
    at.needsUpdate = true;
    sheet.computeVertexNormals();
    sheet.computeBoundingSphere();
  }
  lay(0);
  return { mesh, lay };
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
  const group = new THREE.Group(), cloth = wool(), bill = paper(), pile = folded(cloth), sheet = hung(cloth), spread = sheet.mesh, shoe = slipper(), other = slipper(), air = createBathAir();
  group.name = 'act1';
  group.add(air.group);
  for (const it of [bill, pile, spread, shoe, other]) { it.visible = false; group.add(it); }
  let where: RoomId | undefined;
  const step = new THREE.Vector3(), skull = new THREE.Vector3(), palm = new THREE.Vector3(), turn = new THREE.Quaternion(), thrown = new THREE.Vector3();
  /** The mark of the last throw, and where it flies to. */
  let threw: string | undefined;
  const to = { x: 0, z: 0 };
  /** The blanket between their hands: where it is, how it lay in the end. */
  const held = new THREE.Vector3(), right = new THREE.Vector3(), left = new THREE.Vector3();
  let lop: number | undefined, aimed = false;

  /** `hand`: his right one, if he is drawn; `feet` too; `beat`: the tick with the part between two; `theirs`: both hands of the one who is chased, if they are drawn. */
  function update(state: Snapshot, hand?: THREE.Object3D, feet: readonly THREE.Object3D[] = [], beat = state.tick, theirs?: readonly THREE.Object3D[], head?: THREE.Object3D) {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' ? state.moment as ChaseView : undefined, you = it && state.players.find((p) => p.character === it.who), room = it?.stand?.room;
    for (const one of [bill, pile, spread, shoe, other]) one.visible = false;
    where = room;
    const bath = it?.id === 'bath' && !!room;
    air.update({ on: bath, tick: beat, water: state.water.includes('bathtub'), lit: !state.dark.includes('bath'), hall: !state.dark.includes('hall'), shut: state.closed.includes('bath'), head: head?.getWorldPosition(skull), feet: bath ? feet.map((foot) => { foot.getWorldPosition(step); return { x: step.x, z: step.z }; }) : [] });
    if (!it || !you || !room || it.id !== 'bill' && it.id !== 'slipper') { threw = undefined; return; }
    if (hand) { hand.getWorldPosition(palm); hand.getWorldQuaternion(turn); }
    if (it.id === 'bill') {
      bill.visible = !!hand;
      // Between his fingers, its face up to him.
      bill.position.copy(palm);
      bill.position.y += .06;
      bill.rotation.set(-.5, (state.sebi?.yaw ?? 0), .12, 'YXZ');
      // Where they stood for it, wherever they have gone since (server/act1.ts keeps it there).
      const hot = radiatorAt(room, it.stand!), lies = foldedAt(room, it.stand!, state.closed), covers = it.stand!.chose === 'cover', since = beat - it.at, flew = released(it, beat);
      if (it.part === 'comes' || it.part === 'pick' || it.part === 'cover' && flew < 0) { lop = undefined; aimed = false; }
      if (it.part === 'cover' && flew >= 0) lop = crooked(it, beat);
      // Between their hands: from the floor into them, and from there over the radiator.
      if (theirs) { theirs[0].getWorldPosition(held); theirs[1].getWorldPosition(right); held.add(right).multiplyScalar(.5); held.y -= FOLDED.h * .75; }
      else held.set(you.x - Math.sin(you.yaw) * .3, .9, you.z - Math.cos(you.yaw) * .3);
      if (covers && (lop !== undefined || it.part !== 'cover')) {
        spread.visible = true;
        spread.position.set(hot.x, 0, hot.z);
        spread.rotation.y = hot.yaw;
        if (it.part === 'cover' && flew < FLIGHT) {
          if (flew < 1 || !aimed) { aimed = true; left.copy(held).sub(spread.position).applyAxisAngle(UP, -hot.yaw); }
          sheet.lay(lop!, flew / FLIGHT, left, you.yaw - hot.yaw);
        } else sheet.lay(lop ?? 0);
        return;
      }
      const k = covers ? Math.max(0, Math.min(1, (since - TAKES) / 6)) : 0, taken = k * k * (3 - 2 * k);
      pile.visible = true;
      pile.position.set(lies.x, 0, lies.z).lerp(held, taken);
      pile.rotation.y = lies.yaw + Math.atan2(Math.sin(you.yaw - lies.yaw), Math.cos(you.yaw - lies.yaw)) * taken;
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
