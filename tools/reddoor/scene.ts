// M-160. Use the TV's own room and the shape the covered sleeper makes in
// the very first blanket sample. No live breathing, head tracking or second actor.
import * as THREE from 'three';
import { readFilm } from '../../shared/redbed.ts';
import type { Stage } from '../snatch/scene.ts';
import { brokenDoor } from './door.ts';

async function cover(s: Stage) {
  const bed = s.scene.getObjectByName('red-bed')!;
  const file = await fetch(new URL('../../shared/redbed/film.bin', import.meta.url));
  if (!file.ok) throw new Error('Missing red bed film');
  const { mean, weights, basis, size, nx, nz } = readFilm(await file.arrayBuffer());
  const points = mean.slice(), indices: number[] = [];
  for (let k = 0; k < size.length; k++) {
    const w = weights[k] * size[k] / 127;
    for (let i = 0; i < points.length; i++) points[i] += basis[k * points.length + i] * w;
  }
  for (let x = 1; x < nx; x++) for (let z = 1; z < nz; z++) {
    const a = (x - 1) * nz + z - 1;
    indices.push(a, a + 1, a + nz, a + 1, a + 1 + nz, a + nz);
  }
  // Extend the top hem over the empty pillow end. Keep the outline of
  // a covered head and shoulders continuous with the captured cloth.
  const cloth = Array.from(points);
  for (let row = 1; row <= 13; row++) for (let x = 0; x < nx; x++) {
    const i = x * nz * 3, k = row / 13;
    const px = THREE.MathUtils.lerp(points[i], 2.77 + x * .036, k);
    const pz = THREE.MathUtils.lerp(points[i + 2], .84, k);
    const crown = Math.exp(-(((px - 3.46) / .16) ** 2 + ((pz - 1.17) / .19) ** 2));
    const py = THREE.MathUtils.lerp(points[i + 1], .61, Math.min(1, k * 2.7)) + .29 * crown;
    const a = cloth.length / 3, prev = row === 1 ? i / 3 : a - nx;
    cloth.push(px, py, pz);
    if (x > 0) {
      const left = prev - (row === 1 ? nz : 1);
      indices.push(a - 1, left, a, left, prev, a);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: '#ac9987', roughness: 1, side: THREE.DoubleSide, emissive: '#241210',
  }));
  sheet.position.y = .015;
  bed.visible = false;
  bed.parent!.add(sheet);
  return s.scene.getObjectByName('red')!;
}

export async function setUp(s: Stage) {
  const room = await cover(s);
  const breakAt = brokenDoor(s);
  // A red recess behind the doorway, deep enough to hold both first steps.
  const box = new THREE.BoxGeometry(2.4, 2.55, 1.45), pos = box.attributes.position;
  const colours = [];
  for (let i = 0; i < pos.count; i++) colours.push(...(pos.getY(i) < 0 ? [.33, .009, .006] : [.036, .001, .001]));
  box.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const recess = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  recess.position.set(3.96, 1.275, 6.19);
  s.root.add(recess);
  return { room, breakAt };
}
