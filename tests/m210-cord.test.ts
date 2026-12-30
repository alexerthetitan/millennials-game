import assert from 'node:assert/strict';
import test from 'node:test';
import { wheeling } from '../client/cord.ts';

test('M-210: a wheel or a trackpad pulls the string, whichever way it counts, and its running out is no second pull', () => {
  for (const way of [1, -1]) {
    const w = wheeling();
    let now = 1000, at = 0;
    for (let i = 0; i < 3; i++) at = w.turn(100 * way, now += 60);
    assert.ok(at > .9 && at < 1, 'three notches are nearly all of it');
    assert.ok(w.turn(-100 * way, now += 60) < at, 'back up');
    for (let i = 0; i < 3; i++) at = w.turn(100 * way, now += 60);
    assert.equal(at, 1);
    // The trackpad runs on for a second.
    let let_go = 0;
    for (let i = 0; i < 60; i++) { at = w.turn(4 * way, now += 16); if (!let_go && w.over(now)) let_go = i; }
    assert.ok(let_go > 5 && let_go < 20, String(let_go));
    assert.equal(w.spent, true);
    assert.equal(w.turn(100 * way, now += 30), 0, 'still the same swipe');
    // A rest, and the next one pulls again.
    assert.ok(w.turn(100 * way, now += 400) > .2);
    assert.equal(w.over(now + 100), false);
    assert.equal(w.over(now + 300), true, 'at rest it lets go');
  }
});
