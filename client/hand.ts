// M-030 step 10: the item picked in the bag, held low on the right of the view. Its own little scene and camera,
// drawn after the flat over a cleared depth buffer, so a wall up close never cuts into it.
import * as THREE from 'three';
import { itemModel } from '../shared/items/models.ts';
import type { ItemKind } from '../shared/level/items.ts';
import { TONE } from '../shared/level/look.ts';

export function createHand() {
  const scene = new THREE.Scene();
  const sky = new THREE.HemisphereLight('#fff6e3', '#6f625c', 2);
  scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff4de', 1.6);
  sun.position.set(-.4, 1, .6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(50, 1, .01, 4);
  const holder = new THREE.Group();
  holder.position.set(.2, -.1, -.46);
  scene.add(holder);
  let shown: ItemKind | undefined;
  // Its own copies of the item materials: shared with the flat's items, each frame's other lights would rebuild
  // their programs (review M-030).
  const copies = new Map<THREE.Material, THREE.Material>();
  function own(model: THREE.Object3D) {
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const mine = list.map((m) => { if (!copies.has(m)) copies.set(m, m.clone()); return copies.get(m)!; });
      mesh.material = Array.isArray(mesh.material) ? mine : mine[0];
    });
  }
  let since = 0;
  return {
    /** What is held (undefined: nothing). The model comes once items.glb is in; until then nothing shows. */
    hold(kind: ItemKind | undefined, now: number) {
      if (kind === shown && (holder.children.length || !kind)) return;
      holder.clear();
      shown = kind;
      if (!kind) return;
      const model = itemModel(kind, .07, .11);
      if (!model) return;
      own(model);
      // Centred on the holder, tilted to show its top and a side.
      const box = new THREE.Box3().setFromObject(model);
      const centre = box.getCenter(new THREE.Vector3());
      model.position.sub(centre);
      const tilt = new THREE.Group();
      tilt.rotation.set(.5, -.6, .08);
      tilt.add(model);
      holder.add(tilt);
      since = now;
    },
    /** `dark`: the player's room has its light off (the item is lit as dimly as the room). */
    draw(renderer: THREE.WebGLRenderer, view: THREE.PerspectiveCamera, now: number, moving: boolean, dark: boolean) {
      if (!holder.children.length) return;
      // M-040: the new picture's tone mapping doubles the light first.
      const share = TONE.value ? .5 : 1;
      sky.intensity = (dark ? .45 : 2) * share;
      sun.intensity = (dark ? .3 : 1.6) * share;
      if (camera.aspect !== view.aspect) { camera.aspect = view.aspect; camera.updateProjectionMatrix(); }
      // Comes up into view, then sways a little with the walk.
      const up = Math.min(1, (now - since) / 180);
      const sway = moving ? Math.sin(now / 160) * .006 : 0;
      holder.position.set(.2, -.1 - (1 - up) * .08 + sway, -.46);
      holder.rotation.y = Math.sin(now / 1400) * .05;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = clear;
    },
    /** Compiles the hand's shader behind the loading (one item stands in for all: same kind of material). */
    compile(renderer: THREE.WebGLRenderer) {
      const model = itemModel('moneda');
      if (!model) return;
      own(model);
      holder.add(model);
      renderer.compile(scene, camera);
      holder.remove(model);
    },
    dispose() {
      holder.clear();
      for (const m of copies.values()) m.dispose();
      copies.clear();
    },
  };
}
