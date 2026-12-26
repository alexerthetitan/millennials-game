// M-112: one more Sebi (rig.ts `standIn`) for the house's own events: over the ceiling on hands and feet, and leaning round a door frame.
// The crawl is a filmed one (crawl.json, tools/sebi/crawl.mjs), turned upside down: his body, the order of his hands and feet and how they
// lift are the film's; hands and feet are put where they hold on (two bones each), with a longer reach. He touches nothing in the game.
import * as THREE from 'three';
import { WALL_HEIGHT } from '../level/apartment.ts';
import { lengthen } from './hem.ts';
import { airAt, dropAt, holdAt, roomFor, wayAt } from '../level/house.ts';
import film from './crawl.json' with { type: 'json' };
import type { SebiRig } from './rig.ts';

type V = THREE.Vector3;
/** Where a hand or foot holds on: metres along his way, how high, and how far to his right. */
type Grip = { at: number; y: number; aside: number };
const smooth = (k: number) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
const SIDES = [['Left', 1], ['Right', -1]] as const;
/** `stride`: metres in one round of all four. `hold`: the part of the time each holds on. `low`: the film's heights, his arms bent more.
 *  `longer`: his shoulders are further from his hips than the film's (m). `tilt`: his head end hangs lower.
 *  `from`: where in the film he hangs still. `hips`: they are this much lower than the film's, or his legs would fold too far (m). */
const CRAWL = { stride: 1, deep: 1.05, hold: .5, lift: .1, low: .85, longer: .2, tilt: .2, from: .22, hips: .16 };
/** No part of a leg turns faster than this (radians a second): a leg folds over four frames of a film, not in one. */
const TURN = 10.5;
/** Each limb: the middle of its hold in the film (part of a round); and how far in front of his middle that is, how far out (m), and what it
 *  holds on to near a door (level/house.ts `holdAt`). */
const HOLDS = { LeftHand: .85, RightHand: .4, LeftFoot: .54, RightFoot: .06 };
const HAND = { front: .52, out: .3, before: .4, after: .48, from: .5 }, FOOT = { front: -.65, out: .29, before: .27, after: .23, from: .51 };
/** Where they hold on while he hangs in his corner, spread like a spider's legs: ahead of his middle, and out (m). */
const SPRAWL = { LeftHand: [.3, .28], RightHand: [.37, .26], LeftFoot: [-.63, .48], RightFoot: [-.71, .24] };
/** He is alive there: a breath every so many seconds, how far it moves him (m), and how far his chest and his head turn with it (radians); now
 *  one hand and now the other lets go every so often, for so long, comes down that far and takes hold a little beside; his arms shake (radians). Then, before he goes, he pulls himself back (m) for so many seconds. `lean`: his chest hangs lower than on the way, so that he can look at whoever comes. */
const LIFE = { lean: .62, breath: 2.6, sink: .035, chest: .17, nod: .22, grip: 1.5, takes: .75, lift: .2, moves: .045, shake: .1, coil: .09, coils: .2 };
const PLACE = Object.fromEntries(film.joints.map((name, i) => [name, i * 3])) as Record<string, number>;

/** How far (m) the bones of the fingers and the ball of the foot are from what they lie on, how far back and aside a wrist goes, and between what angles a foot is to its shin (radians). */
const FINGER = .02, TOE = .035, BACK = 1.1, ASIDE = .5, ANKLE = 1.6;
/** How far back his fingers bend at the knuckles (radians); how long the last part of a finger is, and how thick (m). */
const STRETCH = .36, TIP = .022, THICK = .022;
/** The corners of his sole from the ankle, as he stands, in lengths from the ankle to the ball of the foot: heel and toes. */
const SOLE = [[-.25, -.35], [.25, -.35], [-.3, 1.2], [.3, 1.2]], UNDER = .72;
/** How steep the line from his ankle to the ball of his foot is with the sole flat (radians). */
const FLAT = .52;
/** Where a knee goes, against his hips: to his belly's side and up to his chest, a little out. */
/** And while he hangs there: up, front, out. */
const KNEES: Record<'Left' | 'Right', [number, number, number]> = { Left: [-.97, .52, .63], Right: [-.46, .23, -.27] };
/** The least of a round that the first step takes. */
const FIRST = .34;
const KNEE = { up: .53, front: 1.29, out: .52 };
/** The film's place of his middle, ahead of its own zero. */
const MIDDLE = .13;
/** A knee or an elbow is so thick (m). */
const JOINT = .075;

export interface Haunter {
  readonly root: THREE.Group;
  /** On the ceiling, `walked` metres along his way (level/house.ts), looking at `eye`; `t` seconds after he came, `gone` since he went. */
  cling(walked: number, eye: V, t?: number, gone?: number): void;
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
  lengthen(model);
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
  /** How steeply his head end hangs lower now. */
  let lean: number = CRAWL.tilt;
  /** A joint of the film at `phase` rounds: x his left, y off the ground, z ahead of his middle. */
  function filmed(phase: number, joint: string) {
    const n = film.frames.length, at = ((phase % 1) + 1) % 1 * n, i = Math.floor(at), k = at - i, j = PLACE[joint], one = film.frames[i % n], two = film.frames[(i + 1) % n];
    const p = v().set(one[j] + (two[j] - one[j]) * k, one[j + 1] + (two[j + 1] - one[j + 1]) * k, one[j + 2] + (two[j + 2] - one[j + 2]) * k);
    p.z += /Arm|Hand|Neck/.test(joint) ? CRAWL.longer : joint === 'Waist' ? CRAWL.longer / 2 : 0;
    p.y = p.y * CRAWL.low + lean * (p.z - MIDDLE);
    return p;
  }
  const mid = (phase: number, part: string) => filmed(phase, 'Left' + part).add(filmed(phase, 'Right' + part)).multiplyScalar(.5);
  const seen = (phase: number, joint: string, walked: number) => onWay(filmed(phase, joint), walked);
  /** From the film's ground to his way under the ceiling: upside down, so his left is on the other side. */
  function onWay(p: V, walked: number) {
    const m = walked + p.z - MIDDLE, w = wayAt(m);
    return v().set(w.x - w.tz * p.x, WALL_HEIGHT - dropAt(m) * CRAWL.deep - p.y, w.z + w.tx * p.x);
  }
  /** A hand or foot on its way through the air (`t`, 0 to 1) from one hold to the next, each so many metres along and `aside` to his right:
   *  its place, and the way ahead. */
  function hold(one: Grip, two: Grip, t: number, lift: number) {
    const k = t * t * (3 - 2 * t), m = one.at + (two.at - one.at) * k, aside = one.aside + (two.aside - one.aside) * k, w = wayAt(m), y = one.y + (two.y - one.y) * k;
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
  function hand(name: 'Left' | 'Right', point: V, way: V, off: V, out: V, air: number, lower_ = 0) {
    const ahead = way.clone();
    const { long, rest: was } = palms[name], fingers = v(), palm = v(), knuckle = v(), back = ahead.clone().multiplyScalar(-1);
    let tilt = .35;
    for (let i = 0; i < 4; i++) {
      fingers.copy(ahead).multiplyScalar(Math.cos(tilt)).addScaledVector(off, -Math.sin(tilt));
      knuckle.copy(point).addScaledVector(off, FINGER + lower_);
      const lower = reach(name + 'Hand', knuckle.clone().addScaledVector(fingers, -long), out, back);
      palm.copy(off).multiplyScalar(-Math.cos(tilt)).addScaledVector(ahead, -Math.sin(tilt));
      const bent = Math.atan2(lower.dot(palm), lower.dot(fingers)) - BACK, aside = Math.asin(lower.dot(b.crossVectors(ahead, off)));
      if (bent <= 0 && Math.abs(aside) <= ASIDE) break;
      tilt = Math.min(1.1, tilt + Math.max(0, bent));
      const turned = aside - Math.max(-ASIDE, Math.min(ASIDE, aside));
      ahead.multiplyScalar(Math.cos(turned)).addScaledVector(b.crossVectors(ahead, off), Math.sin(turned)).normalize();
    }
    face_(bones[name + 'Hand'], basisOf(fingers, palm).multiply(was.clone().invert()));
    // The fingers lie down on it, each its own way, as far back as a finger goes.
    for (const finger of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) {
      const bone = bones[name + finger + 'Proximal'], end = bones[name + finger + 'Intermediate'];
      if (!bone || !end) continue;
      bone.quaternion.copy(rest.get(bone)!); bone.updateMatrixWorld(true);
      const from = end.getWorldPosition(v()).sub(bone.getWorldPosition(a)).normalize(), to = from.clone().addScaledVector(off, -from.dot(off));
      if (finger !== 'Thumb') to.addScaledVector(ahead, .6);
      to.normalize();
      swing(bone, from, to, Math.min(1, STRETCH / Math.max(.01, from.angleTo(to))) * (1 - air * .4));
    }
    // Where the hand is steeper than they bend, he hangs by their tips.
    let deep = 0;
    for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
      const last = bones[name + finger + 'Distal'], before = bones[name + finger + 'Intermediate'];
      if (!last || !before) continue;
      const tip = last.getWorldPosition(v()), from = before.getWorldPosition(a);
      tip.addScaledVector(b.subVectors(tip, from).normalize(), TIP);
      deep = Math.max(deep, -tip.sub(point).dot(off) + THICK);
    }
    if (!lower_ && deep > .002) hand(name, point, way, off, out, air, deep);
  }
  /** The sole on the ceiling, the toes ahead and out; the heel comes off it as far as his ankle needs. */
  function foot(name: 'Left' | 'Right', point: V, ahead: V, off: V, out: V, hips: THREE.Quaternion, spread: number, lower = 0) {
    const { long, rest: was } = soles[name], ball = v(), toes = v(), mix = (k: 0 | 1 | 2, to: number) => to + (KNEES[name][k] - to) * spread;
    const knee = v().set(0, mix(0, KNEE.up), mix(1, KNEE.front)).applyQuaternion(hips).addScaledVector(out, mix(2, KNEE.out));
    let steep = FLAT;
    for (let i = 0; i < 6; i++) {
      toes.copy(ahead).multiplyScalar(Math.cos(steep)).addScaledVector(off, -Math.sin(steep));
      ball.copy(point).addScaledVector(off, TOE + lower);
      const over = reach(name + 'Foot', ball.clone().addScaledVector(toes, -long), knee, out).angleTo(toes) - ANKLE;
      if (over <= 0) break;
      steep = Math.min(1.35, steep + over);
    }
    const end = bones[name + 'Foot'];
    end.quaternion.copy(rest.get(end)!);
    end.updateMatrixWorld(true);
    const loose = end.getWorldQuaternion(q());
    face_(end, basisOf(toes, off).multiply(was.clone().invert()));
    const now = end.getWorldQuaternion(q()), far = loose.angleTo(now);
    if (far > .95) face_(end, loose.slerp(now, .95 / far).multiply(were.get(end)!.clone().invert()));
    // Not a corner of the sole in the ceiling.
    const by = end.getWorldQuaternion(q()).multiply(were.get(end)!.clone().invert()), ankle = end.getWorldPosition(v());
    const deep = Math.max(...SOLE.map(([x, z]) => -v().set(x, -UNDER, z).multiplyScalar(long).applyQuaternion(by).add(ankle).sub(point).dot(off)));
    if (!lower && deep > .002) foot(name, point, ahead, off, out, hips, spread, deep);
  }
  /** A leg turns no faster than a leg can: where the steps ask for more, it comes a little later, and stays under the ceiling. */
  const legs: Record<string, { gone: number; turned: THREE.Quaternion[] }> = {};
  function slowly(name: 'Left' | 'Right', gone: number) {
    const parts = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => bones[name + part]), wanted = parts.map((bone) => bone.getWorldQuaternion(q())), was = legs[name], took = was ? gone - was.gone : 0;
    if (was && took > 0 && took < .2) {
      parts.forEach((bone, i) => {
        const to = was.turned[i].rotateTowards(wanted[i], TURN * took);
        bone.quaternion.copy(bone.parent!.getWorldQuaternion(q()).invert().multiply(to));
        bone.updateMatrixWorld(true);
      });
      const [upper, , end] = parts, by = end.getWorldQuaternion(q()).multiply(were.get(end)!.clone().invert()), ankle = end.getWorldPosition(v()), hip = upper.getWorldPosition(v());
      const deep = Math.max(...SOLE.map(([x, z]) => v().set(x, -UNDER, z).multiplyScalar(soles[name].long).applyQuaternion(by).y)) + ankle.y - WALL_HEIGHT;
      if (deep > 0) swing(upper, ankle.clone().sub(hip).normalize(), ankle.clone().setY(ankle.y - deep).sub(hip).normalize());
    }
    legs[name] = { gone, turned: parts.map((bone) => bone.getWorldQuaternion(q())) };
  }
  return {
    root,
    cling(walked, eye, t = 0, gone = 0) {
      for (const [bone, was] of rest) bone.quaternion.copy(was);
      const phase = CRAWL.from + walked / CRAWL.stride, still = 1 - smooth(walked / .4), coil = smooth(gone / LIFE.coils) * (1 - smooth(walked / .6));
      lean = CRAWL.tilt + (LIFE.lean - CRAWL.tilt) * (1 - smooth(walked / .8));
      const breath = Math.sin(t / LIFE.breath * 2 * Math.PI) * (1 - smooth(gone / LIFE.coils)), hung = t - gone;
      const shake = (n: number) => (Math.sin(t * 43 + n * 2.1) + Math.sin(t * 59 + n * 4.7)) / 2 * still;
      // Hanging: up and down with his breath, and back before he goes. His hands and feet stay where they are.
      const start = wayAt(walked), shift = v().set(-start.tx * LIFE.coil * coil, -LIFE.sink * breath + .03 * coil + .004 * shake(2), -start.tz * LIFE.coil * coil);
      // The body hangs on the film's joints, bent along his way: round the corners and down under the doors like a snake.
      const hip = mid(phase, 'UpperLeg'), waist = seen(phase, 'Waist', walked), chest = mid(phase, 'UpperArm');
      waist.add(shift); waist.y -= CRAWL.hips / 2;
      const low = onWay(hip, walked).add(shift), top = onWay(chest, walked).add(shift); top.y -= LIFE.chest * .3 * breath; low.y -= CRAWL.hips;
      const across = (part: string) => onWay(filmed(phase, 'Left' + part), walked).sub(onWay(filmed(phase, 'Right' + part), walked));
      const hips = frame(waist.clone().sub(low), across('UpperLeg')), ribs = frame(top.clone().sub(waist), across('UpperArm'));
      root.quaternion.identity(); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
      face_(bones.Hips, hips);
      const now = bones.LeftUpperLeg.getWorldPosition(v()).add(bones.RightUpperLeg.getWorldPosition(a)).multiplyScalar(.5);
      root.position.copy(low).sub(now);
      root.updateMatrixWorld(true);
      face_(bones.Spine, hips.clone().slerp(ribs, .35)); face_(bones.Chest, hips.clone().slerp(ribs, .7)); face_(bones.UpperChest, ribs);
      for (const [name, side] of SIDES) for (const end of ['Hand', 'Foot'] as const) {
        const limb = `${name}${end}` as const, mid = HOLDS[limb], it = end === 'Hand' ? HAND : FOOT, round = phase - mid + CRAWL.hold / 2, n = Math.floor(round);
        // It holds on at one place of the ceiling; then through the air to the next, softly off and on. The first one is where he hung.
        const air = (at: number) => Math.max(0, (at - Math.floor(at) - CRAWL.hold) / (1 - CRAWL.hold)), first = CRAWL.from - mid + CRAWL.hold / 2;
        const place = (n: number): Grip => n <= Math.floor(first) ? { at: SPRAWL[limb][0], y: WALL_HEIGHT, aside: -side * SPRAWL[limb][1] } : { ...holdAt((mid - CRAWL.from + n) * CRAWL.stride + it.front, it), aside: -side * it.out };
        // Its first way through the air is never a short jerk, wherever in the film he starts.
        const part = first - Math.floor(first), lands = Math.max(1 - part, FIRST) * CRAWL.stride, lifts = Math.max(0, CRAWL.hold - part) * CRAWL.stride, begins = walked < lands;
        let t = begins ? Math.max(0, (walked - lifts) / (lands - lifts)) : air(round);
        const from = begins ? Math.floor(first) : n, off = v().set(0, -1, 0), { point, ahead } = hold(place(from), place(from + 1), t, CRAWL.lift);
        // A hand that finds a better grip.
        const out = v().crossVectors(off, ahead).multiplyScalar(side);
        if (end === 'Hand' && begins) {
          const turn = hung / LIFE.grip / 2 + (side + 1) / 4, k = Math.floor(turn), grip = Math.max(0, 1 - (1 - turn + k) * 2 * LIFE.grip / LIFE.takes), up = Math.sin(grip * Math.PI) * still;
          const spot = (n: number, w: number) => Math.sin(n * 2.4 + w + side), to = smooth(grip), stays = LIFE.moves * (1 - smooth(t * 3));
          point.addScaledVector(ahead, stays * (spot(k, 0) * (1 - to) + spot(k + 1, 0) * to) + .12 * up).addScaledVector(out, stays * .6 * (spot(k, 2) * (1 - to) + spot(k + 1, 2) * to));
          point.y -= LIFE.lift * up; t = Math.max(t, up);
          out.addScaledVector(off, LIFE.shake * shake(side)).normalize();
        }
        if (end === 'Hand') hand(name, point, ahead.addScaledVector(out, .3).normalize(), off, out, t);
        else { foot(name, point, ahead, off, out, hips, begins ? 1 - smooth(t) : 0); slowly(name, gone); }
      }
      look(eye, .45, [.77, .7]);
      // The head to one side and the other, slowly.
      const nod = LIFE.nod * Math.sin(t * 1.3) * (1 - smooth(gone / LIFE.coils));
      swing(bones.Head, v().set(0, 1, 0), v().set(Math.sin(nod) * start.tz, Math.cos(nod), -Math.sin(nod) * start.tx));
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
