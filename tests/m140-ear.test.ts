// M-140: he takes them by the ear: wherever it happens the ear is in his hand; once a round on the whole TV page; they cry out with the hand;
// on their own phone he stays where he stands and his hand comes past the face.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { places, takeEar } from '../server/grab.ts';
import { Room } from '../server/room.ts';
import { sees } from '../server/takes.ts';
import { CATCH_SLAP, CHARACTERS, HZ, type Character } from '../shared/constants.ts';
import { doors, roomAt, rooms, type RoomId } from '../shared/level/apartment.ts';
import { GRAB, hips } from '../shared/level/ear.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { shotOf } from '../shared/moment.ts';
import * as THREE from 'three';
import { createSides } from '../shared/sebi/sides.ts';
import type { SlapPose } from '../shared/players/slapping.ts';
import { createEarHold } from '../shared/players/earhold.ts';
import type { Catching } from '../shared/players/catching.ts';
import type { Intent, Snapshot } from '../shared/protocol.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
type Him = { pose: Intent; cycle: string; cycleLeft: number; state: string; path: unknown[]; pause: number; startChase(p: object, same: boolean): void; hit(who: Character): boolean };
type Inside = { sessions: Map<string, { character: Character; pose: Intent }>; sebi: Him; closed: string[]; round: { elapsed: number } };

/** Alex at `you`, Sebi beside them and after them. */
function chase(you: { x: number; z: number }, off: { x: number; z: number }) {
  const random = Math.random;
  Math.random = seeded(5);
  const room = new Room('EAR');
  (['alex', 'rada'] as const).forEach((c, i) => { room.join('p' + i, 'EAR'); room.pick('p' + i, c); });
  room.start();
  Math.random = random;
  const inside = room as unknown as Inside, alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  inside.closed.length = 0;
  const go = () => {
    alex.pose = { ...you, yaw: .4 };
    Object.assign(inside.sebi, { cycle: 'hunt', cycleLeft: 60 * HZ, path: [], pause: 10 * HZ, pose: { x: you.x + off.x, z: you.z + off.z, yaw: 0 } });
    inside.sebi.startChase({ character: 'alex', connected: true, ...alex.pose }, true);
  };
  const until = (done: (s: Snapshot) => boolean) => { for (let i = 0; i < 30 * HZ; i++) { room.tick(); const s = room.snapshot(); if (done(s)) return s; } throw new Error('never'); };
  go();
  return { room, inside, go, until };
}

test('M-140: in every room, for all four, there is a place where the ear is in his hand', () => {
  let all = 0, none = 0;
  const seen = new Set<RoomId>();
  for (const { id, areas } of rooms) for (const a of areas) for (let x = a.x + .2; x < a.x + a.w; x += .6) for (let z = a.z + .2; z < a.z + a.d; z += .6) for (const turn of [0, 1.6, 3.1, 4.7]) {
    const his = { x: x + Math.cos(turn) * .7, z: z + Math.sin(turn) * .7, yaw: 0 };
    if (roomAt({ x, z }) !== id || [.2, .35, .5, .7].some((k) => blocked({ x: x + Math.cos(turn) * k, z: z + Math.sin(turn) * k }, [])) || blocked({ x, z }, [])) continue;
    const who = CHARACTERS[all++ % 4], [best] = places(who, his, { x, z }, []);
    if (!best) { none++; continue; }
    seen.add(id);
    const to = hips(who, best, best.yaw, 1);
    assert.ok(!blocked(best, []) && !blocked(to, []));
    assert.ok(Math.hypot(best.x - his.x, best.z - his.z) < 1.01 && Math.hypot(to.x - x, to.z - z) < 1.1);
  }
  assert.ok(all > 100 && none <= all / 100, `${none} of ${all}`);
  for (const id of ['kitchen', 'bath', 'hall', 'living'] as const) assert.ok(seen.has(id), id);
});

test('M-140: the camera sees both faces and the hand; no film where it cannot', () => {
  // Living room, kitchen, hall, and the bathroom with its door open.
  for (const [x, z, dx, dz] of [[8.6, 2.4, .7, .1], [9.2, 6.4, .69, -.1], [5.9, 6.5, 0, .7], [5.6, 2.2, 0, .7]]) {
    const you = { x, z }, got = takeEar('alex', { x: x + dx, z: z + dz, yaw: Math.atan2(dx, dz) }, you, [], 100, true)!, { film } = got.view, { place } = got;
    assert.ok(film, `${x} ${z}`);
    const want = { room: film.room, closed: [], who: [] }, right = (r: number, b: number) => ({ x: place.x + Math.cos(place.yaw) * r + Math.sin(place.yaw) * b, z: place.z + Math.cos(place.yaw) * b - Math.sin(place.yaw) * r });
    const dots = [{ x: place.x, z: place.z, y: 1.6 }, { ...right(.76, .16), y: 1.41 }, { ...right(.51, .18), y: 1.36 }];
    assert.ok(dots.filter((dot) => !sees({ ...film.from }, dot, want)).length === 0, `${x} ${z}`);
    assert.ok(film.until - film.since >= 2 * HZ && film.until - film.since <= 3 * HZ);
  }
  assert.equal(takeEar('alex', { x: 9.3, z: 2.5, yaw: 0 }, { x: 8.6, z: 2.4 }, [], 100, false)!.view.film, undefined);
});

test('M-140: slap, hand, cry, his own line, walk; on the whole TV page the first time only, and never on a phone', () => {
  const t = chase({ x: 8.6, z: 2.4 }, { x: 1.2, z: .3 }), first = t.until((s) => !!s.sebi?.grab), grab = first.sebi!.grab!;
  assert.equal(first.players.find((p) => p.character === 'alex')!.held, 'ear');
  assert.ok(grab.film);
  assert.equal(shotOf(first, grab.film.since, false), undefined);
  assert.equal(shotOf(first, grab.film.since - 1, true), undefined);
  assert.equal(shotOf(first, grab.film.since, true)?.feed, 'living');
  assert.equal(shotOf(first, grab.film.until, true), undefined);
  let was = first.sebi!, cried: number | undefined, his: number | undefined, last = first;
  while (last.tick < grab.until) {
    t.room.tick();
    last = t.room.snapshot();
    const him = last.sebi!;
    assert.ok(Math.hypot(him.x - was.x, him.z - was.z) < .2, 'no jump');
    if (last.tick === grab.hand) assert.ok(Math.hypot(him.x - grab.x, him.z - grab.z) < 1e-6 && Math.abs(Math.sin(him.yaw - grab.yaw)) < 1e-6);
    if (last.tick > grab.hand && last.tick < grab.until) assert.deepEqual([him.x, him.z], [was.x, was.z], 'he stands and pulls');
    if (last.chats?.some((line) => line.by === 'alex')) cried ??= last.tick;
    if (him.say && him.say.tick > grab.hand) his ??= last.tick;
    was = him;
  }
  assert.ok(cried !== undefined && Math.abs(cried - grab.hand) <= 1, `${cried} ${grab.hand}`);
  assert.ok(his === undefined || his > cried!, 'he after them');
  t.until((s) => s.sebi!.state === 'Lecture');
  // The next one, in the same round.
  (t.inside.sebi as unknown as { lectured: Map<string, number> }).lectured.clear();
  Object.assign(t.inside.sebi, { state: 'Hunt', lecture: undefined, target: null });
  t.go();
  const again = t.until((s) => !!s.sebi?.grab && s.sebi.grab.since > grab.until).sebi!.grab!;
  assert.equal(again.film, undefined);
  assert.equal(again.until - again.hand, GRAB.holds);
});

test('M-140: the rolling pin ends it at once', () => {
  const t = chase({ x: 8.6, z: 2.4 }, { x: 1.2, z: .3 }), grab = t.until((s) => !!s.sebi?.grab).sebi!.grab!;
  t.until((s) => s.tick >= grab.hand + 3);
  assert.ok(t.inside.sebi.hit('alex'));
  t.room.tick();
  const s = t.room.snapshot();
  assert.equal(s.sebi!.grab === undefined || s.players.find((p) => p.character === 'alex')!.held === undefined, true);
  assert.equal(t.until((s) => !s.sebi?.grab).tick - s.tick <= 1, true, 'the TV is the wall again');
});

test('M-140: before their own eyes he stays where the slap has him, and the hand comes to their left ear', () => {
  const hold = createEarHold(() => []), since = 100, eye = { x: 0, y: 1.53, z: 0, yaw: 0 };
  const grab = { who: 'alex', since, hand: since + GRAB.reach, until: since + GRAB.reach + GRAB.holds, x: .5, z: -.9, yaw: 2 };
  const attack = { victim: 'alex', sebi: { clip: [], t: .8, weight: 1, x: .1, z: 0, turn: .2, whole: true } } as unknown as Catching;
  let was: { x: number; z: number } | undefined, most = 0;
  for (let ms = 0; ms < (GRAB.reach + GRAB.holds) * 50 + 2000; ms += 1000 / 60) {
    const tick = since + Math.floor(ms / 50), k = Math.min(1, ms / 50 / GRAB.reach), go = tick < grab.until;
    // The server has him on his way to the pair's place meanwhile.
    const sebi = { x: .5 * k, z: -.7 - .2 * k, yaw: Math.PI + (2 - Math.PI) * k, ...(go ? { grab } : {}) };
    const led = { victim: 'alex', sebi: { clip: [], t: .55, weight: 1, x: 0, z: 0, turn: 0, whole: true } } as unknown as Catching;
    const got = hold.update({ phase: 'playing', tick, sebi } as unknown as Snapshot, 5000 + ms, 'alex', eye, ms < 300 ? attack : undefined, led);
    const at = { x: sebi.x + (got?.sebi.x ?? 0), z: sebi.z + (got?.sebi.z ?? 0) };
    if (go) assert.ok(Math.hypot(at.x - .1, at.z + .7) < 1e-9, `${ms}`);
    if (was) most = Math.max(most, Math.hypot(at.x - was.x, at.z - was.z));
    was = at;
    if (tick === grab.hand + 4) {
      const { work } = got!.sebi, [x, y, z] = work!.hands.Right!.grasp!.at;
      assert.ok(work!.bare && work!.hands.Right!.held! > .99 && work!.holds.Right === 'Pinch');
      assert.ok(x < -.1 && x > -.2 && z < 0 && z > -.12 && Math.abs(y - 1.53) < .06, 'left of the eye, a little before it');
      assert.ok(hold.now!.pull > .99);
    }
  }
  assert.ok(most < .05, `${most}`);
  assert.equal(hold.now, undefined, 'let go of');
  assert.ok(CATCH_SLAP.ticks);
});

test('M-140: their view goes with him as he sets off, also on a page whose clock is a tick behind; after the rolling pin it does not, and the hand never jumps', () => {
  const since = 100, eye = { x: 0, y: 1.53, z: 0, yaw: 0 }, grab = { who: 'alex', since, hand: since + GRAB.reach, until: since + GRAB.reach + GRAB.holds, x: .5, z: -.9, yaw: 2 };
  const pose = { clip: [], t: .8, weight: 1, x: 0, z: 0, turn: 0, whole: true };
  const run = (gone: number, late: number, fades = false) => {
    const hold = createEarHold(() => []);
    let follows = 0, jump = 0, low = true, was: number | undefined;
    for (let ms = 0; ms < 4000; ms += 1000 / 60) {
      const real = since + Math.floor(ms / 50), after = (ms / 50 - (gone - since)) / 20;
      const led = fades && after > .3 ? undefined : { victim: 'alex', sebi: { ...pose, weight: fades ? 1 - Math.max(0, after / .3) : 1 } } as unknown as Catching;
      const state = { phase: 'playing', tick: real - late, players: [{ character: 'alex', ...(real < gone || !fades ? { held: 'ear' } : {}) }], sebi: { x: .5, z: -.9, yaw: 2, ...(real < gone ? { grab } : {}) } } as unknown as Snapshot;
      const pull = hold.update(state, 5000 + ms, 'alex', eye, ms < 300 ? { victim: 'alex', sebi: pose } as unknown as Catching : undefined, led), got = pull ?? hold.lower(state, 5000 + ms, 'alex', eye, led);
      if (pull) hold.lower(state, 5000 + ms, 'alex', eye, led);
      if (!fades && after > .5) { const { work } = got!.sebi, hand = work!.hands.Right!; low &&= work!.bare === true && work!.holds.Right === 'Pinch' && hand.held! > .99 && hand.grasp!.at[1] < eye.y - .6 && !!work!.mirrored && !work!.mirrored().hands.Right?.held && work!.mirrored().holds.Right === 'Pinch'; }
      follows = Math.max(follows, hold.now?.led ?? 0);
      // All the way round with him, and then the view is theirs again.
      if (!fades && after > .5 && after < .9) low &&= hold.now!.led > .99 && hold.now!.pull === 0;
      if (!fades && after > 1.5) low &&= hold.now === undefined;
      let it = got?.sebi as SlapPose | undefined; while (it && !it.work) it = it.over;
      const held = (it?.work?.hands.Right?.held ?? 0) * (it?.weight ?? 0);
      if (was !== undefined) jump = Math.max(jump, Math.abs(held - was));
      was = held;
    }
    return { follows, jump, low };
  };
  for (const late of [0, 1, 2]) { const { follows, jump, low } = run(grab.until, late); assert.ok(low, 'closed and under the eye as long as he leads, the view with him and then free'); assert.ok(follows > .9 && jump < .2, `${late}: ${follows} ${jump}`); }
  const pin = run(grab.hand + 6, 0, true);
  assert.ok(pin.follows === 0 && pin.jump < .25, `${pin.follows} ${pin.jump}`);
});

test('M-140: his arm stays back to them where the pair has no room for its clip, and lets go gently at Baia 2', () => {
  const hold = createEarHold(() => []), eye = { x: 0, y: 1.53, z: 0, yaw: 0 };
  let was = 0, most = 0, least = 1;
  for (let i = 0; i < 180; i++) {
    const weight = i < 60 ? 1 : i < 90 ? 0 : 1, state = { phase: 'playing', tick: i, players: [{ character: 'alex', held: 'ear' }], sebi: { x: .5, z: -.9, yaw: 2, state: i < 140 ? 'Lecture' : 'LockUp' } } as unknown as Snapshot;
    const { sebi } = hold.lower(state, 1000 + i * 1000 / 60, 'alex', eye, { victim: 'alex', sebi: { clip: [], t: .5, weight, x: 0, z: 0, turn: 0, whole: true } } as unknown as Catching)!, right = sebi.work?.hands.Right;
    const held = (right?.held ?? 0) * Math.min(1, (right?.share ?? 0) * sebi.weight), glass = sebi.work?.mirrored?.().hands.Right;
    if (i > 40 && i < 140) assert.ok(weight ? !glass!.held : glass!.held! > .99 && Math.hypot(glass!.grasp!.at[0], glass!.grasp!.at[2]) < .16 && glass!.grasp!.at[1] > 1.4, 'in a mirror: the clip, or on the ear');
    if (i > 40 && i < 140) least = Math.min(least, held);
    if (i) most = Math.max(most, Math.abs(held - was));
    was = held;
  }
  assert.ok(least > .99 && most < .12 && was === 0, `${least} ${most} ${was}`);
});

test('M-140: in a mirror his hand keeps the ear as he sets off, and nothing jumps into the walk, with room for its clip or without', () => {
  const since = 100, eye = { x: 0, y: 1.53, z: 0, yaw: 0 }, grab = { who: 'alex', since, hand: since + GRAB.reach, until: since + GRAB.reach + GRAB.holds, x: .5, z: -.9, yaw: 2 };
  const pose = { clip: [], t: .8, weight: 1, x: 0, z: 0, turn: 0, whole: true };
  for (const weight of [0, .3, 1]) {
    const hold = createEarHold(() => []); let was: { held: number; at: readonly number[] } | undefined, jump = 0, ear = true;
    for (let ms = 0; ms < 4000; ms += 1000 / 60) {
      const tick = since + Math.floor(ms / 50), state = { phase: 'playing', tick, players: [{ character: 'alex', held: 'ear' }], sebi: { x: .5, z: -.9, yaw: 2, ...(tick < grab.until ? { grab } : {}) } } as unknown as Snapshot;
      const led = { victim: 'alex', sebi: { ...pose, weight } } as unknown as Catching;
      const got = hold.update(state, 5000 + ms, 'alex', eye, ms < 300 ? { victim: 'alex', sebi: pose } as unknown as Catching : undefined, led) ?? hold.lower(state, 5000 + ms, 'alex', eye, led)!;
      let it: SlapPose | undefined = got.sebi; while (it && !it.work) it = it.over;
      const hand = (it!.work!.mirrored?.() ?? it!.work!).hands.Right, held = hand?.held ?? 0, at = hand?.grasp?.at ?? was!.at;
      if (was) jump = Math.max(jump, Math.abs(held - was.held), Math.hypot(...at.map((v, i) => v - was!.at[i])));
      if (tick >= grab.until && held) ear &&= at[1] > 1.45 && Math.hypot(at[0], at[2]) < .2;
      if (ms > 3800) ear &&= Math.abs(held - (weight === 1 ? 0 : 1)) < .01;
      was = { held, at };
    }
    assert.ok(ear && jump < .2, `${weight}: ${ear} ${jump}`);
  }
});

test('M-140: a mirror gets his arm as everybody has it, and the picture around it his own again', () => {
  const model = new THREE.Group(), arm = new THREE.Bone(), hand = new THREE.Bone(); arm.name = 'RightUpperArm'; hand.name = 'RightHand'; hand.position.y = 1; arm.add(hand); model.add(arm);
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); model.add(mesh); model.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([arm, hand]));
  const sides = createSides(model), turn = (a: number) => arm.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a), at = () => +mesh.skeleton.boneMatrices![1].toFixed(3);
  assert.equal(sides.show(), undefined);
  sides.pose(() => { turn(1); }); assert.ok(arm.quaternion.angleTo(new THREE.Quaternion()) < 1e-6, 'his own arm is not touched');
  turn(-.5); const back = sides.show()!;
  assert.equal(at(), +Math.sin(1).toFixed(3)); back(); assert.equal(at(), +Math.sin(-.5).toFixed(3)); assert.ok(Math.abs(arm.rotation.z + .5) < 1e-6);
  // Where the bones were a frame ago (WebGPU's smoothing asks): this eye's pose, not the mirror's.
  const moving = mesh.skeleton as unknown as { previousBoneMatrices: Float32Array }, before = +mesh.skeleton.boneMatrices![1].toFixed(3); moving.previousBoneMatrices = new Float32Array(32);
  turn(-.4); const again = sides.show()!; assert.equal(sides.show(), undefined); again(); assert.equal(+moving.previousBoneMatrices[1].toFixed(3), before); assert.equal(at(), +Math.sin(-.4).toFixed(3));
  sides.pose(); assert.equal(sides.show(), undefined);
});

test('M-140: his line comes after theirs at every catch; with no phone there is no cry, and he finishes his sentence', () => {
  const t = chase({ x: 8.6, z: 2.4 }, { x: 1.2, z: .3 }), him = t.inside.sebi as unknown as { filmed: boolean; quietUntil: number; line?: object };
  him.filmed = true;
  const grab = t.until((s) => !!s.sebi?.grab).sebi!.grab!;
  assert.equal(grab.film, undefined);
  const cry = t.until((s) => !!s.chats?.some((line) => line.by === 'alex'));
  const his = t.until((s) => (s.sebi!.say?.tick ?? 0) > cry.tick || s.sebi!.state === 'Lecture');
  assert.equal(his.sebi!.state, 'EjectPlayer');
  assert.ok(!his.chats?.some((line) => line.by === 'alex'));

  for (const phone of [true, false]) {
    const t = chase({ x: 8.6, z: 2.4 }, { x: 1.2, z: .3 }), him = t.inside.sebi as unknown as { quietUntil: number; line?: object };
    const { grab } = t.until((s) => !!s.sebi?.grab).sebi!, tick = t.room.snapshot().tick;
    him.line = { id: 'L01', n: 90, tick };
    him.quietUntil = tick + 200;
    if (!phone) t.room.disconnect('p0');
    const after = t.until((s) => s.tick >= grab!.hand + 3);
    assert.equal(after.sebi!.say!.off !== undefined, phone);
  }
});

test('M-140: no door shuts on the two while he reaches', () => {
  let near = 0;
  for (const { box } of doors) for (const [dx, dz] of [[.7, 0], [0, .7]]) {
    const you = { x: box.x + box.w / 2 + dx, z: box.z + box.d / 2 + dz }, off = { x: -dx * 1.6, z: -dz * 1.6 };
    if (!roomAt(you) || blocked(you, []) || blocked({ x: you.x + off.x, z: you.z + off.z }, [])) continue;
    let t: ReturnType<typeof chase>, grab;
    try { t = chase(you, off); grab = t.until((s) => !!s.sebi?.grab).sebi!.grab!; } catch { continue; }
    near++;
    for (const door of doors) t.room.slamDoor(door.id);
    t.until((s) => { assert.ok(!t.inside.closed.some((id) => distanceTo(s.sebi!, doors.find((d) => d.id === id)!.box) < .01)); return s.tick >= grab!.hand; });
    const to = hips('alex', grab, grab.yaw, 1);
    assert.ok(!t.inside.closed.some((id) => distanceTo(to, doors.find((d) => d.id === id)!.box) < .1));
  }
  assert.ok(near > 2, `${near}`);
});
