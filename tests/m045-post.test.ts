import assert from 'node:assert/strict';
import test from 'node:test';
import { exits, spot, walked } from '../host/win/leave.ts';
import { DOOR, LINE } from '../host/win/places.ts';
import { AFTER } from '../host/win/timeline.ts';

const casts = Array.from({ length: 15 }, (_, n) => LINE.filter((_c, i) => (n + 1) >> i & 1));

test('M-045: four players leave at the preview\'s times, Sebi last', () => {
  const all = exits(LINE);
  assert.deepEqual(all.map((e) => e.who), ['klax', 'rada', 'marica', 'alex', 'sebi']);
  assert.deepEqual(all.map((e) => +e.start.toFixed(1)), [3.6, 6.4, 9.8, 13, 17.6]);
});

test('M-045: with fewer players there are no holes, and the room is empty before he wakes up', () => {
  for (const cast of casts) {
    const all = exits(cast);
    assert.equal(all.length, cast.length + 1);
    assert.equal(all.at(-1)!.who, 'sebi');
    assert.equal(all[0].start, 3.6);
    for (let i = 1; i < all.length; i++) assert.ok(all[i].start - all[i - 1].start < 4.7);
    for (const exit of all) assert.ok(walked(exit, AFTER.away[0]) >= exit.length, `${cast} ${exit.who}`);
  }
});

test('M-045: nobody jumps on the way, walks into another or steps on Adiță, and all go through the door', () => {
  for (const cast of casts) {
    const all = exits(cast), before = new Map<string, { x: number; z: number }>();
    for (let t = 2; t < AFTER.wake; t += .05) {
      const here = all.filter((e) => walked(e, t) < e.length).map((e) => ({ who: e.who, ...spot(e, walked(e, t)) }));
      for (const [i, a] of here.entries()) {
        const was = before.get(a.who);
        if (was) assert.ok(Math.hypot(a.x - was.x, a.z - was.z) < .045, `${a.who} at ${t}`);
        before.set(a.who, a);
        // He lies from x 8.9 (his head) to 10.6.
        assert.ok(a.x < 8.85 || Math.abs(a.z - 3.42) > .7, `${a.who} on him at ${t.toFixed(2)}: ${a.x.toFixed(2)} ${a.z.toFixed(2)}`);
        for (const b of here.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .4, `${cast}: ${a.who} and ${b.who} at ${t.toFixed(2)}`);
      }
    }
    for (const exit of all) assert.ok(Math.abs(spot(exit, exit.length - .9).x - DOOR.x) < .06);
  }
});
