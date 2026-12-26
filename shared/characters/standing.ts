// M-138: how Sebi and Rada stand. The filmed Idle01 of M-067 was somebody with their hands on their hips; on these two bodies the hands
// hung in the air beside them, elbows out. Their arms hang down instead: every key of the arms is turned by the same amount, so
// the breathing and the shifting of the footage stay. The turns (in the parent bone's axes) are solved by tools/moves/hang.ts.
import * as THREE from 'three';

/** The clips of that footage. Rada's hand to his hat begins and ends in the same stance: the arm that goes up has the turn until it
 *  does, and again when it is down (seconds: goes, is gone, comes, is back). The other arm has it all along. */
const CLIPS: Record<string, { Left?: Times; Right?: Times }> = { Idle01: {}, IdleHat: { Right: [.4, 1.15, 3.5, 3.85] } };
type Times = readonly [number, number, number, number];
const { smoothstep } = THREE.MathUtils;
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
    LeftUpperArm: [-0.1502, -0.3679, 0.2538, 0.8818],
    LeftLowerArm: [-0.0701, 0.0702, 0.4051, 0.9089],
    LeftHand: [-0.0051, -0.0089, -0.0026, 0.9999],
    RightShoulder: [0, 0, 0, 1],
    RightUpperArm: [-0.1744, 0.4409, -0.2399, 0.8471],
    RightLowerArm: [-0.0756, -0.0654, -0.4493, 0.8877],
    RightHand: [-0.0058, 0.1088, 0.0023, 0.994],
  },
};

/** Rada's Idle01 stands bent forward with bent knees, like somebody about to sit down. One turn for each of these bones and one move of
 *  the hips (in their parent's units) over the whole clip bring him upright; the feet stay where the footage has them. */
const UPRIGHT: Partial<Record<string, { hips: readonly [number, number, number]; turns: Record<string, Turn> }>> = { // solved
  rada: { hips: [-0.0001, 0.0138, -0.035], turns: {
    Hips: [-0.0262, 0, 0, 0.9997],
    Spine: [-0.0261, -0.0017, 0.0001, 0.9997],
    Head: [-0.0262, -0.0008, -0.0008, 0.9997],
    LeftUpperLeg: [0.0362, 0.0046, -0.0004, 0.9993],
    LeftLowerLeg: [-0.0643, -0.0003, -0.0055, 0.9979],
    LeftFoot: [0.0541, 0.0015, 0.0037, 0.9985],
    RightUpperLeg: [0.0577, 0.0024, -0.0008, 0.9983],
    RightLowerLeg: [-0.1079, 0.0001, 0.0094, 0.9941],
    RightFoot: [0.0766, -0.0006, -0.0063, 0.997],
  } },
};

/** Rada's standing clip upright; any other as it is. */
export function upright(who: string, clip: THREE.AnimationClip) {
  const by = clip.name === 'Idle01' ? UPRIGHT[who] : undefined;
  if (!by) return clip;
  const copy = clip.clone(), full = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (const track of copy.tracks) {
    const [bone, what] = track.name.split('.'), turn = by.turns[bone];
    if (bone === 'Hips' && what === 'position') track.values = Float32Array.from(track.values, (x, i) => x + by.hips[i % 3]);
    if (!turn || what !== 'quaternion') continue;
    const values = Float32Array.from(track.values);
    full.fromArray(turn).normalize();
    for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).normalize().premultiply(full).toArray(values, i);
    track.values = values;
  }
  return copy;
}

/** The clip with the arms down; the clip itself when it is another one or somebody else's. */
export function armsDown(who: string, clip: THREE.AnimationClip) {
  const when = CLIPS[clip.name], turns = when && TURNS[who];
  if (!turns) return clip;
  const copy = upright(who, clip).clone(), full = new THREE.Quaternion(), by = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (const track of copy.tracks) {
    const [bone, what] = track.name.split('.'), turn = turns[bone];
    if (!turn || what !== 'quaternion') continue;
    // (A packed clip's numbers may be short integers.)
    const values = Float32Array.from(track.values);
    full.fromArray(turn).normalize();
    const up = when[bone.startsWith('Left') ? 'Left' : 'Right'];
    for (let i = 0; i < values.length; i += 4) {
      const t = track.times[i / 4];
      by.identity().slerp(full, up ? 1 - smoothstep(t, up[0], up[1]) + smoothstep(t, up[2], up[3]) : 1);
      q.fromArray(values, i).normalize().premultiply(by).toArray(values, i);
    }
    track.values = values;
  }
  return copy;
}
