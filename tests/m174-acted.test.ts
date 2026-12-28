// M-174, M-163: the acted face in the washing machine's film: a second of it right after the leap, on the TV, of whoever opened it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createActed } from '../shared/characters/acted.ts';
import { createFace, OWN } from '../shared/characters/face.ts';
import { CHARACTERS, HZ } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';
import alexRat from '../shared/players/alex-rat.json' with { type: 'json' };
import klaxRat from '../shared/players/klax-rat.json' with { type: 'json' };
import maricaRat from '../shared/players/marica-rat.json' with { type: 'json' };
import radaRat from '../shared/players/rada-rat.json' with { type: 'json' };
import { CLOSE, closeAt, CUTS, filmShot, SQUAT, VERMIN } from '../shared/vermin.ts';

test('the close-up is a second of the film, whoever opened it; without them there is none', () => { for (const who of CHARACTERS) {
  let close = 0;
  for (let i = 0; i < VERMIN.filmTicks; i++) {
    const t = i / HZ, his = filmShot(t, false, who), plain = filmShot(t);
    if (!closeAt(t, who)) { assert.deepEqual(his, plain, `${t}`); continue; }
    close++;
    assert.equal(his.key, 'washer:face');
    assert.equal(his.feed, 'hall');
    assert.equal(roomAt(his), 'hall');
    // Nearer than .75 m world.ts takes them out of the picture.
    assert.ok(Math.hypot(his.x - SQUAT.x, his.z - SQUAT.z) > .75);
  }
  assert.ok(Math.abs(close / HZ - CLOSE.seconds) < 2 / HZ);
  assert.ok(CUTS.hall + CLOSE.seconds < VERMIN.filmTicks / HZ - 1, 'the rat still runs off in the hall');
} });

for (const [who, packed] of Object.entries({ alex: alexRat, marica: maricaRat, rada: radaRat, klax: klaxRat })) test(`${who}: the track is as long as its picture, frightened from the first one, and only of shapes a face has`, () => {
  const track = createActed(packed);
  assert.ok(Math.abs(track.seconds - CLOSE.seconds) < 1e-6);
  const first = track.at(0).shapes;
  assert.ok(Object.keys(first).every((name) => (OWN as readonly string[]).includes(name)));
  assert.ok(first.brows_scared > .75 && first.eyes_wide > .8);
  assert.deepEqual(track.at(-1), track.at(0));
  assert.deepEqual(track.at(9), track.at(CLOSE.seconds));
  // One blink, shut at its peak, and wide again after it.
  assert.ok(track.at(7 / 30).shapes.blink_L > 1.6);
  for (let t = 11 / 30; t < CLOSE.seconds; t += 1 / 60) assert.ok(track.at(t).shapes.blink_L < .01 && track.at(t).shapes.eyes_wide > .5, `${t}`);
});

test('worn, it is the whole face; without it the mood is back in the next frame', () => {
  const mesh = new THREE.Mesh();
  mesh.morphTargetDictionary = Object.fromEntries([...OWN, 'jacket'].map((name, i) => [name, i]));
  mesh.morphTargetInfluences = [...OWN.map(() => 0), .7];
  const face = createFace(mesh, 1), value = (name: string) => mesh.morphTargetInfluences![mesh.morphTargetDictionary![name]];
  face.setMood('panic', 1, 0, Infinity);
  face.update(1 / 60);
  assert.ok(value('frown_mouth') > 1);
  face.wear({ eyes_wide: .5 });
  assert.equal(value('eyes_wide'), .5);
  assert.equal(value('frown_mouth'), 0);
  assert.equal(value('jacket'), .7, 'the clothes are not its');
  face.update(1 / 60);
  assert.ok(value('frown_mouth') > 1);
});
