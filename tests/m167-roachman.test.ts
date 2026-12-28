// M-167: chase 9, the tall man made of cockroaches: which mistakes are death, and that he is where the scene needs him.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chase } from '../server/chase.ts';
import { createMan, newBody, stands } from '../shared/roachman/man.ts';
import * as THREE from 'three';
import { Room } from '../server/room.ts';
import type { Lock } from '../server/puzzles.ts';
import { Moments } from '../server/moments.ts';
import { cues } from '../shared/cues.ts';
import { STARTS } from '../shared/roachman/stage.ts';
import { ACTS } from '../shared/constants.ts';
import { FRONT_OPEN, landmarks, onStairs } from '../shared/level/apartment.ts';
import { containerById, frontPoint } from '../shared/level/items.ts';
import { redPoints } from '../shared/level/red.ts';
import { PADLOCK } from '../shared/level/stairs.ts';
import { through } from './burst.ts';

/** Plays it. `pick`: 0 LIGHT, 1 RUN, none: silent. `miss`: which of the three rings are missed. */
function play(pick: 0 | 1 | undefined, miss: readonly number[]) {
  const it = new Chase('roachman', 'alex', 0), parts: string[] = [];
  for (let now = 0; now < 1200; now++) {
    const v = it.view();
    if (parts.at(-1) !== v.part) parts.push(v.part);
    if (v.part === 'stands' && pick !== undefined && now === v.at + 20) it.act({ part: v.part, at: now, pick }, now);
    v.marks?.forEach((m, i) => { if (m.at === now && !miss.includes(i)) it.act({ part: v.part, at: now }, now); });
    if (it.tick(now, true)) break;
  }
  return { parts, won: it.view().end?.won, dead: it.dead };
}

test('M-167: both ways lead to the door, and the first miss is not death', () => {
  assert.deepEqual(play(0, []), { parts: ['run', 'stands', 'light', 'brush', 'out'], won: true, dead: false });
  assert.deepEqual(play(1, [1]), { parts: ['run', 'stands', 'through', 'brush', 'out'], won: true, dead: false });
});
test('M-167: the second one is', () => {
  assert.deepEqual(play(1, [0, 1]), { parts: ['run', 'stands', 'through', 'brush', 'taken'], won: false, dead: true });
  assert.deepEqual(play(undefined, [2]).parts.at(-1), 'taken');
});
test('M-167: he stands taller than a door is high, and every one of his cockroaches is drawn once', () => {
  const geometry = Array.from({ length: 16 }, () => new THREE.BufferGeometry()), man = createMan(400, geometry, new THREE.Material(), new THREE.Material()), body = newBody();
  stands(body, { x: 8, z: 9, yaw: Math.PI, t: 0 });
  man.update({ body, gathers: Infinity }, 1);
  const bugs = (man.group.children as THREE.InstancedMesh[]).slice(0, 16), at = new THREE.Matrix4(); let n = 0, top = 0;
  for (const mesh of bugs) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, at); n++; top = Math.max(top, at.elements[13]); assert.ok(at.elements.every(Number.isFinite)); }
  assert.equal(n, 400);
  assert.ok(top > 2.1 && top < 2.6, `${top}`);
});

// ── In a game: floor 3, after the padlock, on the way out ────────────────────────────────────────────────────────
type Inside = { sessions: Map<string, { character: string | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; carrying?: string }>; round: { temperature: number; elapsed: number }; closed: string[]; moment?: Chase;
  climb?: { floor: number; puzzle?: Lock; done?: number; tall?: true }; red: { thermostat: string; found: string[] }; sebi: { coming: number }; moments: Moments; leave(s: unknown, creak: boolean): void; arrive(floor: number): void };
/** Three of them on floor 3, the padlock open, alex before the cupboard, the others in the living room. */
function opened() {
  const room = new Room('TALL'), names = ['alex', 'rada', 'marica'];
  room.story = ['roachman'];
  names.forEach((c, i) => { room.join('p' + i, 'TALL'); room.pick('p' + i, c); });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside, who = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.round.temperature = ACTS.horror; room.tick();
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  who('alex').carrying = 'thermostat'; who('alex').pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(who('alex'), false);
  through(room);
  for (let f = 1; f <= 3; f++) inside.arrive(f);
  inside.sebi.coming = 1e6;
  const run = (ticks: number, z = 0) => { for (let i = 0; i < ticks; i++) { names.forEach((_, k) => room.input('p' + k, { x: 0, z: k ? 0 : z, yaw: who(names[k]).pose.yaw })); room.tick(); } };
  // (A minute after the power cut.)
  run(62 * 20);
  const front = frontPoint(containerById(PADLOCK)!);
  who('rada').pose = { ...landmarks.patrol.living, yaw: 0 }; who('marica').pose = { ...landmarks.patrol.living, yaw: 0 };
  who('alex').pose = { x: front.x + .3, z: front.z, yaw: Math.PI / 2 };
  inside.moments = new Moments();
  room.unlock('p0', inside.climb!.puzzle!.code);
  assert.notEqual(inside.climb!.done, undefined);
  /** The scene to its end; `miss`: every ring. */
  const play = (miss: boolean) => { const parts = new Set<string>(); for (let i = 0; i < 1500 && inside.moment; i++) { const v = inside.moment.view(), now = inside.round.elapsed; if (v.part === 'stands' && now === v.at + 10) room.chaseAct('p1', { part: v.part, at: now, pick: 1 }); if (v.part === 'stands' && now === v.at + 20) room.chaseAct('p0', { part: v.part, at: now, pick: 0 }); if (!miss) for (const m of v.marks ?? []) if (m.at === now) room.chaseAct('p0', { part: v.part, at: now }); parts.add(v.part); run(1); } return parts; };
  const chase = () => inside.moment?.view();
  return { room, inside, who, run, play, chase };
}
const toDoor = { x: 8, z: 8, yaw: Math.PI };
test('M-167: he comes for the first one who heads out, once, and lets the winner out on the landing', () => {
  const t = opened();
  t.run(STARTS.after + 5);
  assert.equal(t.chase(), undefined, 'nobody leaves yet');
  t.who('alex').pose = { ...toDoor };
  t.run(2, 1);
  assert.equal(t.chase()?.id, 'roachman');
  assert.equal(t.chase()?.who, 'alex');
  assert.ok(!t.inside.closed.includes(FRONT_OPEN), 'the front door is shut in it');
  const parts = t.play(false);
  assert.ok(parts.has('light') && !parts.has('through'), 'only the chased one chooses');
  assert.ok(!t.who('alex').ghost && onStairs(t.who('alex').pose));
  assert.ok(t.inside.closed.includes(FRONT_OPEN), 'the others can follow');
  assert.equal(t.room.snapshot().sebi?.state, 'Stairs', 'Sebi is still out of the flat');
  t.inside.moments = new Moments();
  t.who('rada').pose = { ...toDoor }; t.who('alex').pose = { ...toDoor };
  t.run(3, 1);
  assert.equal(t.chase(), undefined, 'once');
});
test('M-167: caught, they are dead there, and the door is open for the others', () => {
  const t = opened();
  t.run(STARTS.after + 5);
  t.who('alex').pose = { ...toDoor };
  t.run(2, 1);
  t.play(true);
  assert.equal(t.who('alex').ghost, true);
  assert.ok(t.inside.closed.includes(FRONT_OPEN));
});
test('M-167: soon after another scare only whoever is at the door already meets him', () => {
  const t = opened();
  t.inside.moments.note(t.inside.round.elapsed - STARTS.apart, 'scare');
  t.run(STARTS.after + 5);
  t.who('alex').pose = { ...toDoor };
  t.run(2, 1);
  assert.equal(t.chase(), undefined);
  t.who('alex').pose = { ...toDoor, z: 9.4 };
  t.run(2, 1);
  assert.equal(t.chase()?.id, 'roachman');
});
test('M-167: while the scene waits for a phone that is gone, no sound plays again', () => {
  const t = opened();
  t.run(STARTS.after + 5);
  t.who('alex').pose = { ...toDoor };
  t.run(48, 1);
  t.room.disconnect('p0');
  let heard = 0, before = t.room.snapshot();
  for (let i = 0; i < 40; i++) { t.room.tick(); const now = t.room.snapshot(); heard += cues(before, now).filter((c) => c.name === 'footstep' || c.name === 'bugRustle').length; before = now; }
  assert.ok(t.chase(), 'it waits');
  assert.equal(heard, 0);
});
