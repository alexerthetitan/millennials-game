// M-059: Sebi's clothes, the approved models. Three heaps for the floor and the folded stack that is the item `haine`
// (in the hand, the bag's icon, lying in the flat), one atlas and one material for all. The GLBs carry position, normal,
// uv and a baked shade as vertex colour, no texture. A page fetches its own profile only, once. If anything fails, the
// caller keeps what it had: the coloured boxes on the floor, the flat folded model of items.glb.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

type Profile = 'tv' | 'phone';
const FILES: Record<Profile, { atlas: string; folded: string; heaps: string[] }> = {
  tv: {
    atlas: new URL('./tv/atlas.webp', import.meta.url).href,
    folded: new URL('./tv/folded.glb', import.meta.url).href,
    heaps: [new URL('./tv/heap1.glb', import.meta.url).href, new URL('./tv/heap2.glb', import.meta.url).href, new URL('./tv/heap3.glb', import.meta.url).href],
  },
  phone: {
    atlas: new URL('./phone/atlas.webp', import.meta.url).href,
    folded: new URL('./phone/folded.glb', import.meta.url).href,
    heaps: [new URL('./phone/heap1.glb', import.meta.url).href, new URL('./phone/heap2.glb', import.meta.url).href, new URL('./phone/heap3.glb', import.meta.url).href],
  },
};

export interface Clothes {
  heaps: THREE.BufferGeometry[];
  folded: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}
let loading: Promise<Clothes | undefined> | undefined;

/** Starts the download once per page; resolves undefined when any of it fails. */
export function loadClothes(profile: Profile): Promise<Clothes | undefined> {
  // Node (tests, sims) has no page to draw on.
  if (typeof document === 'undefined') return Promise.resolve(undefined);
  loading ??= (async () => {
    const { atlas, folded, heaps } = FILES[profile], loader = new GLTFLoader();
    const shape = async (url: string) => {
      let found: THREE.BufferGeometry | undefined;
      (await loader.loadAsync(url)).scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) found = (o as THREE.Mesh).geometry; });
      if (!found) throw new Error(`no mesh in ${url}`);
      return found;
    };
    const [map, stack, ...rest] = await Promise.all([new THREE.TextureLoader().loadAsync(atlas), shape(folded), ...heaps.map(shape)]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({ map, roughness: .95, vertexColors: true, side: THREE.DoubleSide });
    material.name = 'clothes';
    return { heaps: rest, folded: stack, material };
  })().catch((error: unknown) => {
    console.warn('clothes: keeping the simple ones', error);
    return undefined;
  });
  return loading;
}

/** The item `haine`: real size, resting on y = 0. */
export function foldedClothes({ folded, material }: Clothes) {
  const node = new THREE.Group();
  node.name = 'haine';
  node.add(new THREE.Mesh(folded, material));
  return node;
}
