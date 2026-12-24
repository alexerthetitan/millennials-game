// M-096: a message from Andrei's laptop brings Proprietara to the front door, once, and only while Sebi has nothing better to do.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { Visit } from '../server/visit.ts';
import { HZ, VISIT, type Act } from '../shared/constants.ts';
import { DOOR_TALK } from '../shared/granny/door.ts';
import { useLayout } from '../shared/level/layout.ts';
import type { Player } from '../shared/protocol.ts';
import { world } from './places.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

function setup() {
  const round = new ThermalRound(), sebi = new Sebi(0, { random: seeded(7) }), visit = new Visit();
  const alex = { character: 'alex', connected: true, x: 7.4, z: 8.6, yaw: 0 } as Player;
  const w = world({ round, closed: [], dark: [], players: [alex] });
  const here = sebi as unknown as { cycle: string; cycleLeft: number; state: string; path: unknown[]; pause: number };
  const step = () => { round.tick(); visit.tick(round.elapsed, round.act, sebi); sebi.tick(w); return sebi.snapshot(); };
  const until = (ok: () => boolean, seconds: number) => { for (let i = 0; i < seconds * HZ; i++) { step(); if (ok()) return i / HZ; } throw new Error(`not in ${seconds} s: ${visit.view?.phase} ${here.state}`); };
  for (let i = 0; i < 2 * HZ; i++) step();
  Object.assign(here, { cycle: 'calm', cycleLeft: 100 * HZ });
  return { round, sebi, visit, here, step, until, alex };
}

test('he opens, all eight lines are said in turn, nobody is caught, and then the laptop is broken', () => {
  const t = setup(), said: string[] = [];
  t.visit.send(t.round.elapsed);
  t.until(() => t.visit.view?.phase === 'knock', 60);
  t.until(() => t.visit.view?.phase === 'talk', 30);
  const left = t.here.cycleLeft;
  assert.deepEqual([t.here.state, t.sebi.stun(HZ), t.sebi.offerTea(t.round.elapsed), t.sebi.approachable], ['Visitor', false, false, false], 'nothing takes him from her');
  const long = t.until(() => {
    for (const id of [t.visit.view?.line?.id, t.sebi.snapshot().say?.id]) if (id && DOOR_TALK.some((l) => l.id === id) && !said.includes(id)) said.push(id);
    assert.equal(t.sebi.takeCaught().length, 0);
    return t.visit.view?.phase === 'bye';
  }, 45);
  assert.deepEqual(said, DOOR_TALK.map((l) => l.id));
  assert.ok(long > 26 && long < 34, `${long} s`);
  assert.ok(!t.visit.broken);
  assert.equal(t.here.cycleLeft, left, 'the next hunt has waited');
  t.until(() => t.visit.broken, 3);
  assert.equal(t.visit.view, undefined);
  assert.notEqual(t.here.state, 'Visitor');
  t.visit.send(t.round.elapsed);
  for (let i = 0; i < 20 * HZ; i++) t.step();
  assert.equal(t.visit.view, undefined, 'once a round');
});

test('not in the middle of a hunt', () => {
  const t = setup();
  Object.assign(t.here, { cycle: 'hunt', cycleLeft: 1e6, state: 'Hunt', path: [], pause: 1e6 });
  t.alex.connected = false;
  t.visit.send(t.round.elapsed);
  for (let i = 0; i < 30 * HZ; i++) t.step();
  assert.equal(t.visit.view, undefined);
});

test('16 °C: mid-talk the door slams and the laptop breaks; not come yet, she never comes', () => {
  const t = setup();
  t.visit.send(t.round.elapsed);
  t.until(() => t.visit.view?.phase === 'talk', 90);
  let now = t.round.elapsed;
  t.visit.tick(++now, 3, t.sebi);
  assert.equal(t.visit.view?.phase, 'slam');
  assert.ok(t.visit.broken);
  for (let i = 0; i <= VISIT.slamTicks; i++) t.visit.tick(++now, 3, t.sebi);
  assert.equal(t.visit.view, undefined);
  const early = new Visit();
  early.send(0);
  for (let i = 1; i < 30 * HZ; i++) early.tick(i, (i < 5 ? 1 : 3) as Act, t.sebi);
  assert.ok(!early.view && !early.broken);
});

test('his signs begin between her knock and his answer: she comes back later, nothing is lost', () => {
  const t = setup();
  t.visit.send(t.round.elapsed);
  t.until(() => t.visit.view?.phase === 'knock', 60);
  Object.assign(t.here, { cycle: 'signs', cycleLeft: 1e6, state: 'Signs', path: [] });
  t.alex.connected = false;
  for (let i = 0; i < 60 * HZ; i++) t.step();
  assert.ok(!t.visit.view && !t.visit.broken);
  Object.assign(t.here, { cycle: 'calm', cycleLeft: 100 * HZ, state: 'Routine' });
  t.until(() => t.visit.view?.phase === 'talk', 90);
});
