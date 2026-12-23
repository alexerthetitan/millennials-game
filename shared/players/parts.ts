// M-071: what the parts of a player's model are (shared/players/<tv|phone>/<id>.glb), told by their materials' names, and
// how each is drawn. outfit() right after a model is loaded, before dress().
import * as THREE from 'three';

/** Inside the head: casts no shadow and never makes the outline. */
const INSIDE = /_(Eye|Mouth)\b/;
/** Not Adiță's (the win scene's), which is made for a hard edge. */
const HAIR = /^(Klax|Alex|Marica|Rada)_Hair(Curls)?\b/, MOUTH = /_Mouth\b/;
const nameOf = (mesh: THREE.Mesh) => (mesh.material as THREE.Material).name;
export const isInside = (mesh: THREE.Mesh) => INSIDE.test(nameOf(mesh));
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

export function outfit(model: THREE.Object3D) {
  const worn = new Set<THREE.Material>();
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
    // The hair ends softly; with a hard cut a line shows where it meets the short sides. One pass, or both sides of it
    // would be drawn in two with a change of shader each.
    if (HAIR.test(material.name)) Object.assign(material, { transparent: true, alphaTest: .04, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true });
    else if (mesh.castShadow) mesh.customDepthMaterial = shade(mesh);
  });
}
