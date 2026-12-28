// M-163: Sebi's acted crying over the bill, and the four in the opening's cold.
import assert from 'node:assert/strict';
import test from 'node:test';
import { afraid } from '../host/opening/afraid.ts';
import { CRIES, crying } from '../host/win/crying.ts';
import { SHOTS } from '../host/win/timeline.ts';
import { OWN } from '../shared/characters/face.ts';
import { CHARACTERS } from '../shared/constants.ts';

test('he cries from the shot near his face into his line, and comes in and out of it without a jump', () => {
  const own = { frown: 1, brows_up: .9 };
  assert.ok(CRIES.at > SHOTS.shock && CRIES.whole < SHOTS.knees);
  assert.deepEqual(crying(CRIES.at, own).face, own);
  assert.deepEqual(crying(18, own).face, own);
  let was = crying(CRIES.at, own);
  for (let t = CRIES.at; t < 18; t += 1 / 60) {
    const now = crying(t, own);
    for (const name of new Set([...Object.keys(was.face), ...Object.keys(now.face)])) {
      const v = now.face[name] ?? 0;
      assert.ok(v >= 0 && v <= 1.3, `${name} ${t}`);
      assert.ok(Math.abs(v - (was.face[name] ?? 0)) < .3, `${name} jumps at ${t}`);
    }
    was = now;
  }
});
test('while he speaks the mouth is the line\'s', () => {
  const { face } = crying(16.4, { viseme_C: 1 }, true);
  assert.equal(face.viseme_C, 1);
  for (const name of ['viseme_D', 'viseme_B', 'scared_mouth']) assert.equal(face[name], 0, name);
});
test('the four in the cold: only shapes a face has, afraid all the time, the mouth never wide open', () => {
  for (const who of CHARACTERS) for (let u = 0; u < 3; u += 1 / 30) {
    const s = afraid(who, u);
    assert.ok(Object.keys(s).every((name) => (OWN as readonly string[]).includes(name)));
    assert.ok(s.brows_scared > .5, who);
    assert.ok(s.scared_mouth + s.viseme_D + s.viseme_B < 1, `${who} ${u}`);
  }
});
