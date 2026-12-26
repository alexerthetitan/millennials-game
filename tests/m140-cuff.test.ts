import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCuff } from '../shared/sebi/cuff.ts';
import { load } from './model-file.ts';

for (const kind of ['tv', 'phone']) test(`the strip of skin under his cuff can be left out, and nothing else (${kind})`, async () => {
  const { scene } = await load(new URL(`../shared/sebi/${kind}/sebi.glb`, import.meta.url).href);
  const all = new Map<string, string[]>();
  const read = (into: (name: string, faces: string[]) => void) => scene.traverse((o) => {
    const { isSkinnedMesh, geometry, name } = o as THREE.SkinnedMesh;
    if (!isSkinnedMesh) return;
    const { array } = geometry.index!, faces: string[] = [];
    for (let i = 0; i < array.length; i += 3) faces.push(array.slice(i, i + 3).join());
    into(name, faces);
  });
  read((name, faces) => all.set(name, faces));
  const hide = createCuff(scene);
  const starts = () => { const out: number[] = []; scene.traverse((o) => { const { isSkinnedMesh, geometry } = o as THREE.SkinnedMesh; if (isSkinnedMesh && geometry.drawRange.start) out.push(geometry.drawRange.start); }); return out; };
  // Every triangle is still there, as it was.
  read((name, faces) => assert.deepEqual([...faces].sort(), [...all.get(name)!].sort()));
  assert.deepEqual(starts(), []);
  hide(true);
  const [strip, ...more] = starts();
  assert.equal(more.length, 0);
  assert.ok(strip > 0 && strip % 3 === 0 && strip > 200 && strip < 600, `${strip}`);
  hide(false);
  assert.deepEqual(starts(), []);
});
