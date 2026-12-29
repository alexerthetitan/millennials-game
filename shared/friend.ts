// M-198: a friend in somebody else's chase. Where Sebi (or the man of cockroaches) would have them now, one of the others gets one button, once in the
// scene: in time, and the chased one is away; not in time, and it goes on as it always did. With nobody else there nothing changes.
// The rules: `rescue` in shared/chases.ts and server/chase.ts. Here: who, where they stand, what they do, and the slipper they throw.
import * as THREE from 'three';
import { HELD, slipper } from './act1/props.ts';
import type { ChaseView } from './chases.ts';
import { HZ, TICK_MS, type Character } from './constants.ts';
import { FRIEND, LANDS, LEAVES } from './friendplace.ts';
import { friendIn } from './friends.ts';
import type { Snapshot } from './protocol.ts';
import { knocks } from './players/bathing.ts';
import type { SlapClip } from './players/slaps.ts';
import type { SlapPose } from './players/slapping.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds of the clip `Knock`: the fist is on the door at DOWN; it draws back so far before the first blow, and between two. (Further back it is in Rada's hat.) */
const DOWN = .63, BACK = .1, AGAIN = .1, QUICK = .7;
/** Three blows, one after the other, then it stays there: how far back it is, seconds into `lured`. */
const fist = (t: number) => { if (t < BACK) return BACK - t; const s = (t - BACK) * QUICK / AGAIN; return s >= 4 ? 0 : AGAIN * (1 - Math.abs(s % 2 - 1)); };
/** Seconds of the clip `Toss` with the arm drawn back, and a second of it per second of the picture. */
const DRAWN = .5;
/** Seconds of `RoachLight`: the torch still down; it burns so long after the press. */
const LOW = .15, SHINES = 1.15;

/** Their body, while they are in the picture. */
export function createFriend(clip: (who: Character, name: string) => SlapClip | undefined) {
  let seen = { tick: -1, now: 0 };
  return function update(state: Snapshot, now: number): { who: Character; pose: SlapPose } | undefined {
    const it = state.phase === 'playing' && state.moment?.kind === 'chase' ? state.moment as ChaseView : undefined, me = it?.friend && (state.players.find((p) => p.character === it.friend) ?? friendIn(state, it.friend));
    if (!it || !me) return undefined;
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const t = Math.max(0, (state.tick + Math.min(1, Math.max(0, now - seen.now) / TICK_MS) - it.at) / HZ), at = FRIEND[it.id]!;
    const on = (name: string, s: number, work?: SlapPose['work'], holds?: SlapPose['holds']): { who: Character; pose: SlapPose } | undefined => {
      const mine = clip(me.character, name);
      return mine && { who: me.character, pose: { clip: mine, t: s, weight: 1, ...(work ? { work } : {}), ...(holds ? { holds } : {}), x: at.x - me.x, z: at.z - me.z, turn: wrap(at.yaw - me.yaw), whole: true } };
    };
    switch (it.part) {
      // The fist draws back from the door; pressed, it comes down on it, and again and again.
      case 'knocks': case 'called': return on('Knock', DOWN - Math.min(BACK, t * .16), knocks(1));
      case 'lured': case 'fooled': return on('Knock', DOWN - fist(t), knocks(1));
      case 'throw': return on('Toss', Math.min(DRAWN, t * .7), undefined, { Right: 'Grip' });
      case 'thrown': return on('Toss', Math.min(1.95, DRAWN + t), undefined, { Right: t < LEAVES ? 'Grip' : 'Open' });
      case 'tumbles': return on('Toss', 1.95);
      case 'beam': return on('RoachLight', Math.min(LOW, t * .25));
      case 'shone': return on('RoachLight', Math.min(LOW + .75, LOW + t));
    }
    return undefined;
  };
}
/** In their fist as in Sebi's, but its toe up along the fingers: drawn back it would be in their neck. */
const GRIP = (() => {
  const heel = new THREE.Vector3(0, 0, .1), palm = HELD.at.clone().sub(heel.clone().applyQuaternion(HELD.turn)), turn = HELD.turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -1.2));
  return { at: heel.applyQuaternion(turn).add(palm), turn };
})();
/** How bright their torch is, seconds into `shone`. */
export const beamAt = (part: string, sec: number) => part === 'shone' && sec < SHINES ? smooth((sec - .1) / .06) : 0;

/** The slipper: in their fist, through the air, off his head and down. */
export function createFriendShoe() {
  const shoe = slipper(), from = new THREE.Vector3(), to = new THREE.Vector3(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), side = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3();
  let flew: number | undefined;
  shoe.name = 'slipperFriend'; shoe.visible = false;
  return {
    mesh: shoe,
    /** `hand`: the thrower's right one; `head`: his. Both as they are drawn now. */
    update(state: Snapshot, now: number, hand?: THREE.Object3D, head?: THREE.Object3D) {
      const it = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'stairs' ? state.moment : undefined;
      shoe.visible = !!it && !!hand && (it.part === 'throw' || it.part === 'thrown');
      if (!shoe.visible) { flew = undefined; return; }
      const t = it!.part === 'thrown' ? (state.tick - it!.at) / HZ : -1;
      if (t < LEAVES) {
        hand!.getWorldQuaternion(turn); hand!.getWorldPosition(from).add(p.copy(GRIP.at).applyQuaternion(turn)); turn.multiply(GRIP.turn);
        shoe.position.copy(from); shoe.quaternion.copy(turn);
        return;
      }
      if (head && (flew === undefined || t < LANDS)) { head.getWorldPosition(to).setY(to.y + .08); flew = now; }
      const k = Math.min(1, (t - LEAVES) / (LANDS - LEAVES)), after = Math.max(0, t - LANDS);
      shoe.position.lerpVectors(from, to, k).setY(from.y + (to.y - from.y) * k + .12 * Math.sin(Math.PI * k) + after * 1.6 - 4.9 * after * after);
      // Off his head it comes back a little and to the side.
      shoe.position.x -= after * .9; shoe.position.z += after * .7;
      shoe.quaternion.copy(spin.setFromAxisAngle(side, (t - LEAVES) * 17)).multiply(turn);
    },
  };
}
