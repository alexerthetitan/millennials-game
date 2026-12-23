import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { texture, vec4 } from 'three/tsl';
import { ao } from 'three/examples/jsm/tsl/display/GTAONode.js';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { ssr } from 'three/examples/jsm/tsl/display/SSRNode.js';
import { traa } from 'three/examples/jsm/tsl/display/TRAANode.js';
import { letGo } from '../shared/gpu/letgo.ts';
import { hook } from '../shared/hooks.ts';

const page = globalThis as Record<string, unknown>;

test('M-077: a round takes its dev hooks off the page, but never a newer round\'s', () => {
  const old = {}, next = {}, off = hook('__m077', old);
  assert.equal(page.__m077, old);
  const offNext = hook('__m077', next);
  off();
  assert.equal(page.__m077, next, 'a late dispose leaves the new round alone');
  offNext(); offNext();
  assert.ok(!('__m077' in page));
});

test('M-077: a freed effect node\'s materials hold no nodes (three keeps the last one for the life of the page)', () => {
  const camera = new THREE.PerspectiveCamera(), map = () => texture(new THREE.Texture()) as any;
  const effects: Record<string, any> = {
    traa: traa(map(), map(), map(), camera), ao: ao(map(), map(), camera), bloom: bloom(map(), 1, 1, 1),
    ssr: (ssr as any)(map(), map(), map(), { camera }),
  };
  // Bloom makes its materials at its first draw.
  for (const key of ['_highPassFilterMaterial', '_compositeMaterial']) { assert.ok(key in effects.bloom, key); effects.bloom[key] = new THREE.NodeMaterial(); }
  assert.ok(Array.isArray(effects.bloom._separableBlurMaterials)); effects.bloom._separableBlurMaterials.push(new THREE.NodeMaterial());
  for (const [name, effect] of Object.entries(effects)) {
    const materials = Object.values(effect).flat().filter((v: any) => v?.isNodeMaterial) as any[];
    assert.ok(materials.length, `${name}: its materials are its own properties, where letGo() looks`);
    for (const m of materials) m.contextNode = m.fragmentNode = vec4(1);
    effect.dispose();
    letGo(effect);
    for (const m of materials) assert.deepEqual(Object.keys(m).filter((k) => m[k]?.isNode), [], name);
  }
});

test('M-077: a camera\'s tile lets go of its picture', () => {
  const material = new THREE.MeshBasicNodeMaterial(), tile = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  material.colorNode = texture(new THREE.Texture()) as any;
  letGo(tile);
  assert.equal(material.colorNode, null);
});

test('M-077: every dev hook of a round goes through hook()', () => {
  for (const file of ['shared/world.ts', 'shared/sebi/rig.ts', 'host/monitor.ts']) {
    const text = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /\(globalThis as \{ __(?!sebiCount)\w+\?: [^}]*\}\)\.__\w+ = /, file);
  }
});
