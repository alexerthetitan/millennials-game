// M-169: the two of them at the open fridge door, on one clock (seconds of the film) and in the flat's own metres. Filmed clips joined
// (films.mjs); what is worked out here: where they stand, that their palms lie on the door as it moves, that a foot that is down stays there.
// How the fridge itself goes: fall.ts, the same file the game draws it by.
import { figure, draw, sheet, type Fig } from './figure.ts'; import * as THREE from 'three';
import { FILM, HINGE, LEAF, leafAt, tiltAt, toRoom, type End } from '../../../shared/act5/fridge/fall.ts';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Y = V(0, 1);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, mixn = (a: number, b: number, u: number) => a + (b - a) * u;
/** Who is chased (WHO=rada: her). */
export const WHO = (process.env.WHO ?? 'alex') as 'alex' | 'klax' | 'marica' | 'rada';
export const A = await figure(WHO), S = await figure('sebi');
export type P = { q: Record<string, THREE.Quaternion>; h: THREE.Vector3 };
const names = (F: Fig) => Object.keys(F.rest).filter((b) => /^(Hips|Spine|Chest|UpperChest|Neck|Head|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes|(Index|Middle|Ring|Little|Thumb)\w+))$/.test(b));
const NA = { [WHO]: names(A), sebi: names(S) } as Record<string, string[]>;
export const read = (F: Fig): P => ({ q: Object.fromEntries(NA[F.who].map((b) => [b, F.bones[b].quaternion.clone()])), h: F.bones.Hips.position.clone() });
const put = (F: Fig, p: P) => { F.reset(); for (const b in p.q) F.bones[b].quaternion.copy(p.q[b]); F.bones.Hips.position.copy(p.h); F.root.updateMatrixWorld(true); };
const FINGERS = /Index|Middle|Ring|Little|Thumb/;
/** Their fingers loose, whatever the take says of them. */
const take = (F: Fig, clip: string, t: number, loop = false): P => { F.reset(); F.play('HandsRelaxed', 0, 1, FINGERS); F.play(clip, t, 1, undefined, loop); return read(F); };
const mix = (a: P, b: P, w: number): P => w <= 0 ? a : w >= 1 ? b : ({ q: Object.fromEntries(Object.keys(a.q).map((k) => [k, a.q[k].clone().slerp(b.q[k], w)])), h: a.h.clone().lerp(b.h, w) });
const pos = (F: Fig, b: string) => F.bones[b].getWorldPosition(V());
/** Turned about the upright through the origin, then moved. */
const moved = (p: P, yaw: number, x = 0, z = 0): P => { const r = Q().setFromAxisAngle(Y, yaw); return { q: { ...p.q, Hips: r.clone().multiply(p.q.Hips) }, h: p.h.clone().applyQuaternion(r).add(V(x, 0, z)) }; };
/** The turn that has a take look along (x, z): `back`: it was filmed looking along -z. */
const look = (x: number, z: number, back = false) => back ? Math.atan2(-x, -z) : Math.atan2(x, z);
const turnTo = (F: Fig, b: string, from: THREE.Vector3, to: THREE.Vector3) => { const bone = F.bones[b], w = bone.parent.getWorldQuaternion(Q()), t = Q().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()); bone.quaternion.premultiply(w.clone().invert().multiply(t).multiply(w)); bone.updateWorldMatrix(false, true); };
/** Two bones to a point, the joint between them stays on its side; the end keeps its own turn. Gives how much it is too short. */
export function reach(F: Fig, [u, l, e]: string[], goal: THREE.Vector3, w = 1) {
  if (w <= 0) return 0; const s = pos(F, u), k = pos(F, l), h = pos(F, e), to = h.clone().lerp(goal, w), a = s.distanceTo(k), b = k.distanceTo(h), d0 = s.distanceTo(to), d = clamp(d0, Math.abs(a - b) + .01, (a + b) * .995), way = to.clone().sub(s).normalize();
  const keep = F.bones[e].getWorldQuaternion(Q()), p = k.clone().sub(s), was = h.clone().sub(s).normalize(); p.addScaledVector(was, -p.dot(was)); if (p.length() < 1e-4) p.set(0, -1, 0); p.normalize().applyQuaternion(Q().setFromUnitVectors(was, way)); p.addScaledVector(way, -p.dot(way)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), joint = s.clone().addScaledVector(way, x).addScaledVector(p, y), end = s.clone().addScaledVector(way, d);
  turnTo(F, u, k.sub(s), joint.clone().sub(s)); turnTo(F, l, pos(F, e).sub(pos(F, l)), end.sub(pos(F, l)));
  const bone = F.bones[e]; bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(keep)); bone.updateWorldMatrix(false, true); return Math.max(0, d0 - d); }
const leg = (s: string) => [s + 'UpperLeg', s + 'LowerLeg', s + 'Foot'], arm = (s: string) => [s + 'UpperArm', s + 'LowerArm', s + 'Hand'];
export const SIDES = ['Left', 'Right'] as const; type Side = typeof SIDES[number];

// ── Where the palms go: metres along the door from its hinge, and height; Alex on its inner side, Sebi on its outer one. ──
/** The taller ones push higher up, or their wrists would be bent back too far. */
const HIGHER = { alex: 0, klax: 0, marica: .12, rada: .16 }[WHO];
const REACH = 9.05, SLIDE = .12;
const PALMS: Record<string, Record<Side, [number, number]>> = { [WHO]: { Left: [.25, 1.36 + HIGHER], Right: [.56, 1.34 + HIGHER] }, sebi: { Left: [.55, 1.45], Right: [.24, 1.47] } };
const face = (F: Fig) => F === A ? -LEAF.inner : LEAF.outer;
/** The door's plane as that one feels it: a point on it, the way out of it towards them, and up along it. */
export function plate(F: Fig, s: Side, g: number, end: End) {
  const a = leafAt(g, end), t = tiltAt(g, end), [l, high] = PALMS[F.who][s], /* As it goes over their palms slide down it, or it would take them along. */ y = high - (F === A && HIGHER && end === 'saved' ? SLIDE * sm(t / .2) : 0), n = V(-Math.sin(a), 0, -Math.cos(a)), out = face(F), sign = F === A ? 1 : -1;
  const p = V(HINGE.x - Math.cos(a) * l - n.x * out, y, HINGE.z + Math.sin(a) * l - n.z * out), at = toRoom(p, t);
  return { at: V(at.x, at.y, at.z), n: V(...Object.values(toRoom({ x: p.x + n.x, y: p.y, z: p.z + n.z }, t)) as [number, number, number]).sub(V(at.x, at.y, at.z)).multiplyScalar(sign), up: V(...Object.values(toRoom({ x: p.x, y: p.y + 1, z: p.z }, t)) as [number, number, number]).sub(V(at.x, at.y, at.z)) };
}
// The palm of each hand on the model as it was bound (arms out, palms down): its skin, and how far that is from the wrist.
const PALM = new Map<string, { list: Uint32Array[]; tips: Uint32Array[]; bind: THREE.Quaternion }>();
for (const F of [A, S]) { F.reset(); F.root.updateMatrixWorld(true); for (const s of SIDES) { const inv = new Map<string, THREE.Matrix4>(); for (const m of F.meshes) m.skeleton.bones.forEach((b: any, i: number) => inv.set(b.name, m.skeleton.boneInverses[i]));
  PALM.set(F.who + s, { bind: Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(inv.get(s + 'Hand')!.clone().invert())), list: F.parts.map((q) => Uint32Array.from(q.dom.flatMap((d: string, i: number) => d === s + 'Hand' ? [i] : []))), tips: F.parts.map((q) => Uint32Array.from(q.dom.flatMap((d: string, i: number) => new RegExp('^' + s + '(Index|Middle|Ring|Little)').test(d) ? [i] : []))) }); } }
/** How near the skin of the palm and of the fingers comes to the door (metres, below 0: in it). */
export function gap(F: Fig, s: Side, on: ReturnType<typeof plate>) { const { list, tips } = PALM.get(F.who + s)!, d = { palm: 9, tips: 9 }; for (const [k, l] of [['palm', list], ['tips', tips]] as const) { F.skin(l); F.parts.forEach((q, i) => { for (const v of l[i]) d[k] = Math.min(d[k], (q.out[v * 3] - on.at.x) * on.n.x + (q.out[v * 3 + 1] - on.at.y) * on.n.y + (q.out[v * 3 + 2] - on.at.z) * on.n.z); }); } return d; }
const FLAT = process.env.FLAT ?? 'Open', OFF = new Map<string, number>();
/** The palm flat on the door, the fingers as filmed but in its plane. */
function lay(F: Fig, s: Side, g: number, end: End, w: number) {
  if (w <= 0) return; const on = plate(F, s, g, end), hand = F.bones[s + 'Hand'], { bind } = PALM.get(F.who + s)!;
  const now = hand.getWorldQuaternion(Q()).multiply(bind.clone().invert()), fingers = V(s === 'Left' ? 1 : -1).applyQuaternion(now); fingers.addScaledVector(on.n, -fingers.dot(on.n)); fingers.lerp(on.up.clone().multiplyScalar(fingers.length() + .4), .5).normalize();
  // Rest: palm down, fingers out to the side.
  const palm = on.n.clone().negate(), m = new THREE.Matrix4().makeBasis(fingers.clone().multiplyScalar(s === 'Left' ? 1 : -1), palm.clone().negate(), V().crossVectors(fingers.clone().multiplyScalar(s === 'Left' ? 1 : -1), palm.clone().negate()));
  const want = Q().setFromRotationMatrix(m).multiply(bind), to = hand.getWorldQuaternion(Q()).slerp(want, w); hand.quaternion.copy(hand.parent.getWorldQuaternion(Q()).invert().multiply(to)); hand.updateWorldMatrix(false, true);
  F.play(`Hand${FLAT}_${s[0]}`, 9, w, new RegExp(`^${s}(Index|Middle|Ring|Little|Thumb)`)); F.root.updateMatrixWorld(true);
  const key = F.who + s, back = fingers.clone().multiplyScalar(-.085); let off = OFF.get(key) ?? .04;
  for (let i = 0; i < 2; i++) { reach(F, arm(s), on.at.clone().add(back).addScaledVector(on.n, off), w); 
    // On its way there or off: never through it.
    if (w < 1) { if (end === 'saved' && g > FILM.hold) break; const d = gap(F, s, on), deep = Math.min(d.palm, d.tips); if (deep < .002) reach(F, arm(s), pos(F, s + 'Hand').addScaledVector(on.n, .003 - deep)); continue; }
    const d = gap(F, s, on); off -= Math.min(d.palm, d.tips) + .001; OFF.set(key, off); }
}

// ── The two of them ──
const HOLD = FILM.hold, meanHands = (F: Fig, p: P) => { put(F, p); return pos(F, 'LeftHand').add(pos(F, 'RightHand')).multiplyScalar(.5); };
interface Body { p: P; /** 0 to 1: how much of each palm is on the door. */ on: number; /** What they look at. */ eyes?: { at: THREE.Vector3; w: number }; /** The feet are on their own (in the air, lying, running). */ free: number; after?: () => void; /** These hands stay on their side of the door. */ clear?: readonly Side[] }
/** So far do the hands of the filmed push stand in the door, and the body behind them. */
function pushing(F: Fig, g: number, end: End, t: number, extra = 0): P {
  const l = plate(F, 'Left', g, end), r = plate(F, 'Right', g, end), at = l.at.clone().add(r.at).multiplyScalar(.5), n = l.n.clone().setY(0).normalize(), p = take(F, 'HighA', t), c = meanHands(F, take(F, 'HighA', Math.max(2.5, t))), yaw = look(-n.x, -n.z, true) + extra;
  const q = moved({ q: p.q, h: p.h.clone().sub(V(c.x, 0, c.z)) }, yaw, at.x + n.x * .05, at.z + n.z * .05); return q; }
const X0 = 8.8, Z0 = 6.08, WALL = 8.62;
export function alex(g: number, end: End): Body {
  const t = 3 + clamp(g - HOLD, 0, 9) * 1.1, idle = moved(take(A, 'Idle01', 1 + g), look(.35, -.94), X0, Z0), on = sm((g - HOLD + .28) / .26);
  // They look at what is in the fridge, and then at the door. (Alex's own way of standing has him do it.)
  const looks = { at: V(8.8, 1.3, 5.3).lerp(HIS, sm((g - HOLD + .3) / .6)), w: .8 };
  if (g < HOLD - .3) return { p: idle, on: 0, free: 0, ...WHO === 'alex' ? {} : { eyes: looks } };
  const push = pushing(A, g, end, t), back = (p: P) => { p.h.x = Math.max(p.h.x, 8.76); /* (The tall ones reach after it, or they would go down on a knee.) */ if (HIGHER && end === 'saved' && p.h.x > REACH) p.h.x = REACH + (p.h.x - REACH) * .3; return p; };
  const over = FILM.lets[end], p = mix(idle, back(push), sm((g - HOLD + .3) / .36));
  if (g < over) return { p, on, free: 0, eyes: WHO === 'alex' || g > HOLD + .3 ? { at: HIS, w: .85 * sm((g - HOLD) / .4) } : looks };
  const e = g - over;
  if (end === 'saved') { const last = back(pushing(A, over, end, t)), c = take(A, 'HighA', 11 + e * 1.35), c0 = take(A, 'HighA', 11), n = plate(A, 'Left', over, end).n, off = moved({ q: c.q, h: c.h.clone().sub(c0.h).setY(c.h.y) }, look(-n.x, -n.z, true), last.h.x - .32 * sm((e - .1) / .6), last.h.z);
    // It goes: the arms sink with it, their eyes on it, and then on the way out.
    const rest = moved(take(A, 'Idle01', 1 + e), look(mixn(.9, -.2, sm((e - .7) / .5)), mixn(-.3, -.98, sm((e - .7) / .5))), last.h.x - .3, last.h.z + .02);
    return { p: mix(mix(last, off, sm(e / .3)), rest, sm((e - .1) / .4)), on: 1 - sm(e / .16), free: 0, eyes: { at: V(mixn(HIS.x, 10.2, sm(e / .5)), mixn(HIS.y, .5, sm(e / .5)), 5.95), w: .85 * (1 - sm((e - .75) / .4)) } }; }
  // Their arms give: back from the door on their heels, the hands up before them. He has the shirt and pulls: they come up to him and hang back again.
  const last = back(pushing(A, over, end, t)), pull = tug(g), r = .15 * sm(e / .5) + .015 * Math.sin(e * 5) * sm(e / .5) - .1 * pull, p1 = moved(take(A, 'SlipFallGetUp', Math.max(.02, r)), look(1, 0), 8.95 + .1 * pull, 6.3);
  return { p: mix(last, p1, sm(e / .42)), on: 1 - sm(e / (HIGHER ? .3 : .2)), free: 0, clear: e < .7 ? SIDES : ['Left'], eyes: { at: HIS.clone().lerp(HIM, sm(e / .6)), w: .85 }, after() {
    // The left hand up between them, the right one back at their side, for balance: so his fists are seen.
    const w = sm((e - .04) / .4), c = pos(A, 'UpperChest');
    hand(A, 'Left', V(c.x + .17 - .05 * pull, c.y - .03 + .02 * Math.sin(g * 7), 6.05), V(.25, 1, -.15), V(1, -.1, .25), w, 'Open');
    hand(A, 'Right', V((WHO === 'klax' ? 8.86 : 8.76) + .1 * pull, 1, 6.53 + .12 * (1 - w)), V(-.25, -1, .1), V(-1, .2, -.2), w, 'Open'); } };
}
/** They chose DOOR: one hand off the fridge and back for the handle, their eyes with it; he pushes, and it has to be both hands again before the first ring. */
/** DOOR: their wrist over the kitchen door's handle, the fingers down onto it. */
const HANDLE = V(8.76, 1.16, 6.42);
export const DOOR_ENDS = 3.6;
export function alexDoor(g: number, end: End): Body {
  const it = alex(g, end), w = sm((g - 2) / .55) * (1 - sm((g - 3) / .48)); if (w <= 0) return it;
  // The chest goes round with the head: a neck alone does not look behind itself.
  put(A, it.p); for (const b of ['Spine', 'Chest']) { const bone = A.bones[b], up = bone.parent.getWorldQuaternion(Q()); bone.quaternion.premultiply(up.clone().invert().multiply(Q().setFromAxisAngle(Y, -.27 * w)).multiply(up)); bone.updateWorldMatrix(false, true); }
  return { ...it, p: read(A), eyes: { at: HIS.clone().lerp(V(8.95, 1.3, 7.3), w), w: .85 }, clear: SIDES, after() { hand(A, 'Right', HANDLE, V(-.3, -.5, .8), V(-.5, -1, 0), w, 'Open'); trail(A, 'Right', V(1, 0, 0).lerp(V(0, -1, 0), w), Math.min(1, 5 * w * (1 - w))); } };
}
/** Where the other one's eyes are: over the door, and when he has them. */
const HIS = V(9.75, 1.52, 6), HIM = V(9.55, 1.62, 6.34);
/** He pulls at the shirt and they pull back, never twice the same, until the black: 0 to 1. */
const tug = (g: number) => { const u = (g - FILM.grabs - .16) / .42; return u > 0 ? [1, .7, .95, .6, .9][Math.min(4, Math.floor(u))] * Math.sin(u * Math.PI) ** 2 : 0; };
/** A hand at a place: the wrist, where the fingers and the palm look. */
function hand(F: Fig, s: Side, wrist: THREE.Vector3, fingers: THREE.Vector3, palm: THREE.Vector3, w: number, shape: string, fist = 0) {
  if (w <= 0) return; const { bind } = PALM.get(F.who + s)!, bone = F.bones[s + 'Hand'], f = fingers.clone().normalize(), n = palm.clone().addScaledVector(f, -palm.dot(f)).normalize(), x = f.multiplyScalar(s === 'Left' ? 1 : -1), up = n.negate();
  reach(F, arm(s), wrist, w);
  const want = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, V().crossVectors(x, up))).multiply(bind), to = bone.getWorldQuaternion(Q()).slerp(want, w); bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(to)); bone.updateWorldMatrix(false, true);
  for (const [name, much] of [[shape, w], ['Fist', fist]] as const) if (much > 0) F.play(`Hand${name}_${s[0]}`, 9, much, new RegExp(`^${s}(Index|Middle|Ring|Little|Thumb)`)); F.root.updateMatrixWorld(true); }
/** On its way from one hold to another a hand hangs on in the line of its forearm: as the mean of both holds the wrist would fold. */
function trail(F: Fig, s: Side, palm: THREE.Vector3, w: number) { hand(F, s, pos(F, s + 'Hand'), pos(F, s + 'Hand').sub(pos(F, s + 'LowerArm')), palm, w, 'Open'); }
/** His fist in their shirt at `at`: the elbow under it, the hand on in the line of the forearm, the knuckles at the cloth. */
function grasp(s: Side, at: THREE.Vector3, w: number, fist: number) {
  if (w <= 0) return; const [u, l, h] = arm(s), side = s === 'Left' ? 1 : -1, axis = pos(S, h).sub(pos(S, u)).normalize(), bone = S.bones[u], q = Q().setFromAxisAngle(axis, side * ELBOW * w);
  const p = bone.parent.getWorldQuaternion(Q()); bone.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)); S.root.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) { const now = pos(S, h), way = now.clone().sub(pos(S, l)).normalize(); hand(S, s, now.lerp(at.clone().addScaledVector(way, -KNUCKLES), w), way, V(0, -.6, -side), w, 'Open', fist); } }
const ELBOW = -.3, KNUCKLES = .1, /** His wrist at the door's edge: past its end, off its face. */ ENDS = .035, WRIST = .015;
/** Head and neck to what they look at. */
const FACE = new Map([A, S].map((F) => { F.reset(); F.root.updateMatrixWorld(true); return [F.who, F.bones.Head.getWorldQuaternion(Q()).invert()] as const; }));
function gaze(F: Fig, at: THREE.Vector3, w: number) { if (w <= 0) return; for (const [b, share] of [['Neck', .45], ['Head', 1]] as const) { const head = F.bones.Head, now = V(0, 0, 1).applyQuaternion(head.getWorldQuaternion(Q()).multiply(FACE.get(F.who)!)), to = at.clone().sub(pos(F, 'Head')).normalize(), way = now.clone().lerp(to, w * share).normalize(); turnTo(F, b, now, way); } }
/** How high their eyes are: he looks at them. */
const TALL = (() => { put(A, take(A, 'Idle01', 1)); return pos(A, 'Head').y + .01; })();
/** Where he comes from: round the table. */
const FROM = V(10.98, 0, 6.42);
/** Metres a second the filmed walk goes over the floor. */
const PACE = (() => { const L = S.clips.get("Walk").len; let far = 0; for (let i = 0; i < 40; i++) { put(S, take(S, 'Walk', i * L / 40, true)); const a = SIDES.map((s) => pos(S, s + 'Toes')); put(S, take(S, 'Walk', (i + 1) * L / 40, true)); const b = SIDES.map((s) => pos(S, s + 'Toes')), k = a[0].y < a[1].y ? 0 : 1; far += a[k].z - b[k].z; } return far / L; })();
/** Walking so far (metres) along (x, z). */
const walking = (far: number, from: THREE.Vector3, x: number, z: number, faces = 1) => moved(take(S, 'Walk', far / PACE * faces + 20 * S.clips.get('Walk').len, true), look(x * faces, z * faces), from.x + x * far, from.z + z * far);
export function sebi(g: number, end: End): Body {
  const over = end === 'saved' ? FILM.lets.saved : FILM.leaves, hit = FILM.shove, t = 2.5 + (g - hit) * 1.05, eyes = { at: V(8.95, TALL, 6.1), w: .7 * sm((g - hit) / .4) };
  if (g < over) {
    const push = pushing(S, Math.max(g, hit), end, g < hit ? Math.max(1.9, t) : t); if (g > hit + .1) return { p: push, on: end === 'saved' ? 1 - sm((g - over + .24) / .2) : 1, free: 0, eyes };
    const way = push.h.clone().sub(FROM).setY(0), long = way.length() - .1; way.normalize(); const walk = walking(long * clamp(g / hit + .02), FROM, way.x, way.z), w = sm((g - hit + .42) / .4);
    return { p: mix(walk, push, w), on: sm((g - hit + .34) / .34), free: 1 - sm((w - .3) / .5) };
  }
  const e = g - over, last = pushing(S, over, end, t);
  if (end === 'missed') {
    // One step to the end of the door: his right hand takes its edge and pulls it aside, the left goes round it; then both are in their shirt, and he pulls.
    const grip = SHIRT(g), mid = grip.Left.clone().add(grip.Right).multiplyScalar(.5), q = take(S, 'HighA', Math.min(t, 7.4 + (t - 7.4) * .6)), c = meanHands(S, q), holds = moved({ q: q.q, h: q.h.clone().sub(V(c.x, 0, c.z)) }, look(-1, -.04, true), mid.x + .09 + .06 * tug(g), mid.z), w = sm(e / .36);
    holds.h.z = Math.min(holds.h.z, 6.4);
    const steps = mix(last, holds, sm(e / .6)); steps.h.x = mixn(last.h.x, holds.h.x, sm((e - .5) / .38));
    return { p: steps, on: 1 - sm(e / .16), free: 0, clear: e < .3 ? SIDES : [], eyes: { at: V(8.95, TALL, 6.28), w: .75 }, after() {
      const a = leafAt(g, end), along = V(-Math.cos(a), 0, Math.sin(a)), off = V(Math.sin(a), 0, Math.cos(a)), // (The palm on the door's end, the fingers round it on the inner face.)
        edge = V(HINGE.x, 1.42, HINGE.z).addScaledVector(along, LEAF.long + ENDS).addScaledVector(off, LEAF.outer + WRIST);
      const shirt = (s: Side) => grip[s].clone().add(V(.142, .01, 0)), ahead = (s: Side) => V(-1, .05, s === 'Left' ? -.12 : .12), closes = sm((g - FILM.grabs + .1) / .2), goes = sm((e - .52) / .4), round = sm((e - .5) / .38);
      const by = V(9.6, 1.2, 6.44), past = V(HINGE.x - .12, 1.15, HINGE.z + .36).addScaledVector(along, .75), way = edge.clone().lerp(past, goes).lerp(past.clone().lerp(shirt('Right'), goes), goes);
      hand(S, 'Left', by.clone().lerp(shirt('Left'), round), V(-.4, 1, 0).lerp(ahead('Left'), round), V(-1, -.4, 0).lerp(V(0, -1, 0), round), sm(e / .3), 'Open', closes);
// (First round the edge, then turned over on its way to the shirt: as one mean of both the palm would flip over.)
      hand(S, 'Right', way, off.clone().negate().addScaledVector(along, -.25), along.clone().negate(), sm(e / .34), goes < .3 ? 'Grip' : 'Open', closes);
      hand(S, 'Right', way, ahead('Right'), V(0, -1, 0), goes, 'Open', closes); trail(S, 'Right', along.clone().negate().lerp(V(0, -1, 0), goes), Math.min(1, 6 * goes * (1 - goes)));
      const holds = sm((g - FILM.grabs + .2) / .2); for (const s of SIDES) grasp(s, grip[s], holds, closes); } };
  }
  // The door comes down on him: backwards, on his back, and there he lies.
  const c = take(S, 'SlipFallGetUp', Math.min(1.9, .12 + e * 1.42)), n = plate(S, 'Left', over, end).n, d = moved(c, look(mixn(-n.x, -1, sm(e / .6)), mixn(-n.z, .06, sm(e / .6))), mixn(last.h.x, 10.5, 1 - (1 - clamp(e / .7)) ** 2), mixn(last.h.z, 5.93, sm(e / .6)));
  return { p: mix(last, d, sm(e / .26)), on: 0, free: sm(e / .2) };
}
/** Out of the kitchen and down the hall, at a run, 3.5 metres a second and gaining (`e`: seconds). */
const WAY = new THREE.QuadraticBezierCurve3(V(8.95, 0, 6.12), V(7.62, 0, 6), V(8.02, 0, 10.1)), LONG = WAY.getLength();
/** The filmed run's own speed over the ground (metres a second): its steps go by the way made, so the feet keep time with the floor. */
const RUNS = 4.62;
export function away(e: number): Body { const far = Math.min(LONG, 3.5 * e + .45 * e * e), u = far / LONG, at = WAY.getPointAt(u), way = WAY.getTangentAt(u); return { p: moved(take(A, 'Run', far / RUNS, true), look(way.x, way.z), at.x, at.z), on: 0, free: 1 }; }
type Foot = { x: number; z: number; from?: { x: number; z: number; g: number } };
const STEP = .27, FAR = .15;
/** Every frame of a body, 30 a second: placed, the feet that are down kept there, the palms laid on the door. */
export function run(F: Fig, who: typeof alex, a: number, b: number, end: End, each?: (g: number, i: number) => void, fps = 30) {
  const n = Math.round((b - a) * fps) + 1, feet: Partial<Record<Side, Foot>> = {}, out: { t: number; p: P }[] = []; OFF.clear(); const low: number[] = [];
  for (let i = 0; i < n; i++) { const g = a + i / fps, it = who(g, end); put(F, it.p); const goals = {} as Record<Side, THREE.Vector3>;
    for (const s of SIDES) { const at = pos(F, s + 'Foot'), toes = pos(F, s + 'Toes'), x = F === A ? Math.max(WALL, at.x) : at.x, z = Math.min(6.52, at.z), f = feet[s] ??= { x, z }, other = feet[s === 'Left' ? 'Right' : 'Left'];
      if (!f.from && !other?.from && Math.hypot(f.x - x, f.z - z) > FAR) f.from = { x: f.x, z: f.z, g };
      let lift = 0; if (f.from) { const u = clamp((g - f.from.g + 1 / fps) / STEP), k = sm(u); f.x = mixn(f.from.x, x, k); f.z = mixn(f.from.z, z, k); lift = .07 * Math.sin(Math.PI * u); if (u >= 1) f.from = undefined; }
      if (it.free >= 1) { f.x = at.x; f.z = at.z; f.from = undefined; }
      // (The filmed foot's own lift is of a step taken elsewhere: here only what stands on its toes.)
      goals[s] = V(mixn(f.x, at.x, it.free), mixn(Math.min(at.y, at.y - Math.max(0, toes.y - .04)) + lift, at.y, it.free), mixn(f.z, at.z, it.free)); }
    // As low as both legs need to reach.
    for (let k = 0; k < 6; k++) { let short = 0; for (const s of SIDES) { const j = pos(F, s + 'UpperLeg'), L = j.distanceTo(pos(F, s + 'LowerLeg')) + pos(F, s + 'LowerLeg').distanceTo(pos(F, s + 'Foot')); short = Math.max(short, j.distanceTo(goals[s]) - L * .99); } if (short < .001 || it.free >= 1) break; F.bones.Hips.position.y -= short; F.root.updateMatrixWorld(true); }
    if (it.free < 1) for (const s of SIDES) reach(F, leg(s), goals[s]);
    for (const s of SIDES) lay(F, s, g, end, it.on); it.after?.(); for (const s of it.clear ?? []) { const on = plate(F, s, g, end), d = gap(F, s, on), deep = Math.min(d.palm, d.tips); if (deep < .004) reach(F, arm(s), pos(F, s + 'Hand').addScaledVector(on.n, .005 - deep)); } if (it.eyes) gaze(F, it.eyes.at, it.eyes.w); F.root.updateMatrixWorld(true);
    if (it.free > 0) { F.settle(); F.skin(); let lo = 9; for (const q of F.parts) for (let k = 1; k < q.out.length; k += 3) lo = Math.min(lo, q.out[k]); low.push(lo < .003 ? .003 - lo : it.free >= 1 && F.bones.Hips.position.y < .7 ? .003 - lo : 0); } else low.push(0);
    out.push({ t: g, p: read(F) }); each?.(g, i); }
  // Whoever is off their feet is on the floor, not in it.
  out.forEach(({ p }, i) => { let s = 0, w = 0; for (let k = -3; k <= 3; k++) { const v = low[clamp(i + k, 0, n - 1)], g = Math.exp(-k * k / 4); s += v * g; w += g; } if (Math.abs(s / w) > .0005) p.h.y += s / w; });
  // One frame's flutter out of the legs.
  const was = out.map(({ p }) => p.q), LEGS = /Leg|Foot/; out.forEach(({ p }, i) => { if (!i || i === n - 1) return; p.q = { ...p.q }; for (const b in p.q) if (LEGS.test(b)) p.q[b] = was[i - 1][b].clone().slerp(was[i + 1][b], .5).slerp(was[i][b], .5); });
  // His right arm from the door's edge to the shirt: the hand comes by close to its own shoulder, where the elbow has no one way to point. A tenth of a second to each side as one.
  if (F === S && end === 'missed') { const had = out.map(({ p }) => p.q), ARM = /^Right(UpperArm|LowerArm|Hand|Index|Middle|Ring|Little|Thumb)/; out.forEach(({ p, t }, i) => { const w = sm((t - 5.2) / .1) * (1 - sm((t - 6) / .1)); if (w <= 0 || i < 4 || i > n - 5) return; p.q = { ...p.q };
    for (const b in p.q) if (ARM.test(b)) { const sum = [0, 0, 0, 0]; for (let k = -4; k <= 4; k++) { const q = had[i + k][b], g = Math.exp(-k * k / 6) * (q.dot(had[i][b]) < 0 ? -1 : 1); q.toArray().forEach((v: number, c: number) => { sum[c] += v * g; }); } p.q[b] = had[i][b].clone().slerp(Q().fromArray(sum).normalize(), w); } }); }
  return out; }
/** Where his fists are in their shirt at that second: two places on the skin of their chest, which go with it. */
let caught: { frames: { p: P }[]; at: Record<Side, THREE.Vector3> } | undefined;
export function SHIRT(g: number) {
  if (!caught) {
    const off = new Map(OFF), frames = run(A, alex, 0, FILM.end.missed, 'missed'); put(A, frames[Math.round(FILM.grabs * 30)].p); A.settle(); A.skin();
    // (His left hand is on their right.)
    const find = (z: number) => { let best = V(-9); for (let wide = 1; best.x < x + .06; wide *= 1.3) for (const q of A.parts) for (let i = 0; i < q.n; i++) if (/Chest|Spine/.test(q.dom[i]) && Math.abs(q.out[i * 3 + 1] - high) < .025 * wide && Math.abs(q.out[i * 3 + 2] - z) < .02 * wide && q.out[i * 3] > best.x) best = V(q.out[i * 3], q.out[i * 3 + 1], q.out[i * 3 + 2]); return A.bones.UpperChest.worldToLocal(best); }, { x, y, z: c } = pos(A, 'UpperChest'), high = y + .066;
    caught = { frames, at: { Left: find(c + .085), Right: find(c - .085) } }; OFF.clear(); for (const [k, v] of off) OFF.set(k, v);
  }
  put(A, caught.frames[Math.min(caught.frames.length - 1, Math.max(0, Math.round(g * 30)))].p); return { Left: A.bones.UpperChest.localToWorld(caught.at.Left.clone()), Right: A.bones.UpperChest.localToWorld(caught.at.Right.clone()) };
}
/** How far the door can be open with that body before it (radians), and where it touches the floor. */
export function room(F: Fig, g: number, end: End) { const t = tiltAt(g, end), c = Math.cos(t), s = Math.sin(t); let most = 9; for (const q of F.parts) for (let i = 0; i < q.out.length; i += 3) { const X = q.out[i] - 9.207, Y = q.out[i + 1], x = c * X - s * Y, y = s * X + c * Y, z = q.out[i + 2] - HINGE.z, r = Math.hypot(x, z); if (z < .06 || r > LEAF.long || y < LEAF.low || y > LEAF.high) continue; most = Math.min(most, Math.atan2(z, -x) - Math.asin(LEAF.outer / r)); } return most; }
/** For looking: the fridge and its door as boxes made of dots. */
export function fridgeDots(g: number, end: End) { const t = tiltAt(g, end), a = leafAt(g, end), o: { p: THREE.Vector3; c: number[]; r: number }[] = [], add = (x: number, y: number, z: number, c: number[]) => { const q = toRoom({ x, y, z }, t); o.push({ p: V(q.x, q.y, q.z), c, r: 0 }); };
  const line = (A: number[], B: number[], c: number[]) => { for (let i = 0; i <= 90; i++) add(mixn(A[0], B[0], i / 90), mixn(A[1], B[1], i / 90), mixn(A[2], B[2], i / 90), c); };
  const box = (P: number[][], c: number[]) => { for (let i = 0; i < 4; i++) { line(P[i], P[(i + 1) % 4], c); line(P[i + 4], P[(i + 1) % 4 + 4], c); line(P[i], P[i + 4], c); } };
  box([0, 1.75].flatMap((y) => [[8.486, y, 4.852], [9.207, y, 4.852], [9.207, y, 5.496], [8.486, y, 5.496]]), [20, 60, 160]);
  const n = [-Math.sin(a), -Math.cos(a)], d = [-Math.cos(a), Math.sin(a)], L = (l: number, k: number, y: number) => [HINGE.x + d[0] * l + n[0] * k, y, HINGE.z + d[1] * l + n[1] * k];
  box([.64, 1.745].flatMap((y) => [L(0, LEAF.inner, y), L(.718, LEAF.inner, y), L(.718, -LEAF.outer, y), L(0, -LEAF.outer, y)]), [190, 30, 30]); return o; }
if (import.meta.main) {
  const end = (process.env.END ?? 'saved') as End, from = +(process.env.A ?? 0), to = +(process.env.B ?? 6), every = +(process.env.STEP ?? .2), W = 330, H = 230, cols = +(process.env.COLS ?? 6), view = process.env.VIEW ?? 'side', pics: Uint8Array[] = [];
  const bodies = [run(A, process.env.WAY === 'door' ? alexDoor : alex, 0, to, end), run(S, sebi, 0, to, end)];
  for (let g = from; g <= to + 1e-6; g += every) { const i = Math.round(g * 30); [A, S].forEach((F, k) => { put(F, bodies[k][i].p); F.settle(); F.skin(); });
    // VIEW=x,y,z,tx,ty,tz,fov: any camera of the game's.
    const own = view.split(',').map(Number); if (own.length === 7) { pics.push(draw({ who: 'both', parts: [...A.parts, ...S.parts] } as any, W, H, V(own[0], own[1], own[2]), V(own[3], own[4], own[5]), own[6], { marks: fridgeDots(g, end) })); continue; }
    const m = V(+(process.env.CX ?? 9.6), .8, 5.8), eye = view === 'side' ? V(m.x, 1.3, 11.4) : view === 'top' ? V(m.x, 7, m.z + .01) : view === 'close' ? V(9.35, 1.5, 7.3) : view === 'west' ? V(5.5, 1.6, 7.3) : V(14, 1.6, 7.6);
    pics.push(draw({ who: 'both', parts: [...A.parts, ...S.parts] } as any, W, H, eye, view === 'close' ? V(9.35, 1.2, 5.9) : m, view === 'close' ? 50 : 28, { marks: fridgeDots(g, end) }));
    const free = g > FILM.lets[end] - .1 ? ` door free to ${(room(A, g, end) * 57.3).toFixed(0)} ${(room(S, g, end) * 57.3).toFixed(0)}` : '', hold = g > FILM.hold && g < FILM.lets[end], say = (F: Fig) => SIDES.map((s) => { const d = gap(F, s, plate(F, s, g, end)); return `${s[0]} palm ${(d.palm * 1000).toFixed(0)} tips ${(d.tips * 1000).toFixed(0)}`; }).join(' ');
    console.log(g.toFixed(2), 'tilt', (tiltAt(g, end) * 57.3).toFixed(1), 'door', (leafAt(g, end) * 57.3).toFixed(0), 'hips A', bodies[0][i].p.h.toArray().map((v) => v.toFixed(2)).join(), 'S', bodies[1][i].p.h.toArray().map((v) => v.toFixed(2)).join(), hold ? 'mm: alex ' + say(A) + ' sebi ' + say(S) : '', free); }
  sheet(import.meta.dirname + `/../../../logs/m169/out/${process.env.OUT ?? 'scene'}.jpg`, pics, W, H, cols);
}
