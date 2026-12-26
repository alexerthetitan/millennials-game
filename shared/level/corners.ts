// M-130: in the model many walls end a few millimetres before the wall they should meet (two to ten, in every room): near a corner one saw
// a slit with whatever lies behind it. Here every such end goes on to the other wall. Once, when the flat is loaded, before anything reads it.
import * as THREE from 'three';

/** Metres: a gap this wide is a mistake, a wider one is meant. */
const GAP = .013, FLAT = .0004;
type Axis = 0 | 2;
interface Plane { axis: Axis; at: number; from: number; to: number }

export function closeCorners(root: THREE.Object3D) {
  let closed = 0;
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (!/^shell__\w+__walls/.test(node.name)) return;
    const meshes: THREE.Mesh[] = [];
    node.traverse((it) => { if (it instanceof THREE.Mesh) meshes.push(it); });
    // Every upright triangle: the plane it lies in, and how far it goes.
    const all = meshes.map((mesh) => {
      const source = mesh.geometry.getAttribute('position'), points = Array.from({ length: source.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(source as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld));
      const index = mesh.geometry.index, count = index?.count ?? source.count, sides: { axis: Axis; corners: number[] }[] = [];
      for (let k = 0; k + 2 < count; k += 3) {
        const corners = [0, 1, 2].map((n) => index ? index.getX(k + n) : k + n), wide = (axis: Axis) => { const v = corners.map((i) => points[i].getComponent(axis)); return Math.max(...v) - Math.min(...v); };
        const axis = ([0, 2] as const).find((a) => wide(a) < FLAT && wide(a === 0 ? 2 : 0) > FLAT);
        if (axis !== undefined) sides.push({ axis, corners });
      }
      return { mesh, points, sides };
    });
    const planes: Plane[] = all.flatMap(({ points, sides }) => sides.map(({ axis, corners }) => {
      const along = corners.map((i) => points[i].getComponent(axis === 0 ? 2 : 0));
      return { axis, at: points[corners[0]].getComponent(axis), from: Math.min(...along), to: Math.max(...along) };
    }));
    for (const { mesh, points, sides } of all) {
      const moved = new Set<number>();
      for (const { axis, corners } of sides) {
        const along: Axis = axis === 0 ? 2 : 0, at = points[corners[0]].getComponent(axis), middle = corners.reduce((sum, i) => sum + points[i].getComponent(along), 0) / 3;
        for (const i of corners) {
          const end = points[i].getComponent(along), out = Math.sign(end - middle);
          // The nearest wall across, beyond this end.
          const gaps = moved.has(i) ? [] : planes.filter((p) => p.axis === along && at > p.from - GAP && at < p.to + GAP).map((p) => (p.at - end) * out).filter((d) => d > FLAT && d < GAP);
          if (!gaps.length || planes.some((p) => p.axis === along && Math.abs(p.at - end) <= FLAT && at > p.from - GAP && at < p.to + GAP)) continue;
          points[i].setComponent(along, end + out * Math.min(...gaps));
          moved.add(i);
        }
      }
      if (!moved.size) continue;
      closed += moved.size;
      // (The file's numbers are whole ones, too coarse for this.)
      const back = mesh.matrixWorld.clone().invert(), position = new Float32Array(points.length * 3);
      points.forEach((p, i) => p.applyMatrix4(back).toArray(position, i * 3));
      mesh.geometry = mesh.geometry.clone().setAttribute('position', new THREE.BufferAttribute(position, 3));
    }
  });
  return closed;
}
