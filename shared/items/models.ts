// M-030 step 10: the low-poly items (the GLB still has the 25 of M-030, M-110 uses twelve and Bunica's) (shared/items/items.glb, one root node per item id, resting on y = 0, front
// toward +z; built by tools/items/build.py). The same models lie in the flat, ride in your hand and, rendered once
// per page, are the bag's icons. Until the GLB is in (or if it fails) the emoji stay: every caller handles undefined.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { foldedClothes, loadClothes } from '../clothes/models.ts';
import { FINDS, ITEM_KINDS, type ItemKind } from '../level/items.ts';

const url = new URL('./items.glb', import.meta.url).href;
/** M-126: a file of its own (tools/sax/light.mjs), upright, its real size; one without it leaves the emoji. */
const saxUrl = new URL('./saxophone.glb', import.meta.url).href;
let horn: THREE.Object3D | undefined;
/** As it is played: the bell's bow at y = 0, the mouthpiece up. Its shapes and materials are shared. */
export const saxophone = () => horn?.clone(true);
/** M-192: broken in two below the neck, both halves on their side, as big as it lies in the flat (itemModel). */
export function brokenSax(): THREE.Object3D | undefined {
  if (!horn) return undefined;
  const both = new THREE.Group(), CUT = .4, SIZE = .64;
  horn.updateMatrixWorld(true);
  for (const upper of [false, true]) {
    const half = new THREE.Group();
    horn.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const { index, attributes } = mesh.geometry, at = new THREE.Vector3(), kept: number[] = [], high = (i: number) => at.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld).y;
      for (let i = 0; i < index!.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => index!.getX(i + k));
        const ys = [high(a), high(b), high(c)], low = Math.min(...ys), top = Math.max(...ys);
        // (The long rods across the break are gone: they would stand out of it as needles.)
        if ((ys[0] + ys[1] + ys[2]) / 3 > CUT === upper && !(low < CUT && top > CUT && top - low > .04)) kept.push(a, b, c);
      }
      const shape = new THREE.BufferGeometry();
      for (const name in attributes) shape.setAttribute(name, attributes[name]);
      shape.setIndex(kept);
      const part = new THREE.Mesh(shape, mesh.material);
      part.applyMatrix4(mesh.matrixWorld);
      half.add(part);
    });
    // (Its box by the corners it keeps: the attributes are the whole one's.)
    const box = new THREE.Box3(), v = new THREE.Vector3(), turned = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    for (const part of half.children as THREE.Mesh[]) { part.updateMatrix(); const { index, attributes } = part.geometry; for (let i = 0; i < index!.count; i++) box.expandByPoint(v.fromBufferAttribute(attributes.position, index!.getX(i)).applyMatrix4(part.matrix).applyMatrix4(turned)); }
    const middle = box.getCenter(new THREE.Vector3()), lies = new THREE.Group(), side = new THREE.Group();
    side.rotation.x = -Math.PI / 2;
    side.position.set(-middle.x, -box.min.y, -middle.z);
    side.add(half);
    lies.add(side);
    lies.position.set(upper ? .2 : -.06, 0, upper ? -.24 : .1);
    lies.rotation.y = upper ? 1.15 : -.3;
    both.add(lies);
  }
  both.scale.setScalar(SIZE);
  return both;
}
let models: Map<string, THREE.Object3D> | undefined;
let loading: Promise<Map<string, THREE.Object3D> | undefined> | undefined;
/** M-059: `haine` is the folded stack of shared/clothes; settled once that is in, or known to have failed. */
let folded: Promise<void> | undefined;
/** How long the bag's icons wait for it. */
const FOLDED_WAIT_MS = 15000;
let icons: Promise<Map<ItemKind, string>> | undefined;

/** A copy of an upright model on its side, as it lies in the flat: its lowest point at y = 0, its middle over the spot. */
export function lying(model: THREE.Object3D) {
  const lies = new THREE.Group(), side = model.clone(true);
  side.rotation.x = -Math.PI / 2;
  lies.add(side);
  const box = new THREE.Box3().setFromObject(side), middle = box.getCenter(new THREE.Vector3());
  side.position.sub(middle.setY(box.min.y));
  return lies;
}

/** Starts the download once; resolves undefined when it fails (the emoji stay). */
export function loadItems(profile: 'tv' | 'phone' = 'phone') {
  // Node (tests, sims) has no page to draw on.
  if (typeof document === 'undefined') return Promise.resolve(undefined);
  const loader = new GLTFLoader();
  loading ??= Promise.all([loader.loadAsync(url), loader.loadAsync(saxUrl).catch((error: unknown) => { console.warn('saxophone: keeping the emoji', error); return undefined; })]).then(([gltf, sax]) => {
    const found = new Map<string, THREE.Object3D>();
    for (const node of [...gltf.scene.children, ...sax?.scene.children ?? []]) {
      node.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;
      });
      found.set(node.name, node);
    }
    horn = found.get('saxofon');
    if (horn) {
      found.set('saxofon', lying(horn));
    }
    // The old flat stack only shows if the new one cannot load; until that is known, the emoji.
    const old = found.get('haine');
    found.delete('haine');
    folded = loadClothes(profile).then((clothes) => {
      const stack = clothes ? foldedClothes(clothes) : old;
      if (stack) found.set('haine', stack);
    });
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
export function itemIcons(profile: 'tv' | 'phone' = 'phone', size = 128) {
  icons ??= loadItems(profile).then(async (found) => {
    await Promise.race([folded, new Promise((done) => setTimeout(done, FOLDED_WAIT_MS))]);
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
