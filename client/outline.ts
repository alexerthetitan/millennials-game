import * as THREE from 'three';
import { OUTLINE, type Bounds, type OutlineState } from '../shared/highlight.ts';

// One draw call: the 12 edges of a box as thin unlit bars, drawn over everything.
// Bars keep a near-constant on-screen width by growing with distance to the camera.
const EDGES = [
  // [axis along the bar, the two fixed corner coordinates on the other axes]
  ...[0, 1].flatMap((a) => [0, 1].map((b) => ['x', a, b] as const)),
  ...[0, 1].flatMap((a) => [0, 1].map((b) => ['y', a, b] as const)),
  ...[0, 1].flatMap((a) => [0, 1].map((b) => ['z', a, b] as const)),
];
const BAR = { perMetre: .011, min: .014 }; // bar width in metres, per metre of camera distance

export function createOutline() {
  const materials = Object.fromEntries(Object.entries(OUTLINE).map(([key, color]) => [key,
    new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, toneMapped: false, fog: false })])) as Record<OutlineState, THREE.MeshBasicMaterial>;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materials.neutral, EDGES.length);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  mesh.visible = false;
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const identity = new THREE.Quaternion();
  let shown: Bounds | undefined;
  let thickness = 0;

  function build(b: Bounds) {
    const max = { x: b.x + b.w, y: b.y + b.h, z: b.z + b.d };
    const min = { x: b.x, y: b.y, z: b.z };
    const size = { x: b.w, y: b.h, z: b.d };
    EDGES.forEach(([axis, a, c], i) => {
      const [p, q] = (['x', 'y', 'z'] as const).filter((k) => k !== axis);
      position.set(0, 0, 0);
      scale.set(thickness, thickness, thickness);
      position[axis] = min[axis] + size[axis] / 2;
      scale[axis] = size[axis] + thickness;
      position[p] = a ? max[p] : min[p];
      position[q] = c ? max[q] : min[q];
      mesh.setMatrixAt(i, matrix.compose(position, identity, scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Call every frame; rebuilds the 12 matrices only when the target or the bar width changes. */
  function show(bounds: Bounds | undefined, state: OutlineState, eye: THREE.Vector3) {
    mesh.visible = !!bounds;
    if (!bounds) { shown = undefined; return; }
    mesh.material = materials[state];
    const distance = Math.hypot(bounds.x + bounds.w / 2 - eye.x, bounds.y + bounds.h / 2 - eye.y, bounds.z + bounds.d / 2 - eye.z);
    const wanted = Math.max(BAR.min, Math.round(distance * BAR.perMetre * 1000) / 1000);
    if (bounds === shown && wanted === thickness) return;
    shown = bounds;
    thickness = wanted;
    build(bounds);
  }

  function dispose() {
    mesh.geometry.dispose();
    for (const material of Object.values(materials)) material.dispose();
  }
  return { mesh, show, dispose };
}
