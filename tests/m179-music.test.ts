import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chaseScore, FILMED, STILL } from '../shared/chase.ts';
import { CHASE, CHASES, type ChaseId, type ChaseView } from '../shared/chases.ts';
import { HZ } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { cues } from '../shared/cues.ts';
import { createPulse, deciding, PULSE } from '../shared/pulse.ts';
import { CALM } from '../shared/sound.ts';

const view = (it: Partial<ChaseView>): ChaseView => ({ kind: 'chase', id: 'struggle', who: 'alex', since: 100, part: 'held', at: 100, closer: 0, ...it });
const state = (moment: unknown, tick = 110) => ({ phase: 'playing', act: 3, tick, moment, players: [{ character: 'alex', connected: true, x: 6, z: 8 }], sebi: { x: 6, z: 9.5, yaw: 0, seen: [], state: 'Routine', cycle: { phase: 'calm', left: 50 } } }) as unknown as Snapshot;

test('every filmed chase there is has its music on every page from its first tick, in step, and none once it is over', () => {
  for (const id of Object.keys(CHASES) as ChaseId[]) {
    // (M-160: the red door's begins at the blow, tests/m095-snatch.test.ts.)
    if (id === 'burst') continue;
    const it = view({ id, part: Object.keys(CHASES[id].parts).find((part) => !STILL[id]?.includes(part))! });
    assert.deepEqual(chaseScore(state(it)), [FILMED.tv, undefined, 10 / HZ], id);
    assert.deepEqual(chaseScore(state(it), 'alex'), [FILMED.player, undefined, 10 / HZ], id);
    assert.deepEqual(chaseScore(state(it), 'rada'), [FILMED.player, undefined, 10 / HZ], 'whoever watches too');
    assert.equal(chaseScore(state({ ...it, end: { tick: 110, won: false } }))[0], 0);
    assert.equal(chaseScore(state({ ...it, end: { tick: 110, won: false } }))[1], FILMED.caught, 'at once, for what is heard then');
    assert.equal(chaseScore({ ...state(it), phase: 'lost' } as Snapshot)[0], 0);
  }
  assert.deepEqual(chaseScore(state(undefined)), [0]);
});

test('the hammer\'s choice has it too; in hiding, and under his growl, it is quiet', () => {
  assert.equal(chaseScore(state({ kind: 'hammer', since: 100, bar: 0, chase: view({ id: 'hammer', part: 'choose' }) }))[0], FILMED.tv);
  for (const [id, parts] of Object.entries(STILL) as [ChaseId, readonly string[]][]) for (const part of parts) {
    assert.ok(CHASES[id].parts[part], `${id}.${part} is a part`);
    assert.equal(chaseScore(state(view({ id, part })), 'alex')[0], 0, `${id}.${part}`);
  }
});

test('the heart: while two words wait, quicker towards the end; not before, not once they chose, not while their phone is gone', () => {
  const it = view({ id: 'redDoor', part: 'where', at: 140 });
  assert.equal(deciding(it, 139), undefined);
  assert.equal(deciding(it, 140), 1);
  assert.equal(deciding(it, 170), .5);
  assert.equal(deciding({ ...it, picked: 0 }, 170), undefined);
  assert.equal(deciding({ ...it, waits: true }, 170), undefined);
  assert.equal(deciding({ ...it, end: { tick: 170, won: false } }, 170), undefined);
  assert.equal(deciding(undefined, 170), undefined);
});

test('the heart in slow motion: from the moment the ring closes until the press is known; no slow motion, no heart', () => {
  const ring = (more: object) => view({ marks: [{ at: 140, ...more }] } as Partial<ChaseView>), slow = { slow: true };
  assert.equal(deciding(ring(slow), 140 - CHASE.lead - 1), undefined);
  assert.equal(deciding(ring(slow), 140 - CHASE.lead), 1);
  assert.equal(deciding(ring(slow), 145), 0, 'a late one still waits');
  assert.equal(deciding(ring({ ...slow, hit: true, said: 139 }), 141), undefined);
  assert.equal(deciding(ring({}), 135), undefined);
  assert.equal(deciding({ ...view({ part: 'held' }), asks: [{ from: 120 }] } as ChaseView, 125), .5, 'asked to hold');
  assert.equal(deciding({ ...view({ part: 'held' }), asks: [{ from: 120, to: 124 }] } as ChaseView, 125), undefined);
});

test('beats and clicks: a beat at once, the last one cut off; the choice clicks once, at the press', () => {
  const heard: string[] = []; let cut = 0;
  const sound = (name: 'heart' | 'choice', volume: number) => { heard.push(`${name} ${volume}`); return () => { cut++; }; };
  const mine = createPulse({ sound }), it = view({ id: 'redDoor', part: 'where', at: 100 });
  let last = -Infinity; const gaps: number[] = [];
  for (let t = 0; t < 2.9; t += 1 / 60) { const n = heard.length; mine.frame(t * 1000, it, 100 + t * HZ, true); if (heard.length > n) { gaps.push(t - last); last = t; } }
  assert.equal(gaps[0], Infinity);
  for (let i = 2; i < gaps.length; i++) assert.ok(gaps[i] < gaps[i - 1] && gaps[i] >= PULSE.fast, `${gaps}`);
  assert.ok(heard.length >= 3 && heard.every((h) => h === `heart ${PULSE.heart.mine}`));
  heard.length = 0;
  mine.press(it, true);
  assert.equal(cut, 1);
  mine.press(it, true);
  mine.frame(2950, it, 158, true);
  assert.equal(heard.length, 1, 'no beat while the server has not answered');
  mine.frame(3000, { ...it, picked: 1 }, 159, true);
  assert.deepEqual(heard, [`choice ${PULSE.choice.mine}`]);
  heard.length = 0;
  const wall = createPulse({ tv: true, sound });
  for (const tick of [158, 159, 160]) wall.frame(tick * 50, { ...it, picked: 1 }, tick);
  for (let n = 1; n < 10; n++) wall.frame(8000 + n * 50, { ...it, at: it.at + n, since: it.since + n, picked: 1, waits: true }, 160 + n);
  assert.deepEqual(heard, [`choice ${PULSE.choice.tv}`], 'once, however long the server waits for a phone');
});

test('the files are there', () => { for (const file of Object.values(CALM)) assert.ok(existsSync(fileURLToPath(file))); });

test('one heart: a chase\'s own beats keep still while pulse.ts has it', () => {
  const at = (part: string, tick: number) => ({ ...state(view({ id: 'fridge', part, since: 0, at: 100 }), tick), sebi: undefined, closed: [], dark: [], windows: [], clothes: [], water: [] }) as unknown as Snapshot;
  const hearts = (part: string, more = {}) => { let n = 0; for (let t = 101; t < 170; t++) { const a = at(part, t - 1), b = at(part, t); Object.assign(a.moment!, more); Object.assign(b.moment!, more); n += cues(a, b, 'alex').filter((c) => c.name === 'heartbeat').length; } return n; };
  assert.equal(hearts('what'), 0, 'a choice waits');
  assert.ok(hearts('what', { picked: 0 }) >= 3, 'chosen: its own again');
});
