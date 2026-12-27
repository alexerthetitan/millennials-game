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
  free: { clip: 'AnkleFree', from: 5, long: 2.4 }, drag: { clip: 'AnkleDrag', from: 5.25, long: 3.75 },
};
/** Seconds one piece takes to go over into the next. */
const OVER = .2;
/** The kick goes by its ring: on the scene's clock the heel is here as that closes, and so much faster it goes on past, if nobody pressed. */
const LANDS = 5.04, PAST = 1.6;
/** On the scene's clock: his fingers close, and the heel has knocked them off. */
const SHUTS = [-.02, .14] as const, OPENS = [5.12, 5.36] as const;
/** His elbow: down while he lies and reaches, the arm nearly straight (up and inward, as it was, it looks broken); once he stands and hauls, out to his own right. */
const ELBOW = [-.35, -1, -.15] as const, HAULS = [-1, 0, 0] as const, RISES = [5.7, 6.2] as const;
/** The thermostat: it slips from their hand as they land, lies there (the scene's metres), and goes along the floor or under them. */
const DROPS = [.2, .5] as const, LIES = { x: .12, z: 1.75 }, PUSH = [3.51, 3.71] as const;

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
  let seen = { tick: -1, now: 0 }, part = '', was: { name: string; t: number } | undefined, last: { name: string; t: number } | undefined, threw = false;
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): AnkleScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && act5(state.moment) ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) { part = ''; was = last = undefined; threw = false; return undefined; }
    // Between two of the server's ticks it goes on; in slow motion the ticks themselves are in between.
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + Math.max(0, Math.min(1, (now - seen.now) / TICK_MS));
    const piece = CLIPS[it.part], sec = Math.max(0, (tick - it.at) / HZ);
    if (!piece) return undefined;
    if (part !== it.part) { was = part ? last : undefined; part = it.part; if (part === 'throw') threw = true; }
    const ring = it.part === 'kick' ? it.marks?.[0] : undefined, left = ring ? (ring.at - tick) / HZ : 0, whole = ring ? (ring.at - it.at) / HZ : 1;
    const t = ring ? Math.min(piece.long - .001, Math.max(0, LANDS - piece.from - (left > 0 ? left / whole * (LANDS - piece.from) : left * PAST))) : piece.loops ? sec * piece.loops % piece.long : Math.min(piece.long - .001, sec), g = piece.from + (piece.loops ? 0 : t);
    last = { name: piece.clip, t };
    const share = was ? smooth(sec / OVER) : 1, you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    const pose = (who: Catcher, body: Intent): SlapPose | undefined => {
      const mine = clip(who, piece.clip), before = was && share < 1 ? clip(who, was.name) : undefined;
      return mine && { clip: before ? between(before, was!.t, mine, t, share) : mine, t, weight: 1, x: ANKLE.x - body.x, z: ANKLE.z - body.z, turn: wrap(ANKLE.yaw - body.yaw), whole: true };
    };
    const his = pose('sebi', sebi), theirs = you && pose(it.who, you);
    if (!his || !theirs) return undefined;
    const holds = it.part === 'drag' ? 1 : smooth((g - SHUTS[0]) / (SHUTS[1] - SHUTS[0])) * (1 - (it.part === 'free' ? smooth((g - OPENS[0]) / (OPENS[1] - OPENS[0])) : 0));
    return { victim: it.who, sebi: his, caught: theirs, gathers: holds, stat: statAt(g, it.part, threw), ...(holds > 0 ? { clasp: { closed: holds, along: TAKEN + .02, slant: .95, elbow: elbowAt(g, it.part) } as Clasping } : {}) };
  };
}

export function elbowAt(g: number, part: string): [number, number, number] {
  const k = part === 'drag' ? smooth((g - RISES[0]) / (RISES[1] - RISES[0])) : 0;
  return [ELBOW[0] + (HAULS[0] - ELBOW[0]) * k, ELBOW[1] + (HAULS[1] - ELBOW[1]) * k, ELBOW[2] + (HAULS[2] - ELBOW[2]) * k];
}

export function statAt(g: number, part: string, threw: boolean): Stat {
  const lies = inHall(LIES.x, LIES.z), floor = .03;
  // Out of the hand as they land: it goes ahead of them and turns.
  const drops = smooth((g - DROPS[0]) / (DROPS[1] - DROPS[0]));
  if (drops < 1) return { hand: 1 - drops, ...lies, y: floor, turn: .5 - 1.6 * (1 - drops) };
  if (threw && g > PUSH[0]) {
    // Along the floor and past the camera.
    const u = Math.max(0, g - PUSH[0]), far = Math.min(2.6, 3.4 * u - .55 * u * u), to = inHall(LIES.x - .06 * far, LIES.z + far);
    return { hand: 0, x: to.x, y: floor, z: to.z, turn: .5 + 3.2 * u };
  }
  // Kept: in to their chest, and there it stays under them.
  const kept = part === 'throw' || g < 3.3 ? 0 : smooth((g - 3.35) / .4), to = inHall(LIES.x + .1 * kept, LIES.z - .55 * kept);
  return { hand: part === 'free' && !threw ? smooth((g - 5.4) / .3) : 0, x: to.x, y: floor, z: to.z, turn: .5 };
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
