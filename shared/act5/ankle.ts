// M-165: the two of them in chase 12, worked out by every screen for itself from the snapshot: one filmed scene in pieces (tools/moves/ankle,
// shared/act5/moves), both bodies on one clock and from one place, so that his hand is where the ankle is. His fingers close round it as the two
// skins really lie (characters/clasp.ts), and the cloth of the trouser leg goes together in his fist (characters/gather.ts).
import * as THREE from 'three';
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Clasping } from '../characters/clasp.ts';
import { TAKEN } from '../characters/gather.ts';
import type { Catching } from '../players/catching.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catcher, SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { act5, ANKLE, inHall } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Each part: its clip, where on the scene's clock that begins (seconds; 0: his hand is on it), and its length. */
const CLIPS: Record<string, { clip: string; from: number; long: number; /** Round and round, so much slower: time nearly stands while they choose, and never quite. */ loops?: number }> = {
  run: { clip: 'Ankle', from: -.55, long: 2.55 }, held: { clip: 'AnkleHold', from: 1.9, long: 1.7, loops: .45 },
  throw: { clip: 'AnkleThrow', from: 3.1, long: 1.2 }, keep: { clip: 'AnkleKeep', from: 3.1, long: 1.2 }, kick: { clip: 'AnkleKick', from: 4.3, long: 1.1 },
  free: { clip: 'AnkleFree', from: 5, long: 2.4 }, drag: { clip: 'AnkleDrag', from: 5.4, long: 1.56 },
};
/** Seconds one piece takes to go over into the next. */
const OVER = .2;
/** The kick goes by its ring: on the scene's clock the heel is here as that closes, and so much faster it goes on past, if nobody pressed. */
const LANDS = 5.04, PAST = 1.6;
/** On the scene's clock: his fingers close, and the heel has knocked them off. */
const SHUTS = [-.02, .14] as const, OPENS = [5.12, 5.36] as const;
/** His elbow: down while he lies and reaches, the arm nearly straight (up and inward, as it was, it looks broken); once he stands and hauls, out to his own right. */
const ELBOW = [-.35, -1, -.15] as const, HAULS = [-1, 0, 0] as const, RISES = [5.7, 6.2] as const;
/** Where the thermostat lies on the floor (the scene's metres, its turn), and where their hand has drawn it at KEEP: ahead of their right shoulder, clear of the shirt. */
export const LIES = { x: .12, y: .03, z: 1.75, turn: .5, to: { x: .02, z: 1.44 } } as const;
/** Its middle from the middle knuckle in the right hand's own axes (to the index finger, out of its back, along it): palm on top, the fingers down over the far edge. */
export const GRIP = [-.055, -.069, -.08] as const;
/** 0 to 1: how far it is drawn in, once the fingers are round it. */
export const drawnIn = (g: number) => smooth((g - 3.58) / .44);
/** The thermostat: it slips from their hand as they land, lies there, and goes along the floor or under them. */
const DROPS = [.2, .5] as const, PUSH = [3.51, 3.71] as const;

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** Two clips of the same bones as one: `share` of the second, each at its own second. */
function between(a: SlapClip, ta: number, b: SlapClip, tb: number, share: number): SlapClip {
  return b.map((track, i) => {
    const other = a[i]?.bone === track.bone && a[i].what === track.what ? a[i] : a.find((it) => it.bone === track.bone && it.what === track.what);
    if (!other) return track;
    return { bone: track.bone, what: track.what, at: () => {
      const from = [...Array.from(other.at(ta))], to = track.at(tb);
      if (track.what === 'position') return from.map((v, n) => v + (to[n] - v) * share);
      return qa.fromArray(from).slerp(qb.fromArray(Array.from(to)), share).toArray();
    } };
  });
}

/** What the world does for it besides the two bodies. */
export interface AnkleScene extends Catching { /** 0 to 1: the trouser leg in his fist. */ gathers: number; stat: Stat }
/** The thermostat: in their right hand, or on the floor there. */
export type Stat = { hand: number; x: number; y: number; z: number; turn: number };

export function createAnkleBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** The piece that was on, and where it had got to when the next one began. */
  let seen = { tick: -1, now: 0 }, part = '', was: { name: string; t: number } | undefined, last: { name: string; t: number } | undefined;
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): AnkleScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && act5(state.moment) ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) { part = ''; was = last = undefined; return undefined; }
    // Between two of the server's ticks it goes on; in slow motion the ticks themselves are in between.
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + Math.max(0, Math.min(1, (now - seen.now) / TICK_MS));
    const piece = CLIPS[it.part], sec = Math.max(0, (tick - it.at) / HZ);
    if (!piece) return undefined;
    if (part !== it.part) { was = part ? last : undefined; part = it.part; }
    const threw = it.chose === 0, ring = it.part === 'kick' ? it.marks?.[0] : undefined, left = ring ? (ring.at - tick) / HZ : 0, whole = ring ? (ring.at - it.at) / HZ : 1;
    const t = ring ? Math.min(piece.long - .001, Math.max(0, LANDS - piece.from - (left > 0 ? left / whole * (LANDS - piece.from) : left * PAST))) : piece.loops ? sec * piece.loops % piece.long : Math.min(piece.long - .001, sec), g = piece.from + (piece.loops ? 0 : t);
    last = { name: piece.clip, t };
    const share = was ? smooth(sec / OVER) : 1, you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    // Kept, their hand stays round it: their own clips of the same pieces.
    const named = (who: Catcher, name: string) => who !== 'sebi' && !threw && /Kick|Free|Drag/.test(name) ? name + 'Kept' : name;
    const pose = (who: Catcher, body: Intent): SlapPose | undefined => {
      const mine = clip(who, named(who, piece.clip)), before = was && share < 1 ? clip(who, named(who, was.name)) : undefined;
      return mine && { clip: before ? between(before, was!.t, mine, t, share) : mine, t, weight: 1, x: ANKLE.x - body.x, z: ANKLE.z - body.z, turn: wrap(ANKLE.yaw - body.yaw), whole: true };
    };
    const his = pose('sebi', sebi), theirs = you && pose(it.who, you);
    if (!his || !theirs) return undefined;
    const holds = it.part === 'drag' ? 1 : smooth((g - SHUTS[0]) / (SHUTS[1] - SHUTS[0])) * (1 - (it.part === 'free' ? smooth((g - OPENS[0]) / (OPENS[1] - OPENS[0])) : 0));
    return { victim: it.who, sebi: his, caught: theirs, gathers: holds, stat: statAt(g, it.part, threw), ...(holds > 0 ? { clasp: { closed: holds, along: TAKEN + .02, slant: .95, thumb: 1.9, ...(it.part === 'drag' ? {} : { firm: it.part === 'free' ? 'kick' : it.part }), elbow: elbowAt(g, it.part) } as Clasping } : {}) };
  };
}

export function elbowAt(g: number, part: string): [number, number, number] {
  const k = part === 'drag' ? smooth((g - RISES[0]) / (RISES[1] - RISES[0])) : 0;
  return [ELBOW[0] + (HAULS[0] - ELBOW[0]) * k, ELBOW[1] + (HAULS[1] - ELBOW[1]) * k, ELBOW[2] + (HAULS[2] - ELBOW[2]) * k];
}

export function statAt(g: number, part: string, threw: boolean): Stat {
  const lies = inHall(LIES.x, LIES.z), floor = LIES.y;
  // Out of the hand as they land: it goes ahead of them and turns.
  const drops = smooth((g - DROPS[0]) / (DROPS[1] - DROPS[0]));
  if (drops < 1) return { hand: 1 - drops, ...lies, y: floor, turn: LIES.turn - 1.6 * (1 - drops) };
  if (threw && g > PUSH[0]) {
    // Along the floor and past the camera.
    const u = Math.max(0, g - PUSH[0]), far = Math.min(2.6, 3.4 * u - .55 * u * u), to = inHall(LIES.x - .06 * far, LIES.z + far);
    return { hand: 0, x: to.x, y: floor, z: to.z, turn: LIES.turn + 3.2 * u };
  }
  // Kept: their hand draws it in and stays on it; up with them, or left behind as he hauls them off it.
  const kept = part === 'throw' || threw ? 0 : drawnIn(g), to = inHall(LIES.x + (LIES.to.x - LIES.x) * kept, LIES.z + (LIES.to.z - LIES.z) * kept);
  return { hand: part === 'free' && !threw ? smooth((g - 5.2) / .08) : 0, x: to.x, y: floor, z: to.z, turn: LIES.turn };
}

const along = new THREE.Vector3(), across = new THREE.Vector3(), up = new THREE.Vector3(), wrist = new THREE.Vector3(), little = new THREE.Vector3(), axes = new THREE.Matrix4(), flat = new THREE.Quaternion();
/** Puts the thermostat into their right hand as the grip has it, `share` of the way from where it is. */
export function inHand(it: THREE.Object3D, bones: Record<string, THREE.Object3D>, share: number) {
  bones.RightHand.updateWorldMatrix(true, true);
  const knuckle = bones.RightMiddleProximal.getWorldPosition(along).clone(); along.sub(bones.RightHand.getWorldPosition(wrist)).normalize();
  bones.RightIndexProximal.getWorldPosition(across).sub(bones.RightLittleProximal.getWorldPosition(little)); across.addScaledVector(along, -across.dot(along)).normalize(); up.crossVectors(along, across);
  it.position.lerp(knuckle.addScaledVector(across, GRIP[0]).addScaledVector(up, GRIP[1]).addScaledVector(along, GRIP[2]), share);
  it.quaternion.slerp(flat.setFromRotationMatrix(axes.makeBasis(across, along.negate(), up)), share);
}

const front = new THREE.Vector3(), knee = new THREE.Vector3(), foot = new THREE.Vector3(), q = new THREE.Quaternion(), rest = new THREE.Quaternion(), m = new THREE.Matrix4();
/** How his right hand lies on their right ankle: the palm on the back of the leg, the fingers over the outer edge, the thumb inside. By their own hips: the leg turns, that does not. */
export function ankleGrip(bones: Record<string, THREE.Object3D>, meshes: readonly THREE.Object3D[]): Pick<Clasping, 'palm' | 'over'> | undefined {
  const hips = bones.Hips as THREE.Bone; let bound: THREE.Matrix4 | undefined;
  for (const one of meshes) { const { skeleton } = one as THREE.SkinnedMesh, n = skeleton?.bones.indexOf(hips) ?? -1; if (n >= 0) { bound = skeleton.boneInverses[n]; break; } }
  if (!bound) return undefined;
  rest.setFromRotationMatrix(m.extractRotation(bound));
  const heel = front.set(0, 0, 1).applyQuaternion(hips.getWorldQuaternion(q).multiply(rest)).clone();
  const along = bones.RightFoot.getWorldPosition(foot).sub(bones.RightLowerLeg.getWorldPosition(knee)).normalize();
  heel.addScaledVector(along, -heel.dot(along)).normalize();
  const out = along.clone().cross(heel).normalize(), left = new THREE.Vector3(-Math.cos(ANKLE.yaw), 0, Math.sin(ANKLE.yaw));
  if (out.dot(left) > 0) out.negate();
  return { palm: heel.addScaledVector(out, .15).normalize().toArray() as [number, number, number], over: out.toArray() as [number, number, number] };
}
