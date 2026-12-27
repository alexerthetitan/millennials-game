// M-160. Dev TV only, after __takenStage(). Seconds on the sketch clock.
import * as THREE from 'three';
import { RED } from '../../shared/level/apartment.ts';
import { unseen, type Stage } from '../snatch/scene.ts';
import * as taken from '../snatch/shots.ts';
import { setUp } from './scene.ts';

export const times = { hall: 3, shut: 4.875, hit: 8, grab: 9.25, end: 14.375 };
const { smoothstep, degToRad, lerp } = THREE.MathUtils;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Point = [number, number, number];
const delay = times.grab - taken.T.grab;
const offset = .36;
const pivot = v(5.86, 0, 6.17);
// The near shoulder and the latch must both clear the hinged side.
const landing = v(6.035, 0, 6.405);
const up = v(0, 1, 0);

// Sample the existing two-hand hold once. The capture moves the chest and
// shoulders. Only the contacts follow the original thermostat grip.
function carry(s: Stage) {
  const alex = s.bodies.get('alex')!;
  taken.pose(s, taken.T.grab - .001);
  const chest = alex.bone('UpperChest'), local = chest.matrixWorld.clone().invert();
  const box = local.clone().multiply(s.stat.matrixWorld);
  const hold = (['Left', 'Right'] as const).map((side) => ({
    side, palm: local.clone().multiply(alex.palm(side)),
    elbow: alex.spot(side + 'LowerArm').applyMatrix4(local),
  }));
  return () => {
    const world = chest.matrixWorld;
    world.clone().multiply(box).decompose(s.stat.position, s.stat.quaternion, s.stat.scale);
    s.stat.visible = true;
    for (const { side, palm, elbow } of hold) {
      const m = world.clone().multiply(palm);
      const column = (i: number) => new THREE.Vector3().setFromMatrixColumn(m, i);
      alex.arm(side, column(3), elbow.clone().applyMatrix4(world), 1, column(0), column(1));
    }
  };
}

// The walk turns onto the second foot. Use the toe at double support
// to register one planted step to the next, including the blend to idle.
function steps(s: Stage) {
  const b = s.bodies.get('alex')!;
  b.place('hall', landing.x, landing.z, 62);
  b.pose('Idle01', .21);
  const right = b.spot('RightToes');
  b.place('hall', 0, 0, 59);
  b.pose('WalkCarry', 1);
  const left = b.spot('LeftToes').sub(b.spot('RightToes')).add(right);
  return (time: number) => {
    const shift = left.clone().sub(b.spot('LeftToes')).lerp(right.clone().sub(b.spot('RightToes')), smoothstep(time, .93, 1.07));
    b.root.position.add(shift.setY(0));
    b.root.updateMatrixWorld(true);
  };
}

function walk(s: Stage, t: number, grip: () => void, pin: (time: number) => void) {
  const alex = s.bodies.get('alex')!, u = t - times.hall, since = t - times.hit;
  const walkTime = Math.min(2, u * 1.17);
  const step = smoothstep(walkTime, 1.34, 1.95), turn = smoothstep(since, .36, 1.16);
  // Clear the jamb before bearing right. The last stride shortens into the idle.
  const facing = 90 - 31 * smoothstep(walkTime, .43, 1) + 3 * step;
  const at = landing.clone().lerp(v(pivot.x, 0, pivot.z + offset), smoothstep(since, .64, 1.17));
  alex.place('hall', at.x, at.z, facing + 73 * turn);
  const hands = { left: ['HandGrip', .5] as const, right: ['HandGrip', .5] as const };
  const idle = { clip: 'Idle01', t: t - 4.5, share: step };
  if (walkTime < 2) alex.pose('WalkCarry', walkTime, { ...hands, and: idle });
  else if (since < 0) {
    // The settling half of the recorded shrug, then enough quiet to forget it.
    const share = smoothstep(t, 4.75, 5.42) * (1 - smoothstep(t, 6.32, 6.93));
    alex.pose('Idle01', idle.t, hands);
    // As in the snatch's partial overlays, keep both feet in the idle.
    const layer = alex as unknown as { put(name: string, t: number, share: number, only: RegExp): void };
    layer.put('MxShrug', THREE.MathUtils.clamp(t - 4.95, .25, 1.55), share, /Spine|Chest|Neck|Head|Shoulder/);
    alex.root.updateMatrixWorld(true);
  } else {
    const share = smoothstep(since, .12, .35) * (1 - smoothstep(since, .86, 1.23));
    alex.pose('Scared', since, { ...hands, and: { clip: 'TurnLeft', t: Math.max(0, since - .18), share } });
  }
  if (walkTime < 2) pin(walkTime);
  grip();
  alex.feel(since >= 0 ? 'scared' : t > 5.69 ? 'amused' : 'worried', t);
  alex.done();
}

const charge = new THREE.CatmullRomCurve3([
  v(4.59, 0, 6.19), v(5.32, 0, 6.21), v(5.63, 0, 5.99),
  v(5.97, 0, 5.68), v(6.31, 0, 5.69), v(6.53, 0, 5.85),
]);
function rush(s: Stage, u: number) {
  const he = s.sebi;
  he.root.visible = u >= 0;
  if (!he.root.visible) return;
  // The door conceals the wind-up. The hands are already at its inner face.
  const k = THREE.MathUtils.clamp((u - .17) / .95, 0, 1);
  const p = charge.getPointAt(k), d = charge.getTangentAt(k);
  const yaw = lerp(90, THREE.MathUtils.radToDeg(Math.atan2(d.x, d.z)), smoothstep(p.x, 5.25, 5.6));
  const arriving = smoothstep(u, .88, 1.16);
  he.place('hall', p.x, p.z, lerp(yaw, -45, arriving));
  const stride = smoothstep(u, .06, .32) * (1 - smoothstep(u, .96, 1.23));
  he.pose('DoorGrab', u < .65 ? .63 + u : u - .63,
    { and: { clip: 'Walk', t: k * charge.getLength() / 2.28 + .15, share: stride } });
  he.face({ horror_stare: 1, brows_possessed: 1, snarl: .8, eyes_wide: .6 });
  he.done();
}

// Carry the existing two-person shot around the corner as one rigid group.
// On release Alex keeps the extra floor space down the hall. Sebi rejoins
// the original route before his first running stride.
function snatch(s: Stage, t: number) {
  const turn = degToRad(45 * (1 - smoothstep(t, taken.T.grab + .15, taken.T.rip)));
  const move = (item: THREE.Object3D, dz: number) => {
    item.position.sub(pivot).applyAxisAngle(up, turn).add(pivot);
    item.position.z += dz;
    item.rotateOnWorldAxis(up, turn);
    item.updateMatrixWorld(true);
  };
  move(s.bodies.get('alex')!.root, offset);
  if (t < taken.T.run) {
    const dz = offset * (1 - smoothstep(t, taken.T.rip, taken.T.rip + .29));
    move(s.sebi.root, dz);
    move(s.stat, dz);
  }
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
  taken.cast('alex', []);
  await taken.prepare(s);
  const { room, breakAt } = await setUp(s);
  const grip = carry(s), pin = steps(s);
  const glow = s.root.getObjectByName('red-glow')!;
  const alex = s.bodies.get('alex')!;
  const mirror = s.root.getObjectByName('snatch-mirror')!;
  // The climb normally leaves a third person visible beyond the front door.
  const bystander = s.scene.getObjectByName('adita');
  return (t: number) => {
    const bed = t < times.hall, old = t - delay, hit = t - times.hit;
    if (t < times.grab) {
      s.loan.room(bed ? 'andrei' : 'hall');
      s.loan.door('kitchen', 1);
      s.loan.door('front', 0);
      s.loan.door('andrei', 1 - smoothstep(t, 4.26, times.shut));
      if (bed) {
        frame(s, [RED.dx + 4.42, 1.43, 3.27], [RED.dx + 2.85, .92, 1.48], 39,
          [RED.dx + 1.74, 1.64, 2.62], 2.15, '#ff7563', .54);
      } else {
        walk(s, t, grip, pin);
        rush(s, hit);
        if (hit < .58) frame(s, [7.02, 1.51, 5.43], [5.66, 1.25, 6.43], 42, [7.19, 2.2, 5.86], 3.7, '#ffe9cf', .73);
        else frame(s, [6.45, 1.73, 7.59], [5.99, 1.29, 6.06], 43, [6.32, 2.34, 6.62], 3.3, '#ffe9cf', 1.1);
      }
    } else {
      taken.pose(s, old);
      snatch(s, old);
      if (old < taken.SHOTS.fall) frame(s, [6.48, 1.4, 7.32], [6.17, 1.31, 6.21], 46, [5.75, 2.2, 7.32], 3.2, '#ffe9cf', 1.45);
    }
    if (bystander) bystander.visible = false;
    room.visible = bed;
    s.root.visible = !bed;
    glow.visible = mirror.visible = false;
    s.loan.thermostat()!.visible = false;
    breakAt(hit);
    unseen(s, true);
    for (const body of [alex, s.sebi]) if (!bed && body.root.visible) {
      const p = body.spot('Hips');
      body.puppet.light?.at('hall', p.x, Math.min(10, p.z), true, 0);
    }
  };
}
