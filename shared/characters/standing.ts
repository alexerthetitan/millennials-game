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
    LeftUpperArm: [-0.1501, -0.3679, 0.2538, 0.8819],
    LeftLowerArm: [-0.0701, 0.0702, 0.4051, 0.9089],
    LeftHand: [-0.0051, -0.0089, -0.0026, 0.9999],
    RightShoulder: [0, 0, 0, 1],
    RightUpperArm: [-0.1745, 0.4409, -0.24, 0.8471],
    RightLowerArm: [-0.0756, -0.0654, -0.4493, 0.8877],
    RightHand: [-0.0058, 0.1088, 0.0023, 0.994],
  },
};

/** Idle01 of Rada, Klax and Marica stands bent forward with bent knees, like somebody about to sit down. One turn for each of these
 *  bones and one move of the hips (in their parent's units) over the whole clip bring them upright. The legs then go, key by key, to
 *  where the footage has the feet; Marica's stand `closer` than in it (his is a stride of 31 cm). `legs`: hip, knee and ankle, each from
 *  the bone above. */
type Spot = readonly [number, number, number];
interface Upright { hips: Spot; closer: Spot; turns: Record<string, Turn>; legs: Record<'Left' | 'Right', readonly [Spot, Spot, Spot]>;
  /** A stretch of the footage (s) that says too much: these bones keep so much of what they do there, from the straight way between its
   *  two ends. Klax bowed far down, like somebody with a stomach ache: a look at the floor is left. */
  less?: { from: number; to: number; keep: Record<string, number> } }
const UPRIGHT: Partial<Record<string, Upright>> = { // solved
  rada: { hips: [-0.0001,0.0138,-0.035], closer: [0,0,0], legs: {"Left":[[0.09658,-0.02033,0.00305],[0,0.4374,0],[0,0.40936,0]],"Right":[[-0.09658,-0.02033,0.00305],[0,0.43735,0],[0,0.40911,0]]}, turns: {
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
  klax: { hips: [-0.0002,0.0247,-0.04], closer: [0,0,0], legs: {"Left":[[0.08708,-0.01833,-0.00458],[0,0.39561,0],[0,0.36896,0]],"Right":[[-0.08708,-0.01833,-0.00458],[0,0.39515,0],[0,0.36933,0]]},
    less: {"from":0.3,"to":2.7,"keep":{"Hips":0.15,"Spine":0.15,"Chest":0.15,"UpperChest":0.15,"Neck":0.45,"Head":0.45,"LeftShoulder":0.2,"LeftUpperArm":0.2,"LeftLowerArm":0.2,"LeftHand":0.2,"RightShoulder":0.2,"RightUpperArm":0.2,"RightLowerArm":0.2,"RightHand":0.2}}, turns: {
    Hips: [-0.0305, 0, 0.0002, 0.9995],
    Spine: [-0.0305, -0.001, 0.0001, 0.9995],
    Head: [-0.0341, 0.0027, -0.007, 0.9994],
    LeftUpperArm: [0.0114, 0.0598, 0.0048, 0.9981],
    RightUpperArm: [0.0016, -0.0587, -0.0166, 0.9981],
    LeftUpperLeg: [0.0721, 0.0009, 0.005, 0.9974],
    LeftLowerLeg: [-0.1408, 0.0001, -0.0093, 0.99],
    LeftFoot: [0.0992, -0.0003, 0.0086, 0.995],
    RightUpperLeg: [0.0869, 0.0106, 0.0008, 0.9962],
    RightLowerLeg: [-0.1727, -0.0004, 0.0168, 0.9848],
    RightFoot: [0.1164, 0.0026, -0.0111, 0.9931],
  } },
  marica: { hips: [-0.0005,0.0287,-0.025], closer: [-0.00168,0,-0.07998], legs: {"Left":[[0.09975,-0.021,0.00315],[0,0.45204,0],[0,0.42239,0]],"Right":[[-0.09975,-0.021,0.00315],[0,0.45246,0],[0,0.42184,0]]}, turns: {
    Hips: [-0.0305, 0, 0.0006, 0.9995],
    Spine: [-0.0305, -0.0006, 0.0001, 0.9995],
    Head: [-0.0253, -0.0003, -0.0067, 0.9997],
    LeftUpperArm: [0.0185, 0.0534, 0.023, 0.9981],
    RightUpperArm: [-0.0063, -0.0529, -0.0299, 0.9981],
    LeftUpperLeg: [0.1254, 0.0004, 0.0014, 0.9921],
    LeftLowerLeg: [-0.1255, -0.0003, -0.0087, 0.9921],
    LeftFoot: [0.0309, -0.0006, 0.0019, 0.9995],
    RightUpperLeg: [0.0209, 0.002, 0.0008, 0.9998],
    RightLowerLeg: [-0.1082, 0.0002, 0.007, 0.9941],
    RightFoot: [0.1176, 0.0025, -0.0066, 0.993],
  } },
};

/** Their standing clip upright; any other as it is. */
export function upright(who: string, clip: THREE.AnimationClip) {
  const by = clip.name === 'Idle01' ? UPRIGHT[who] : undefined;
  return by ? stand(clip, by) : clip;
}

/** Turns a leg so that its ankle comes to `foot`, the knee out where it was. */
export function bendTo(hip: THREE.Vector3, knee: THREE.Vector3, ankle: THREE.Vector3, foot: THREE.Vector3, upper: THREE.Quaternion, lower: THREE.Quaternion) {
  const a = knee.distanceTo(hip), b = ankle.distanceTo(knee), line = foot.clone().sub(hip), d = Math.min(line.length(), a + b - 1e-4), swing = new THREE.Quaternion();
  line.normalize();
  const bend = knee.clone().sub(hip), cos = (a * a + d * d - b * b) / (2 * a * d);
  bend.addScaledVector(line, -bend.dot(line)).normalize();
  const goal = hip.clone().addScaledVector(line, a * cos).addScaledVector(bend, a * Math.sqrt(Math.max(0, 1 - cos * cos)));
  swing.setFromUnitVectors(knee.clone().sub(hip).normalize(), goal.clone().sub(hip).normalize());
  upper.premultiply(swing); lower.premultiply(swing);
  const shin = ankle.clone().sub(knee).applyQuaternion(swing).normalize();
  lower.premultiply(swing.setFromUnitVectors(shin, foot.clone().sub(goal).normalize()));
}

export function stand(clip: THREE.AnimationClip, by: Upright) {
  const copy = clip.clone(), find = (it: THREE.AnimationClip, name: string) => it.tracks.find((track) => track.name === name)!;
  const full = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (const track of copy.tracks) {
    const [bone, what] = track.name.split('.'), turn = by.turns[bone];
    if (bone === 'Hips' && what === 'position') track.values = Float32Array.from(track.values, (x, i) => x + by.hips[i % 3]);
    if (!turn || what !== 'quaternion') continue;
    const values = Float32Array.from(track.values);
    full.fromArray(turn).normalize();
    for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).normalize().premultiply(full).toArray(values, i);
    track.values = values;
  }
  if (by.less) for (const track of copy.tracks) {
    const { from, to, keep } = by.less, [bone, what] = track.name.split('.'), much = what === 'quaternion' ? keep[bone] : undefined;
    if (much === undefined) continue;
    const at = (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant(), [a, b] = [from, to].map((t) => new THREE.Quaternion().fromArray(at.evaluate(t)).normalize());
    const values = Float32Array.from(track.values);
    track.times.forEach((t, i) => { if (t > from && t < to) a.clone().slerp(b, (t - from) / (to - from)).slerp(q.fromArray(values, i * 4).normalize(), much).toArray(values, i * 4); });
    track.values = values;
  }
  const times = Float32Array.from(find(clip, 'Hips.quaternion').times), v = () => new THREE.Vector3();
  const reader = (it: THREE.AnimationClip, name: string) => (find(it, name) as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant();
  for (const [side, away] of [['Left', 1], ['Right', -1]] as const) {
    const names = ['UpperLeg', 'LowerLeg', 'Foot'].map((part) => `${side}${part}.quaternion`), at = by.legs[side].map((spot) => new THREE.Vector3(...spot));
    const out = names.map(() => new Float32Array(times.length * 4));
    /** Hip, knee and ankle, and how the hips and these three are turned, in the axes of the hips' parent. */
    const chain = (it: THREE.AnimationClip) => {
      const place = reader(it, 'Hips.position'), read = ['Hips.quaternion', ...names].map((name) => reader(it, name));
      return (t: number) => {
        const p = v().fromArray(place.evaluate(t)), turns: THREE.Quaternion[] = [], points: THREE.Vector3[] = [];
        for (const [i, one] of read.entries()) {
          const own = new THREE.Quaternion().fromArray(one.evaluate(t)).normalize();
          if (i) points.push(p.add(at[i - 1].clone().applyQuaternion(turns[i - 1])).clone());
          turns.push(i ? turns[i - 1].clone().multiply(own) : own);
        }
        return { turns, points };
      };
    };
    const film = chain(clip), now = chain(copy);
    for (const [i, t] of times.entries()) {
      const { turns: filmed, points: [, , foot] } = film(t), { turns: [hips, upper, lower], points: [hip, knee, ankle] } = now(t);
      foot.addScaledVector(v().fromArray(by.closer), away);
      bendTo(hip, knee, ankle, foot, upper, lower);
      [hips, upper, lower, filmed[3]].forEach((turn, k, all) => { if (k) all[k - 1].clone().invert().multiply(turn).toArray(out[k - 1], i * 4); });
    }
    names.forEach((name, k) => {
      copy.tracks[copy.tracks.indexOf(find(copy, name))] = new THREE.QuaternionKeyframeTrack(name, times as unknown as number[], out[k] as unknown as number[]);
    });
  }
  return copy;
}

/** The clip with the arms down; the clip itself when it is another one or somebody else's. */
export function armsDown(who: string, clip: THREE.AnimationClip) {
  const when = CLIPS[clip.name], turns = when && TURNS[who];
  if (!turns) return upright(who, clip);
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
