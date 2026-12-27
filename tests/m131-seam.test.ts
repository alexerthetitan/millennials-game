// M-131: the sprint goes round without a jump: its last pose is its first, and no joint goes faster over the seam than anywhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { load } from './model-file.ts';
import { MOVE_FILES, withMoves } from '../shared/characters/moves.ts';
import { closed, ROUNDS } from '../shared/characters/seam.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';

const SEBI = new URL('../shared/sebi/phone/sebi.glb', import.meta.url).href;
for (const who of ['klax', 'alex', 'rada', 'marica', 'sebi'] as const) test(`M-131: ${who}'s sprint has no seam`, async () => {
  const { animations } = await load(who === 'sebi' ? SEBI : PLAYER_MODELS[who].phone), clips = withMoves(animations, (await load(MOVE_FILES[who])).animations);
  const raw = clips.find((clip) => clip.name === 'Sprint')!, clip = closed(raw), q = (track: THREE.KeyframeTrack, i: number) => new THREE.Quaternion().fromArray(track.values, i * 4);
  assert.equal(closed(raw), clip, 'made once');
  assert.equal(clip.duration, ROUNDS.Sprint);
  for (const track of clip.tracks) {
    const n = track.times.length, size = track.getValueSize();
    if (n < 2) continue;
    assert.ok(Math.abs(track.times[n - 1] - ROUNDS.Sprint) < 1e-4, track.name);
    if (size !== 4) { for (let i = 0; i < size; i++) assert.ok(Math.abs(track.values[i] - track.values[(n - 1) * size + i]) < 1e-4, track.name); continue; }
    const step = Array.from({ length: n - 1 }, (_, i) => q(track, i).angleTo(q(track, i + 1)) * 180 / Math.PI);
    assert.ok(q(track, 0).angleTo(q(track, n - 1)) < .02, track.name);
    if (n > 5) assert.ok(step.at(-1)! <= Math.max(...step.slice(0, -1)) + 1, `${track.name} ${step.map((d) => d.toFixed(1))}`);
  }
  const other = clips.find(({ name }) => name === 'Run')!;
  assert.equal(closed(other), other, 'only the sprint');
});
