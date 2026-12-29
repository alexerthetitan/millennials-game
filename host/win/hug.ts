// M-204: the four in each other's arms after Sebi burnt. How the arms go is off a film of friends in a group hug (Mixkit 4709, "Mixkit Stock
// Video Free License"), the woman in the grey hoodie, seconds 2.4 to 4.0: up before her with the hands high, wide open, over the shoulders of the two
// beside her; and those two, who go round her waist. Read by eye off its pictures, joint by joint (a tracker loses her as the arms close); how far an
// arm points away from the camera is what its length there leaves over. The hands end on the others' backs, as they stand here.
import * as THREE from 'three';
import type { Body } from '../opening/body.ts';
import { V, type Side } from './puppet.ts';

type Way = readonly [out: number, up: number, ahead: number];
interface Key { at: number; upper: Way; fore: Way }
/** Seconds of the film; which way the upper arm and the forearm point: outwards, up, ahead. */
const OVER: readonly Key[] = [
  { at: 2.0, upper: [.2, -.95, .2], fore: [0, -.1, 1] },
  { at: 2.4, upper: [.5, -.78, .35], fore: [-.24, .72, .62] },
  { at: 3.0, upper: [.66, -.66, .3], fore: [0, .72, .68] },
  { at: 3.2, upper: [.76, -.5, .42], fore: [.42, .62, .62] },
  { at: 3.4, upper: [.8, -.18, .55], fore: [.62, .3, .72] },
  { at: 3.6, upper: [.8, .02, .58], fore: [.72, .1, .68] },
];
const ROUND: readonly Key[] = [
  { at: 2.0, upper: [.15, -.96, .15], fore: [0, -.5, .85] },
  { at: 2.6, upper: [.3, -.9, .3], fore: [.1, -.35, .93] },
  { at: 3.0, upper: [.55, -.75, .35], fore: [.5, -.3, .8] },
  { at: 3.4, upper: [.7, -.6, .38], fore: [.72, -.2, .66] },
  { at: 3.6, upper: [.74, -.52, .42], fore: [.8, -.12, .58] },
];
/** From here to there the hands find the backs. */
const LANDS = [3.25, 4.1] as const;
const { smoothstep } = THREE.MathUtils;

function wayAt(keys: readonly Key[], t: number, what: 'upper' | 'fore', sign: number, turn: THREE.Quaternion) {
  const i = Math.max(0, keys.findLastIndex((it) => it.at <= t)), a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], k = a === b ? 0 : smoothstep(t, a.at, b.at);
  const v = V(...a[what]).lerp(V(...b[what]), k).normalize();
  v.x *= sign;
  return v.applyQuaternion(turn);
}

/** Where a hand lies on somebody's back: `side` of theirs it comes from (+1: their left), metres from the middle toward it, how far under the
 *  shoulders' height, and behind the middle of the body. */
export interface Back { across: number; under: number; behind: number }
/** `share`: how much of it this body does. */
export function embrace(body: Body, side: Side, other: Body, over: boolean, film: number, { across, under, behind }: Back, share = 1) {
  const sign = side === 'Left' ? 1 : -1, from = body.spot(side + 'UpperArm'), long = [from.distanceTo(body.spot(side + 'LowerArm')), body.spot(side + 'LowerArm').distanceTo(body.spot(side + 'Hand'))];
  const keys = over ? OVER : ROUND, elbow = from.clone().addScaledVector(wayAt(keys, film, 'upper', sign, body.root.quaternion), long[0]), hand = elbow.clone().addScaledVector(wayAt(keys, film, 'fore', sign, body.root.quaternion), long[1]);
  const lands = smoothstep(film, ...LANDS);
  if (lands <= 0) { body.arm(side, hand, elbow, share * smoothstep(film, 2, 2.4)); return; }
  // In a ring whoever is on my left has me on their right.
  const chest = other.spot('UpperChest'), out = other.way(1, 0, 0), back = other.way(0, 0, -1);
  const to = chest.clone().addScaledVector(out, -sign * across).addScaledVector(back, behind);
  to.y = other.spot('LeftUpperArm').y - under;
  // Not through them on the way: outside round their back.
  const at = hand.clone().lerp(to, lands).addScaledVector(back, .1 * Math.sin(lands * Math.PI));
  const pole = elbow.clone().lerp(from.clone().add(to).multiplyScalar(.5).add(V(0, over ? .3 : -.2, 0)).addScaledVector(back, over ? .3 : .25), lands);
  // The palm on their back, the fingers on along it.
  // (Round a waist they come to where the back turns into the side.)
  const round = over ? 0 : .55, palm = back.clone().multiplyScalar(-1).addScaledVector(out, sign * round).normalize(), fingers = out.clone().multiplyScalar(sign).addScaledVector(back, round).addScaledVector(V(0, over ? -.55 : .12, 0), 1).normalize();
  // From how the hand is at the end of the arm the film gives.
  body.arm(side, hand, elbow, share);
  const q = body.palm(side), f0 = V(0, 0, 0).setFromMatrixColumn(q, 0), p0 = V(0, 0, 0).setFromMatrixColumn(q, 1);
  body.arm(side, at, pole, share, f0.lerp(fingers, lands).normalize(), p0.lerp(palm, lands).normalize());
}
