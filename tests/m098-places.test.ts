// M-098: what happens in one place is heard near it, not in the whole flat.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cues } from '../shared/cues.ts';
import { doorHeard, DOORSTEP, heardAtDoor } from '../shared/granny/door.ts';
import { RED, rooms } from '../shared/level/apartment.ts';
import type { Snapshot } from '../shared/protocol.ts';

const at = (id: string) => { const a = rooms.find((r) => r.id === id)!.areas.at(-1)!; return { x: a.x + a.w / 2, z: a.z + a.d / 2 }; };
const snap = (who: { x: number; z: number }, extra: Partial<Snapshot> = {}, tick = 101) => ({ phase: 'playing', temperature: 5, heating: false, act: 1, holdTicks: 0, cleared: false, tick,
  players: [{ character: 'alex', connected: true, yaw: 0, ...who }], closed: [], dark: [], windows: [], clothes: [], water: [], ...extra }) as unknown as Snapshot;
const loud = (name: string, who: { x: number; z: number }, extra: Partial<Snapshot>, me: 'alex' | undefined = 'alex') =>
  cues(snap(who, {}, 100), snap(who, extra), me).find((c) => c.name === name)?.volume ?? 0;

test('Proprietara at the door: clear beside it, dull next door, nothing in the far rooms', () => {
  assert.equal(heardAtDoor({ x: DOORSTEP.x, z: DOORSTEP.z - 1.2 }).level, 1);
  for (const id of ['sebi', 'living']) assert.ok(heardAtDoor(at(id)).level < .15, `${id} ${heardAtDoor(at(id)).level}`);
  for (const id of ['andrei', 'gaming', 'bath2', 'kitchen']) { const { level, top } = heardAtDoor(at(id)); assert.ok(level < .4 && top < 1000, `${id} ${level}`); }
  assert.equal(heardAtDoor({ x: RED.dx + 3, z: 6 }).level, 0, 'behind the red door');
});

test('the TV has it as the nearest player does, lower; silent with nobody near', () => {
  assert.ok(doorHeard(snap(at('sebi'))).level < .08);
  assert.ok(doorHeard(snap({ x: DOORSTEP.x, z: DOORSTEP.z - 1.2 })).level === .5);
});

test('a window, a tap, a knock on a radiator: loud in their room, low or silent across the flat', () => {
  for (const [name, extra] of [['windowOpen', { windows: ['kitchen'] }], ['radiatorKnock', { knock: { room: 'kitchen', tick: 101 } }]] as const) {
    assert.ok(loud(name, at('kitchen'), extra as Partial<Snapshot>) > .5, name);
    assert.ok(loud(name, at('sebi'), extra as Partial<Snapshot>) < .15, name);
  }
  assert.ok(loud('waterRun', at('bath'), { water: ['bathSink'] }) > .5);
  assert.ok(loud('waterRun', at('gaming'), { water: ['bathSink'] }) < .3);
  const talk = { visit: { phase: 'talk', since: 101 } } as Partial<Snapshot>;
  assert.ok(loud('redDoorCreak', at('sebi'), talk) < .2 && loud('redDoorCreak', { x: DOORSTEP.x, z: DOORSTEP.z - 1.5 }, talk) > .5);
});
