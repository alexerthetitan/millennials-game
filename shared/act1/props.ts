// M-130: what act 1's chases are about, so that it can be seen when its word comes: the bill in his hand, the blanket beside the radiator
// and then over it, the slipper in his hand and through the air. Made once, in code; nothing loads and nothing compiles mid-round.
import * as THREE from 'three';
import type { ChaseView } from '../chases.ts';
import type { RoomId } from '../level/apartment.ts';
import type { Snapshot } from '../protocol.ts';
import { foldedAt, FOLDED, HUNG, radiatorAt } from './blanket.ts';

/** Ticks before its mark that the slipper leaves his hand, and after it that it lies. */
const FLIES = 7, LANDS = 7;
/** How high it passes: over somebody who ducks. */
const OVER = 1.42;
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
  const group = new THREE.Group();
  group.add(new THREE.Mesh(sole, new THREE.MeshStandardMaterial({ color: '#4a3527', roughness: 1 })), new THREE.Mesh(upper, new THREE.MeshStandardMaterial({ color: '#8c2f39', roughness: 1 })));
  return group;
}

export function createAct1Props() {
  const group = new THREE.Group(), cloth = wool(), bill = paper(), pile = folded(cloth), spread = hung(cloth), shoe = slipper();
  group.name = 'act1';
  for (const it of [bill, pile, spread, shoe]) { it.visible = false; group.add(it); }
  let where: RoomId | undefined;
  const palm = new THREE.Vector3(), turn = new THREE.Quaternion(), thrown = new THREE.Vector3();
  /** The mark of the last throw. */
  let threw: number | undefined;

  /** `hand`: his right one, if he is drawn. */
  function update(state: Snapshot, hand?: THREE.Object3D) {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' ? state.moment as ChaseView : undefined, you = it && state.players.find((p) => p.character === it.who), room = it?.stand?.room;
    for (const one of [bill, pile, spread, shoe]) one.visible = false;
    where = room;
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
    const mark = it.part === 'low' || it.part === 'door' ? it.marks?.[0]?.at : undefined, age = mark === undefined ? -Infinity : state.tick - (mark - FLIES);
    if (mark !== undefined && age >= 0) {
      if (threw !== mark) { threw = mark; thrown.copy(palm); }
      const k = age / FLIES, far = Math.hypot(you.x - thrown.x, you.z - thrown.z) || 1, x = (you.x - thrown.x) / far, z = (you.z - thrown.z) / far;
      // Straight at their head, a little over it; then on, and down.
      const beyond = Math.max(0, k - 1), gone = Math.min(k * far, far + .9), y = k <= 1 ? thrown.y + (OVER - thrown.y) * k + .1 * Math.sin(Math.PI * k) : Math.max(.03, OVER - 1.4 * (beyond * FLIES / LANDS) ** 2);
      shoe.visible = true;
      shoe.position.set(thrown.x + x * gone, y, thrown.z + z * gone);
      const rolls = Math.min(age, FLIES + LANDS);
      shoe.rotation.set(y > .04 ? rolls * .9 : 0, Math.atan2(x, z), 0, 'YXZ');
    } else if (it.part === 'over' || it.part === 'thud') shoe.visible = threw !== undefined;
    else if (hand && it.part !== 'caught') {
      shoe.visible = true;
      shoe.position.copy(palm);
      shoe.position.y += .03;
      shoe.quaternion.copy(turn);
    }
  }
  return {
    group, update,
    show(seen: ReadonlySet<RoomId>) { group.visible = where !== undefined && seen.has(where); },
    /** Everything drawn once, before the round. */
    prepare() { group.visible = true; for (const one of [bill, pile, spread, shoe]) one.visible = true; },
    /** (The world frees geometries and materials.) */
    dispose() { bill.material.map!.dispose(); cloth.map!.dispose(); },
  };
}
