// M-031, M-070: Sebi's final model (shared/sebi/<tv|phone>/sebi.glb, packed by tools/sebi/pack.mjs). A few skinned meshes,
// one skeleton, one mixer: the locomotion clips follow his speed and turning, the talk director moves the upper body
// while a line plays, Rhubarb visemes move the mouth (a loudness-like mouth for lines without cues), expressions
// per situation, and the possessed look (its own base-colour maps and a glow in the eyes) from the horror act on; the
// clothes and forearms follow the pose (driver.ts).
// The world keeps the capsule until this is in, and for good if it fails to load.
import * as THREE from 'three';
import { createCuff } from './cuff.ts';
import { createScratches, SCRATCHES } from './scratches.ts';
import { hideThighs } from './thighs.ts';
import { createArms, WORKED } from '../characters/arms.ts';
import { createClasp, type Arm, type Clasping } from '../characters/clasp.ts';
import { betweenHands, createFingers } from '../characters/fingers.ts';
import { sampleLike } from '../characters/looks.ts';
import { moveClips, relaxHands, withMoves } from '../characters/moves.ts';
import { onFloor, undersides } from '../characters/grounded.ts';
import { likeIdle } from '../characters/stances.ts';
import { closed as seamless } from '../characters/seam.ts';
import { dress, type SoakedPart } from '../characters/person.ts';
import { createSetOff } from '../characters/setoff.ts';
import type { Standing } from '../characters/light.ts';
import { TONE } from '../level/look.ts';
import { hook } from '../hooks.ts';
import { fetchGlb } from '../fetch-model.ts';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createHabit } from '../players/moves.ts';
import type { SlapPose } from '../players/slapping.ts';
import { groundSpeeds } from './body.ts';
import { createDriver, type SebiDriver } from './driver.ts';
import { createSides } from './sides.ts';
import { createSebiLayer, SEBI_LAYER } from './layer.ts';
import { footing } from '../level/motion.ts';
import { feastFooting } from '../santas/after.ts';
import { createDouble, type Double } from './double.ts';
import { applyProcedural, driveTalk, evalPlan, planLine, setupTalkActions, turnBone, type Plan, type TalkPhase, type TalkState } from './talk.ts';

export type SebiProfile = 'tv' | 'phone';
/** What the world tells the model each frame. */
export interface SebiLook {
  /** Ground speed, m/s, and turning, rad/s (from his pose between frames). */
  speed: number;
  turn: number;
  /** annoyed: a lecture, an ear catch, an eject. stare: possessed and after someone. */
  mood: 'calm' | 'annoyed' | 'stare';
  dark: boolean;
  /** 0–1: how much of his own colour to keep near the room's key light (1 away from it; see world.ts). */
  near: number;
  /** M-164: a film picture that stands too near a lamp: what is left of his colours. */
  dim?: number;
  /** Both hands out in front (the thermostat); he has somebody by the ear, or is after them (M-072: that pose is a clip, over all of this: `slap`). */
  carry: boolean;
  ear: boolean;
  /** M-055: running from a light, an arm over his face; an ear to a door. */
  cower?: boolean;
  /** M-115a: the hammer is in his right hand (the blow itself is a clip, `slap`). */
  smash?: boolean;
  /** M-115a: in a film camera's picture, with its own light: no lift. */
  filmed?: boolean;
  /** M-140: the film of the ear in his hand (cuff.ts). */
  strip?: boolean;
  listen?: boolean;
  /** M-131: he goes on talking, but not with his hands: they belong to a chase. M-145: nor does he hang his head or feel his way in it: he sees them. */
  handsBusy?: boolean;
  /** Upside down on the ceiling (M-029): his face turns up to the lens. */
  ceiling: boolean;
  /** M-061: he slaps whom he has caught. M-072: or walks them out by the ear. */
  slap?: SlapPose;
  /** M-067: from 16 °C on; looking for somebody in the dark. */
  possessed?: boolean;
  search?: boolean;
  /** M-068: whose head he follows with his own (world space); none: he looks ahead. */
  target?: THREE.Vector3;
  /** M-068: he was put somewhere else this frame (a teleport, a reset). */
  jumped?: boolean;
  /** A whole-body clip has him (`slap.whole`): no look, no feet. */
  limp?: boolean;
  /** M-145: what is shut or lies on the floor: the fallen bookcase is floor to his feet. */
  closed?: readonly string[];
  /** M-192: running up out of the picture: towards this point of his way (santas/after.ts). */
  upstairs?: number;
}
type Cue = [number, string];
type LineSync = { phase: string; pool?: string; d: number; c: Cue[]; f: number; e: number[] };

/** M-040: how much of the camera wall's lift is left in a dark room of acts 1-2. */
const DARK_LIFT = .15;
/** M-115a: over the kitchen table with the hammer the camera has to show him. */
const SMASH_LIFT = 1.6;
/** The camera wall's lift of his skin through its colour, per unit of `lift` (≈ the clothes' emissive lift at mid light). */
const SKIN_LIFT = 5;
/** M-115a: in a film camera's picture: his skin takes as much more of its light as the phones' torch gives him (TORCH_ON_HIM). */
const SKIN_FILMED = 2.6;
/** M-070: every material of the model by its name. `map`: its possessed picture. `skin`: the camera wall lifts it through
 *  its colour, all four alike (or the face has another tone than the neck, the hand than the forearm). `face`: the face
 *  code's shapes are its own; the clothes' belong to driver.ts. `inside`: casts no shadow. `blood`: its channel of BLOOD. */
interface Part { map?: PossessedMap; skin?: true; face?: true; inside?: true; blood?: 'r' | 'g' | 'b' }
const POSSESSED = ['body', 'head', 'face', 'forearm', 'hands', 'eyes', 'mouth', 'glow'] as const;
type PossessedMap = typeof POSSESSED[number];
export const PARTS: Record<string, Part> = {
  M12_Linen_Body: { map: 'body', blood: 'r' },
  SV3_Head: { map: 'head', skin: true },
  SV3_Face: { map: 'face', skin: true, face: true },
  M13_Hands_Tripo: { map: 'forearm', skin: true, blood: 'b' },
  Hands_B: { map: 'hands', skin: true, blood: 'g' },
  SV2_Eye: { map: 'eyes', inside: true },
  SV3_Mouth: { map: 'mouth', face: true, inside: true },
  // The lashes: soft edges, so no shadow of theirs either.
  SV2_Short: { face: true, inside: true },
};
/** Their emissive slot holds the glow. */
const EYES = 'SV2_Eye';
/** M-033: what act 3 puts on a material: blood, a damp skin, wet eyes; undefined: nothing (the mouth, the lashes). */
export function soakedPart(material: string): SoakedPart | undefined {
  const part = PARTS[material], eyes = material === EYES;
  return part && (part.blood || part.skin || eyes) ? { channel: part.blood, skin: !!part.skin, eyes } : undefined;
}
/** The meshes whose shapes are the face's. */
export const isFace = (mesh: THREE.Mesh) => !!PARTS[(mesh.material as THREE.Material).name]?.face;
/** What stays of him when his eyes are the camera (the win scene). */
export const isBody = (mesh: THREE.Mesh) => ['body', 'forearm', 'hands'].includes(PARTS[(mesh.material as THREE.Material).name]?.map ?? '');
/** M-070: how far his lip goes up when he yells. */
const SNARL = .25;
/** M-115a: his hate: how much brighter the red of his eyes. */
const FURY = { glow: 2.2, filmed: -.6 };
const VISEME_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X'].map((v) => [v, 'viseme_' + v] as const);
const LOCOMOTION = ['Idle01', 'Walk', 'Run', 'Sprint', 'TurnLeft', 'TurnRight', 'WalkCarry', 'Search', 'Possessed', 'PossessedIdle', 'IdleWatch'] as const;
/** M-067: the new ones: `most` of their own speed they play at, .7 at least. */
const SLOW: readonly Gait[] = ['WalkCarry', 'Search', 'Possessed'], STANDS: readonly Gait[] = ['Idle01', 'IdleWatch', 'TurnLeft', 'TurnRight', 'PossessedIdle'], PACE = { least: .7, most: 1.4 };
/** M-138: standing, his head and chest go this far round before his feet follow (rad). */
const EASE = .35;
type Gait = typeof LOCOMOTION[number];

const glb = (profile: SebiProfile) => new URL(`./${profile}/sebi.glb`, import.meta.url).href;
/** M-033: his blood (tools/blender/sebi_blood.py), a layer over the possessed maps: red the clothes',
 *  green the hands', blue the forearms' (`blood` in PARTS). */
const BLOOD = { tv: new URL('./tv/blood.webp', import.meta.url).href, phone: new URL('./phone/blood.webp', import.meta.url).href };
const possessedMap = (profile: SebiProfile, name: PossessedMap) => new URL(`./${profile}/possessed-${name}.ktx2`, import.meta.url).href;
const syncUrl = { normal: new URL('./lipsync-normal.json', import.meta.url).href, horror: new URL('./lipsync-horror.json', import.meta.url).href };
const syncs: Partial<Record<'normal' | 'horror', Promise<Record<string, LineSync>>>> = {};
export const lipsync = (variant: 'normal' | 'horror') =>
  (syncs[variant] ??= fetch(syncUrl[variant]).then((r) => r.json() as Promise<Record<string, LineSync>>).catch((): Record<string, LineSync> => ({})));

/** The model's bytes, fetched once (the loading screen starts this, so the round only parses them). */
const bytes = new Map<SebiProfile, Promise<ArrayBuffer>>();
export function prefetchSebi(profile: SebiProfile) {
  // His mouth and gestures too: his first line does not wait for them.
  void lipsync('normal');
  let got = bytes.get(profile);
  if (!got) {
    got = fetchGlb(glb(profile));
    // A failed fetch is tried again next time.
    got.catch(() => bytes.delete(profile));
    bytes.set(profile, got);
    // The possessed maps too, into the browser's cache (the model loads them right after the mesh).
    for (const name of POSSESSED) void fetch(possessedMap(profile, name)).catch(() => {});
    void fetch(BLOOD[profile]).catch(() => {});
    void moveClips('sebi');
  }
  return got;
}

export interface SebiRig {
  /** Feet at y = 0, facing -z (the game's forward), 1.80 m tall. */
  root: THREE.Group;
  /** M-040: the light he stands in. */
  light: Standing;
  /** Between his hands, in world space (where a carried thing sits). */
  /** `ear`: M-081, an ear in his right hand: from the left one, not in the air between them. */
  holdPoint(out: THREE.Vector3, ear?: boolean): THREE.Vector3 | undefined;
  headPoint(out: THREE.Vector3): THREE.Vector3 | undefined;
  /** M-128: his right hand round somebody's arm (M-165: ankle), once both bodies are drawn. */
  clasp(arm: Arm, how: Clasping): void;
  update(dt: number, look: SebiLook, now: number): void;
  /** M-140: as a mirror shows him (Handwork `mirrored`), until what it returns is called; undefined: as he is. */
  mirrored(): (() => void) | undefined;
  /** A line starts at `start` (performance.now() ms); `duration` seconds for a line with no cues. */
  say(id: string, variant: 'normal' | 'horror', start: number, duration?: number): void;
  hush(): void;
  possess(on: boolean): void;
  /** M-128: once they too stand as they are drawn this frame: his right hand closes round their forearm. */
  clasp(arm: Arm, how: Clasping): void;
  /** M-145: where his right shoulder carries somebody, in the world, as he is drawn. */
  shoulder(into: THREE.Vector3): THREE.Vector3 | undefined;
  /** M-123: his own colours with no camera lift for a scene of standIn()s; what it returns puts the round's back. */
  lend(): () => void;
  /** M-037: hands the model to the win scene, which poses it itself from then on: clips stopped, face at rest, his own
   *  colours with no camera lift. Only possess() and dispose() may be used after it. `settle`:
   *  once he is posed, every frame (driver.ts). */
  puppet(): { model: THREE.Object3D; mixer: THREE.AnimationMixer; clips: THREE.AnimationClip[]; settle: SebiDriver };
  /** M-033 B: one more of him, for the scares (`material`: in this instead of his own). The caller frees it. */
  double(material?: THREE.Material): Double;
  /** M-076: one more of him to pose freely, facing +z in his rest pose, in the light of `light` (this one's own). None of what
   *  moves him in a round is in it. The caller frees its skeleton (`dispose`). */
  standIn(): { model: THREE.Object3D; clips: THREE.AnimationClip[]; settle: SebiDriver; dispose(): void };
  /** The possessed look's maps (uploaded ahead by the world's prepare, so the flip does not upload them). */
  textures: THREE.Texture[];
  dispose(): void;
}

/** `lift`: the camera wall's self-light from his own colours (0 on the phones): he stands out of a dim room on a small
 *  tile (the image review: at the far end of a room he merged into the wall). */
export async function loadSebi(profile: SebiProfile, renderer: THREE.WebGLRenderer | object, transcoder: string,
  { lift = 0 } = {}): Promise<SebiRig> {
  const ktx2 = new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer as THREE.WebGLRenderer);
  const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  // Asked for again when it fails (M-101): its transcoder's workers do not stay behind.
  const [gltf, fresh] = await Promise.all([prefetchSebi(profile).then((file) => loader.parseAsync(file, '')), moveClips('sebi')])
    .catch((error: unknown) => { ktx2.dispose(); throw error; });
  const model = gltf.scene;
  const root = new THREE.Group();
  root.name = 'sebi-model';
  // In the rest pose still.
  hideThighs(model);
  const settle = createDriver(model), sides = createSides(model), cuff = createCuff(model), scratches = createScratches(model), standing = new Map<string, THREE.Quaternion>();
  const spots = new Map<string, THREE.Vector3>();
  model.traverse((o) => { if ((o as THREE.Bone).isBone) { standing.set(o.name, o.quaternion.clone()); spots.set(o.name, o.position.clone()); } });
  // glTF faces +z; the game's actors face -z.
  model.rotation.y = Math.PI;
  root.add(model);
  const meshes: THREE.SkinnedMesh[] = [];
  const bones: Record<string, THREE.Bone> = {};
  const worn = new Set<THREE.Material>();
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isMesh) {
      // The shirt, shorts and legs share a material but not the number of shapes: WebGL would look its shader up again at
      // each of the three, every frame. One each (the pictures stay shared).
      if (worn.has(mesh.material as THREE.Material)) mesh.material = (mesh.material as THREE.Material).clone();
      const material = mesh.material as THREE.MeshStandardMaterial;
      worn.add(material);
      const part = PARTS[material.name];
      if (!part && material.name !== SCRATCHES) console.warn(`sebi: a material nobody knows, ${material.name}`);
      mesh.castShadow = !part?.inside && material.name !== SCRATCHES;
      if (!mesh.castShadow) mesh.userData.noCast = true;
      // The lashes: one pass (both sides of a see-through mesh would be drawn in two, with a change of shader each).
      material.forceSinglePass = true;
      // The skinned bounds lag the pose (a raised arm, the ceiling): never culled by a stale box. (The TV draws him
      // only in his room's feed anyway: the world hides his group in the others.)
      mesh.frustumCulled = false;
      meshes.push(mesh);
    }
    if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone;
  });
  // M-040: the light of the spot he stands on, and one kind of skin and cloth for everybody.
  const blood = await new THREE.TextureLoader().loadAsync(BLOOD[profile]).catch(() => new THREE.Texture());
  blood.flipY = false;
  const unlit = { value: 1 };
  const light = dress(model, blood.image ? { map: blood, unlit, part: soakedPart } : undefined);
  // Scale to 1.80 m whatever the export's units.
  const box = new THREE.Box3().setFromObject(model);
  const height = box.max.y - box.min.y;
  if (height > .5) model.scale.multiplyScalar(1.8 / height);
  model.updateMatrixWorld(true);
  model.position.y -= new THREE.Box3().setFromObject(model).min.y;

  // M-138: in the rest pose still.
  const setoff = createSetOff(model, bones), soles = undersides(model);
  relaxHands(bones, fresh);
  const mixer = new THREE.AnimationMixer(model);
  // `clips`: his own, for his talk, the win scene and the double of the scares. M-067: the new ones move him in the round.
  const clips = gltf.animations, moving = withMoves(clips, fresh), fingers = createFingers(bones, clips), arms = createArms(model, bones), clasp = createClasp(bones, clips, arms);
  const actions = new Map<Gait, THREE.AnimationAction>();
  for (const name of LOCOMOTION) {
    const found = moving.find((c) => c.name === name);
    if (!found) continue;
    // M-138: he looks at his watch on the feet he stands on, and his own walk and turns come down to the floor.
    const clip = name === 'IdleWatch' ? likeIdle(bones, moving.find((c) => c.name === 'Idle01'), found, 'whole') : seamless(onFloor(bones, soles, found));
    // Only rotations below the hips (the hips' height bob stays; no root travel: he moves by the server's pose).
    const action = mixer.clipAction(clip);
    action.setEffectiveWeight(0).play();
    actions.set(name, action);
  }
  // The walk, run and sprint play at the speed he moves (no sliding feet).
  const natural = groundSpeeds(model, mixer, bones, [...actions].filter(([name]) => !STANDS.includes(name)), actions.values());
  /** M-138: where in each gait a foot leaves the floor. */
  const lifts = new Map([...actions].filter(([name]) => !STANDS.includes(name)).map(([name, action]) => {
    action.setEffectiveWeight(1);
    const at = setoff.lifts(action.getClip().duration, (t) => { action.time = t; mixer.update(0); });
    action.setEffectiveWeight(0);
    action.time = 0;
    return [name, at] as const;
  }));
  // Only what is seen is played from here on: the others cost nothing.
  for (const [name, action] of actions) if (name !== 'Idle01') action.stop();
  const watch = actions.has('IdleWatch') ? createHabit(actions.get('IdleWatch')!.getClip().duration) : undefined;
  /** How fast a new walk can carry him. */
  const upTo = (name: Gait) => (natural.get(name) ?? 0) * PACE.most;
  const scratch = new THREE.Vector3();
  const talk = setupTalkActions(mixer, clips);

  // Face: morph weights eased toward targets.
  const morphs = meshes.filter((m) => m.morphTargetDictionary && isFace(m));
  const weights = new Map<string, number>();
  const targets = new Map<string, number>();
  const setTarget = (name: string, value: number) => targets.set(name, value);
  function applyMorphs(dt: number) {
    const k = 1 - Math.exp(-dt * 18);
    for (const [name, target] of targets) {
      const value = (weights.get(name) ?? 0) + (target - (weights.get(name) ?? 0)) * k;
      weights.set(name, value);
      for (const mesh of morphs) {
        const i = mesh.morphTargetDictionary![name];
        if (i !== undefined) mesh.morphTargetInfluences![i] = value;
      }
    }
  }

  // Locomotion state.
  let gait: Gait = 'Idle01';
  actions.get('Idle01')?.setEffectiveWeight(1);
  // M-068: head, eyes and feet over the clips. Measured standing in the idle pose.
  mixer.update(0);
  let shutDoors: readonly string[] = [], upstairs: number | undefined;
  const layer = createSebiLayer(model, bones, (x, z) => upstairs === undefined ? footing({ x, z }, shutDoors) : feastFooting({ x, z }, upstairs));
  let fade = .25;
  const old = LOCOMOTION.filter((name) => !fresh.some((clip) => clip.name === name));
  const blend = new Map<Gait, number>(LOCOMOTION.map((g) => [g, g === 'Idle01' ? 1 : 0]));
  /** Thresholds between the game's speeds (walk 1.4, hunt 1.7–1.9, hall hunt 2.3–2.6, alerts 2.86–3.25), with
   *  ±.15 m/s hysteresis so interpolation jitter does not flip the gait back and forth. */
  const RUN_FROM = 2.15, SPRINT_FROM = 3.0, HYST = .15;
  function choose(look: SebiLook): Gait {
    const v = look.speed, was = gait, lost = look.possessed && !look.ceiling && !look.handsBusy;
    if (v < .15) return Math.abs(setoff.turn) > 1.2 ? (setoff.turn > 0 ? 'TurnLeft' : 'TurnRight') : lost && actions.has('PossessedIdle') ? 'PossessedIdle' : 'Idle01';
    // M-067: the slow walks, as far as their own speed goes; above it his own as ever.
    const slow = look.carry ? 'WalkCarry' : lost ? 'Possessed' : look.search ? 'Search' : undefined;
    if (slow && v < Math.min(slow === 'Possessed' ? 1.2 : 1, upTo(slow)) - (was === slow ? 0 : .1)) return slow;
    const run = RUN_FROM + (was === 'Run' || was === 'Sprint' ? -HYST : HYST);
    const sprint = SPRINT_FROM + (was === 'Sprint' ? -HYST : HYST);
    if (v < run) return 'Walk';
    if (v < sprint || !actions.has('Sprint')) return 'Run';
    return 'Sprint';
  }

  // Talking.
  let lineId = '', seed = 1, asked = 0;
  let plan: Plan | undefined, planStart = 0, cues: Cue[] | undefined, lineEnd = 0, fakeNext = 0, fakeShape = 'X';
  let variantNow: 'normal' | 'horror' = 'normal';
  let blinkAt = 0, blinkT = -1;
  let possessed = false;
  let mood: SebiLook['mood'] = 'calm';
  let carryW = 0, ceilingW = 0, cowerW = 0, listenW = 0;
  /** Every bone a procedural turn touches, with its pose as the clips left it this frame. */
  const rest = new Map(['UpperChest', 'Neck', 'Head', 'LeftUpperArm', 'LeftLowerArm', 'RightUpperArm', 'RightLowerArm']
    .filter((name) => bones[name]).map((name) => [bones[name], bones[name].quaternion.clone()] as const));
  /** M-061: the bones the slap turned last frame, as they were. */
  const under = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  /** M-128: the fingers of the hand that holds somebody, as they were before it closed. */
  const clasped = new Map<THREE.Object3D, THREE.Quaternion>(), nape = new THREE.Vector3();
  const goal = new THREE.Quaternion();
  function overlay({ clip, t, weight, reach = 1, rise = 0 }: SlapPose) {
    for (const { bone: name, what, at } of clip) {
      const bone = bones[name];
      if (!bone || weight < .001) continue;
      if (!under.has(bone)) under.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() });
      const to = at(t);
      if (what === 'position') { bone.position.lerp(scratch.set(to[0] * reach, to[1], to[2] * reach), weight); bone.position.y += rise; }
      else bone.quaternion.slerp(goal.set(to[0], to[1], to[2], to[3]), weight);
    }
  }
  let lastLook: SebiLook | undefined;
  /** Dev: when each line's mouth was timed from (the snapshot's guess, then the voice's real start). */
  const starts: number[] = [];

  // The possessed look: every base-colour map swapped (the normal and roughness maps stay) and a glow in the eyes. Loaded
  // with the model, and swapped on the same materials: the eyes carry the glow map from the start at zero strength, so
  // the flip changes textures and a colour, never a shader (no compile mid-round).
  const materials = [...new Set(meshes.map((m) => m.material as THREE.MeshStandardMaterial))];
  // M-166: his bare legs hang on the clothes' picture: in a film they take the light his arms do, or they are black beside them.
  const legs = new Set(meshes.filter((m) => /^Sebi_Legs/.test(m.name)).map((m) => m.material));
  const looks = new Map<THREE.MeshStandardMaterial, { normal: THREE.Texture | null; possessed: THREE.Texture }>();
  const extraMaps: THREE.Texture[] = blood.image ? [blood] : [];
  let glowMap: THREE.Texture | undefined;
  let level = 1;
  /** The camera wall's lift now: in the new picture he is lit like the room, so only a dark room needs a little. */
  let raise = TONE.value ? 0 : lift, filmed = false, fury = 0;
  /** His own colours, with no camera lift. The losing scene can follow straight on a film picture, with no frame between that takes its light back. */
  function plain() {
    filmed = false;
    fury = 0;
    lift = raise = 0;
    filmed = false;
    level = 1;
    for (const m of materials) {
      m.color.copy(m.userData.base as THREE.Color);
      if (looks.has(m) && m.name !== EYES) m.emissive.setScalar(0);
    }
    paint();
  }
  /** Maps and self-light for the current look and room light. Every swap keeps the same shader: a material that ever
   *  has an emissive map has one from the start (the head's glow, or its own colours when lifted). */
  function paint() {
    const skin = filmed ? SKIN_FILMED : 1 + SKIN_LIFT * raise;
    unlit.value = 1 / skin;
    for (const [m, look] of looks) {
      m.map = possessed ? look.possessed : look.normal;
      m.color.copy(m.userData.base as THREE.Color).multiplyScalar(level);
      if (filmed && legs.has(m)) m.color.multiplyScalar(skin);
      // Both eyes: they have a material each (above).
      if (m.name === EYES && glowMap) {
        // The eyes' emissive slot always holds the glow map (WebGPU kept the old texture bound when a slot was swapped at
        // the flip). ×2.5 the export's glow when possessed: the eyes must read on a camera tile, and the camera wall
        // (lift) more: its tiles are small and the ceiling zoom is an upscaled tile.
        m.emissiveMap = glowMap;
        m.emissive.setScalar(possessed ? (lift && !filmed ? 12 : 2.5) : 0);
        // M-115a: his hate: redder still, all over the eye. (On the TV more light would turn it orange, then yellow.)
        if (fury) { m.emissive.r *= 1 + (filmed ? FURY.filmed : FURY.glow) * fury; m.emissive.g *= 1 - (filmed ? .97 : .8) * fury; m.emissive.b *= 1 - (filmed ? .97 : .8) * fury; }
        m.color.multiplyScalar(skin);
      } else if (PARTS[m.name]?.skin) {
        m.color.multiplyScalar(skin);
      } else if (lift && m.name !== 'SV3_Mouth') {
        m.emissiveMap = m.map;
        m.emissive.setScalar(raise * level);
      }
    }
  }
  try {
    const maps = new Map(await Promise.all(POSSESSED.map(async (name) => [name, await ktx2.loadAsync(possessedMap(profile, name))] as const)));
    for (const t of maps.values()) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; extraMaps.push(t); }
    for (const m of materials) {
      const name = PARTS[m.name]?.map, map = name && maps.get(name);
      if (!map) continue;
      sampleLike(map, m.map);
      looks.set(m, { normal: m.map, possessed: map });
      if (m.name === EYES) { glowMap = maps.get('glow')!; sampleLike(glowMap, m.map); }
    }
  } catch (error) {
    console.warn('sebi: possessed maps failed (he stays as he is in the horror act)', error);
  }
  // Every texture is made: the loader's transcoder workers go (one pool a round otherwise).
  ktx2.dispose();
  for (const m of materials) m.userData.base = m.color.clone();
  // Without the possessed maps (they failed): still lifted on the camera wall.
  if (!looks.size) for (const m of materials) if (PARTS[m.name]?.map) looks.set(m, { normal: m.map, possessed: m.map! });
  paint();
  for (const m of looks.keys()) m.needsUpdate = true;

  let unhook: (() => void) | undefined;
  const rig: SebiRig = {
    root, light,
    /** M-074: his head, world space. */
    headPoint: (out: THREE.Vector3) => bones.Head?.getWorldPosition(out),
    holdPoint(out, ear) {
      return ear && bones.LeftHand ? (bones.LeftMiddleIntermediate ?? bones.LeftHand).getWorldPosition(out) : betweenHands(bones, out);
    },
    update(dt, look, now) {
      // Before any clip starts or stops: the mixer keeps a starting clip's bones as they are then, and gives them back at its end.
      // M-128: the closed hand first, it was put on over all the others.
      for (const [bone, q] of clasped) bone.quaternion.copy(q);
      if (!clasped.size) clasp.loose();
      clasped.clear();
      fingers.back();
      lastLook = look;
      mood = look.mood;
      // Gait: one target, the others fade out; the walk and run play at the speed he moves (no sliding feet).
      let next = choose(look);
      // M-067: a look at his watch, when he has nothing else to do.
      if (watch?.(now / 1000, next === 'Idle01' && look.mood === 'calm' && !plan && !look.carry && !look.ear && !look.cower && !look.listen && !look.ceiling && !look.slap)) next = 'IdleWatch';
      root.updateWorldMatrix(true, false);
      const yaw = Math.atan2(root.matrixWorld.elements[8], root.matrixWorld.elements[10]), sets = STANDS.includes(gait) && !STANDS.includes(next);
      if (next !== gait) { fade = gait === 'IdleWatch' ? .2 : .25; gait = next; }
      for (const [name, action] of actions) {
        const want = name === gait ? 1 : 0;
        const w = blend.get(name)! + Math.sign(want - blend.get(name)!) * Math.min(Math.abs(want - blend.get(name)!), dt / fade);
        blend.set(name, w);
        if (!w && name !== 'Idle01') { if (action.isScheduled()) action.stop(); continue; }
        if (!action.isScheduled()) {
          action.reset().play();
          // M-138: he sets off with the foot on the side he goes to.
          const up = name === gait && sets && lifts.get(name);
          if (up) action.time = setoff.lead(yaw) > 0 ? up.left : up.right;
        }
        action.setEffectiveWeight(w);
        const own = natural.get(name), slow = SLOW.includes(name);
        action.timeScale = own ? THREE.MathUtils.clamp(look.speed / own, slow ? PACE.least : .5, slow ? PACE.most : 1.6) : 1;
      }
      // Talk: the director's chunks before the mixer, the head and breath after it.
      let state: TalkState | undefined;
      const t = (now - planStart) / 1000;
      if (plan) {
        if (t > plan.dur + 1.2) { plan = undefined; driveTalk(talk, { chunks: [] }); }
        else { state = evalPlan(plan, t); driveTalk(talk, look.handsBusy ? { chunks: [] } : state, dt); }
      }
      // The mixer writes a bone only when its mixed value changed (three's PropertyMixer): restore the bones the
      // procedural turns moved last frame, or a held pose would take the turn again every frame (the chest drifted).
      setoff.restore();
      if (under.size) { for (const [bone, { q, p }] of under) { bone.quaternion.copy(q); bone.position.copy(p); } under.clear(); }
      for (const [bone, q] of rest) bone.quaternion.copy(q);
      layer.restore();
      mixer.update(dt);
      for (const [bone, q] of rest) q.copy(bone.quaternion);
      layer.keep();
      if (state) applyProcedural(model, { chest: bones.UpperChest, neck: bones.Neck, head: bones.Head }, state);
      // Holding poses over whatever the clips do: eased in and out.
      carryW += (Number(look.carry) - carryW) * Math.min(1, dt * 6);
      cowerW += (Number(!!look.cower) - cowerW) * Math.min(1, dt * 10);
      listenW += (Number(!!look.listen && !look.cower) - listenW) * Math.min(1, dt * 4);
      // His own axes: x his left, y up, z his front; a negative turn about x swings an arm forward.
      // Carry: upper arms a little forward and in, forearms level, hands together at the waist.
      const arm = carryW * (1 - blend.get('WalkCarry')!);
      if (arm > .01) for (const [side, inward] of [['Left', -1], ['Right', 1]] as const) {
        turnBone(model, bones[side + 'UpperArm'], -30 * arm, 0, 14 * inward * arm);
        turnBone(model, bones[side + 'LowerArm'], -62 * arm, 22 * inward * arm, 0);
      }
      // Posture: his old clips hang the head forward (the image review: hunched next to the LOCKED model); a little
      // up, while one of those plays (M-067). On the ceiling (upside down) he nods toward his chest instead: his face turns up to the camera above.
      ceilingW += (Number(look.ceiling) - ceilingW) * Math.min(1, dt * 3);
      let hang = 0;
      for (const name of old) hang += blend.get(name)!;
      hang = Math.min(1, hang);
      turnBone(model, bones.Neck, -4 * hang + 18 * ceilingW, 0, 0);
      turnBone(model, bones.Head, -6 * hang + 24 * ceilingW, 0, 0);
      // M-055: bent over, the right arm across his eyes, whatever his legs do.
      if (cowerW > .01) {
        turnBone(model, bones.UpperChest, 24 * cowerW, 0, 0);
        turnBone(model, bones.Head, 16 * cowerW, -14 * cowerW, 0);
        turnBone(model, bones.RightUpperArm, -124 * cowerW, 0, 22 * cowerW);
        turnBone(model, bones.RightLowerArm, -28 * cowerW, 78 * cowerW, 0);
      }
      // An ear to the door.
      if (listenW > .01) {
        turnBone(model, bones.UpperChest, 13 * listenW, 0, 0);
        turnBone(model, bones.Neck, 0, 34 * listenW, 0);
        turnBone(model, bones.Head, 0, 38 * listenW, 8 * listenW);
      }
      if (scratches) scratches.visible = !possessed;
      // M-061: his slap over all of that. M-072: the walk by the ear first, so it is there already when the slap fades.
      for (let it = look.slap; it; it = it.over) overlay(it);
      // M-068: his eyes and head to a player, his feet on the floor, over every pose of this frame. The poses that turn his head
      // themselves keep it.
      const upright = !look.ceiling && ceilingW < .05 && !look.limp;
      const free = !look.slap && !look.ear && !look.cower && !look.listen && gait !== 'Search' && gait !== 'IdleWatch';
      // M-138: first where his head, chest and hips are on the way to where he goes, and his feet on that way.
      const walks = !STANDS.includes(gait);
      setoff.update(dt, { yaw, hips: 0, walks, steps: walks || gait === 'TurnLeft' || gait === 'TurnRight', ease: EASE,
        free: !look.slap && !look.ear, jumped: look.jumped || !upright });
      shutDoors = look.closed ?? []; upstairs = look.upstairs;
      layer.update(dt, { steps: setoff.busy, turned: setoff.turned, lag: setoff.lag, speed: look.speed, target: look.target, attention: state || look.carry ? .6 : 1,
        look: upright && free, feet: upright, jumped: look.jumped });
      // The clothes and the forearms, to the pose as it is now.
      if (look.slap?.work) {
        for (const name of WORKED) { const bone = bones[name]; if (bone && !rest.has(bone) && !under.has(bone)) under.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() }); }
        const { mirrored } = look.slap.work, { weight } = look.slap;
        sides.pose(mirrored && (() => arms(mirrored(), weight)));
        arms(look.slap.work, weight);
      } else sides.pose();
      settle();
      // M-066: what his hands hold: the thermostat. (The slap, the ear walk and the hammering bring their own fingers.)
      fingers.lay(dt, look.slap ? look.slap.holds ?? look.slap.work?.holds : look.carry ? { Left: 'Grip', Right: 'Grip' } : look.smash ? { Right: 'Grip' } : {});
      // Mouth: the cue at this moment; a line with no cues opens and closes on a rough syllable rhythm.
      let shape = 'X';
      if (cues && now < lineEnd) {
        const c = cues.findLast((q) => q[0] <= t);
        shape = c ? c[1] : 'X';
      } else if (!cues && now < lineEnd) {
        if (now > fakeNext) { fakeShape = ['B', 'C', 'D', 'E', 'F', 'X', 'C', 'B'][Math.floor(Math.random() * 8)]; fakeNext = now + 80 + Math.random() * 110; }
        shape = fakeShape;
      }
      for (const [v, name] of VISEME_NAMES) setTarget(name, v === shape ? 1 : 0);
      // Expressions: annoyed (brows and frown), the possessed stare, otherwise a neutral face.
      const stare = possessed && look.mood !== 'calm' || variantNow === 'horror' && !!plan;
      setTarget('horror_stare', stare ? 1 : 0);
      setTarget('brows_angry', !stare && mood === 'annoyed' ? .7 : 0);
      setTarget('frown', !stare && mood === 'annoyed' ? .5 : 0);
      setTarget('eyes_wide', stare ? .4 : 0);
      // A lecture's loud syllables: his lip goes up a little.
      setTarget('snarl', !stare && mood === 'annoyed' && state ? SNARL * THREE.MathUtils.smoothstep(state.loud, .55, .9) : 0);
      // M-115a: his hate from the floor: brows down, the lips off the teeth, and the jaw grinds: it stands, then slips.
      const rage = look.slap?.fury ?? 0, shock = look.slap?.shock ?? 0;
      const base = stare ? 1 : 0, wide = base * .4 + (1 - base * .4) * shock, still = base * (1 - shock);
      if (shock > 0) { setTarget('horror_stare', still); setTarget('eyes_wide', wide); setTarget('viseme_D', shock); }
      if (rage > 0) {
        // It comes out of the face he has, the surprise included.
        const slip = look.slap?.jaw ?? 0, own = Math.min(1, 3 * rage), out = (from: number, to: number) => from + (to - from) * own;
        setTarget('horror_stare', out(still, 1 - .7 * rage));
        setTarget('viseme_D', shock * (1 - own));
        setTarget('brows_angry', rage);
        setTarget('snarl', rage * (.85 + .15 * slip));
        setTarget('viseme_B', rage * (.55 + .3 * slip));
        setTarget('eyes_wide', out(wide, .15 * rage));
      }
      // Blinks: the director's during a line, otherwise every 2.5–6.5 s (rarely when possessed).
      let blink = 0;
      if (state) blink = state.blink;
      else {
        if (now > blinkAt) { blinkT = now; blinkAt = now + (possessed ? 6000 : 2500) + Math.random() * 4000; }
        const d = (now - blinkT) / 1000;
        blink = d < .07 ? d / .07 : d < .2 ? 1 - (d - .07) / .13 : 0;
      }
      // He does not blink while he hates.
      blink *= 1 - rage;
      weights.set('blink_L', blink); weights.set('blink_R', blink);
      targets.set('blink_L', blink); targets.set('blink_R', blink);
      applyMorphs(dt);
      // A dark room: the model dims like the capsule did (the baked flat has no light for him there).
      // Near the key light (decay 2, tuned for the capsule's middle) his face took 4–50× the light: scaled back
      // (steps of .05: a repaint is only colours, but not every frame).
      const fresh = TONE.value > 0, want = (look.dim ?? 1) * (fresh ? 1 : Math.round((look.dark ? .45 : 1) * look.near * 20) / 20);
      const up = look.filmed ? 0 : look.smash ? lift * SMASH_LIFT : !fresh ? lift : look.dark ? lift * DARK_LIFT : 0;
      cuff(!!look.strip);
      const hate = Math.round(rage * 20) / 20;
      if (want !== level || up !== raise || hate !== fury || filmed !== !!look.filmed) {
        fury = hate;
        filmed = !!look.filmed;
        level = want;
        raise = up;
        for (const m of materials) if (!looks.has(m)) m.color.copy(m.userData.base as THREE.Color).multiplyScalar(level);
        paint();
      }
    },
    mirrored: sides.show,
    say(id, variant, start, duration) {
      starts.push(start);
      // The same line again (re-timed to its sound): the same gestures, only shifted.
      if (id !== lineId) seed = (Math.random() * 1e9) | 0;
      lineId = id;
      const mine = ++asked;
      void lipsync(variant).then((all) => {
        // A newer line (or re-timing) came while this one's cues loaded.
        if (mine !== asked) return;
        variantNow = variant;
        planStart = start;
        const line = all[id];
        const phase: TalkPhase = variant === 'horror' ? 'horror' : mood === 'annoyed' ? 'lecture'
          : line?.phase === 'lecture' || line?.phase === 'unease' || line?.phase === 'win' ? line.phase as TalkPhase : 'comedy';
        if (line) {
          cues = line.c;
          // M-118: a line he breaks off: the mouth stops with the sound.
          const said = Math.min(line.d, duration ?? line.d);
          lineEnd = start + said * 1000;
          plan = planLine({ env: said < line.d - .3 ? line.e.slice(0, Math.ceil(said * line.f)) : line.e, fps: line.f, phase, seed, clipLen: talk.clipLen });
        } else {
          // W01 and the M-029 fake voice: no cues, a rough mouth for the length of the sound.
          cues = undefined;
          const seconds = duration ?? 2;
          lineEnd = start + seconds * 1000;
          const env = Array.from({ length: Math.ceil(seconds * 30) }, (_, i) => .55 + .35 * Math.sin(i * .9) * Math.sin(i * .23));
          plan = planLine({ env, fps: 30, phase, seed, clipLen: talk.clipLen });
        }
      });
    },
    hush() { lineEnd = 0; },
    clasp(arm, how) {
      const side = how.hand ?? 'Right';
      for (const bone of clasp.turned(side)) clasped.set(bone, bone.quaternion.clone());
      for (const name of WORKED) { const bone = bones[name]; if (bone && !rest.has(bone) && !under.has(bone)) under.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() }); }
      clasp.hold(side, arm, how);
      settle();
    },
    shoulder(into) {
      const { RightUpperArm: arm, Neck: neck } = bones;
      if (!arm || !neck) return undefined;
      arm.updateWorldMatrix(true, false); neck.updateWorldMatrix(true, false);
      return into.setFromMatrixPosition(arm.matrixWorld).lerp(nape.setFromMatrixPosition(neck.matrixWorld), .12);
    },
    possess(on) {
      if (on === possessed) return;
      possessed = on;
      paint();
    },
    double: (material) => createDouble(root, standing, clips.find((clip) => clip.name === 'Idle01'), material),
    standIn() {
      const copy = clone(model), skeletons = new Set<THREE.Skeleton>();
      // M-115a: not with his hammer.
      copy.getObjectByName('hammer')?.removeFromParent();
      // Not only rotation.y: read back from a quaternion the half turn may be in the other two.
      copy.quaternion.identity();
      // The materials are shared, so the light is too (a copy of userData is only numbers).
      copy.userData.light = light;
      copy.traverse((o) => {
        const mesh = o as THREE.SkinnedMesh;
        if (standing.has(o.name)) { o.quaternion.copy(standing.get(o.name)!); o.position.copy(spots.get(o.name)!); }
        if (mesh.skeleton) skeletons.add(mesh.skeleton);
        mesh.morphTargetInfluences?.fill(0);
      });
      return { model: copy, clips: moving, settle: createDriver(copy), dispose: () => { for (const skeleton of skeletons) skeleton.dispose(); } };
    },
    lend() {
      const was = { lift, raise, level, filmed };
      plain();
      setoff.restore();
      return () => { ({ lift, raise, level, filmed } = was); paint(); };
    },
    puppet() {
      // The losing scene can follow straight on a film picture, with no frame between that takes its light back.
      filmed = false;
      cuff(false);
      sides.pose();
      plain();
      setoff.restore();
      layer.release();
      mixer.stopAllAction();
      for (const mesh of morphs) mesh.morphTargetInfluences!.fill(0);
      model.rotation.y = 0;
      return { model, mixer, clips, settle };
    },
    textures: extraMaps,
    dispose() {
      unhook?.();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      for (const skeleton of new Set(meshes.map((m) => m.skeleton))) skeleton.dispose();
      for (const map of extraMaps) map.dispose();
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const m of materials) {
        for (const map of [m.map, m.normalMap, m.roughnessMap, m.emissiveMap]) map?.dispose();
        m.dispose();
      }
      for (const [, look] of looks) { look.normal?.dispose(); look.possessed.dispose(); }
    },
  };
  // Dev builds: the live rig for the test scripts (gait weights, morphs, talk).
  if (import.meta.env?.DEV) (globalThis as { __sebiCount?: number }).__sebiCount = ((globalThis as { __sebiCount?: number }).__sebiCount ?? 0) + 1;
  if (import.meta.env?.DEV) unhook = hook('__sebi', { rig, mixer, clips, actions, blend, weights, natural, talk, bones, layer, switches: SEBI_LAYER,
    get look() { return lastLook; }, get poses() { return { carryW, ceilingW, cowerW, listenW }; }, get line() { return { cues, planStart, lineEnd, talking: !!plan, variant: variantNow, starts }; } });
  return rig;
}
