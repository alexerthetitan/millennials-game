// M-071: what the parts of a player's model are (shared/players/<tv|phone>/<id>.glb), told by their materials' names, and
// how each is drawn. outfit() right after a model is loaded, before dress().
import * as THREE from 'three';

/** Inside the head, or the hair's second drawing: casts no shadow and never makes the outline. */
const INSIDE = /_(Eye|Eyes_Scare|Eyelids|Mouth)\b/;
/** (Adiță's loose strands are solid.) */
const HAIR = /^(Klax|Alex|Marica|Rada|Adita)_Hair(Curls|Base)?\b/, MOUTH = /_Mouth\b/;
const nameOf = (mesh: THREE.Mesh) => (mesh.material as THREE.Material).name;
export const isInside = (mesh: THREE.Mesh) => !!mesh.userData.twin || INSIDE.test(nameOf(mesh));
export const isFace = (material: THREE.Material) => /_Face\b/.test(material.name);
export const isMouth = (material: THREE.Material) => MOUTH.test(material.name);

/** The phones' shadows: three has one material for everybody's, and would look its shader up again wherever the number of
 *  shapes changes from mesh to mesh. One per number instead, for all players and for good. (Hair keeps three's own: cut by its picture.) */
const shades = new Map<string, THREE.MeshDepthMaterial>();
function shade(mesh: THREE.Mesh) {
  const key = `${mesh.morphTargetInfluences?.length ?? 0} ${!!(mesh.material as THREE.MeshStandardMaterial).map}`;
  let it = shades.get(key);
  if (!it) shades.set(key, it = new THREE.MeshDepthMaterial());
  return it;
}

/** A screen's world is gone: these outlive it, and would keep its renderer (M-123). They come back by themselves. */
export function dropShades() { for (const it of shades.values()) it.dispose(); }

export function outfit(model: THREE.Object3D) {
  const worn = new Set<THREE.Material>(), hair: THREE.Mesh[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // The shirt, shorts and legs share a material but not the number of shapes: WebGL would look its shader up again at
    // each of them, every frame. One each (the pictures stay shared), as for Sebi.
    if (worn.has(mesh.material as THREE.Material)) mesh.material = (mesh.material as THREE.Material).clone();
    const material = mesh.material as THREE.MeshStandardMaterial;
    worn.add(material);
    mesh.castShadow = !isInside(mesh);
    if (!mesh.castShadow) mesh.userData.noCast = true;
    // The hair ends softly; with a hard cut a line shows where it meets the short sides.
    if (HAIR.test(material.name)) hair.push(mesh);
    else if (mesh.castShadow) mesh.customDepthMaterial = shade(mesh);
  });
  for (const mesh of hair) softHair(mesh, .04);
}
/** Its inside first, then its outside: in one go the thin edge of a fringe hides the hair behind it, and the wall shows through as a
 *  light line. three would do both with one material by changing its shader twice a frame; two meshes cost only the drawing.
 *  Same place, so three draws the older one first. */
export function softHair(mesh: THREE.Mesh, alphaTest: number) {
  const material = mesh.material as THREE.MeshStandardMaterial;
  Object.assign(material, { transparent: true, alphaTest, depthWrite: true, side: THREE.BackSide, shadowSide: THREE.DoubleSide });
  const twin = mesh.clone();
  twin.material = material.clone();
  twin.material.side = THREE.FrontSide;
  twin.name += '_outside';
  twin.castShadow = false;
  Object.assign(twin.userData, { twin: true, noCast: true });
  mesh.parent!.add(twin);
  return twin;
}
