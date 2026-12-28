// M-160. Dev TV only, after __takenStage(). Seconds on the sketch clock.
import * as THREE from 'three';
import { RED } from '../../shared/level/apartment.ts';
import { unseen, type Stage } from '../snatch/scene.ts';
import { setUp } from './scene.ts';
import { fingers, hold } from './grip.ts';
import type { Body } from '../../host/opening/body.ts';
import pull from './moves/pull.json' with { type: 'json' };

// `hall`, `close`, `fall`, `run` and `floor` are cuts. From `grab` to `rip`, .625 s, is the tug.
export const times = { hall: 3, shut: 4.875, hit: 8, split: 8.583333, close: 8.875, grab: 9.25, rip: 9.875, fall: 10.125, run: 11 + 1 / 3, floor: 12 + 5 / 6, end: 13.625 };
/** Sebi's push-off, and when Alex's hands have lost the case: he stumbles from there. */
const PUSH = 10.55 - 7 / 24, REEL = times.rip - .01;
/** In the run Alex lies as in the second sketch, whose clock was 7/24 s ahead of this one. The last picture begins a little before he moves. */
const lying = (t: number) => t < times.run ? t - REEL : t + (t < times.floor ? 7 : -2) / 24 - 10.49;
const { smoothstep, radToDeg, lerp, clamp } = THREE.MathUtils;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Point = [number, number, number];
const up = v(0, 1, 0);

/** The filmed pair of moves/pull.mjs: `Drag` for Sebi, `Dragged` for Alex. Seconds of the film. */
function filmed(name: keyof typeof pull) {
  const { times: at, tracks } = pull[name];
  return new THREE.AnimationClip(name, -1, Object.entries(tracks).map(([key, values]) =>
    key.endsWith('position') ? new THREE.VectorKeyframeTrack(key, at, values) : new THREE.QuaternionKeyframeTrack(key, at, values)));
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
  const reel = Math.max(0, lying(t));
  // Seen from the hall the stumble goes over into the fall sooner, so that he does not stand and wait.
  const early = t < times.run ? .12 : 0;
  const fall = smoothstep(reel, .35 - early, .63 - early * .9);
  const down = Math.max(0, reel - .48 + early * 1.8);
  const bearing = 90 - 16 * smoothstep(walk, .5, 1.25) + 190 * turn;
  const yaw = lerp(bearing - 16 * smoothstep(reel, 0, .35), 180, fall);
  // Register the lateral displacement baked into Reel at the start of
  // SlipFallGetUp. Translate the fall by the travel of its toes.
  b.place('hall', 6.06 - remaining * 1.22, 6.18 + .085 * smoothstep(walk, .5, 1.25)
    + .47 * fall + .82 * smoothstep(down, 0, .52), yaw);
  const hands = fingers(true), idle = t - 4.12;
  // Stay within the part of Scared that faces the threat.
  const reaction = 1.07 + (t - 8.45) * .28, held = during('Dragged', 1.3 + (t - 9.2) * .76);
  if (t < 8) {
    b.pose('Walk', .12 + walk * .71, { ...hands, and: { clip: 'Idle01', t: idle, share: .23 + .77 * rest } });
    // Keep head, spine and feet in the upright performance throughout.
    const breath = smoothstep(t, 4.94, 5.41) * (1 - smoothstep(t, 6.42, 6.95));
    if (breath) layers(b).put('MxShrug', clamp((t - 4.88) * .86, .23, 1.59), breath, /Shoulder$/);
  } else if (t < 8.75) {
    const spin = smoothstep(t, 8, 8.15) * (1 - smoothstep(t, 8.46, 8.75));
    b.pose('Idle01', idle, { ...hands, and: { clip: 'TurnLeft', t: (t - 8) * 1.1, share: spin } });
    layers(b).put('Scared', reaction, smoothstep(t, 8.45, 8.75), /^(?!.*(?:Index|Middle|Thumb|Ring|Little))/);
  } else if (reel === 0) {
    // The filmed one holds back, then is pulled half a step. He held on with one hand, side on: with both on the case the whole
    // body faces it more.
    const share = smoothstep(t, 8.95, 9.3);
    b.pose('Scared', reaction, { ...hands, and: { clip: 'Dragged', t: held, share } });
    b.turn('Hips', 0, SQUARE.alex * share);
  } else if (reel < .35 - early) {
    const open = ['HandGrip', .75 * (1 - smoothstep(reel, 0, .2))] as const;
    b.pose('Dragged', held, { left: open, right: open, and: { clip: 'Reel', t: reel, share: smoothstep(reel, 0, .23) } });
    if (early) b.turn('Hips', 0, lerp(SQUARE.alex, BACKWARDS, smoothstep(reel, 0, .23)));
  } else {
    b.pose('Reel', Math.min(.72, reel), { and: { clip: 'SlipFallGetUp', t: down, share: fall } });
    if (early) b.turn('Hips', 0, BACKWARDS * (1 - fall));
  }
  b.root.updateMatrixWorld(true);
  if (t >= times.close && t < times.run) b.feel('worried', t, { over: { brows_scared: 1.35, eyes_wide: 1.15, scared_mouth: .35 } });
  // (A second on: the face is in pain at once, as it had long been in the second sketch.)
  else b.feel(reel > 0 ? 'pain' : t >= 8 ? 'scared' : t > 5.69 ? 'amused' : 'worried', t < times.run ? t : t + 1);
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
/** Degrees the filmed two are turned to face the case. */
const SQUARE = { sebi: -24, alex: -42 };
/** Reel was laid sideways: turned so that he stumbles away from the door, his face to it. */
const BACKWARDS = 80;

function striker(b: Body, t: number) {
  const u = Math.max(0, t - times.split);
  const step = smoothstep(u, .07, .59);
  const push = Math.max(0, t - PUSH), ramp = .9;
  const distance = 4 * (push < ramp ? ramp * integral(push / ramp) : push - ramp / 2);
  const k = Math.min(1, distance / escape.getLength());
  const p = escape.getPointAt(k), d = escape.getTangentAt(k);
  const yaw = lerp(84, radToDeg(Math.atan2(d.x, d.z)), smoothstep(push, 0, .45));
  // He stops an arm's length short of Alex and makes that up in the run.
  const short = lerp(.5 * (1 - step), SHORT, smoothstep(u, .25, .55)) * (1 - smoothstep(push, .1, 1));
  b.place('hall', p.x - short, p.z, yaw);
  const hands = fingers(false);
  const drag = during('Drag', .7 + Math.max(0, t - times.grab) * .62), square = smoothstep(u, .17, .6);
  // The filmed one turns away with the pull; with both hands on the case he keeps his chest to it.
  const facing = SQUARE.sebi - 40 * smoothstep(t, 9.5, 10.2);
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
  }
  b.root.updateMatrixWorld(true);
  b.face({ horror_stare: 1, brows_possessed: 1, snarl: .8, eyes_wide: .6 });
}

function transfer(s: Stage, a: Body, t: number) {
  const { stat, sebi } = s;
  const height = (b: Body) => (b.spot('LeftUpperArm').y + b.spot('RightUpperArm').y) * .5;
  const tug = smoothstep(t, times.grab, 9.6);
  const away = smoothstep(t, times.rip, times.rip + .3);
  const tucked = t < times.run ? 0 : 1;
  const high = height(a) - .24 + .11 * smoothstep(t, 8, 8.55);
  stat.position.copy(a.at(0, high, .38));
  stat.quaternion.copy(a.root.quaternion);
  if (sebi.root.visible) {
    // His shoulders lead the case: his weight goes back and it follows.
    const chest = sebi.spot('LeftUpperArm').add(sebi.spot('RightUpperArm')).multiplyScalar(.5);
    const front = chest.clone().addScaledVector(sebi.way(0, 0, 1), lerp(REACH, .36, away));
    front.y = lerp(stat.position.y, chest.y - .23, Math.max(away, tug * .5));
    stat.position.lerp(front, Math.max(tug, away));
    if (tucked) stat.position.lerp(sebi.at(0, height(sebi) - .23, .325), tucked);
    stat.quaternion.slerp(sebi.root.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI)), away);
    hold(sebi, stat, false, (t < times.close ? .105 : .055) * (1 - smoothstep(t, 9, times.grab)), smoothstep(t, 8.765, 9.015),
      (t < times.close ? .19 : .11) * (1 - smoothstep(t, 8.93, 9.19)), t >= times.close && t < times.run ? -24 : 0);
  }
  const free = t - times.rip;
  hold(a, stat, true, .105 * smoothstep(free, -.05, .06), 1 - smoothstep(free, .06, .2), .13 * smoothstep(free, .04, .19));
  stat.updateMatrixWorld(true);
}

function frame(s: Stage, a: Point, b: Point, fov: number, source: Point, power: number, colour: string, gain: number) {
  const { camera, light } = s;
  camera.position.set(...a);
  camera.up.set(0, 1, 0);
  camera.lookAt(...b);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const key = (globalThis as unknown as { __key: { watch(eye: object, height: number, gain: number): void } }).__key;
  key.watch({ x: a[0], z: a[2], tx: b[0], tz: b[2] }, a[1], gain);
  Object.assign(light, { distance: 9, decay: 1.1, angle: .8, intensity: power, penumbra: .8, castShadow: true });
  light.shadow.autoUpdate = true;
  light.color.set(colour);
  light.position.set(...source);
  light.target.position.set(...b);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
}

export async function prepare(s: Stage) {
  const { room, breakAt } = await setUp(s);
  const alex = s.bodies.get('alex')!;
  layers(s.sebi).clips.set('Shove', layers(alex).clips.get('Shove')!);
  layers(s.sebi).clips.set('Drag', filmed('Drag'));
  layers(alex).clips.set('Dragged', filmed('Dragged'));
  const mirror = s.root.getObjectByName('snatch-mirror')!;
  const bystander = s.scene.getObjectByName('adita');
  return (t: number) => {
    const bed = t < times.hall;
    s.loan.room(bed ? 'andrei' : 'hall');
    s.loan.door('kitchen', 1);
    s.loan.door('front', smoothstep(t, 11.98 - 7 / 24, 12.35 - 7 / 24));
    const kick = t < times.hit ? 0 : .025 * Math.exp(-8 * (t - times.hit));
    s.loan.door('andrei', 1 - smoothstep(t, 4.26, times.shut) + kick);
    for (const body of s.bodies.values()) body.root.visible = false;
    s.stat.visible = !bed && t < times.floor;
    s.sebi.root.visible = s.stat.visible && t >= times.split;
    if (bed) {
      frame(s, [RED.dx + 4.42, 1.43, 3.27], [RED.dx + 2.98, .86, 1.58], 39,
        [RED.dx + 1.74, 1.64, 2.62], 2.15, '#ff7563', .54);
    } else {
      carrier(alex, t);
      if (s.sebi.root.visible) striker(s.sebi, t);
      if (s.stat.visible) transfer(s, alex, t);
      alex.done();
      if (s.sebi.root.visible) s.sebi.done();
      if (t < times.close) {
        frame(s, [7.02, 1.51, 5.43], [5.66, 1.25, 6.43], 42, [7.19, 2.2, 5.86], 3.7, '#ffe9cf', .73);
      } else if (t < times.fall) {
        frame(s, [6.44, 1.4, 5.14], [5.56, 1.3, 6.22], 47, [6.05, 2.24, 5.44], 3.1, '#ffe9cf', 1.22);
      } else if (t < times.run) {
        // Chest height, on the same side of the two as before: the whole fall.
        frame(s, [6.5, 1.22, 4.3], [5.92, .86, 6.7], 56, [6.1, 2.35, 4.7], 4.4, '#ffe9cf', 1.1);
      } else if (t < times.floor) {
        frame(s, [7.8, 1.32, 4.86], [8, .83, 7.6], 64, [7.6, 2.3, 4.95], 5, '#ffe9cf', .9);
      } else {
        frame(s, [6.56, .86, 7.3], [5.95, .45, 7.9], 50, [6.3, 1.9, 6.9], 2.4, '#ffe9cf', 1);
      }
    }
    if (bystander) bystander.visible = false;
    room.visible = bed;
    s.root.visible = !bed;
    mirror.visible = false;
    s.loan.thermostat()!.visible = false;
    breakAt(t - times.split);
    unseen(s, true);
    for (const body of [alex, s.sebi]) if (!bed && body.root.visible) {
      const p = body.spot('Hips');
      body.puppet.light?.at('hall', p.x, Math.min(10, p.z), true, 0);
    }
  };
}
