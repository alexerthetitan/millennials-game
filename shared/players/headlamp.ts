// M-110: the head torch on whoever wears it: the item on their forehead, its lens lit, and the beam in the air. What it lights up
// is level/look.ts BEAM. There is one in the flat, so one set is enough.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { itemModel } from '../items/models.ts';
import type { PlayerRig } from './rig.ts';

/** From the head's bone, metres: up, and out of the forehead. */
const UP = .1, OUT = .1;
/** The beam in the air: how far, and how wide it is there. */
const FAR = 2.6, WIDE = .85, DOWN = .12, SHELLS = 7;

export function createHeadlamp() {
  const lamp = new THREE.Group(), at = new THREE.Vector3();
  lamp.name = 'headlamp';
  // Cones from the lens to -z, one inside the other, so that the beam has no edge; gone at the far end: that is in the
  // vertices' colours.
  const shells = Array.from({ length: SHELLS }, (_, i) => new THREE.CylinderGeometry(.03 * (i + 1) / SHELLS, WIDE * (i + 1) / SHELLS, FAR, 20, 6, true).translate(0, -FAR / 2, 0).rotateX(Math.PI / 2));
  const cone = mergeGeometries(shells);
  for (const it of shells) it.dispose();
  const depth = cone.attributes.position, light = new Float32Array(depth.count * 3);
  for (let i = 0; i < depth.count; i++) light.fill(Math.max(0, 1 + depth.getZ(i) / FAR) ** 2, i * 3, i * 3 + 3);
  cone.setAttribute('color', new THREE.BufferAttribute(light, 3));
  const air = new THREE.MeshBasicMaterial({ color: '#fff1d0', vertexColors: true, transparent: true, opacity: .016, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(cone, air), glass = new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false, toneMapped: false });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(.028, 12, 8), glass);
  lens.scale.z = .5;
  lens.position.z = beam.position.z = -.03;
  beam.rotation.x = -DOWN;
  lens.userData.noCast = beam.userData.noCast = true;
  lamp.add(beam, lens);
  let model: THREE.Object3D | undefined, holder: PlayerRig | undefined;
  function away() { lamp.removeFromParent(); holder = undefined; }
  return {
    part: lamp, away,
    /** After a body has moved on. */
    follow(rig: PlayerRig, on: boolean) {
      if (!on) { if (rig === holder) away(); return; }
      const head = rig.root.getObjectByName('Head');
      if (!head) return;
      if (!model && (model = itemModel('lanterna', .2, .24))) {
        model.traverse((o) => { o.userData.noCast = true; });
        model.rotation.y = Math.PI;
        model.position.set(0, -.05, .1);
        lamp.add(model);
      }
      if (rig !== holder) { away(); rig.root.add(lamp); holder = rig; }
      lamp.position.copy(rig.root.worldToLocal(head.getWorldPosition(at)));
      lamp.position.y += UP;
      lamp.position.z -= OUT;
    },
    dispose() { away(); cone.dispose(); air.dispose(); glass.dispose(); lens.geometry.dispose(); },
  };
}
