// M-058, the packed clips: small, complete, and the numbers that go with them.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CHARACTERS, type Character } from '../shared/constants.ts';
import { SLAP_CLIP } from '../shared/players/slap/table.ts';
import { createSlapClips, readClips, SLAP_FILES, slapClip } from '../shared/players/slaps.ts';

const read = async (who: Character) => {
  const bytes = readFileSync(fileURLToPath(SLAP_FILES[who]));
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, '');
  return readClips(gltf.animations);
};

test('M-058: every player has 8 clips in a file of at most 0.35 MB, with a turn for every bone', async () => {
  for (const who of CHARACTERS) {
    assert.ok(statSync(fileURLToPath(SLAP_FILES[who])).size <= .35 * 1024 * 1024, who);
    const clips = await read(who);
    assert.equal(clips.size, 8, who);
    for (const side of ['face', 'back'] as const) {
      const all = [slapClip(side), ...CHARACTERS.filter((o) => o !== who).map((o) => slapClip(side, o))];
      for (const name of all) {
        const clip = clips.get(name);
        assert.ok(clip, `${who} ${name}`);
        for (const bone of ['Hips', 'Spine', 'Head', 'RightUpperArm', 'RightHand', 'LeftUpperLeg']) assert.ok(clip.some((t) => t.bone === bone && t.what === 'quaternion'), `${who} ${name} ${bone}`);
        for (const track of clip) if (track.what === 'quaternion') {
          const q = track.at(SLAP_CLIP.hit);
          assert.ok(Math.abs(Math.hypot(q[0], q[1], q[2], q[3]) - 1) < .01, `${who} ${name} ${track.bone}`);
        }
      }
    }
  }
});

test('M-058: a distance for each of the 24 pairs, and a clock that runs from start over the hit to the end', () => {
  for (const side of ['face', 'back'] as const) for (const by of CHARACTERS) for (const to of CHARACTERS) {
    const d = SLAP_CLIP.distance[side][by][to];
    if (by === to) assert.equal(d, undefined);
    else assert.ok(d! > .4 && d! < 1, `${side} ${by} ${to}`);
  }
  assert.ok(SLAP_CLIP.start < SLAP_CLIP.hit && SLAP_CLIP.hit < SLAP_CLIP.end);
});

test('M-058: a pair may slap once both files are here; one that fails leaves the others alone', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const clips = createSlapClips((who) => who === 'klax' ? Promise.reject(new Error('404')) : Promise.resolve(new Map()));
    assert.equal(clips.ready('alex', 'rada'), false);
    for (const who of CHARACTERS) clips.want(who);
    await clips.settled;
    assert.equal(clips.ready('alex', 'rada'), true);
    assert.equal(clips.ready('alex', 'klax'), false);
    assert.equal(clips.ready('klax', 'alex'), false);
  } finally { console.warn = warn; }
});
