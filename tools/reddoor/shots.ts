// M-160. Dev TV only, after __takenStage(). Seconds on the sketch clock.
import * as THREE from 'three';
import { RED } from '../../shared/level/apartment.ts';
import { unseen, type Stage } from '../snatch/scene.ts';
import { setUp } from './scene.ts';
import { fingers, hold } from './grip.ts';
import type { Body } from '../../host/opening/body.ts';

export const times = { hall: 3, shut: 4.875, hit: 8, split: 8.583333, grab: 9.25, rip: 10.5, end: 14 };
const { smoothstep, radToDeg, lerp, clamp } = THREE.MathUtils;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Point = [number, number, number];
const up = v(0, 1, 0);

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
  const reel = Math.max(0, t - 10.49);
  const fall = smoothstep(reel, .35, .63);
  const down = Math.max(0, reel - .48);
  const bearing = 90 - 16 * smoothstep(walk, .5, 1.25) + 190 * turn;
  const yaw = lerp(bearing - 16 * smoothstep(reel, 0, .35), 180, fall);
  // Register the lateral displacement baked into Reel at the start of
  // SlipFallGetUp. Translate the fall by the travel of its toes.
  b.place('hall', 6.06 - remaining * 1.22, 6.18 + .085 * smoothstep(walk, .5, 1.25)
    + .47 * fall + .82 * smoothstep(down, 0, .52), yaw);
  const hands = fingers(true), idle = t - 4.12;
  // Stay within the part of Scared that faces the threat.
  const reaction = 1.07 + (t - 8.45) * .28;
  if (t < 8) {
    b.pose('Walk', .12 + walk * .71, { ...hands, and: { clip: 'Idle01', t: idle, share: .23 + .77 * rest } });
    // Keep head, spine and feet in the upright performance throughout.
    const breath = smoothstep(t, 4.94, 5.41) * (1 - smoothstep(t, 6.42, 6.95));
    if (breath) layers(b).put('MxShrug', clamp((t - 4.88) * .86, .23, 1.59), breath, /Shoulder$/);
  } else if (t < 8.75) {
    const spin = smoothstep(t, 8, 8.15) * (1 - smoothstep(t, 8.46, 8.75));
    b.pose('Idle01', idle, { ...hands, and: { clip: 'TurnLeft', t: (t - 8) * 1.1, share: spin } });
    layers(b).put('Scared', reaction, smoothstep(t, 8.45, 8.75), /^(?!.*(?:Index|Middle|Thumb|Ring|Little))/);
  } else if (reel < .35) {
    b.pose('Scared', reaction, { ...hands, and: { clip: 'Reel', t: reel, share: smoothstep(reel, 0, .22) } });
  } else {
    b.pose('Reel', Math.min(.72, reel), { and: { clip: 'SlipFallGetUp', t: down, share: fall } });
  }
  b.root.updateMatrixWorld(true);
  b.feel(reel > 0 ? 'pain' : t >= 8 ? 'scared' : t > 5.69 ? 'amused' : 'worried', t);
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

function striker(b: Body, t: number) {
  const u = Math.max(0, t - times.split);
  const step = smoothstep(u, .07, .59);
  const push = Math.max(0, t - 10.55), ramp = .9;
  const distance = 4 * (push < ramp ? ramp * integral(push / ramp) : push - ramp / 2);
  const k = Math.min(1, distance / escape.getLength());
  const p = escape.getPointAt(k), d = escape.getTangentAt(k);
  const yaw = lerp(84, radToDeg(Math.atan2(d.x, d.z)), smoothstep(push, 0, .45));
  b.place('hall', p.x - .5 * (1 - step), p.z, yaw);
  const reach = .41 + .45 * smoothstep(u, .09, .7) + .27 * smoothstep(t, 9.28, 10.23)
    + .41 * smoothstep(t, 10.33, 10.63);
  const hands = fingers(false);
  if (push === 0) {
    // At impact the palms stop on the leaf. The same thrust continues
    // through the split. One half cycle of Walk under the upper body.
    const strike = .367 + Math.min(u, .37);
    b.pose('Shove', strike, { ...hands, and: { clip: 'DoorGrab', t: reach, share: smoothstep(u, .17, .51) } });
    const leg = smoothstep(u, .01, .16) * (1 - smoothstep(u, .45, .64));
    if (leg) layers(b).put('Walk', .11 + .333 * step, .71 * leg, /Leg|Foot|Toes/);
  } else {
    // Two footfalls per half-second of capture, 2.8 per second at 4 m/s.
    b.pose('DoorGrab', reach, { ...hands, and: { clip: 'Run', t: .105 + distance * .175, share: smoothstep(push, 0, .64) } });
  }
  b.root.updateMatrixWorld(true);
  b.face({ horror_stare: 1, brows_possessed: 1, snarl: .8, eyes_wide: .6 });
}

function transfer(s: Stage, a: Body, t: number) {
  const { stat, sebi } = s;
  const height = (b: Body) => (b.spot('LeftUpperArm').y + b.spot('RightUpperArm').y) * .5;
  const tug = smoothstep(t, 9.23, 9.54);
  const away = smoothstep(t, 10.48, 10.74);
  const high = height(a) - .24 + .11 * smoothstep(t, 8, 8.55);
  stat.position.copy(a.at(0, high, .38));
  stat.quaternion.copy(a.root.quaternion);
  if (sebi.root.visible) {
    // The reach and recoil of the filmed wrist lead the shared object.
    const reach = sebi.spot('LeftHand').sub(sebi.root.position).dot(sebi.way(0, 0, 1));
    stat.position.lerp(sebi.at(0, height(sebi) - .14, .39 + (reach - .62) * .37), tug);
    stat.position.lerp(sebi.at(0, height(sebi) - .23, .325), away);
    stat.quaternion.slerp(sebi.root.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI)), away);
    hold(sebi, stat, false, .105 * (1 - smoothstep(t, 9, times.grab)), smoothstep(t, 8.765, 9.015),
      .19 * (1 - smoothstep(t, 8.93, 9.19)));
  }
  hold(a, stat, true, .105 * smoothstep(t, 10.45, 10.56), 1 - smoothstep(t, 10.56, 10.8), .13 * smoothstep(t, 10.54, 10.69));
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
  const mirror = s.root.getObjectByName('snatch-mirror')!;
  const bystander = s.scene.getObjectByName('adita');
  return (t: number) => {
    const bed = t < times.hall;
    s.loan.room(bed ? 'andrei' : 'hall');
    s.loan.door('kitchen', 1);
    s.loan.door('front', smoothstep(t, 11.98, 12.35));
    const kick = t < times.hit ? 0 : .025 * Math.exp(-8 * (t - times.hit));
    s.loan.door('andrei', 1 - smoothstep(t, 4.26, times.shut) + kick);
    for (const body of s.bodies.values()) body.root.visible = false;
    s.stat.visible = !bed && t < 13.125;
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
      if (t < 8.875) {
        frame(s, [7.02, 1.51, 5.43], [5.66, 1.25, 6.43], 42, [7.19, 2.2, 5.86], 3.7, '#ffe9cf', .73);
      } else if (t < 10.625) {
        frame(s, [6.29, 1.415, 5.32], [5.68, 1.345, 6.22], 43, [6.05, 2.24, 5.44], 3.1, '#ffe9cf', 1.22);
      } else if (t < 11.625) {
        const follow = 5.94 + 1.02 * smoothstep(t, 10.8, 11.625);
        frame(s, [follow, 2.46, 6.3], [follow, 0, 6.42], 89, [6.6, 2.4, 5.6], 3.4, '#ffe9cf', 1);
        s.camera.up.set(1, 0, 0);
        s.camera.lookAt(follow, 0, 6.42);
        s.camera.updateMatrixWorld();
      } else if (t < 13.125) {
        frame(s, [7.8, 1.32, 4.86], [8, .83, 7.6], 64, [7.6, 2.3, 4.95], 5, '#ffe9cf', .9);
      } else {
        frame(s, [6.29, 1.28, 6.59], [6, .41, 7.84], 48, [6.24, 2, 7.28], 2.4, '#ffe9cf', 1);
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
