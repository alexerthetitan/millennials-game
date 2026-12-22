// M-045: Adiță for the scene after the credits: M-039's packed model (the same file as the drunk on the stairs, from the
// page's memory) with a clip of its own, and two looks that are both on the GPU before the win: his own, and the scare's.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { deinterleaveAttribute } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ADITA_SCARE_MAPS, prefetchAdita } from '../../shared/adita/model.ts';
import { Puppet } from './puppet.ts';
import { loadWakeScore } from './score.ts';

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
  const puppet = new Puppet(gltf.scene, [...gltf.animations, ...clip.animations]);
  const part = (name: string) => {
    const found = gltf.scene.getObjectByName('Adita_' + name);
    if (!found) throw new Error('adita: no ' + name);
    return found;
  };
  // Free what is here if the rest does not come.
  const maps: THREE.Texture[] = [];
  try {
    const changed: { mesh: THREE.Mesh; own: THREE.Material; scare: THREE.MeshStandardMaterial }[] = [];
    for (const [name, url] of [['Head', ADITA_SCARE_MAPS.head], ['Body', ADITA_SCARE_MAPS.body]] as const) {
      const map = await ktx2.loadAsync(url);
      maps.push(map);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const mesh = part(name) as THREE.Mesh, own = mesh.material as THREE.MeshStandardMaterial;
      const scare = own.clone();
      scare.map = map;
      changed.push({ mesh, own, scare });
    }
    const closed = part('EyesClosed'), glare = part('EyesScare');
    for (const mesh of puppet.meshes) {
      // The skinned bounds lag the pose.
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      // WebGPU tells two meshes' shapes apart by their attributes' ids, and packed (interleaved) ones have none: the four
      // parts of his mouth would all move like the first.
      const shapes = mesh.geometry.morphAttributes;
      for (const key of ['position', 'normal'] as const) {
        // (Its type says it returns nothing.)
        shapes[key] &&= shapes[key].map((a) => a instanceof THREE.InterleavedBufferAttribute
          ? (deinterleaveAttribute as unknown as (a: THREE.InterleavedBufferAttribute) => THREE.BufferAttribute)(a) : a);
      }
    }
    /** His own face, or the other one. */
    const look = (scare: boolean) => { for (const one of changed) one.mesh.material = scare ? one.scare : one.own; };
    return {
      puppet, look,
      /** The meshes that have two looks. */
      twofold: changed.map(({ mesh }) => mesh),
      face({ mouth, scare, asleep }: { mouth: number; scare: boolean; asleep: boolean }) {
        look(scare);
        closed.visible = asleep;
        glare.visible = scare;
        for (const mesh of puppet.meshes) {
          const shapes = mesh.morphTargetDictionary;
          if (!shapes) continue;
          mesh.morphTargetInfluences![shapes.MouthOpen] = scare ? 0 : mouth;
          mesh.morphTargetInfluences![shapes.Scare] = scare ? 1 : 0;
        }
      },
      dispose() {
        look(false);
        for (const { scare } of changed) { scare.map?.dispose(); scare.dispose(); }
        puppet.dispose();
      },
    };
  } catch (error) {
    for (const map of maps) map.dispose();
    puppet.dispose();
    throw error;
  }
}
