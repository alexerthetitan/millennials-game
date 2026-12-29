// M-130: what act 1's chases are about, so that it can be seen when its word comes: the bill in his hand, the blanket beside the radiator
// and then over it, the slipper in his hand and through the air. Made once, in code; nothing loads and nothing compiles mid-round.
import * as THREE from 'three';
import type { ChaseView } from '../chases.ts';
import { roomAt, type RoomId } from '../level/apartment.ts';
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { createBathAir } from './steam.ts';
import { FLIES, GRABS, LANDS, LIFTS, PICKS, reaches } from './slipper.ts';
import { fellow, lands, waits } from './left.ts';
import { crooked, FLIGHT, lifted, TAKES, released } from './bill.ts';
import { foldedAt, FOLDED, HUNG, radiatorAt, type Lie } from './blanket.ts';

/** How high it passes: over somebody who ducks. */
const OVER = 1.42, HEAD = 1.58;
/** Ticks until nothing is left of the bundle in the air. */
const LOOSE = 3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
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
  // Held by its lower edge.
  sheet.translate(0, .297 / 2 - .022, 0);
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
/** One soft bundle, its layers seen as creases at the sides; between two hands its ends hang down (`sag`, 0 on the floor to 1). */
function folded(cloth: THREE.Material) {
  const { w, h, d } = FOLDED, form = new THREE.BoxGeometry(w, h, d, 18, 18, 14), at = form.attributes.position, uv = form.attributes.uv, spot = new THREE.Vector3(), rest: number[] = [];
  for (let k = 0; k < at.count; k++) {
    spot.fromBufferAttribute(at, k);
    const x = spot.x / w * 2, y = spot.y / h * 2, z = spot.z / d * 2, side = Math.max(Math.abs(x), Math.abs(z)) ** 8, lid = Math.abs(y) ** 4;
    // Rounded all round, drawn in where two layers meet, plump in the middle.
    const crease = .012 * side * Math.abs(Math.cos((y + 1) * Math.PI * 1.5)) ** 6, round = .02 * lid;
    spot.x -= Math.sign(x) * Math.abs(x) ** 8 * (crease + round); spot.z -= Math.sign(z) * Math.abs(z) ** 8 * (crease + round);
    spot.y = spot.y * (1 - .28 * side) + .005 * Math.sin(x * 4 + 1) * Math.cos(z * 3) + h / 2;
    if (Math.abs(y) > .999) uv.setXY(k, (x + 1) * .37, (z + 1) * .27); else uv.setXY(k, (Math.abs(x) > .999 ? z * d : x * w) * 1.6, spot.y * 4.8);
    rest.push(spot.x, Math.max(0, spot.y), spot.z);
  }
  const mesh = new THREE.Mesh(form, cloth);
  let now = -1;
  function hang(sag: number) {
    if (sag === now) return;
    now = sag;
    for (let k = 0; k < at.count; k++) { const x = rest[k * 3] / w * 2, z = rest[k * 3 + 2] / d * 2; at.setXYZ(k, rest[k * 3] * (1 - .05 * sag), rest[k * 3 + 1] - sag * (.055 * x * x + .03 * Math.max(0, -z) ** 2), rest[k * 3 + 2]); }
    at.needsUpdate = true;
    form.computeVertexNormals();
  }
  hang(0);
  return { mesh, hang };
}
/** Over the radiator: up its back, over the top, down the front in soft folds, the hem not straight. Its origin: the floor under the front. */
function hung(cloth: THREE.Material) {
  const { w, out, top, down } = HUNG, deep = .1, rows = 26, sheet = new THREE.PlaneGeometry(w, 1, 28, rows), at = sheet.attributes.position, uv = sheet.attributes.uv, count = at.count;
  const length = deep + down, flat = Float32Array.from(at.array), spot = new THREE.Vector3(), turn = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) uv.setXY(i, at.getX(i) * 1.6, (.5 - at.getY(i)) * length * 1.6);
  const mesh = new THREE.Mesh(sheet, cloth);
  let last = '';
  /** Between -1 and 1 and back, `folds` times over 0 to 1: how it lies folded. */
  const fold = (k: number, folds: number) => -Math.cos(k * folds * Math.PI);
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
        // Cloth, not a board: its edges trail, and it ripples.
        spot.y += Math.sin(Math.PI * k) * (.16 - .34 * (x / w) ** 2 + .035 * Math.sin(x * 11 + v * 7 + fly * 5));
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
export function slipper() {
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
  const group = new THREE.Group(), felt = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 }), rim = new THREE.TorusGeometry(.043, .013, 8, 20, Math.PI + .48);
  // A woolly rim round the opening, leaning back over it. (Its ends are in the sole, not through it.)
  rim.rotateZ(-.24);
  rim.rotateX(-.5);
  rim.translate(0, .022, -.022);
  group.add(new THREE.Mesh(sole, felt('#c9b48c')), new THREE.Mesh(upper, felt('#8c2f39')), new THREE.Mesh(rim, felt('#e9e0cc')));
  return group;
}

/** The slipper in his right fist, in the hand's own frame: held by the heel, the insole at his palm, the toes out between thumb and first finger, half
 *  along his arm, as people hold one. Measured on his grip pose: the fingers go no deeper than 3.5 mm into the felt. */
export const HELD = (() => {
  const tilt = .35, palm = new THREE.Vector3(0, .05, -.0475), sole = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
  const across = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -Math.cos(tilt), Math.sin(tilt)), sole, new THREE.Vector3(-1, 0, 0)));
  const turn = new THREE.Quaternion().setFromAxisAngle(sole, -Math.PI / 4).multiply(across);
  return { at: new THREE.Vector3(0, 0, .1).applyQuaternion(turn).add(palm), turn };
})();
/** The bill in the frame of the same bone: upward along his fingers and a little to the back of the hand, its face to the thumb. As he holds it up to
 *  read; with the arm down it hangs from the fingers (turned with his body alone it had them come through its middle). */
const PAPER = (() => { const up = new THREE.Vector3(-.14, .87, .47).normalize(), across = up.clone().cross(new THREE.Vector3(-.98, -.2, .06)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, across.clone().cross(up))); })();
/** Ticks in which it goes from how he held it to how it flies. */
const LEAVES = 1;

export function createAct1Props() {
  const group = new THREE.Group(), cloth = wool(), bill = paper(), bundle = folded(cloth), pile = bundle.mesh, sheet = hung(cloth), spread = sheet.mesh, shoe = slipper(), other = slipper(), air = createBathAir();
  group.name = 'act1';
  group.add(air.group);
  for (const it of [bill, pile, spread, shoe, other]) { it.visible = false; group.add(it); }
  shoe.name = 'slipperThrown';
  let where: RoomId | undefined;
  const step = new THREE.Vector3(), skull = new THREE.Vector3(), palm = new THREE.Vector3(), fist = new THREE.Vector3(), turn = new THREE.Quaternion(), thrown = new THREE.Vector3(), wound = new THREE.Quaternion(), flies = new THREE.Quaternion();
  /** The mark of the last throw, and where it flies to. */
  let threw: string | undefined;
  const to = { x: 0, z: 0 };
  /** The blanket between their hands: where it is, how it lay in the end. */
  const held = new THREE.Vector3(), right = new THREE.Vector3(), left = new THREE.Vector3();
  let lop: number | undefined, aimed = false, /** The way the one who carries it is drawn to face. */ faces = 0;
  const flat = (one: THREE.Object3D, at: Lie) => { one.visible = true; one.position.set(at.x, .016, at.z); one.rotation.set(0, at.yaw, 0); };
  const colours = [cloth, ...[shoe, other].flatMap((one) => one.children.map((part) => (part as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material))].map((material) => ({ material, own: material.color.clone() }));
  /** The rooms of what lies about after a chase; `dims`: how bright it is in a room without light. */
  let rests: RoomId[] = [];
  function remains(state: Snapshot, dims: number) {
    const { shoe: one, blanket } = state.phase === 'playing' ? state.left ?? {} : {}, dark = (at?: Lie) => !!at && (state.act === 3 || state.dark.includes(roomAt(at)!));
    rests = [];
    if (one) { const two = fellow(); flat(shoe, one); flat(other, two); rests.push(roomAt(one)!, roomAt(two)!); }
    if (blanket) {
      rests.push(roomAt({ x: blanket.x + Math.sin(blanket.yaw) * .2, z: blanket.z + Math.cos(blanket.yaw) * .2 })!);
      const thing = blanket.lop === undefined ? pile : spread;
      thing.visible = true;
      thing.position.set(blanket.x, 0, blanket.z);
      thing.rotation.y = blanket.yaw;
      if (thing === pile) { pile.scale.setScalar(1); bundle.hang(0); } else sheet.lay(blanket.lop!);
    }
    const ofBlanket = dark(blanket && { ...blanket, x: blanket.x + Math.sin(blanket.yaw) * .2, z: blanket.z + Math.cos(blanket.yaw) * .2 }), ofShoe = dark(one), ofOther = !!one && dark(fellow());
    colours.forEach(({ material, own }, i) => material.color.copy(own).multiplyScalar((i ? i > 3 ? ofOther : ofShoe : ofBlanket) ? dims : 1));
  }

  /** `hand`: his right one, if he is drawn; `feet` too; `beat`: the tick with the part between two; `theirs`: both hands of the one who is chased, if they are drawn. */
  function update(state: Snapshot, hand?: THREE.Object3D, feet: readonly THREE.Object3D[] = [], beat = state.tick, theirs?: readonly THREE.Object3D[], head?: THREE.Object3D, dims = 1) {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' ? state.moment as ChaseView : undefined, you = it && state.players.find((p) => p.character === it.who), room = it?.stand?.room;
    for (const one of [bill, pile, spread, shoe, other]) one.visible = false;
    where = room;
    const bath = it?.id === 'bath' && !!room;
    air.update({ on: bath, tick: beat, water: state.water.includes('bathtub'), lit: !state.dark.includes('bath'), hall: !state.dark.includes('hall'), shut: state.closed.includes('bath'), head: head?.getWorldPosition(skull), feet: bath ? feet.map((foot) => { foot.getWorldPosition(step); return { x: step.x, z: step.z }; }) : [] });
    rests = [];
    if (!it || !you || !room || it.id !== 'bill' && it.id !== 'slipper') { threw = undefined; remains(state, dims); return; }
    for (const { material, own } of colours) material.color.copy(own);
    if (hand) {
      hand.getWorldPosition(palm);
      // (`hand` is a finger's bone: the slipper is in the whole fist.)
      let whole = hand;
      while (whole.name !== 'RightHand' && whole.parent) whole = whole.parent;
      if (whole.name !== 'RightHand') whole = hand;
      whole.getWorldQuaternion(turn);
      whole.getWorldPosition(fist).add(step.copy(HELD.at).applyQuaternion(turn));
      turn.multiply(it.id === 'bill' ? PAPER : HELD.turn);
    }
    if (it.id === 'bill') {
      bill.visible = !!hand;
      // Between his fingers, its face up to him.
      bill.position.copy(palm);
      if (hand) bill.quaternion.copy(turn);
      // Where they stood for it, wherever they have gone since (server/act1.ts keeps it there).
      const hot = radiatorAt(room, it.stand!), lies = foldedAt(room, it.stand!, state.closed), covers = it.stand!.chose === 'cover', since = beat - it.at, flew = released(it, beat);
      if (it.part === 'comes' || it.part === 'pick' || it.part === 'cover' && flew < 0) { lop = undefined; aimed = false; }
      if (it.part === 'cover' && flew >= 0) lop = crooked(it, beat);
      // Between their hands: from the floor into them, and from there over the radiator.
      if (theirs) { theirs[0].getWorldPosition(held); theirs[1].getWorldPosition(right); 
        // Between them at first, then on them: the way they reach is ahead.
        const { under } = lifted(since), ahead = step.set(right.z - held.z, 0, held.x - right.x).normalize();
        faces = Math.atan2(-ahead.x, -ahead.z);
        held.add(right).multiplyScalar(.5).addScaledVector(ahead, .035 + .025 * under);
        held.y = Math.max(0, held.y + mix(-FOLDED.h * .45 - .06, .052, under));
      }
      else { held.set(you.x - Math.sin(you.yaw) * .3, .9, you.z - Math.cos(you.yaw) * .3); faces = you.yaw; }
      if (covers && (lop !== undefined || it.part !== 'cover')) {
        spread.visible = true;
        spread.position.set(hot.x, 0, hot.z);
        spread.rotation.y = hot.yaw;
        if (it.part === 'cover' && flew < FLIGHT) {
          if (flew < 1 || !aimed) { aimed = true; left.copy(held).sub(spread.position).applyAxisAngle(UP, -hot.yaw); }
          sheet.lay(lop!, flew / FLIGHT, left, you.yaw - hot.yaw);
          // The bundle comes apart in the first moments.
          if (flew < LOOSE) { pile.visible = true; pile.position.copy(left).applyAxisAngle(UP, hot.yaw).add(spread.position); pile.scale.setScalar(1 - .5 * flew / LOOSE); pile.scale.y = Math.max(.05, 1 - flew / LOOSE); }
        } else sheet.lay(lop ?? state.left?.blanket?.lop ?? 0);
        return;
      }
      const k = covers ? Math.max(0, Math.min(1, (since - TAKES) / 6)) : 0, taken = k * k * (3 - 2 * k);
      pile.visible = true;
      pile.scale.setScalar(1);
      pile.position.set(lies.x, 0, lies.z).lerp(held, taken);
      bundle.hang(.6 * taken);
      pile.rotation.y = lies.yaw + Math.atan2(Math.sin(faces - lies.yaw), Math.cos(faces - lies.yaw)) * taken;
      return;
    }
    const hits = reaches(it), t = state.tick - it.at, age = hits === undefined ? -1 : t - (hits - FLIES);
    // The pair by the door, toes to the room; one of them stays.
    flat(other, fellow());
    if (hits !== undefined && age >= 0) {
      const mark = it.marks![0], one = it.part + (mark.at - it.at);
      if (threw !== one) {
        threw = one;
        thrown.copy(fist);
        wound.copy(turn);
        // Where their head will be: out in the hall they run on.
        const on = it.part === 'door' ? 2.2 * FLIES / HZ : 0;
        to.x = you.x - Math.sin(you.yaw) * on; to.z = you.z - Math.cos(you.yaw) * on;
      }
      const far = Math.hypot(to.x - thrown.x, to.z - thrown.z) || 1, x = (to.x - thrown.x) / far, z = (to.z - thrown.z) / far, bonk = mark.hit === false, high = bonk ? HEAD : OVER, short = bonk ? .12 : 0, k = Math.min(1, age / FLIES), after = Math.min(1, Math.max(0, age - FLIES) / LANDS);
      // To their head, and from there to where the server has it lie.
      const gone = (far - short) * k, end = state.left?.shoe ?? lands(thrown, to, bonk), px = thrown.x + x * gone, pz = thrown.z + z * gone, y = after > 0 ? Math.max(.016, high + (bonk ? .12 * Math.sin(Math.PI * Math.min(1, after * 2)) : 0) - high * after * after) : thrown.y + (high - thrown.y) * k + .04 * Math.sin(Math.PI * k);
      shoe.visible = true;
      shoe.position.set(px + (end.x - px) * after, y, pz + (end.z - pz) * after);
      // Once over on the way to them, once more on the way down: it comes to lie flat as it is left.
      const aims = Math.atan2(x, z);
      shoe.rotation.set((k + after) * Math.PI * 2, aims + Math.atan2(Math.sin(end.yaw - aims), Math.cos(end.yaw - aims)) * after, 0, 'YXZ');
      if (age < LEAVES) shoe.quaternion.copy(flies.copy(wound).slerp(shoe.quaternion, age / LEAVES));
    } else if (it.part === 'over' || it.part === 'thud' || it.part === 'caught' && threw !== undefined) { if (state.left?.shoe) flat(shoe, state.left.shoe); else shoe.visible = true; }
    else if (it.part === 'aims' && t < GRABS) flat(shoe, waits());
    else if (hand) {
      threw = undefined;
      shoe.visible = true;
      shoe.position.copy(fist);
      shoe.quaternion.copy(turn);
      // Off the floor, and into it.
      const up = beat - it.at + (it.part === 'pick' ? PICKS : 0) - GRABS;
      if ((it.part === 'aims' || it.part === 'pick') && up < LIFTS) {
        flat(other, waits());
        shoe.position.lerpVectors(other.position, step.copy(shoe.position), up / LIFTS);
        shoe.quaternion.slerpQuaternions(other.quaternion, turn, up / LIFTS);
        flat(other, fellow());
      }
    }
  }
  return {
    group, update,
    show(seen: ReadonlySet<RoomId>) { group.visible = where !== undefined && (seen.has(where) || where === 'bath' && seen.has('hall')) || rests.some((room) => seen.has(room)); },
    /** Everything drawn once, before the round. */
    prepare() { group.visible = true; air.prepare(); for (const one of [bill, pile, spread, shoe, other]) one.visible = true; },
    /** (The world frees geometries and materials.) */
    dispose() { air.dispose(); bill.material.map!.dispose(); cloth.map!.dispose(); },
  };
}
