// M-138: how a body gets from one direction to another. The server's direction changes in one tick, and the whole body went round with it,
// feet and all. Here the head goes first, then the chest, then the hips, and the feet stay where they stand until they step. Only
// the drawing: where somebody is, which way they look, what they see and who is caught are untouched, and the body is always over
// the spot the server has it on. The steps are the clips' own (the filmed walk, run and turn); this says when a foot leaves the floor,
// and keeps it still until then. Works from bone names, for Sebi and for the players.
import * as THREE from 'three';

export interface SetOffInput {
  /** Where they look, world (forward is -sin, -cos): the group's own direction. */
  yaw: number;
  /** How far the legs' way is from that, + to the left (somebody who walks sideways). */
  hips: number;
  /** The clip that plays walks. */
  walks: boolean;
  /** Or it steps round on the spot: its feet leave the floor by themselves too. */
  steps?: boolean;
  /** Nothing else has the body (a slap, a seat, something the hands do, the ceiling). */
  free: boolean;
  /** Not free, but what has the body comes in slowly (SlapPose.eased): the feet go over to it, not there at once. */
  fades?: boolean;
  /** Standing, they turn their head and chest this far before the feet follow (radians). */
  ease: number;
  /** Put somewhere else, or not drawn for a while: nothing carries over. */
  jumped?: boolean;
}

/** How soon each part goes along, 1/s: most of a turn is done after 4 / this. */
const RATE = { head: 16, chest: 11.5, hips: 8.5, held: 30 } as const;
/** A turn of the hips further than this takes longer, not faster (rad): some 350 degrees a second. */
const FAR = 1.75;
/** Furthest the chest may be from the hips, and the head from the chest (rad). */
const TWIST = 1.1, NECK = 1.15;
/** What of the way between look and legs the chest takes, in the steady walk aside. */
const ASIDE = .35;
/** Standing askew longer than this many seconds, by more than this (rad), the feet follow too. */
const SETTLE = { after: 1.2, from: .2 } as const;
/** Seconds a step takes, how high the foot goes at least (m), and how far from the clip's place it may stay behind (m), or turned (rad). */
const STEP = { first: .24, next: .21, stand: .32, lift: .065, behind: .42, near: .13, turn: .4, most: .85 } as const;
/** A standing foot goes round on its ball when the hips are this far from it, and no foot goes round faster than that (rad, rad/s). */
const PIVOT = .7, SWIVEL = 13;
/** No foot goes faster than a leg swings (m/s). */
const SWING = 5.5;
/** Further than this in one frame, nobody walked there (m). */
const AWAY = .8;
/** So long after they set off the feet go back to the walk (s). */
const UNDER_WAY = .8;
/** A foot on its toes stands no steeper than this (rad). */
const STEEP = 1.15;
/** The hips go down at most so far for a leg that stands far out, and no faster (m, m/s). */
const LOWER = .05, SINKS = .25;
/** At a stop the feet go with the clips, unless the hips still have this far to go (rad); what they were from the clip goes this soon (1/s). */
const GLIDES = .4, GLIDE = 12;
/** So long after the last step the standing clip says where the feet stand (s). */
const STOOD = .4;
/** Slower than this they stand, whatever the clip still does (m/s). */
const STILL = .12;
/** The clips have gone over into each other after this many seconds. */
const SOON = .3;
/** One foot goes past the other at least this far to its side (m). */
const APART = .16;
/** How far a foot that comes down may point away from the hips (rad). */
const SPLAY = .55;
/** A foot of the clip is in the air this high above the floor and higher than the other one (m); lower than the other, it stands. The
 *  walks were filmed with the weight on the ball of the foot, a few centimetres up, so the height alone does not say it. */
const UP_FROM = .035, HIGHER = .01, DOWN_TO = .02;
/** The drawn foot of the last picture is this near to where it is worked out to have been, or it is not of the last picture (m). */
const SAME = .3;
const UP = new THREE.Vector3(0, 1, 0), { clamp } = THREE.MathUtils;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (u: number) => u * u * (3 - 2 * u);

/** Critically damped, on a circle. */
class Turn {
  x = 0;
  v = 0;
  set(to: number) { this.x = to; this.v = 0; }
  /** `most`: from no further than this at a time: a long way is not gone faster than that. */
  step(to: number, rate: number, dt: number, most = Infinity) {
    const goal = clamp(to, this.x - most, this.x + most), off = this.x - goal, k = Math.exp(-rate * dt), push = (this.v + rate * off) * dt;
    this.v = (this.v - rate * push) * k;
    this.x = goal + (off + push) * k;
  }
}

interface Foot {
  side: 1 | -1;
  hip: THREE.Object3D; knee: THREE.Object3D; ankle: THREE.Object3D; toe: THREE.Object3D;
  /** The hinge of the knee and the height of the toes, as they stand at rest. */
  hinge: THREE.Vector3; shinHinge: THREE.Vector3; sole: number;
  /** Where the clip has the toes now, and the drawn ones from there; the drawn foot's direction from the clip's. */
  at: THREE.Vector3; ankleAt: THREE.Vector3; hold: THREE.Quaternion; height: number; before: THREE.Vector3;
  off: THREE.Vector3; spin: number;
  down: boolean; lock: THREE.Vector3; faces: number;
  /** In the air: 0 to 1, for how long, and how high above the way it goes. */
  u: number; time: number; arc: number;
  /** Where it stands when they stand, from the middle between the feet's hips, in their own direction. */
  home: THREE.Vector3;
}

/** Seconds into a clip at which each foot leaves the floor. */
export interface Lifts { left: number; right: number }
export type SetOff = ReturnType<typeof createSetOff>;

/** `model`: the glTF scene (its own +z is their front) in the rest pose, inside the group that is placed and turned. */
export function createSetOff(model: THREE.Object3D, bones: Record<string, THREE.Object3D>) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), pole = new THREE.Vector3(), goal = new THREE.Vector3();
  const q = new THREE.Quaternion(), r = new THREE.Quaternion(), by = new THREE.Quaternion(), foot0 = new THREE.Quaternion(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  model.updateWorldMatrix(true, true);
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(model.getWorldQuaternion(q)), floor = model.getWorldPosition(c).y;
  const feet: Foot[] = [];
  for (const [name, sign] of [['Left', 1], ['Right', -1]] as const) {
    const [hip, knee, ankle, toe] = ['UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((part) => bones[name + part]);
    if (!hip || !knee || !ankle || !toe) continue;
    const own = (bone: THREE.Object3D) => side.clone().applyQuaternion(bone.getWorldQuaternion(q).invert());
    feet.push({ side: sign, hip, knee, ankle, toe, hinge: own(hip), shinHinge: own(knee), sole: toe.getWorldPosition(c).y - floor, at: new THREE.Vector3(), ankleAt: new THREE.Vector3(), hold: new THREE.Quaternion(), height: 0, before: new THREE.Vector3(),
      off: new THREE.Vector3(), spin: 0, down: true, lock: new THREE.Vector3(), faces: 0, u: 1, time: 1, arc: 0, home: model.parent!.worldToLocal(toe.getWorldPosition(new THREE.Vector3())).setY(0) });
  }
  const works = feet.length === 2 && !!bones.Hips;
  const back = ['Spine', 'UpperChest', 'Neck', 'Head'].map((name) => bones[name]).filter(Boolean);
  const mine = [bones.Hips, ...back, ...feet.flatMap((f) => [f.hip, f.knee, f.ankle, f.toe])].filter(Boolean).map((bone) => [bone, new THREE.Quaternion()] as const);
  let touched = false;

  const head = new Turn(), chest = new Turn(), hips = new Turn();
  let ready = false, walked = false, turning = false, askew = 0, busy = false, busyFor = 0, was = 0, went = 0;

  function turn(bone: THREE.Object3D, rotation: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(q);
    r.copy(q).invert().multiply(rotation).multiply(q);
    bone.quaternion.premultiply(r);
    bone.updateWorldMatrix(false, true);
  }
  const about = (bone: THREE.Object3D | undefined, angle: number) => { if (bone && Math.abs(angle) > 1e-4) turn(bone, by.setFromAxisAngle(UP, angle)); };
  /** The turn that brings direction `u` with hinge `n` to direction `to` with hinge `hinge` (each hinge squared to its direction). */
  function basis(out: THREE.Matrix4, along: THREE.Vector3, hinge: THREE.Vector3) {
    const x = hinge.addScaledVector(along, -hinge.dot(along)).normalize();
    return out.makeBasis(x, along, goalZ.crossVectors(x, along));
  }
  const root = model.parent!, place = new THREE.Vector3(), placeWas = new THREE.Vector3();
  let pace = 0, low = 0, lag = 0, stood = 1, homed = false, gliding = false;
  const sat = new THREE.Vector3();
  const spot = new THREE.Vector3(), aim = new THREE.Vector3(), gap = new THREE.Vector3(), goalZ = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), hinge = new THREE.Vector3();
  function lay(bone: THREE.Object3D, was: THREE.Vector3, now: THREE.Vector3, own: THREE.Vector3, next: THREE.Vector3) {
    basis(m, from.copy(was).normalize(), hinge.copy(own).applyQuaternion(bone.getWorldQuaternion(q)));
    m.transpose();
    basis(m2, to.copy(now).normalize(), hinge.copy(next));
    turn(bone, by.setFromRotationMatrix(m2.multiply(m)));
  }

  /** The foot to its place: the toes where they are held, the heel up as far as the leg needs it, the knee between hips and foot. */
  function reach(foot: Foot, facing: number) {
    // The knee's hinge as the clip has it, turned half of the way from the hips to the foot.
    n.copy(foot.hinge).applyQuaternion(foot.hip.getWorldQuaternion(q)).applyAxisAngle(UP, wrap(foot.faces - facing) * .5);
    const left = new THREE.Vector3().copy(n);
    foot.hip.getWorldPosition(a); foot.knee.getWorldPosition(b); foot.ankle.getWorldPosition(c);
    const thigh = a.distanceTo(b), shin = b.distanceTo(c), long = (thigh + shin) * .997;
    by.setFromAxisAngle(UP, foot.spin);
    foot0.copy(by).multiply(foot.hold);
    const toe = goal.copy(foot.at).add(foot.off), heel = w.subVectors(foot.ankleAt, foot.at).applyQuaternion(by);
    let pitch = 0;
    const ankle = c.copy(toe).add(heel);
    // (Only a foot behind: one in front stands on its heel.)
    if (a.distanceTo(ankle) > long && (toe.x - a.x) * Math.sin(foot.faces) + (toe.z - a.z) * Math.cos(foot.faces) > -.02) {
      // Up on the toes: the ankle goes round them, forward.
      const axis = n.set(heel.z, 0, -heel.x).normalize();
      const most = Math.max(.1, STEEP - Math.atan2(heel.y, Math.hypot(heel.x, heel.z)));
      for (pitch = .1; pitch < most; pitch += .1) if (a.distanceTo(ankle.copy(heel).applyAxisAngle(axis, -pitch).add(toe)) <= long) break;
      let low = pitch - .1;
      for (let i = 0; i < 5; i++) { const mid = (low + pitch) / 2; if (a.distanceTo(ankle.copy(heel).applyAxisAngle(axis, -mid).add(toe)) <= long) pitch = mid; else low = mid; }
      ankle.copy(heel).applyAxisAngle(axis, -pitch).add(toe);
      foot0.premultiply(by.setFromAxisAngle(axis, -pitch));
    }
    u.subVectors(ankle, a);
    const far = clamp(u.length(), Math.abs(thigh - shin) + .01, long);
    u.normalize();
    n.copy(left).addScaledVector(u, -left.dot(u)).normalize();
    pole.crossVectors(u, n);
    const x = (thigh * thigh - shin * shin + far * far) / (2 * far), h = Math.sqrt(Math.max(thigh * thigh - x * x, 1e-8));
    const knee = goal.copy(a).addScaledVector(u, x).addScaledVector(pole, h), end = ankle.copy(a).addScaledVector(u, far);
    foot.knee.getWorldPosition(b);
    const next = new THREE.Vector3().copy(n);
    lay(foot.hip, b.clone().sub(a), knee.clone().sub(a), foot.hinge, next);
    foot.knee.getWorldPosition(b); foot.ankle.getWorldPosition(w);
    lay(foot.knee, w.clone().sub(b), end.clone().sub(b), foot.shinHinge, next);
    foot.ankle.parent!.getWorldQuaternion(q);
    foot.ankle.quaternion.copy(q.invert().multiply(foot0));
    foot.ankle.updateWorldMatrix(false, true);
    if (pitch) turn(foot.toe, by.setFromAxisAngle(w.set(Math.cos(foot.faces), 0, -Math.sin(foot.faces)), -pitch));
  }

  function lift(foot: Foot, time: number) {
    foot.down = false; foot.u = 0; foot.time = time;
  }

  return {
    /** Where in a clip that steps each foot goes up, in seconds: it comes in there, the foot that goes first in the air. `at`: puts the clip's
     *  bones at a time. */
    lifts(length: number, at: (t: number) => void): Lifts {
      const steps = 40, up = Array.from({ length: steps }, (_, i) => {
        at(length * i / steps);
        model.updateWorldMatrix(true, true);
        const [l, r] = feet.map((foot) => foot.toe.getWorldPosition(a).y);
        return l - r;
      });
      const from = (sign: number) => Math.max(0, up.findIndex((d, i) => d * sign <= HIGHER && up[(i + 1) % steps] * sign > HIGHER)) * length / steps;
      return works ? { left: from(1), right: from(-1) } : { left: 0, right: 0 };
    },
    /** Which foot goes first when they set off to `to` (world): 1 the left, -1 the right. */
    lead(to: number): 1 | -1 { return !works || wrap(to - hips.x) >= 0 ? 1 : -1; },
    /** How fast the hips turn, rad/s (the clip that turns on the spot goes by it). */
    get turn() { return hips.v; },
    /** Before anything else touches the bones in a frame: this file's turns off again. */
    restore() { if (touched) { for (const [bone, pose] of mine) bone.quaternion.copy(pose); bones.Hips.position.copy(sat); } touched = false; },
    /** Last of the poses, before the clothes. */
    update(dt: number, { yaw, hips: aside, walks: steppingClip, steps: stepping = false, free, fades, ease, jumped }: SetOffInput) {
      if (!works) return;
      // How fast they really go: the clip goes on for a moment after they have stopped.
      root.updateWorldMatrix(true, false);
      place.setFromMatrixPosition(root.matrixWorld);
      const far0 = ready && !jumped && dt > 0 ? Math.hypot(place.x - placeWas.x, place.z - placeWas.z) / dt : 0;
      pace += (far0 - pace) * (1 - Math.exp(-dt * 30));
      placeWas.copy(place);
      stood = steppingClip ? 0 : stood + dt;
      const walks = steppingClip && pace > STILL, steps = walks || !steppingClip && stepping;
      const legs = yaw + (steppingClip ? aside : 0), middle = yaw + (steppingClip ? aside * ASIDE : 0);
      // (Far away at once, after a pause: put there too.)
      if (!ready || jumped || far0 * dt > AWAY) {
        head.set(yaw); chest.set(middle); hips.set(legs);
        busy = turning = gliding = false; ready = true; walked = walks; was = legs;
      }
      // Standing: the look goes round first; past a limit, or after a while, the feet follow.
      const off = Math.abs(wrap(legs - hips.x));
      askew = !walks && off > SETTLE.from ? askew + dt : 0;
      turning = walks || !free || off > ease || askew > SETTLE.after || turning && off > .03;
      // All three go round the same way as the hips.
      const round = hips.x, headWas = head.x;
      head.step(round + wrap(yaw - round), free ? RATE.head : RATE.held, dt, free ? FAR : undefined);
      chest.step(round + wrap(middle - round), free ? RATE.chest : RATE.held, dt, free ? FAR : undefined);
      hips.step(turning ? round + wrap(legs - round) : round, free ? RATE.hips : RATE.held, dt, free ? FAR : undefined);

      went = wrap(head.x - headWas);

      const d = wrap(hips.x - legs), front = legs, moved = wrap(legs - was);
      was = legs;
      const up = clamp(chest.x - hips.x, -TWIST, TWIST), over = clamp(head.x - hips.x - up, -NECK, NECK);
      lag = d + up + over;
      const starts = walks && !walked, stops = !walks && walked;
      walked = walks;
      let begins = false;
      // They stop: no step of ours. The walk goes over into the stance as the clips do, and what the feet still were from it fades.
      if (stops) { gliding = busy && Math.abs(d) < GLIDES; if (gliding) for (const foot of feet) { foot.down = true; foot.u = 1; foot.arc = 0; } }
      if (fades && busy && !gliding) { gliding = true; for (const foot of feet) { foot.down = true; foot.u = 1; foot.arc = 0; } }
      if (!fades && (starts || !free)) { if (gliding) busy = false; gliding = false; }
      if (free && !jumped && !busy && (starts || Math.abs(d) > (steppingClip || stood < STOOD ? GLIDES : .12))) {
        busy = begins = true;
        busyFor = 0;
        // The bones' matrices still have the last picture.
        for (const foot of feet) foot.before.setFromMatrixPosition(foot.toe.matrixWorld);
      }
      busyFor += dt;
      if (!free && !fades) busy = false;
      if (!busy) low = 0;
      if (!busy && stood > 1 && !homed) {
        homed = true;
        model.updateWorldMatrix(true, true);
        for (const foot of feet) foot.home.setFromMatrixPosition(foot.toe.matrixWorld).sub(place).setY(0).applyAxisAngle(UP, -legs);
      }
      if (steppingClip) homed = false;
      if (!busy && Math.abs(d) + Math.abs(up) + Math.abs(over) < 1e-3) return;
      for (const [bone, pose] of mine) pose.copy(bone.quaternion);
      sat.copy(bones.Hips.position);
      touched = true;
      model.updateWorldMatrix(true, true);
      const middleAt = model.getWorldPosition(spot), ground = spot.y;
      if (busy) for (const foot of feet) {
        foot.toe.getWorldPosition(foot.at); foot.ankle.getWorldPosition(foot.ankleAt); foot.ankle.getWorldQuaternion(foot.hold);
        foot.height = foot.at.y - ground - foot.sole;
      }
      // Their place too: a clip that stands with the hips beside the middle would swing them round it.
      if (bones.Hips && Math.abs(d) > 1e-4) {
        bones.Hips.getWorldPosition(c).sub(middleAt).applyAxisAngle(UP, d).add(middleAt);
        bones.Hips.position.copy(bones.Hips.parent!.worldToLocal(c));
      }
      about(bones.Hips, d);
      about(bones.Spine, up * .45);
      about(bones.UpperChest, up * .55);
      about(bones.Neck, over * .4);
      about(bones.Head, over * .6);
      if (!busy) return;

      const first = starts ? this.lead(legs) : 0;
      // Where a foot comes down: along the way, as far as the hips let it. Standing, under the hips.
      const lands = walks || turning ? clamp(0, d - SPLAY, d + SPLAY) : d;
      // Well under way: a foot that is in the air is the clip's again.
      const under = walks && busyFor > UNDER_WAY && Math.abs(d) < .05;
      let still = true;
      // Just begun: they stand where they were drawn last, which is the clip's place turned back by what the body turned.
      if (begins) for (const foot of feet) {
        const other = foot === feet[0] ? feet[1] : feet[0];
        foot.lock.subVectors(foot.at, middleAt).applyAxisAngle(UP, d).add(middleAt);
        if (foot.lock.distanceTo(foot.before) < SAME) foot.lock.copy(foot.before);
        foot.faces = front + d;
        foot.off.subVectors(foot.lock, foot.at); foot.spin = d;
        foot.down = true;
        if (!starts && foot.height > UP_FROM && foot.height > other.height + HIGHER) lift(foot, STEP.next);
      }
      // The foot on the side they turn to goes first.
      const order = d <= 0 ? feet : [feet[1], feet[0]];
      // The legs' way is another one at once (a walk aside that ends): the feet are still where they were, and step round, or go over from there.
      if (gliding && Math.abs(moved) > .15) {
        if (free) gliding = false;
        else for (const foot of feet) { foot.off.subVectors(foot.lock, foot.at); foot.spin = wrap(foot.faces - front); }
      }
      if (gliding) for (const foot of feet) {
        const less = Math.exp(-dt * GLIDE);
        foot.off.multiplyScalar(less);
        foot.spin *= less;
        foot.lock.copy(foot.at).add(foot.off);
        foot.faces = front + foot.spin;
        if (foot.off.length() > .006 || Math.abs(foot.spin) > .02) still = false;
      } else for (const foot of order) {
        const other = foot === feet[0] ? feet[1] : feet[0], { height } = foot;
        // From the clip's place to where it should come down.
        const to = aim.set(0, 0, 0);
        // (A walk that is going out still reaches ahead and behind: until it is gone, where they stood last.)
        if (!walks) (stood < STOOD ? to.copy(foot.home).applyAxisAngle(UP, front).setY(foot.at.y - middleAt.y) : to.subVectors(foot.at, middleAt)).applyAxisAngle(UP, lands).add(middleAt).sub(foot.at).setY(Math.min(0, -height));
        if (foot.down) {
          // It stays where it stands, and does not come up with the clip's until it leaves.
          foot.lock.y = steps ? Math.min(foot.at.y, foot.lock.y) : foot.lock.y + (foot.at.y + to.y - foot.lock.y) * Math.min(1, dt * 12);
          // The body goes round over it: it turns on its ball.
          const bent = wrap(foot.faces - hips.x);
          foot.faces -= clamp(bent - clamp(bent, -PIVOT, PIVOT), -SWIVEL * dt, SWIVEL * dt);
          const far = gap.subVectors(foot.lock, foot.at).sub(to).setY(0).length(), can = other.down || other.u > .8;
          const leaves = steps && foot.at.y - foot.lock.y > UP_FROM && can;
          // (A clip that is still going out does not say where to stand.)
          if (walks ? foot.side === first || !starts && (leaves || can && (far > STEP.behind * .6 || Math.abs(bent) > STEP.turn) || far > STEP.behind || Math.abs(bent) > STEP.most)
            : leaves || busyFor > SOON && can && (far > (turning ? STEP.near / 2 : STEP.near) || Math.abs(wrap(foot.faces - front - lands)) > STEP.turn)) {
            lift(foot, !walks ? STEP.stand : foot.side === first ? STEP.first : STEP.next);
          } else if (!walks && !turning && far < .03) foot.lock.addScaledVector(gap, -Math.min(1, dt * 1.5));
        }
        if (!foot.down) {
          // A new direction under a foot in the air, or a clip that begins: it has further to go.
          if ((Math.abs(moved) > .15 || starts) && foot.u > .3) lift(foot, STEP.next);
          // From where it is towards where it comes down, whatever has become of that since: never a jump.
          const u0 = foot.u, u1 = Math.min(1, u0 + dt / foot.time), part = u1 < 1 ? (smooth(u1) - smooth(u0)) / (1 - smooth(u0)) : 1;
          foot.u = u1;
          gap.copy(foot.at).add(to).sub(foot.lock).multiplyScalar(part);
          const late = gap.length() > SWING * dt;
          foot.lock.add(gap.clampLength(0, SWING * dt));
          foot.faces += clamp(wrap(front + lands - foot.faces) * part, -SWIVEL * dt, SWIVEL * dt);
          foot.arc += (Math.max(0, STEP.lift * Math.sin(Math.PI * u1) - Math.max(0, height)) - foot.arc) * Math.min(1, dt * 25);
          // Not through the other leg: it goes past on its own side.
          gap.subVectors(foot.lock, other.lock);
          const cos = Math.cos(hips.x), sin = Math.sin(hips.x), beside = foot.side * -(gap.x * cos - gap.z * sin), along = Math.abs(gap.x * sin + gap.z * cos);
          const push = foot.side * -Math.min(dt * 2, Math.max(0, APART - beside)) * (1 - THREE.MathUtils.smoothstep(along, .1, .32));
          foot.lock.x += push * cos; foot.lock.z -= push * sin;
          if (u1 >= 1 && !late && !under && (!steps || height < DOWN_TO || height < other.height)) foot.down = true;
        } else foot.arc *= Math.exp(-dt * 25);
        foot.off.subVectors(foot.lock, foot.at);
        foot.off.y += foot.arc;
        foot.spin = wrap(foot.faces - front);
        if (foot.off.length() > .006 || Math.abs(foot.spin) > .02) still = false;
      }
      // As low as a leg needs that stands far out.
      let short = 0;
      for (const foot of feet) if (foot.down) {
        foot.hip.getWorldPosition(a); foot.knee.getWorldPosition(b); foot.ankle.getWorldPosition(c);
        const long = a.distanceTo(b) + b.distanceTo(c), at = gap.subVectors(foot.ankleAt, foot.at).applyAxisAngle(UP, foot.spin).add(foot.at).add(foot.off);
        // (The heel comes up for some of it.)
        const flat = Math.hypot(at.x - a.x, at.z - a.z);
        short = Math.max(short, a.y - at.y - Math.sqrt(Math.max(.01, long * long - flat * flat)) - .03);
      }
      low += clamp((clamp(short, 0, LOWER) - low) * Math.min(1, dt * 14), -SINKS * dt, SINKS * dt);
      if (low > .001) {
        bones.Hips.getWorldPosition(c).y -= low;
        bones.Hips.parent!.worldToLocal(c);
        bones.Hips.position.copy(c);
        bones.Hips.updateWorldMatrix(false, true);
      }
      for (const foot of feet) reach(foot, hips.x);
      if (still && low < .004 && busyFor > SOON && Math.abs(d) < .02 && feet.every((foot) => foot.down || foot.u >= 1)) busy = gliding = false;
    },
    /** How far the head went round this frame, world. */
    get turned() { return went; },
    /** How far the head still is from where they go. */
    get lag() { return lag; },
    /** The feet are its to place this frame. */
    get busy() { return busy; },
    /** For the checks. */
    get state() { return { head: head.x, chest: chest.x, hips: hips.x, busy, feet: feet.map(({ down, off, spin, u: at }) => ({ down, off: off.length(), spin, u: at })) }; },
  };
}
