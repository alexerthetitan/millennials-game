// M-197: the finale's poses, second by second, for the bake (bake.ts). Filmed clips, placed; what is worked out here: where everybody stands, whose
// hands go where, and the thermostat. One clip each: shared/last/scene.ts, CLIPS. Metres and degrees; yaw 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import type { Body } from '../../host/opening/body.ts';
import { THROW, type ClipName, type Role } from '../../shared/last/scene.ts';
import { filmed, stand } from './wear.ts';
import { createHolding } from '../../shared/players/door/holding.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;
const { sin, min, max } = Math;
const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mixV = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
const turnTo = (a: number, b: number, k: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;

/** `at.a`, `at.f`: the thermostat as that one has it in their hands (the way between them is the game's), `at.s`: as he has. */
export interface Set { a: Body; f: Body; g: Body; sebi: Body; who: Character; at: Record<'a' | 'f' | 's', THREE.Object3D>; /** Neck at the door, and so the hole. */ neck: THREE.Vector3; backs(b: Body, t: number, blows: { t: number; hard: number }[]): void }
const show = (b: Body, room: RoomId, x: number, z: number, yaw: number) => { b.place(room, x, z, yaw); return b; };
function put(o: THREE.Object3D, at: THREE.Vector3, up = V(0, 1, 0), face = V(0, 0, 1)) { const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(); o.position.copy(at); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); }
/** The box between both hands before the chest. */
function hold(o: THREE.Object3D, b: Body, t: number, high = 1.12, far = .3) {
  const tall = b.spot('Neck').y - b.root.position.y, y = high * tall / 1.45, c = b.at(0, y + .012 * sin(t * 11), far), left = b.way(1, 0, 0), up = b.way(0, 1, .2).normalize(), front = b.way(0, -.2, 1).normalize();
  const p = (x: number) => c.clone().addScaledVector(left, x).addScaledVector(up, -.05).addScaledVector(front, -.07);
  b.arm('Left', p(.11), b.at(.62, y - .4, .02), 1, b.way(-.22, .12, 1), b.way(-1, 0, -.12)); b.arm('Right', p(-.11), b.at(-.62, y - .4, .02), 1, b.way(.22, .12, 1), b.way(1, 0, -.12));
  put(o, c, up, front);
}
const between = (b: Body) => b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5).add(b.way(0, .04, .08));
const inHand = (b: Body) => b.spot('RightHand').add(b.way(0, .1, .04));
/** He runs, his arms out for `to` by `share`. `t` of a run: metres over the clip's own speed (Run 4.5, Walk 2.32 a second), so that no foot slides; `ran`: metres
 *  he has run out of another clip. */
function he(b: Body, room: RoomId, x: number, z: number, yaw: number, t: number, share = 0, to?: THREE.Vector3, clip = 'Run', ran = 0) {
  b.place(room, x, z, yaw); b.pose(clip, t, { and: { clip: 'Run', t: ran / 4.5, share: ss(0, .12, ran) } });
  if (share > 0 && to) { for (const [side, k] of [['Right', 1], ['Left', .7]] as const) { const o = side === 'Left' ? 1 : -1, goal = to.clone().add(b.way(o * .08, 0, 0)); b.arm(side, goal, b.at(o * .8, 1.3, .1), share * k, b.way(0, .1, 1), b.way(-o * .3, -1, 0)); } b.look(to, share); }
}
/** A throw: `a` lets go at THROW.lets, `f` has it at THROW.there, both clips on that clock (Pass lets go at .72 s, CatchThrow catches at .5 s). */
function throwing(s: Set, t: number) { const u = t + THROW.from; s.a.pose('Pass', min(u, 1.04)); s.f.pose('CatchThrow', clamp(u - .72, 0, .95)); put(s.at.a, inHand(s.a)); put(s.at.f, between(s.f), s.f.way(0, 1, .2), s.f.way(0, 0, 1)); }
const waits = (b: Body, room: RoomId, x: number, z: number, yaw: number, t: number, to: Body, waves = false) => { show(b, room, x, z, yaw); b.pose('Idle01', t); if (waves) b.pose('Beckon', .4 + t % 2.4); b.look(to.spot('Head')); };
const wide = (b: Body) => { b.turn('LeftUpperLeg', 0, 0, 13); b.turn('RightUpperLeg', 0, 0, -13); };
/** He keeps bent down, looking under it: his own film is a bow, and after this he straightens up. */
const bent = (t: number) => clamp(t, 0, 2.05);
/** So far, and then hardly any lower while they choose: the friend is to be seen between his legs. */
const stoops = (t: number) => t < 1 ? max(0, t) : bent(1 + (t - 1) * .06);
function dodging(s: Set, t: number, got: boolean) {
  const stops = got ? ss(1.4, 1.9, t) : 0, z = 5.1 + 1.6 * (got ? min(t, 1.4) + .35 * stops : t), d = got ? 0 : ss(1.2, 1.45, t) * (1 - ss(1.95, 2.3, t)), { a, sebi } = s;
  show(a, 'hall', 7.98 - .1 * d, z, 0); a.pose('Run', (z - 5.1) / 4.6, { and: { clip: 'DuckRun', t: clamp((t - 1.1) * 1.1, 0, 1.4), share: d } }); if (stops) { a.turn('Spine', -10 * stops); a.turn('Head', -14 * stops); }
  hold(s.at.a, a, t, d < .5 ? 1.12 : .8, d < .5 ? .3 : .34);
  const k = ss(.6, 1.3, t), head = got ? a.spot('Neck').add(V(0, -.06, .02)) : V(7.98, 1.52, z - .02 + ss(1.3, 1.9, t) * .25);
  he(sebi, 'hall', 7.95, z - mix(1.6, got ? .62 : .78, ss(.2, 1.3, t)) - (got ? 0 : ss(1.6, 2.3, t) * .7), 0, (z - 5.1 + mix(0, got ? .98 : .82, ss(.2, 1.3, t)) - (got ? 0 : ss(1.6, 2.3, t) * .7)) / 4.5, k * (got ? 1 : 1 - ss(1.9, 2.4, t)), got ? head : head.add(V(.25 * mix(1, -1, ss(1.25, 1.7, t)), 0, 0))); if (!got) sebi.turn('Spine', 14 * d, 0, 0);
}
/** The fist through the door, the hand feeling about for them, the arm round their throat, and how it ends. Seconds of `Arm`. */
const GRAB = { through: .7, feels: .95, round: 1.35, tight: 1.62 } as const;
/** His shoulder is at the hole, his right side to the door: the whole arm is through it. */
function reaches(s: Set, t: number, out: number, closed: number) {
  const { sebi } = s, y = s.neck.y + .03, z = s.neck.z + HOLE_Z; sebi.place('hall', 8.2, z, 150); sebi.pose('Idle01', t * .6, { right: ['HandGrip', out ? 0 : closed] });
  const push = ss(GRAB.through - .1, GRAB.through + .05, t), low = sebi.spot('RightUpperArm').y - y; sebi.root.position.x += .02 * sin(t * 9) * push - .3 * out;
  // (He goes down to the hole's height with his knees and his back.)
  sebi.turn('Spine', 4 * push, 0, 2 * push); sebi.turn('Neck', -4 * push, 0, -20 * push); sebi.turn('Head', -4 * push, 0, -20 * push); sebi.root.updateMatrixWorld(true); const at = sebi.spot('RightUpperArm'); sebi.root.position.add(V(8.44 - .5 * out - .42 * (1 - ss(GRAB.through - .06, GRAB.through + .06, t)) - at.x, min(0, low > 0 ? y - at.y : 0), z - at.z)); sebi.root.updateMatrixWorld(true);
}
export const HOLE_Z = .2;
/** His wrist from their neck's bone as he holds them. */
const THROAT = { x: .125, y: .0, z: .075 } as const;
/** `free`: they have torn themselves out of it; `dead`: it closes for good. The body is the man's in the Navy's film of 1942 who is seized from behind. */
function holdsNeck(s: Set, t: number, free: number, dead: number) {
  const { a, sebi } = s, u = dead ? 1.9 : t, seized = dead ? 1 : ss(GRAB.round, GRAB.tight, u);
  s.backs(a, min(u, GRAB.round), [{ t: GRAB.through, hard: 1.2 }]);
  const was = a.spot('Neck');
  if (seized > 0) {
    // Seized, then the long struggle: from one film into the other.
    const one = min(1.5, max(0, (u - GRAB.round) * 1.1 + .25)), two = dead ? .8 + t * .5 : max(0, u - GRAB.round - .55), over = ss(0, .5, two);
    filmed(a, 'Seized', one, { share: seized, arms: 0, deep: .5, back: 5 }); if (over) filmed(a, 'Struggle', two * 1.15, { share: over * seized, legs: 0, arms: 0, deep: .35, back: 5 + 7 * dead });
    stand(a); const n = a.spot('Neck'), hangs = V(was.x - .03, 0, was.z); a.root.position.add(V((hangs.x - n.x) * seized + .34 * free, 0, (hangs.z - n.z) * seized)); a.root.updateMatrixWorld(true);
    if (dead) { a.turn('Head', 18 * dead, 0, 14 * dead); a.root.position.y -= .1 * dead; a.root.updateMatrixWorld(true); }
  }
  reaches(s, dead ? 1.9 : t, free, .55 * seized);
  const n = a.spot('Neck'), hz = s.neck.z + HOLE_Z, hy = s.neck.y + .03, out = ss(GRAB.through, GRAB.through + .1, u), about = ss(GRAB.feels, GRAB.feels + .08, u) * (1 - seized);
  // Straight through; the open hand feels left and right; then it is at their throat: the palm across it, the fingers round the far side.
  const straight = V(mix(8.3, 9.02, out), hy + .02 + .06 * about * sin(u * 15), hz + .06 - .16 * about * (.5 - .5 * Math.cos(u * 13))), at = V(n.x + THROAT.x, n.y + THROAT.y + .006 * sin(t * 14), n.z + THROAT.z);
  const hand = mixV(mixV(straight, at, seized).add(V(.12 * sin(seized * Math.PI), 0, 0)), V(8.55, hy, hz), free);
  if (u > GRAB.through - .05) sebi.arm('Right', hand, mixV(V(8.8, hy - .5, hz + .2), V(8.9, hy - .25, hz + .45), seized), 1, mixV(V(1, .1, -.1), V(-.05, .02, -1), seized * (1 - free)), mixV(V(0, -1, 0), V(-1, .15, .05), seized * (1 - free)));
  // One hand on his wrist, one on his forearm, pulling at it.
  const wrist = sebi.spot('RightHand'), elbow = sebi.spot('RightLowerArm'), on = seized * (1 - ss(.1, .7, free)) * (dead ? 1 - ss(.45, 1.1, t) : ss(GRAB.tight - .1, GRAB.tight + .2, u)), tug = .01 * sin(t * 17);
  for (const side of ['Left', 'Right'] as const) a.lean(`HandGrip_${side[0]}`, Infinity, on * .75, new RegExp(`^${side}(Thumb|Index|Middle|Ring|Little)`));
  a.arm('Left', wrist.clone().add(V(.065 + tug, -.1, -.03)), a.at(.5, .7, .3), on, V(-.3, .9, .35), V(-1, -.2, .1)); a.arm('Right', mixV(wrist, elbow, .4).add(V(.1 + tug, -.09, .02)), a.at(-.65, .7, .25), on, V(-.3, .95, -.1), V(-1, 0, -.3));
}
/** From the kitchen's door to the fridge's side, metres. */
const SIDE = { x: .716, z: -1 } as const;
/** Their ways on foot: round the fridge's corner; out again to its front; from between his legs to its front. */
const IN = [[8.98, 6.2], [9.45, 6.02], [9.66, 5.6], [9.62, 5.22]], OUT = [[9.62, 5.22], [9.7, 5.85], [9.35, 6.36], [8.76, 6.36]], AWAY = [[9.8, 5.95], [9.4, 6.32], [8.76, 6.36]];
/** The crawl's own second it begins at, and how much faster they go than the man in the take. */
const CRAWL = { from: 0, speed: 1.75 } as const;
/** Even speed in the middle, eased at both ends. */
const ss2 = (a: number, b: number, t: number) => { const u = max(0, min(1, (t - a) / (b - a))); return .6 * u + .4 * u * u * (3 - 2 * u); };
/** `share` of a second pose over a first, wherever both stand. */
function over(b: Body, share: number, one: () => void, two: () => void) {
  if (share <= 0) return one(); if (share >= 1) return two();
  one(); const hips = b.bone('Hips'), was = new Map<THREE.Object3D, THREE.Quaternion>(), at = hips.getWorldPosition(V(0, 0, 0)), q = hips.getWorldQuaternion(new THREE.Quaternion());
  b.root.traverse((o) => { if ((o as THREE.Bone).isBone && o !== hips) was.set(o, o.quaternion.clone()); });
  two(); const to = hips.getWorldPosition(V(0, 0, 0)), r = hips.getWorldQuaternion(new THREE.Quaternion());
  for (const [o, from] of was) o.quaternion.copy(from.slerp(o.quaternion, share));
  hips.quaternion.copy(hips.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q.slerp(r, share))); hips.position.copy(hips.parent!.worldToLocal(at.lerp(to, share))); b.root.updateMatrixWorld(true);
}
/** `k` of the way along `way`, the steps as long as the ground they cover. `turns`: degrees off it. */
function runs(b: Body, way: readonly (readonly number[])[], k: number, clip: string, speed: number, turns: number) {
  const curve = new THREE.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), p = curve.getPointAt(min(1, k)), to = curve.getTangentAt(min(1, k));
  // (The last steps are to the fridge's front: they look at it.)
  const end = way === IN ? 0 : ss(.6, 1, k), yaw = Math.atan2(to.x, to.z) * 180 / Math.PI; show(b, 'kitchen', p.x, p.z, turnTo(yaw, 170, end) + (way === IN ? -turns : 0));
  b.pose(clip, curve.getLength() * k / speed, { and: { clip: 'Idle01', t: 0, share: .8 * ss(.8, 1, k) } }); b.turn('Spine', 10 * (1 - ss(.7, 1, k)));
}
/** He has burst through it: past them to the table, slowly, each step on the ground it covers. */
function past(b: Body, k: number) {
  const d = 2.75 * k; b.place(d < .5 ? 'hall' : 'kitchen', 7.85 + d, 6.2 + .1 * k, 90);
  b.pose('Run', d / 4.5, { and: { clip: 'Idle01', t: 0, share: ss(.85, 1, k) } }); const up = ss(.12, .3, k) * (1 - ss(.7, 1, k)); b.turn('Spine', 8 * up);
  if (up) for (const [side, o] of [['Left', 1], ['Right', -1]] as const) b.arm(side, b.at(o * .2, 1.3, .55), b.at(o * .8, .9, .2), .8 * up, b.way(-o * .1, .35, 1), b.way(0, -1, .3));
}
/** Radians the fridge's door is open in a clip. */
const FRONT = { x: 9.207, z: 5.56, long: .66 } as const, WIDE = 110 * Math.PI / 180;
export const leafOf = (clip: string, t: number) => clip === 'Bursts' || clip === 'Pull' ? WIDE * ss(3.12, 3.62, t) : 0;
/** Its handle, their hand on it, and it is open; he turns; from there it is the fridge's own film (act5/fridge), whose second 1.4 the push begins at. */
function opens(s: Set, u: number, stood: () => void, him: () => void, near?: () => void) {
  const { a, f, sebi } = s, open = WIDE * ss(.12, .62, u), g = max(0, u - .2), film = (b: Body, late = 0, x = 0, z = 0) => { b.place('kitchen', 9.2 + x, 5.56 + z, 0); b.pose('FridgeSaved', g + late); };
  const pulls = () => { stood(); const on = ss(-.08, .08, u) * (1 - ss(.4, .55, u)), at = V(FRONT.x - FRONT.long * Math.cos(open), 1.12, FRONT.z + .05 + FRONT.long * sin(open)); a.turn('Spine', -7 * ss(.1, .4, u)); a.arm('Right', at, a.at(-.7, .8, .1), on, a.way(0, .1, 1), a.way(1, 0, .2)); a.look(at, .6); };
  over(a, ss(.5, .85, u), pulls, () => film(a));
  over(sebi, ss(.5, .85, u), () => { him(); const k = ss(.18, .72, u); if (k) { sebi.root.rotation.y += k * 156 * Math.PI / 180; sebi.root.updateMatrixWorld(true); } }, () => film(sebi));
  // The friend has been in the hall: in through the door, and beside them.
  const k = ss2(.35, 1.45, u); over(f, near ? ss(.55, 1.1, u) : ss(1.1, 1.5, u), near ?? (() => { const d = 2.1 * k; show(f, d < 1.6 ? 'hall' : 'kitchen', 6.55 + d, 6.3, 90); f.pose('Run', d / 4.6); }), () => film(f, .05, -.36, .2));
}
/** In the kitchen's doorway, and no further: come, come. `down`: crouched, so that whoever is under the table sees his face and his hand
 *  between Sebi's legs; `done`: they are out, he makes room for them. */
function beckons(s: Set, t: number, down: number, done = 0) {
  const { f, a } = s, d = 1.1 * ss2(-.6, .1, t); show(f, 'hall', 7.1 + d - .45 * done, 6.16, 92);
  over(f, ss(-.05, .3, t), () => f.pose('Walk', d / 2.4), () => { over(f, done, () => over(f, down, () => { f.pose('Beckon', .4 + (max(0, t) % 2.4)); f.turn('Spine', 14); }, () => { f.pose('Duck', 1); f.lean('Beckon', .4 + (max(0, t) % 2.4), 1, /Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Little/); f.turn('Spine', -4); f.turn('Neck', -22); f.turn('Head', -20); }), () => f.pose('Walk', .45 * (1 - done) / 2.4, { and: { clip: 'Idle01', t, share: ss(.6, 1, done) } })); }); f.look(a.spot('Head'), .8);
}
export const SHOTS: Record<ClipName, (s: Set, t: number) => void> = {
  // Out of the kitchen, where they took it from under his hammer, and he behind them.
  Run(s, t) {
    const { a, f, g, sebi } = s, x = 9.9 - 2.2 * min(t, 1.2) - .55 * (1 - Math.exp(-max(0, t - 1.2) * 3.5)), z = mix(6.2, 5.76, ss(.7, 1.3, t)), go = mix(1.6, .78, ss(0, 1.9, t));
    show(a, 'hall', x, z, 268); a.pose('Run', (9.9 - x) / 4.6); hold(s.at.a, a, t);
    he(sebi, 'hall', x + go, mix(6.2, 5.8, ss(.9, 1.7, t)), 268, (11.5 - x - go) / 4.5, ss(.75, 1.9, t), a.spot('Neck').add(V(.12, -.05, 0)));
    waits(f, 'hall', 5.55, 6.5, 115, t, a, true); waits(g, 'hall', 5.3, 4.2, 45, t + 1, a, true);
  },
  Left(s, t) {
    show(s.a, 'hall', 6.95, 5.75, 298); show(s.f, 'hall', 5.55, 6.5, 118); throwing(s, t); waits(s.g, 'hall', 5.3, 4.2, 20, t, s.f);
    const go = ss(.75, 1.75, t); he(s.sebi, 'hall', 7.75 - .75 * go, 5.9 + .1 * go, 272, t, ss(.7, 1.5, t) * .8, s.f.spot('Chest'), 'Idle01', .75 * go);
  },
  Right(s, t) {
    show(s.a, 'hall', 6.95, 5.75, 227); show(s.f, 'hall', 5.3, 4.2, 47); throwing(s, t); waits(s.g, 'hall', 5.55, 6.5, 190, t, s.f);
    const go = ss(.75, 1.75, t); he(s.sebi, 'hall', 7.75 - .75 * go, 5.9 - .05 * go, 262, t, ss(.7, 1.5, t) * .8, s.f.spot('Chest'), 'Idle01', .75 * go);
  },
  Mid(s, t) {
    const { a, f, g } = s; show(a, 'hall', 5.78 - .08 * ss(0, 1, t), 5.75, 88); a.pose('Idle01', t); hold(s.at.a, a, t);
    waits(g, 'hall', 7.75, 6.15, 272, t, a, true); waits(f, 'hall', 7.75, 5.02, 285, t + .5, a, true);
    he(s.sebi, 'hall', 7.1 - .7 * ss(0, 1.7, t), 5.85, 268, .7 * ss(0, 1.7, t) / 2.32, ss(.3, 1.3, t) * .85, a.spot('Chest'), 'Walk');
  },
  Over(s, t) {
    show(s.a, 'hall', 5.72, 5.72, 109); show(s.f, 'hall', 7.75, 5.02, 289); throwing(s, t); waits(s.g, 'hall', 7.75, 6.25, 300, t, s.f);
    const go = ss(1, 1.75, t) * .4; he(s.sebi, 'hall', 6.45 + go, 5.95 - go * .4, turnTo(268, 60, ss(.75, 1.3, t)), t, ss(1.1, 1.7, t) * .8, s.f.spot('Chest'), 'Idle01', go);
  },
  End(s, t) {
    const { a, f, g } = s; show(a, 'hall', 5.78 - .08 * ss(0, 1, t), 5.85, 88); a.pose('Idle01', t); hold(s.at.a, a, t);
    waits(g, 'hall', 7.75, 5.02, 285, t, a, true); waits(f, 'kitchen', 9, 6.15, 270, t + .5, a, true);
    he(s.sebi, 'hall', 7.1 - .7 * ss(0, 1.7, t), 5.65, 268, .7 * ss(0, 1.7, t) / 2.32, ss(.3, 1.3, t) * .85, a.spot('Chest'), 'Walk');
  },
  // Past him and through the kitchen's door.
  Last(s, t) {
    show(s.a, 'hall', 5.85, 6.02, 90); show(s.f, 'kitchen', 9.5, 5.98, 270); throwing(s, t);
    const go = ss(1.05, 1.75, t); he(s.sebi, 'hall', 6.75 + .8 * go, 5.5 + .45 * go, turnTo(262, 82, ss(.6, 1.15, t)), t, ss(1.1, 1.7, t), s.f.spot('Chest'), 'Idle01', .92 * go);
  },
  Back(s, t) {
    const { a, g, sebi: b } = s; show(a, 'hall', 5.65, 5.7, 85); a.pose('CatchThrow', min(2.25, 1.2 + t)); put(s.at.a, inHand(a)); show(g, 'hall', 7.75, 5.95, 263); g.pose('CatchThrow', min(.5, t * .5));
    const got = ss(.6, .95, t); b.place('hall', 6.63, 5.95, 275); b.pose('Idle01', t); b.turn('Spine', -8 * got);
    const goal = b.at(0, mix(2.02, 1.45, ss(1.05, 1.45, t)), .34); for (const [side, o] of [['Left', 1], ['Right', -1]] as const) b.arm(side, goal.clone().add(b.way(o * .11, -.02, -.02)), b.at(o * .9, 1.6, .1), ss(.35, .9, t), b.way(-o * .1, 1, .3), b.way(-o, 0, .1)); b.look(goal, .8);
    put(s.at.s, b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5).add(b.way(0, .06, .03)), V(0, 1, 0), b.way(0, 0, 1));
  },
  Dodge(s, t) { dodging(s, t, false); }, Grabbed(s, t) { dodging(s, t, true); },
  Place(s, t) {
    const { a, sebi } = s, into = ss(.3, .8, t), shut = ss(1.6, 2.1, t); show(a, 'kitchen', 9, 6, turnTo(188, 268, ss(2.3, 2.7, t))); a.pose(t > 2.6 ? 'Scared' : 'Idle01', t); a.turn('Spine', 8 * into * (1 - shut));
    if (shut < .5 && t < 1.3) hold(s.at.a, a, t, mix(1.12, 1.16, into), mix(.3, .52, into)); if (t >= .95) put(s.at.a, V(8.86, 1.22, 5.3));
    he(sebi, 'hall', 7.9, 6.2, 90, t, 0, undefined, 'Idle01');
  },
  Door(s, t) { s.backs(s.a, t, [{ t: .4, hard: 1 }, { t: 1.5, hard: 1 }, { t: 2.6, hard: 1.2 }]); he(s.sebi, 'hall', 7.9, 6.2, 90, t, 0, undefined, 'Idle01'); },
  Arm(s, t) { holdsNeck(s, t, ss(3.03, 3.4, t), 0); }, Choked(s, t) { holdsNeck(s, t, 0, ss(.1, 1.1, t) || .001); },
  // Out of his hand and round the fridge's corner, flat against its side; he bursts in and past them in slow motion, to the table; out behind his
  // back, and its door open before he has turned.
  Bursts(s, t) {
    const { a, f, sebi } = s, goes = ss(.05, .75, t), out = ss(2.35, 2.95, t);
    // (Its side looks the way the kitchen's door does: the filmed back against the one is a back against the other.)
    const hid = () => { s.backs(a, 1.4 + t * .25, []); a.root.position.add(V(SIDE.x, 0, SIDE.z)); a.root.updateMatrixWorld(true); a.look(sebi.spot('Head'), .75 * ss(1.1, 1.5, t)); };
    past(sebi, ss2(1, 2.75, t)); sebi.look(V(12, 1.1, 5.9), .5);
    if (t < 2.35) over(a, ss(.5, .85, t), () => runs(a, IN, goes, 'Walk', 2.35, 100 * ss(.75, 1, goes)), hid);
    else over(a, ss(2.35, 2.6, t), hid, () => runs(a, OUT, out, 'Run', 4.6, 0));
    show(f, 'hall', 5.4, 6.2, 90); f.pose('Scared', t); if (t > 2.95) opens(s, t - 3, () => runs(a, OUT, 1, 'Run', 4.6, 0), () => { past(sebi, 1); });
  },
  Under(s, t) {
    const { a, sebi: b } = s, d = 2.05 * ss2(.1, 1.5, t); show(a, 'kitchen', 11.8, 6, 270); a.pose('Duck', 1);
    b.place('kitchen', 8.15 + d, 6, 90); if (t < 1.5) b.pose('Walk', d / 2.32); else { b.pose('DoorBend', stoops((t - 1.5) * 1.15)); wide(b); }
    // (One hand on the table's edge, the other feels for them: between his legs it is free, and there in the doorway is a friend.)
    feel(b, ss(1.8, 2.4, t), t); beckons(s, t - 1.6, ss(1.4, 2.1, t));
  },
  Found(s, t) { // (from where his hands were)
    const { a, sebi: b } = s; show(a, 'kitchen', 11.8, 6, 270); a.pose('Duck', 1); b.place('kitchen', 10.2 + .12 * ss(0, .8, t), 6, 90); b.pose('DoorBend', mix(stoops(2.9), 2.05, ss(0, .7, t))); wide(b);
    const k = ss(.15, .75, t); for (const [side, o] of [['Right', -1], ['Left', 1]] as const) b.arm(side, (o < 0 ? RIGHT_AT(t) : LEFT_AT).clone().lerp(V(11.02, .42, 5.98 - o * .13), o < 0 ? k : ss(.35, 1, t)), b.at(o * .8, .7, .3), 1, V(1, .1, 0), V(0, -1, 0)); b.look(V(11.2, .5, 6), .8 * k);
  },
  // Alone, between his legs, up, and to the fridge.
  Pull(s, t) {
    const { a, sebi: b } = s, off = ss(2.1, 2.5, t), stands = ss(2.1, 2.9, t), c = CRAWL.from + min(t, 2.5) * CRAWL.speed;
    const bends = () => { b.place('kitchen', 10.3, 5.95, 90); b.pose('DoorBend', min(3.4, 2.6 + min(t, 2.1) * .3)); wide(b); b.turn('Neck', 10 * sin(t * 2.4)); };
    const up = () => { b.place('kitchen', 10.3, 5.95, 90); b.pose('Idle01', t); };
    const crawls = () => { a.place('kitchen', 11.2, 5.95, 270); a.pose('CrawlUp', c); };
    over(b, stands, bends, up); over(a, off, crawls, () => runs(a, AWAY, ss2(2.2, 3, t), 'Run', 4.6, 0)); beckons(s, t + 2.4, 0, ss(2, 2.6, t)); // (up again: the camera is where his head was)
    if (t > 2.95) opens(s, t - 3, () => runs(a, AWAY, 1, 'Run', 4.6, 0), up, () => beckons(s, t + 2.4, 0, 1));
  },
};

/** Under the table's edge: his left hand holds it, his right feels about in there. */
const LEFT_AT = V(10.72, .7, 5.62), RIGHT_AT = (t: number) => V(10.74 + .05 * Math.sin(t * 2.1), .36, 6.42 + .06 * Math.sin(t * 3.3));
function feel(b: Body, by: number, t: number) { b.arm('Left', LEFT_AT, b.at(.8, .7, .3), by, V(1, 0, 0), V(0, -1, 0)); b.arm('Right', RIGHT_AT(t), b.at(-.8, .7, .3), by, V(1, .1, 0), V(0, -1, 0)); }

/** Backs to the door, by the door's own filmed poses, one body at a time and from the first moment on. */
export function createBacks(who: Character, b: Body) {
  b.root.position.set(0, 0, 0); b.root.rotation.set(0, 0, 0); b.relax(); b.root.updateMatrixWorld(true);
  const bones: Record<string, THREE.Object3D> = {}; b.root.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; });
  const inModel = b.root.matrixWorld.clone().invert(), hung = inModel.clone().multiply(bones.Hips.parent!.matrixWorld);
  const rig = { meshes: b.puppet.meshes, face: { look() {} }, born: {
    bones: new Map(Object.entries(bones).map(([n, o]) => [n, inModel.clone().multiply(o.matrixWorld)])),
    parents: new Map(Object.entries(bones).map(([n, o]) => [n, o.parent && bones[o.parent.name] === o.parent ? o.parent.name : undefined])),
    root: hung.clone().invert(), rootQ: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(hung)) } };
  let holding = createHolding(() => rig as never), last = Infinity, since = 0;
  return (body: Body, t: number, blows: { t: number; hard: number }[]) => {
    // (A second of it has gone by before the clip begins: they are leaning on it already.)
    if (t < last) { holding = createHolding(() => rig as never); since += 1000; last = -1; for (let u = 0; u < t + 1; u += 1 / 30) step(u); }
    step(t + 1); last = t;
    function step(u: number) { holding.update({ kind: 'door', since, door: { who: [who], blows: blows.filter((it) => it.t + 1 <= u).map((it) => ({ tick: since + (it.t + 1) * 30, hard: it.hard })), quiet: [] } } as never, since + u * 30, u * 1000); }
    const at = holding.place(who)!, clip = holding.clip(who)!;
    body.place('kitchen', 8.5, 6.19 - at.x, 90); body.relax();
    for (const track of clip) { const bone = bones[track.bone], v = Array.from(track.at(0)); if (track.what === 'position') bone.position.fromArray(v); else bone.quaternion.fromArray(v); }
    body.root.updateMatrixWorld(true);
  };
}
void RAD; export type { Role };
