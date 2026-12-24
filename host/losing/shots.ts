// M-083: every picture of the losing scene at second `t`: who stands where, how, in which light, and the camera. Ported from the approved
// film's own shots; its numbers are for this flat and these people. Metres and degrees, no memory of the picture before.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import { FROST } from '../../shared/characters/person.ts';
import type { Body, Hold, Point } from '../opening/body.ts';
import { V } from '../win/puppet.ts';
import type { LossProps } from './props.ts';
import { clamp, CLOCK, DOOR, doorAt, MORNING_LINES, seatOf, SHOTS, ss, VISIT, VISIT_LINES, type Said, type Seat, type Visit } from './timeline.ts';
import grips from './grips.json' with { type: 'json' };

const RAD = Math.PI / 180, { sin, cos, abs } = Math, mix = THREE.MathUtils.lerp;
type P3 = readonly [number, number, number];
/** A small lamp the film had and the flat does not: it only lights people, as numbers in their measured light. */
export interface Lamp { at: P3; colour: THREE.Color; candela: number }
export interface Stage {
  people: ReadonlyMap<Character, Body>;
  seats: ReadonlyMap<Character, Seat>;
  noses: ReadonlyMap<Character, Point>;
  sebi: Body; adita: Body; props: LossProps; camera: THREE.PerspectiveCamera;
  visit: Visit; spared: boolean;
  hour(night: boolean): void;
  studio(level: number): void;
  door(share: number): void;
  possess(on: boolean): void;
  /** `dark`: the room's own lamp is off. */
  lamps(list: readonly Lamp[], dark: boolean): void;
  /** His mouth at `t` of a line, and how loud it is there. */
  mouth(line: Said, t: number): { shape?: string; loud: number };
}

const colour = (c: string) => new THREE.Color(c);
const NIGHT: readonly Lamp[] = [{ at: [10, 1.75, 2.7], colour: colour('#6f93d8'), candela: .4 }, { at: [10.02, .62, 1.9], colour: colour('#ff3a26'), candela: .52 }];
const MORNING: readonly Lamp[] = [{ at: [10, 1.75, 2.7], colour: colour('#c4dcff'), candela: 1.15 }];
const RETURN: readonly Lamp[] = [{ at: [10, 1.75, 2.7], colour: colour('#c4dcff'), candela: .35 }, { at: [8, 1.2, 4.3], colour: colour('#ff5a3c'), candela: .35 }];
const STUDIO = { morning: .34, door: .22 } as const;

/** Where Sebi stands with his tea, and how far a step of his goes. */
const HERE = { x: 8.72, z: 2.72, yaw: 152 }, STRIDE = 1.35;
const path = (...points: readonly (readonly [number, number])[]) => new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)), false, 'centripetal');
/** In and out through the middle of the doorway (free from x 7.54 to 8.24), never straight across the wall. */
const IN = path([7.35, 5.85], [7.84, 5.4], [7.89, 4.75], [7.95, 4.1], [HERE.x, HERE.z]);
const OUT = path([HERE.x, HERE.z], [8.22, 3.5], [7.91, 4.15], [7.89, 4.8], [7.8, 5.35], [7.2, 5.8], [6.2, 5.9]);
/** Behind this he is in the hall's light. */
const WALL_Z = 4.72;
const roomOf = (z: number): RoomId => z > WALL_Z ? 'hall' : 'living';

/** The mug at his chest and at his lips; the thermostat as he walks and in his own eyes. */
const MUG = { hold: { p: [-.12, 1.199, .384], yaw: 151, e: [-.761, .902, -.865] }, sip: { yaw: 175.6, tip: 28, e: [-.651, .768, .373] } } as const;
const STAT = { walk: { p: [.074, 1.293, .386], up: [.184, 1.515, 1.22], n: [-.412, 1.039, -.659], e: [.886, -.007, 1.087] },
  eyes: { p: [0, 1.664, .43], up: [.22, 1.428, .426], n: [-.13, .716, -.7], e: [.689, 1.13, .245] } } as const;

/** The heads round the door. He stands in the hall behind the wall, on the hinge's side; `y`: under the floor, or hung from above, where
 *  nobody sees the rest of him. `x`: hidden, there. */
const VISITS: Record<Visit, { x: readonly [number, number]; y: readonly [number, number]; z: number; yaw: number; over?: boolean; lean: number; chin: number; roll: number; tilt: number; eye: P3; to: P3; fov: number }> = {
  side: { x: [6, 6.63], y: [0, 0], z: 5.3, yaw: 170, lean: 70, chin: 4, roll: -36, tilt: 17, eye: [8.7, 1.4, 3.6], to: [7.69, 1.36, 5], fov: 16 },
  // The door's other side: a low cabinet stands on the hinge's.
  low: { x: [9.35, 8.72], y: [-.98, -.98], z: 5.3, yaw: 190, lean: -70, chin: -4, roll: 36, tilt: -17, eye: [7.75, .6, 3.3], to: [8.36, .44, 5], fov: 21 },
  over: { x: [7.8, 7.8], y: [4.1, 3.5], z: 5.28, yaw: 168, over: true, lean: 0, chin: 0, roll: 0, tilt: 20, eye: [8.55, 1.3, 3.3], to: [8.12, 1.74, 5], fov: 19 },
};
const COLD_PHONE: P3 = [-.06, 0, .4];

function look(camera: THREE.PerspectiveCamera, [x, y, z]: P3, [tx, ty, tz]: P3, fov: number) {
  camera.position.set(x, y, z);
  camera.fov = fov;
  camera.lookAt(tx, ty, tz);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
const saying = (lines: readonly Said[], t: number) => lines.find(({ at, from, to }) => t >= at && t < at + to - from);
const blink = (t: number, seed: number) => { const a = (t + seed * 1.37) % 3.1; return a < .07 ? a / .07 : a < .22 ? 1 - (a - .07) / .15 : 0; };

/** Everybody who played, on the sofa. Frozen: stiff, only the eyes move (`aside`: toward Sebi). */
function sofa({ people, seats, noses, props }: Stage, t: number, frozen: boolean, aside: number) {
  for (const [who, body] of people) {
    const [x, z, yaw] = seats.get(who)!, i = seatOf(who);
    body.place('living', x, z, yaw);
    body.pose('SitIdle', frozen ? .4 + i : t + i);
    body.turn('Spine', 7, 0, [2, -2, 2, -2][i]);
    body.turn('UpperChest', 5);
    body.turn('LeftShoulder', 0, 0, 9);
    body.turn('RightShoulder', 0, 0, -9);
    if (frozen) body.turn('Head', [4, -3, 6, 2][i], [6, -7, 8, -5][i], [-4, 6, -5, 5][i]);
    else body.shiver(t, .9, i * 2.1);
    const shake = frozen ? 0 : sin(t * 58 + i) * .003;
    body.carry('Right', grips[who] as Hold, props.phones[who], body.at(COLD_PHONE[0], [.8, .82, .84, .82][i] + shake, COLD_PHONE[2]), body.way(.12, .74, .66), body.way(.1, .66, -.74), body.at(-.5, .45, .1));
    const hand = body.at(-.12, 0, .235);
    hand.y = body.spot('LeftUpperArm').y - .22 + shake;
    body.arm('Left', hand, body.at(.45, .55, .2), 1, body.way(-.95, .12, -.25), body.way(.2, -.05, -1));
    const lids = frozen ? 0 : blink(t, i);
    body.face({ brows_scared: frozen ? .85 : 1, eyes_wide: frozen ? .55 : .7, scared_mouth: frozen ? [.55, .8, .35, .7][i] : .8, viseme_B: frozen ? .25 : .45 * abs(sin(t * 30 + i)),
      look_L: Math.max(0, aside), look_R: Math.max(0, -aside), blink_L: lids, blink_R: lids });
    body.done();
    // Straight down, however the head is held.
    const ice = props.icicles[who];
    ice.visible = frozen;
    ice.position.copy(noses.get(who)!);
    body.bone('Head').localToWorld(ice.position);
    ice.quaternion.copy(body.root.quaternion);
  }
}

/** His arms close to him in the doorway: 1 there. */
const tucked = (z: number) => 1 - ss(.55, 1, abs(z - 4.8));
function walk(body: Body, along: THREE.CatmullRomCurve3, k: number, turn = 0) {
  const p = along.getPointAt(k), way = along.getTangentAt(k), yaw = Math.atan2(way.x, way.z) / RAD;
  body.place(roomOf(p.z), p.x, p.z, yaw + ((HERE.yaw - yaw + 540) % 360 - 180) * turn);
  return along.getLength() * k;
}
/** The mug by its handle, at his chest (`sip` 0) or its rim on his lower lip (1). */
function tea(body: Body, props: LossProps, t: number, sip: number, tuck: number) {
  const { hold, sip: lips } = MUG, tip = lips.tip * RAD * ss(.45, 1, sip), yaw = mix(hold.yaw, lips.yaw, sip) * RAD;
  const up = body.way(0, cos(tip), -sin(tip)), ahead = body.ahead();
  // Up out of the head, whichever way it is tipped.
  const crown = ahead.clone().cross(body.way(1, 0, 0)).normalize();
  const mouth = body.spot('Head').addScaledVector(ahead, .118).addScaledVector(crown, -.013).add(body.way(0, .04 * sin(tip), .04 * cos(tip))).addScaledVector(up, -.101);
  const at = body.at(hold.p[0] + .09 * tuck + .008 * sin(t * 2), hold.p[1] + .008 * sin(t * 2.7), hold.p[2]).lerp(mouth, sip).add(body.way(0, 0, .05 * sin(Math.PI * sip)));
  const [ex, ey, ez] = [0, 1, 2].map((i) => mix(mix(hold.e[i], lips.e[i], sip), [-.3, .4, -.3][i], tuck));
  body.carry('Right', grips.mug as Hold, props.mug, at, up, body.way(sin(yaw), 0, cos(yaw)), body.at(ex, ey, ez));
  // Not in front of his face as he drinks.
  props.steam(at.addScaledVector(up, .112), t, 1 - .85 * sip);
}
function thermostat(body: Body, props: LossProps, how: keyof typeof STAT, tuck = 0) {
  const { p, up, n, e } = STAT[how];
  body.carry('Left', grips.stat as Hold, props.stat, body.at(p[0], p[1], p[2]), body.way(up[0], up[1], up[2]), body.way(n[0], n[1], n[2]), body.at(e[0] - .35 * tuck, e[1] - .2 * tuck, e[2] - .1 * tuck));
}
const smile = (stage: Stage, line: Said | undefined, t: number) => {
  const { shape, loud } = line ? stage.mouth(line, t - line.at + line.from) : { loud: 0 };
  return { loud, over: shape ? { [shape]: line!.horror ? 1.15 : .9 } : {} };
};

/** With his tea, one degree less, and out again. */
function sebi(stage: Stage, t: number) {
  const { sebi: he, props } = stage, line = saying(MORNING_LINES, t);
  if (t < SHOTS.degree) {
    const came = ss(DOOR.in + .1, DOOR.in + 2.1, t), standing = ss(DOOR.in + 1.7, DOOR.in + 2.2, t), { loud, over } = smile(stage, line, t);
    const far = walk(he, IN, came, ss(.72, 1, came)), tuck = tucked(he.root.position.z);
    he.pose('Walk', far / STRIDE + .2, { and: { clip: 'Idle01', t, share: standing } });
    const sip = ss(SHOTS.tea - .1, SHOTS.tea + .3, t) * (1 - ss(SHOTS.tea + .8, SHOTS.tea + 1.15, t));
    he.look(V(10, 1, .7), .9 * ss(.35, .8, came));
    he.turn('Head', -4 * loud - 5 * sip);
    if (line?.id === 'E2') he.turn('Head', 0, sin(t * 2.3) * 4, 5 * sin(t * 1.4));
    tea(he, props, t, sip, tuck);
    const lids = Math.max(blink(t, 5), sip * .9);
    he.face({ ...over, smile_calm: .75, smile_big: (line ? .2 : .55) * (1 - sip), brows_up: .45, blink_L: lids, blink_R: lids });
    thermostat(he, props, 'walk', tuck);
  } else if (t < SHOTS.leave) {
    // Through his own eyes: only the hand is in the picture.
    he.place('living', HERE.x, HERE.z, HERE.yaw, -.36);
    he.pose('Idle01', t);
    thermostat(he, props, 'eyes');
  } else {
    const since = t - DOOR.leave, k = ss(-.5, 3, since), far = walk(he, OUT, k), tuck = tucked(he.root.position.z);
    he.pose('Walk', far / STRIDE, { and: { clip: 'Idle01', t, share: clamp(1 - ss(0, .2, k) + ss(.9, 1, k)) } });
    tea(he, props, t, 0, tuck);
    he.face({ smile_calm: .8 });
    thermostat(he, props, 'walk', tuck);
    if (since > 2.9) { he.root.visible = false; props.clear(); }
  }
  he.done();
}

/** Only a head comes round the door; and it is not him, unless this room has no scares. */
function visit(stage: Stage, t: number) {
  const { sebi: he, camera, spared } = stage, how = VISITS[spared ? 'side' : stage.visit];
  const a = t - VISIT.head, k = ss(0, spared ? .8 : .42, a);
  he.place('hall', mix(how.x[0], how.x[1], k), how.z, how.yaw, mix(how.y[0], how.y[1], k));
  if (how.over) { he.root.rotateZ(Math.PI); he.root.updateMatrixWorld(true); }
  he.pose('Idle01', spared ? t : .3);
  he.turn('Spine', 0, 0, how.lean * .5 * k);
  he.turn('UpperChest', 0, 0, how.lean * .4 * k);
  he.turn('Neck', 0, 0, how.lean * .35 * k);
  he.arm('Left', he.at(.18, .8, -.15), he.at(.4, .9, -.6));
  he.arm('Right', he.at(.02, .86, -.24), he.at(-.3, 1, -.7));
  he.look(camera.position);
  if (spared) {
    he.turn('Head', how.chin, 0, (how.roll + 6 * sin(t * 1.6)) * k);
    const lids = blink(t, 5);
    he.face({ smile_calm: .8, smile_big: .3 + .45 * ss(.7, 1.3, a), brows_up: .55, blink_L: lids, blink_R: lids });
  } else {
    he.turn('Head', how.chin, 0, (how.roll + how.tilt * ss(VISIT.tilt, VISIT.tilt + .22, t)) * k);
    if (a > 0) he.turn('Head', sin(t * 43) * .5, sin(t * 37) * .6, sin(t * 51) * .5);
    const grin = ss(VISIT.grin, VISIT.grin + .25, t), { over } = smile(stage, saying(VISIT_LINES[stage.visit], t), t);
    he.face({ horror_stare: 1, eyes_wide: .45, brows_possessed: .8, ...over, smile_big: .55 + .6 * grin, snarl: .25 * grin, viseme_C: Math.max(over.viseme_C ?? 0, grin * .5) });
  }
  he.done();
}

/** What the camera sees at `t`. */
function frame(stage: Stage, t: number) {
  const { camera, sebi: he } = stage;
  if (t >= SHOTS.door) {
    const { eye: [x, y, z], to, fov } = VISITS[stage.spared ? 'side' : stage.visit], u = t - SHOTS.door;
    look(camera, [x - u * .02, y, z + u * .05], to, fov);
  } else if (t < SHOTS.morning) look(camera, [10.16, .72 - t * .01, 2.92 - t * .1], [10.05, .72, .9], 42);
  else if (t < SHOTS.face) { const u = t - SHOTS.morning; look(camera, [9.85, 1.85 - u * .05, 4.35 - u * .1], [10, .6, 1.9], 50); }
  else if (t < SHOTS.enter) { const u = t - SHOTS.face; look(camera, [9.47 + u * .03, .66, 2.2 - u * .03], [9.39, .13, 2.72], 42); }
  else if (t < SHOTS.tea) look(camera, [10.95 - (t - SHOTS.enter) * .03, 1.7, 1.55], [8.85, .72, 3.3], 60);
  else if (t < SHOTS.four) look(camera, [9.62, 1.5, 1.35 + (t - SHOTS.tea) * .02], [HERE.x + .1, 1.42, HERE.z], 33);
  else if (t < SHOTS.degree) look(camera, [10, 1.2, 2.9 - (t - SHOTS.four) * .06], [10.08, 1.05, .7], 38);
  else if (t < SHOTS.leave) look(camera, he.at(0, 1.89, .2).toArray(), he.at(-.17, 1.37, .9).toArray(), 65);
  else {
    // Where the head comes from is in the picture before anybody looks there.
    const low = t >= VISIT.open && !stage.spared && stage.visit === 'low' ? .42 : 0;
    look(camera, [9.5, 1.45, 2.35 + Math.max(0, t - SHOTS.leave - 1.7) * .04], [8.3, 1.42 - low, 4.7], 38 + low * 14);
  }
}

export function pose(stage: Stage, t: number) {
  const { props, people, adita } = stage, night = t < SHOTS.morning, door = t >= VISIT.open;
  const shot = Object.entries(SHOTS).findLast(([, from]) => t >= from)![0] as keyof typeof SHOTS;
  props.clear();
  stage.hour(night);
  if (!night) stage.studio(door ? STUDIO.door : STUDIO.morning);
  stage.door(doorAt(t));
  stage.possess(door && !stage.spared);
  FROST.value = night ? 0 : .92;
  props.time(night ? t < CLOCK ? 0 : 1 : 3);
  props.degrees(t < DOOR.beep ? 0 : 1);
  const seen = !door && ['night', 'morning', 'face', 'four', 'degree'].includes(shot);
  for (const body of people.values()) body.root.visible = seen;
  if (seen) sofa(stage, t, !night, -.95 * ss(SHOTS.four + .35, SHOTS.four + .6, t));
  // Nobody has seen him in the dark.
  adita.root.visible = props.spill.visible = !door && ['morning', 'face', 'enter', 'degree'].includes(shot);
  if (adita.root.visible) { adita.place('living', 10.05, 2.66, 90, .02); adita.pose('PassedOut', 1.2); adita.done(); }
  stage.sebi.root.visible = false;
  if (door) { frame(stage, t); visit(stage, t); }
  else if (shot !== 'four' && t >= SHOTS.enter) { sebi(stage, t); frame(stage, t); }
  else frame(stage, t);
  stage.lamps(night ? NIGHT : door ? RETURN : MORNING, night);
}
