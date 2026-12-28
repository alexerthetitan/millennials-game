// M-159: filmed people are slimmer than ours, and stood further apart: an arm that lies in a body is lifted out of it, about its own
// shoulder, by just as much; and a head turned past what a neck does comes back. Over the pose, picture by picture.
import * as THREE from 'three';
import type { Body } from '../opening/body.ts';

const TRUNK = ['Hips', 'Spine', 'Chest', 'UpperChest'] as const, SIDES = ['Left', 'Right'] as const, STEP = .03;
/** The trunk in slices of its rest pose: half its width and depth, and its middle, front to back. */
interface Trunk { low: number; slices: { a: number; b: number; z: number }[]; bones: { bone: THREE.Object3D; rest: THREE.Matrix4; from: number; to: number }[] }
const trunks = new WeakMap<Body, Trunk>(), homes = new WeakMap<Body, THREE.Quaternion[]>();
/** How far an arm's middle stays out of a trunk. */
const OUT = { elbow: .015, lower: .03, hand: .035 }, HEAD = .13;
/** Metres over which a trunk ends, up and down: an arm that comes past its end is not lifted all at once. */
const END = .08;

/** Once for a body, before it is posed: it is left in its rest pose. */
export function measure(body: Body) {
  if (trunks.has(body)) return;
  const { root } = body, p = root.position.clone(), q = root.quaternion.clone(), v = new THREE.Vector3();
  body.relax();
  root.position.set(0, 0, 0); root.quaternion.identity(); root.updateMatrixWorld(true);
  homes.set(body, [body.bone('Neck').quaternion.clone(), body.bone('Head').quaternion.clone()]);
  const widest = new Map<number, { x: number; front: number; back: number }>(), spans = new Map<string, [number, number]>();
  root.traverse((mesh) => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes, { bones } = mesh.skeleton;
    mesh.skeleton.update();
    for (let i = 0; i < position.count; i += 3) {
      let most = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, most)) most = k;
      const { name } = bones[skinIndex.getComponent(i, most)];
      if (!(TRUNK as readonly string[]).includes(name)) continue;
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      const slice = Math.floor(v.y / STEP), it = widest.get(slice) ?? { x: 0, front: -9, back: 9 }, span = spans.get(name) ?? [9, -9];
      widest.set(slice, { x: Math.max(it.x, Math.abs(v.x)), front: Math.max(it.front, v.z), back: Math.min(it.back, v.z) });
      spans.set(name, [Math.min(span[0], v.y), Math.max(span[1], v.y)]);
    }
  });
  const low = Math.min(...widest.keys()), high = Math.max(...widest.keys()), slices: Trunk['slices'] = [];
  for (let i = low; i <= high; i++) {
    const it = widest.get(i);
    slices.push(it ? { a: Math.max(it.x, .05), b: Math.max((it.front - it.back) / 2, .05), z: (it.front + it.back) / 2 } : slices.at(-1)!);
  }
  trunks.set(body, { low: low * STEP, slices, bones: [...spans].map(([name, [from, to]]) => ({ bone: body.bone(name), rest: body.bone(name).matrixWorld.clone(), from, to })) });
  root.position.copy(p); root.quaternion.copy(q); root.updateMatrixWorld(true);
}

const inverse = new THREE.Matrix4(), way = new THREE.Matrix4(), at = new THREE.Vector3(), out = new THREE.Vector3();
/** How deep `point` is in the trunk of `body`, less `margin`; `out` is then the way out of it. */
function inTrunk(body: Body, point: THREE.Vector3, margin: number, side = 0) {
  const trunk = trunks.get(body);
  let worst = 0;
  if (trunk) for (const { bone, rest, from, to } of trunk.bones) {
    way.multiplyMatrices(rest, inverse.copy(bone.matrixWorld).invert());
    at.copy(point).applyMatrix4(way);
    if (at.y < from || at.y > to) continue;
    const y = (at.y - trunk.low) / STEP - .5, i = THREE.MathUtils.clamp(Math.floor(y), 0, trunk.slices.length - 1), one = trunk.slices[i], two = trunk.slices[Math.min(i + 1, trunk.slices.length - 1)], k = THREE.MathUtils.clamp(y - i, 0, 1);
    const a = THREE.MathUtils.lerp(one.a, two.a, k) + margin, b = THREE.MathUtils.lerp(one.b, two.b, k) + margin, z = at.z - THREE.MathUtils.lerp(one.z, two.z, k), r = Math.hypot(at.x / a, z / b);
    if (r >= 1) continue;
    // The own arm goes out on its own side.
    const nx = at.x / (a * a) + side * .6 / a, nz = z / (b * b), n = Math.hypot(nx, nz) || 1, deep = (1 - r) * Math.min(a, b);
    const ends = Math.min(1, (at.y - trunk.low) / END, (trunk.low + trunk.slices.length * STEP - at.y) / END);
    if (deep * ends > worst) { worst = deep * ends; out.set(nx / n, 0, nz / n).transformDirection(inverse.copy(way).invert()); }
  }
  return worst;
}
/** The same for a head. */
function inHead(point: THREE.Vector3, head: THREE.Vector3) {
  out.copy(point).sub(head);
  const far = out.length();
  if (far >= HEAD || far < 1e-4) return 0;
  out.divideScalar(far);
  return HEAD - far;
}

/** What stands in the flat, and its walls: an arm stays on its shoulder's side of it. Not the front door (he goes through it), nor the sofa. */
export interface Solid { x: number; z: number; w: number; d: number; h: number }
function inSolid(point: THREE.Vector3, shoulder: THREE.Vector3, margin: number, { x, z, w, d, h }: Solid) {
  const { x: px, z: pz } = point, deep = [px - x + margin, x + w + margin - px, pz - z + margin, z + d + margin - pz];
  if (Math.min(...deep, h + margin - point.y) <= 0) return 0;
  const beyond = [shoulder.x < x, shoulder.x > x + w, shoulder.z < z, shoulder.z > z + d];
  let best = -1;
  for (let i = 0; i < 4; i++) if (beyond[i] && (best < 0 || deep[i] < deep[best])) best = i;
  if (best < 0) return 0;
  out.set([-1, 1, 0, 0][best], 0, [0, 0, -1, 1][best]);
  // Past an end of it the push begins softly.
  const ends = best < 2 ? [deep[2], deep[3]] : [deep[0], deep[1]];
  return Math.min(deep[best], ...ends, h + margin - point.y);
}

/** Both arms of `body` out of its own trunk, out of `others`, who are posed already, and of `solids`. */
export function clear(body: Body, others: Iterable<Body> = [], solids: readonly Solid[] = []) {
  const turn = new THREE.Quaternion(), world = new THREE.Quaternion(), about = new THREE.Vector3(), arm = new THREE.Vector3();
  const skull = (it: Body) => it.spot('Head').add(it.ahead().multiplyScalar(.02)).setY(it.spot('Head').y + .1);
  const rest = [...others].filter((it) => it !== body && it.root.visible).map((it) => ({ it, head: skull(it) }));
  body.root.updateMatrixWorld(true);
  const own = skull(body), near = solids.filter((it) => Math.hypot(Math.max(it.x - own.x, 0, own.x - it.x - it.w), Math.max(it.z - own.z, 0, own.z - it.z - it.d)) < 1.2);
  for (const [i, side] of SIDES.entries()) for (let round = 0; round < 8; round++) {
    const [shoulder, elbow, wrist] = ['UpperArm', 'LowerArm', 'Hand'].map((part) => body.spot(side + part)), tips = wrist.clone().add(wrist.clone().sub(elbow).setLength(.13));
    let sum = 0, most = 0;
    about.set(0, 0, 0);
    // Every point asks for its turn; the deeper it lies, the more it counts.
    const take = (deep: number, point: THREE.Vector3) => {
      if (deep <= 0) return;
      arm.copy(point).sub(shoulder);
      const angle = deep / Math.max(arm.length(), .1);
      about.addScaledVector(arm.normalize().cross(out), angle * deep);
      sum += deep; most = Math.max(most, deep);
    };
    for (const [point, margin] of [[elbow, OUT.elbow], [elbow.clone().lerp(wrist, .5), OUT.lower], [wrist, OUT.lower], [wrist.clone().lerp(tips, .5), OUT.hand], [tips, OUT.hand]] as const) {
      take(inTrunk(body, point, margin, i ? -1 : 1), point);
      take(inHead(point, own), point);
      for (const { it, head } of rest) { take(inTrunk(it, point, margin), point); take(inHead(point, head), point); }
      for (const it of near) take(inSolid(point, shoulder, margin, it), point);
    }
    if (most < .001) break;
    about.divideScalar(sum);
    const angle = about.length(), bone = body.bone(side + 'UpperArm');
    if (angle < 1e-5) break;
    turn.setFromAxisAngle(about.divideScalar(angle), angle);
    bone.getWorldQuaternion(world).premultiply(turn);
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(turn).invert().multiply(world));
    bone.updateMatrixWorld(true);
  }
}

/** Degrees from the chest a head may be turned, all ways together. */
const NECK = 62;
/** The head no further from the chest than a neck lets it. */
export function unturn(body: Body) {
  const neck = body.bone('Neck'), head = body.bone('Head'), home = homes.get(body);
  if (!home) return;
  // What the two are turned by, one after the other, from their rest.
  const turned = home[0].clone().invert().multiply(neck.quaternion).multiply(home[1].clone().invert().multiply(head.quaternion));
  const angle = 2 * Math.acos(Math.min(1, Math.abs(turned.w))) * THREE.MathUtils.RAD2DEG;
  if (angle <= NECK * .8) return;
  // From four fifths of it on, slower and slower.
  const over = angle - NECK * .8, share = (NECK * .8 + NECK * .2 * (1 - Math.exp(-over / (NECK * .2)))) / angle;
  neck.quaternion.copy(home[0].clone().slerp(neck.quaternion, share));
  head.quaternion.copy(home[1].clone().slerp(head.quaternion, share));
  neck.updateMatrixWorld(true);
}

const toFace = new THREE.Vector3(), across = new THREE.Vector3(), upward = new THREE.Vector3(), hand = new THREE.Vector3(), above = new THREE.Vector3(0, 1, 0);
/** M-159: a hand of `body` that would hide `face` from a camera at `eye` stays below it: the arm is lowered about its shoulder by just as much.
 *  `radius`: how far the hand's middle keeps from the face's, at the face. */
export function unveil(body: Body, face: THREE.Vector3, eye: THREE.Vector3, radius = .19) {
  const turn = new THREE.Quaternion(), world = new THREE.Quaternion();
  const far = toFace.copy(face).sub(eye).length();
  toFace.divideScalar(far);
  across.crossVectors(toFace, above).normalize();
  upward.crossVectors(across, toFace);
  for (const side of SIDES) {
    const bone = body.bone(side + 'UpperArm'), shoulder = body.spot(side + 'UpperArm'), wrist = body.spot(side + 'Hand');
    hand.copy(wrist).sub(body.spot(side + 'LowerArm')).setLength(.09).add(wrist);
    const arm = hand.clone().sub(shoulder), from = hand.sub(eye), along = from.dot(toFace), r = radius * along / far, x = from.dot(across) / r, y = from.dot(upward);
    if (along <= .1 || along >= far || Math.abs(x) >= 1) continue;
    // Softly in from the sides, not at all for a hand held high over it, nor for one hardly before it.
    const low = r * (1 - x * x) ** 2, down = Math.max(0, y + low) * (1 - x * x) * (1 - THREE.MathUtils.smoothstep(y, r, 2 * r)) * THREE.MathUtils.smoothstep(far - along, 0, .06);
    if (down <= 0) continue;
    turn.setFromAxisAngle(arm.clone().cross(upward).negate().normalize(), Math.min(down / arm.length(), .6));
    bone.getWorldQuaternion(world).premultiply(turn);
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(turn).invert().multiply(world));
    bone.updateMatrixWorld(true);
  }
}
