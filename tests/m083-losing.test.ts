import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { CHARACTERS, type Character } from '../shared/constants.ts';
import { FROST, frostShader, frostVertex, rimeOf } from '../shared/characters/person.ts';
import { losing } from '../shared/strings.ro.ts';
import { createEvening, doorAt, DOOR, EVENING_MS, LOSS_SECONDS, pickLoss, pickLossEnding, seats, SHORT_FROM, SLAM, TITLE, videoFits, VISIT, VISIT_LINES, VISITS, type Visit } from '../host/losing/timeline.ts';

const NOW = 1.8e12, file = (path: string) => fileURLToPath(new URL('../' + path, import.meta.url));

test('M-083: an evening opens with the whole scene, then only its end, never the same twice in a row', () => {
  assert.deepEqual(pickLoss(undefined, NOW), { from: 0, visit: 'side' });
  assert.deepEqual(pickLoss({ at: NOW - EVENING_MS - 1, visit: 'low' }, NOW), { from: 0, visit: 'side' });
  for (const visit of VISITS) {
    const next = new Set([0, .3, .6, .999, 1].map((r) => pickLoss({ at: NOW - 1000, visit }, NOW, () => r)).map((loss) => { assert.equal(loss.from, SHORT_FROM); return loss.visit; }));
    assert.deepEqual([...next].sort(), VISITS.filter((v) => v !== visit).sort());
  }
  assert.ok(LOSS_SECONDS - SHORT_FROM < 5.5);
});

test('M-083: the evening is remembered over a reload, and without any storage', () => {
  const kept = new Map<string, string>();
  const storage = () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } });
  const first = createEvening(storage);
  assert.equal(first.next(NOW).from, 0);
  assert.equal(first.next(NOW).from, 0, 'asked, not shown');
  first.shown('side', NOW);
  const again = createEvening(storage).next(NOW + 60_000);
  assert.equal(again.from, SHORT_FROM);
  assert.notEqual(again.visit, 'side');
  kept.set('millennials.lastLoss', '{"at":"x"}');
  assert.equal(createEvening(storage).next(NOW).from, 0);
  const none = createEvening(() => { throw new Error('refused'); });
  none.shown('low', NOW);
  assert.equal(none.next(NOW + 1).from, SHORT_FROM);
});

test('M-083: the video is for four players with scares; nothing at all goes straight to the recap', () => {
  assert.ok(videoFits(CHARACTERS, false));
  assert.ok(!videoFits(CHARACTERS, true));
  assert.ok(!videoFits(CHARACTERS.slice(1), false));
  assert.equal(pickLossEnding({ scene: true, video: true }), 'scene');
  assert.equal(pickLossEnding({ scene: false, video: true }), 'video');
  assert.equal(pickLossEnding({ scene: false, video: false }), undefined);
});

test('M-083: only who played sits there, in the middle of the sofa and not in each other', () => {
  for (let bits = 1; bits < 16; bits++) {
    const who = CHARACTERS.filter((_, i) => bits & 1 << i), sofa = seats(who), xs = [...sofa.values()].map(([x]) => x);
    assert.deepEqual([...sofa.keys()].sort(), [...who].sort() as Character[]);
    assert.ok(Math.abs(xs.reduce((a, b) => a + b, 0) / xs.length - 10.08) < .01);
    xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] > .5));
  }
});

test('M-083: the door: shut, open for him, shut by itself, open again with the title', () => {
  assert.equal(doorAt(0), 0);
  assert.equal(doorAt(8), 1);
  assert.equal(doorAt(DOOR.close + 1), 0);
  assert.equal(doorAt(SHORT_FROM), 0);
  assert.ok(doorAt(VISIT.open + .8) > .85);
  assert.ok(TITLE - VISIT.open < .1);
});

test('M-083: each ending has its words, over before the door slams, and its recording', () => {
  for (const visit of Object.keys(VISIT_LINES) as Visit[]) {
    assert.equal(VISIT_LINES[visit].length, losing.visits[visit].length);
    let end = VISIT.head;
    for (const { id, at, from, to } of VISIT_LINES[visit]) {
      assert.ok(at >= end && at + to - from < SLAM, `${id} at ${at}`);
      end = at + to - from;
      assert.ok(existsSync(file(`shared/audio/sebi/horror/m4a/${id}.m4a`)), id);
    }
  }
  for (const name of ['audio/morning.m4a', 'audio/visit.m4a', 'audio/kind.m4a', 'title.webp', 'lose_cutscene.mp4']) assert.ok(existsSync(file('host/losing/' + name)), name);
});

test('M-083: a hand for everything they hold, every finger a rotation', () => {
  const grips = JSON.parse(readFileSync(file('host/losing/grips.json'), 'utf8')) as Record<string, { fingers: Record<string, number[]>; objectInHand: number[] }>;
  assert.deepEqual(Object.keys(grips).sort(), [...CHARACTERS, 'mug', 'stat'].sort());
  for (const { fingers, objectInHand } of Object.values(grips)) {
    assert.equal(objectInHand.length, 16);
    for (const q of Object.values(fingers)) assert.ok(Math.abs(Math.hypot(...q) - 1) < .001);
  }
});

test('M-083: the frost: none by default, never on an eyeball or in a mouth, and three still has the lines it hangs on', () => {
  assert.equal(FROST.value, 0);
  for (const name of ['Alex_Eyes', 'Rada_Mouth', 'Sebi_Eye']) assert.equal(rimeOf(name), undefined, name);
  assert.ok(rimeOf('Adita_Eyelids.001'));
  assert.notEqual(rimeOf('Alex_Hair'), rimeOf('Alex_Face'));
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  assert.match(frostVertex(vertexShader), /vFrost = /);
  assert.match(frostShader(fragmentShader, rimeOf('Alex_Face')!, .7), /if \( frostOn > 0\.0 \)/);
});
