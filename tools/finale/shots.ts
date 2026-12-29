// M-197: the finale's poses, second by second, for the bake (bake.ts). Filmed clips, placed; what is worked out here: where everybody stands, whose
// hands go where, and the thermostat. One clip each: shared/last/scene.ts, CLIPS. Metres and degrees; yaw 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import type { Body } from '../../host/opening/body.ts';
import { THROW, type ClipName, type Role } from '../../shared/last/scene.ts';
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
/** One arm up: here, to me. */
function wave(b: Body, t: number) { for (const [side, o] of [['Left', 1], ['Right', -1]] as const) b.arm(side, b.at(o * .2, 1.28 + .05 * sin(t * 9), .42), b.at(o * .7, .8, 0), 1, b.way(0, .5, 1), b.way(0, 1, -.3)); }
/** He runs, his arms out for `to` by `share`. */
function he(b: Body, room: RoomId, x: number, z: number, yaw: number, t: number, share = 0, to?: THREE.Vector3, clip = 'Run') {
  b.place(room, x, z, yaw); b.pose(clip, t);
  if (share > 0 && to) { for (const [side, k] of [['Right', 1], ['Left', .7]] as const) { const o = side === 'Left' ? 1 : -1, goal = to.clone().add(b.way(o * .08, 0, 0)); b.arm(side, goal, b.at(o * .8, 1.3, .1), share * k, b.way(0, .1, 1), b.way(-o * .3, -1, 0)); } b.look(to, share); }
}
/** A throw: `a` lets go at THROW.lets, `f` has it at THROW.there, both clips on that clock (Pass lets go at .72 s, CatchThrow catches at .5 s). */
function throwing(s: Set, t: number) { const u = t + THROW.from; s.a.pose('Pass', min(u, 1.04)); s.f.pose('CatchThrow', clamp(u - .72, 0, .95)); put(s.at.a, inHand(s.a)); put(s.at.f, between(s.f), s.f.way(0, 1, .2), s.f.way(0, 0, 1)); }
const waits = (b: Body, room: RoomId, x: number, z: number, yaw: number, t: number, to: Body, waves = false) => { show(b, room, x, z, yaw); b.pose('Idle01', t); b.look(to.spot('Head')); if (waves) wave(b, t); };
const wide = (b: Body) => { b.turn('LeftUpperLeg', 0, 0, 13); b.turn('RightUpperLeg', 0, 0, -13); };
/** He keeps bent down, looking under it: his own film is a bow, and after this he straightens up. */
const bent = (t: number) => clamp(t, 0, 2.05);
function dodging(s: Set, t: number, got: boolean) {
  const stops = got ? ss(1.4, 1.9, t) : 0, z = 5.1 + 1.6 * (got ? min(t, 1.4) + .35 * stops : t), d = got ? 0 : ss(1.2, 1.45, t) * (1 - ss(1.95, 2.3, t)), { a, sebi } = s;
  show(a, 'hall', 7.98 - .1 * d, z, 0); a.pose('Sprint', got ? min(t, 1.75) * .8 : t * .8, { and: { clip: 'DuckRun', t: clamp((t - 1.1) * 1.1, 0, 1.4), share: d } }); if (stops) { a.turn('Spine', -10 * stops); a.turn('Head', -14 * stops); }
  hold(s.at.a, a, t, d < .5 ? 1.12 : .8, d < .5 ? .3 : .34);
  const k = ss(.6, 1.3, t), head = got ? a.spot('Neck').add(V(0, -.06, .02)) : V(7.98, 1.52, z - .02 + ss(1.3, 1.9, t) * .25);
  he(sebi, 'hall', 7.95, z - mix(1.6, got ? .62 : .78, ss(.2, 1.3, t)) - (got ? 0 : ss(1.6, 2.3, t) * .7), 0, (got ? min(t, 1.75) : t) * 1.05, k * (got ? 1 : 1 - ss(1.9, 2.4, t)), got ? head : head.add(V(.25 * mix(1, -1, ss(1.25, 1.7, t)), 0, 0))); if (!got) sebi.turn('Spine', 14 * d, 0, 0);
}
function holdsNeck(s: Set, t: number, free: number, dead: number) {
  const { a, sebi } = s, u = dead ? 1.5 : t, grab = dead ? 1 : ss(.7, 1.1, u), jerk = dead ? 0 : [1.9, 2.95].reduce((sum, at) => sum + Math.exp(-(((t - at) / .13) ** 2)), 0);
  s.backs(a, dead ? 1.5 : u, [{ t: .7, hard: 1.2 }]);
  a.root.position.x += .3 * free + .05 * jerk - .02 * dead; a.turn('Head', -14 * grab * (1 - free) - 12 * dead, 0, 6 * sin(t * 13) * grab * (1 - free) * (1 - dead) + 16 * dead); a.root.updateMatrixWorld(true);
  const neck = a.spot('Neck'), hz = s.neck.z + .2;
  sebi.place('hall', 8.2, hz - .2, 90); sebi.pose('Idle01', t);
  const goal = V(neck.x - .3 * free + .1, neck.y - .01, neck.z + mix(.06, .16, free)).add(V(.08 * free, .02 * sin(t * 17) * (1 - dead), .03 * sin(t * 11) * (1 - grab)));
  if (u > .62) sebi.arm('Right', V(mix(8.45, goal.x, grab), goal.y, mix(hz, goal.z, grab)), V(8.3, neck.y - .5, hz + .3), 1, V(.35, 0, -1), V(-1, 0, -.35));
  const w = sebi.spot('RightHand'), on = (grab > .5 && free < .5 ? ss(.9, 1.1, u) * (1 - 2 * free) : 0) * (1 - ss(.35, .95, dead ? t : 0));
  a.arm('Right', w.clone().add(V(.05, -.03, .06)), a.at(-.6, .9, .3), on, V(0, .3, 1), V(-1, 0, 0)); a.arm('Left', w.clone().add(V(.06, -.06, -.02)), a.at(.6, .9, .3), on, V(0, .3, 1), V(-1, 0, 0));
}
export const SHOTS: Record<ClipName, (s: Set, t: number) => void> = {
  // Out of the kitchen, where they took it from under his hammer, and he behind them.
  Run(s, t) {
    const { a, f, g, sebi } = s, x = 9.9 - 2.2 * min(t, 1.2) - .55 * (1 - Math.exp(-max(0, t - 1.2) * 3.5)), z = mix(6.2, 5.76, ss(.7, 1.3, t)), go = mix(1.6, .78, ss(0, 1.9, t));
    show(a, 'hall', x, z, 268); a.pose('Sprint', t * .72); hold(s.at.a, a, t);
    he(sebi, 'hall', x + go, mix(6.2, 5.8, ss(.9, 1.7, t)), 268, t * .95, ss(.75, 1.9, t), a.spot('Neck').add(V(.12, -.05, 0)));
    waits(f, 'hall', 5.55, 6.5, 115, t, a, true); waits(g, 'hall', 5.3, 4.2, 45, t + 1, a, true);
  },
  Left(s, t) {
    show(s.a, 'hall', 6.95, 5.75, 298); show(s.f, 'hall', 5.55, 6.5, 118); throwing(s, t); waits(s.g, 'hall', 5.3, 4.2, 20, t, s.f);
    const go = ss(.75, 1.75, t); he(s.sebi, 'hall', 7.75 - .75 * go, 5.9 + .1 * go, 272, t, ss(.7, 1.5, t) * .8, s.f.spot('Chest'), go ? 'Run' : 'Idle01');
  },
  Right(s, t) {
    show(s.a, 'hall', 6.95, 5.75, 227); show(s.f, 'hall', 5.3, 4.2, 47); throwing(s, t); waits(s.g, 'hall', 5.55, 6.5, 190, t, s.f);
    const go = ss(.75, 1.75, t); he(s.sebi, 'hall', 7.75 - .75 * go, 5.9 - .05 * go, 262, t, ss(.7, 1.5, t) * .8, s.f.spot('Chest'), go ? 'Run' : 'Idle01');
  },
  Mid(s, t) {
    const { a, f, g } = s; show(a, 'hall', 5.78 - .08 * ss(0, 1, t), 5.75, 88); a.pose('Idle01', t); hold(s.at.a, a, t);
    waits(g, 'hall', 7.75, 6.15, 272, t, a, true); waits(f, 'hall', 7.75, 5.02, 285, t + .5, a, true);
    he(s.sebi, 'hall', 7.1 - .7 * ss(0, 1.7, t), 5.85, 268, t * .9, ss(.3, 1.3, t) * .85, a.spot('Chest'));
  },
  Over(s, t) {
    show(s.a, 'hall', 5.72, 5.72, 109); show(s.f, 'hall', 7.75, 5.02, 289); throwing(s, t); waits(s.g, 'hall', 7.75, 6.25, 300, t, s.f);
    const go = ss(1, 1.75, t) * .4; he(s.sebi, 'hall', 6.45 + go, 5.95 - go * .4, turnTo(268, 60, ss(.75, 1.3, t)), t, ss(1.1, 1.7, t) * .8, s.f.spot('Chest'), go ? 'Run' : 'Idle01');
  },
  End(s, t) {
    const { a, f, g } = s; show(a, 'hall', 5.78 - .08 * ss(0, 1, t), 5.85, 88); a.pose('Idle01', t); hold(s.at.a, a, t);
    waits(g, 'hall', 7.75, 5.02, 285, t, a, true); waits(f, 'kitchen', 9, 6.15, 270, t + .5, a, true);
    he(s.sebi, 'hall', 7.1 - .7 * ss(0, 1.7, t), 5.65, 268, t * .9, ss(.3, 1.3, t) * .85, a.spot('Chest'));
  },
  // Past him and through the kitchen's door.
  Last(s, t) {
    show(s.a, 'hall', 5.85, 6.02, 90); show(s.f, 'kitchen', 9.5, 5.98, 270); throwing(s, t);
    const go = ss(1.05, 1.75, t); he(s.sebi, 'hall', 6.75 + .8 * go, 5.5 + .45 * go, turnTo(262, 82, ss(.6, 1.15, t)), t, ss(1.1, 1.7, t), s.f.spot('Chest'), go ? 'Run' : 'Idle01');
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
  // His shoulder was against it as it gave: he flies past them to the table; the friend is in the doorway behind him.
  Bursts(s, t) {
    const { a, f, sebi } = s, go = ss(.1, 1.25, t); he(sebi, 'kitchen', mix(7.95, 9.95, go), 6.25, 90, t * 1.05, ss(.2, .6, t) * (1 - ss(1.3, 1.8, t)), V(mix(8.7, 10.8, go), 1.15, 6.2), t < 1.45 ? 'Run' : 'Idle01');
    show(a, 'kitchen', 9.72, 5.32, turnTo(225, 130, ss(.5, 1.5, t))); a.pose('Scared', t); a.look(sebi.spot('Head'), .8);
    const in_ = ss(1, 2, t); show(f, 'hall', mix(6.9, 8.72, in_), 6.18, 90); f.pose(t < 1.95 ? 'Sprint' : 'Idle01', t * .8); f.look(sebi.spot('Head'), .7);
  },
  Under(s, t) {
    const { a, f, sebi: b } = s, walk = ss(.1, 1.35, t); show(a, 'kitchen', 11.8, 6, 270); a.pose('Duck', 1);
    b.place('kitchen', mix(8.3, 10.2, walk), 6, 90); if (t < 1.35) b.pose('Walk', t * 1.1); else { b.pose('DoorBend', bent((t - 1.35) * 1.15)); wide(b); }
    // (One hand on the table's edge, the other feels for them: between his legs it is free.)
    const out = ss(2.2, 2.9, t), feels = ss(1.7, 2.3, t); feel(b, feels, t); show(f, 'hall', mix(6.9, 9.66, ss(1.25, 2.1, t)), 5.98, 90); f.pose('Duck', 1); f.turn('Neck', -26 * out); f.turn('Head', -22 * out); f.arm('Right', mixV(f.spot('RightHand'), V(10.36, .4, 5.96), out), f.at(-.5, .5, .1), out, V(1, .05, 0), V(0, .5, 1));
  },
  Found(s, t) { // (from where his hands were)
    const { a, sebi: b } = s; show(a, 'kitchen', 11.8, 6, 270); a.pose('Duck', 1); b.place('kitchen', 10.2 + .12 * ss(0, .8, t), 6, 90); b.pose('DoorBend', bent(2.05)); wide(b);
    const k = ss(.15, .75, t); for (const [side, o] of [['Right', -1], ['Left', 1]] as const) b.arm(side, (o < 0 ? RIGHT_AT(t) : LEFT_AT).clone().lerp(V(11.02, .42, 5.98 - o * .13), o < 0 ? k : ss(.35, 1, t)), b.at(o * .8, .7, .3), 1, V(1, .1, 0), V(0, -1, 0)); b.look(V(11.2, .5, 6), .8 * k);
  },
  Pull(s, t) {
    const { a, f, sebi: b } = s; b.place('kitchen', 10.3, 5.92, 90); b.pose('DoorBend', min(3.4, 2.6 + t * .3)); wide(b);
    show(a, 'kitchen', 11.08 - .15 * ss(0, 2.4, t), 5.92, 270); a.pose('CrawlOut', .1 + min(2.5, t * 1.1)); show(f, 'kitchen', 9.66 - .16 * ss(.8, 2.6, t), 5.5, 62); f.pose('Duck', 1 + .8 * ss(1, 2.6, t));
    const hand = a.spot('Neck').add(V(-.32, .08, -.14)).lerp(f.at(-.15, .75, .4), .3); a.arm('Right', hand, a.at(-.5, .4, .2), 1, V(-1, .2, 0), V(0, -1, 0)); f.arm('Right', hand.clone().add(V(-.07, .03, 0)), f.at(-.5, .7, .1), 1, V(1, -.2, 0), V(0, -1, 0)); f.look(a.spot('Head'));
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
