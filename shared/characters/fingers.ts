// M-066: the finger layer: a hand's clip (Hand<Hold>_L or _R in the models' files) over whatever the body plays, on the fingers of that
// hand only. Every frame: back(), the mixer and all that turns a bone, the driver, then lay(). The clips go from a loose hand to
// the pose and stay there: the pose is used, with a fade of its own. Press is a row of small taps and runs on.
import * as THREE from 'three';

export type Hold = 'Grip' | 'Pinch' | 'Press' | 'Open' | 'Fist' | 'Candle';
export type Side = 'Left' | 'Right';
/** What each hand is at; a hand left out does what the body's clip or its loose rest says. */
export type Holds = Partial<Record<Side, Hold>>;
const FADE = .15;

/** Between the two hands' fingers: where something they carry together sits. */
export function betweenHands(bones: Record<string, THREE.Object3D>, out: THREE.Vector3) {
  const left = bones.LeftMiddleIntermediate ?? bones.LeftHand, right = bones.RightMiddleIntermediate ?? bones.RightHand;
  return left && right ? right.getWorldPosition(out).add(left.getWorldPosition(other)).multiplyScalar(.5) : undefined;
}
const other = new THREE.Vector3();

export function createFingers(bones: Record<string, THREE.Object3D>, clips: readonly THREE.AnimationClip[]) {
  const layers = clips.flatMap((clip) => {
    const [, hold, letter] = /^Hand(Grip|Pinch|Press|Open|Fist|Candle)_([LR])$/.exec(clip.name) ?? [];
    if (!hold) return [];
    const side: Side = letter === 'L' ? 'Left' : 'Right', own = new RegExp(`^${side}(Index|Middle|Ring|Little|Thumb)\\w+\\.quaternion$`);
    const fingers = clip.tracks.filter((track) => own.test(track.name) && bones[track.name.split('.')[0]])
      .map((track) => ({ bone: bones[track.name.split('.')[0]], turn: new THREE.QuaternionLinearInterpolant(track.times, track.values, 4) }));
    return [{ hold, side, length: clip.duration, fingers, weight: 0, t: 0 }];
  });
  const under = new Map<THREE.Object3D, THREE.Quaternion>(), goal = new THREE.Quaternion();
  return {
    /** The fingers as the clips left them: first of all in a frame, before a clip starts or stops and before the mixer, which
     *  writes a bone only when its own value changed. */
    back() {
      for (const [bone, q] of under) bone.quaternion.copy(q);
      under.clear();
    },
    lay(dt: number, holds: Holds = {}) {
      for (const layer of layers) {
        const on = holds[layer.side] === layer.hold;
        if (!on && !layer.weight) continue;
        layer.t = layer.weight ? layer.t + dt : 0;
        layer.weight = THREE.MathUtils.clamp(layer.weight + (on ? dt : -dt) / FADE, 0, 1);
        if (!layer.weight) continue;
        const at = layer.hold === 'Press' ? layer.t % layer.length : layer.length;
        for (const { bone, turn } of layer.fingers) {
          if (!under.has(bone)) under.set(bone, bone.quaternion.clone());
          bone.quaternion.slerp(goal.fromArray(turn.evaluate(at) as unknown as number[]).normalize(), layer.weight);
        }
      }
    },
  };
}
