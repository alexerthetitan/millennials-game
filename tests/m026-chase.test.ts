import assert from 'node:assert/strict';
import test from 'node:test';
import { CHASE, chaseEdge, chaseLevel } from '../shared/chase.ts';
import type { Snapshot } from '../shared/protocol.ts';

// M-026 step 6: who hears the chase layer, and how loud.
function state(sebi: Record<string, unknown>, players: Record<string, unknown>[] = [
  { character: 'alex', connected: true, x: 6, z: 8 }, { character: 'rada', connected: true, x: 11, z: 2.5 }]): Snapshot {
  return { phase: 'playing', players, sebi: { x: 6, z: 9.5, yaw: 0, seen: [], state: 'Routine', cycle: { phase: 'calm', left: 50 }, ...sebi } } as unknown as Snapshot;
}

test('calm: nobody hears it', () => {
  assert.equal(chaseLevel(state({ seen: ['alex'] }), 'alex'), 0);
  assert.equal(chaseLevel(state({ seen: ['alex'] })), 0);
});

test('a hunt that sees you: loud up close, quieter far, never under the floor', () => {
  const near = chaseLevel(state({ state: 'Hunt', cycle: { phase: 'hunt', left: 20 }, seen: ['alex'] }), 'alex');
  assert.equal(near, 1);
  const far = chaseLevel(state({ state: 'Hunt', cycle: { phase: 'hunt', left: 20 }, seen: ['rada'] }), 'rada');
  assert.ok(far >= CHASE.floor && far < near, `far ${far}`);
  assert.equal(chaseLevel(state({ state: 'Hunt', cycle: { phase: 'hunt', left: 20 }, seen: ['alex'] }), 'rada'), 0, 'not rada');
});

test('M-116: a hunt heading for your room, unseen: no music tells you; the TV has it', () => {
  const coming = state({ state: 'Hunt', cycle: { phase: 'hunt', left: 20 }, heading: 'living' });
  assert.equal(chaseLevel(coming, 'rada'), 0);
  assert.ok(chaseLevel(coming) > 0);
});

test('a chase of you in any phase; not once he holds your ear', () => {
  assert.ok(chaseLevel(state({ state: 'EjectPlayer', target: 'rada' }), 'rada') > 0);
  assert.equal(chaseLevel(state({ state: 'EjectPlayer', target: 'rada' }, [{ character: 'rada', connected: true, x: 6, z: 8, held: 'ear' }]), 'rada'), 0);
});

test('the TV: quieter, whenever someone is in danger', () => {
  const tv = chaseLevel(state({ state: 'EjectPlayer', target: 'alex' }));
  assert.equal(tv, CHASE.tv);
  assert.equal(chaseLevel({ ...state({ state: 'EjectPlayer', target: 'alex' }), phase: 'won' } as Snapshot), 0);
});

test('reviewer fixes: the check of a hunt keeps it for whoever he has seen; the sweater and the red room do not hear it', () => {
  assert.ok(chaseLevel(state({ state: 'Check', cycle: { phase: 'hunt', left: 20 }, seen: ['rada'] }), 'rada') > 0);
  assert.equal(chaseLevel(state({ state: 'Hunt', cycle: { phase: 'hunt', left: 20 }, seen: ['alex'] },
    [{ character: 'alex', connected: true, x: 6, z: 8, sweater: true }]), 'alex'), 0);
});

test('M-090: the red edge: only for whoever he has seen, faster up close, soft before 16 °C, gone when he gives up', () => {
  const hunt = { state: 'Hunt', cycle: { phase: 'hunt', left: 20 } }, horror = (s: Snapshot) => ({ ...s, act: 3 }) as Snapshot;
  const near = chaseEdge(horror(state({ ...hunt, seen: ['alex'] })), 'alex'), far = chaseEdge(horror(state({ ...hunt, seen: ['rada'] })), 'rada');
  assert.equal(near.strength, 1);
  assert.ok(near.beat > far.beat && near.beat < 3);
  assert.equal(chaseEdge(state({ ...hunt, seen: ['alex'] }), 'alex').strength, CHASE.soft);
  assert.equal(chaseEdge(horror(state({ ...hunt, heading: 'living' })), 'rada').strength, 0, 'he only heads for the room');
  assert.equal(chaseEdge(horror(state({ seen: ['alex'] })), 'alex').strength, 0);
});
