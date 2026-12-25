// M-112: one more Sebi (rig.ts `standIn`) for the house's own events: over the ceiling on hands and feet, and leaning round a door frame.
// The crawl is a filmed one (crawl.json, tools/sebi/crawl.mjs), turned upside down: his body, the order of his hands and feet and how they
// lift are the film's; hands and feet are put where they hold on (two bones each), with a longer reach. He touches nothing in the game.
import * as THREE from 'three';
import { WALL_HEIGHT } from '../level/apartment.ts';
import { airAt, dropAt, holdAt, roomFor, wayAt } from '../level/house.ts';
import film from './crawl.json' with { type: 'json' };
import type { SebiRig } from './rig.ts';

type V = THREE.Vector3;
const SIDES = [['Left', 1], ['Right', -1]] as const;
/** `stride`: metres in one round of all four. `hold`: the part of the time each holds on. `low`: the film's heights, his arms bent more.
 *  `longer`: his shoulders are further from his hips than the film's (m). `tilt`: his head end hangs lower.
 *  `from`: where in the film he hangs still. */
const CRAWL = { stride: 1, deep: 1.05, hold: .5, lift: .1, low: .85, longer: .2, tilt: .1, from: .22 };
/** Each limb: the middle of its hold in the film (part of a round); and how far in front of his middle that is, how far out (m), and what it
 *  holds on to near a door (level/house.ts `holdAt`). */
const HOLDS = { LeftHand: .85, RightHand: .4, LeftFoot: .54, RightFoot: .06 };
const HAND = { front: .52, out: .3, before: .45, after: .3, from: .5 }, FOOT = { front: -.7, out: .18, before: .2, after: .2, from: .45 };
const PLACE = Object.fromEntries(film.joints.map((name, i) => [name, i * 3])) as Record<string, number>;

/** How far (m) the bones of the fingers and the ball of the foot are from what they lie on, how far back and aside a wrist goes, and between what angles a foot is to its shin (radians). */
const FINGER = .02, TOE = .085, BACK = 1.1, ASIDE = .6, ANKLE = [.4, 1.6];
/** Where a knee goes, against his hips: to his belly's side and up to his chest, a little out. */
const KNEE = { up: .2, front: 1, out: .3 };
/** The film's place of his middle, ahead of its own zero. */
const MIDDLE = .13;
/** A knee or an elbow is so thick (m). */
const JOINT = .075;

export interface Haunter {
  readonly root: THREE.Group;
  /** On the ceiling, `walked` metres along his way (level/house.ts), looking at `eye`. */
  cling(walked: number, eye: V): void;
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
  /** `far`: how far back his head goes against his chest at most, and how far round (radians). */
  function look(eye: V, neck = .45, far?: [number, number]) {
    const to = eye.clone().sub(bones.Head.getWorldPosition(v())).normalize();
    if (far) {
      const chest = bones.UpperChest.getWorldQuaternion(q()).multiply(were.get(bones.UpperChest)!.clone().invert()), at = to.applyQuaternion(chest.clone().invert());
      const up = Math.min(far[0], Math.asin(at.y)), side = Math.max(-far[1], Math.min(far[1], Math.atan2(at.x, Math.max(.35, at.z))));
      to.set(Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)).applyQuaternion(chest);
    }
    for (const [name, share] of [['Neck', neck], ['Head', 1]] as const) swing(bones[name], face.clone().applyQuaternion(bones.Head.getWorldQuaternion(q())).normalize(), to, share);
  }
  /** Where he stands, `x` his left, `y` his head, `z` his face; `at`: his chest. */
  function place(at: { x: number; y: number; z: number }) {
    for (const [bone, was] of rest) bone.quaternion.copy(was);
    body.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
    root.quaternion.copy(body);
    root.position.set(at.x, at.y, at.z).sub(middle.clone().applyQuaternion(body));
    root.updateMatrixWorld(true);
  }
  const at0 = (name: string) => bones[name].getWorldPosition(v());
  const were = new Map(Object.values(bones).map((bone) => [bone, bone.getWorldQuaternion(q())] as const));
  /** At rest: which way each limb's upper bone goes, and the way its joint folds out of the line (a knee forward, an elbow back). */
  const limbs = Object.fromEntries(SIDES.flatMap(([name, side]) => [['UpperArm', 'LowerArm', 'Hand'], ['UpperLeg', 'LowerLeg', 'Foot']].map(([upper, lower, end]) => {
    const s = at0(name + upper), j = at0(name + lower), e = at0(name + end);
    const out = upper === 'UpperArm' ? v().set(-side, 0, 0).applyQuaternion(were.get(bones[name + upper])!) : v().set(0, 0, 1);
    return [name + end, { names: [name + upper, name + lower, name + end], long: [s.distanceTo(j), j.distanceTo(e)], first: basisOf(j.clone().sub(s), out), second: basisOf(e.clone().sub(j), out) }];
  })));
  /** At rest: along the fingers, and out of the palm; along the foot. */
  const palms = Object.fromEntries(SIDES.map(([name, side]) => {
    const along = at0(name + 'MiddleProximal').sub(at0(name + 'Hand')), thumb = at0(name + 'IndexProximal').sub(at0(name + 'LittleProximal')), palm = along.clone().cross(thumb).multiplyScalar(side);
    return [name, { long: along.length(), rest: basisOf(along, palm) }];
  }));
  const soles = Object.fromEntries(SIDES.map(([name]) => { const along = at0(name + 'Toes').sub(at0(name + 'Foot')); return [name, { long: along.length(), rest: basisOf(along, v().set(0, 1, 0)) }]; }));

  /** The turn that has y along `along` and z towards `front`. */
  function basisOf(along: V, front: V) {
    const y = along.clone().normalize(), z = front.clone().addScaledVector(y, -front.dot(y)).normalize();
    return q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  }
  /** Turns `bone`, in the world, by `by` from how it was at rest. */
  function face_(bone: THREE.Object3D, by: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(parent).invert();
    bone.quaternion.copy(parent.multiply(by).multiply(were.get(bone)!));
    bone.updateMatrixWorld(true);
  }
  const frame = (up: V, left: V) => { const y = up.clone().normalize(), x = left.clone().addScaledVector(y, -left.dot(y)).normalize(); return q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
  /** A joint of the film at `phase` rounds: x his left, y off the ground, z ahead of his middle. */
  function filmed(phase: number, joint: string) {
    const n = film.frames.length, at = ((phase % 1) + 1) % 1 * n, i = Math.floor(at), k = at - i, j = PLACE[joint], one = film.frames[i % n], two = film.frames[(i + 1) % n];
    const p = v().set(one[j] + (two[j] - one[j]) * k, one[j + 1] + (two[j + 1] - one[j + 1]) * k, one[j + 2] + (two[j + 2] - one[j + 2]) * k);
    p.z += /Arm|Hand|Neck/.test(joint) ? CRAWL.longer : joint === 'Waist' ? CRAWL.longer / 2 : 0;
    p.y = p.y * CRAWL.low + CRAWL.tilt * (p.z - MIDDLE);
    return p;
  }
  const mid = (phase: number, part: string) => filmed(phase, 'Left' + part).add(filmed(phase, 'Right' + part)).multiplyScalar(.5);
  const seen = (phase: number, joint: string, walked: number) => onWay(filmed(phase, joint), walked);
  /** From the film's ground to his way under the ceiling: upside down, so his left is on the other side. */
  function onWay(p: V, walked: number) {
    const m = walked + p.z - MIDDLE, w = wayAt(m);
    return v().set(w.x - w.tz * p.x, WALL_HEIGHT - dropAt(m) * CRAWL.deep - p.y, w.z + w.tx * p.x);
  }
  /** A hand or foot after `steps` holds (the part after the point: on its way through the air), `aside` to his right: its place, and the way ahead. */
  function hold(near: typeof HAND, step: number, t: number, first: number, aside: number, lift: number) {
    const one = holdAt(first + step * CRAWL.stride, near), two = holdAt(first + (step + 1) * CRAWL.stride, near), k = t * t * (3 - 2 * t);
    const m = one.at + (two.at - one.at) * k, w = wayAt(m), y = one.y + (two.y - one.y) * k;
    return { point: v().set(w.x + w.tz * aside, t > 0 ? Math.min(y, airAt(m)) - Math.sin(t * Math.PI) * lift : y, w.z - w.tx * aside), ahead: v().set(w.tx, 0, w.tz) };
  }
  /** A limb's end to `target`, its joint out `one` way; as far round to the `other` as it must to stay clear of ceiling and walls. */
  function reach(end: string, target: V, one: V, other: V) {
    const { names, long: [l1, l2], first, second } = limbs[end], from = bones[names[0]].getWorldPosition(v()), to = target.clone().sub(from);
    const d = Math.min(to.length(), (l1 + l2) * .985), k = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    to.normalize();
    const flat = (it: V) => it.clone().addScaledVector(to, -it.dot(to)).normalize(), u = flat(one), w = other.clone().addScaledVector(to, -other.dot(to));
    w.addScaledVector(u, -w.dot(u)).normalize();
    const out = v(), elbow = v();
    const put = (turned: number) => {
      out.copy(u).multiplyScalar(Math.cos(turned)).addScaledVector(w, Math.sin(turned));
      elbow.copy(to).multiplyScalar(l1 * k).addScaledVector(out, l1 * Math.sqrt(1 - k * k));
      return roomFor(elbow.clone().add(from)) - JOINT;
    };
    if (put(0) < 0) {
      let bad = 0, good = .1;
      while (good < 1.8 && put(good) < 0) { bad = good; good += .1; }
      for (let i = 0; i < 5; i++) { const half = (bad + good) / 2; if (put(half) < 0) bad = half; else good = half; }
      put(good);
    }
    const lower = to.clone().multiplyScalar(d).sub(elbow);
    face_(bones[names[0]], basisOf(elbow, out).multiply(first.clone().invert()));
    face_(bones[names[1]], basisOf(lower, out).multiply(second.clone().invert()));
    return lower.normalize();
  }
  /** The fingers flat on the ceiling; the palm comes off it, and the hand turns aside, as far as his wrist needs. */
  function hand(name: 'Left' | 'Right', point: V, ahead: V, off: V, out: V, air: number) {
    const { long, rest: was } = palms[name], fingers = v(), palm = v(), knuckle = point.clone().addScaledVector(off, FINGER), back = ahead.clone().multiplyScalar(-1);
    let tilt = .35;
    for (let i = 0; i < 4; i++) {
      fingers.copy(ahead).multiplyScalar(Math.cos(tilt)).addScaledVector(off, -Math.sin(tilt));
      const lower = reach(name + 'Hand', knuckle.clone().addScaledVector(fingers, -long), out, back);
      palm.copy(off).multiplyScalar(-Math.cos(tilt)).addScaledVector(ahead, -Math.sin(tilt));
      const bent = Math.atan2(lower.dot(palm), lower.dot(fingers)) - BACK, aside = Math.asin(lower.dot(b.crossVectors(ahead, off)));
      if (bent <= 0 && Math.abs(aside) <= ASIDE) break;
      tilt = Math.min(1.1, tilt + Math.max(0, bent));
      const turned = aside - Math.max(-ASIDE, Math.min(ASIDE, aside));
      ahead.multiplyScalar(Math.cos(turned)).addScaledVector(b.crossVectors(ahead, off), Math.sin(turned)).normalize();
    }
    face_(bones[name + 'Hand'], basisOf(fingers, palm).multiply(was.clone().invert()));
    // The fingers lie down on it, each its own way.
    for (const finger of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) for (const [part, next] of [['Proximal', 'Intermediate'], ['Intermediate', 'Distal']]) {
      const bone = bones[name + finger + part], end = bones[name + finger + next];
      if (!bone || !end) continue;
      const from = end.getWorldPosition(v()).sub(bone.getWorldPosition(a)).normalize(), to = from.clone().addScaledVector(off, -from.dot(off));
      if (finger !== 'Thumb') to.addScaledVector(ahead, .6);
      swing(bone, from, to.normalize(), 1 - air * .4);
    }
  }
  /** On the ball of the foot, the heel off. */
  function foot(name: 'Left' | 'Right', point: V, ahead: V, off: V, out: V, hips: THREE.Quaternion) {
    const { long, rest: was } = soles[name], ball = point.clone().addScaledVector(off, TOE), toes = v(), knee = v().set(0, KNEE.up, KNEE.front).applyQuaternion(hips).addScaledVector(out, KNEE.out);
    // How steep the foot is against the ceiling; as steep as his ankle can.
    let steep = 1;
    for (let i = 0; i < 4; i++) {
      toes.copy(ahead).multiplyScalar(-Math.cos(steep)).addScaledVector(off, -Math.sin(steep));
      const lower = reach(name + 'Foot', ball.clone().addScaledVector(toes, -long), knee, out);
      const angle = lower.angleTo(toes), over = angle - Math.max(ANKLE[0], Math.min(ANKLE[1], angle));
      if (!over) break;
      // The toes away from the shin, or towards it.
      const shin = Math.atan2(-lower.dot(off), -lower.dot(ahead));
      steep -= Math.sign(steep - shin) * over;
    }
    const end = bones[name + 'Foot'];
    end.updateMatrixWorld(true);
    const loose = end.getWorldQuaternion(q());
    face_(end, basisOf(toes, ahead.clone().sub(off)).multiply(was.clone().invert()));
    const now = end.getWorldQuaternion(q()), far = loose.angleTo(now);
    if (far > .95) face_(end, loose.slerp(now, .95 / far).multiply(were.get(end)!.clone().invert()));
  }
  return {
    root,
    cling(walked, eye) {
      for (const [bone, was] of rest) bone.quaternion.copy(was);
      const phase = CRAWL.from + walked / CRAWL.stride, going = Math.min(1, walked / .25);
      // The body hangs on the film's joints, bent along his way: round the corners and down under the doors like a snake.
      const hip = mid(phase, 'UpperLeg'), waist = seen(phase, 'Waist', walked), chest = mid(phase, 'UpperArm');
      const low = onWay(hip, walked), top = onWay(chest, walked);
      const across = (part: string) => onWay(filmed(phase, 'Left' + part), walked).sub(onWay(filmed(phase, 'Right' + part), walked));
      const hips = frame(waist.clone().sub(low), across('UpperLeg')), ribs = frame(top.clone().sub(waist), across('UpperArm'));
      root.quaternion.identity(); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
      face_(bones.Hips, hips);
      const now = bones.LeftUpperLeg.getWorldPosition(v()).add(bones.RightUpperLeg.getWorldPosition(a)).multiplyScalar(.5);
      root.position.copy(low).sub(now);
      root.updateMatrixWorld(true);
      face_(bones.Spine, hips.clone().slerp(ribs, .35)); face_(bones.Chest, hips.clone().slerp(ribs, .7)); face_(bones.UpperChest, ribs);
      for (const [name, side] of SIDES) for (const end of ['Hand', 'Foot'] as const) {
        const mid = HOLDS[`${name}${end}`], it = end === 'Hand' ? HAND : FOOT, round = phase - mid + CRAWL.hold / 2, n = Math.floor(round), p = round - n;
        // It holds on at one place of the ceiling; then through the air to the next, softly off and on.
        const t = Math.max(0, (p - CRAWL.hold) / (1 - CRAWL.hold)), off = v().set(0, -1, 0);
        const { point, ahead } = hold(it, n, t, (mid - CRAWL.from) * CRAWL.stride + it.front, -side * it.out, CRAWL.lift * going);
        const out = v().crossVectors(off, ahead).multiplyScalar(side);
        if (end === 'Hand') hand(name, point, ahead.addScaledVector(out, .3).normalize(), off, out, t);
        else foot(name, point, ahead, off, out, hips);
      }
      look(eye, .45, [.95, .8]);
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
