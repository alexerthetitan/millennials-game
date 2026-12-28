// M-166, chase 8 on the stairs: what is heard, on the clips' clock: each step and palm once, whichever way it goes, and nothing of him while nothing moves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { BUTTON, stairsLamp } from '../shared/act4/stage.ts';
import { stairSounds } from '../shared/act4/stairsounds.ts';
import { DANGER } from '../shared/chases.ts';
import type { Snapshot } from '../shared/protocol.ts';

/** Plays it with each UP pressed or not. */
function play(first: boolean, second: boolean) {
  const c = new Chase('stairs', 'alex', 0, { danger: DANGER.stairs, nth: 0 }), heard: string[] = [], parts: string[] = [];
  let was: Snapshot | undefined;
  for (let now = 0; now < 900; now++) {
    const it = c.view();
    if (parts.at(-1) !== it.part) parts.push(it.part);
    if (it.part === 'choose' && it.picked === undefined && now === it.at + 30) c.act({ part: it.part, at: now, pick: 1 }, now);
    if (it.marks?.some((m) => m.hit === undefined && m.at === now) && (it.part === 'trip' ? first : second)) c.act({ part: it.part, at: now }, now);
    const is = { phase: 'playing', tick: now, moment: structuredClone(c.view()) } as unknown as Snapshot;
    // (The same tick can come twice: heard once.)
    if (was) for (const [at, name] of [...stairSounds(was, is), ...stairSounds(is, is)]) heard.push(`${c.view().part} ${name} ${at}`);
    was = is;
    if (c.tick(now, true)) return { heard, parts };
  }
  throw new Error('it ends');
}
const count = (list: string[], what: string) => list.filter((it) => it.includes(what)).length;

test('up in time: one palm, and on they go', () => {
  const { heard, parts } = play(true, false);
  assert.deepEqual(parts, ['run', 'choose', 'flight', 'trip', 'over']);
  assert.equal(count(heard, 'palmDown'), 1);
  assert.equal(count(heard, 'clothesDrop'), 0);
  assert.ok(count(heard, 'over runStair') >= 4, heard.join());
  assert.equal(new Set(heard).size, heard.length);
});
test('missed twice: both palms, the knees, his fist and the jerk, in that order', () => {
  const { heard, parts } = play(false, false), end = heard.map((it) => it.split(' ')[1]);
  assert.deepEqual(parts, ['run', 'choose', 'flight', 'trip', 'down', 'taken']);
  assert.equal(count(heard, 'palmDown'), 2);
  assert.ok(end.indexOf('bodyFall') < end.indexOf('clothesDrop') && end.indexOf('clothesDrop') < end.indexOf('shoveHit'));
  assert.equal(count(heard, 'taken runStair'), 0, 'they do not run any more');
});

test('LIGHT: held on, he goes past; not held, he has them; the lamp goes out as the palm is on the button', () => {
  for (const holds of [true, false]) {
    const c = new Chase('stairs', 'alex', 0, { danger: DANGER.stairs, nth: 0 }), parts: string[] = [], lamp: number[] = [];
    for (let now = 0; ; now++) {
      const it = c.view();
      if (parts.at(-1) !== it.part) parts.push(it.part);
      if (it.part === 'choose' && it.picked === undefined && now === it.at + 30) c.act({ part: it.part, at: now, pick: 0 }, now);
      if (it.part === 'still' && now === it.at + 10 && holds) c.act({ part: it.part, at: now, hold: true }, now);
      lamp.push(stairsLamp(it, now)!);
      if (c.tick(now, true)) break;
      assert.ok(now < 900, 'it ends');
    }
    assert.deepEqual(parts, ['run', 'choose', 'dark', 'still', holds ? 'past' : 'found']);
    assert.equal(c.dead, !holds);
    assert.deepEqual(lamp.filter((v, i) => v !== lamp[i - 1]), [1, BUTTON.dark], 'out once, and it stays out');
  }
});

test('missed once, then up: off both palms, and they run; he never has them', () => {
  const { heard, parts } = play(false, true);
  assert.deepEqual(parts, ['run', 'choose', 'flight', 'trip', 'down', 'flee']);
  assert.equal(count(heard, 'palmDown'), 2);
  assert.equal(count(heard, 'clothesDrop'), 0);
  assert.ok(count(heard, 'flee runStair') >= 3, heard.join());
});
