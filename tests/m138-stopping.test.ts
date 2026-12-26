// M-138: a walk that ends goes over into the stance as it was going: no foot turns back or jumps in one frame.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOVE_FILES } from '../shared/characters/moves.ts';
import { createPlayerActor } from '../shared/players/actor.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { createRig } from '../shared/players/rig.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { load } from './model-file.ts';

// (The shadow under them is painted on a canvas.)
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }) }) };
const FPS = 30, SPEED = 1.2;
for (const who of ['klax', 'alex', 'rada', 'marica'] as const) test(`M-138: ${who} comes to a stop without a jolt in the feet`, async (t) => {
  const { scene, animations } = await load(PLAYER_MODELS[who].phone), rig = createRig(who, scene, animations, (await load(MOVE_FILES[who])).animations);
  const group = new THREE.Group(), actor = createPlayerActor(who, group, [], async () => rig, () => {});
  await actor.loaded;
  const feet = ['LeftFoot', 'RightFoot'].map((name) => rig.root.getObjectByName(name)!), player = { id: 'one', character: who, items: [], connected: true } as unknown as Player;
  const state = { players: [player], items: {}, sebi: {}, tick: 0 } as unknown as Snapshot;
  let now = 1e6, z = 0;
  t.mock.method(performance, 'now', () => now);
  const worst = { shake: 0, jump: 0 };
  // Forwards and backwards, stopped at any moment of the stride.
  for (const way of [1, -1]) for (let steps = 20; steps < 44; steps += 3) {
    const seen: THREE.Vector3[][] = [];
    for (let i = 0; i < steps + 60; i++) {
      now += 1000 / FPS;
      if (i >= 20 && i < 20 + steps) z -= way * SPEED / FPS;
      group.position.z = z;
      actor.update(player, state, { at: { x: 0, z, yaw: 0 }, dark: false, near: 1, glow: 0 }, now);
      group.updateMatrixWorld(true);
      for (const mesh of rig.meshes) mesh.onBeforeRender(...[] as unknown as Parameters<typeof mesh.onBeforeRender>);
      seen.push(feet.map((foot) => foot.getWorldPosition(new THREE.Vector3())));
    }
    for (let i = 20 + steps; i < seen.length - 1; i++) for (const k of [0, 1]) {
      const [before, go, back] = [-2, -1, 0].map((j) => seen[i + j + 1][k].clone().sub(seen[i + j][k]));
      if (go.dot(back) < 0) worst.shake = Math.max(worst.shake, Math.min(go.length(), back.length()));
      if (go.length() > 3.5 * Math.max(before.length(), back.length(), .004)) worst.jump = Math.max(worst.jump, go.length());
    }
  }
  t.diagnostic(JSON.stringify(worst));
  assert.ok(worst.shake < .03, `to and fro ${worst.shake}`);
  assert.ok(worst.jump < .05, `jumps ${worst.jump}`);
});
