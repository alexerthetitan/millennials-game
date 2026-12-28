// M-165: the two of them on one timeline (seconds of the film, 0: his hand is on the ankle; metres, model space, both look along +z, down the hall).
// Filmed clips joined; the held ankle goes one given way, the leg and his arm reach to it. Bakes Ankle* for both.
import { figure, draw, sheet, type Fig } from './figure.ts'; import { drawnIn, GRIP, LIES } from '../../../shared/act5/ankle.ts'; import * as THREE from 'three'; import { writeFileSync, mkdirSync } from 'node:fs';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mixn = (a: number, b: number, u: number) => a + (b - a) * u;
/** Whom he has (`WHO`, else Alex). His own part is the same for all four: the ankle goes the same way, only the body on it is another. */
export const VICTIM = process.env.WHO ?? 'alex', A = await figure(VICTIM), S = await figure('sebi');
export type P = { q: Record<string, THREE.Quaternion>; h: THREE.Vector3 };
/** The fingers of the hand that keeps hold of the thermostat: only the clips of KEEP have them. */
export const FINGERS = /^Right(Index|Middle|Ring|Little|Thumb)/;
const names = (F: Fig) => Object.keys(F.rest).filter((b) => /^(Hips|Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes))$/.test(b));
const NA = { [A.who]: names(A), [S.who]: names(S) };
function take(F: Fig, clip: string, t: number, loop = false): P { F.reset(); F.play(clip, t, 1, undefined, loop); return { q: Object.fromEntries(NA[F.who].map((b) => [b, F.bones[b].quaternion.clone()])), h: F.bones.Hips.position.clone() }; }
const mix = (a: P, b: P, w: number, only?: RegExp): P => ({ q: Object.fromEntries(Object.keys(a.q).map((k) => [k, only && !only.test(k) ? a.q[k].clone() : a.q[k].clone().slerp(b.q[k], w)])), h: only ? a.h.clone() : a.h.clone().lerp(b.h, w) });
const spun = (p: P, axis: THREE.Vector3, by: number): P => ({ q: { ...p.q, Hips: Q().setFromAxisAngle(axis, by).multiply(p.q.Hips) }, h: p.h.clone() });
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const at = (p: P, h: THREE.Vector3): P => ({ q: p.q, h });
const put = (F: Fig, p: P) => { F.reset(); for (const b in p.q) F.bones[b].quaternion.copy(p.q[b]); F.bones.Hips.position.copy(p.h); F.root.updateMatrixWorld(true); };
const pos = (F: Fig, b: string) => F.bones[b].getWorldPosition(V());
/** The rest front of the pelvis, and which way the body lies: from the hips to the head. */
const heading = (F: Fig, p: P) => { put(F, p); const d = pos(F, 'Head').sub(pos(F, 'Hips')); return Math.atan2(d.x, d.z); };
const turnTo = (F: Fig, b: string, from: THREE.Vector3, to: THREE.Vector3) => { const bone = F.bones[b], w = bone.parent.getWorldQuaternion(Q()), t = Q().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()); bone.quaternion.premultiply(w.clone().invert().multiply(t).multiply(w)); bone.updateWorldMatrix(false, true); };
/** Two bones to a point; `pole`: the way the joint between them goes (else as it is), so much of it. Gives how much it is too short. */
export function reach(F: Fig, [u, l, e]: string[], goal: THREE.Vector3, w = 1, pole?: THREE.Vector3, turns = w) {
  if (w <= 0) return 0; const s = pos(F, u), k = pos(F, l), h = pos(F, e), to = h.clone().lerp(goal, w), a = s.distanceTo(k), b = k.distanceTo(h), d0 = s.distanceTo(to), d = clamp(d0, Math.abs(a - b) + .01, (a + b) * .992), way = to.clone().sub(s).normalize();
  const keep = F.bones[e].getWorldQuaternion(Q()), p = k.clone().sub(s), was = h.clone().sub(s).normalize(); p.addScaledVector(was, -p.dot(was)); if (p.length() < 1e-4) p.set(0, -1, 0); p.normalize().applyQuaternion(Q().setFromUnitVectors(was, way)); if (pole) p.lerp(pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), turns); p.addScaledVector(way, -p.dot(way)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), joint = s.clone().addScaledVector(way, x).addScaledVector(p, y), end = s.clone().addScaledVector(way, d);
  turnTo(F, u, k.sub(s), joint.clone().sub(s)); turnTo(F, l, pos(F, e).sub(pos(F, l)), end.sub(pos(F, l)));
  const bone = F.bones[e]; bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(keep)); bone.updateWorldMatrix(false, true); return Math.max(0, d0 - d); }
const read = (F: Fig, more: string[] = []): P => ({ q: Object.fromEntries([...NA[F.who], ...more].map((b) => [b, F.bones[b].quaternion.clone()])), h: F.bones.Hips.position.clone() });
const leg = (s: string) => [s + 'UpperLeg', s + 'LowerLeg', s + 'Foot'], arm = (s: string) => [s + 'UpperArm', s + 'LowerArm', s + 'Hand'];
// How fast the filmed sprint runs over the ground: the foot that is down goes back as fast.
const speed = (F: Fig) => { const L = F.clips.get('Sprint').len, all: { y: number; v: number }[] = []; for (let i = 0; i < 60; i++) for (const s of ['Left', 'Right']) { const t = i * L / 60; put(F, take(F, 'Sprint', t, true)); const a = pos(F, s + 'Toes'); put(F, take(F, 'Sprint', t + .01, true)); all.push({ y: a.y, v: (a.z - pos(F, s + 'Toes').z) / .01 }); } const low = Math.min(...all.map((x) => x.y)), v = all.filter((x) => x.y < low + .02).map((x) => x.v).sort((x, y) => x - y); return v[v.length >> 1]; };
export const LA = A.clips.get('Sprint').len, LS = S.clips.get('Sprint').len, VA = speed(A), VS = speed(S);
console.log('sprint', LA.toFixed(3), LS.toFixed(3), 'm/s', VA.toFixed(2), VS.toFixed(2), 'hips parent', A.bones.Hips.parent.getWorldQuaternion(Q()).toArray().map((v: number) => v.toFixed(2)).join());
export const LEG = (() => { A.reset(); A.root.updateMatrixWorld(true); return pos(A, 'RightUpperLeg').distanceTo(pos(A, 'RightLowerLeg')) + pos(A, 'RightLowerLeg').distanceTo(pos(A, 'RightFoot')); })();

/** Their hips' height as they run into it. */
const RUNS = (() => { A.reset(); A.root.updateMatrixWorld(true); return pos(A, 'Hips').y - .049; })();

/** Seconds: the hold on the floor begins, the choice is made, the kick, and what comes of it. */
export const T = { from: -.55, cut: .2, hold: 1, act: 3.2, kick: 4.3, strike: 5.1, end: 7.2 } as const;
export type Way = 'throw' | 'keep'; export type End = 'free' | 'drag';
export interface Route { way: Way; end: End; /** Seconds of the hold while they choose: both go on pulling, round and round (SWAY seconds). */ sway?: number }
export const SWAY = 1.7, HELD = 1.9;
/** 0 to 1 and back; `by`: seconds later. */
/** From the choice to the heel he pulls once more, slower. */
const swaying = (g: number, r: Route) => r.sway ?? (g > T.act - .1 && g < T.strike - .1 ? (g - T.act + .1) / (T.strike - T.act) * SWAY : undefined);
const pulls = (g: number, r: Route, by = 0) => { const t = swaying(g, r); return t === undefined ? 0 : (1 - Math.cos((t - by) * 2 * Math.PI / SWAY)) / 2 - (1 - Math.cos(-by * 2 * Math.PI / SWAY)) / 2; };
const twist = (F: Fig, b: string, by: number) => { const k = F.bones[b], u = k.parent.getWorldQuaternion(Q()); k.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(X, by)).multiply(u)); k.updateWorldMatrix(false, true); };
const ARM = (() => { S.reset(); S.root.updateMatrixWorld(true); return pos(S, 'RightUpperArm').distanceTo(pos(S, 'RightLowerArm')) + pos(S, 'RightLowerArm').distanceTo(pos(S, 'RightHand')); })();
/** The step he has been dragged, his hands' height, in the drag: read off his own clip. */
const HAUL = 1.45, STAND = 1.45;
/** How straight the held leg is as he lies; radians the foot is stretched there. */
const STRETCHED = .98, TIGHT = .992, TOES = .75;
/** The leg swings out to their right as they fall, metres: at a slant to it his arm can be nearly straight, elbow down, and the hand still comes across the shin. */
const SWINGS = .12;
/** The held ankle. */
export function ankle(g: number, r: Route): THREE.Vector3 {
  const down = sm(g / .4), p = V(SWINGS * (1 - sm(g / .45)), mixn(.2, .115, down), .3 * (1 - (1 - clamp(g / .55)) ** 2));
  // He pulls at it: in the hold twice, and slowly all the while the heel comes (nobody lies still while a press waits).
  for (const [t, by, long] of [[1.2, .1, .22], [1.65, .07, .22], [4.4, .1, .66]]) p.z -= by * sm((g - t) / long);
  p.z -= .045 * pulls(g, r);
  if (r.end === 'drag' && g > T.strike) { const e = g - T.strike; p.z -= .22 * sm((e - .3) / .3); p.y += .4 * sm((e - .75) / .9); p.z -= pulled(e); }
  return p;
}
/** Metres he has gone back in the haul, `e` seconds after the strike. */
const pulled = (e: number) => { const t = Math.max(0, e - STAND) * HAUL, c = take(S, 'Haul', Math.min(t, 7.7)).h, o = take(S, 'Haul', 0).h; return Math.max(0, o.z - c.z) + .12 * sm((e - 1.1) / .4); };

/** How far fingertips and elbows go to either side, the scene's metres: the hall is 1.36 m wide there. */
const WALLS = [VICTIM === 'alex' ? -.24 : -.21, .94] as const;
/** Metres from the middle of the hat to where a hand is clear of its brim. */
const BRIM = +(process.env.BRIM ?? .27);
/** Fingers and elbows out of the walls, and the hands off the face: the filmed man had room, and no thermostat to fall over. */
function tidy(face: number, brim = 0) {
  for (const s of ['Left', 'Right']) {
    const side = s === 'Left' ? 1 : -1, tips = ['Hand', 'MiddleDistal', 'IndexDistal', 'LittleDistal', 'ThumbDistal'].map((b) => pos(A, s + b)), by = V();
    const most = Math.max(...tips.map((t) => t.x)), least = Math.min(...tips.map((t) => t.x)); by.x = Math.min(0, WALLS[1] - most) + Math.max(0, WALLS[0] - least);
    if (face > 0) { const h = pos(A, 'Head').add(V(0, .1, .03).applyQuaternion(A.bones.Head.getWorldQuaternion(Q()))); let far = 0; const way = V(); for (const t of tips) { const d = t.clone().add(by).sub(h), gap = .2 - d.length(); if (gap > far) { far = gap; way.copy(d).setY(0).normalize(); } } way.x += side * .6; way.normalize(); by.addScaledVector(way, far * 1.6 * face); }
    if (by.length() > .0005) reach(A, arm(s), pos(A, s + 'Hand').add(by), 1);
    const el = pos(A, s + 'LowerArm').x, out = Math.max(0, el - WALLS[1], WALLS[0] - el); if (out > 0) reach(A, arm(s), pos(A, s + 'Hand'), 1, V(0, 1, -.3), sm(out / .2));
  }
  // Rada's hat is wider than his face: dragged, hands and forearms go round the brim, each on its own side.
  if (brim > 0) for (const s of ['Left', 'Right']) {
    const side = s === 'Left' ? 1 : -1, hat = pos(A, 'Head').add(V(0, .1, .02).applyQuaternion(A.bones.Head.getWorldQuaternion(Q()))), hand = pos(A, s + 'Hand'), el = pos(A, s + 'LowerArm'); let far = 0;
    for (const t of ['MiddleDistal', 'IndexDistal', 'LittleDistal', 'ThumbDistal', 'MiddleProximal', 'IndexProximal'].map((b) => pos(A, s + b)).concat(hand, hand.clone().lerp(el, .4))) { const z = Math.abs(t.z - hat.z); if (z < BRIM) far = Math.max(far, (Math.sqrt(BRIM * BRIM - z * z) - side * (t.x - hat.x)) * sm((BRIM - z) / .06)); }
    if (far > 0) reach(A, arm(s), hand.add(V(side * far * brim, 0, 0)), 1);
  }
}

/** 0 to 1: his right hand is on the thermostat: from the choice until the haul pulls him off it, or he gets up with it. */
const keeps = (g: number, r: Route) => r.way !== 'keep' ? 0 : sm((g - T.act) / .3) * (1 - (r.end === 'drag' ? sm((g - T.strike - .3) / .25) : sm((g - T.strike - .2) / .35)));
/** Palm on top of it, the fingers down over its far edge, the thumb round its inner end. */
function holds(g: number, w: number) {
  const k = drawnIn(g), x = V(Math.cos(LIES.turn), 0, -Math.sin(LIES.turn)), z = V(Math.sin(LIES.turn), 0, Math.cos(LIES.turn)), wrist = pos(A, 'RightHand'), knuckle = pos(A, 'RightMiddleProximal');
  // From above, open; it shuts as it is down.
  const goal = V(mixn(LIES.x, LIES.to.x, k), LIES.y + .09 * (1 - sm((g - T.act - .22) / .16)), mixn(LIES.z, LIES.to.z, k)).addScaledVector(x, -GRIP[0]).addScaledVector(z, -GRIP[2] - knuckle.distanceTo(wrist)).add(V(0, -GRIP[1]));
  const short = reach(A, arm('Right'), goal, w, V(-1, .5, -.3), .6 * w); if (process.env.SHORT && short > .002) console.log('short of the thermostat', g.toFixed(2), (short * 1000).toFixed(0), 'mm');
  const now = frameOf(A), to = new THREE.Matrix4().makeBasis(x, V(0, 1), z), hand = A.bones.RightHand, turned = Q().setFromRotationMatrix(to).multiply(Q().setFromRotationMatrix(now).invert());
  const own = hand.parent.getWorldQuaternion(Q()), is = hand.getWorldQuaternion(Q()); hand.quaternion.copy(own.invert().multiply(is.clone().slerp(turned.multiply(is), w))); hand.updateWorldMatrix(false, true);
  
}
/** The right hand's own axes: to the index finger, out of its back, along it. */
const frameOf = (F: Fig) => { const z = pos(F, 'RightMiddleProximal').sub(pos(F, 'RightHand')).normalize(), x = pos(F, 'RightIndexProximal').sub(pos(F, 'RightLittleProximal')); x.addScaledVector(z, -x.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z); };
/** How high the lowest corner of the thermostat in his hand is. */
function lowBox() {
  const f = frameOf(A), k = pos(A, 'RightMiddleProximal'); let low = 9;
  for (const x of [-.085, .085]) for (const y of [-.025, .025]) for (const z of [-.06, .06]) low = Math.min(low, V(GRIP[0] + x, GRIP[1] + y, GRIP[2] + z).applyMatrix4(f).add(k).y);
  return low;
}
/** The four fingers bend round that much of the grip. */
function shut(w: number) {
  const x = V().setFromMatrixColumn(frameOf(A), 0);
  for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const [j, by] of [['Proximal', .4], ['Intermediate', .6], ['Distal', .6]] as const) {
    const n = A.bones['Right' + f + j], u = n.parent.getWorldQuaternion(Q()); n.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(x, by * w)).multiply(u)); n.updateWorldMatrix(false, true); }
}
export function alex(g: number, r: Route): { p: P; low: 'lift' | 'free'; /** 0 to 1: how much of him a hand carries; it is put down on the floor. */ plant?: Record<'Left' | 'Right', number>; after: () => void } {
  const a = ankle(g, r), e = g - T.strike, free = r.end === 'free' && e > .1;
  let p: P, hold = sm(g / .06 + 1), sends = 0, low: 'lift' | 'free' = 'lift';
  const sprint = (t: number) => take(A, 'Sprint', .36 * LA / .433 + t, true);
  if (g <= 0) { p = sprint(g); put(A, p); const f = pos(A, 'RightFoot'); const o = take(A, 'Sprint', .36 * LA / .433, true); put(A, o); const f0 = pos(A, 'RightFoot'); p = at(p, p.h.clone().add(V(SWINGS - f0.x, 0, -f0.z + VA * g))); return { p, low: 'free', after() {} }; }
  // Falling: his upper body as filmed, pitched so that the held foot is where it is; the hips go round the ankle and down.
  const flop = (t: number) => { const q = take(A, 'Flop', t); return spun(q, Y, -heading(A, take(A, 'Flop', 2.2))); };
  const y = Math.max(.13, RUNS - .5 * 9 * g * g * .95), dz = Math.sqrt(Math.max(.05, (LEG * .97) ** 2 - (y - a.y) ** 2)), HX = .28;
  const fall = () => { const q = flop(mixn(1.42, 1.72, sm(g / .4))), pitch = -.75 * (1 - sm((g - .05) / .36)); return at(spun(q, X, pitch), V(HX, y, a.z + mixn(.38, dz, sm(g / .25)))); };
  const lie = (t: number) => { const q = take(A, 'Rise', t); return at(q, V(HX + q.h.x, .13 + Math.max(0, q.h.y - .06), a.z + LEG * STRETCHED + q.h.z)); };
  if (g < .42) { p = mix(sprint(g * .6), fall(), sm(g / .16)); p.h = fall().h; }
  else {
    const land = flop(mixn(1.72, 1.98, clamp((g - .42) / .3))); const down = at(land, V(HX, .13, a.z + LEG * STRETCHED));
    const up = .8 + .62 * sm((g - .85) / 1) - .16 * pulls(g, r, .25);
    p = mix(down, lie(up), sm((g - .55) / .45));
    // The choice: his right arm sends it along the floor to the door, or it draws it in under him (`after`).
    const u = g - T.act, on = sm(u / .3) * (1 - sm((u - .85) / .3));
    sends = on;
    if (on > 0 && r.way === 'throw') { const f = take(A, 'Frog', 2.95 + clamp((u - .1) / .55) * .75); p = mix(p, f, on, /^Right(Shoulder|UpperArm|LowerArm|Hand)/); }
    // The left leg is drawn up and kicks.
    const k = g - T.kick, bent = sm(k / .5); if (bent > 0) { const f = take(A, 'Frog', 1.25 + .1 * sm(k / .7) + Math.max(0, e) * 1.2); p = mix(p, f, bent * (free ? 1 - sm((e - .2) / .3) : r.end === 'drag' ? 1 - .75 * sm((e - .35) / .4) : 1), /^Left(UpperLeg|LowerLeg|Foot|Toes)/); }
    if (free) {
      const t = 1.42 + Math.max(0, e - .15) * 1.75, q = take(A, 'Rise', Math.min(t, 3.75)), z0 = a.z + LEG * STRETCHED, was = p; p = at(q, V(HX + q.h.x, .13 + Math.max(0, q.h.y - .06), z0 + q.h.z)); p = mix(was, p, sm((e - .1) / .25));
      const go = sm((e - 1.05) / .35), run = sprint(e - 1.1); p = mix(p, at(run, p.h.clone().setY(run.h.y)), go); p.h.z += VA * .85 * (Math.max(0, e - 1.05) ** 2 / (Math.max(0, e - 1.05) + .35)); hold *= 1 - sm((e - .1) / .4); if (go > 0) low = 'free';
    } else if (r.end === 'drag' && e > .2) {
      // On his belly after his own leg; the arms go on clawing ahead (the filmed man lay on a bench: his arms come up to the floor).
      const w = sm((e - .3) / .4), c = take(A, 'Frog', 5 + e * .8), l = lie(.95), d = Math.sqrt(Math.max(.2, (LEG * .985) ** 2 - (a.y - .13) ** 2)), b = mix(l, c, .85, /^(Left|Right)(Shoulder|UpperArm|LowerArm|Hand)/);
      p = mix(p, at(b, V(HX, .13, a.z + d)), w);
    }
  }
  // Held tight the leg stays as long as it is: his hips go with the ankle, whatever the film does there.
  const tight = sm((g - .6) / .4) * (e > 0 ? 1 - sm(e / .35) : 1);
  if (tight > 0) { put(A, p); const j = pos(A, 'RightUpperLeg'), y = j.y + .06 + .13 * sm((g - T.kick) / .4), z = a.z + Math.sqrt((LEG * TIGHT) ** 2 - (j.x - a.x) ** 2 - (y - a.y) ** 2); p = at(p, p.h.clone().add(V(0, 0, (z - j.z) * tight))); }
  const carries = sm((g - 1.1) / .4) * (1 - (e > 0 ? sm((e - .1) / .3) : 0));
  return { p, low, plant: { Left: carries, Right: carries * (1 - Math.max(sends, keeps(g, r))) }, after() {
    if (hold > 0 && g > 0) {
      // On his belly the knee goes out to the side: down, it would lift all of him off the floor. The foot is stretched, so the toes stay on it.
      const flat = sm((g - .3) / .3) * (1 - (r.end === 'drag' ? sm((e - .75) / .6) : 0)); const own = free ? leg('Right').map((b) => A.bones[b].quaternion.clone()) : undefined;
      reach(A, leg('Right'), a, own ? 1 : hold, V(-1, .2, 0), flat * (1 - .7 * sm((g - T.kick - .1) / .5) * (1 - sm(e / .4))));
      twist(A, 'RightFoot', TOES * flat * (own ? 1 : hold));
      // Let go, each joint goes over to the film by itself.
      own?.forEach((q, i) => { const { quaternion } = A.bones[leg('Right')[i]]; quaternion.copy(q.slerp(quaternion, hold)); }); A.root.updateMatrixWorld(true);
    }
    // The heel onto his hand; missed, short of it, on the floor.
    const s = sm((e + .14) / .2) * (1 - sm((e - .16) / .26)); if (s > 0) reach(A, leg('Left'), a.clone().add(r.end === 'free' ? V(.09, .13, -.06) : V(.16, 0, .58)), s);
    // Klax's shoe, pulled up as far as the film has it here, goes through his wide trouser leg.
    if (VICTIM === 'klax') { const f = A.bones.LeftFoot, by = f.quaternion.angleTo(A.rest.LeftFoot.q), most = +(process.env.FOOT ?? 45) / 57.3; if (by > most) { f.quaternion.slerp(A.rest.LeftFoot.q, 1 - most / by); f.updateWorldMatrix(false, true); } }
    // The filmed man threw his head back as he fell; so far no neck goes.
    const ease = .6 * sm((g - .08) / .12) * (1 - sm((g - .6) / .35)); if (ease > 0) { for (const b of ['Neck', 'Head']) A.bones[b].quaternion.slerp(A.rest[b].q, ease); A.root.updateMatrixWorld(true); }
    // Dragged on his belly, the hands stay beside him.
    if (r.end === 'drag' && e > .3) for (const s of ['Left', 'Right']) {
      const side = s === 'Left' ? 1 : -1, lo = pos(A, 'Hips'), hi = pos(A, 'UpperChest'), ax = hi.clone().sub(lo), len = ax.length(); ax.divideScalar(len); let far = 0;
      for (const b of ['Hand', 'MiddleDistal', 'ThumbDistal']) { const d = pos(A, s + b).sub(lo), al = d.dot(ax); d.addScaledVector(ax, -al); far = Math.max(far, (.3 - side * d.x) * (1 - sm((al - len + .1) / .3))); }
      if (far > 0) reach(A, arm(s), pos(A, s + 'Hand').add(V(side * Math.min(far, .3) * sm((e - .3) / .4), 0, 0)), 1);
    }
    // Kept: his right hand round the thermostat, in with it, and there it stays (its way: statAt in shared/act5/ankle.ts).
    const has = keeps(g, r); if (has > 0) holds(g, has);
    // Hauled off it, his hands come down beside it. Carried, the fingers stay shut.
    if (r.way === 'keep') { const by = r.end === 'drag' ? -.07 * sm((e - .4) / .2) * (1 - sm((e - 1.6) / .4)) : 0; if (by) { reach(A, arm('Right'), pos(A, 'RightHand').add(V(by, 0, 0)), 1); reach(A, arm('Left'), pos(A, 'LeftHand').add(V(-by, 0, 0)), 1); } shut(sm((g - T.act - .16) / .12) * (r.end === 'drag' ? has : 1));
      if (free) { const under = .004 - lowBox(); if (under > 0) reach(A, arm('Right'), pos(A, 'RightHand').add(V(0, under, 0)), 1); } }

    if (g > 0) tidy(Math.max(sm((g - .1) / .15) * (1 - sm((g - 1) / .4)), r.end === 'drag' ? sm((e - .5) / .5) : 0), VICTIM === 'rada' && r.end === 'drag' ? sm((e - .3) / .4) : 0);
  } };
}
/** Metres his free hand is to his left of his hips while he hauls. */
const OUT = +(process.env.OUT_X ?? .44);
/** His wrist beside the ankle: he reaches across from the inner side, the palm on the back of it, the fingers over the outer edge, the thumb inside. */
const E = (k: string, v: number) => +(process.env[k] ?? v);
export const WRIST = V(E('WX', .088), E('WY', .078), E('WZ', .008)), SIDE = E('SIDE', .5), DIST = E('DIST', .395);
/** His right arm's bones turned about their own length as the game's grip turns them (characters/clasp.ts: 104 degrees and none), so much of the way:
 *  else the arm rolls right round wherever the one goes over into the other. */
function rolls(w: number) {
  const about = (b: string, next: string, to: number) => {
    const bone = S.bones[b], axis = S.bones[next].position.clone().normalize(), q = S.rest[b].q.clone().invert().multiply(bone.quaternion), is = 2 * Math.atan2(V(q.x, q.y, q.z).dot(axis), q.w), by = Math.atan2(Math.sin(to - is), Math.cos(to - is));
    bone.quaternion.multiply(Q().setFromAxisAngle(axis, by * w)); bone.updateWorldMatrix(false, true); };
  const [u, l, h] = arm('Right'), hand = S.bones[h].getWorldQuaternion(Q()), way = pos(S, h).sub(pos(S, l));
  about(u, l, 104 / 57.3); turnTo(S, l, pos(S, h).sub(pos(S, l)), way); about(l, h, 0);
  const bone = S.bones[h]; bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(hand)); S.root.updateMatrixWorld(true);
}
/** His hand on the wrist as the grip has it. */
const GRIPS = new THREE.Quaternion(0, -.552, -.207, .808).normalize();
/** His elbow, as elbowAt in shared/act5/ankle.ts has it: down as he lies and reaches (up or inward it looks broken: Xer, 27 Dec), out to his right as he stands. */
const DOWN = V(E('PX', -.35), E('PY', -1), E('PZ', -.15));
export function sebi(g: number, r: Route): { p: P; low: 'lift' | 'free'; after: () => void } {
  const a = ankle(g, r), w = a.clone().add(WRIST), e = g - T.strike, free = r.end === 'free' && e > .1, LEAPS = .36, RATE = 1.35, FROM = .18, off = -.12 - (LEAPS - FROM) / RATE, KEEPS = 4.4, FLY = 5;
  const leapAt = (t: number) => take(S, 'Leap', t); put(S, leapAt(LEAPS)); const s0 = pos(S, 'RightUpperArm'), base = V(SIDE - s0.x, 0, -.96 - s0.z), back = (at: number) => KEEPS * Math.min(0, at + .12);
  const leapNow = (at: number) => { const l = leapAt(FROM + (at - off) * RATE); return at === at ? { q: l.q, h: l.h.clone().add(V(base.x, 0, base.z + back(at))) } : l; };
  // His arm goes out for it while he still runs.
  const comes = () => { reach(S, arm('Right'), ankle(0, r).add(WRIST), .5 * sm((g + .52) / .42), DOWN, sm((g + .52) / .42)); rolls(sm((g + .52) / .42)); };
  if (g < off + .1) { const from = leapNow(off).h, q = take(S, 'Sprint', (g - off) + .1, true), run = at(q, V(from.x, q.h.y, from.z + (g - off) * VS)); return { p: g < off ? run : mix(run, leapNow(g), sm((g - off) / .1)), low: 'free', after() { if (g > -.52) comes(); } }; }
  // Down on his chest behind them, a little to his right, the left arm under him.
  const YAW = E('YAW', -.12), prone = (t: number, dist: number) => { const q = spun(take(S, 'Rise', t), Y, YAW); put(S, at(q, V(0, .14 + Math.max(0, q.h.y - .06), 0))); const s = pos(S, 'RightUpperArm'); return at(q, V(SIDE - s.x, .14 + Math.max(0, q.h.y - .06), w.z - dist - s.z)); };
  let p: P, share = 1, low: 'lift' | 'free' = 'lift', elbow = DOWN;
  // Off his feet with the arm out before him, down on his chest as he has them.
  const air = g + .12, fly = air < 0 ? leapNow(g) : (() => { const l = leapAt(LEAPS + .06 * sm(air / .2)); return at(l, leapAt(LEAPS).h.add(V(base.x, 0, base.z))); })();
  const crawl = 1 + .42 * sm((g - .9) / .95) - .14 * pulls(g, r, -.1)
    // Kicked off, he lies there and breathes, and comes up a little after them.
    + (free ? .16 * sm((e - .3) / 1.6) - .07 * (1 - Math.cos((e - .1) * 2 * Math.PI / 1.1)) : 0);
  if (air <= 0) return { p: fly, low: 'free', after: comes };
  { const lies = prone(crawl, DIST), u = sm(air / .34), tall = Math.max(lies.h.y, fly.h.y + .3 * air - 4.7 * air * air), z = mixn(fly.h.z + FLY * air, lies.h.z, sm(air / .3)); p = mix(fly, lies, u); p.h.y = tall; p.h.z = z; if (air < .36) low = 'free'; share = .5 + .5 * sm(air / .1); }
  if (free) { share = 1 - sm((e - .1) / .12); }
  if (r.end === 'drag' && e > .2) {
    // Up on his feet with the ankle in his hand, and backwards with it.
    const t = crawl + (3.35 - crawl) * sm((e - .2) / 1.3), q = prone(Math.min(t, 3.35), DIST - .045 * sm((e - .3) / .45)), up = sm((e - .75) / .75), c = take(S, 'Haul', Math.max(0, e - STAND) * HAUL), o = take(S, 'Haul', 0);
    put(S, c); let bow = 0; for (; bow < 1 && pos(S, 'RightUpperArm').y - w.y > E('HIGH', .42); bow += .04) for (const b of ['Spine', 'Chest', 'UpperChest']) { const k = S.bones[b], u = k.parent.getWorldQuaternion(Q()); k.quaternion.premultiply(u.clone().invert().multiply(Q().setFromAxisAngle(X, .04 / 3)).multiply(u)); k.updateWorldMatrix(false, true); }
    c.q = read(S).q; const s = pos(S, 'RightUpperArm'), stand = at(c, V(w.x + E('SIDE2', .27) - WRIST.x - (s.x - c.h.x), c.h.y, w.z - E('BACK', 0) - (s.z - c.h.z)));
    p = mix(q, stand, up); elbow = DOWN.clone().lerp(V(-1), sm((g - 5.7) / .5)); if (up > .5) low = 'free';
  }
  return { p, low, after() {
    if (r.end === 'drag' && e > .2) for (let k = 0; k < 40 && pos(S, 'RightUpperArm').distanceTo(w) > ARM * mixn(1.2, .97, sm((e - .7) / .3)); k++) for (const b of ['Spine', 'Chest', 'UpperChest']) twist(S, b, .012);
    if (share > 0 && !free) { reach(S, arm('Right'), w, share, elbow, 1); rolls(1); S.bones.RightHand.quaternion.slerp(GRIPS, sm((g + .1) / .15)); S.root.updateMatrixWorld(true); }
    // Bent over and hauling, the free arm hangs clear of his belly: the film's man stood straighter.
    if (r.end === 'drag' && e > .3) {
      const lo = pos(S, 'Hips'), hi = pos(S, 'UpperChest'), ax = hi.clone().sub(lo), len = ax.length(); ax.divideScalar(len); let far = 0; const way = V(), hand = pos(S, 'LeftHand'), el = pos(S, 'LeftLowerArm');
      for (const [t, wide] of [[pos(S, 'LeftMiddleDistal'), .24], [hand, .25], [hand.clone().lerp(el, .5), .25]] as const) { const d = t.clone().sub(lo), al = clamp(d.dot(ax), 0, len); d.addScaledVector(ax, -al); const gap = wide - d.length(); if (gap > far) { far = gap; way.copy(d).normalize(); } }
      // Out to his left for balance, never before his own shorts (a still of it, over somebody on the floor, reads as something else).
      // The whole filmed arm swings out from the shoulder: elbow and wrist stay as they were.
      const out = Math.max(0, lo.x + OUT - hand.x) * sm((e - .25) / .4), from = pos(S, 'LeftUpperArm');
      if (out > .001) { turnTo(S, 'LeftUpperArm', hand.clone().sub(from), hand.clone().add(V(out, .2 * out, 0)).sub(from)); return; }
      if (far > 0) { way.x += .7; way.normalize(); reach(S, arm('Left'), hand.addScaledVector(way, far * 1.4 * sm((e - .3) / .4)), 1, V(1, .1, -.2), .4 * sm((e - .3) / .6)); }
    }
    // Hit: the hand flies open and off to his right, the arm nearly straight, then he lies there with it.
    // By way of the hold: from the film's own bent arm straight to there the forearm would turn right round.
    if (free) {
      const off = sm((e - .1) / .2);
      reach(S, arm('Right'), w, 1, elbow, 1); reach(S, arm('Right'), w.clone().add(V(-.06 * off, .05 * Math.sin(Math.PI * off) - .1 * off, -.13 * off - .13 * sm((e - .15) / .3))), 1, elbow.clone().add(V(0, .4 * off, -.4 * off)), 1); rolls(1);
      S.bones.RightHand.quaternion.copy(GRIPS).slerp(S.rest.RightHand.q, .6 * off); S.root.updateMatrixWorld(true);
    }
  } };
}
const ARMS = /Arm|Hand|Thumb|Index|Middle|Ring|Little/, lists = new Map<any, { own: number[]; Left: number[]; Right: number[] }>();
/** Radians the two are turned in the hall, so that both fit beside each other. */
export const SLANT = 0 * Math.PI / 180;
function bend(F: Fig, p: P): P { const u = Math.max(0, -p.h.z - .4), t = Math.tan(SLANT); if (!u) return p; const q = spun(p, Y, -SLANT * u / (u + .5)); q.h.x += t * u * u / (u + .3) - (F === S ? .36 * sm(u / 1.6) : 0); return q; }
const lowest = (F: Fig) => { F.settle(); F.skin(); const lo = { own: 9, Left: 9, Right: 9 }; for (const q of F.parts) { let l = lists.get(q); if (!l) { l = { own: [], Left: [], Right: [] }; q.dom.forEach((d: string, i: number) => (!ARMS.test(d) ? l!.own : /UpperArm/.test(d) ? [] : d.startsWith('Left') ? l!.Left : l!.Right).push(i)); lists.set(q, l); } for (const k of ['own', 'Left', 'Right'] as const) for (const i of l[k]) lo[k] = Math.min(lo[k], q.out[i * 3 + 1]); } return lo; };
/** Poses, puts it on the floor (`by` given: so much), and the hands that would be in it on it. */
export function stand(F: Fig, it: ReturnType<typeof alex>, by?: number, up?: Record<string, number>) {
  it.p = bend(F, it.p);
  const h = it.p.h.clone(), pose = (y: number) => { it.p.h = h.clone().setY(h.y + y); put(F, it.p); it.after(); }; let y = by ?? 0; pose(y);
  if (by === undefined) for (let k = 0; k < 2; k++) { const lo = lowest(F).own; y -= it.low === 'lift' ? lo - .002 : Math.min(0, lo); pose(y); }
  const lifts: Record<string, number> = {}; const lo = up ? undefined : lowest(F);
  for (const s of ['Left', 'Right'] as const) { const d = up ? up[s] : lo![s] < .003 ? .003 - lo![s] : (.003 - lo![s]) * (it.plant?.[s] ?? 0); lifts[s] = d; if (Math.abs(d) > .001 && !(F === S && s === 'Right')) reach(F, arm(s), pos(F, s + 'Hand').add(V(0, d, 0)), 1); }
  return { y, lifts }; }
/** Every frame of a body from `a` to `b`, on the floor. */
export function bake(F: Fig, who: typeof alex, a: number, b: number, r: Route, fps = 30) {
  const more = F === A && r.way === 'keep' ? Object.keys(F.rest).filter((b) => FINGERS.test(b)) : [], n = Math.round((b - a) * fps) + 1, got = Array.from({ length: n }, (_, i) => stand(F, who(a + i / fps, r)));
  const soft = (f: (x: typeof got[0]) => number, i: number) => { let s = 0, w = 0; for (let k = -3; k <= 3; k++) { const v = f(got[clamp(i + k, 0, n - 1)]), g = Math.exp(-k * k / 4); s += v * g; w += g; } return s / w; };
  return got.map((_, i) => { stand(F, who(a + i / fps, r), soft((x) => x.y, i), { Left: soft((x) => x.lifts.Left, i), Right: soft((x) => x.lifts.Right, i) }); return { t: a + i / fps, p: read(F, more) }; });
}
if (import.meta.main) {
  const r: Route = { way: (process.env.WAY ?? 'throw') as Way, end: (process.env.END ?? 'free') as End }, from = +(process.env.A ?? T.from), to = +(process.env.B ?? 1), cols = +(process.env.COLS ?? 6), step = +(process.env.STEP ?? .1), W = 300, H = 190, pics: Uint8Array[] = [];
  const n = Math.round((to - from) / step) + 1, side = (process.env.VIEW ?? 'side');
  for (let i = 0; i < n; i++) { const g = from + i * step, a = ankle(Math.max(0, g), r); 
    for (const [F, f] of [[A, alex], [S, sebi]] as const) { stand(F, f(g, r)); lowest(F); }
    const two = { who: 'both', parts: [...A.parts, ...S.parts] } as any, m = V(a.x, .45, a.z + (g < .3 ? -.1 : .1)); const eye = side === 'side' ? V(m.x + 5, 1, m.z) : side === 'top' ? V(m.x + .01, 5.5, m.z) : side === 'close' ? V(a.x + .5, .55, a.z + .35) : V(m.x, .5, m.z + 3.4);
    pics.push(draw(two, W, H, eye, side === 'close' ? a : m, side === 'close' ? 40 : 30)); const wr = pos(S, 'RightHand'), an = pos(A, 'RightFoot');
    console.log(g.toFixed(2), 'ankle', an.toArray().map((v: number) => v.toFixed(2)).join(), 'off', an.distanceTo(a).toFixed(3), 'wrist off', wr.distanceTo(a.clone().add(WRIST)).toFixed(3)); }
  sheet(import.meta.dirname + `/../../../logs/m165/out/${process.env.OUT ?? 'scene'}.jpg`, pics, W, H, cols);
}
