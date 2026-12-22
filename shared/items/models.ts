// M-030 step 10: the 25 low-poly items (shared/items/items.glb, one root node per item id, resting on y = 0, front
// toward +z; built by tools/items/build.py). The same models lie in the flat, ride in your hand and, rendered once
// per page, are the bag's icons. Until the GLB is in (or if it fails) the emoji stay: every caller handles undefined.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FINDS, ITEM_KINDS, type ItemKind } from '../level/items.ts';

const url = new URL('./items.glb', import.meta.url).href;
let models: Map<string, THREE.Object3D> | undefined;
let loading: Promise<Map<string, THREE.Object3D> | undefined> | undefined;
let icons: Promise<Map<ItemKind, string>> | undefined;

/** Starts the download once; resolves undefined when it fails (the emoji stay). */
export function loadItems() {
  // Node (tests, sims) has no page to draw on.
  if (typeof document === 'undefined') return Promise.resolve(undefined);
  loading ??= new GLTFLoader().loadAsync(url).then((gltf) => {
    const found = new Map<string, THREE.Object3D>();
    for (const node of gltf.scene.children) {
      node.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;
      });
      found.set(node.name, node);
    }
    models = found;
    return found;
  }, (error: unknown) => {
    console.warn('items: keeping the emoji', error);
    return undefined;
  });
  return loading;
}

/** Real sizes run from a 2.4 cm coin to a 60 cm plank: in the flat and in a hand each is shown at least `least`
 *  across (a coin at 1 m on a phone must still read) and at most `most`. */
export function itemModel(kind: ItemKind, least = .16, most = .42): THREE.Object3D | undefined {
  const source = models?.get(kind);
  if (!source) return undefined;
  const copy = source.clone(true);
  const size = new THREE.Box3().setFromObject(source).getSize(new THREE.Vector3());
  const across = Math.max(size.x, size.y, size.z) || 1;
  copy.scale.setScalar(THREE.MathUtils.clamp(across, least, most) / across);
  copy.userData.item = kind;
  return copy;
}

/** The bag's icons: each model drawn once, three-quarter view from above, on a clear background (data URLs). One
 *  small throwaway WebGL context does it and is let go at once. */
export function itemIcons(size = 128) {
  icons ??= loadItems().then((found) => {
    const out = new Map<ItemKind, string>();
    if (!found) return out;
    const canvas = document.createElement('canvas');
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    } catch { return out; }
    renderer.setSize(size, size, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff6e3', '#8a7f78', 2.2));
    const sun = new THREE.DirectionalLight('#fff4de', 2.4);
    sun.position.set(1, 2, 1.5);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(28, 1, .005, 20);
    for (const kind of [...ITEM_KINDS, ...FINDS]) {
      const source = found.get(kind);
      if (!source) continue;
      const model = source.clone(true);
      scene.add(model);
      const box = new THREE.Box3().setFromObject(model);
      const centre = box.getCenter(new THREE.Vector3());
      const radius = box.getBoundingSphere(new THREE.Sphere()).radius || .1;
      // Flat things (a magazine, a coin, scissors) are seen from higher up, so their face shows.
      const flat = box.max.y - box.min.y < .25 * Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      const from = new THREE.Vector3(.55, flat ? 1.5 : .62, 1).normalize();
      camera.position.copy(centre).addScaledVector(from, radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.02);
      camera.lookAt(centre);
      renderer.render(scene, camera);
      out.set(kind, canvas.toDataURL('image/png'));
      scene.remove(model);
    }
    renderer.dispose();
    renderer.forceContextLoss();
    return out;
  });
  return icons;
}
