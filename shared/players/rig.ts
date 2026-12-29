// M-038, M-071: one player's model (shared/players/<tv|phone>/<id>.glb): the clips by speed and by what they are doing, and
// the poses no clip has (carrying, turning a valve) as bone turns on top. Same skeleton as Sebi's, and the
// same driver for the clothes and the forearms. Heights are built in, nothing is scaled.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CHARACTERS, type Character } from '../constants.ts';
import { BROWS, createFace, type Viseme } from '../characters/face.ts';
import { createArms, WORKED } from '../characters/arms.ts';
import { betweenHands, createFingers } from '../characters/fingers.ts';
import { createNeck } from '../characters/neck.ts';
import { holdThroat } from '../characters/throat.ts';
import { moveClips, relaxHands, withMoves } from '../characters/moves.ts';
import { likeIdle, type How } from '../characters/stances.ts';
import { closed } from '../characters/seam.ts';
import { dress } from '../characters/person.ts';
import { createSetOff, type Lifts } from '../characters/setoff.ts';
import { groundSpeeds } from '../sebi/body.ts';
import { HZ, ITEMS } from '../constants.ts';
import { createDriver } from '../sebi/driver.ts';
import { turnBone } from '../sebi/talk.ts';
import { PLAYER_MODELS, prefetchPlayer, type PlayerProfile } from './models.ts';
import { isFace, isMouth, outfit } from './parts.ts';
import type { Feeling } from './moods.ts';
import { working } from './catching.ts';
import type { SlapPose } from './slapping.ts';
import { ACTS, SAX_CLIP } from './acts.ts';
import { readClips } from './slaps.ts';
import { CARRY_MAX, chooseGait, createMoves, FOLD, isStep, pace, SCALE, type Doing, type Gait, type StepGait, type Strides } from './moves.ts';

export interface PlayerLook {
  /** Metres per second over the floor, radians per second on the spot. */
  speed: number;
  turn: number;
  /** Walking backwards; `hips`: how far the body is turned from the look (the chest and head turn back). */
  back: boolean;
  hips: number;
  /** Put somewhere else this frame, or back in the picture. */
  jumped?: boolean;
  doing: Doing;
  /** M-058: a slap, given or got, over all of it. M-072: or the walk by the ear. */
  slap?: SlapPose;
  /** M-069: what their face shows. */
  feeling?: Feeling;
}

/** The clips of the model files it plays (they hold the hands' too). M-067: the new ones come over them (characters/moves.ts). */
export const CLIPS = ['Idle01', 'Walk', 'Run', 'TurnLeft', 'TurnRight', 'Idle02', 'IdleF01', 'MxPoint1', 'MxShrug', 'MxDisappointed'];
const STANCES: Partial<Record<string, How>> = { Idle02: 'body', IdleF01: 'body', IdleArms: 'whole',
  MxPoint1: 'feet', MxShrug: 'feet', MxDisappointed: 'feet' };
export const MOVES = ['WalkCarry', 'Sprint', 'Scared', 'Happy', 'IdleArms', 'FixKneeling', 'SitDown', 'SitIdle', 'SitUp', ...Object.values(ACTS).map((act) => act.clip)];
/** Seconds a clip takes to come in or go out: a gesture is gone this soon after the first step. M-067: the hands' work and the
 *  small life go sooner. */
const FADE = .25;
/** M-126: both hands have a long way up to it, and down. */
const SAX_IN = ITEMS.saxLead / HZ, SAX_OUT = .45;
/** Seconds before the clip's end (and after its first note) at which it turns round, and how fast (1/s²): it has turned before it gets there. */
const SWAY = { turn: .5, ease: 3 } as const;
/** M-130: what a face's colours are multiplied with when it is as red as it gets (linear). */
const FLUSH = new THREE.Color().setRGB(1.18, .3, .27), blood = new THREE.Color();
const leaving = (clip: string | undefined) => SITTING.has(clip ?? '') ? SIT_FADE : clip === 'FixKneeling' || Object.values(ACTS).some((act) => act.clip === clip) ? .15 : clip === 'Happy' || clip === 'Scared' ? .2 : FADE;
/** M-073: held at their end. SitDown and SitUp have the arms of their clips, SitIdle its own: a longer way between them. */
const SITTING = new Set(['SitDown', 'SitIdle', 'SitUp']), SIT_FADE = .3;
/** M-073: the clip's hips end where its root is: a body gets onto a seat, and off it, at the spot the server has it on. */
function landed(clip: THREE.AnimationClip) {
  const copy = clip.clone(), hips = copy.tracks.find((track) => track.name === 'Hips.position');
  if (hips) { const z = hips.values.at(-1)!; hips.values = hips.values.map((v, i) => i % 3 === 2 ? v - z : v); }
  return copy;
}
/** M-117: how much of the idle's sway stays for whoever stands near a film camera, and its pace. That clip has no breath of its own: this
 *  one gets it, `every` so many seconds: the chest rises and falls, the head stays, the shoulders go up a little (radians). */
const QUIET = { sway: .04, pace: .6, every: 4, chest: .022, shoulders: .025 } as const;
/** `clip` round its own middle, with next to no sway, and a breath. `bones` as the rig has them before anything moves: turned round, their front to -z. */
function quiet(clip: THREE.AnimationClip, bones: Record<string, THREE.Object3D>) {
  const it = clip.clone(), mid = new THREE.Quaternion(), q = new THREE.Quaternion(), long = clip.duration;
  it.name = 'Quiet';
  for (const { values, times } of it.tracks) {
    const size = values.length / times.length, sum = new Array<number>(size).fill(0);
    for (let i = 0; i < values.length; i += size) {
      const sign = size === 4 && values[i] * values[0] + values[i + 1] * values[1] + values[i + 2] * values[2] + values[i + 3] * values[3] < 0 ? -1 : 1;
      for (let k = 0; k < size; k++) sum[k] += values[i + k] * sign;
    }
    if (size === 4) {
      mid.fromArray(sum).normalize();
      for (let i = 0; i < values.length; i += 4) q.copy(mid).slerp(new THREE.Quaternion().fromArray(values, i), QUIET.sway).toArray(values, i);
    } else for (let i = 0; i < values.length; i++) { const m = sum[i % size] / times.length; values[i] = m + (values[i] - m) * QUIET.sway; }
  }
  // Whole breaths, so that the loop closes.
  const breaths = Math.max(1, Math.round(long / QUIET.pace / QUIET.every)), keys = Array.from({ length: breaths * 12 + 1 }, (_, i) => long * i / (breaths * 12));
  for (const [name, x, z, much] of [['UpperChest', 1, 0, -QUIET.chest], ['Neck', 1, 0, QUIET.chest], ['LeftShoulder', 0, 1, QUIET.shoulders], ['RightShoulder', 0, 1, -QUIET.shoulders]] as const) {
    const n = it.tracks.findIndex((track) => track.name === `${name}.quaternion`), bone = bones[name];
    if (n < 0 || !bone) continue;
    const { times, values } = it.tracks[n], from = new THREE.QuaternionLinearInterpolant(times, values, 4);
    const axis = new THREE.Vector3(-x, 0, -z).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert());
    it.tracks[n] = new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, keys, keys.flatMap((t) => q.fromArray(from.evaluate(t) as unknown as number[]).normalize()
      .multiply(mid.setFromAxisAngle(axis, much * (.5 - .5 * Math.cos(2 * Math.PI * breaths * t / long)))).toArray()));
  }
  return it;
}
/** The step lengths measured (moves.ts pace()). */
const SHARES = [.25, .45, .65, 1];
/** M-066: metres between the hands' fingers with the thermostat between them (it is .17 wide). */
const HELD = .19;
/** Seconds of the carrying walk: both feet down. */
const LADEN = 1.86;
/** The measured steps, once per player and page: the same clips every round, and 480 poses to go through. */
const strideTables = new Map<Character, Record<StepGait, Strides>>();
/** M-138: where in each gait a foot leaves the floor. */
const liftTables = new Map<Character, Map<string, Lifts>>();
/** M-138: standing, their head and chest go this far round before the feet follow (rad). */
const EASE = .8;
/** The bones the poses turn. */
const POSED = ['Spine', 'UpperChest', 'Neck', 'Head', 'LeftUpperArm', 'LeftLowerArm', 'RightUpperArm', 'RightLowerArm'];

/** M-058: what of a slap a walking body leaves to its legs, and what is left for one with something in its arms. */
const LEGS = /^(Hips|(Left|Right)(UpperLeg|LowerLeg|Foot|Toes))$/, NECK = /^(Neck|Head|LeftEye|RightEye)$/;

export type PlayerRig = Awaited<ReturnType<ReturnType<typeof playerLoader>['load']>>;

/** Loads models with one transcoder between them; its workers go when nothing is loading. */
export function playerLoader(profile: PlayerProfile, renderer: THREE.WebGLRenderer | object, transcoder: string) {
  let ktx2: KTX2Loader | undefined, loader: GLTFLoader | undefined, busy = 0;
  return {
    async load(character: Character) {
      busy++;
      try {
        ktx2 ??= new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer as THREE.WebGLRenderer);
        loader ??= new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
        const [gltf, moves] = await Promise.all([prefetchPlayer(character, profile).then((bytes) => loader!.parseAsync(bytes, '')), moveClips(character)]);
        return createRig(character, gltf.scene, gltf.animations, moves);
      } finally {
        if (!--busy) { ktx2?.dispose(); ktx2 = loader = undefined; }
      }
    },
  };
}

/** (Its own for the tests.) */
export function createRig(character: Character, model: THREE.Object3D, own: THREE.AnimationClip[], fresh: THREE.AnimationClip[]) {
  const clips = withMoves(own, fresh);
  const root = new THREE.Group();
  root.name = 'player-model-' + character;
  // In the rest pose still.
  const throat = holdThroat(model, character), neck = createNeck(model), nape = () => { neck(); throat(); };
  const settle = createDriver(model), face = createFace(model, CHARACTERS.indexOf(character) + 1, BROWS[character]);
  outfit(model);
  // glTF faces +z; the game's actors face -z.
  model.rotation.y = Math.PI;
  root.add(model);
  root.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  const bones: Record<string, THREE.Object3D> = {};
  // The skinned bounds lag the pose: one ball around everything they can reach, so a player out of view is skipped.
  const ball = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.35);
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name] = o;
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    mesh.boundingSphere = ball.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    meshes.push(mesh);
  });
  /** From the model's own space, as it stands in the rest pose, to a bone's. */
  const stood = (name: string) => bones[name]?.matrixWorld.clone().invert().multiply(model.matrixWorld) ?? new THREE.Matrix4();
  const stands = { chest: stood('UpperChest'), arm: stood('RightUpperArm') };
  const upright = Object.values(bones).map((bone) => ({ bone, q: bone.quaternion.clone(), p: bone.position.clone() }));
  /** M-115b: the bones as they came, in the model's space; `root`: from there into the space the hips hang in (`rootQ`: that one's turn). */
  const inModel = model.matrixWorld.clone().invert(), hung = inModel.clone().multiply(bones.Hips?.parent?.matrixWorld ?? model.matrixWorld);
  const born = {
    bones: new Map(Object.entries(bones).map(([name, bone]) => [name, inModel.clone().multiply(bone.matrixWorld)])),
    parents: new Map(Object.entries(bones).map(([name, bone]) => [name, bone.parent && bones[bone.parent.name] === bone.parent ? bone.parent.name : undefined])),
    root: hung.clone().invert(), rootQ: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(hung)),
  };
  /** M-040: the light of the spot they stand on. */
  const light = dress(model);
  // A player nobody sees keeps still: the renderer says who was drawn.
  let drawn = true, turns = 0;
  for (const mesh of meshes) mesh.onBeforeRender = () => { drawn = true; };

  // Their own colours as self-light, at zero until asked for: the slot is there from the start, so nothing recompiles.
  // The TV's files bring a map for it (black lifted, white held down: tools/players/pack.mjs); phones use the colours.
  // Not the mouth: it would glow between the lips. What has no picture (a bracelet) glows in its own colour.
  const materials = [...new Set(meshes.map((m) => m.material as THREE.MeshStandardMaterial))];
  for (const m of materials) {
    m.emissiveMap ??= m.map;
    m.emissive.setScalar(0);
    m.userData.base = m.color.clone();
    m.userData.glow = isMouth(m) ? new THREE.Color(0) : m.emissiveMap ? new THREE.Color(1, 1, 1) : m.color.clone();
    m.needsUpdate = true;
  }

  // M-138: in the rest pose too.
  const setoff = createSetOff(model, bones);
  relaxHands(bones, fresh);
  const fingers = createFingers(bones, clips), work = createArms(model, bones);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<string, THREE.AnimationAction>();
  const lengths: Record<string, number> = {};
  for (const name of [...CLIPS, ...MOVES]) {
    const found = clips.find((c) => c.name === name);
    if (!found) continue;
    // M-138: the other stances stand on the feet of the first.
    const clip = name === 'SitDown' || name === 'SitUp' ? landed(found) : STANCES[name] ? likeIdle(bones, clips.find((c) => c.name === 'Idle01'), found, STANCES[name]) : closed(found);
    lengths[name] = clip.duration;
    // Only what is seen is played (below): the others cost nothing.
    const action = mixer.clipAction(clip).setEffectiveWeight(0);
    actions.set(name, action);
    // Held at its end until it has faded out.
    if (leaving(name) === .15 || name === 'SitDown' || name === 'SitUp') { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
  }
  const walk = clips.find(({ name }) => name === 'WalkCarry'), laden = walk && [...readClips([walk]).get('WalkCarry')!].filter(({ bone, what }) => what === 'quaternion' && /(Shoulder|UpperArm|LowerArm|Hand)$/.test(bone) && bones[bone]);
  const idle = actions.get('Idle01');
  if (idle) actions.set('Quiet', mixer.clipAction(quiet(idle.getClip(), bones)).setEffectiveWeight(0).setEffectiveTimeScale(QUIET.pace));
  /** Which way the saxophone's clip goes. */
  let sway = 1;
  const ground = strideTables.get(character) ?? { Walk: [[1, 2.3]], Run: [[1, 4.7]], WalkCarry: [[1, .65]], Sprint: [[1, 6]] };
  if (idle && !strideTables.has(character)) {
    const gaits = [...actions].filter(([name]) => isStep(name)) as [StepGait, THREE.AnimationAction][], measured = [idle, ...gaits.map(([, action]) => action)];
    for (const action of measured) action.play();
    const table = SHARES.map((share) => [share, groundSpeeds(model, mixer, bones, gaits, measured, { idle, share })] as const);
    for (const [name] of gaits) {
      const strides = table.flatMap(([share, speeds]) => speeds.has(name) ? [[share, speeds.get(name)!] as const] : []);
      if (strides.length) ground[name] = strides;
    }
    strideTables.set(character, ground);
    idle.setEffectiveWeight(0);
    liftTables.set(character, new Map(gaits.map(([name, action]) => {
      action.setEffectiveWeight(1);
      const lifts = setoff.lifts(lengths[name], (t) => { action.time = t; mixer.update(0); });
      action.setEffectiveWeight(0);
      action.time = 0;
      return [name, lifts];
    })));
    for (const action of measured) action.stop();
  }

  const moves = createMoves(lengths);
  /** M-067: what the hands are at; one that a step has ended does not come back. */
  let doingNow = '', ended = '', fade = FADE;
  /** M-073: getting onto a seat, on it, or up from it, for `sitFor` seconds. `seen`: when they were last drawn. */
  let sits: 'SitDown' | 'SitIdle' | 'SitUp' | undefined, sitFor = 0, seen = -Infinity;
  const weights = new Map([...actions.keys()].map((name) => [name, name === 'Idle01' ? 1 : 0]));
  // Out of step from the start. It always plays: every step borrows from it.
  idle?.play();
  if (idle) idle.time = Math.random() * lengths.Idle01;
  let gait: Gait = 'Idle', playing: string | undefined;
  let mouth: Viseme | null = null, feeling: Feeling | undefined, flushed = 0;
  let carry = 0, reach = 0, squeeze = 0, pacing = 0, stepping = false, steps = { scale: 1, share: 1 };
  const rest = new Map(POSED.filter((name) => bones[name]).map((name) => [bones[name], bones[name].quaternion.clone()] as const));
  // M-058: the slap over it. `under`: the bones it has turned, as the clips left them; `legs`, `arms`: its share of those.
  const under = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  let torn = false, pulled = false, slapped = false, legs = 1, arms = 1;
  const goal = new THREE.Quaternion(), shift = new THREE.Vector3();
  function overlay({ clip, t, weight, reach = 1, rise = 0 }: SlapPose) {
    for (const { bone: name, what, at } of clip) {
      const bone = bones[name];
      if (!bone) continue;
      const share = weight * (LEGS.test(name) ? Math.min(legs, arms) : NECK.test(name) ? 1 : arms);
      if (share < .001) continue;
      if (!under.has(bone)) under.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() });
      const v = at(t);
      if (what === 'position') { bone.position.lerp(shift.set(v[0] * reach, v[1], v[2] * reach), share); bone.position.y += rise; }
      else bone.quaternion.slerp(goal.set(v[0], v[1], v[2], v[3]), share);
    }
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), facing = new THREE.Quaternion();
  /** Where their group looks, world. */
  function facingNow() {
    root.updateWorldMatrix(true, false);
    const m = root.matrixWorld.elements;
    return Math.atan2(m[8], m[10]);
  }

  const rig = {
    root, meshes, ground, light, face, stands,
    /** M-106: whoever poses them from outside puts the bones back before the next update, and has the clothes follow. */
    bones, settle, nape, born,
    height: PLAYER_MODELS[character].top,
    /** Somebody drew them since the last update. */
    get drawn() { return drawn; },
    /** How often they have moved on. */
    get turns() { return turns; },
    /** M-072: 0 to 1, how much of the hammering is to be seen. */
    get hammering() { return weights.get('Hammer') ?? 0; },
    /** M-126: and of the saxophone. */
    get saxing() { return weights.get(SAX_CLIP) ?? 0; },
    /** They are at it, and nobody has hold of them; `struck`: somebody has. */
    get sounding() { return playing === SAX_CLIP && !slapped; },
    get struck() { return slapped; },
    /** Before somebody else turns a bone of theirs this frame: the next update puts it back as the clips left it. */
    keep(bone: THREE.Object3D) { if (!under.has(bone)) under.set(bone, { q: (rest.get(bone) ?? bone.quaternion).clone(), p: bone.position.clone() }); },
    /** While `work` runs they stand in the rest pose. */
    standing<T>(work: () => T) {
      const now = upright.map(({ bone }) => ({ q: bone.quaternion.clone(), p: bone.position.clone() }));
      for (const { bone, q, p } of upright) { bone.quaternion.copy(q); bone.position.copy(p); }
      root.updateMatrixWorld(true);
      const it = work();
      upright.forEach(({ bone }, i) => { bone.quaternion.copy(now[i].q); bone.position.copy(now[i].p); });
      root.updateMatrixWorld(true);
      return it;
    },
    /** For the test scripts. */
    get state() { return { gait, playing, weights: Object.fromEntries([...weights].filter(([, w]) => w > 0)), carry, reach, ground, steps, setoff: setoff.state }; },
    update(dt: number, look: PlayerLook, now: number) {
      // Before any clip starts or stops: the mixer keeps a starting clip's bones as they are then, and gives them back at its end.
      fingers.back();
      drawn = false;
      turns++;
      const { doing } = look;
      // M-138: on the spot, their feet go round when their hips do, not when their look does.
      gait = chooseGait(look.speed, setoff.turn, gait, look.back, doing.chased && actions.has('Sprint'),
        doing.carry && actions.has('WalkCarry') ? ground.WalkCarry.at(-1)![1] * CARRY_MAX : 0);
      // The steps follow the speed smoothly: page and snapshot clocks jitter against each other.
      // (M-138: also while a walk fades out, or its steps would grow short in one frame.)
      pacing = stepping ? pacing + (look.speed - pacing) * Math.min(1, dt * 5) : look.speed;
      // Any step ends it, and a dance ends with a turn of the head too.
      if (doing.act && (isStep(gait) || doing.act.loop && gait !== 'Idle')) ended = doing.act.key;
      const act = doing.act && doing.act.key !== ended && actions.has(doing.act.clip) ? doing.act : undefined;
      if (!doing.act) ended = '';
      const seated = sits === 'SitDown' || sits === 'SitIdle';
      // Not drawn for a while: whatever they did since is done.
      const at = performance.now(), fresh = at - seen < 500;
      seen = at;
      sitFor += dt;
      if (!!doing.sit !== seated && actions.has('SitIdle')) { sits = doing.sit ? fresh ? 'SitDown' : 'SitIdle' : fresh ? 'SitUp' : undefined; sitFor = 0; }
      else if (sits === 'SitDown' && sitFor > lengths.SitDown - SIT_FADE) sits = 'SitIdle';
      // Up, or something else takes over: a step, somebody's hand.
      if (sits === 'SitUp' && (sitFor > lengths.SitUp - FADE || gait !== 'Idle' || act || look.slap || doing.ear || doing.carry)) sits = undefined;
      // (No fidgeting with something in the arms, nor in somebody's hands.)
      const still = gait === 'Idle' && !act && !sits && !look.slap && !doing.carry;
      const move = moves.update(now / 1000, doing.mood, still);
      const want = sits ?? (act ? act.clip : gait !== 'Idle' ? gait : doing.scared && actions.has('Scared') ? 'Scared' : move?.clip ?? (actions.has(doing.base) ? doing.base : 'Idle01'));
      if (want !== playing) {
        const action = actions.get(want), before = playing && actions.get(playing);
        // From its first frame, unless it is still fading out from last time.
        if (action && action !== idle && !weights.get(want)) {
          action.reset().play();
          if (move && !act && want === move.clip) action.time = move.from;
          // M-067: a run goes over into a sprint with the same foot in front, and back.
          else if (before && isStep(want) && isStep(playing!)) action.time = before.time / lengths[playing!] * lengths[want];
          // M-138: they set off with the foot on the side they go to.
          else if (isStep(want)) {
            const lifts = liftTables.get(character)?.get(want), left = setoff.lead(facingNow() + look.hips) > 0;
            if (lifts) action.time = left === look.back ? lifts.right : lifts.left;
          }
        }
        // M-138: the arms fold and unfold in their own time, unless they walk off or get a fright.
        const folds = still && !doing.scared && (want === 'IdleArms' || !!weights.get('IdleArms'));
        // (On their back after the snatch: the film had them there already.)
        fade = act?.rate === 0 ? .001 : sits ? SIT_FADE : want === SAX_CLIP ? SAX_IN : playing === SAX_CLIP ? SAX_OUT : folds ? FOLD : leaving(playing);
        playing = want;
      }
      // A new act with a clip that still plays, or fades out from last time: from its own first frame again.
      if (act && act.key !== doingNow) {
        const action = actions.get(want)!.reset().play();
        action.time = Math.min(act.t, lengths[want] - .01);
        action.timeScale = act.rate;
      }
      doingNow = act?.key ?? '';
      // M-192: the tune is longer than the clip: once they have it at the lips they sway to and fro in it, slowing down before each turn.
      if (act?.clip === SAX_CLIP) {
        const action = actions.get(SAX_CLIP)!, end = lengths[SAX_CLIP];
        if (action.time > end - SWAY.turn) sway = -1; else if (action.time < SAX_IN + SWAY.turn) sway = 1;
        action.timeScale += Math.max(-dt * SWAY.ease, Math.min(dt * SWAY.ease, sway - action.timeScale));
      }
      let sum = 0;
      for (const name of actions.keys()) {
        const to = name === playing ? 1 : 0, at = weights.get(name)!;
        const w = at + Math.sign(to - at) * Math.min(Math.abs(to - at), dt / fade);
        weights.set(name, w);
        sum += w;
      }
      let short = 0;
      stepping = false;
      for (const [name, action] of actions) {
        let w = sum ? weights.get(name)! / sum : 0;
        // (The one that just began has no weight yet when no time has passed: their first frame.)
        if (!w && action !== idle && name !== playing) { if (action.enabled && action.isScheduled()) action.stop(); continue; }
        if (isStep(name)) {
          stepping = true;
          const at = pace(ground[name], pacing, name === 'WalkCarry' ? CARRY_MAX : SCALE.max);
          action.timeScale = at.scale * (look.back ? -1 : 1);
          short += w * (1 - at.share);
          w *= at.share;
          if (name === gait) steps = at;
        }
        action.setEffectiveWeight(w);
      }
      // What the shorter steps leave is the idle's.
      if (short && idle) idle.setEffectiveWeight(idle.getEffectiveWeight() + short);
      // The mixer writes a bone only when its mixed value changed: take last frame's turns back first (see Sebi's rig).
      setoff.restore();
      for (const [bone, q] of rest) bone.quaternion.copy(q);
      if (under.size) { for (const [bone, { q, p }] of under) { bone.quaternion.copy(q); bone.position.copy(p); } under.clear(); }
      mixer.update(dt);
      for (const [bone, q] of rest) q.copy(bone.quaternion);

      const ease = (value: number, on: boolean, rate = 6) => value + (Number(on) - value) * Math.min(1, dt * rate);
      // The legs keep walking, the arms keep what they carry. From the first frame of a slap on, eased only within it.
      const { slap } = look, quick = slap && slapped ? 8 : 1e6;
      slapped = !!slap;
      const busy = working(slap);
      pulled = !!busy?.work?.hands.Right?.held;
      if (pulled) torn = true; else if (!doing.carry) torn = false;
      legs = slap?.whole ? 1 : ease(legs, gait === 'Idle', quick);
      // (M-115a: with the hands put somewhere the pose keeps its arms until it is gone.)
      arms = ease(arms, !doing.carry || !!busy, quick);
      for (let it = slap; it; it = it.over) overlay(it);
      // M-061: what he makes them drop leaves the arms as fast as his clip comes in.
      carry = ease(carry, doing.carry, slap?.whole ? 20 : 6);
      reach = ease(reach, doing.reach && !doing.carry, slap?.whole ? 20 : 6);
      // The poses first, on the body as it looks: the hips' turn below then takes chest and arms along together.
      model.rotation.y = Math.PI;
      // Their own axes: x their left, y up, z their front; a negative turn about x swings an arm forward.
      // Sebi's carry, a little lower and wider (their arms hang closer in): upper arms forward, forearms level, the
      // hands a thermostat apart.
      // M-067: the walk that carries has its own arms.
      // M-115a: and as far as another pose has them, they are not the carry's to bend.
      const free = busy ? 1 - busy.weight * (busy.work!.hands.Right?.held ?? 1) : 1, arm = carry * (1 - (weights.get('WalkCarry') ?? 0)) * free;
      // Standing, the arms are that walk's too, with both feet down: the idle's own arms may be at a face or a hip.
      if (arm > .01 && laden) for (const { bone: name, at } of laden) {
        const bone = bones[name], v = at(LADEN + Math.sin(now / 1000 * 1.7) * .02);
        if (!under.has(bone)) under.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() });
        bone.quaternion.slerp(goal.set(v[0], v[1], v[2], v[3]), arm);
      } else if (arm > .01) for (const [side, inward] of [['Left', -1], ['Right', 1]] as const) {
        turnBone(model, bones[side + 'UpperArm'], -24 * arm, 0, 5 * inward * arm);
        turnBone(model, bones[side + 'LowerArm'], -56 * arm, 8 * inward * arm, 0);
      }
      // M-066: the forearms close until both hands are at the thermostat's sides, whatever the clip does.
      const wide = carry > .3 && free > .6 && doing.carry && doing.holds.Left === 'Grip';
      if (!wide) squeeze = Math.max(0, squeeze - dt * 120);
      if (squeeze || wide) {
        for (const [side, inward] of [['Left', -1], ['Right', 1]] as const) turnBone(model, bones[side + 'LowerArm'], 0, squeeze * inward * free, 0);
        const left = bones.LeftMiddleIntermediate, right = bones.RightMiddleIntermediate;
        if (wide && left && right) squeeze = THREE.MathUtils.clamp(squeeze + (left.getWorldPosition(a).distanceTo(right.getWorldPosition(b)) - HELD) * Math.min(1, dt * 6) * 100, 0, 50);
      }
      // A valve, the tape, the red door's handle: the body leans in, the right arm out in front.
      if (reach > .01) {
        turnBone(model, bones.Spine, 16 * reach, 0, 0);
        turnBone(model, bones.UpperChest, 8 * reach, 0, 0);
        turnBone(model, bones.Head, 4 * reach, 0, 0);
        turnBone(model, bones.RightUpperArm, -62 * reach, 0, 8 * reach);
        turnBone(model, bones.RightLowerArm, -14 * reach, 0, 0);
      }
      model.position.set(0, 0, 0);
      // Legs toward the walk, chest and head toward the look. M-138: and none of them in one frame. (M-131, M-130: a whole-body clip has its own hips, also under another one.)
      let own = 0;
      for (let it = slap; it; it = it.over) if (it.whole) own = Math.max(own, it.weight);
      const walks = isStep(gait), hips = walks ? look.hips * (1 - own) : 0, yaw = facingNow();
      model.rotation.y = Math.PI + hips;
      if (slap) {
        model.rotation.y += slap.turn;
        root.getWorldQuaternion(facing).invert();
        model.position.add(shift.set(slap.x, 0, slap.z).applyQuaternion(facing));
      }
      setoff.update(dt, { yaw: yaw + (slap?.turn ?? 0), hips, walks, steps: walks || gait !== 'Idle', ease: EASE, jumped: look.jumped || !!slap?.whole && !(slap.eased && slap.weight < 1),
        fades: !!slap?.eased && slap.weight < 1, free: !slap && !act && !sits && !doing.ear && !doing.reach });
      if (busy) {
        for (const name of WORKED) { const bone = bones[name]; if (bone && !rest.has(bone) && !under.has(bone)) under.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() }); }
        work(busy.work!, busy.weight);
      }
      // M-178: whoever turned them, the neck last.
      nape();
      // The clothes and the forearms, to the pose as it is now.
      settle();
      if (look.feeling !== feeling) { feeling = look.feeling; face.setMood(feeling?.mood ?? 'neutral', feeling?.strength, 0, feeling?.pace); }
      // M-130: quick into the face with the scene, and slowly out of it.
      const flush = feeling?.flush ?? 0;
      // (Not drawn for a while: it has gone meanwhile.)
      if (!fresh && !flush) flushed = 0;
      flushed += (flush - flushed) * (1 - Math.exp(-dt * (flush > flushed ? 6 : .35)));
      if (flushed < .004) flushed = 0;
      face.setViseme(mouth ?? slap?.mouth ?? null);
      face.update(dt);
      if (slap?.face) face.wear(slap.face);
      // M-066: last, what the hands hold. A gesture a step has ended holds nothing; a slap has its own open palm, and what it
      // makes them drop is gone from the fingers too.
      fingers.lay(dt, busy ? busy.work!.holds : slap && (slap.whole || !doing.carry) || doing.act && !act ? {} : doing.holds);
    },
    /** The mouth of a line, cue by cue, and null at its end (nobody but Sebi has recorded lines yet). */
    speak(shape: Viseme | null) { mouth = shape; },
    /** Where the hands meet, world space (a carried thermostat sits there). */
    holdPoint(out: THREE.Vector3) {
      // M-115a: torn out of his hand it is in the right one first, and comes between both as that arm comes in.
      const right = torn ? bones.RightMiddleIntermediate ?? bones.RightHand : undefined;
      if (carry < .3 && !right) return undefined;
      const point = betweenHands(bones, out);
      if (!point || !right) return point;
      const apart = right.getWorldPosition(b).distanceTo(point) * 2, one = THREE.MathUtils.smoothstep(apart, HELD, HELD + .3);
      if (one < .02 && !pulled) torn = false;
      return point.lerp(b, one);
    },
    /** Their colours times `level` (a dark room, a lamp close by), `glow` of them as self-light (the camera wall),
     *  `grey`: a dropped phone. All of them alike, from the hat
     *  to the shoes (M-128): a face is lit by the room, as the body under it is. */
    paint(level: number, glow: number, grey?: THREE.Color) {
      for (const m of materials) {
        m.color.copy(m.userData.base as THREE.Color).multiplyScalar(level);
        if (flushed && isFace(m)) m.color.multiply(blood.setRGB(1, 1, 1).lerp(FLUSH, flushed));
        if (grey) m.color.multiply(grey);
        // Not greyed: a dropped player in a dark room still has to be found on the cameras.
        m.emissive.copy(m.userData.glow as THREE.Color).multiplyScalar(glow);
      }
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      root.removeFromParent();
      for (const skeleton of new Set(meshes.map((m) => m.skeleton))) skeleton.dispose();
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const m of materials) { for (const map of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap]) map?.dispose(); m.dispose(); }
    },
  };
  return rig;
}
