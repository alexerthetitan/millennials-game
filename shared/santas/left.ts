// M-192: what the film of the Santas leaves on the landing of floor 0, until a new game: the three of them, torn (tools/santas/bake.ts: one mesh, its
// light and shade baked), their blood where the film has it, what lay beside them, and the trail down to the building's door.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { goreShape } from '../decor/dresser.ts';
import { STAINS, type StainId } from '../decor/pictures.ts';
import { fetchGlb, keepTrying } from '../fetch-model.ts';
import { LANDING, STEP, WELL } from '../level/apartment.ts';
import { STREET } from './story.ts';

const PICTURES = [new URL('./left.webp', import.meta.url).href, new URL('./left_phone.webp', import.meta.url).href] as const, BODIES = new URL('./left.glb', import.meta.url).href;
interface Kit {
  put(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh;
  paint(options: THREE.MeshBasicMaterialParameters): THREE.Material;
  photo(files: readonly string[], plain: string): THREE.Texture;
  blood: THREE.Texture; gore: THREE.Texture;
}
/** Over the landing's floor, which lies at .004. */
const OVER = .007;
type Way = 'up' | 'west';
/** One stain, `wide` metres, in the landing's own metres; each a little over the one before. */
function stains() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (id: StainId, wide: number, x: number, y: number, z: number, way: Way = 'up', roll = 0, squash = 1) => {
    const { part: [left, bottom, right, top], wide: w, high } = STAINS[id], g = new THREE.PlaneGeometry(wide, wide * high / w * squash), uv = g.getAttribute('uv');
    for (let i = 0; i < 4; i++) uv.setXY(i, left + uv.getX(i) * (right - left), bottom + uv.getY(i) * (top - bottom));
    g.rotateZ(roll * Math.PI / 180);
    if (way === 'up') g.rotateX(-Math.PI / 2); else g.rotateY(Math.PI / 2);
    const lift = .009 + .0006 * parts.length;
    parts.push(g.translate(x + (way === 'west' ? lift : 0), y + (way === 'up' ? lift : 0), z));
  };
  // Under them, and between.
  add('blood_pool_1', 1.4, 1.75, 0, 1.45, 'up', 30); add('blood_pool_1', 1, .62, 0, 1.85, 'up', 120); add('blood_pool_1', .9, 1.35, 0, .75, 'up', 200); add('blood_pool_1', .7, 2.45, 0, 1.6, 'up', 80);
  add('blood_drag_1', 1.5, 1.6, 0, 1.15, 'up', 25); add('blood_splatter_3', .7, 2.45, 0, .85, 'up', 60); add('blood_splatter_1', .9, 1.15, 0, 1.6, 'up', 10); add('blood_drag_2', 1.1, 2.5, 0, 2.05, 'up', -8); add('blood_pool_2', .6, 1.0, 0, 1.3, 'up', 200);
  add('blood_drip_1', .9, .022, 1.15, 2.2, 'west'); add('blood_hand_1', .22, .024, .85, 1.55, 'west', -15);
  // Down the steps, where they were dragged up.
  const flight = WELL.x - LANDING.x, kinds = ['blood_pool_1', 'blood_pool_2', 'blood_splatter_3', 'blood_pool_1'] as const;
  for (let i = 0; i < STEP.count; i++) {
    const x = flight + STEP.run * (i + .5), y = -STEP.rise * (i + 1), z = 2.2 + .06 * Math.sin(i * 2.1), wide = Math.min(.26, .2 + .03 * (i * 3 % 4));
    add(kinds[i % 4], wide * (i % 4 === 1 ? 1 : 1.05), x, y, z - .12, 'up', 0); add(kinds[(i + 1) % 4], wide, x, y, z + .13, 'up', 180);
    add('blood_drip_1', .3 + .05 * (i % 3), x - STEP.run / 2, y + STEP.rise - .075, z, 'west', 0, .42);
  }
  const hall = STREET.y;
  add('blood_pool_1', 1, 6.35, hall, 2.15, 'up', 40); add('blood_splatter_1', .9, 6.5, hall, 2.1, 'up', 10);
  const all = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return all;
}
const LUMPS = [['lump1', 1.05, 1.5, 1, 0], ['lump2', 2.25, 1.8, 1.1, 2], ['lump3', 1.3, 1.85, 1, 4], ['bones', 2.2, 1.0, .8, 1], ['cloth', 2.55, 1.2, .8, 2]] as const;

export function createLeft({ put, paint, photo, blood, gore }: Kit) {
  const group = new THREE.Group();
  group.name = 'santas:left';
  group.position.set(LANDING.x, 0, LANDING.z);
  group.visible = false;
  const picture = photo(PICTURES, '#4a1512');
  // Its rows are counted from the top, as in every .glb.
  picture.flipY = false;
  const skin = paint({ map: picture, vertexColors: true, side: THREE.FrontSide }), dim = paint({ color: '#000000', vertexColors: true, transparent: true, depthWrite: false, side: THREE.FrontSide });
  const wet = put(group, stains(), paint({ map: blood, color: '#e0605a', transparent: true, depthWrite: false, side: THREE.FrontSide }), 0, 0, 0);
  wet.renderOrder = 2;
  const lumps = LUMPS.map(([id, x, z, size, turn]) => goreShape(id).scale(size, size, size).rotateY(turn).translate(x, .008, z));
  put(group, mergeGeometries(lumps)!, paint({ map: gore, color: '#b0a09a', side: THREE.FrontSide }), 0, 0, 0);
  for (const g of lumps) g.dispose();
  // Stand-ins until the file is there: the same materials, so nothing compiles later.
  const holds = (n: number) => { const g = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['uv', 2], ['color', n]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size)); return g; };
  const bodies = put(group, holds(3), skin, 0, 0, 0), shade = put(group, holds(4), dim, 0, OVER, 0);
  shade.renderOrder = 1;
  let gone = false;
  const loaded = typeof Image === 'undefined' ? Promise.resolve() : keepTrying('the Santas on the landing', async () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await fetchGlb(BODIES), ''), ({ scene }) => {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      const from = o as THREE.Mesh, to = from.name === 'shade' ? shade : bodies;
      if (!from.isMesh) return;
      (from.material as THREE.Material).dispose();
      if (gone) { from.geometry.dispose(); return; }
      to.geometry.dispose();
      to.geometry = from.geometry;
      // (The file's numbers are small whole ones: its place and size are in the node.)
      to.matrixAutoUpdate = false;
      to.matrix.copy(from.matrixWorld);
      if (to === shade) to.matrix.elements[13] += OVER;
      to.matrixWorldNeedsUpdate = true;
    });
  }, () => gone);
  return { group, loaded, dispose() { gone = true; } };
}
