// Sebi's clothes thrown on the floor (the lure): one group per place in the snapshot's list. Coloured boxes until the
// heaps are in (M-059), or for good if they fail to load.
import * as THREE from 'three';
import type { Clothes } from './models.ts';

/** Metres: the heap is lifted so a rug does not cut into it; the soft shade lies just over the rug. */
const HEAP = { scale: .88, lift: .018, shade: .024, wide: 1, dark: .42 } as const;
const HEAPS = 3;
/** M-059, follow-up: how bright a heap's cloth is where it is dark (1 in a lit room; nothing that moves is baked, so it
 *  would shine there). `off`: acts 1 and 2 with the room's light off. `horror`: act 3, where a phone's torch lights the
 *  floor and the cloth alike. */
export const HEAP_DIM = { phone: { off: .45, horror: 1 }, tv: { off: .3, horror: .6 } } as const;
/** Which heap a pile is, by its id: its place in the list shifts when the oldest pile goes. */
export const heapOf = (id: number) => id % HEAPS;

const CLOTH = ['#8d4fd1', '#f2efe6', '#2f6fb3', '#d94f4f'];

/** A round patch, `dark` in the middle, clear at the edge. */
function contactShade() {
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const near = Math.max(0, 1 - Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2));
    data[(y * size + x) * 4 + 3] = Math.round(255 * HEAP.dark * near * near * (3 - 2 * near));
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(HEAP.wide * HEAP.scale, HEAP.wide * HEAP.scale),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = HEAP.shade;
  mesh.renderOrder = 1;
  mesh.userData.noCast = true;
  return mesh;
}

export function createPile() {
  const group = new THREE.Group();
  CLOTH.forEach((color, i) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(.34 - i * .04, .035, .26 - i * .03),
      new THREE.MeshStandardMaterial({ color, roughness: .95 }));
    piece.position.set((i % 2 - .5) * .12, .02 + i * .03, (i > 1 ? .08 : -.06));
    piece.rotation.set((i - 1.5) * .08, i * 1.1, (1.5 - i) * .1);
    group.add(piece);
  });
  group.visible = false;
  // All three heaps hang in every group and one of them shows, so a new throw uploads and compiles nothing.
  let heaps: THREE.Mesh[] = [], dims: THREE.Mesh[] = [], shade: ReturnType<typeof contactShade> | undefined;
  return {
    group,
    /** The heaps have loaded: they take the boxes' place. `dim`: the same material, darker (HEAP_DIM), on meshes of its
     *  own, so a light that goes off compiles nothing. */
    dress(clothes: Clothes, dim: THREE.Material) {
      if (heaps.length) return;
      for (const box of [...group.children] as THREE.Mesh[]) {
        group.remove(box);
        box.geometry.dispose();
        (box.material as THREE.Material).dispose();
      }
      const hang = (material: THREE.Material) => clothes.heaps.map((geometry) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.scale.setScalar(HEAP.scale);
        mesh.position.y = HEAP.lift;
        mesh.visible = false;
        return mesh;
      });
      heaps = hang(clothes.material);
      dims = hang(dim);
      shade = contactShade();
      group.add(...heaps, ...dims, shade);
    },
    /** Lie where this throw landed, or nowhere. `dark`: in the dimmed cloth. */
    lay(pile: { id: number; x: number; z: number } | undefined, dark = false, up = 0) {
      group.visible = !!pile;
      if (!pile) return;
      group.position.set(pile.x, up, pile.z);
      group.rotation.y = pile.id * 2.4;
      heaps.forEach((mesh, i) => { mesh.visible = !dark && i === heapOf(pile.id); });
      dims.forEach((mesh, i) => { mesh.visible = dark && i === heapOf(pile.id); });
    },
    /** Everything it can ever show, for the load-time compile; the next lay() puts it right. */
    showAll() { group.traverse((o) => { o.visible = true; }); },
    dispose() { shade?.material.map?.dispose(); },
  };
}
