// M-160: the red door's scene, posed picture by picture out of filmed clips for bake.ts. Seconds: shared/reddoor/scene.ts.
import * as THREE from 'three';
import { PLACES, times } from '../../shared/reddoor/scene.ts';
import { fingers, hold } from './grip.ts';
import type { Body } from '../../host/opening/body.ts';
import pull from './moves/pull.json' with { type: 'json' };

/** Sebi comes out with the case, and his shoulder is at Alex. */
const OUT = 10, KNOCK = 10.56;
/** Alex's hips: where he stands when he is hit, and where they come down. */
const HIT = [6.2, 6.18], DOWN = [6.1, 7.5];
/** The run is posed as in the second sketch, on the same clock: there he set off here. */
const PUSH = 10.55;
const { smoothstep, radToDeg, lerp, clamp } = THREE.MathUtils;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Point = [number, number, number];
const up = v(0, 1, 0);

/** The filmed pairs of moves/pull.mjs: `Drag` and `Bump` for Sebi, `Dragged` and `Bumped` for whoever carries it. Made with Alex: `tall` is
 *  how much higher the hips of this one are. */
function filmed(name: keyof typeof pull, tall = 1) {
  const { times: at, tracks } = pull[name];
  return new THREE.AnimationClip(name, -1, Object.entries(tracks).map(([key, values]) =>
    key.endsWith('position') ? new THREE.VectorKeyframeTrack(key, at, values.map((value) => value * tall)) : new THREE.QuaternionKeyframeTrack(key, at, values)));
}
const during = (name: keyof typeof pull, second: number) => clamp(second - pull[name].from, 0, pull[name].times.at(-1)! - .001);

// Partial layers on the borrowed bodies only. The two TV rigs share a
// skeleton. Borrow the existing CMU two-hand strike from Alex's clip set.
function layers(body: Body) {
  return body as unknown as {
    clips: Map<string, THREE.AnimationClip>;
    put(name: string, t: number, share: number, only: RegExp): void;
  };
}

function carrier(b: Body, t: number) {
  const turn = smoothstep(t, 8.04, 8.55);
  const walk = clamp(t - times.hall, 0, 1.35);
  const rest = smoothstep(walk, .86, 1.35);
  const remaining = Math.max(0, 1.105 - walk + .49 * integral((walk - .86) / .49));
  const free = t - times.rip, knocked = Math.max(0, t - KNOCK);
  // The fall runs on through the run, where only a leg of his is seen, to the picture he sits up from.
  const down = t < times.run ? Math.max(0, knocked - .2) : t < times.floor ? lerp(times.run - KNOCK - .2, 1.78, (t - times.run) / (times.floor - times.run)) : t - times.floor + 1.78;
  const fall = smoothstep(knocked, .16, .46);
  const bearing = 90 - 16 * smoothstep(walk, .5, 1.25) + 190 * turn;
  // Hit on the right shoulder he goes round that way, and down along the hall.
  const yaw = lerp(bearing, 180, smoothstep(knocked, 0, .55));
  // Translate the fall by the travel of its toes.
  b.place('hall', 6.06 - remaining * 1.22, 6.18 + .085 * smoothstep(walk, .5, 1.25)
    + .47 * fall + .82 * smoothstep(down, 0, .52), yaw);
  const hands = fingers(true), idle = t - 4.12;
  // Stay within the part of Scared that faces the threat.
  const reaction = 1.07 + (t - 8.45) * .28, held = during('Dragged', 1.3 + (t - times.grab + .05) * .76);
  if (t < 8) {
    b.pose('Walk', .12 + walk * .71, { ...hands, and: { clip: 'Idle01', t: idle, share: .23 + .77 * rest } });
    // Keep head, spine and feet in the upright performance throughout.
    const breath = smoothstep(t, 4.94, 5.41) * (1 - smoothstep(t, 6.42, 6.95));
    if (breath) layers(b).put('MxShrug', clamp((t - 4.88) * .86, .23, 1.59), breath, /Shoulder$/);
  } else if (t < 8.75) {
    const spin = smoothstep(t, 8, 8.15) * (1 - smoothstep(t, 8.46, 8.75));
    b.pose('Idle01', idle, { ...hands, and: { clip: 'TurnLeft', t: (t - 8) * 1.1, share: spin } });
    layers(b).put('Scared', reaction, smoothstep(t, 8.45, 8.75), /^(?!.*(?:Index|Middle|Thumb|Ring|Little))/);
  } else if (free <= 0) {
    // The filmed one holds back, then is pulled half a step. He held on with one hand, side on: with both on the case the whole
    // body faces it more.
    const share = smoothstep(t, times.close, times.grab + .05);
    b.pose('Scared', reaction, { ...hands, and: { clip: 'Dragged', t: held, share } });
    b.turn('Hips', 0, SQUARE.alex * share);
  } else {
    // The case is gone from his hands: he steps back, hands still up before him.
    const open = ['HandGrip', .75 * (1 - smoothstep(free, 0, .2))] as const, loose = smoothstep(free, 0, .4);
    if (fall < 1) {
      b.pose('Dragged', held, { left: open, right: open, and: { clip: 'Stumble', t: Math.min(free, 1.05), share: loose } });
      const jolt = smoothstep(knocked, 0, .13);
      // Thrown, he steps back once more, and the feet do not catch him.
      if (knocked) layers(b).put('Stumble', knocked, smoothstep(knocked, 0, .12), /Hips|Leg|Foot|Toes/);
      if (jolt) layers(b).put('Bumped', knocked, jolt, /Spine|Chest|Neck|Head|Shoulder|Arm|Hand/);
      layers(b).put('SlipFallGetUp', down, fall, /./);
      b.root.updateMatrixWorld(true);
      b.turn('Hips', 0, SQUARE.alex * (1 - loose));
    } else b.pose('SlipFallGetUp', down);
    if (t < times.run) {
      // The knock throws his hips down the hall: fastest at once, and slower and slower.
      b.root.updateMatrixWorld(true);
      const hips = b.spot('Hips'), way = thrown(knocked), sure = smoothstep(free, 0, .55);
      b.root.position.x += (lerp(HIT[0], DOWN[0], way) - hips.x) * sure;
      b.root.position.z += (lerp(HIT[1], DOWN[1], way) - hips.z) * sure;
    }
  }
  b.root.updateMatrixWorld(true);
  if (t >= times.close && t < KNOCK) b.feel('worried', t, { over: { brows_scared: 1.35, eyes_wide: 1.15, scared_mouth: .35 } });
  // (A second on: the face is in pain at once, as it had long been in the second sketch.)
  else b.feel(t >= KNOCK ? 'pain' : t >= 8 ? 'scared' : t > 5.69 ? 'amused' : 'worried', t < times.run ? t : t + 1 - 7 / 24);
}

/** Share of the way he is thrown, seconds after the knock. */
function thrown(second: number) {
  const u = clamp((second - .03) / .87, 0, 1), start = smoothstep(second, 0, .12);
  return start * (1 - (1 - u) ** 2);
}

// Integral of smoothstep over the acceleration interval.
function integral(u: number) {
  const k = clamp(u, 0, 1);
  return k ** 3 * (1 - k / 2);
}

const escape = new THREE.CatmullRomCurve3([
  [5.26, 6.19], [5.76, 5.91], [6.62, 5.82], [7.05, 5.92], [7.6, 5.98],
  [7.92, 6.55], [7.93, 7.6], [7.9, 8.9], [7.82, 9.9], [7.85, 10.6],
  [8.4, 11.02], [9.6, 11.08], [10.6, 11.08],
].map(([x, z]) => v(x, 0, z)));

/** Metres: how far short of the doorway's edge he plants himself, and the case before his shoulders in the tug. */
const SHORT = .3, REACH = .44;
/** The case against his chest: how far up from the hips to the shoulders, and metres before that line. */
const HUG = { up: .5, out: .19 };
/** Degrees the filmed two are turned to face the case. */
const SQUARE = { sebi: -24, alex: -42 };
/** Metres a second at so many seconds from OUT: he runs into Alex, loses speed, and is off. */
const PACE = [[0, 0], [.62, 3.3], [.74, 2], [1.4, 4], [9, 4]];
function covered(push: number) {
  let metres = 0;
  for (let i = 1; i < PACE.length; i++) {
    const [from, a] = PACE[i - 1], [to, b] = PACE[i], span = clamp(push - from, 0, to - from);
    metres += span * (a + (b - a) * span / (to - from) / 2);
  }
  return metres;
}

function striker(b: Body, t: number) {
  const u = Math.max(0, t - times.split);
  const step = smoothstep(u, .07, .59);
  const push = Math.max(0, t - (t < times.run ? OUT : PUSH)), ramp = .9;
  const distance = t < times.run ? covered(push) : 4 * (push < ramp ? ramp * integral(push / ramp) : push - ramp / 2);
  const k = Math.min(1, distance / escape.getLength());
  const p = escape.getPointAt(k), d = escape.getTangentAt(k);
  const yaw = lerp(84, radToDeg(Math.atan2(d.x, d.z)), smoothstep(push, 0, .45));
  // He stops an arm's length short of Alex and makes that up in the run.
  const short = lerp(.5 * (1 - step), SHORT, smoothstep(u, .25, .55)) * (1 - smoothstep(push, .1, 1));
  b.place('hall', p.x - short, p.z, yaw);
  const hands = fingers(false);
  const drag = during('Drag', .7 + Math.max(0, t - times.grab) * .62), square = smoothstep(u, .17, .6);
  // The filmed one turns away with the pull; with both hands on the case he keeps his chest to it.
  const facing = SQUARE.sebi - 40 * smoothstep(t, times.grab + .25, times.grab + .95);
  if (push === 0) {
    // At impact the palms stop on the leaf. The same thrust continues
    // through the split. One half cycle of Walk under the upper body.
    const strike = .367 + Math.min(u, .37);
    const taking = smoothstep(u, .17, .51);
    b.pose('Shove', strike, { ...hands, and: t < times.close
      ? { clip: 'DoorGrab', t: .41 + .45 * smoothstep(u, .09, .7), share: taking }
      : { clip: 'Drag', t: drag, share: square } });
    const leg = smoothstep(u, .01, .16) * (1 - smoothstep(u, .45, .64));
    if (leg) layers(b).put('Walk', .11 + .333 * step, .71 * leg, /Leg|Foot|Toes/);
    if (t >= times.close) b.turn('Hips', 0, facing * square);
  } else {
    // Two footfalls per half-second of capture, 2.8 per second at 4 m/s.
    const upper = t < times.run ? { clip: 'Drag', t: drag } : { clip: 'DoorGrab', t: 1.54 };
    b.pose(upper.clip, upper.t, { ...hands, and: { clip: 'Run', t: .105 + distance * .175, share: smoothstep(push, 0, .64) } });
    if (t < times.run) b.turn('Hips', 0, facing * (1 - smoothstep(push, 0, .64)));
    // The right shoulder first, as the filmed one goes into the other.
    const knock = t < times.run ? smoothstep(push, .3, .6) * (1 - smoothstep(push, .66, 1)) : 0;
    if (knock) layers(b).put('Bump', Math.max(0, push - .5), knock, /Spine|Chest|Shoulder/);
  }
  b.root.updateMatrixWorld(true);
  b.face({ horror_stare: 1, brows_possessed: 1, snarl: .8, eyes_wide: .6 });
}

function transfer(stat: THREE.Object3D, sebi: Body, a: Body, t: number) {
  const height = (b: Body) => (b.spot('LeftUpperArm').y + b.spot('RightUpperArm').y) * .5;
  const tug = smoothstep(t, times.grab, times.grab + .35);
  const away = smoothstep(t, times.rip, times.rip + .3);
  const high = height(a) - .24 + .11 * smoothstep(t, 8, 8.55);
  stat.position.copy(a.at(0, high, .38));
  stat.quaternion.copy(a.root.quaternion);
  if (sebi.root.visible) {
    // His shoulders lead the case: his weight goes back and it follows.
    const left = sebi.spot('LeftUpperArm'), right = sebi.spot('RightUpperArm'), hips = sebi.spot('Hips');
    const chest = left.clone().add(right).multiplyScalar(.5);
    const front = chest.clone().addScaledVector(sebi.way(0, 0, 1), REACH);
    front.y = lerp(stat.position.y, chest.y - .23, tug * .5);
    stat.position.lerp(front, tug);
    // Won, he turns it on its end between his two hands, and has it against his chest all the way.
    const side = right.sub(left).normalize(), back = side.clone().cross(chest.clone().sub(hips)).normalize(), ahead = back.clone().negate();
    const flat = new THREE.Matrix4().makeBasis(side.clone().cross(back), side, back);
    stat.position.lerp(hips.lerp(chest, HUG.up).addScaledVector(ahead, HUG.out), away);
    stat.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(flat), away);
    const near = t < times.close;
    hold(sebi, stat, false, near ? .105 * (1 - smoothstep(t, 9, 9.25)) : .03 * (1 - smoothstep(t, 8.875, 8.98)), smoothstep(t, near ? 8.765 : 8.72, near ? 9.015 : 8.9),
      near ? .19 * (1 - smoothstep(t, 8.93, 9.19)) : .04 * (1 - smoothstep(t, 8.875, 9)), near ? 0 : -24 * (1 - away), away);
  }
  const free = t - times.rip;
  // The case goes: his hands spring back to where he had it before the tug, stay up before his chest, and part when he is hit.
  const had = new THREE.Object3D();
  // Round to where his chest looks: the wrists stay straight.
  const drawn = smoothstep(free, .1, .5), ahead = a.way(0, 0, 1);
  ahead.lerp(a.spot('LeftUpperArm').sub(a.spot('RightUpperArm')).cross(up).setY(0).normalize(), .9 * drawn).normalize();
  const breast = a.spot('Hips').addScaledVector(ahead, .4 - .05 * drawn);
  breast.y = high + .05 * drawn;
  had.position.copy(stat.position).lerp(breast, smoothstep(free, -.01, .12));
  had.quaternion.copy(stat.quaternion).slerp(new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), ahead), smoothstep(free, -.01, .06));
  hold(a, had, true, .06 * smoothstep(free, -.06, .02) + .05 * smoothstep(free, .1, .5), 1 - smoothstep(t, KNOCK, KNOCK + .2));
  stat.updateMatrixWorld(true);
}

/** The others: they stand there and are glad, the door bursts, they shrink from him, step back and go down. */
function friend(b: Body, place: number, t: number, sebi: Body) {
  const { x, z, yaw, falls, to, turn } = PLACES[place], reacts = 8.05 + .12 * place, u = t - falls;
  const scared = smoothstep(t, reacts, reacts + .4), gone = smoothstep(u, 0, .25), down = Math.max(0, u - .35), fall = smoothstep(u, .35, .7);
  b.place('hall', x, z, yaw + turn * smoothstep(u, 0, .5));
  const reaction = Math.min(1.07 + Math.max(0, t - reacts) * .3, 1.9);
  b.pose('Idle01', t + place * 1.7, { and: { clip: 'Scared', t: reaction, share: scared } });
  if (u > 0) {
    layers(b).put('Stumble', Math.min(u, 1.05), gone, /./);
    if (fall) layers(b).put('SlipFallGetUp', Math.min(down, 1.78), fall, /./);
    b.root.updateMatrixWorld(true);
    // Their hips go where the fall takes them, fastest at once.
    const hips = b.spot('Hips'), way = smoothstep(u, 0, .12) * (1 - (1 - clamp(u / 1.15, 0, 1)) ** 2), sure = smoothstep(u, 0, .4);
    b.root.position.x += (lerp(x, to[0], way) - hips.x) * sure;
    b.root.position.z += (lerp(z, to[1], way) - hips.z) * sure;
  }
  b.root.updateMatrixWorld(true);
  if (fall < 1) b.look(sebi.root.visible ? sebi.spot('Head') : v(5.6, 1.3, 6.17), .7 * (1 - fall));
  b.root.updateMatrixWorld(true);
}

const hipsOf = (b: Body) => { b.relax(); b.root.updateMatrixWorld(true); return b.spot('Hips').y; };
/** `alex`: his clips and the height of his hips, which the filmed pairs were fitted to. */
export function prepare(carrying: Body, sebi: Body, others: readonly (readonly [number, Body])[], stat: THREE.Object3D, alex: { shove: THREE.AnimationClip; hips: number }) {
  const tall = hipsOf(carrying) / alex.hips;
  layers(sebi).clips.set('Shove', alex.shove);
  layers(sebi).clips.set('Drag', filmed('Drag'));
  layers(sebi).clips.set('Bump', filmed('Bump'));
  layers(carrying).clips.set('Dragged', filmed('Dragged', tall));
  layers(carrying).clips.set('Bumped', filmed('Bumped', tall));
  return (t: number) => {
    sebi.root.visible = t >= times.split;
    carrier(carrying, t);
    if (sebi.root.visible) striker(sebi, t);
    transfer(stat, sebi, carrying, t);
    for (const [place, body] of others) friend(body, place, t, sebi);
  };
}
export { hipsOf };
