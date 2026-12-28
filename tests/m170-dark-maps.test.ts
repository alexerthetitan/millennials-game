import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { rooms } from '../shared/level/apartment.ts';

/** From the KTX2 header: pixel size, mip levels, supercompression (1 BasisLZ, which is ETC1S; 2 zstd, which is UASTC here). */
const head = (name: string) => {
  const b = readFileSync(new URL(`../shared/apartment/lightmaps/${name}.ktx2`, import.meta.url));
  return { width: b.readUInt32LE(20), height: b.readUInt32LE(24), levels: b.readUInt32LE(40), packed: b.readUInt32LE(44) };
};

test('M-170: the phone\'s dark light maps are UASTC (ETC1S leaves coloured blocks there), at the same size; the other maps stay ETC1S', () => {
  for (const { id } of rooms) {
    assert.deepEqual(head(`${id}-off-lite`), { width: 1024, height: 1024, levels: 11, packed: 2 }, id);
    assert.deepEqual(head(`${id}-on-lite`), { width: 1024, height: 1024, levels: 11, packed: 1 }, id);
    for (const state of ['on', 'off']) assert.equal(head(`${id}-${state}`).packed, 1, `${id}-${state}`);
  }
});
