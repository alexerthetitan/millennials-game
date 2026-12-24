// M-045: Adiță for the scene after the credits: M-039's packed model (the same file as the drunk on the stairs, from the
// page's memory) with a clip of its own, and two looks that are both on the GPU before the win: his own, and the scare's.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { ADITA_SEED, eyesOf, ownShapes, prefetchAdita, scareMaps } from '../../shared/adita/model.ts';
import { createFace, mouthFor } from '../../shared/characters/face.ts';
import { isInside, outfit } from '../../shared/players/parts.ts';
import { createDriver } from '../../shared/sebi/driver.ts';
import { Puppet } from './puppet.ts';
import { loadWakeScore } from './score.ts';

/** The top of MOUTH (wake/data.ts). */
const LOUDEST = .75;
const CLIP = new URL('./wake/clip.glb', import.meta.url).href;
async function bytes(url: string) {
  const r = await fetch(url, { priority: 'low' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.arrayBuffer();
}

export type Wake = Awaited<ReturnType<typeof loadWake>>;
/** Everything the scene needs, or it throws: then the credits end as they did before. */
export async function loadWake(loader: GLTFLoader, ktx2: KTX2Loader) {
  await loadWakeScore();
  const clip = await loader.parseAsync(await bytes(CLIP), '');
  const gltf = await loader.parseAsync(await prefetchAdita('tv'), '');
  // In the rest pose still.
  const settle = createDriver(gltf.scene), eyes = eyesOf(gltf.scene), face = createFace(gltf.scene, ADITA_SEED);
  outfit(gltf.scene);
  const puppet = new Puppet(gltf.scene, [...gltf.animations, ...clip.animations]);
  let awake = false;
  // M-069: his lips and lids by the scene's clock; the scare and the shut eyes have shapes and eyes of their own.
  puppet.settle = (t) => { settle(); if (awake) face.at(t); else face.rest(); };
  ownShapes(puppet.meshes);
  // Free what is here if the rest does not come.
  try {
    const changed = (await scareMaps('tv', gltf.scene, ktx2)).map(({ mesh, map }) => {
      const own = mesh.material as THREE.MeshStandardMaterial, scare = own.clone();
      scare.map = map;
      return { mesh, own, scare };
    });
    for (const mesh of puppet.meshes) {
      // The skinned bounds lag the pose.
      mesh.frustumCulled = false;
      mesh.castShadow = !isInside(mesh);
    }
    /** His own face, or the other one. */
    const look = (scare: boolean) => { for (const one of changed) one.mesh.material = scare ? one.scare : one.own; };
    return {
      puppet, look,
      /** The meshes that have two looks. */
      twofold: changed.map(({ mesh }) => mesh),
      face({ mouth, scare, asleep }: { mouth: number; scare: boolean; asleep: boolean }) {
        look(scare);
        eyes(scare ? 'scare' : asleep ? 'closed' : 'open');
        awake = !scare && !asleep;
        face.setViseme(mouthFor(mouth / LOUDEST));
        for (const mesh of puppet.meshes) {
          const i = mesh.morphTargetDictionary?.Scare;
          if (i !== undefined) mesh.morphTargetInfluences![i] = scare ? 1 : 0;
        }
      },
      dispose() {
        look(false);
        for (const { scare } of changed) { scare.map?.dispose(); scare.dispose(); }
        puppet.dispose();
      },
    };
  } catch (error) {
    puppet.dispose();
    throw error;
  }
}
