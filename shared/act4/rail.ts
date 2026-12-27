// M-168: the two of them in chase 10, worked out by every screen for itself from the snapshot: one filmed scene in pieces (tools/moves/rail, shared/act4/moves),
// both bodies on one clock and from one place, so that his hand is where the leg is. His fingers close round it as the two skins really lie
// (characters/clasp.ts), and the cloth of the trouser leg goes together in his fist (characters/gather.ts): both from M-165.
import * as THREE from 'three';
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Arm, Clasping } from '../characters/clasp.ts';
import { createGather, TAKEN } from '../characters/gather.ts';
import type { Catching } from '../players/catching.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catcher, SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { act4, CUT, onStage, RAIL } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Each part: its clip, where on the scene's clock that begins (seconds; 0: his hand is on the leg), and its length. */
const CLIPS: Record<string, { clip: string; from: number; long: number; /** Round and round, so much slower: time nearly stands while they choose, and never quite. */ loops?: number }> = {
  run: { clip: 'Rail', from: -2.6, long: 3.6 }, held: { clip: 'RailHold', from: 1, long: 1.8, loops: .8 },
  // (Quicker, for the slow motion of the ring; round and round, so that they fight until the answer comes.)
  jump: { clip: 'RailHold', from: 1.5, long: 1.8, loops: 2.6 }, pull: { clip: 'RailHold', from: 1.5, long: 1.8, loops: 2.6 },
  leap: { clip: 'RailLeap', from: 2.3, long: 1.7 }, down: { clip: 'RailDown', from: 2.3, long: 3.5 }, taken: { clip: 'RailTaken', from: 4.5, long: 2.2 },
};
/** Seconds one piece takes to go over into the next. */
const OVER = .2;
/** On the scene's clock: his fingers close, and the foot is out of them. */
const SHUTS = [-.02, .16] as const, OPENS = [2.36, 2.5] as const;
/** The thermostat: it stays in their right hand, and flies out of it when they go down. Where it lies then (the scene's metres). */
const DROPS = [2.45, 2.85] as const, LIES = { x: -.62, z: 1.75 };
/** How far down the shin he has it; once they lie, with the knee bent, a little higher: there the fingers meet round it. */
const HOLDS = TAKEN + .02, LYING = TAKEN - .02;
/** How his hand lies: the palm from above, the fingers over to the far side. In the house's directions. */
const GRIP = { slant: .95, palm: [0, -1, -.3], over: [0, -.2, -1] } as const;
/** The same once the leg comes through the bars toward him. */
const HAULS = { slant: .6, over: [.9, -.2, -.5] } as const;

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), palmAt = new THREE.Vector3();
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), along = new THREE.Vector3(), across = new THREE.Vector3(), out = new THREE.Vector3(), inHand = new THREE.Quaternion(), frame = new THREE.Matrix4();
const world = (bone: THREE.Object3D, to: THREE.Vector3) => { bone.updateWorldMatrix(true, false); return to.setFromMatrixPosition(bone.matrixWorld); };
/** How the thermostat lies in the hand (across it, along it, out of the palm; metres from the middle finger's root), fitted to the skin: logs/m168/node/pinch.ts. */
const HOLDS_STAT = { at: [.013, -.06, .109], turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.364, -1.295, .13)) } as const;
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

/** What the world does for it besides the two bodies. `gathers`, 0 to 1: the trouser leg in his fist; `stat`, 1 to 0: the thermostat in their hand. */
export interface RailScene extends Catching { gathers: number; stat: number }

export function createRailBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** The piece that was on, and where it had got to when the next one began. */
  let seen = { tick: -1, now: 0 }, part = '', was: { name: string; t: number } | undefined, last: { name: string; t: number } | undefined;
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): RailScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && act4(state.moment) ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) { part = ''; was = last = undefined; return undefined; }
    // Between two of the server's ticks it goes on; in slow motion the ticks themselves are in between.
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + Math.max(0, Math.min(1, (now - seen.now) / TICK_MS)), piece = CLIPS[it.part], sec = Math.max(0, (tick - it.at) / HZ);
    if (!piece) return undefined;
    if (part !== it.part) { was = part ? last : undefined; part = it.part; }
    // (At the cut the clip jumps from one flight to the next: no picture lies between the two.)
    const ran = it.part === 'run' && sec < CUT ? Math.min(sec, CUT - .034) : it.part === 'run' ? Math.max(sec, CUT + .034) : sec;
    const t = piece.loops ? sec * piece.loops % piece.long : Math.min(piece.long - .001, ran), g = piece.from + (piece.loops ? 0 : t);
    last = { name: piece.clip, t };
    const share = was ? smooth(sec / OVER) : 1, you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    const pose = (who: Catcher, body: Intent): SlapPose | undefined => {
      const mine = clip(who, piece.clip), before = was && share < 1 ? clip(who, was.name) : undefined;
      return mine && { clip: before ? between(before, was!.t, mine, t, share) : mine, t, weight: 1, x: RAIL.x - body.x, z: RAIL.z - body.z, turn: wrap(RAIL.yaw - body.yaw), whole: true };
    };
    const his = pose('sebi', sebi), theirs = you && pose(it.who, you);
    if (!his || !theirs) return undefined;
    const holds = smooth((g - SHUTS[0]) / (SHUTS[1] - SHUTS[0])) * (it.part === 'leap' ? 1 - smooth((g - OPENS[0]) / (OPENS[1] - OPENS[0])) : 1);
    const haul = it.part === 'taken' ? smooth(sec / .5) : 0;
    const stat = it.part === 'taken' ? 0 : it.part === 'down' ? 1 - smooth((g - DROPS[0]) / (DROPS[1] - DROPS[0])) : 1;
    return { victim: it.who, sebi: his, caught: theirs, gathers: holds, stat, ...(holds > 0 ? { clasp: { closed: holds, along: HOLDS + (LYING - HOLDS) * (it.part === 'taken' ? 1 : it.part === 'down' ? smooth((g - DROPS[0]) / (DROPS[1] - DROPS[0])) : 0), ...GRIP, ...(it.part === 'taken' ? { slant: GRIP.slant + (HAULS.slant - GRIP.slant) * haul, over: GRIP.over.map((v, i) => v + (HAULS.over[i] - v) * haul) as [number, number, number] } : {}) } as Clasping } : {}) };
  };
}

interface Rig { bones: Record<string, THREE.Object3D>; meshes: readonly THREE.Object3D[] }
/** Once both bodies are drawn: the cloth goes together, then his fingers close on it; and where the thermostat is. */
export function createRailDress() {
  let on: { rig: Rig; set: (much: number) => void; /** His hand is on it, and has the measure of the leg. */ has?: boolean } | undefined;
  return function dress(scene: RailScene | undefined, rig: Rig | undefined, clasp: ((arm: Arm, how: Clasping) => void) | undefined, stat: THREE.Object3D | undefined) {
    if (!scene || !rig) { on?.set(0); on = undefined; return; }
    if (on?.rig !== rig) { on?.set(0); on = { rig, set: createGather(rig.bones, rig.meshes, 'Left').set }; }
    // (He measures the leg once, as his fingers begin to close: with the cloth already tight. As wide as it hangs, his hand would lie flat on nothing.)
    on.set(scene.clasp && clasp && !on.has ? 1 : scene.gathers);
    if (scene.clasp) clasp?.({ bones: rig.bones, meshes: rig.meshes, side: 'Left', limb: ['LowerLeg', 'Foot'] }, scene.clasp);
    on.has = !!scene.clasp && !!clasp;
    on.set(scene.gathers);
    if (!stat) return;
    const palm = rig.bones.RightMiddleProximal ?? rig.bones.RightHand, there = onStage(LIES.x, LIES.z);
    palm.updateWorldMatrix(true, false); palmAt.setFromMatrixPosition(palm.matrixWorld);
    // Between the thumb and the fingertips, as the hand is half closed in every clip: on the skin of each, in none of them.
    const wrist = world(rig.bones.RightHand, va), index = world(rig.bones.RightIndexProximal ?? palm, vb), little = world(rig.bones.RightLittleProximal ?? palm, vc);
    along.subVectors(palmAt, wrist).normalize(); out.subVectors(index, little).cross(along).normalize(); across.crossVectors(along, out);
    palmAt.addScaledVector(across, HOLDS_STAT.at[0]).addScaledVector(along, HOLDS_STAT.at[1]).addScaledVector(out, HOLDS_STAT.at[2]);
    inHand.setFromRotationMatrix(frame.makeBasis(across, along, out)).multiply(HOLDS_STAT.turn);
    stat.position.set(there.x, .03, there.z).lerp(palmAt, scene.stat); stat.position.y += .25 * Math.sin(Math.PI * scene.stat);
    stat.rotation.set(-Math.PI / 2, 0, .5); stat.quaternion.slerp(inHand, scene.stat);
  };
}
