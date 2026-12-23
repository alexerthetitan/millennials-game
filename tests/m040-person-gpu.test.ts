// M-040 B2: the WebGPU wall's person material follows the material it stands for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { personKit } from '../host/gpu/person.ts';
import { createStanding } from '../shared/characters/light.ts';

test('M-040: a person on the WebGPU wall changes picture with the material (the possessed Sebi)', () => {
  const normal = new THREE.Texture(), possessed = new THREE.Texture();
  const made = personKit(new THREE.MeshStandardMaterial({ map: normal, roughness: .85 }), createStanding()) as any;
  const pictures: any[] = [];
  made.colorNode.traverse((node: any) => { if (node.isTextureNode && node.biasNode) pictures.push(node); });
  assert.equal(pictures.length, 1);
  made.map = possessed;
  pictures[0].update({});
  assert.equal(pictures[0].value, possessed);
  const other = personKit(new THREE.MeshStandardMaterial({ map: normal, roughness: .85 }), createStanding());
  assert.notEqual(other.customProgramCacheKey(), made.customProgramCacheKey(), 'two people never share a build');
});

test('M-033: his blood is a layer over whichever map he wears, on his clothes and hands only', () => {
  const map = new THREE.Texture(), blood = new THREE.Texture();
  const soaked = { map: blood, part: (name: string) => name === 'Head' ? { skin: true, eyes: true } : { channel: 'r' as const, skin: false, eyes: false } };
  const reads = (name: string) => {
    const made = personKit(new THREE.MeshStandardMaterial({ name, map, roughness: .5 }), createStanding(), soaked) as any;
    let found = 0;
    made.colorNode.traverse((node: any) => { if (node.isTextureNode && node.value === blood) found++; });
    return found;
  };
  assert.ok(reads('Body') > 0);
  assert.equal(reads('Head'), 0, 'not on his face');
});
