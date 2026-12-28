import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { TONE } from '../shared/level/look.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { smoothNormals } from '../client/outline.ts';
import { walls } from '../shared/level/apartment.ts';
import { PERSON_REACH, personInView } from '../shared/level/motion.ts';
import { createPlayerActor } from '../shared/players/actor.ts';
import { PLAYER_MODELS } from '../shared/players/models.ts';
import { chooseGait, createMoves, doing, isJump, pace, POOLS, RUN_FROM, SCALE, stride, type Gait, type Mood, FOLD } from '../shared/players/moves.ts';
import type { PlayerRig } from '../shared/players/rig.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';

// M-038: the players' models: which file, which gait, which gesture, and the capsule when a model is missing.
const LENGTHS = { Idle01: 2.2, Idle02: 2.2, IdleF01: 2.2, MxPoint1: 2.3, MxArgue1: 17.3, MxNo: 1.5, MxShrug: 1.7, MxDisappointed: 3.5, IdleArms: 2.5 };
const player = (more: Partial<Player> = {}): Player => ({ character: 'alex', connected: true, x: 0, z: 0, yaw: 0, ...more });
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('M-038: every player has a small file for the TV and for the phones', () => {
  for (const id of CHARACTERS) for (const [profile, limit] of [['tv', 9], ['phone', 4.5]] as const) {
    const file = fileURLToPath(PLAYER_MODELS[id][profile]);
    assert.ok(existsSync(file), `${profile} ${id}`);
    assert.ok(statSync(file).size <= limit * 1e6, `${profile} ${id} under ${limit} MB`);
  }
});

test('M-038: walk, run near full speed, turn on the spot, and no flicker between them', () => {
  assert.equal(chooseGait(0, 0, 'Idle'), 'Idle');
  assert.equal(chooseGait(1.2, 0, 'Idle'), 'Walk');
  assert.equal(chooseGait(2, 0, 'Walk'), 'Run');
  assert.equal(chooseGait(2, 0, 'Walk', true), 'Walk', 'nobody runs backwards');
  assert.equal(chooseGait(0, 2, 'Idle'), 'TurnLeft');
  assert.equal(chooseGait(0, -2, 'Idle'), 'TurnRight');
  assert.equal(chooseGait(1.4, 0, 'Run'), 'Walk', 'the thermostat slows a runner to a walk');
  // A speed that trembles around the border keeps the gait it has.
  for (const start of ['Walk', 'Run'] as Gait[]) {
    let gait = start;
    for (let i = 0; i < 40; i++) gait = chooseGait(RUN_FROM + (i % 2 ? .08 : -.08), 0, gait);
    assert.equal(gait, start);
  }
});

test('M-038: the clip is never slowed or sped up past the limits, and the feet cover the ground', () => {
  for (const [from, strides] of [[.3, [[.25, .5], [.45, .95], [.65, 1.5], [1, 2.3]]], [1.5, [[.25, 1.1], [.45, 2.1], [.65, 3.1], [1, 4.7]]]] as const) {
    let last = 0;
    for (let v: number = from; v <= 3; v += .05) {
      const { scale, share } = pace(strides, v);
      assert.ok(scale >= SCALE.min && scale <= SCALE.max && share > 0 && share <= 1);
      // The clip's ground speed at this share, by the same table, times its time scale.
      const i = strides.findIndex(([s]) => s >= share), [s1, v1] = strides[i], [s0, v0] = i ? strides[i - 1] : [0, 0];
      const ground = scale * (v0 + (v1 - v0) * (share - s0) / (s1 - s0));
      assert.ok(Math.abs(ground - v) < .03, `${v} m/s: the feet do ${ground}`);
      assert.ok(scale * share >= last - 1e-9);
      last = scale * share;
    }
  }
});

test('M-038: a late snapshot is not a jump, a teleport is', () => {
  assert.equal(isJump(.1, 0, 1 / 60), false);
  assert.equal(isJump(.8, 0, .3), false);
  assert.equal(isJump(3, 1, 1 / 60), true);
});

test('M-038: sideways turns the hips, backwards walks the legs backwards', () => {
  assert.deepEqual(stride(0, false), { back: false, hips: 0 });
  assert.ok(Math.abs(stride(Math.PI / 2, false).hips - Math.PI / 2) < 1e-9);
  assert.equal(stride(Math.PI, false).back, true);
  assert.ok(Math.abs(stride(Math.PI, false).hips) < 1e-9);
  // Exactly sideways never flips between the two.
  assert.equal(stride(1.75, false).back, false);
  assert.equal(stride(1.75, true).back, true);
});

test('M-038: gestures come from their pool, never the same twice in a row', () => {
  for (const mood of ['calm', 'vote', 'lecture'] as const) for (let seed = 1; seed < 12; seed++) {
    const moves = createMoves(LENGTHS, seeded(seed * 991)), seen: string[] = [];
    let last: string | undefined, at = -1;
    for (let t = 0; t < 240; t += .1) {
      const move = moves.update(t, mood, true);
      if (move && move.start !== at) {
        at = move.start;
        assert.ok(POOLS[mood].clips.includes(move.clip));
        assert.notEqual(move.clip, last);
        assert.ok(move.from >= 0 && move.from + move.end - move.start <= LENGTHS[move.clip as keyof typeof LENGTHS] * (move.clip.startsWith('Idle') ? 2 : 1) + 1e-6);
        seen.push(last = move.clip);
      }
    }
    assert.ok(new Set(seen).size === POOLS[mood].clips.length, `${mood}: ${seen}`);
  }
});

test('M-038: walking ends a gesture at once, and busy hands make none', () => {
  const moves = createMoves(LENGTHS, seeded(5));
  let t = 0;
  while (!moves.update(t, 'vote', true)) t += .05;
  assert.equal(moves.update(t + .02, 'vote', false), undefined);
  assert.equal(moves.update(t + .04, 'vote', true), undefined, 'not straight back into it');
  for (let i = 0; i < 400; i++) assert.equal(moves.update(t + i / 10, 'still', true), undefined);
});

test('M-038: what the snapshot says a player does', () => {
  const vote = { left: 3 } as Snapshot['vote'], mood = (p: Partial<Player>, v?: Snapshot['vote']): Mood => doing(player(p), { vote: v, phase: 'playing', tick: 0, act: 1 }).mood;
  assert.equal(mood({}), 'calm');
  assert.equal(mood({}, vote), 'vote');
  assert.equal(mood({}, { ...vote!, left: 0, result: 'alex' }), 'calm');
  assert.equal(mood({ held: 'lecture' }, vote), 'lecture');
  for (const busy of [{ held: 'ear' }, { carrying: 'thermostat' }, { valve: .2 }, { exiting: .2 }, { connected: false }] as Partial<Player>[]) assert.equal(mood(busy, vote), 'still');
  const state = { phase: 'playing' } as Snapshot;
  assert.equal(doing(player({ valve: 0 }), state).reach, false);
  assert.equal(doing(player({ held: 'lecture' }), state).base, 'Idle02');
});

test('M-038: a model that does not load leaves that player the capsule', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const group = new THREE.Group(), capsule = new THREE.Mesh();
    group.add(capsule);
    const actor = createPlayerActor('klax', group, [capsule], () => Promise.reject(new Error('404')), () => assert.fail('no model'), []);
    await actor.loaded;
    actor.update(player(), { phase: 'playing' } as Snapshot, { at: player(), dark: false, near: 1, glow: 0 }, 16);
    assert.equal(actor.rig, undefined);
    assert.equal(capsule.visible, true);
    assert.equal(group.children.length, 1);
    actor.dispose();
    // A round left while the model was loading: it is freed, not shown.
    let freed = 0;
    const late = createPlayerActor('rada', group, [capsule], () => Promise.resolve({ dispose() { freed++; } } as unknown as PlayerRig), () => assert.fail('the round is over'));
    late.dispose();
    await late.loaded;
    assert.equal(freed, 1);
    assert.equal(capsule.visible, true);
  } finally { console.warn = warn; }
});

test('M-038: a model that loads replaces its capsule, whatever happened to the others', async () => {
  const warn = console.warn, warned: unknown[] = [];
  console.warn = (...what) => warned.push(what);
  // The contact shadow is painted on a canvas.
  const page = globalThis as { document?: unknown }, was = page.document;
  page.document = { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  try {
    const parts = () => { const group = new THREE.Group(), capsule = new THREE.Mesh(); group.add(capsule); return { group, capsule }; };
    let freed = 0, came = 0, painted: unknown[] = [];
    const rig = { root: new THREE.Group(), drawn: true, update() {}, light: { at() {}, seen: { value: 1 } }, paint(...how: unknown[]) { painted = how; }, dispose() { freed++; } } as unknown as PlayerRig;
    const one = parts(), two = parts();
    const missing = createPlayerActor('klax', one.group, [one.capsule], () => Promise.reject(new Error('404')), () => assert.fail('no model'), []);
    const there = createPlayerActor('rada', two.group, [two.capsule], () => Promise.resolve(rig), () => { came++; });
    await Promise.all([missing.loaded, there.loaded]);
    assert.deepEqual([one.capsule.visible, two.capsule.visible, came, warned.length], [true, false, 1, 1]);
    assert.ok(two.group.children.includes(rig.root) && two.group.children.length === 3, 'the model and its contact shadow');
    there.update(player({ character: 'rada' }), { phase: 'playing' } as Snapshot, { at: player(), dark: true, near: 1, glow: .12 }, 16);
    // Acts 1 and 2: the measured light of a dark room is dark already, a phone lifts them a little (M-040 B2).
    assert.deepEqual(painted, [1, .012, undefined]);
    const look = TONE.value;
    TONE.value = 0;
    try { there.update(player({ character: 'rada' }), { phase: 'playing' } as Snapshot, { at: player(), dark: true, near: 1, glow: .12 }, 32); }
    finally { TONE.value = look; }
    assert.deepEqual(painted, [.45, .12, undefined], 'act 3 and ?look=old');
    there.dispose();
    assert.deepEqual([freed, there.rig], [1, undefined]);
    missing.dispose();
  } finally { console.warn = warn; page.document = was; }
});

test('M-038: the outlined player is within a step, in front, the straightest one, and never behind a wall', () => {
  const me = { x: 9.5, z: 3.3 }, east = -Math.PI / 2;
  const at = (name: string, x: number, z: number) => ({ name, x, z });
  assert.equal(personInView(me, east, [at('ahead', 10.3, 3.3)])?.name, 'ahead');
  assert.equal(personInView(me, east, [at('far', me.x + PERSON_REACH + .05, 3.3)]), undefined);
  assert.equal(personInView(me, east, [at('behind', 8.9, 3.3)]), undefined);
  assert.equal(personInView(me, east, [at('side', 10, 3.7), at('ahead', 10.3, 3.35)])?.name, 'ahead');
  // The living room's south wall, away from its door: 40 cm on either side of it.
  const wall = walls.find((w) => w.w > 1.5 && w.d < .4)!;
  const x = wall.x + wall.w / 2, near = { x, z: wall.z - .2 }, south = Math.PI;
  assert.equal(personInView(near, south, [at('beyond', x, wall.z + wall.d + .2)]), undefined);
  const open = wall.d + .4;
  assert.equal(personInView(me, east, [at('as far, no wall', me.x + open, me.z)])?.name, 'as far, no wall');
});

test('M-038, M-071: the outline of a model has one normal per place, beside the model\'s own', () => {
  const box = new THREE.BoxGeometry(1, 1, 1), own = box.getAttribute('normal').clone();
  smoothNormals(box);
  const at = box.getAttribute('position'), normal = box.getAttribute('hullNormal');
  assert.deepEqual(box.getAttribute('normal').array, own.array);
  for (let i = 0; i < at.count; i++) for (const axis of ['getX', 'getY', 'getZ'] as const) {
    // A cube's corner: the three faces' normals averaged point out along the diagonal.
    assert.ok(Math.abs(normal[axis](i) - Math.sign(at[axis](i)) / Math.sqrt(3)) < .01);
  }
});

test('M-138: the arms fold and unfold inside the clip, which does not start over meanwhile', () => {
  for (const dice of [0, .5, .999]) {
    // (Only the folded arms are there to choose.)
    const moves = createMoves({ Idle01: 2.2, IdleArms: LENGTHS.IdleArms }, () => dice);
    let move;
    for (let t = 0; t < 5 && !move; t += 1 / 30) move = moves.update(t, 'vote', true);
    assert.equal(move?.clip, 'IdleArms');
    assert.ok(move.from + move.end - move.start + FOLD <= LENGTHS.IdleArms + 1e-9);
    assert.ok(move.end - move.start > 2 * FOLD, 'and they stay folded for a while');
  }
});

test('M-138: the players neither argue like a plank nor put an arm into their clothes', () => {
  for (const [mood, { clips }] of Object.entries(POOLS)) for (const clip of ['MxArgue1', 'MxNo']) assert.ok(!clips.includes(clip), `${mood}: ${clip}`);
});
