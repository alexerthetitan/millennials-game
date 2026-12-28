// M-049, M-066: Bunica's model (tools/granny/pack.mjs): one body, two heads of which one is ever shown, the body's and the hands'
// second set of colours, six clips, the candle in her hand and the fingers round it. The good face and the other one are never blended: they change places in
// the dark.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createFace, mouthFor, type Mood } from '../characters/face.ts';
import { createFingers } from '../characters/fingers.ts';
import { sampleLike } from '../characters/looks.ts';
import { softHair } from '../players/parts.ts';
import { contactShadow, disposeShadow } from '../sebi/body.ts';
import { CLIPS, type Clip } from './act.ts';
import type { Face } from './grapple.ts';
import { createHead } from './head.ts';
import { dressFlame, flameMap } from '../fx/flame.ts';
import { grannyLight, litBy } from './light.ts';

export type GrannyProfile = 'tv' | 'phone';
const FILES = {
  tv: { model: new URL('./tv/granny.glb', import.meta.url).href, body: new URL('./tv/possessed-body.ktx2', import.meta.url).href, hands: new URL('./tv/possessed-hands.ktx2', import.meta.url).href },
  phone: { model: new URL('./phone/granny.glb', import.meta.url).href, body: new URL('./phone/possessed-body.ktx2', import.meta.url).href, hands: new URL('./phone/possessed-hands.ktx2', import.meta.url).href },
} as const;

/** The flame of the card's candle.js, painted once: `n` × `n` moments of it on one picture. */
const FLAMES = 4;
function flames() {
  const size = 64, side = size * FLAMES, data = new Uint8Array(side * side * 4);
  const hash = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), s = (v: number) => v * v * (3 - 2 * v), fx = s(x - ix), fy = s(y - iy);
    const row = (j: number) => hash(ix, j) + (hash(ix + 1, j) - hash(ix, j)) * fx;
    return row(iy) + (row(iy + 1) - row(iy)) * fy;
  };
  const step = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  for (let n = 0; n < FLAMES ** 2; n++) for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const time = n * .37, mx = ((px + .5) / size - .5) * .12, my = ((py + .5) / size - .5) * .12, y = (my + .031) / .062;
    const x = mx / .017 + (noise(time * 1.7, y * 1.5 - time * 2.2) - .5) * .55 * y * y, h = y / (.8 + .14 * noise(time * 3.1, 4));
    const d = Math.abs(x) / Math.max(.7 * Math.max(h, 0) ** .45 * Math.max(1 - h, 0) ** .75, .001);
    const body = h < 1 ? step(1, .55, d) : 0, core = h < 1 ? step(.75, .1, d) * step(.02, .3, h) : 0, blue = step(.22, 0, h) * body * .8;
    const a = body * mix(.45, 1, step(0, .3, h)) * 1.5, glow = Math.max(0, 1 - Math.hypot(mx, my) / .06) ** 3 * .3;
    const to = ((Math.floor(n / FLAMES) * size + py) * side + n % FLAMES * size + px) * 4;
    [[1, 1, .12, 1], [.36, .82, .25, .45], [.05, .42, .9, .12]].forEach(([rim, hot, cold, halo], i) => {
      const linear = Math.min(1, mix(mix(rim, hot, core), cold, blue) * a + halo * glow);
      data[to + i] = Math.round(255 * linear ** (1 / 2.2));
    });
    data[to + 3] = 255;
  }
  const map = new THREE.DataTexture(data, side, side);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.repeat.setScalar(1 / FLAMES);
  map.needsUpdate = true;
  return map;
}

export type Granny = Awaited<ReturnType<typeof loadGranny>>;
export async function loadGranny(profile: GrannyProfile, renderer: object, transcoder: string) {
  const ktx2 = new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer as THREE.WebGLRenderer);
  const file = async (url: string) => { const r = await fetch(url, { priority: 'low' }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); };
  const [gltf, darkBody, darkHands, baked] = await Promise.all([
    file(FILES[profile].model).then((bytes) => new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')),
    ktx2.loadAsync(FILES[profile].body),
    ktx2.loadAsync(FILES[profile].hands),
    flameMap(profile),
  ]).finally(() => ktx2.dispose());
  const model = gltf.scene, root = new THREE.Group(), seat = new THREE.Group(), light = grannyLight();
  root.name = 'granny';
  root.add(seat);
  seat.add(model);
  root.updateMatrixWorld(true);

  const part = (name: string) => { const o = model.getObjectByName(name); if (!o) throw new Error(`granny: no ${name}`); return o; };
  // The strips, then the curls over them: in another order her cardigan shows through from the side.
  for (const [name, order] of [['Bunica_Hair', 1], ['Bunica_HairCurls', 2]] as const) {
    const hair = part(name) as THREE.Mesh;
    hair.renderOrder = order;
    softHair(hair, .3);
  }
  const meshes: THREE.Mesh[] = [], materials = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  model.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const ball = new THREE.Sphere(new THREE.Vector3(0, .85, .1), 1.6);
  const make = (source: THREE.MeshStandardMaterial) => {
    const own = source.clone();
    own.metalness = 0;
    own.roughness = Math.max(.75, own.roughness);
    // (The hair is drawn as two: its inside, then its outside.)
    if (!own.transparent) own.side = THREE.DoubleSide;
    return litBy(own, light);
  };
  const plain = (part('Bunica_HeadPossessed') as THREE.Mesh).material as THREE.MeshStandardMaterial;
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = false;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) (mesh as THREE.SkinnedMesh).boundingSphere = ball.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    const source = mesh.material as THREE.MeshStandardMaterial;
    if (!materials.has(source)) materials.set(source, make(source));
    mesh.material = materials.get(source)!;
  }
  // Body and hands change their colours, in the same frame as the head.
  const second = ([['Bunica_Body', darkBody], ['Hands_B', darkHands]] as const).map(([name, dark]) => {
    const material = (part(name) as THREE.Mesh).material as THREE.MeshStandardMaterial, good = material.map!;
    return { material, good, dark: sampleLike(dark, good) };
  });
  const kind = meshes.filter((mesh) => /^Bunica_(Face|Eyes|Mouth|Hair)/.test(mesh.name)), other = part('Bunica_HeadPossessed'), candle = part('Candle'), flameAt = part('FlameAt');
  // M-106: the other head's jaw, eyes and lids.
  const lidSkin = plain.clone(), bones: Record<string, THREE.Object3D> = {};
  lidSkin.vertexColors = true;
  materials.set(lidSkin, make(lidSkin));
  const head = createHead(other as THREE.SkinnedMesh, materials.get(lidSkin)!);
  meshes.push(...head.lids);
  const wax = [...materials.values()].filter((m) => m.name === 'Wax');
  const fire = baked ?? flames(), flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  flame.scale.setScalar(.12);
  flame.center.set(.5, .3);
  // In her own space, not the hand's: a flame stands upright.
  root.add(flame);
  const flipbook = baked && dressFlame(flame);
  if (flipbook) root.add(flipbook.halo);
  const shadow = contactShadow();
  root.add(shadow);

  const mixer = new THREE.AnimationMixer(model), clips = gltf.animations, actions = {} as Record<Clip, THREE.AnimationAction>;
  for (const name of CLIPS) {
    const clip = clips.find((c) => c.name === name);
    if (!clip) throw new Error(`granny: no clip ${name}`);
    actions[name] = mixer.clipAction(clip).setEffectiveWeight(0).play();
  }
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; });
  const fingers = createFingers(bones, clips), face = createFace(model, 6);
  const at = new THREE.Vector3();
  let glowing = 0;
  /** The flame on its wick, wherever her hand is now. */
  function burn() {
    root.updateWorldMatrix(true, true);
    flame.position.copy(root.worldToLocal(flameAt.getWorldPosition(at)));
    if (flipbook) return flipbook.wick(glowing);
    flame.material.color.setScalar(.75 + .25 * glowing);
  }

  return {
    root, meshes, light, bones, burn,
    /** M-106: how her head sits in the bind pose. */
    head: head.rest,
    /** M-106: the other face's jaw, eyes and lids; without a word: as they were made. */
    grind(it?: Face) { head.set(it); },
    /** Everything that is drawn, one by one, for the first uploads (world.ts warm()). */
    get parts(): THREE.Object3D[] { return [...meshes, flame, ...flipbook ? [flipbook.halo] : [], shadow]; },
    get textures() { return [...new Set([fire, ...flipbook ? [flipbook.glow] : [], ...second.flatMap(({ good, dark }) => [good, dark]), ...[...materials.values()].flatMap((m) => [m.map, m.normalMap].flatMap((map) => map ? [map] : []))])]; },
    /** `clips`: which, at which second, how much. `back`: metres the chair keeps her behind her feet. */
    pose(clips: readonly { clip: Clip; time: number; weight: number }[], back: number) {
      for (const name of CLIPS) actions[name].setEffectiveWeight(0);
      for (const { clip, time, weight } of clips) {
        const action = actions[clip];
        action.paused = false;
        action.enabled = true;
        action.time = Math.min(time, action.getClip().duration - 1e-4);
        action.setEffectiveWeight(weight);
      }
      fingers.back();
      mixer.update(0);
      seat.position.z = -back;
      shadow.visible = back < .1;
    },
    /** One of the two, never a mixture. `glow`: the candle, 0 to 1.2. */
    face(possessed: boolean, glow: number, t: number) {
      for (const { material, good, dark } of second) material.map = possessed ? dark : good;
      for (const mesh of kind) mesh.visible = !possessed;
      other.visible = candle.visible = possessed;
      // At once: she changes in the dark.
      fingers.lay(1, possessed ? { Right: 'Candle' } : {});
      flame.visible = possessed && glow > 0;
      if (flipbook) flipbook.halo.visible = flame.visible;
      // M-069: the other head has no shapes of its own.
      if (!possessed) { face.at(t); return; }
      face.rest();
      for (const m of wax) m.emissive.set('#ff8a3a').multiplyScalar(.55 * glow);
      glowing = glow;
      burn();
      if (flipbook) return flipbook.frame(t);
      const n = Math.floor(t * 13) * 7 % FLAMES ** 2;
      fire.offset.set(n % FLAMES / FLAMES, Math.floor(n / FLAMES) / FLAMES);
    },
    /** M-096: how loud she is now, 0 to 1. Before face(). */
    talk(loud: number) { face.setViseme(mouthFor(loud)); },
    /** M-119: what she makes of her show. */
    mood(name: Mood) { face.setMood(name); },
    /** Where the candle burns, in the flat. */
    flame(to: THREE.Vector3) { return flameAt.getWorldPosition(to); },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      root.removeFromParent();
      disposeShadow(shadow);
      for (const mesh of meshes) { (mesh as THREE.SkinnedMesh).skeleton?.dispose(); mesh.geometry.dispose(); }
      for (const m of materials.values()) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }
      for (const { good, dark } of second) { good.dispose(); dark.dispose(); }
      flipbook?.dispose();
      fire.dispose(); flame.material.dispose();
    },
  };
}
