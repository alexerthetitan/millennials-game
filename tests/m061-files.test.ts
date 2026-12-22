// M-061, the packed clips of Sebi's slap: small, complete, and the numbers that go with them.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CHARACTERS } from '../shared/constants.ts';
import { CATCH_CLIP } from '../shared/players/catch/table.ts';
import { CATCH_FILES, catchClip, CAUGHT_CLIP, createCatchClips, readClips, type Catcher } from '../shared/players/slaps.ts';

test('M-061: Sebi has a clip for each of the four, each of them one, small and with a turn for every bone', async () => {
  for (const who of ['sebi', ...CHARACTERS] as Catcher[]) {
    const file = fileURLToPath(CATCH_FILES[who]), bytes = readFileSync(file);
    assert.ok(statSync(file).size <= (who === 'sebi' ? .35 : .15) * 1024 * 1024, who);
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer, '');
    const clips = readClips(gltf.animations);
    assert.deepEqual([...clips.keys()].sort(), who === 'sebi' ? CHARACTERS.map(catchClip).sort() : [CAUGHT_CLIP]);
    for (const [name, clip] of clips) {
      for (const bone of ['Hips', 'Spine', 'Head', 'RightUpperArm', 'RightHand', 'LeftUpperLeg']) assert.ok(clip.some((t) => t.bone === bone && t.what === 'quaternion'), `${who} ${name} ${bone}`);
      for (const track of clip) if (track.what === 'quaternion') {
        const q = track.at(CATCH_CLIP.hit);
        assert.ok(Math.abs(Math.hypot(q[0], q[1], q[2], q[3]) - 1) < .01, `${who} ${name} ${track.bone}`);
      }
    }
  }
  assert.ok(CATCH_CLIP.start === 0 && CATCH_CLIP.hit === .4 && CATCH_CLIP.end === 1.1);
  for (const who of CHARACTERS) assert.ok(CATCH_CLIP.distance[who] > .6 && CATCH_CLIP.distance[who] < .75, who);
});

test('M-061: a file that does not come is reported, the others are still there', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    let failed = 0;
    const clips = createCatchClips(() => { failed++; }, (who) => who === 'klax' ? Promise.reject(new Error('404')) : Promise.resolve(new Map([[CAUGHT_CLIP, []]])));
    for (const who of ['sebi', ...CHARACTERS] as Catcher[]) clips.want(who);
    await clips.settled;
    assert.equal(failed, 1);
    assert.ok(clips.clip('alex', CAUGHT_CLIP));
    assert.equal(clips.clip('klax', CAUGHT_CLIP), undefined);
  } finally { console.warn = warn; }
});
