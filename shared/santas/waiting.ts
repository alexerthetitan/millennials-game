// M-192: the Santas behind the glass of the building's door, before the film: their own models playing (tools/santas/bake.ts), pressed flat against the
// pane, dark before the street lamp. Whoever looks down the steps sees that somebody stands there, not who.
import * as THREE from 'three';
import { keepTrying } from '../fetch-model.ts';
import { STREET } from './story.ts';

const FILE = new URL('./waiting.json', import.meta.url).href;
interface Baked { fps: number; frames: number; who: { name: string; corners: number; index: string; tint: string; points: string }[] }
const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
/** coat and hat, head, hands, boots and trousers, sax. */
const TINTS = ['#160a10', '#1d1a22', '#0d0a10', '#06070c', '#2b2212'].map((c) => new THREE.Color(c));
/** Beside the door's middle; how far before the pane; how far ahead in the tune. `size`: a step back from the glass. */
const STAND = { mos: { side: .2, out: .017, ahead: 0 }, slab: { side: -.36, out: .0145, ahead: 1.3 }, rotund: { side: .42, out: .0155, ahead: 2.1 } } as Record<string, { side: number; out: number; ahead: number }>;
const SIZE = .84, FLAT = .004;

export function createWaiting(paint: (options: THREE.MeshBasicMaterialParameters) => THREE.Material, put: (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, ry?: number) => THREE.Mesh) {
  const group = new THREE.Group(), look = paint({ vertexColors: true, side: THREE.DoubleSide });
  const people: { fps: number; frames: number; points: Int16Array; at: THREE.BufferAttribute; ahead: number; from: number; to: number }[] = [];
  let gone = false;
  const loaded = typeof Image === 'undefined' ? Promise.resolve() : keepTrying('the Santas at the door', async () => {
    const response = await fetch(FILE, { signal: AbortSignal.timeout(180_000) });
    if (!response.ok) throw new Error(`${response.status}`);
    return await response.json() as Baked;
  }, ({ fps, frames, who }) => {
    if (gone) return;
    for (const { name, corners, index, tint, points } of who) {
      const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(corners * 3), 3), colors = new Float32Array(corners * 3), { side, out, ahead } = STAND[name];
      for (let i = 0; i < corners; i++) TINTS[+tint[i]].toArray(colors, i * 3);
      g.setAttribute('position', at.setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(index)), 1));
      const mesh = put(group, g, look, STREET.x - out, STREET.y + .02, STREET.z + side, -Math.PI / 2);
      mesh.scale.set(SIZE / 8000, SIZE / 8000, FLAT / 8000);
      mesh.frustumCulled = false;
      const edge = STREET.w / 2 - .03, unit = SIZE / 8000;
      people.push({ fps, frames, points: new Int16Array(bytes(points)), at, ahead, from: (-edge - side) / unit, to: (edge - side) / unit });
    }
    update(0);
  }, () => gone);
  /** `time`: seconds. There and back through the tune. */
  function update(time: number) {
    for (const { fps, frames, points, at, ahead, from, to: until } of people) {
      const round = 2 * (frames - 1), n = ((time + ahead) * fps % round + round) % round, on = n > frames - 1 ? round - n : n, a = Math.min(frames - 2, Math.floor(on)), t = on - a, to = at.array, size = to.length;
      for (let i = 0; i < size; i++) { const v = points[a * size + i]; const now = v + t * (points[(a + 1) * size + i] - v);
        // An elbow past the frame would lie on the wall beside the door.
        to[i] = i % 3 ? now : Math.max(from, Math.min(until, now)); }
      at.needsUpdate = true;
    }
  }
  return { group, loaded, update, dispose() { gone = true; } };
}
