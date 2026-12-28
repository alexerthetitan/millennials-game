// M-168: the two of them in chase 10, worked out by every screen for itself from the snapshot: one filmed scene in pieces (tools/moves/rail, shared/rail/moves),
// both bodies on one clock and from one place, so that his arm is where the shin is. Caught, his fingers close round the ankle as the two skins really lie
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
import { railChase, CUT, onStage, RAIL, railFloor } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Each part: its clip and its length. */
const CLIPS: Record<string, { clip: string; long: number }> = {
  run: { clip: 'Rail', long: 3 }, trip: { clip: 'RailTrip', long: 1.3 }, kick: { clip: 'RailKick', long: 1 }, vault: { clip: 'RailVault', long: 2.4 },
  fall: { clip: 'RailFall', long: 2.4 }, stomp: { clip: 'RailStomp', long: 1.3 }, up: { clip: 'RailUp', long: 4 }, taken: { clip: 'RailTaken', long: 3.5 },
};
/** Seconds one piece takes to go over into the next. */
const OVER = .1;
/** Seconds into `taken`: his fingers close round the ankle. */
const SHUTS = [2.07, 2.25] as const;
/** The thermostat: it stays in their right hand, and flies out of it as that hand goes down before them (seconds into `fall`), `THROWN` of the way at the speed it has from the hand, the rest as things fall. Where it stands then (the scene's metres), and which way the hand that takes it comes (radians). */
const DROPS = [.3, .56] as const, THROWN = .67, LIES = { x: -.82, z: 2.12, along: -.45 };
/** … and back into it as they get up (seconds into `up`). */
const PICKS = [.66, .7] as const;
/** Caught, their hand knocks it away as it claws at the floor (seconds into `taken`): over on its side, to the foot of the stairs, out of reach. */
const KNOCKS = [1.73, 2.13] as const, OFF = { x: -1.1, z: 1.5, turn: 2.2 } as const;
/** As they fall he has the ankle already, through the bars: closed so many seconds into `fall`; and open again as it is torn out (`stomp`), or as he lets go to
 *  come up after them (`taken`). */
const KEEPS = [.05, .2] as const, LETS = { stomp: .06, taken: .16 } as const;
/** … his left hand, from above: the palm down on the ankle, the fingers over to the far side, all the time he has it. */
const PALM = [Math.sin(-2.8), Math.cos(-2.8), 0] as const, keeps = () => ({ slant: .95, palm: PALM, over: [.5, 0, -1] } as const);
/** How far down the shin he has it. */
const HOLDS = TAKEN - .02;
/** How his hand lies: the palm from above, the fingers over to the far side. In the house's directions. */
const GRIP = { slant: .95, palm: [0, -1, -.3], over: [0, -.2, -1] } as const;

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), palmAt = new THREE.Vector3();
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), along = new THREE.Vector3(), across = new THREE.Vector3(), out = new THREE.Vector3(), inHand = new THREE.Quaternion(), frame = new THREE.Matrix4();
const world = (bone: THREE.Object3D, to: THREE.Vector3) => { bone.updateWorldMatrix(true, false); return to.setFromMatrixPosition(bone.matrixWorld); };
/** How the thermostat lies in the hand (across it, along it, out of the palm; metres from the middle finger's root), fitted to the skin: logs/m168/node/pinch.ts. */
const HOLDS_STAT = { at: [.013, -.06, .109], turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.364, -1.295, .13)) } as const;
/** On its edge on the floor, as a thing that thick comes to rest, turned so that a hand from above has it as it holds it: nothing jumps when they pick it up.
 *  `at` and `turn` in the scene's metres; `hand`: how that hand then lies (across, along, out of the palm), `palm`: the middle finger's root. */
export const STANDS = (() => {
  const inBox = HOLDS_STAT.turn.clone().invert(), over = new THREE.Quaternion(0, 0, 1, 0), d = new THREE.Vector3(0, 1, 0).applyQuaternion(inBox).applyQuaternion(over);
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), LIES.along - Math.atan2(d.x, d.z)).multiply(over), hand = turn.clone().multiply(inBox), at = new THREE.Vector3(LIES.x, .06, LIES.z);
  return { at, turn, hand, palm: new THREE.Vector3(...HOLDS_STAT.at).applyQuaternion(hand).negate().add(at) };
})();
/** Half as high as it stands, and half as thick. */
const THICK = { up: .06, flat: .025 } as const;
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
export interface RailScene extends Catching { gathers: number; stat: number; /** … through the air. */ flies: boolean; /** 0 to 1: knocked away over the floor. */ knocked: number }

export function createRailBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** The piece that was on, and where it had got to when the next one began. */
  let seen = { tick: -1, now: 0 }, part = '', was: { name: string; t: number } | undefined, last: { name: string; t: number } | undefined;
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): RailScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && railChase(state.moment) ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) { part = ''; was = last = undefined; return undefined; }
    // Between two of the server's ticks it goes on; in slow motion the ticks themselves are in between.
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + Math.max(0, Math.min(1, (now - seen.now) / TICK_MS)), piece = CLIPS[it.part], sec = Math.max(0, (tick - it.at) / HZ);
    if (!piece) return undefined;
    if (part !== it.part) { was = part && !(it.part === 'stomp' || part === 'stomp' && it.part === 'up') ? last : undefined; part = it.part; }
    // (Into `stomp`, and from there to `up`, the picture cuts: nothing goes over there.) At the cut the clip jumps from one flight to the next: no picture lies between the two.
    const ran = it.part === 'run' && sec < CUT ? Math.min(sec, CUT - .034) : it.part === 'run' ? Math.max(sec, CUT + .034) : sec;
    const t = Math.min(piece.long - .001, ran);
    last = { name: piece.clip, t };
    const share = was ? smooth(sec / OVER) : 1, you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    const pose = (who: Catcher, body: Intent): SlapPose | undefined => {
      // His arm lies where each of them's leg is: a clip of his own wherever that is not Alex's.
      const of = (name: string) => (who === 'sebi' ? clip(who, `${name}_${it.who}`) : undefined) ?? clip(who, name), mine = of(piece.clip), before = was && share < 1 ? of(was.name) : undefined;
      return mine && { clip: before ? between(before, was!.t, mine, t, share) : mine, t, weight: 1, x: RAIL.x - body.x, z: RAIL.z - body.z, turn: wrap(RAIL.yaw - body.yaw), whole: true, floor: (x, z) => railFloor(x, z, it.part === 'run' && sec < CUT) };
    };
    const his = pose('sebi', sebi), theirs = you && pose(it.who, you);
    if (!his || !theirs) return undefined;
    const lets = it.part === 'stomp' || it.part === 'taken' ? 1 - smooth(sec / LETS[it.part]) : 0, first = it.part === 'fall' || lets > 0;
    const holds = it.part === 'fall' ? smooth((sec - KEEPS[0]) / (KEEPS[1] - KEEPS[0])) : first ? lets : it.part === 'taken' ? smooth((sec - SHUTS[0]) / (SHUTS[1] - SHUTS[0])) : 0;
    const stat = it.part === 'taken' || it.part === 'stomp' ? 0 : it.part === 'up' ? smooth((sec - PICKS[0]) / (PICKS[1] - PICKS[0])) : it.part === 'fall' ? 1 - Math.max(0, Math.min(1, (sec - DROPS[0]) / (DROPS[1] - DROPS[0]))) : 1;
    return { victim: it.who, sebi: his, caught: theirs, gathers: holds, stat, flies: it.part === 'fall', knocked: it.part === 'taken' ? Math.max(0, Math.min(1, (sec - KNOCKS[0]) / (KNOCKS[1] - KNOCKS[0]))) : 0, ...(holds > 0 ? { clasp: { hand: 'Left', closed: holds, along: HOLDS, ...(first ? keeps() : GRIP) } as Clasping } : {}) };
  };
}

interface Rig { bones: Record<string, THREE.Object3D>; meshes: readonly THREE.Object3D[] }
/** Once both bodies are drawn: the cloth goes together, then his fingers close on it; and where the thermostat is. */
export function createRailDress() {
  let on: { rig: Rig; set: (much: number) => void; /** His hand is on it, and has the measure of the leg. */ has?: boolean } | undefined;
  /** Where it left their hand. */
  const left = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), known: false };
  return function dress(scene: RailScene | undefined, rig: Rig | undefined, clasp: ((arm: Arm, how: Clasping) => void) | undefined, stat: THREE.Object3D | undefined) {
    if (!scene || !rig) { on?.set(0); on = undefined; left.known = false; return; }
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
    // Let go, it falls on from where the hand was, as a thing falls.
    if (scene.flies && scene.stat < 1 && left.known) { palmAt.copy(left.at); inHand.copy(left.turn); } else { left.at.copy(palmAt); left.turn.copy(inHand); left.known = true; }
    stat.position.set(there.x, STANDS.at.y, there.z).lerp(palmAt, scene.stat); if (scene.flies) stat.position.y = THREE.MathUtils.lerp(STANDS.at.y, palmAt.y, 1 - THROWN * (1 - scene.stat) - (1 - THROWN) * (1 - scene.stat) ** 2);
    stat.quaternion.setFromAxisAngle(va.set(0, 1, 0), RAIL.yaw + Math.PI).multiply(STANDS.turn).slerp(inHand, scene.stat);
    if (!scene.knocked) return;
    // It slides until the floor has stopped it, and falls over on the way.
    const goes = 1 - (1 - scene.knocked) ** 2, tips = smooth(scene.knocked / .5) * Math.PI / 2, to = onStage(LIES.x + (OFF.x - LIES.x) * goes, LIES.z + (OFF.z - LIES.z) * goes);
    stat.position.set(to.x, THICK.up * Math.cos(tips) + THICK.flat * Math.sin(tips), to.z);
    stat.quaternion.multiply(inHand.setFromAxisAngle(va.set(1, 0, 0), tips)).premultiply(inHand.setFromAxisAngle(va.set(0, 1, 0), OFF.turn * goes));
  };
}
