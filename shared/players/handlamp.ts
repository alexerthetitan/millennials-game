// M-110: from 16 °C on everybody has a torch in the right hand: the torch itself, its lens lit, and the beam in the air. What it
// lights up is level/look.ts BEAM.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Character } from '../constants.ts';
import type { PlayerRig } from './rig.ts';

/** The beam in the air: how far, how wide it is there, how much it looks down, and of how many cones it is. */
const FAR = 2.6, WIDE = .85, DOWN = .04, SHELLS = 7, THICK = .016;
export const TORCH_DOWN = DOWN;

/** With both hands full it is in the breast pocket: metres to their left of the middle, how high (of their height), and how far the lens looks out of the cloth. */
const POCKET = { side: .085, high: .72, out: .02, near: .05 };
/** That spot in the chest's bone: on the cloth as they stand upright, so it goes along when they bend. */
function pocketOf(rig: PlayerRig) {
  const body = rig.root.getObjectByName('UpperChest')!, spot = new THREE.Vector3(POCKET.side, rig.height * POCKET.high, 0), p = new THREE.Vector3(), into = new THREE.Matrix4();
  // (The rest pose's space: +z their front, +x their left. Every fourth point is enough.)
  rig.standing(() => {
    into.multiplyMatrices(body.matrixWorld, rig.stands.chest).invert();
    const of = new THREE.Matrix4();
    for (const mesh of rig.meshes) {
      of.multiplyMatrices(into, mesh.matrixWorld);
      for (let i = 0; i < mesh.geometry.attributes.position.count; i += 4) {
        mesh.getVertexPosition(i, p).applyMatrix4(of);
        if (Math.hypot(p.x - spot.x, p.y - spot.y) < POCKET.near && p.z > spot.z) spot.z = p.z;
      }
    }
  });
  return spot.applyMatrix4(rig.stands.chest);
}

export function createHandlamps(who: readonly Character[]) {
  // Cones from the lens to -z, one inside the other, so that the beam has no edge; gone at the far end: that is in the
  // vertices' colours.
  const shells = Array.from({ length: SHELLS }, (_, i) => new THREE.CylinderGeometry(.03 * (i + 1) / SHELLS, WIDE * (i + 1) / SHELLS, FAR, 20, 6, true).translate(0, -FAR / 2, 0).rotateX(Math.PI / 2));
  const cone = mergeGeometries(shells);
  for (const it of shells) it.dispose();
  const depth = cone.attributes.position, light = new Float32Array(depth.count * 3);
  for (let i = 0; i < depth.count; i++) light.fill(Math.max(0, 1 + depth.getZ(i) / FAR) ** 2, i * 3, i * 3 + 3);
  cone.setAttribute('color', new THREE.BufferAttribute(light, 3));
  const barrel = mergeGeometries([new THREE.CylinderGeometry(.016, .016, .13, 12).translate(0, -.045, 0), new THREE.CylinderGeometry(.027, .017, .045, 12).translate(0, .042, 0)].map((it) => it.rotateX(-Math.PI / 2)));
  // Flat, so one side only: from behind it was a white disc in the air (M-117).
  const round = new THREE.CircleGeometry(.024, 16).rotateY(Math.PI).translate(0, 0, -.003);
  const air = new THREE.MeshBasicMaterial({ color: '#fff1d0', vertexColors: true, transparent: true, opacity: THICK, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const glass = new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false, toneMapped: false }), metal = new THREE.MeshStandardMaterial({ color: '#24272c', roughness: .5, metalness: .3 });
  const pockets = new WeakMap<PlayerRig, THREE.Vector3>();
  const at = new THREE.Vector3(), lamps = new Map(who.map((id) => {
    // Its own brightness: the light of one can fail alone.
    const lamp = new THREE.Group(), ray = air.clone(), beam = new THREE.Mesh(cone, ray), lens = new THREE.Mesh(round, glass), body = new THREE.Mesh(barrel, metal);
    lamp.name = 'handlamp';
    lens.position.z = beam.position.z = -.064;
    lamp.rotation.order = 'YXZ';
    lamp.rotation.x = -DOWN;
    for (const it of [beam, lens, body]) it.userData.noCast = true;
    lamp.add(beam, lens, body);
    return [id, { lamp, ray, beam, lens, body }];
  }));
  return {
    parts: [...lamps.values()].map((it) => it.lamp),
    /** No beam in the air for this picture: the camera stands in it. */
    clear() { for (const { beam } of lamps.values()) beam.visible = false; },
    away() { for (const { lamp } of lamps.values()) lamp.removeFromParent(); },
    /** Once the body stands. `turn`: from where the body faces to where they look, which is where it points; `air`: how far and
     *  how wide the beam may be from the lamp at a place in the world (torchlight.ts airOf); `level`: 0 to 1; `busy`: the hands hold something else, so it is in the breast pocket. */
    follow(id: Character, rig: PlayerRig, on?: { turn: number; air(at: THREE.Vector3, far: number, wide: number): { reach: number; left: number; right: number }; level: number; busy: boolean; /** Held in a closed fist and pointed there (M-167), however the arm is. */ to?: THREE.Vector3 }): void {
      const { lamp, ray, beam, lens } = lamps.get(id)!, hand = on ? rig.root.getObjectByName('RightHand') : undefined;
      if (!hand || !on) { lamp.removeFromParent(); return; }
      if (lamp.parent !== rig.root) rig.root.add(lamp);
      if (on.busy) {
        let pocket = pockets.get(rig);
        if (!pocket) pockets.set(rig, pocket = pocketOf(rig));
        rig.root.worldToLocal(rig.root.getObjectByName('UpperChest')!.localToWorld(lamp.position.copy(pocket)));
        // The lens is .064 ahead of the middle: most of the barrel is in the cloth.
        lamp.position.x -= Math.sin(on.turn) * (POCKET.out - .064); lamp.position.z -= Math.cos(on.turn) * (POCKET.out - .064);
      }
      else {
        lamp.position.copy(rig.root.worldToLocal(hand.getWorldPosition(at)));
        // In the fist, not in the wrist.
        lamp.position.y -= .06;
        lamp.position.z -= .03;
      }
      lamp.rotation.y = on.turn; lamp.rotation.x = -DOWN;
      if (on.to) {
        lamp.position.set(0, 0, 0);
        for (const bone of ['RightIndexProximal', 'RightIndexDistal', 'RightThumbDistal']) lamp.position.addScaledVector(rig.root.getObjectByName(bone)?.getWorldPosition(at) ?? at, 1 / 3);
        rig.root.worldToLocal(lamp.position); rig.root.worldToLocal(at.copy(on.to)).sub(lamp.position);
        lamp.rotation.y = Math.atan2(-at.x, -at.z); lamp.rotation.x = Math.atan2(at.y, Math.hypot(at.x, at.z));
      }
      lens.visible = on.level > .05;
      // Never into the next room: as long and, to each side, as wide as the walls let it.
      const { reach, left, right } = on.air(rig.root.localToWorld(at.copy(lamp.position)), FAR, WIDE / FAR), long = Math.max(.02, (reach - .06) / FAR);
      const thick = Math.max(.02, long * (left + right) / 2 / (WIDE / FAR));
      beam.scale.set(thick, thick, long);
      beam.rotation.y = Math.atan((left - right) / 2);
      beam.visible = on.level > 0;
      ray.opacity = THICK * on.level;
    },
    dispose() { this.away(); for (const { ray } of lamps.values()) ray.dispose(); for (const it of [cone, barrel, round, air, glass, metal]) it.dispose(); },
  };
}
