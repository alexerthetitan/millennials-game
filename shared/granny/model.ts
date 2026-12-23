// M-049: Bunica's model (tools/granny/pack.mjs): one body, two heads of which one is ever shown, the body's second set of
// colours, six clips and the candle in her hand. The good face and the other one are never blended: they change places in
// the dark.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { moveClips, withMoves } from '../characters/moves.ts';
import { contactShadow, disposeShadow } from '../sebi/body.ts';
import { CLIPS, type Clip } from './act.ts';
import { grannyLight, litBy } from './light.ts';

export type GrannyProfile = 'tv' | 'phone';
const FILES = {
  tv: { model: new URL('./tv/granny.glb', import.meta.url).href, body: new URL('./tv/possessed.ktx2', import.meta.url).href },
  phone: { model: new URL('./phone/granny.glb', import.meta.url).href, body: new URL('./phone/possessed.ktx2', import.meta.url).href },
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
  const [gltf, dark, moves] = await Promise.all([
    file(FILES[profile].model).then((bytes) => new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')),
    ktx2.loadAsync(FILES[profile].body),
    moveClips('granny'),
  ]).finally(() => ktx2.dispose());
  dark.colorSpace = THREE.SRGBColorSpace;
  dark.anisotropy = 4;
  const model = gltf.scene, root = new THREE.Group(), seat = new THREE.Group(), light = grannyLight();
  root.name = 'granny';
  root.add(seat);
  seat.add(model);
  root.updateMatrixWorld(true);

  const part = (name: string) => { const o = model.getObjectByName(name); if (!o) throw new Error(`granny: no ${name}`); return o; };
  const meshes: THREE.Mesh[] = [], materials = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  model.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  // The body changes its colours, the good head keeps them: two materials.
  const body = meshes.filter((mesh) => { for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (o.name === 'Bunica_Body') return true; return false; });
  const ball = new THREE.Sphere(new THREE.Vector3(0, .85, .1), 1.6);
  const make = (source: THREE.MeshStandardMaterial) => {
    const own = source.clone();
    own.metalness = 0;
    own.roughness = Math.max(.75, own.roughness);
    own.side = THREE.DoubleSide;
    return litBy(own, light);
  };
  let cloth: THREE.MeshStandardMaterial | undefined;
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = false;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) (mesh as THREE.SkinnedMesh).boundingSphere = ball.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    const source = mesh.material as THREE.MeshStandardMaterial;
    if (body.includes(mesh)) mesh.material = cloth ??= make(source);
    else {
      if (!materials.has(source)) materials.set(source, make(source));
      mesh.material = materials.get(source)!;
    }
  }
  const good = cloth!.map!, heads = [part('Bunica_Head'), part('Bunica_HeadPossessed')], candle = part('Candle'), flameAt = part('FlameAt');
  const wax = [...materials.values()].filter((m) => m.name === 'Wax');
  const fire = flames(), flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  flame.scale.setScalar(.12);
  flame.center.set(.5, .3);
  // In her own space, not the hand's: a flame stands upright.
  root.add(flame);
  const shadow = contactShadow();
  root.add(shadow);

  const mixer = new THREE.AnimationMixer(model), clips = withMoves(gltf.animations, moves), actions = {} as Record<Clip, THREE.AnimationAction>;
  for (const name of CLIPS) {
    const clip = clips.find((c) => c.name === name);
    if (!clip) throw new Error(`granny: no clip ${name}`);
    actions[name] = mixer.clipAction(clip).setEffectiveWeight(0).play();
  }
  const at = new THREE.Vector3();
  let isDark = false;

  return {
    root, meshes, light,
    /** Everything that is drawn, one by one, for the first uploads (world.ts warm()). */
    get parts(): THREE.Object3D[] { return [...meshes, flame, shadow]; },
    get textures() { return [good, dark, fire, ...[...materials.values()].flatMap((m) => m.map ? [m.map] : [])]; },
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
      mixer.update(0);
      seat.position.z = -back;
      shadow.visible = back < .1;
    },
    /** One of the two, never a mixture. `glow`: the candle, 0 to 1.2. */
    face(possessed: boolean, glow: number, t: number) {
      if (possessed !== isDark) { isDark = possessed; cloth!.map = possessed ? dark : good; }
      heads[0].visible = !possessed;
      heads[1].visible = candle.visible = possessed;
      flame.visible = possessed && glow > 0;
      if (!possessed) return;
      for (const m of wax) m.emissive.set('#ff8a3a').multiplyScalar(.55 * glow);
      root.updateWorldMatrix(true, true);
      flame.position.copy(root.worldToLocal(flameAt.getWorldPosition(at)));
      flame.material.color.setScalar(.75 + .25 * glow);
      const n = Math.floor(t * 13) * 7 % FLAMES ** 2;
      fire.offset.set(n % FLAMES / FLAMES, Math.floor(n / FLAMES) / FLAMES);
    },
    /** Where the candle burns, in the flat. */
    flame(to: THREE.Vector3) { return flameAt.getWorldPosition(to); },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      root.removeFromParent();
      disposeShadow(shadow);
      for (const mesh of meshes) { (mesh as THREE.SkinnedMesh).skeleton?.dispose(); mesh.geometry.dispose(); }
      for (const m of [cloth!, ...materials.values()]) { m.map?.dispose(); m.dispose(); }
      good.dispose(); dark.dispose(); fire.dispose(); flame.material.dispose();
    },
  };
}
