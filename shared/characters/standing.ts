// M-138: how Sebi and Rada stand. The filmed Idle01 of M-067 was somebody with their hands on their hips; on these two bodies the hands
// hung in the air beside them, elbows out. Their arms hang down instead: every key of the arms is turned by the same amount, so
// the breathing and the shifting of the footage stay. The turns (in the parent bone's axes) are solved by tools/moves/hang.ts.
import * as THREE from 'three';

const CLIP = 'Idle01';
type Turn = readonly [number, number, number, number];
const TURNS: Partial<Record<string, Record<string, Turn>>> = { // made
  sebi: {
    LeftShoulder: [-0.1089, 0.0245, 0.0309, 0.9933],
    LeftUpperArm: [-0.3353, -0.1177, 0.2422, 0.9028],
    LeftLowerArm: [0.1379, -0.0115, 0.3693, 0.919],
    LeftHand: [0.0068, -0.2298, 0.1683, 0.9586],
    RightShoulder: [-0.124, -0.0268, -0.0089, 0.9919],
    RightUpperArm: [-0.291, 0.0835, -0.2531, 0.9189],
    RightLowerArm: [0.1414, 0.0144, -0.3934, 0.9083],
    RightHand: [-0.0352, 0.2092, -0.1329, 0.9682],
  },
  rada: {
    LeftShoulder: [0, 0, 0, 1],
    LeftUpperArm: [-0.1704, -0.4109, 0.2485, 0.8604],
    LeftLowerArm: [-0.0701, 0.0702, 0.4051, 0.9089],
    LeftHand: [-0.0051, -0.0089, -0.0026, 0.9999],
    RightShoulder: [0, 0, 0, 1],
    RightUpperArm: [-0.1927, 0.4818, -0.2247, 0.8247],
    RightLowerArm: [-0.0756, -0.0654, -0.4493, 0.8877],
    RightHand: [-0.0058, 0.1088, 0.0023, 0.994],
  },
};

/** The clip with the arms down; the clip itself when it is another one or somebody else's. */
export function armsDown(who: string, clip: THREE.AnimationClip) {
  const turns = clip.name === CLIP ? TURNS[who] : undefined;
  if (!turns) return clip;
  const copy = clip.clone(), by = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (const track of copy.tracks) {
    const [bone, what] = track.name.split('.'), turn = turns[bone];
    if (!turn || what !== 'quaternion') continue;
    // (A packed clip's numbers may be short integers.)
    const values = Float32Array.from(track.values);
    by.fromArray(turn).normalize();
    for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).normalize().premultiply(by).toArray(values, i);
    track.values = values;
  }
  return copy;
}
