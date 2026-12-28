// M-039, M-066: Adiță's model (tools/adita/pack.mjs), twice: the drunk on the landing, drawn by the round's own renderer, and
// the face of the scare on a small stage of its own (its own canvas and WebGL context: the TV's wall may be WebGPU).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { deinterleaveAttribute } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createFace, mouthFor } from '../characters/face.ts';
import { sampleLike } from '../characters/looks.ts';
import { moveClips, withMoves } from '../characters/moves.ts';
import { outfit } from '../players/parts.ts';
import { contactShadow, disposeShadow } from '../sebi/body.ts';
import { createDriver } from '../sebi/driver.ts';
import { turnBone } from '../sebi/talk.ts';
import { BELOW, crawl, CRAWL, handDown, LIFT, LIFT_SCENE, LIFT_SPOT, liftPose, lookUp, SCARE, STEP, UP, type AditaPlace } from './story.ts';

export type AditaProfile = 'tv' | 'phone';
/** M-069: his face's own blinks (the players' are 1 to 4). */
export const ADITA_SEED = 5;
/** The top of mouthAt (story.ts). */
const LOUDEST = .45;
const FILES = {
  tv: { model: new URL('./tv/adita.glb', import.meta.url).href, scare: {
    Adita_Face: new URL('./tv/scare-face.ktx2', import.meta.url).href, Adita_Head: new URL('./tv/scare-head.ktx2', import.meta.url).href, Hands_B: new URL('./tv/scare-hands.ktx2', import.meta.url).href } },
  phone: { model: new URL('./phone/adita.glb', import.meta.url).href, scare: {
    Adita_Face: new URL('./phone/scare-face.ktx2', import.meta.url).href, Adita_Head: new URL('./phone/scare-head.ktx2', import.meta.url).href, Hands_B: new URL('./phone/scare-hands.ktx2', import.meta.url).href } },
} as const;
/** The colour maps of his changed face, head and hands, each with its mesh (the scene after the credits has them too, M-045). All
 *  three or none: a changed face over his own hands is a broken picture. */
export async function scareMaps(profile: AditaProfile, model: THREE.Object3D, ktx2: KTX2Loader) {
  const got = await Promise.allSettled(Object.entries(FILES[profile].scare).map(async ([name, url]) => {
    const mesh = model.getObjectByName(name) as THREE.Mesh | undefined;
    if (!mesh?.isMesh) throw new Error(`adita: no ${name}`);
    return { mesh, map: sampleLike(await ktx2.loadAsync(url), (mesh.material as THREE.MeshStandardMaterial).map) };
  }));
  const failed = got.find((it) => it.status === 'rejected');
  const maps = got.flatMap((it) => it.status === 'fulfilled' ? [it.value] : []);
  if (failed) { for (const { map } of maps) map.dispose(); throw failed.reason; }
  return maps;
}
/** One pair of eyes at a time: his own, the changed ones, or shut. */
export function eyesOf(model: THREE.Object3D) {
  const [open, scare, closed] = ['Adita_Eyes', 'Adita_EyesScare', 'Adita_EyesClosed'].map((name) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`adita: no ${name}`);
    return found;
  });
  return (which: 'open' | 'scare' | 'closed') => { open.visible = which === 'open'; scare.visible = which === 'scare'; closed.visible = which === 'closed'; };
}
/** WebGPU tells two meshes' shapes apart by their attributes' ids, and packed (interleaved) ones have none: of two meshes with as many
 *  shapes (his face and his head) one would move like the other. Before they are first drawn. */
export function ownShapes(meshes: readonly THREE.Mesh[]) {
  for (const { geometry } of meshes) for (const key of ['position', 'normal'] as const) {
    // (Its type says it returns nothing.)
    geometry.morphAttributes[key] &&= geometry.morphAttributes[key].map((a) => a instanceof THREE.InterleavedBufferAttribute
      ? (deinterleaveAttribute as unknown as (a: THREE.InterleavedBufferAttribute) => THREE.BufferAttribute)(a) : a);
  }
}

const bytes = new Map<string, Promise<ArrayBuffer>>();
/** The model's bytes, fetched once per page. */
export function prefetchAdita(profile: AditaProfile) {
  const url = FILES[profile].model;
  let got = bytes.get(url);
  if (!got) {
    got = fetch(url, { priority: 'low' }).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`adita.glb: ${r.status}`)));
    // A failed fetch is tried again next time.
    got.catch(() => bytes.delete(url));
    bytes.set(url, got);
  }
  return got;
}

function open(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
  // In the rest pose still.
  const settle = createDriver(model), eyes = eyesOf(model);
  outfit(model);
  const meshes: THREE.SkinnedMesh[] = [], bones: Record<string, THREE.Object3D> = {}, parts = new Map<string, THREE.Object3D>();
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name] = o;
    if (o.name.startsWith('Adita_')) parts.set(o.name.slice(6), o);
    if ((o as THREE.SkinnedMesh).isMesh) meshes.push(o as THREE.SkinnedMesh);
  });
  ownShapes(meshes);
  const mixer = new THREE.AnimationMixer(model);
  const materials = [...new Set(meshes.map((m) => m.material as THREE.MeshStandardMaterial))];
  return {
    meshes, bones, parts, mixer, materials, settle, eyes,
    action(name: string, copy = false) {
      const clip = clips.find((c) => c.name === name);
      if (!clip) throw new Error(`adita: no clip ${name}`);
      const own = copy ? clip.clone() : clip;
      const action = mixer.clipAction(own);
      // Held at its last frame: the crawl ends two steps up.
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      return action.setEffectiveWeight(0).play();
    },
    /** The same value on the face, the head and the mouth. */
    shape(name: 'Scare', value: number) {
      for (const mesh of meshes) {
        const i = mesh.morphTargetDictionary?.[name];
        if (i !== undefined) mesh.morphTargetInfluences![i] = value;
      }
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      model.removeFromParent();
      for (const skeleton of new Set(meshes.map((m) => m.skeleton))) skeleton.dispose();
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const m of materials) { for (const map of mapsOf(m)) map.dispose(); m.dispose(); }
    },
  };
}
const mapsOf = (m: THREE.MeshStandardMaterial) => [m.map, m.normalMap, m.roughnessMap].flatMap((map) => map ? [map] : []);
const loaderFor = (renderer: object, transcoder: string) => new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer as THREE.WebGLRenderer);
async function parse(profile: AditaProfile, ktx2: KTX2Loader) {
  const [gltf, moves] = await Promise.all([prefetchAdita(profile).then((file) => new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).parseAsync(file, '')), moveClips('adita')]);
  return { model: gltf.scene, ...open(gltf.scene, withMoves(gltf.animations, moves)) };
}

// ── The drunk on the landing ────────────────────────────────────────────────────────────────────────────────────
export interface AditaSight {
  /** Seconds since they came to this landing. */
  t: number;
  /** 0 to .45. */
  mouth: number;
  /** The timer light, 0 to 1. */
  lamp: number;
}
/** What the light of the stairwell leaves of his colours; a little self-light on the camera wall (as the players'). */
const LIGHT = { phone: { on: 1, off: .22, glow: 0, near: 1 }, tv: { on: 1.25, off: .45, glow: .4, near: .4 } } as const;

/** The crawl's knees and hands are a few cm deep in the steps (measured over the clip): this much up, m. */
const RAISE = .025;

export type Adita = Awaited<ReturnType<typeof loadAdita>>;
/** `seen`: whose light he stands in (M-062: a laptop has the TV's files and the phones' light). */
export async function loadAdita(profile: AditaProfile, renderer: object, transcoder: string, seen = profile) {
  const ktx2 = loaderFor(renderer, transcoder);
  const it = await parse(profile, ktx2).finally(() => ktx2.dispose());
  const { model, bones, mixer, materials, meshes, settle, eyes } = it;
  const face = createFace(model, ADITA_SEED);
  /** M-069: `t` seconds on his clock. */
  const speak = (t: number, mouth: number) => { face.setViseme(mouthFor(mouth / LOUDEST)); face.at(t); };
  const root = new THREE.Group();
  root.name = 'adita';
  root.add(model);
  root.updateMatrixWorld(true);
  // The skinned bounds lag the pose: one ball around the whole crawl (he faces +z and climbs that way).
  const ball = new THREE.Sphere(new THREE.Vector3(0, 1, .9), 2.6);
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.boundingSphere = ball.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
  }
  for (const m of materials) {
    m.userData.base = m.color.clone();
    m.emissiveMap = m.map;
    m.emissive.setScalar(0);
    m.needsUpdate = true;
  }
  const crawling = it.action('CrawlStairs'), again = it.action('CrawlStairs', true), argue = it.action('MxArgue1'),
    talk = it.action('MxTalk2'), scene = it.action('LiftScene');
  const all = [crawling, again, argue, talk, scene];
  const shadow = contactShadow();
  root.add(shadow);
  const chest = ['Spine', 'Chest', 'UpperChest', 'Neck', 'Head'].map((name) => bones[name]).filter(Boolean);
  const rest = new Map(chest.map((bone) => [bone, bone.quaternion.clone()] as const));
  const light = LIGHT[seen];

  function pose(entries: readonly (readonly [THREE.AnimationAction, number, number])[]) {
    for (const action of all) action.setEffectiveWeight(0);
    for (const [action, time, weight] of entries) {
      action.paused = false;
      action.enabled = true;
      action.time = time;
      action.setEffectiveWeight(weight);
    }
    // The mixer writes a bone only when its mixed value changed: last frame's breath is taken back first.
    for (const [bone, q] of rest) bone.quaternion.copy(q);
    mixer.update(0);
    for (const [bone, q] of rest) q.copy(bone.quaternion);
  }

  /** On the landing his hand lies on the floor, not on a step that is not there: the arm of two bones, solved; the hand keeps its turn. */
  const [shoulder, elbow, wrist, goal, axis] = Array.from({ length: 5 }, () => new THREE.Vector3()), kept = new THREE.Quaternion(), turn = new THREE.Quaternion(), above = new THREE.Quaternion();
  function lower(side: 'Left' | 'Right') {
    const upper = bones[side + 'UpperArm'], fore = bones[side + 'LowerArm'], hand = bones[side + 'Hand'];
    root.updateMatrixWorld(true);
    const down = handDown(hand.getWorldPosition(wrist).x);
    if (!down) return;
    hand.getWorldQuaternion(kept);
    const swing = (bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) => {
      turn.setFromUnitVectors(from.normalize(), to.normalize());
      bone.parent!.getWorldQuaternion(above);
      bone.quaternion.premultiply(above.clone().invert().multiply(turn).multiply(above));
      bone.updateMatrixWorld(true);
    };
    upper.getWorldPosition(shoulder); fore.getWorldPosition(elbow);
    goal.copy(wrist).setY(wrist.y - down);
    const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(wrist), far = Math.min(shoulder.distanceTo(goal), (a + b) * .995);
    // The elbow stays on its side of the line from the shoulder to the hand.
    const line = goal.clone().sub(shoulder).normalize(), along = (a * a + far * far - b * b) / (2 * far);
    axis.copy(elbow).sub(shoulder); axis.addScaledVector(line, -axis.dot(line)).normalize();
    const bent = shoulder.clone().addScaledVector(line, along).addScaledVector(axis, Math.sqrt(Math.max(0, a * a - along * along)));
    swing(upper, elbow.clone().sub(shoulder), bent.sub(shoulder));
    swing(fore, hand.getWorldPosition(wrist).sub(fore.getWorldPosition(elbow)), shoulder.addScaledVector(line, far).sub(elbow));
    hand.quaternion.copy(fore.getWorldQuaternion(above).invert().multiply(kept));
  }

  function shine(level: number, glow: number = light.glow) {
    for (const m of materials) {
      m.color.copy(m.userData.base as THREE.Color).multiplyScalar(level);
      m.emissive.setScalar(m.map ? glow * level : 0);
    }
  }
  const lit = (lamp: number) => light.off + (light.on - light.off) * lamp;
  const hips = new THREE.Vector3(), length = scene.getClip().duration;
  // M-116: his back and head as he comes out of the lift: so he looks up at them before the hit.
  pose([[scene, UP.to, 1]]);
  const upright = chest.map((bone) => bone.quaternion.clone());

  return {
    root, meshes, materials,
    get textures() { return [...new Set(materials.flatMap(mapsOf))]; },
    update(place: AditaPlace, { t, mouth, lamp }: AditaSight) {
      eyes('open');
      shadow.visible = place === 'lift';
      shadow.position.x = shadow.position.z = 0;
      let breath = 0;
      if (place === 'lift') {
        root.position.set(LIFT_SPOT.x, 0, LIFT_SPOT.z);
        root.rotation.y = Math.PI;
        const { clip, time, other, weight } = liftPose(t);
        const [now, was] = clip === 'MxArgue1' ? [argue, talk] : [talk, argue];
        pose([[now, time, weight], [was, other % was.getClip().duration, 1 - weight]]);
      } else {
        // Up the flight below theirs.
        const { time, next, up } = crawl(t);
        root.rotation.y = -Math.PI / 2;
        root.position.set(BELOW.x - up * STEP.run, BELOW.y + up * STEP.rise + RAISE, BELOW.z);
        pose([[crawling, time, 1 - next], [again, CRAWL.from, next]]);
        breath = 1;
      }
      if (breath) {
        const k = breath * Math.sin(t * Math.PI * 2 / 4.6);
        turnBone(model, bones.Spine, -k * .5, 0, 0);
        turnBone(model, bones.Chest, -k, 0, 0);
        turnBone(model, bones.UpperChest, -k * .6, 0, 0);
        turnBone(model, bones.Head, k * 1.3, 0, 0);
        lower('Left');
        lower('Right');
      }
      settle();
      speak(t, mouth);
      shine(lit(lamp));
    },
    /** M-052: `t` seconds since the lift's button was pressed (0: he sits behind its doors). The clip carries him from the
     *  cabin to the sofa: the model stays where it is. `cabin`: the lamp in there. */
    scene({ t, mouth, lamp, cabin }: AditaSight & { cabin: number }) {
      root.position.set(LIFT_SCENE.x, 0, LIFT_SCENE.z);
      root.rotation.y = 0;
      eyes(t >= LIFT.eyes ? 'closed' : 'open');
      pose([[scene, Math.max(0, Math.min(length, t)), 1]]);
      const up = lookUp(t);
      if (up) chest.forEach((bone, i) => bone.quaternion.slerp(upright[i], up));
      face.setMood(t >= UP.smile && t < LIFT.hit ? 'amused' : 'neutral');
      // Asleep: his chest rises, slowly. He sits with his back to the wall (M-103).
      const k = t > LIFT.eyes ? Math.min(1, (t - LIFT.eyes) / 2) * 1.3 * (1 - Math.cos((t - LIFT.eyes) * Math.PI * 2 / 5.2)) : 0;
      if (k) {
        turnBone(model, bones.Spine, k * .5, 0, 0);
        turnBone(model, bones.Chest, k, 0, 0);
        turnBone(model, bones.UpperChest, k * .5, 0, 0);
        turnBone(model, bones.Head, -k * 1.6, 0, 0);
      }
      settle();
      if (t < LIFT.eyes) speak(t, mouth); else face.rest();
      root.updateMatrixWorld(true);
      root.worldToLocal(bones.Hips.getWorldPosition(hips));
      shadow.visible = t < LIFT.walk + 3.6;
      shadow.position.set(hips.x, shadow.position.y, hips.z);
      // From the cabin's lamp into the landing's light.
      const out = Math.max(0, Math.min(1, (hips.z + .2) / .5));
      // The TV shows him full screen: without what lifts him in a small tile.
      shine((lit(cabin * .75) * (1 - out) + lit(lamp) * out) * light.near, light.glow * light.near * .5);
    },
    dispose() {
      disposeShadow(shadow);
      it.dispose();
      root.removeFromParent();
    },
  };
}

// ── His face ────────────────────────────────────────────────────────────────────────────────────────────────────
const NIGHT = '#04060a';
/** The clip's frames of the hit (30 a second). */
const FIRST = 5, LAST = 32;
const DARKER = { Hair: .3, HairStrands: .3, Mouth: .55 } as const;
export type AditaFace = Awaited<ReturnType<typeof loadFace>>;

/** The stage of the scare: only him, on near-black. The camera is ref/scare_shot_camera.py's. Everything is compiled and
 *  uploaded, and the whole hit drawn once, before this resolves. `lost`: its GPU context is gone (`back`: it is there again,
 *  as after a phone that slept). */
export async function loadFace(profile: AditaProfile, transcoder: string, lost: () => void, back: () => void) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  let gone = false;
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); if (!gone) lost(); });
  const free = () => { gone = true; renderer.dispose(); renderer.forceContextLoss(); };
  const ktx2 = loaderFor(renderer, transcoder);
  try {
    const it = await parse(profile, ktx2);
    const { model, bones, parts, mixer, meshes, settle } = it;
    for (const { mesh, map } of await scareMaps(profile, model, ktx2)) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.map!.dispose();
      material.map = map;
    }
    it.eyes('scare');
    // Nothing casts a shadow here: the hair and the inside of the mouth are taken down by hand to the reference's.
    for (const [name, part] of parts) {
      const less = DARKER[name.replace('_outside', '') as keyof typeof DARKER];
      if (less) ((part as THREE.Mesh).material as THREE.MeshStandardMaterial).color.multiplyScalar(less);
    }
    for (const mesh of meshes) mesh.frustumCulled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(NIGHT);
    scene.add(model);
    // The warm one close to the lens, the dim blue one behind him.
    const warm = new THREE.PointLight('#f4ecd6', 2.3), blue = new THREE.PointLight('#7f9ad8', 3.4);
    warm.position.set(.25, 1.35, 1);
    blue.position.set(-.8, 1.8, -1);
    scene.add(warm, blue, new THREE.AmbientLight('#8fa0c0', .06));
    const camera = new THREE.PerspectiveCamera(54, 16 / 9, .03, 12);
    const action = it.action('Scare').setEffectiveWeight(1);
    const at = new THREE.Vector3(), aim = new THREE.Vector3(), skull = new THREE.Vector3(), v = new THREE.Vector3();

    function resize() {
      const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
      renderer.setPixelRatio(profile === 'tv' ? Math.min(1, 1920 / w, 1080 / h) : Math.min(1.5, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    /** `t`: seconds into the hit. `still`: no shake. */
    function draw(t: number, still = false) {
      const f = Math.min(LAST, FIRST + t / SCARE.hit * (LAST - FIRST));
      action.paused = false;
      action.enabled = true;
      action.time = Math.min(f / 30, action.getClip().duration);
      mixer.update(0);
      settle();
      it.shape('Scare', Math.max(0, Math.min(1, (f - 5) / 4)));
      model.updateMatrixWorld(true);
      bones.Head.getWorldPosition(skull);
      const near = Math.max(0, Math.min(1, (f - 4) / 6));
      aim.set(0, .6, .32).lerp(v.copy(skull).add({ x: 0, y: .055, z: .05 }), near);
      at.set(.03, 1.12, 1.05).lerp(v.copy(skull).add({ x: .02, y: .09, z: .4 }), near);
      const shake = !still && f >= 9 ? .012 * Math.max(0, 1 - (f - 9) / 20) : 0;
      camera.position.set(at.x + shake * Math.sin(f * 5.1), at.y + shake * Math.cos(f * 4.3), at.z);
      camera.lookAt(aim);
      renderer.render(scene, camera);
    }
    resize();
    await renderer.compileAsync(scene, camera);
    const warmUp = () => { for (const t of [0, .15, .5, SCARE.hit]) draw(t); };
    warmUp();
    // After three's own listener, which sets the renderer up again.
    canvas.addEventListener('webglcontextrestored', () => { if (!gone) { warmUp(); back(); } });
    return { canvas, renderer, resize, draw,
      dispose() { it.dispose(); free(); } };
  } catch (error) {
    free();
    throw error;
  } finally {
    ktx2.dispose();
  }
}
