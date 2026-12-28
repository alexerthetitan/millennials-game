// M-177: the first picture after a cut: the players stand as they do now, not as they were last drawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPlayerActor, type PlayerSight } from '../shared/players/actor.ts';
import type { PlayerRig } from '../shared/players/rig.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { swings } from '../shared/vermin/scene.ts';

test('nobody saw them: they keep still, but not in the first frame from another camera', async () => {
  let posed = 0;
  const rig = { root: new THREE.Group(), drawn: false, update() { posed++; }, light: { at() {} }, paint() {}, dispose() {} } as unknown as PlayerRig;
  const actor = createPlayerActor('alex', new THREE.Group(), [], () => Promise.resolve(rig), () => {});
  await actor.loaded;
  const player = { character: 'alex', connected: true, x: 0, z: 0, yaw: 0 } as Player, state = { phase: 'playing', players: [player], act: 2, closed: [], dark: [] } as unknown as Snapshot;
  const sight: PlayerSight = { at: { x: 0, z: 0, yaw: 0 }, dark: false, near: 1, glow: 0 };
  let now = 0;
  const frame = () => { const before = posed; actor.update(player, state, sight, now += 1000 / 60); return posed - before; };
  assert.equal(frame(), 1, 'the first of all');
  assert.equal(frame(), 0);
  assert.equal(frame(), 0);
  actor.cut();
  assert.equal(frame(), 1, 'the cut');
  assert.equal(frame(), 0, 'and only that one');
});

test("after Alex's close-up his head takes a quarter of a second to come round, and never goes back", () => {
  let last = -1;
  for (let t = 0; t < 3; t += 1 / 120) { const at = swings(t); assert.ok(at > last && at <= t + 1e-9, `${t}`); last = at; }
  assert.ok(swings(1.03 + .25) < 1.13);
  assert.equal(swings(1), 1);
  assert.equal(swings(2.5), 2.5);
});
