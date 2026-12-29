// M-197: the finale's poses, second by second, for the bake (bake.ts). Filmed clips, placed; what is worked out here: where everybody stands, whose
// hands go where, and the thermostat. One clip each: shared/last/scene.ts, CLIPS. Metres and degrees; yaw 0 looks south (+z), 90 east (+x).
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { RoomId } from '../../shared/level/apartment.ts';
import type { Body } from '../../host/opening/body.ts';
import { IN_FRIDGE, inFridge, PLACES, THROW, type ClipName, type Role } from '../../shared/last/scene.ts';
import { beside, LIES } from '../../shared/act5/fridge/fall.ts';
import { filmed, HAND, ROUND, stand } from './wear.ts';
import { createHolding } from '../../shared/players/door/holding.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;
const { sin, min, max } = Math;
const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mixV = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
const turnTo = (a: number, b: number, k: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;

/** `at.a`, `at.f`: the thermostat as that one has it in their hands (the way between them is the game's), `at.s`: as he has. */
export interface Set { a: Body; f: Body; g: Body; h: Body; i: Body; sebi: Body; who: Character; at: Record<'a' | 'f' | 's', THREE.Object3D>; /** Neck at the door, and so the hole. */ neck: THREE.Vector3; backs(b: Body, t: number, blows: { t: number; hard: number }[]): void }
const show = (b: Body, room: RoomId, x: number, z: number, yaw: number) => { b.place(room, x, z, yaw); return b; };
function put(o: THREE.Object3D, at: THREE.Vector3, up = V(0, 1, 0), face = V(0, 0, 1)) { const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(); o.position.copy(at); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); }
const ARMS = /Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Little/;
/** The box between both hands, as somebody filmed carries one through a room (Carry: arms and all); `high`: another height, `far`: another reach than theirs.
 *  Only the last centimetres, from their hands to this box's sides, are worked out. */
function carries(o: THREE.Object3D, b: Body, t: number, drop = 0) {
  const k = 1.8 - Math.abs(1.8 - (t + .2) % 3.6); b.lean('Carry', max(.01, k), 1, ARMS);
  const chest = b.spot('UpperChest'), left = b.spot('LeftUpperArm').sub(b.spot('RightUpperArm')).setY(0).normalize(), front = left.clone().cross(V(0, 1, 0)), up = V(0, 1, 0).addScaledVector(front, .2).normalize(), face = front.clone().addScaledVector(V(0, 1, 0), -.2).normalize();
  const c = b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5), far = c.clone().sub(chest).dot(front); c.addScaledVector(front, max(.05, .3 - far)); c.addScaledVector(left, -c.clone().sub(chest).dot(left)); c.y += .06 - drop;
  const grip = (x: number) => c.clone().addScaledVector(left, x).addScaledVector(up, -.05).addScaledVector(face, -.07), way = (x: number, y: number, z: number) => left.clone().multiplyScalar(x).add(V(0, y, 0)).addScaledVector(front, z), pole = (x: number) => chest.clone().addScaledVector(left, x).add(V(0, -.42, 0));
  b.arm('Left', grip(.11), pole(.55), 1, way(-.22, .12, 1), way(-1, 0, -.12)); b.arm('Right', grip(-.11), pole(-.55), 1, way(.22, .12, 1), way(1, 0, -.12));
  put(o, c, up, face);
}
const between = (b: Body) => b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5).add(b.way(0, .04, .08));
const inHand = (b: Body) => b.spot('RightHand').add(b.way(0, .1, .04));
/** He runs, his arms out for `to` by `share`. `t` of a run: metres over the clip's own speed (Run 4.5, Walk 2.32 a second), so that no foot slides; `ran`: metres
 *  he has run out of another clip. */
function he(b: Body, room: RoomId, x: number, z: number, yaw: number, t: number, share = 0, to?: THREE.Vector3, clip = 'Run', ran = 0) {
  b.place(room, x, z, yaw); b.pose(clip, t, { and: { clip: 'Run', t: ran / 4.5, share: ss(0, .12, ran) } });
  if (share > 0 && to) { grabs(b, share); b.look(to, share); }
}
/** Both arms out after somebody: a filmed reach, as far into it as `share`. */
function grabs(b: Body, share: number) { b.lean('DoorGrab', .3 + .7 * share, min(1, share * 2.5), ARMS); }
/** A throw: out of both hands into the right one and off, over the shoulder (Toss, filmed: gone at its second .64); `a` lets go at THROW.lets. */
function throws(s: Set, t: number) {
  const { a } = s, k = clamp(t + THROW.from - THROW.lets + .64, 0, 1.15); a.pose('Toss', k);
  put(s.at.a, mixV(between(a), inHand(a), ss(.28, .42, k)));
}
/** Whoever it goes to stands at `from` and is off the moment it flies: runs, leaps and has it over their head in both hands at THROW.there, at `to`; then
 *  down before the chest (Leap, filmed: caught at its second .5; LeapL: the same to their left). `after`: seconds since the clip began, for the eyes. */
function catches(s: Set, room: RoomId, from: readonly [number, number], to: readonly [number, number], yaw: number, t: number, left = false) {
  const { f } = s, side = (left ? 1 : -1) * .2, r = yaw * RAD, end = V(to[0] + side * Math.cos(r), 0, to[1] - side * sin(r)), k = clamp(.5 + t + THROW.from - THROW.there, 0, .78);
  // The filmed run-up goes a metre its own way: here they come from where they stood, along the line to where the clip lands, and never through a wall.
  const lies = (b: Body) => { const h = b.spot('Hips'); return [h.x - to[0], h.z - to[1]] as const; }, clip = left ? 'LeapL' : 'Leap', there = ss2(0, THROW.there, t);
  show(f, room, to[0], to[1], yaw); f.pose(clip, .78); const [ex, ez] = lies(f), [px, pz] = [mix(from[0], to[0] + ex, there), mix(from[1], to[1] + ez, there)], long = Math.hypot(to[0] + ex - from[0], to[1] + ez - from[1]);
  const leaps = () => { show(f, room, to[0], to[1], yaw); f.pose(clip, k); const [hx, hz] = lies(f); show(f, room, px - hx, pz - hz, yaw); f.pose(clip, k); }, stands = () => { show(f, room, end.x, end.z, yaw); f.pose('Idle01', t); };
  const comes = () => { show(f, room, px, pz, yaw); f.pose('Idle01', t, { and: { clip: 'Run', t: long * there / 4.6, share: ss(.1, .5, long * there) } }); f.look(s.a.spot('Head')); };
  if (t < .8) over(f, ss(THROW.there - .4, THROW.there - .12, t), comes, leaps); else over(f, ss(.88, 1.25, t), leaps, stands);
  const own = between(f), q = ss(.8, 1.15, t); put(s.at.f, own, f.way(0, 1, .2), f.way(0, 0, 1)); if (!q) return;
  const at = s.at.f.position.clone(), turn = s.at.f.quaternion.clone(), had = new Map<THREE.Object3D, THREE.Quaternion>(); f.root.traverse((o) => { if ((o as THREE.Bone).isBone) had.set(o, o.quaternion.clone()); });
  carries(s.at.f, f, t); for (const [o, was] of had) o.quaternion.copy(was.slerp(o.quaternion, q)); f.root.updateMatrixWorld(true); s.at.f.position.copy(at.lerp(s.at.f.position, q)); s.at.f.quaternion.copy(turn.slerp(s.at.f.quaternion, q));
}
type At = readonly [x: number, z: number];
const yawTo = ([x, z]: At, [tx, tz]: At) => Math.atan2(tx - x, tz - z) / RAD;
/** The same, by where they stand once they have it. */
function catchesAt(s: Set, room: RoomId, from: At, place: At, thrower: At, t: number, left = false) {
  const yaw = yawTo(place, thrower), side = (left ? 1 : -1) * .2; catches(s, room, from, [place[0] - side * Math.cos(yaw * RAD), place[1] + side * sin(yaw * RAD)], yaw, t, left);
}
/** `k` of the way along `way` in the hall or the kitchen, out of standing (`yaw` before) and into standing (`end` after); the steps as long as the ground they cover. */
function goes(b: Body, way: readonly At[], k: number, t: number, yaw: number, end: number, clip = 'Run', speed = 4.6) {
  const curve = new THREE.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), p = curve.getPointAt(clamp(k)), to = curve.getTangentAt(clamp(k)), moves = ss(0, .12, k) * (1 - ss(.85, 1, k));
  show(b, p.x < 8.44 ? 'hall' : 'kitchen', p.x, p.z, turnTo(turnTo(yaw, Math.atan2(to.x, to.z) / RAD, ss(0, .25, k)), end, ss(.7, 1, k)));
  b.pose('Idle01', t, { and: { clip, t: curve.getLength() * k / speed, share: moves } }); return p;
}
/** The two ends of the hall: who has caught it there first (x), who waits at the other one (y), and where the one it came from has gone (t). */
const WAITS = { south: [5.86, 7.4], north: [5.7, 4.1], kitchen: [9.75, 5.9] } as const, FIRST: At = [6.16, 5.66], BEHIND: At = [6.88, 5.7];
const L = { x: PLACES.SOUTH, xs: WAITS.south, y: PLACES.NORTH, ys: WAITS.north, mid: PLACES.MIDDLE, t: PLACES.ASIDE, him: PLACES.him.south, comes: PLACES.him.middle, by: [6.6, 5.95], out: [6.75, 5.55], after: [6.45, 5.95] } as const;
const R = { x: PLACES.NORTH, xs: WAITS.north, y: PLACES.SOUTH, ys: WAITS.south, mid: PLACES.MIDDLE2, t: PLACES.ASIDE2, him: PLACES.him.north, comes: PLACES.him.middle2, by: [6.55, 5.45], out: [6.55, 5.95], after: [6.45, 5.5] } as const;
type End = typeof L | typeof R;
const near = ([x, z]: At, [tx, tz]: At, d: number): At => { const l = Math.hypot(tx - x, tz - z); return [x + (tx - x) * d / l, z + (tz - z) * d / l]; };
/** He goes along `way` and ends up with his arms out for `to`; `share` of the reach. */
function after(b: Body, way: readonly At[], k: number, t: number, yaw: number, to: Body, share: number) {
  const p = goes(b, way, k, t, yaw, yawTo(way.at(-1)!, [to.root.position.x, to.root.position.z]), 'Walk', 2.32); if (share > 0) { grabs(b, share); b.look(to.spot('Chest'), share); } return p;
}
/** The first throw: on to one end of the hall; whoever threw it is out of his way before he comes by. */
function first(s: Set, e: End, t: number) {
  const { a, f, g, sebi } = s, yaw = yawTo(FIRST, e.x), off = ss2(.72, e === L ? 1.35 : 1.6, t);
  const tosses = () => { show(a, 'hall', ...FIRST, turnTo(268, yaw, ss(0, .3, t))); throws(s, t); };
  over(a, ss(.7, .95, t), tosses, () => { goes(a, [FIRST, e.t], off, t, yaw, yawTo(e.t, e.x)); a.look(f.spot('Head'), off); });
  catchesAt(s, 'hall', e.xs, e.x, FIRST, t, e === R); waits(g, 'hall', ...e.ys, yawTo(e.ys, e.x), t, f);
  after(sebi, [BEHIND, e.by, e.him], ss2(.7, 1.72, t), t, 268, f, max(1 - ss(.45, .8, t), ss(1.1, 1.7, t) * .8));
}
/** One of them has it and he is before them. The others are where they were. */
function thinks(s: Set, e: End, t: number) {
  const { a, f, g, sebi } = s; show(a, 'hall', ...e.x, yawTo(e.x, FIRST)); a.pose('Idle01', t); carries(s.at.a, a, t); a.look(sebi.spot('Head'), .4);
  waits(g, 'hall', ...e.t, yawTo(e.t, e.x), t, a, true); waits(f, 'hall', ...e.ys, yawTo(e.ys, e.x), t + .5, a, true);
  after(sebi, [e.him, near(e.him, e.x, .1)], ss(0, .9, t), t, yawTo(e.him, e.x), a, .8 + .1 * ss(0, .9, t));
}
/** Past him to the other friend, who comes for it to the middle; he turns round and after it. */
function second(s: Set, e: End, t: number) {
  const { a, f, g, sebi } = s, yaw = yawTo(e.x, e.mid), at = near(e.him, e.x, .1); show(a, 'hall', ...e.x, turnTo(yawTo(e.x, FIRST), yaw, ss(0, .3, t))); throws(s, t);
  over(a, ss(.95, 1.4, t), () => throws(s, t), () => a.pose('Idle01', t));
  catchesAt(s, 'hall', e.ys, e.mid, e.x, t, true); waits(g, 'hall', ...e.t, yawTo(e.t, e.mid), t, f);
  after(sebi, [at, e.comes], ss2(.8, 1.7, t), t, yawTo(e.him, e.x), f, max(.9 * (1 - ss(.5, .85, t)), .8 * ss(1.2, 1.7, t)));
}
/** The one in the middle has it, he comes from that end; the last friend is in the kitchen's door (`h` stays where they were, `i` runs there from the same place). */
function ends(s: Set, e: End, t: number) {
  const { a, f, g, h, i, sebi } = s; show(a, 'hall', ...e.mid, yawTo(e.mid, e.x)); a.pose('Idle01', t); carries(s.at.a, a, t); a.look(sebi.spot('Head'), .4);
  waits(g, 'hall', ...e.x, yawTo(e.x, e.mid), t, a, true); waits(h, 'hall', ...e.t, yawTo(e.t, e.mid), t, a); waits(f, 'kitchen', ...WAITS.kitchen, 270, t + .5, a, true);
  goes(i, e === L ? [e.t, e.out, [8, 6], WAITS.kitchen] : [e.t, [6.4, 6.4], e.out, [8, 6], WAITS.kitchen], ss2(0, .85, t), t, yawTo(e.t, e.mid), 270);
  after(sebi, [e.comes, near(e.comes, e.mid, .1)], ss(0, .9, t), t, yawTo(e.comes, e.mid), a, .8 + .1 * ss(0, .9, t));
}
/** Through the hall's passage and the kitchen's door. */
function third(s: Set, e: End, t: number) {
  const { a, f, g, h, sebi } = s, yaw = yawTo(e.mid, PLACES.KITCHEN), at = near(e.comes, e.mid, .1); show(a, 'hall', ...e.mid, turnTo(yawTo(e.mid, e.x), yaw, ss(0, .3, t))); throws(s, t);
  catchesAt(s, 'kitchen', WAITS.kitchen, PLACES.KITCHEN, e.mid, t); waits(g, 'hall', ...e.x, yawTo(e.x, e.mid), t, f); waits(h, 'hall', ...e.t, yawTo(e.t, e.mid), t, f);
  after(sebi, [at, e.after], ss2(.8, 1.7, t), t, yawTo(e.comes, e.mid), f, max(.9 * (1 - ss(.5, .85, t)), .8 * ss(1.2, 1.7, t)));
}
/** Back to whom it came from: he stands between them, and leaps. */
function back(s: Set, from: At, was: At, to: At, him: At, stays: At, t: number) {
  const { a, g, h: other, sebi: b } = s, k = min(1.15, .2 + t * .8), at = near(him, from, .1); show(a, 'hall', ...from, turnTo(yawTo(from, was), yawTo(from, to), ss(0, .3, t))); a.pose('Toss', k); put(s.at.a, mixV(between(a), inHand(a), ss(.28, .42, k)));
  waits(other, 'hall', ...stays, yawTo(stays, from), t, a); show(g, 'hall', ...to, yawTo(to, from)); g.pose('Idle01', t); g.lean('Leap', .3, ss(.2, .8, t) * (1 - ss(1, 1.4, t)), ARMS);
  // The same catch as theirs, over his head, and nearer to the line between the two.
  const yaw = yawTo(at, from), [lx, lz] = [to[0] - from[0], to[1] - from[1]], u = clamp(((at[0] - from[0]) * lx + (at[1] - from[1]) * lz) / (lx * lx + lz * lz), .25, .75), line: At = [mix(at[0], from[0] + lx * u, .5), mix(at[1], from[1] + lz * u, .5)];
  // From where he stood onto the line, not along the filmed run-up.
  const up = () => { const q = clamp(t - .43, 0, .78), on = ss2(.4, .95, t); b.place('hall', ...line, yaw); b.pose('Leap', q); const h = b.spot('Hips'); b.place('hall', mix(at[0], line[0], on) - h.x + line[0], mix(at[1], line[1], on) - h.z + line[1], yaw); b.pose('Leap', q); };
  over(b, ss(.35, .7, t), () => { b.place('hall', ...at, yaw); b.pose('Idle01', t); grabs(b, .9 * (1 - ss(.1, .35, t))); }, up);
  put(s.at.s, b.spot('LeftHand').add(b.spot('RightHand')).multiplyScalar(.5).add(b.way(0, .06, .03)), V(0, 1, 0), b.way(0, 0, 1));
}
const waits = (b: Body, room: RoomId, x: number, z: number, yaw: number, t: number, to: Body, waves = false) => { show(b, room, x, z, yaw); b.pose('Idle01', t); if (waves) b.pose('Beckon', .4 + t % 2.4); b.look(to.spot('Head')); };
const wide = (b: Body) => { b.turn('LeftUpperLeg', 0, 0, 13); b.turn('RightUpperLeg', 0, 0, -13); };
/** He keeps bent down, looking under it: his own film is a bow, and after this he straightens up. */
const bent = (t: number) => clamp(t, 0, 2.05);
/** So far, and then hardly any lower while they choose: the friend is to be seen between his legs. */
const stoops = (t: number) => t < 1 ? max(0, t) : bent(1 + (t - 1) * .45);
/** Under his arms and round him, back to the kitchen: out of the run, or from the hall's north end (`e`). He goes for them and past them. */
function dodging(s: Set, t: number, got: boolean, e?: End) {
  const { a, g, sebi } = s, way: At[] = e ? [e.x, [5.62, 5], [5.75, 5.6], [6.4, 5.85], [7, 5.75], [7.9, 5.9], [8.8, 6.2]] : [FIRST, [5.85, 6.05], [6, 6.6], [6.35, 6.35], [6.75, 5.85], [7.9, 5.9], [8.8, 6.2]];
  const from: At = e ? near(e.him, e.x, .1) : BEHIND, to: At = e ? [5.95, 4.6] : [5.85, 5.4];
  const curve = new THREE.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), long = curve.getLength(), at = (u: number) => u < .5 ? .6 * u * u : .15 + .6 * (u - .5) + max(0, u - 1.3) * 1.75 + (u > .5 ? (min(u, 1.3) - .5) * .5 : 0);
  // Metres on their way: slow while his arms close, then off.
  const stops = got ? ss(1.3, 1.7, t) : 0, d = min(long, got ? at(min(t, 1.45)) : at(t)), p = curve.getPointAt(d / long), v = curve.getTangentAt(d / long), duck = got ? 0 : ss(1, 1.3, t) * (1 - ss(1.7, 2.05, t)), yaw = turnTo(e ? yawTo(e.x, FIRST) : 268, Math.atan2(v.x, v.z) / RAD, ss(.05, .5, t));
  show(a, p.x < 8.44 ? 'hall' : 'kitchen', p.x, p.z, yaw); a.pose('Idle01', t, { and: { clip: 'Run', t: d / 4.6, share: ss(.05, .35, t) * (1 - stops) } });
  if (duck) a.turn('Spine', 32 * duck); if (stops) { a.turn('Spine', -10 * stops); a.turn('Head', -14 * stops); } carries(s.at.a, a, t, .12 * duck);
  const reach = ss(.1, .9, t) * (got ? 1 : 1 - ss(1.7, 2.2, t)), k = got ? ss2(.25, 1.35, t) : ss2(.3, 1.7, t), hold: At = near([p.x, p.z], from, .62);
  const q: At = got ? [mix(from[0], hold[0], k), mix(from[1], hold[1], k)] : [mix(from[0], to[0], k), mix(from[1], to[1], k)], gone = Math.hypot(q[0] - from[0], q[1] - from[1]), face = yawTo(q, got ? [p.x, p.z] : t < .9 ? [p.x, p.z] : to);
  sebi.place('hall', ...q, got ? face : turnTo(yawTo(from, way[0]), yawTo(from, to), ss(.2, 1, t))); sebi.pose('Idle01', t, { and: { clip: 'Walk', t: gone / 2.32, share: ss(0, .1, gone) * (1 - ss(.85, 1, k)) } });
  if (reach) { grabs(sebi, reach); if (!got) sebi.turn('Spine', 14 * duck, 0, 0); }
  if (got) { const head = a.spot('Neck').add(V(0, -.06, .02)), on = ss(1, 1.4, t); for (const [side, o] of [['Right', -1], ['Left', 1]] as const) sebi.arm(side, head.clone().add(sebi.way(o * .08, 0, 0)), sebi.at(o * .8, 1.3, .1), on, sebi.way(0, .1, 1), sebi.way(-o * .3, -1, 0)); }
  if (e) waits(g, 'hall', ...e.t, yawTo(e.t, e.x), t, a);
}
/** The fist through the door, the hand feeling about for them, the arm round their throat, and how it ends. Seconds of `Arm`. */
const GRAB = { through: .7, round: 1.35, tight: 1.62 } as const;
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
  const n = a.spot('Neck'), hz = s.neck.z + HOLE_Z, hy = s.neck.y + .03, out = ss(GRAB.through, GRAB.through + .1, u), film = HAND(max(0, u - GRAB.through)), arm = ROUND(max(0, u - GRAB.round));
  // Through it a fist, which opens and feels about: the hand that comes through the door in the film of 1968. Then past their neck and back round it: the
  // arm of the Navy's film. Where it ends is their throat: the palm across it, the fingers round the far side.
  const past = ss(GRAB.round - .05, GRAB.round + .1, u), straight = V(mix(mix(8.3, 8.98, out), n.x + arm.past + .06, past), mix(hy + .02 + film.up, n.y + arm.over, past), hz + .06 - film.side), at = V(n.x + THROAT.x, n.y + THROAT.y + .006 * sin(t * 14), n.z + THROAT.z);
  const hand = mixV(mixV(straight, at, seized).add(V(.12 * sin(seized * Math.PI), 0, 0)), V(8.55, hy, hz), free);
  if (u > GRAB.through - .05) sebi.arm('Right', hand, mixV(V(8.8, hy - .5, hz + .2), V(8.9, hy - .25, hz + .45), seized), 1, mixV(V(1, .1, -.1 - Math.tan(film.turn * RAD) * out), V(-.05, .02, -1), seized * (1 - free)), mixV(V(0, -1, 0), V(-1, .15, .05), seized * (1 - free)));
  // One hand on his wrist, one on his forearm, pulling at it.
  const wrist = sebi.spot('RightHand'), elbow = sebi.spot('RightLowerArm'), on = seized * (1 - ss(.1, .7, free)) * (dead ? 1 - ss(.45, 1.1, t) : ss(GRAB.tight - .1, GRAB.tight + .2, u)), tug = .01 * sin(t * 17);
  for (const side of ['Left', 'Right'] as const) a.lean(`HandGrip_${side[0]}`, Infinity, on * .75, new RegExp(`^${side}(Thumb|Index|Middle|Ring|Little)`));
  a.arm('Left', wrist.clone().add(V(.065 + tug, -.1, -.03)), a.at(.5, .7, .3), on, V(-.3, .9, .35), V(-1, -.2, .1)); a.arm('Right', mixV(wrist, elbow, .4).add(V(.1 + tug, -.09, .02)), a.at(-.65, .7, .25), on, V(-.3, .95, -.1), V(-1, 0, -.3));
}
/** From the kitchen's door to the fridge's side, metres. */
const SIDE = { x: .716, z: -1 } as const;
/** Their ways on foot: round the fridge's corner; out again to its front; from between his legs to its front. */
const IN = [[8.98, 6.2], [9.45, 6.02], [9.66, 5.6], [9.62, 5.22]], OUT = [[9.62, 5.22], [9.7, 5.85], [9.35, 6.36], [8.74, 6.5]], AWAY = [[9.8, 5.95], [9.4, 6.32], [8.74, 6.5]];
/** The crawl's own second it begins at, and how much faster they go than the man in the take. */
const CRAWL = { from: 0, speed: 1.75 } as const;
/** The hands on the floor and not in it: the film's man is longer in the arm. The palm flat, the elbow out to the side. */
function onFloor(b: Body) {
  for (const [side, o] of [['Left', 1], ['Right', -1]] as const) {
    const h = b.spot(side + 'Hand'), share = clamp((.16 - h.y) / .08), up = b.spot(side + 'UpperArm'); if (!share) continue;
    b.arm(side, V(h.x, .095, h.z), up.add(b.way(o * .6, .1, -.45)), share, b.way(-o * .15, .12, 1), V(0, -1, 0));
  }
}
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
  grabs(b, .8 * up);
}
/** Radians the fridge's door is open in a clip. */
const FRONT = { x: 9.207, z: 5.56, long: .79 } as const, WIDE = 110 * Math.PI / 180;
export const leafOf = (clip: string, t: number) => clip === 'Place' ? WIDE * (1 - ss(2.1, 2.6, t)) : clip === 'Bursts' || clip === 'Pull' ? WIDE * ss(3.12, 3.62, t) : 0;
/** Their hand at the leaf's edge wherever it is; back and arm are of somebody filmed pulling (Tugs), `k` seconds from the middle of it. */
function swings(a: Body, open: number, on: number, k: number) {
  if (on <= 0) return; const at = V(FRONT.x - FRONT.long * Math.cos(open), 1.12, FRONT.z + .05 + FRONT.long * sin(open));
  a.lean('Tugs', clamp(.9 - k, .3, 1.6), on * .5, /Chest|Shoulder/); a.arm('Right', at, a.at(-.5, .7, -.1), on, a.way(0, .1, 1), a.way(1, 0, .2)); a.look(at, .3 * on);
}
/** Its handle, their hand on it, and it is open; he turns; from there it is the fridge's own film (act5/fridge), whose second 1.4 the push begins at. */
function opens(s: Set, u: number, stood: () => void, him: () => void, near?: () => void) {
  const { a, f, sebi } = s, open = WIDE * ss(.12, .62, u), g = max(0, u - .2), film = (b: Body, late = 0, x = 0, z = 0) => { b.place('kitchen', 9.2 + x, 5.56 + z, 0); b.pose('FridgeSaved', g + late); };
  const pulls = () => { stood(); swings(a, open, ss(-.08, .08, u) * (1 - ss(.4, .55, u)), .35 - u); };
  over(a, ss(.5, .85, u), pulls, () => film(a));
  over(sebi, ss(.5, .85, u), () => { him(); const k = ss(.18, .72, u); if (k) { sebi.root.rotation.y += k * 156 * Math.PI / 180; sebi.root.updateMatrixWorld(true); } }, () => film(sebi));
  // The friend has been in the hall: in through the door, and beside them.
  const k = ss2(.35, 1.45, u); over(f, near ? ss(.55, 1.1, u) : ss(1.1, 1.5, u), near ?? (() => { const d = 2.1 * k; show(f, d < 1.6 ? 'hall' : 'kitchen', 6.55 + d, 6.3, 90); f.pose('Run', d / 4.6); }), () => { const by = beside(g); film(f, by.late, by.x, by.z); });
}
/** From beside the kitchen's door (the wall hides them until then) into its doorway, and no further: come, come. `down`: crouched, so that whoever is under the table sees his face and his hand
 *  between Sebi's legs; `done`: they are out, he makes room for them. */
function beckons(s: Set, t: number, down: number, done = 0) {
  const { f, a } = s, k = ss2(-.6, .1, t), d = 1.46 * k; show(f, 'hall', 7.75 + .45 * k - .45 * done, 7.55 - 1.39 * k, turnTo(162, 92, ss(-.2, .15, t)));
  over(f, ss(-.05, .3, t), () => f.pose('Walk', d / 2.4), () => { over(f, done, () => over(f, down, () => { f.pose('Beckon', .4 + (max(0, t) % 2.4)); f.turn('Spine', 14); }, () => { f.pose('Duck', 1); f.lean('Beckon', .4 + (max(0, t) % 2.4), 1, /Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Little/); f.turn('Spine', -4); f.turn('Neck', -22); f.turn('Head', -20); }), () => f.pose('Walk', .45 * (1 - done) / 2.4, { and: { clip: 'Idle01', t, share: ss(.6, 1, done) } })); }); f.look(a.spot('Head'), .8);
}
/** Second of the fridge's film at which it has come down and the picture goes on here (stage.ts, `over`). */
const FELL = 5.7;
export const SHOTS: Record<ClipName, (s: Set, t: number) => void> = {
  // Out of the kitchen, where they took it from under his hammer, and he behind them.
  Run(s, t) {
    const { a, f, g, sebi } = s, x = 9.9 - 2.6 * min(t, 1.15) - .76 * (1 - Math.exp(-max(0, t - 1.15) * 3.5)), z = mix(6.2, 5.66, ss(.5, 1.05, t)), go = mix(1.6, .72, ss(0, 1.9, t));
    show(a, 'hall', x, z, 268); a.pose('Run', (9.9 - x) / 4.6); carries(s.at.a, a, t);
    he(sebi, 'hall', x + go, mix(6.2, 5.7, ss(.8, 1.5, t)), 268, (11.5 - x - go) / 4.5, ss(.75, 1.9, t), a.spot('Neck').add(V(.12, -.05, 0)));
    waits(f, 'hall', ...WAITS.south, yawTo(WAITS.south, FIRST), t, a, true); waits(g, 'hall', ...WAITS.north, yawTo(WAITS.north, FIRST), t + 1, a, true);
  },
  Left(s, t) { first(s, L, t); }, Right(s, t) { first(s, R, t); }, MidL(s, t) { thinks(s, L, t); }, MidR(s, t) { thinks(s, R, t); }, OverL(s, t) { second(s, L, t); }, OverR(s, t) { second(s, R, t); },
  EndL(s, t) { ends(s, L, t); }, EndR(s, t) { ends(s, R, t); }, LastL(s, t) { third(s, L, t); }, LastR(s, t) { third(s, R, t); },
  BackL(s, t) { back(s, L.x, FIRST, L.t, L.him, L.ys, t); }, BackR(s, t) { back(s, R.x, FIRST, R.t, R.him, R.ys, t); }, BackEL(s, t) { back(s, L.mid, L.x, L.x, L.comes, L.t, t); }, BackER(s, t) { back(s, R.mid, R.x, R.x, R.comes, R.t, t); },
  Dodge(s, t) { dodging(s, t, false); }, Grabbed(s, t) { dodging(s, t, true); }, DodgeR(s, t) { dodging(s, t, false, R); }, GrabbedR(s, t) { dodging(s, t, true, R); },
  Place(s, sec) {
    // From where it was caught: half a second to the fridge.
    const comes = ss2(0, .5, sec), t = max(0, sec - .5);
    const { a, sebi } = s, into = ss(.3, .8, t), steps = ss2(1.3, 1.65, t); show(a, 'kitchen', mix(mix(PLACES.KITCHEN[0], 8.72, comes), 8.74, steps), mix(6.2, 6.5, steps), turnTo(turnTo(turnTo(265, 184, ss(.15, .5, sec)), 150, steps), 268, ss(2.3, 2.7, t))); const away = ss(1.5, 2, t); a.pose(t > 2.6 ? 'Scared' : 'Idle01', t);
    // Lifts it and sets it down before them: filmed with a box (Box). The hands have the last centimetres to this shelf.
    if (away < 1) over(a, 1 - away, () => a.pose('Idle01', t), () => a.pose('Box', 1.5 + min(t, 2) * 1.05));
    if (comes < 1) a.lean('Walk', .53 * comes / 2.32, 1 - Math.abs(2 * comes - 1), /Leg|Foot|Toes/);
    const c = between(a).lerp(V(...IN_FRIDGE), into), on = 1 - ss(1, 1.25, t); for (const [side, o] of [['Left', 1], ['Right', -1]] as const) a.arm(side, c.clone().add(a.way(o * .11, -.05, -.07)), a.at(o * .55, .9, .02), on, a.way(-o * .22, .12, 1), a.way(-o, 0, -.12));
    put(s.at.a, t < .95 ? c : V(...IN_FRIDGE), V(0, 1, 0), t < .95 ? a.way(0, 0, 1) : V(0, 0, 1));
    // Out of the leaf's way first; then by its edge, and shut.
    if (steps > 0 && steps < 1) a.lean('Walk', .5 * steps, 1 - Math.abs(2 * steps - 1), /Leg|Foot|Toes/); swings(a, leafOf('Place', sec), ss(1.4, 1.62, t) * (1 - ss(1.95, 2.15, t)), 1.75 - t);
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
    // (Both of his hands feel for them on the floor, as in his film: between his legs it is free. Only now that he is bent down does a friend come into the doorway.)
    beckons(s, t - 2.3, ss(2.25, 2.7, t));
  },
  Found(s, t) {
    const { a, sebi: b } = s; show(a, 'kitchen', 11.8, 6, 270); a.pose('Duck', 1); b.place('kitchen', 10.2 + .12 * ss(0, .8, t), 6, 90); b.pose('DoorBend', mix(stoops(2.9), 2.05, ss(0, .7, t))); wide(b);
    // (From the floor up into the picture: the filmed reach with both hands.)
    const k = ss(.15, .75, t); b.lean('DoorGrab', .2 + .8 * k, k, ARMS); b.look(V(11.2, .5, 6), .8 * k);
  },
  // Alone, between his legs, up, and to the fridge.
  Pull(s, t) {
    const { a, sebi: b } = s, off = ss(2.1, 2.5, t), stands = ss(2.1, 2.9, t), c = CRAWL.from + min(t, 2.5) * CRAWL.speed;
    const bends = () => { b.place('kitchen', 10.3, 5.95, 90); b.pose('DoorBend', min(3.4, 2.6 + min(t, 2.1) * .3)); wide(b); b.turn('Neck', 10 * sin(t * 2.4)); };
    const up = () => { b.place('kitchen', 10.3, 5.95, 90); b.pose('Idle01', t); };
    // (The film's man lies lower than these knees and feet can: as much higher as they need, evenly.)
    const under = (u: number) => { a.place('kitchen', 11.2, 5.95, 270); a.pose('CrawlUp', max(0, u)); return max(0, ...['Left', 'Right'].flatMap((o) => [.06 - a.spot(o + 'LowerLeg').y, .06 - a.spot(o + 'Foot').y])); };
    const crawls = () => { let up = 0; for (let i = -3; i <= 3; i++) up = max(up, under(c + i * .09) * (1 - Math.abs(i) * .2)); a.place('kitchen', 11.2, 5.95, 270, up); a.pose('CrawlUp', c); const low = 1 - ss(.85, 1.35, t); a.turn('Spine', 20 * low); a.turn('Head', 12 * low); onFloor(a); }; // (`low`: their head down as they go under him)
    over(b, stands, bends, up); over(a, off, crawls, () => runs(a, AWAY, ss2(2.2, 3, t), 'Run', 4.6, 0)); beckons(s, t + 2.4, 0, ss(2, 2.6, t)); // (up again: the camera is where his head was)
    if (t > 2.95) opens(s, t - 3, () => runs(a, AWAY, 1, 'Run', 4.6, 0), up, () => beckons(s, t + 2.4, 0, 1));
  },
  // It lies on him, open. They go to it, bend down over his legs, and out of it comes the thermostat, in both hands; and off they go with it.
  Takes(s, t) {
    const { a, f, sebi } = s, g = FELL + t, film = (b: Body, late = 0, x = 0, z = 0) => { b.place('kitchen', 9.2 + x, 5.56 + z, 0); b.pose('FridgeSaved', min(7.9, g + late)); }, box = inFridge(LIES), it = V(...box.at), yaw = 128;
    film(sebi);
    const goes = ss(.1, .75, t), stood = V(mix(9.07, 9.66, goes), 0, mix(6.19, 6.0, goes)), u = t - .55, off = ss(2.05, 2.35, t);
    const steps = () => { show(a, 'kitchen', stood.x, stood.z, mix(100, yaw, ss(.4, .8, t))); a.pose('Walk', .62 * goes / 2.32, { and: { clip: 'Idle01', t, share: ss(.8, 1, goes) } }); };
    // (Box: bent right down at its second 1, the hands close at 1.05, up again by 1.9.)
    const bends = () => { show(a, 'kitchen', stood.x, stood.z, yaw); a.pose('Box', clamp(.35 + u, .35, 1.95)); };
    const leaves = () => { const k = ss2(2.05, 2.9, t), way = new THREE.CatmullRomCurve3([V(9.66, 0, 6), V(9.3, 0, 6.22), V(8.7, 0, 6.2), V(7.9, 0, 6.2)], false, 'centripetal'), p = way.getPointAt(k), to = way.getTangentAt(k); show(a, p.x < 8.44 ? 'hall' : 'kitchen', p.x, p.z, turnTo(yaw, Math.atan2(to.x, to.z) / RAD, ss(2, 2.3, t))); a.pose('Run', way.getLength() * k / 4.6); carries(s.at.a, a, t); };
    if (t < .75) over(a, ss(0, .25, t), () => film(a), () => over(a, ss(.5, .75, t), steps, bends)); else over(a, off, bends, leaves);
    const TAKEN = 1.28, near = ss(.85, TAKEN, t) * (1 - off), lifted = ss(TAKEN, 1.75, t);
    if (t < 2.35) {
      // The filmed hands close on it where it lies, and it goes with them.
      const own = between(a), c = t < TAKEN ? it.clone() : it.clone().lerp(own, lifted), left = a.way(1, 0, 0);
      for (const [side, o] of [['Left', 1], ['Right', -1]] as const) a.arm(side, c.clone().addScaledVector(left, o * .11).add(V(0, t < TAKEN ? .02 : -.03, 0)), a.at(o * .6, .8, .1), near, a.way(-o * .1, -.5 * (1 - lifted), 1), a.way(-o, 0, 0));
      const was = new THREE.Quaternion(...box.turn), up = new THREE.Object3D(); put(up, c, a.way(0, 1, .2), a.way(0, -.2, 1));
      const to = s.at.a, end = to.quaternion.clone(), at = to.position.clone(); to.position.copy(c.lerp(at, off)); to.quaternion.copy(was.slerp(up.quaternion, lifted).slerp(end, off));
    }
    a.look(it, .5 * ss(.2, .6, t) * (1 - ss(1.5, 1.9, t)));
    // The friend comes back in to his feet, looks whether he moves, waves them on, and is out first.
    const k = ss2(1.75, 2.6, t), by = beside(g), comes = ss2(.2, .95, t), from = 8.28, x = mix(mix(from, 8.76, comes), 7.1, k);
    over(f, ss(0, .3, t), () => film(f, by.late, by.x, by.z), () => {
      show(f, x < 8.44 ? 'hall' : 'kitchen', x, 6.36, turnTo(100, 270, ss(1.65, 1.95, t)));
      if (t < 1.75) { f.pose('Walk', (8.76 - from) * comes / 2.32, { and: { clip: 'Idle01', t, share: ss(.75, 1, comes) } }); f.lean('Beckon', .4 + max(0, t - .8) * 1.3, ss(.8, 1.05, t) * (1 - ss(1.55, 1.75, t)), /Spine|Chest|Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Little/); f.turn('Spine', 7 * comes); }
      else f.pose('Idle01', t, { and: { clip: 'Run', t: 1.64 * k / 4.6, share: ss(0, .12, k) } });
      if (t < 1.9) f.look(mixV(V(9.6, .3, 5.8), a.spot('Head'), ss(.75, 1, t)), 1 - ss(1.6, 1.9, t));
    });
  },
  // Down the hall with it.
  Out(s, t) {
    const { a, f, sebi } = s; a.place('hall', 9.2, 5.56, 0); a.pose('FridgeOut', t); carries(s.at.a, a, t); f.place('hall', 8.86, 5.0, 0); f.pose('FridgeOut', t); sebi.place('kitchen', 9.2, 5.56, 0); sebi.pose('FridgeSaved', 7.9);
  },
};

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
