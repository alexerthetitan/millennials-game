// M-169: chase 11, the fridge: one miss is no death, two are; both ends of the film are the same until a ring is known.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { FILM, GOES, LANDS, leafAt, LIES, tiltAt, toRoom, HINGE, LEAF } from '../shared/act5/fridge/fall.ts';

/** Plays it: which of the two rings are pressed. */
function play(presses: [boolean, boolean]) {
  const it = new Chase('fridge', 'alex', 0), parts: string[] = [];
  for (let now = 1; now < 900; now++) {
    const v = it.view(); if (parts.at(-1) !== v.part) parts.push(v.part);
    if (v.part === 'what' && v.picked === undefined && now === v.at + 20) it.act({ part: v.part, at: now, pick: 0 }, now);
    (v.marks ?? []).forEach((mark, i) => { if (presses[i] && mark.hit === undefined && mark.at === now) it.act({ part: v.part, at: now }, now); });
    if (it.tick(now, true)) break;
  }
  return { parts, dead: it.dead, closer: it.closer };
}
test('both presses, or one of them, and the fridge goes over on him', () => {
  assert.deepEqual(play([true, true]), { parts: ['meets', 'what', 'push', 'over', 'out'], dead: false, closer: 0 });
  for (const one of [[true, false], [false, true]] as [boolean, boolean][]) { const it = play(one); assert.equal(it.dead, false); assert.equal(it.closer, 1); }
});
test('both missed: he has them', () => {
  assert.deepEqual(play([false, false]), { parts: ['meets', 'what', 'push', 'under'], dead: true, closer: 2 });
});
test('nothing of the fridge tells before a ring how it will go', () => {
  for (let g = 0; g <= FILM.first; g += .02) { assert.ok(Math.abs(tiltAt(g, 'saved') - tiltAt(g, 'missed')) < 1e-5); assert.ok(Math.abs(leafAt(g, 'saved') - leafAt(g, 'missed')) < .005); }
});
test('saved: it goes over and lies, its door out of the floor; missed: it stands again; neither jumps', () => {
  for (const end of ['saved', 'missed'] as const) {
    for (let g = 0; g < 8; g += .01) {
      assert.ok(Math.abs(tiltAt(g + .01, end) - tiltAt(g, end)) < .05);
      assert.ok(Math.abs(leafAt(g + .01, end) - leafAt(g, end)) < .025);
      if (end === 'saved' && g > LANDS) for (const y of [LEAF.low, LEAF.high]) { const a = leafAt(g, end); assert.ok(toRoom({ x: HINGE.x - Math.cos(a) * LEAF.long, y, z: 0 }, tiltAt(g, end)).y > 0); }
    }
    assert.ok(Math.abs(tiltAt(8, end) - (end === 'saved' ? LIES : 0)) < .001); assert.ok(LANDS > GOES);
  }
});
