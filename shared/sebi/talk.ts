// M-031: Sebi's talk director (ported from Art/Characters/Sebi/preview/talkdirector.js, Xer's own code; same planner,
// same numbers). While a line plays: gesture chunks cut from the talk clips with crossfades (never the same twice in a
// row), their strength following the voice's loudness, nods on stressed syllables, a slow head drift, glances, blinks.
// planLine() is plain maths; setupTalkActions / driveTalk / applyProcedural are the three.js glue.
import * as THREE from 'three';

export type TalkPhase = 'comedy' | 'lecture' | 'unease' | 'horror' | 'win';
type ClipInfo = { gain: number; torso: number; head: number; loop: boolean };

export const CLIP_INFO: Record<string, ClipInfo> = {
  Talk: { gain: 1, torso: 1, head: 0, loop: true }, Talk_Mirror: { gain: 1, torso: 1, head: 0, loop: true },
  TalkF: { gain: 1, torso: 1, head: 0, loop: true }, TalkF_Mirror: { gain: 1, torso: 1, head: 0, loop: true },
  MxTalk1: { gain: .7, torso: .5, head: 0, loop: false }, MxTalk2: { gain: .7, torso: .5, head: 0, loop: false },
  MxTalk3: { gain: .7, torso: .5, head: 0, loop: false }, MxSecret: { gain: .55, torso: .25, head: 0, loop: false },
  MxShrug: { gain: .7, torso: .4, head: .4, loop: false }, MxPoint1: { gain: .65, torso: .4, head: 0, loop: false },
  MxPoint2: { gain: .6, torso: .2, head: 0, loop: false }, MxNodYes: { gain: .7, torso: .4, head: .6, loop: false },
  MxSarcNod: { gain: .7, torso: .4, head: .6, loop: false }, MxArgue1: { gain: .65, torso: .45, head: 0, loop: false },
  MxArgue2: { gain: .65, torso: .45, head: 0, loop: false }, MxAngry: { gain: .6, torso: .4, head: 0, loop: false },
  MxAngryPoint: { gain: .6, torso: .35, head: 0, loop: false }, MxYell: { gain: .6, torso: .35, head: 0, loop: false },
  MxDismiss: { gain: .65, torso: .3, head: .3, loop: false }, MxHeadShake: { gain: .6, torso: .4, head: .6, loop: false },
  MxNo: { gain: .6, torso: .4, head: .6, loop: false }, MxDisappointed: { gain: .6, torso: .3, head: .3, loop: false },
};
const TALK_CLIPS = Object.keys(CLIP_INFO);
const POOLS: Record<TalkPhase, string[]> = {
  comedy: ['Talk_Mirror', 'TalkF', 'MxShrug', 'MxPoint1', 'MxSecret', 'MxTalk2', 'MxTalk3', 'MxShrug', 'MxPoint1', 'MxSarcNod'],
  lecture: ['MxArgue1', 'MxArgue2', 'MxAngry', 'MxAngryPoint', 'MxYell', 'MxDismiss', 'MxHeadShake', 'MxNo', 'MxPoint2', 'MxTalk1', 'Talk', 'TalkF'],
  unease: ['MxDisappointed', 'MxTalk2', 'MxTalk3', 'TalkF', 'TalkF_Mirror', 'MxNo', 'MxShrug'],
  horror: ['Talk', 'TalkF', 'MxTalk2', 'MxDisappointed'],
  win: ['Talk', 'Talk_Mirror', 'TalkF', 'MxTalk1', 'MxTalk3', 'MxShrug', 'MxNodYes', 'MxPoint1'],
};
const HEAD = /^(Neck|Head)$/;
// M-031 step 5: the fingers keep the model's relaxed pose; no clip moves them.
const FINGER = /(Thumb|Index|Middle|Ring|Little)/;
/** Bones the gestures may move: the legs and hips stay on the idle, the neck and head are the procedural layer's. */
const UPPER_BODY = /^(Spine|Chest|UpperChest|(Left|Right)(Shoulder|UpperArm|LowerArm|Hand))/;

const STYLES: Record<TalkPhase, { arm: number; speed: [number, number]; chunk: [number, number]; xfade: number; rest: number;
  nod: number; roll: number; drift: number; glance: number; glanceGap: [number, number]; breath: number; blinkGap: [number, number];
  slow?: boolean }> = {
  comedy: { arm: 1.2, speed: [.9, 1.12], chunk: [1.4, 2.6], xfade: .4, rest: .18, nod: 4.5, roll: 2.5, drift: 1, glance: 1, glanceGap: [1.2, 2.8], breath: 1, blinkGap: [2, 4.5] },
  lecture: { arm: 1.6, speed: [1, 1.2], chunk: [1.2, 2.2], xfade: .35, rest: .3, nod: 6.5, roll: 2, drift: .8, glance: .6, glanceGap: [1.6, 3.2], breath: 1.1, blinkGap: [2.2, 4.5] },
  unease: { arm: .45, speed: [.75, .9], chunk: [2, 3], xfade: .5, rest: .05, nod: 2.5, roll: 3, drift: 1.4, glance: 1.5, glanceGap: [.8, 1.8], breath: 1.4, blinkGap: [1.2, 3] },
  horror: { arm: .12, speed: [.55, .7], chunk: [2.6, 3.4], xfade: .6, rest: 0, nod: 1.2, roll: 5, drift: 2.2, glance: 0, glanceGap: [9, 9], breath: .6, blinkGap: [6, 9], slow: true },
  win: { arm: 1.2, speed: [.95, 1.15], chunk: [1.4, 2.4], xfade: .4, rest: .2, nod: 5, roll: 2.5, drift: 1, glance: .8, glanceGap: [1.4, 3], breath: 1, blinkGap: [2, 4.5] },
};

function rng(seed: number) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };

type Chunk = { clip: string; start: number; end: number; offset: number; speed: number; xfade: number; l: number; r: number;
  g: number; tw: number; hw: number; loop: boolean };
export type Plan = { dur: number; fps: number; env: number[]; arm: number[]; chunks: Chunk[]; nods: { t: number; pitch: number; roll: number; yaw: number }[];
  glances: { t: number; hold: number; yaw: number; pitch: number }[]; blinks: number[]; drift: number; slow: boolean; gain: number;
  breath: number; ph: number[] };
export type TalkState = { chunks: { clip: string; time: number; weight: number; l: number; r: number; tw: number; hw: number }[];
  armW: number; head: { pitch: number; roll: number; yaw: number }; eye: { yaw: number; pitch: number }; chest: number; blink: number;
  /** The voice's loudness now, 0 to 1. */
  loud: number };

export function planLine({ env, fps = 30, phase = 'comedy', seed = 1, clipLen }:
  { env: number[]; fps?: number; phase?: TalkPhase; seed?: number; clipLen: Record<string, number> }): Plan {
  const st = STYLES[phase] ?? STYLES.comedy;
  const R = rng(seed);
  const rr = (a: number, b: number) => a + (b - a) * R();
  const n = env.length, dur = n / fps;
  // 1. gesture strength: an envelope follower (fast attack, slow release); pauses relax the arms.
  const arm: number[] = new Array(n);
  let f = 0;
  const att = 1 - Math.exp(-1 / (fps * .08)), rel = 1 - Math.exp(-1 / (fps * .45));
  for (let i = 0; i < n; i++) { const e = env[i]; f += (e - f) * (e > f ? att : rel); arm[i] = st.rest + (1 - st.rest) * Math.pow(clamp(f * 1.25), .8); }
  // 2. gesture chunks: a random clip (never the same twice in a row), random start and speed.
  const chunks: Chunk[] = [];
  const recent: string[] = [];
  let t = -.35, prev: string | null = null;
  while (t < dur + .6) {
    const want = (POOLS[phase] ?? POOLS.comedy).filter((c) => clipLen[c]);
    let pool = want.filter((c) => c !== prev && !recent.includes(c));
    if (!pool.length) pool = want.filter((c) => c !== prev);
    if (!pool.length) pool = TALK_CLIPS.filter((c) => c !== prev && clipLen[c]);
    if (!pool.length) break;
    const clip = pool[Math.floor(R() * pool.length)];
    const info = CLIP_INFO[clip];
    const len = rr(st.chunk[0], st.chunk[1]), speed = rr(st.speed[0], st.speed[1]);
    const sr = R(), both = info.loop ? .4 : .75;
    const side = sr < both ? [1, 1] : sr < (1 + both) / 2 ? [1, .2] : [.2, 1];
    const span = (len + 2 * st.xfade) * speed;
    const offset = info.loop ? rr(0, clipLen[clip]) : rr(0, Math.max(0, clipLen[clip] - span));
    chunks.push({ clip, start: t, end: t + len + st.xfade, offset, speed, xfade: st.xfade, l: side[0], r: side[1], g: info.gain,
      tw: info.torso, hw: info.head, loop: info.loop });
    recent.push(clip);
    if (recent.length > 3) recent.shift();
    prev = clip;
    t += len;
  }
  // 3. nods on stressed syllables (sharp rises of the envelope).
  const nods: Plan['nods'] = [];
  let last = -9;
  const k = Math.max(1, Math.round(fps * .1));
  for (let i = k; i < n; i++) {
    const rise = env[i] - env[i - k];
    if (rise > .28 && env[i] > .5 && i / fps - last > .45) {
      last = i / fps;
      nods.push({ t: last, pitch: st.nod * (.55 + .45 * env[i]) * (R() < .85 ? 1 : -.6), roll: st.roll * .5 * (R() * 2 - 1), yaw: st.roll * .4 * (R() * 2 - 1) });
    }
  }
  // 4. glances and blinks.
  const glances: Plan['glances'] = [];
  if (st.glance > 0) {
    for (let g = rr(.3, 1.2); g < dur + 1; g += rr(st.glanceGap[0], st.glanceGap[1])) {
      glances.push({ t: g, hold: rr(.35, 1.1), yaw: (R() < .5 ? -1 : 1) * rr(4, 9) * st.glance, pitch: rr(-3, 2.5) * st.glance });
    }
  }
  const blinks: number[] = [];
  for (let b = rr(.4, 1.5); b < dur + 2; b += rr(st.blinkGap[0], st.blinkGap[1])) blinks.push(b);
  for (const c of chunks) if (R() < .25 && c.start > 0 && c.start < dur) blinks.push(c.start + .05);
  blinks.sort((a, b) => a - b);
  return { dur, fps, env, arm, chunks, nods, glances, blinks, drift: st.drift, slow: !!st.slow, gain: st.arm, breath: st.breath,
    ph: [R() * 6.28, R() * 6.28, R() * 6.28] };
}

export function evalPlan(p: Plan, t: number): TalkState {
  const fi = clamp(Math.floor(t * p.fps), 0, p.arm.length - 1);
  const lineFade = t < 0 ? smooth(1 + t / .3) : t > p.dur ? smooth(1 - (t - p.dur) / .7) : 1;
  const armW = (p.arm.length ? (t < 0 ? p.arm[0] : t > p.dur ? p.arm[p.arm.length - 1] : p.arm[fi]) : 0) * lineFade * p.gain;
  const chunks: TalkState['chunks'] = [];
  for (const c of p.chunks) {
    if (t < c.start || t > c.end) continue;
    const w = Math.min(smooth((t - c.start) / c.xfade), smooth((c.end - t) / c.xfade));
    chunks.push({ clip: c.clip, time: c.offset + (t - c.start) * c.speed, weight: w * armW * c.g, l: c.l, r: c.r, tw: c.tw,
      hw: c.hw / Math.max(.3, p.gain) });
  }
  const sl = p.slow ? .45 : 1;
  let pitch = 1.1 * p.drift * Math.sin(6.283 * .13 * sl * t + p.ph[0]);
  let roll = 1.4 * p.drift * Math.sin(6.283 * .09 * sl * t + p.ph[1]);
  let yaw = 1.8 * p.drift * Math.sin(6.283 * .07 * sl * t + p.ph[2]);
  for (const nd of p.nods) {
    const d = t - nd.t;
    if (d < 0 || d > 1.6) continue;
    const s = d < .22 ? smooth(d / .22) : Math.exp(-(d - .22) / .35);
    pitch += nd.pitch * s; roll += nd.roll * s; yaw += nd.yaw * s;
  }
  const inLine = .5 + .5 * (t < 0 ? smooth(1 + t / .6) : t > p.dur ? smooth(1 - (t - p.dur) / 1.2) : 1);
  pitch *= inLine; roll *= inLine;
  let ey = 0, ep = 0;
  for (const g of p.glances) {
    const d = t - g.t;
    if (d < 0 || d > g.hold + .25) continue;
    const s = Math.min(smooth(d / .08), smooth((g.hold + .25 - d) / .25));
    ey += g.yaw * s; ep += g.pitch * s;
  }
  yaw += ey * .3;
  let blink = 0;
  for (const b of p.blinks) {
    const d = t - b;
    if (d >= 0 && d < .07) blink = d / .07;
    else if (d >= .07 && d < .2) blink = Math.max(blink, 1 - (d - .07) / .13);
  }
  return { chunks, armW, head: { pitch, roll, yaw }, eye: { yaw: ey, pitch: ep }, chest: -.9 * p.breath * Math.sin(6.283 * t / 3.8), blink,
    loud: t < 0 || t > p.dur ? 0 : p.env[fi] ?? 0 };
}

type Part = 't' | 'l' | 'r' | 'h';
export type TalkActions = { actions: Record<string, Partial<Record<Part, THREE.AnimationAction>>>; clipLen: Record<string, number> };

/** Additive, upper-body-only actions for the talk clips (torso, left arm, right arm, head), made once. */
export function setupTalkActions(mixer: THREE.AnimationMixer, clips: THREE.AnimationClip[]): TalkActions {
  const actions: TalkActions['actions'] = {};
  const clipLen: Record<string, number> = {};
  const part = (bone: string): Part => HEAD.test(bone) ? 'h' : bone.startsWith('Left') ? 'l' : bone.startsWith('Right') ? 'r' : 't';
  for (const name of TALK_CLIPS) {
    const source = clips.find((c) => c.name === name);
    if (!source) continue;
    actions[name] = {};
    for (const p of ['t', 'l', 'r', 'h'] as const) {
      if (p === 'h' && !CLIP_INFO[name].head) continue;
      const clip = source.clone();
      clip.name = `add_${name}_${p}`;
      clip.tracks = clip.tracks.filter((track) => {
        const bone = track.name.split('.')[0];
        return track.name.endsWith('.quaternion') && !FINGER.test(bone) && (UPPER_BODY.test(bone) || HEAD.test(bone)) && part(bone) === p;
      });
      THREE.AnimationUtils.makeClipAdditive(clip, 0);
      const action = mixer.clipAction(clip);
      action.blendMode = THREE.AdditiveAnimationBlendMode;
      action.timeScale = 0;
      action.setEffectiveWeight(0).play();
      actions[name][p] = action;
    }
    clipLen[name] = source.duration;
  }
  return { actions, clipLen };
}

/** So much of a gesture's weight comes or goes in a second at most. */
const SOONEST = 5;
/** The talk actions' time and weight for this moment; before mixer.update(). */
export function driveTalk(talk: TalkActions, state: Pick<TalkState, 'chunks'>, dt = Infinity) {
  const weights: Record<string, Record<Part, number>> = {};
  const times: Record<string, number> = {};
  for (const c of state.chunks) {
    const o = (weights[c.clip] ??= { t: 0, l: 0, r: 0, h: 0 });
    o.t += c.weight * c.tw; o.l += c.weight * c.l; o.r += c.weight * c.r; o.h += c.weight * c.hw;
    times[c.clip] = c.time;
  }
  for (const name in talk.actions) {
    const len = talk.clipLen[name], loop = CLIP_INFO[name].loop;
    for (const [p, action] of Object.entries(talk.actions[name]) as [Part, THREE.AnimationAction][]) {
      // M-130: a line whose data came late, or one that cuts another off, begins in the middle of a gesture: his arm goes there, it does not jump.
      const most = SOONEST * dt;
      action.setEffectiveWeight(action.weight + Math.max(-most, Math.min(most, (weights[name]?.[p] ?? 0) - action.weight)));
      if (times[name] !== undefined) action.time = loop ? ((times[name] % len) + len) % len : Math.min(Math.max(times[name], 0), len - 1e-3);
    }
  }
}

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const euler = new THREE.Euler();
/** Turns `bone` by x/y/z degrees about the axes of `frame` (his own: x his side, y up, z his front), whichever way
 *  he stands in the flat (the preview's world axes only held for him at the origin facing +z). */
export function turnBone(frame: THREE.Object3D, bone: THREE.Object3D | undefined, x: number, y: number, z: number) {
  if (!bone?.parent || !(x || y || z)) return;
  const D = Math.PI / 180;
  const own = frame.getWorldQuaternion(q3).invert();
  const parent = own.multiply(bone.parent.getWorldQuaternion(q0));
  q1.setFromEuler(euler.set(x * D, y * D, z * D, 'YXZ'));
  q2.copy(parent).invert().multiply(q1).multiply(parent);
  bone.quaternion.premultiply(q2);
  // No matrix update here: the next turn's getWorldQuaternion refreshes its parents, the render does the rest.
}
/** Breathing and the head's nods and tilts on top of the animation; after mixer.update(). */
export function applyProcedural(frame: THREE.Object3D, bones: { chest?: THREE.Object3D; neck?: THREE.Object3D; head?: THREE.Object3D },
  state: TalkState) {
  const rot = (bone: THREE.Object3D | undefined, x: number, y: number, z: number) => turnBone(frame, bone, x, y, z);
  rot(bones.chest, state.chest, 0, 0);
  rot(bones.neck, state.head.pitch * .35, state.head.yaw * .35, state.head.roll * .35);
  rot(bones.head, state.head.pitch * .65, state.head.yaw * .65, state.head.roll * .65);
}
