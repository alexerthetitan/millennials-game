// M-112: one more Sebi (rig.ts `standIn`), posed by hand for the house's own events: on all fours under the ceiling, and leaning round
// a door frame. His hands and feet are put where they hold on (two bones each), the rest follows. He touches nothing in the game.
import * as THREE from 'three';
import type { SebiRig } from './rig.ts';

type V = THREE.Vector3;
const SIDES = [['Left', 1], ['Right', -1]] as const;
/** One stride (m), how high a hand or foot is lifted, and what part of the time it holds on. */
const GAIT = { stride: .46, lift: .1, hold: .6 };

export interface Haunter {
  readonly root: THREE.Group;
  /** Under a ceiling at `height`: his middle at `at`, going along `way`, `walked` metres so far, looking at `eye`. */
  cling(at: { x: number; y: number; z: number }, way: { x: number; y: number; z: number }, height: number, walked: number, eye: V): void;
  /** Behind a door frame's edge at `edge` (a wall along x, he to its `side`), `out`: 0 hidden, 1 half a face and a hand; looking at `eye`. */
  peek(edge: { x: number; z: number }, side: 1 | -1, out: number, eye: V): void;
  dispose(): void;
}

/** `dark`: nobody can say who it is, only a dark shape. */
export function createHaunter(one: ReturnType<SebiRig['standIn']>, dark = false): Haunter {
  const shapes: THREE.Material[] = [];
  const root = new THREE.Group(), { model } = one, bones: Record<string, THREE.Object3D> = {};
  root.name = 'house-sebi';
  root.add(model);
  model.traverse((node) => {
    if ((node as THREE.Bone).isBone) bones[node.name] = node;
    if ((node as THREE.Mesh).isMesh) {
      node.castShadow = false; node.frustumCulled = false;
      // One each: meshes with other shapes on one material would have its shader looked up again every frame (rig.ts).
      if (dark) { const shape = new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 1 }); (node as THREE.Mesh).material = shape; shapes.push(shape); }
    }
  });
  const rest = new Map(Object.values(bones).map((bone) => [bone, bone.quaternion.clone()] as const));
  root.updateMatrixWorld(true);
  const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();
  /** His face's way in the head bone's own axes (he faces +z now). */
  const face = v().set(0, 0, 1).applyQuaternion(bones.Head.getWorldQuaternion(q()).invert());
  const middle = bones.Chest.getWorldPosition(v());
  const a = v(), b = v(), c = v(), way = v(), pole = v(), joint = v(), turn = q(), own = q(), parent = q();
  const X = v(), Y = v(), Z = v(), basis = new THREE.Matrix4(), body = q();

  /** Turns `bone` so that what lay along `from` lies along `to` (world, unit vectors), by `share` of it. */
  function swing(bone: THREE.Object3D, from: V, to: V, share = 1) {
    turn.setFromUnitVectors(from, to);
    if (share < 1) turn.slerp(own.identity(), 1 - share);
    bone.getWorldQuaternion(own);
    bone.parent!.getWorldQuaternion(parent).invert();
    bone.quaternion.copy(parent.multiply(turn).multiply(own));
    bone.updateMatrixWorld(true);
  }
  /** Upper, lower and end of a limb: the end goes to `target`, the joint towards `bend`; then the end itself points along `tip`. */
  function limb(names: readonly [string, string, string], target: V, bend: V, tip: V, nextOf?: string) {
    const [upper, lower, end] = names.map((name) => bones[name]);
    if (!upper || !lower || !end) return;
    upper.getWorldPosition(a); lower.getWorldPosition(b); end.getWorldPosition(c);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    way.copy(target).sub(a);
    const d = Math.min(way.length(), (l1 + l2) * .985);
    way.normalize();
    const k = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    pole.copy(bend).addScaledVector(way, -bend.dot(way)).normalize();
    joint.copy(a).addScaledVector(way, l1 * k).addScaledVector(pole, l1 * Math.sqrt(1 - k * k));
    swing(upper, b.clone().sub(a).normalize(), joint.clone().sub(a).normalize());
    lower.getWorldPosition(b); end.getWorldPosition(c);
    swing(lower, c.clone().sub(b).normalize(), a.clone().addScaledVector(way, d).sub(b).normalize());
    const next = nextOf ? bones[nextOf] : end.children.find((child) => (child as THREE.Bone).isBone);
    if (next) { end.getWorldPosition(b); next.getWorldPosition(c); swing(end, c.clone().sub(b).normalize(), tip.clone().normalize()); }
  }
  function look(eye: V, neck = .45) {
    for (const [name, share] of [['Neck', neck], ['Head', 1]] as const) {
      const from = face.clone().applyQuaternion(bones.Head.getWorldQuaternion(q())).normalize(), to = eye.clone().sub(bones.Head.getWorldPosition(v())).normalize();
      swing(bones[name], from, to, share);
    }
  }
  /** Where he stands, `x` his left, `y` his head, `z` his face; `at`: his chest. */
  function place(at: { x: number; y: number; z: number }) {
    for (const [bone, was] of rest) bone.quaternion.copy(was);
    body.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
    root.quaternion.copy(body);
    root.position.set(at.x, at.y, at.z).sub(middle.clone().applyQuaternion(body));
    root.updateMatrixWorld(true);
  }
  return {
    root,
    cling(at, going, height, walked, eye) {
      // Belly to the ceiling, head first.
      Y.set(going.x, going.y * .7, going.z).normalize();
      X.copy(Y).cross(b.set(0, 1, 0)).normalize();
      Z.copy(X).cross(Y);
      const phase = walked / GAIT.stride, moving = walked > 0;
      place({ x: at.x, y: at.y + (moving ? Math.sin(phase * Math.PI * 4) * .018 : 0), z: at.z });
      // Low under a lintel nothing holds him but the frame: his hands stay as far above him as ever.
      const top = Math.min(height - .035, at.y + .34);
      const put = (shift: number, front: number, side: number, wide: number) => {
        const p = ((phase + shift) % 1 + 1) % 1, held = p < GAIT.hold;
        const s = moving ? held ? .5 - p / GAIT.hold : -.5 + (p - GAIT.hold) / (1 - GAIT.hold) : shift - .25;
        const up = moving && !held ? Math.sin((p - GAIT.hold) / (1 - GAIT.hold) * Math.PI) * GAIT.lift : 0;
        return v().set(at.x, 0, at.z).addScaledVector(Y, front + s * GAIT.stride * .8).addScaledVector(X, side * wide).setY(top - up);
      };
      for (const [name, side] of SIDES) {
        const out = v().copy(X).multiplyScalar(side), bend = out.clone().multiplyScalar(.7).add(b.set(0, -1, 0));
        limb([name + 'UpperArm', name + 'LowerArm', name + 'Hand'], put(side > 0 ? 0 : .5, .46, side, .5), bend, out.clone().multiplyScalar(.5).add(Y), name + 'MiddleProximal');
        limb([name + 'UpperLeg', name + 'LowerLeg', name + 'Foot'], put(side > 0 ? .5 : 0, -.42, side, .5), bend.clone().addScaledVector(Y, .3), out.clone().multiplyScalar(.6).addScaledVector(Y, -.6), name + 'Toes');
      }
      look(eye);
      one.settle();
    },
    peek(edge, side, out, eye) {
      // He faces the one he looks at, leans over sideways, and holds on to the frame.
      const lean = .4 * out;
      Z.set(eye.x - edge.x, 0, eye.z - edge.z).normalize();
      const dir = v().set(-side, 0, 0);
      Y.set(0, 1, 0).multiplyScalar(Math.cos(lean)).addScaledVector(dir, Math.sin(lean)).normalize();
      Z.addScaledVector(Y, -Z.dot(Y)).normalize();
      X.copy(Y).cross(Z);
      const back = Math.sign(edge.z - eye.z) || 1;
      place({ x: edge.x + side * (.43 + .34 * (1 - out)), y: 1.2, z: edge.z + back * .26 });
      // The hand on the side he leans to.
      const name = X.dot(dir) > 0 ? 'Left' : 'Right', free = name === 'Left' ? 'Right' : 'Left';
      limb([name + 'UpperArm', name + 'LowerArm', name + 'Hand'], v().set(edge.x + side * (.5 - .53 * Math.min(1, out * 1.6)), 1.02, edge.z + back * .03), v().set(side, -.6, back * .5), v().set(-side * .35, .5, -back), name + 'MiddleProximal');
      limb([free + 'UpperArm', free + 'LowerArm', free + 'Hand'], v().set(edge.x + side * .75, .75, edge.z + back * .3), v().set(side, 0, back), v().set(0, -1, 0));
      look(eye, .4);
      one.settle();
    },
    dispose() { for (const shape of shapes) shape.dispose(); one.dispose(); root.removeFromParent(); },
  };
}
