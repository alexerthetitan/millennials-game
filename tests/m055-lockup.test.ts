// M-055: from 16 °C on every catch ends in Baia 2, locked. The door is forced from inside (8 s of held USE, a round of two 5 s) or from the hall
// (3 s), he comes back after 45 s (alone: 60 s), the one light drives him away and he hunts for 20 to 25 s; caught before that
// is over, or a third time, makes a ghost.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { doorSide } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { HZ, LOCKUP, SEBI, SWEEP } from '../shared/constants.ts';
import { BALCONY, doors, landmarks, onStairs, RED, roomAt, stairPoints, type Point } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { center, door, facing, skipErrand, stickToward } from './places.ts';

type Pose = { x: number; z: number; yaw: number };
type Session = { character: string | null; pose: Pose; ghost?: boolean; hidden?: string; carrying?: string; items?: string[]; socket: string | null };
type Guard = { stage: string; since: number; used: Set<string> };
type InnerSebi = { pose: Pose; state: string; alerts: number; cycle: string; cycleLeft: number; stare: number; path: Point[]; guard?: Guard; sweep?: { over: boolean };
  spared: Map<string, number>; target: string | null };
type Inside = { sessions: Map<string, Session>; sebi: Sebi; closed: string[]; round: { elapsed: number };
  red: { thermostat: string; at?: Point; found: string[] }; items: { chain?: { door: string; until: number } };
  arrive(floor: number): void; director: { log: { tick: number }[] } };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const side = doorSide('bath2');
const far = { x: 9.5, z: 3.8 };

function setup(characters = ['alex', 'rada'], seed = 11) {
  const room = new Room('LOCK');
  // (M-182: the rules without the story: caught, they fight at once; in it he pulls them there first, tests/m182-linear.)
  room.story = [];
  const tokens = characters.map((c, i) => { const r = room.join('p' + i, 'LOCK'); room.pick('p' + i, c); assert.ok(r.ok); return r.token; });
  assert.ok(room.start().ok);
  const inside = room as unknown as Inside;
  inside.sebi = new Sebi(0, { random: seeded(seed) });
  const inner = inside.sebi as unknown as InnerSebi;
  Object.assign(inside.round, { act: 3, temperature: 16, flipTick: 1 });
  skipErrand(room);
  inner.alerts = SEBI.alerts.filter((a) => a <= 16).length;
  const socket = (c: string) => 'p' + characters.indexOf(c);
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const place = (c: string, at: Partial<Pose>) => { session(c).pose = { ...session(c).pose, ...at }; };
  const seat = (c: string) => room.snapshot().players.find((p) => p.character === c)!;
  const sebi = () => room.snapshot().sebi!;
  const input: Record<string, { x?: number; z?: number; yaw?: number; hold?: boolean } | undefined> = {};
  let seq = 0;
  const tick = () => {
    for (const c of characters) if (input[c]) room.input(socket(c), { x: 0, z: 0, yaw: session(c).pose.yaw, ...input[c], seq: ++seq });
    room.tick();
  };
  const run = (seconds: number, until: () => boolean = () => false, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) { each(); tick(); }
    return until();
  };
  characters.forEach((c, i) => place(c, { x: far.x, z: far.z + i * .5 }));
  tick();
  Object.assign(inner, { state: 'Hunt', stare: 0, path: [], cycle: 'calm', cycleLeft: 1e6 });
  /** He stands in the hall, they right in front of him: caught, and taken to Baia 2. */
  const caught = (c: string, used = false) => {
    inner.spared.clear();
    // M-123: once per game. The tests of what goes on in there bring in a second one all the same.
    if (!used) (inside.sebi as unknown as { lockup: { used: boolean } }).lockup.used = false;
    Object.assign(inner, inner.guard ? { path: [] } : { state: 'Hunt', path: [], cycle: 'calm', cycleLeft: 1e6, target: null });
    inner.pose = { x: 6, z: 8.2, yaw: Math.PI };
    place(c, { x: 6, z: 8.9 });
    // M-128: somebody he has for good first struggles; here nobody presses.
    return run(12, () => seat(c).held === 'ear' && !room.snapshot().moment || !!seat(c).ghost || room.snapshot().phase === 'lost');
  };
  const capture = (c: string) => {
    assert.ok(caught(c), c + ' is caught');
    assert.ok(run(20, () => seat(c).locked === 'in'), c + ' is locked in');
    const at = room.snapshot().tick;
    // The leaf has pushed them out of its way.
    run(1);
    return at;
  };
  /** USE held on the door, from wherever they stand. */
  const push = (c: string) => { input[c] = { get yaw() { return facing(session(c).pose, center(door('bath2'))); }, hold: true }; };
  const atDoor = (c: string, where: 'in' | 'hall') => place(c, where === 'in' ? side.inside : { x: side.hall.x + .3, z: side.hall.z });
  const away = () => { inner.pose = { ...landmarks.patrol.kitchen, yaw: 0 }; };
  /** Out through the door by force, him far away. */
  const out = (c: string) => {
    atDoor(c, 'in');
    push(c);
    assert.ok(run(10, () => seat(c).locked === 'out', () => { if (inner.state === 'Watch') away(); }), 'the door gives');
    // The leaf swings them aside; they look away from the hall.
    input[c] = { yaw: Math.PI };
    run(.5, () => false, away);
    // M-093: the time he keeps away is over (tests/m093-door.test.ts has it).
    if (inner.guard) { Object.assign(inner.guard, { calm: 0 }); inner.spared.clear(); if (inner.state === 'Flee') Object.assign(inner, { state: 'Watch', path: [] }); }
    input[c] = undefined;
  };
  /** He stands `d` m before them, their torch on him. */
  const light = (c: string, d = 2) => {
    inner.pose = { x: 6, z: 7, yaw: 0 };
    // At a door further on, not on his way to this one.
    inner.path = [];
    Object.assign(inner.guard!, { at: 'kitchen', stand: 5 * HZ });
    place(c, { x: 6, z: 7 + d });
    input[c] = { yaw: facing(session(c).pose, inner.pose) };
  };
  return { room, inside, inner, socket, session, place, seat, sebi, tick, run, input, caught, capture, push, atDoor, away, out, light, tokens };
}
type Setup = ReturnType<typeof setup>;
const shut = (t: Setup) => t.room.snapshot().closed.includes('bath2');

test('a catch from 16 °C on: by the ear to Baia 2, in through the door, locked; no lecture', () => {
  const t = setup();
  t.caught('alex');
  let steps = 0, last = t.seat('alex');
  assert.ok(t.run(LOCKUP.walkTicks / HZ + 3, () => t.seat('alex').locked === 'in', () => {
    const me = t.seat('alex');
    steps = Math.max(steps, Math.hypot(me.x - last.x, me.z - last.z));
    last = me;
    assert.equal(blocked(me, t.room.snapshot().closed), false);
    assert.equal(t.room.lectureView('p0'), null);
  }));
  assert.ok(steps < .25, `no jump (${steps.toFixed(2)} m)`);
  const me = t.seat('alex'), state = t.room.snapshot();
  assert.deepEqual([roomAt(me), me.held, shut(t), state.lockup?.shut, state.lockup?.force], ['bath2', undefined, true, true, 0]);
  assert.equal(roomAt(t.sebi()), 'hall');
  assert.equal(state.sebi!.say?.id, 'G1');
  assert.equal(state.slam, 'bath2');
  // He is free to walk in there, and a tap does not open the door from either side.
  t.input.alex = { x: 1 };
  t.run(1);
  assert.notEqual(t.seat('alex').x, me.x);
  t.input.alex = undefined;
  t.atDoor('alex', 'in');
  t.atDoor('rada', 'hall');
  t.room.interact('p0', 'door', 'bath2');
  t.room.interact('p1', 'door', 'bath2');
  assert.ok(shut(t));
});

test('"Ia-l la vorbă" from 16 °C on: Baia 2 too', () => {
  const t = setup();
  t.inner.pose = { x: 6, z: 8.2, yaw: 0 };
  t.place('alex', { x: 6, z: 9.2 });
  t.room.use('p0', { kind: 'talk', id: 'sebi', yaw: facing(t.session('alex').pose, t.inner.pose) });
  assert.equal(t.seat('alex').held, 'ear');
  assert.ok(t.run(15, () => t.seat('alex').locked === 'in'));
});

test('a walk of more than 7 s is cut: the door slams and they are inside', () => {
  const t = setup();
  t.caught('alex');
  let ticks = 0;
  assert.ok(t.run(20, () => t.seat('alex').locked === 'in', () => { ticks++; t.inner.pose = { x: 6, z: 5, yaw: 0 }; }));
  assert.ok(ticks <= LOCKUP.walkTicks + 1);
  const state = t.room.snapshot();
  assert.equal(state.lockup!.cut, state.tick);
  assert.deepEqual([roomAt(t.seat('alex')), roomAt(state.sebi!), shut(t)], ['bath2', 'hall', true]);
});

test('forcing the door in a round of two: 5 s from inside, 3 s from the hall, both add up, and what is done stays done', () => {
  const time = (who: ('in' | 'hall')[], pause = false) => {
    const t = setup();
    t.capture('alex');
    t.run(6, () => t.sebi().state === 'Watch');
    const hands = who.map((from, i) => { const c = i || from === 'hall' ? 'rada' : 'alex'; t.atDoor(c, from); return c; });
    hands.forEach(t.push);
    let ticks = 0, rested = !pause;
    const done = () => t.seat('alex').locked === 'out';
    t.run(12, done, () => {
      t.away();
      if (!rested && ticks === 60) {
        const force = t.room.snapshot().lockup!.force;
        assert.ok(force > .3);
        hands.forEach((c) => { t.input[c] = { hold: false }; });
        t.run(2);
        assert.equal(t.room.snapshot().lockup!.force, force, 'kept');
        hands.forEach(t.push);
        rested = true;
      }
      ticks++;
    });
    assert.ok(done());
    assert.equal(shut(t), false, 'the door stands open');
    return ticks;
  };
  const near = (ticks: number, want: number) => assert.ok(Math.abs(ticks - want) <= 2, `${ticks} ticks, not ${want}`);
  near(time(['in']), LOCKUP.forceTwoTicks);
  near(time(['hall']), LOCKUP.outsideTicks);
  near(time(['in'], true), LOCKUP.forceTwoTicks);
  near(time(['in', 'hall']), 1 / (1 / LOCKUP.forceTwoTicks + 1 / LOCKUP.outsideTicks));
});

test('he hears the bangs within 4 m, stands before the door and goes on; farther off he hears nothing', () => {
  const t = setup();
  t.capture('alex');
  t.atDoor('alex', 'in');
  assert.ok(t.run(8, () => t.sebi().state === 'Watch'));
  t.inner.pose = { x: 6, z: 7, yaw: 0 };
  t.push('alex');
  assert.ok(t.run(5, () => Math.hypot(t.sebi().x - side.hall.x, t.sebi().z - side.hall.z) < .2), 'he comes');
  t.input.alex = undefined;
  let stood = 0;
  t.run(12, () => Math.hypot(t.sebi().x - side.hall.x, t.sebi().z - side.hall.z) > .5, () => { stood++; });
  assert.ok(stood >= LOCKUP.standTicks - 2 && stood < 7 * HZ, `stood ${stood / HZ} s`);
  // Far away.
  t.inner.pose = { x: 6, z: 4.6, yaw: 0 };
  const at = t.inner.guard as unknown as { deaf: boolean; at: string };
  t.push('alex');
  t.run(1.5, () => false, () => { t.inner.pose = { x: 6, z: 4.6, yaw: 0 }; });
  assert.notEqual(at.at, 'bath2');
});

test('the round of the doors: back at Baia 2 within 15 s, 2 to 3 s at each, never the same way twice', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const t = setup(['alex'], seed);
    t.capture('alex');
    t.run(8, () => t.sebi().state === 'Watch');
    let passed = t.room.snapshot().tick, longest = 0;
    const trips: string[] = [];
    let trip: string[] = [], at = '';
    t.run(LOCKUP.limitSoloTicks / HZ, () => !!t.seat('alex').ghost || t.room.snapshot().phase !== 'playing', () => {
      const guard = t.inner.guard as unknown as { at: string; stage: string } | undefined;
      if (!guard || guard.stage !== 'watch') return;
      const { tick, sebi } = t.room.snapshot();
      assert.equal(roomAt(sebi!), 'hall');
      if (Math.hypot(sebi!.x - side.hall.x, sebi!.z - side.hall.z) < .15) { longest = Math.max(longest, tick - passed); passed = tick; }
      if (guard.at !== at) { at = guard.at; if (at === 'bath2') { trips.push(trip.join()); trip = []; } else trip.push(at); }
    });
    assert.ok(longest <= LOCKUP.passTicks + 1, `seed ${seed}: ${longest / HZ} s between two visits`);
    assert.equal(new Set(trips).size, trips.length, `seed ${seed}: ${trips.join(' / ')}`);
    assert.ok(trips.length >= 2);
  }
});

test('nobody is locked in for good: after 45 s he is back in and they are a ghost, alone after 60 s', () => {
  const two = setup();
  const since = two.capture('alex');
  assert.ok(two.run(60, () => !!two.seat('alex').ghost));
  assert.ok(Math.abs(two.room.snapshot().tick - since - LOCKUP.limitTicks - LOCKUP.collectTicks) <= 2);
  assert.equal(two.room.snapshot().phase, 'playing');
  assert.equal(two.room.snapshot().lockup, undefined);
  assert.equal(shut(two), false);

  const one = setup(['alex']);
  const first = one.capture('alex');
  assert.ok(one.run(70, () => one.room.snapshot().phase === 'lost'));
  assert.ok(Math.abs(one.room.snapshot().tick - first - LOCKUP.limitSoloTicks - LOCKUP.collectTicks) <= 2);
});

test('a treat, the fuse or a chase does not stop the clock', () => {
  const t = setup();
  const since = t.capture('alex');
  t.run(20);
  assert.ok(t.inside.sebi.stun(20 * HZ));
  t.run(30, () => !!t.seat('alex').ghost);
  assert.ok(t.room.snapshot().tick - since < LOCKUP.limitTicks + 6 * HZ);
});

test('the light: half a second within 5 m and 15 degrees, he runs, catches nobody, the torch is dead for 25 s, then he hunts', () => {
  const t = setup();
  t.place('rada', { x: 8.9, z: 1.2 });
  t.capture('alex');
  t.out('alex');
  assert.equal(t.seat('alex').flare, true);
  t.light('alex');
  // Not far enough into his face: 20 degrees off, or too far away.
  t.input.alex = { yaw: facing(t.session('alex').pose, t.inner.pose) + Math.PI / 9 };
  t.inner.spared.set('alex', 1e9);
  t.run(1, () => false, () => { t.inner.pose = { x: 6, z: 7, yaw: 0 }; });
  assert.notEqual(t.sebi().state, 'Flee');
  t.light('alex');
  t.inner.spared.clear();
  let ticks = 0;
  assert.ok(t.run(2, () => t.sebi().state === 'Flee', () => { ticks++; }));
  assert.equal(ticks, LOCKUP.litTicks);
  assert.equal(t.sebi().say?.id, 'G3');
  assert.deepEqual([t.seat('alex').flare, t.seat('alex').blind, t.seat('alex').locked], [undefined, undefined, 'out']);
  // Through Rada, who stands in his way: nobody is caught.
  const lit = t.room.snapshot().tick, from = { ...t.session('alex').pose };
  let near = Infinity;
  t.input.alex = undefined;
  assert.ok(t.run(LOCKUP.fleeTicks / HZ + 1, () => t.sebi().state !== 'Flee', () => {
    const he = t.sebi();
    assert.equal(blocked(he, t.room.snapshot().closed), false, 'never into a wall');
    if (t.room.snapshot().tick - lit > 5) near = Math.min(near, Math.hypot(he.x - from.x, he.z - from.z));
    t.place('rada', { x: he.x, z: he.z });
    assert.equal(he.target, null);
  }));
  assert.ok(near > 1.5, `not past them (${near.toFixed(1)} m)`);
  assert.ok(Math.abs(t.room.snapshot().tick - lit - LOCKUP.fleeTicks) <= 1);
  assert.equal(t.sebi().cycle!.phase, 'hunt');
  t.place('rada', { x: 1.2, z: 1.2 });
  t.place('alex', { x: 1.2, z: 1.6 });
  // Nobody he can see: he gives up after 20 to 25 s, and the torch is back.
  const hunted = t.room.snapshot().tick;
  t.inner.spared.set('alex', 1e9).set('rada', 1e9);
  assert.ok(t.run(30, () => !t.seat('alex').locked));
  const seconds = (t.room.snapshot().tick - hunted) / HZ;
  assert.ok(seconds >= LOCKUP.hunt[0] - .1 && seconds <= LOCKUP.hunt[1] + 1, `${seconds} s`);
  assert.deepEqual([t.seat('alex').blind, t.room.snapshot().lockup, t.sebi().cycle!.phase], [undefined, undefined, 'calm']);
});

test('from every room and heading he gets out of the light and into another room', () => {
  for (const spot of [landmarks.patrol.living, landmarks.patrol.kitchen, landmarks.patrol.bath, landmarks.patrol.gaming, landmarks.patrol.sebi, landmarks.patrol.hall, side.hall]) {
    for (let k = 0; k < 8; k++) {
      const t = setup();
      t.capture('alex');
      t.out('alex');
      const at = { x: spot.x + Math.sin(k * Math.PI / 4) * .9, z: spot.z + Math.cos(k * Math.PI / 4) * .9 };
      if (blocked(at, t.room.snapshot().closed) || roomAt(at) !== roomAt(spot)) continue;
      t.inner.pose = { ...spot, yaw: 0 };
      t.place('alex', at);
      t.inner.spared.set('alex', 1e9);
      t.run(2, () => t.sebi().state === 'Flee', () => { t.inner.pose = { ...spot, yaw: 0 }; t.input.alex = { yaw: facing(at, spot) }; });
      assert.equal(t.sebi().state, 'Flee');
      t.run(LOCKUP.fleeTicks / HZ - .2, () => false, () => { assert.equal(blocked(t.sebi(), t.room.snapshot().closed), false); });
      assert.notEqual(roomAt(t.sebi()), roomAt(at), `${roomAt(spot)} ${k}`);
      assert.ok(Math.hypot(t.sebi().x - at.x, t.sebi().z - at.z) > 2.5, `${roomAt(spot)} ${k}: ${roomAt(t.sebi())} ${Math.hypot(t.sebi().x - at.x, t.sebi().z - at.z).toFixed(1)}`);
    }
  }
});

test('the light works once a round, also after a refresh; later only sneaking helps; M-123: without mercy the next catch is the end', () => {
  const t = setup();
  const refresh = () => { t.room.disconnect('p0'); assert.ok(t.room.join('p0', 'LOCK', t.tokens[0]).ok); };
  t.capture('alex');
  t.out('alex');
  refresh();
  assert.equal(t.seat('alex').flare, true, 'still charged');
  t.light('alex');
  assert.ok(t.run(2, () => t.sebi().state === 'Flee'));
  refresh();
  t.run(LOCKUP.dieTicks / HZ + .1);
  assert.deepEqual([t.seat('alex').flare, t.seat('alex').blind], [undefined, true]);
  t.place('alex', { x: 1.2, z: 1.6 });
  t.inner.spared.set('alex', 1e9);
  assert.ok(t.run(40, () => !t.seat('alex').locked));
  // Second time: no light.
  t.capture('alex');
  t.out('alex');
  assert.equal(t.seat('alex').flare, undefined);
  t.place('alex', { x: 1.2, z: 1.6 });
  assert.ok(t.run(25, () => !t.seat('alex').locked), 'he finds the door open and gives up');
  assert.equal(t.sebi().cycle!.phase, 'calm');
  // Baia 2 is over for everybody, once the struggle is on.
  t.room.mercy = false;
  assert.ok(t.caught('alex', true));
  assert.equal(t.seat('alex').ghost, true);
});

test('sneaking out: no hunt, free once he has found the door open, and the charge is gone', () => {
  const t = setup();
  t.capture('alex');
  t.out('alex');
  t.place('alex', { x: 1.2, z: 1.6 });
  assert.ok(t.run(25, () => !t.seat('alex').locked, () => assert.notEqual(t.sebi().cycle!.phase, 'hunt')));
  t.capture('alex');
  t.out('alex');
  assert.equal(t.seat('alex').flare, undefined);
});

test('caught again before they are free: M-123: a ghost, and so is anybody else he catches from then on', () => {
  const two = setup(['alex', 'rada', 'klax']);
  two.room.mercy = false;
  two.capture('alex');
  two.out('alex');
  assert.ok(two.caught('alex', true));
  assert.equal(two.seat('alex').ghost, true);
  assert.ok(two.run(2, () => !two.room.snapshot().lockup && two.sebi().state !== 'Watch'));
  // Her phone is there and does nothing.
  two.input.rada = {};
  assert.ok(two.caught('rada', true));
  assert.equal(two.seat('rada').ghost, true, 'who has never been in there');
  assert.equal(two.room.snapshot().phase, 'playing');
});

test('M-128: whoever he catches after Baia 2 was used fights on his shoulder; with `mercy` they go in there again, and no chase begins', () => {
  for (const mercy of [undefined, true]) {
    const t = setup(['alex', 'rada', 'klax']);
    if (mercy) t.room.mercy = true; else assert.equal(t.room.mercy, false, 'the game as it is');
    let chases = 0;
    const seen = () => { if (t.room.snapshot().moment?.kind === 'chase') chases++; };
    t.capture('alex');
    t.out('alex');
    for (const c of ['alex', 'rada', 'klax'] as const) {
      t.input[c] = {};
      (t.inside.sebi as unknown as { lockup: { used: boolean } }).lockup.used = true;
      t.inner.spared.clear();
      Object.assign(t.inner, t.inner.guard ? { path: [] } : { state: 'Hunt', path: [], cycle: 'calm', cycleLeft: 1e6, target: null });
      t.inner.pose = { x: 6, z: 8.2, yaw: Math.PI };
      t.place(c, { x: 6, z: 8.9 });
      const held = t.run(12, () => t.seat(c).held === 'ear' || !!t.seat(c).ghost, seen);
      if (!mercy) break;
      assert.ok(held, c + ' is caught');
      assert.ok(t.run(20, () => t.seat(c).locked === 'in', seen), c + ' goes into Baia 2');
      assert.equal(t.seat(c).ghost, undefined);
    }
    if (!mercy) assert.ok(chases > 0); else assert.equal(chases, 0);
  }
});

test('two in there: they push together, one light each; a friend brought in later joins them, and the clock starts again', () => {
  const t = setup(['alex', 'rada', 'klax']);
  t.place('klax', { x: 1.2, z: 1.6 });
  const first = t.capture('alex');
  t.run(10);
  t.capture('rada');
  const state = t.room.snapshot();
  assert.ok(state.lockup!.since > first + 10 * HZ);
  assert.deepEqual(['alex', 'rada'].map((c) => [t.seat(c).locked, roomAt(t.seat(c))]), [['in', 'bath2'], ['in', 'bath2']]);
  assert.ok(Math.hypot(t.seat('alex').x - t.seat('rada').x, t.seat('alex').z - t.seat('rada').z) > .3, 'not inside each other');
  t.atDoor('alex', 'in');
  t.place('rada', { x: side.inside.x + .5, z: side.inside.z + .1 });
  t.push('alex');
  t.push('rada');
  let ticks = 0;
  t.run(8, () => !state.lockup || t.seat('alex').locked === 'out', () => { t.away(); ticks++; });
  assert.ok(Math.abs(ticks - LOCKUP.forceTicks / 2) <= 1 + 6 * HZ, `${ticks}`);
  assert.deepEqual([t.seat('alex').flare, t.seat('rada').flare], [true, true]);
});

test('whoever is in Baia 2 already is locked in with them, and one who got out is free when he locks up the next', () => {
  const t = setup();
  t.place('rada', landmarks.patrol.bath2);
  t.capture('alex');
  assert.deepEqual([t.seat('alex').locked, t.seat('rada').locked], ['in', 'in']);
  const u = setup();
  u.capture('alex');
  u.out('alex');
  u.place('alex', { x: 1.2, z: 1.6 });
  u.capture('rada');
  assert.deepEqual([u.seat('alex').locked, u.seat('rada').locked], [undefined, 'in']);
});

/** Alex is in there; Rada is brought in, and alex slips out past him while the door stands open. */
function slipped(characters = ['alex', 'rada']) {
  const t = setup(characters);
  t.capture('alex');
  t.run(10);
  assert.ok(t.caught('rada'));
  assert.ok(t.run(20, () => t.inner.guard!.stage === 'put' && !shut(t)));
  t.run(.5);
  t.place('alex', { x: 6, z: 8 });
  assert.ok(t.run(5, () => t.seat('rada').locked === 'in' && shut(t)));
  assert.equal(t.seat('alex').locked, 'out');
  t.place('alex', far);
  return t;
}

test('one slips out while the next is brought in: his clock still counts for whoever stays', () => {
  const t = slipped();
  assert.ok(t.run(LOCKUP.limitTicks / HZ + 5, () => !!t.seat('rada').ghost, () => t.place('alex', far)), 'back in for rada');
});

test('while somebody is locked in he neither flees nor hunts into Baia 2', () => {
  const t = slipped();
  t.light('alex');
  assert.ok(t.run(3, () => t.inner.state === 'Flee'), 'he runs');
  t.input.alex = undefined;
  t.place('alex', { x: 6.297, z: 8.32 });
  t.room.hide('p0', 'builtInWardrobe');
  t.run(35, () => !t.seat('rada').locked, () => { if (shut(t)) assert.notEqual(roomAt(t.inner.pose), 'bath2'); });
  assert.ok(!t.seat('rada').locked);
});

test('a phone that drops in there and comes back after a friend was brought in is locked in, not out', () => {
  const t = setup();
  t.capture('alex');
  t.room.disconnect('p0');
  t.run(10);
  t.capture('rada');
  assert.ok(t.room.join('p0', 'LOCK', t.tokens[0]).ok);
  t.run(.2);
  assert.deepEqual([t.seat('alex').locked, t.seat('alex').flare, t.seat('rada').locked], ['in', undefined, 'in']);
});

test('somebody he leaves alone for minutes does not keep him at the open door', () => {
  const t = setup();
  t.capture('alex');
  t.out('alex');
  t.input.alex = undefined;
  t.inner.spared.set('alex', t.inside.round.elapsed + LOCKUP.spareTicks);
  // In his sight all the time.
  assert.ok(t.run(30, () => !t.seat('alex').locked, () => t.place('alex', side.inside)), 'he gives up');
});

test('the last living player in there: the round goes on until his time is up', () => {
  const t = setup();
  t.session('rada').ghost = true;
  t.capture('alex');
  t.run(10);
  assert.equal(t.room.snapshot().phase, 'playing');
  assert.ok(t.run(50, () => t.room.snapshot().phase === 'lost'));
});

test('drop and come back in every state', () => {
  const t = setup();
  const drop = () => t.room.disconnect('p0'), back = () => assert.ok(t.room.join('p0', 'LOCK', t.tokens[0]).ok);
  // By the ear.
  t.caught('alex');
  drop();
  assert.ok(t.run(16, () => t.seat('alex').locked === 'in'));
  back();
  t.run(1);
  // Inside, and out again by a friend.
  drop();
  t.run(3);
  t.atDoor('rada', 'hall');
  t.push('rada');
  assert.ok(t.run(6, () => t.seat('alex').locked === 'out', t.away));
  t.input.rada = undefined;
  t.place('rada', far);
  // Out and not free, no phone: he does not see them, and they are free in the end.
  t.place('alex', { x: 1.2, z: 1.6 });
  assert.ok(t.run(25, () => !t.seat('alex').locked));
  back();
  assert.equal(t.seat('alex').ghost, undefined);
  // Inside with no phone at the end of the time.
  const u = setup();
  u.capture('alex');
  u.room.disconnect('p0');
  assert.ok(u.run(50, () => !!u.seat('alex').ghost));
});

test('with the thermostat: it falls in the hall before the door, within reach; in the red room it is back in the ice', () => {
  const t = setup();
  t.inside.red = { ...t.inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  t.session('alex').carrying = 'thermostat';
  t.capture('alex');
  const at = t.inside.red.at!;
  assert.equal(t.inside.red.thermostat, 'floor');
  assert.ok(roomAt(at) === 'hall' && Math.hypot(at.x - side.hall.x, at.z - side.hall.z) < .6 && !blocked(at, t.room.snapshot().closed));
  assert.equal(t.session('alex').carrying, undefined);
  t.away();
  t.place('rada', { x: at.x, z: at.z - .6 });
  t.room.use('p1', { kind: 'take', id: 'thermostat', yaw: facing(t.session('rada').pose, at) } as never);
  const red = setup();
  red.inside.red = { ...red.inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  red.session('alex').carrying = 'thermostat';
  red.place('alex', redPoints.stand);
  Object.assign(red.inner, { state: 'RedCheck', path: [], pose: { ...redPoints.entry, yaw: facing(redPoints.entry, redPoints.stand) }, cycle: 'hunt', cycleLeft: 400, errand: 1 });
  assert.ok(red.run(8, () => red.seat('alex').held === 'ear'), 'caught in the red room');
  assert.ok(red.run(20, () => red.seat('alex').locked === 'in'));
  assert.equal(red.inside.red.thermostat, 'ice', 'M-117: back in the ice');
});

test('a chain on Baia 2 goes first', () => {
  {
    const t = setup();
    t.inside.closed.push('bath2');
    t.inside.items.chain = { door: 'bath2', until: 1e9 };
    t.capture('alex');
    assert.equal(roomAt(t.seat('alex')), 'bath2');
    assert.equal((t.room.snapshot().items as unknown as { chain?: object }).chain, undefined);
    t.out('alex');
    assert.equal(shut(t), false);
  }
});

test('on floors 1 to 3: that floor\'s Baia 2, he leaves the floor afterwards, and the way up waits for whoever is locked in', () => {
  for (const floor of [1, 2, 3]) {
    const t = setup();
    t.inside.arrive = t.inside.arrive.bind(t.room);
    (t.room as unknown as { climb: object }).climb = { floor: 0, since: 0, entered: false, adita: { move() {}, tick() {}, view() {} }, hurried: 0, search: 0, odd: [], quiet: 0 };
    t.inside.arrive(floor);
    Object.assign(t.inner, { state: 'Hunt', path: [], cycle: 'hunt', sweep: { solo: false, n: 1, left: 200, rooms: [], last: '', checks: 0, over: false, going: 0, said: false }, coming: 0 });
    t.place('rada', { ...stairPoints.arrive[0] });
    t.capture('alex');
    assert.equal(roomAt(t.seat('alex')), 'bath2');
    assert.equal(t.room.snapshot().stairs!.gate, false);
    t.out('alex');
    t.place('alex', { ...stairPoints.arrive[1] });
    assert.ok(onStairs(t.session('alex').pose));
    t.place('rada', far);
    assert.ok(t.run(40, () => !t.seat('alex').locked), `floor ${floor}`);
    assert.equal(t.sebi().state, 'Leave');
    assert.ok(t.run(20, () => t.sebi().state === 'Stairs', () => assert.equal(t.sebi().target, null)), 'past the one who got away');
    assert.ok(t.run(SWEEP.quietTicks / HZ + 40, () => t.sebi().sweep === 'here'), 'and comes back as ever');
    // Up another floor in the middle of it: nothing stays locked.
    t.inner.spared.clear();
    t.inside.arrive(floor === 3 ? 1 : floor + 1);
    assert.deepEqual([t.room.snapshot().lockup, t.seat('alex').locked, t.inner.guard], [undefined, undefined, undefined]);
  }
});

test('a pause: his clock, the door, the dead torch and the hunt stand still, and go on after it', () => {
  const t = setup();
  let connect: Parameters<Hub['on']>[1] = () => {};
  const beat = bind({ on: (_event, handle) => { connect = handle; }, to: () => ({ emit() {} }) as never }, t.room, 'url', 'qr', {});
  const page = (id: string, port: number) => {
    const handlers: Record<string, ((...args: unknown[]) => unknown)[]> = {};
    connect({ id, handshake: { headers: { origin: 'http://x:' + port } }, join() {}, emit() {},
      on: (name: string, handler: (...args: unknown[]) => unknown) => { (handlers[name] ??= []).push(handler); } } as never);
    return (name: string, ...args: unknown[]) => { for (const handler of handlers[name] ?? []) handler(...args); };
  };
  const tv = page('tv', 5173), alex = page('p0', 5174);
  const still = (what: string) => {
    tv('pause', true);
    const before = JSON.stringify(t.room.snapshot());
    for (let i = 0; i < 70 * HZ; i++) { beat(); alex('input', { x: 0, z: 0, yaw: side.hall.yaw + Math.PI, hold: true }); }
    assert.equal(JSON.stringify(t.room.snapshot()), before, what);
    tv('pause', false);
  };
  const start = t.capture('alex');
  still('locked in');
  t.away();
  t.atDoor('alex', 'in');
  t.push('alex');
  t.run(3, undefined, () => { if (t.inner.state === 'Watch') t.away(); });
  const force = t.room.snapshot().lockup!.force;
  assert.ok(force > .2);
  still('half forced');
  assert.equal(t.room.snapshot().lockup!.force, force);
  assert.ok(t.room.snapshot().tick - start < 10 * HZ, 'no time went by');
  t.out('alex');
  t.light('alex');
  assert.ok(t.run(3, () => t.inner.state === 'Flee'));
  still('he runs');
  t.input.alex = undefined;
  assert.ok(t.run(10, () => t.inner.guard?.stage === 'hunt'));
  assert.ok(t.seat('alex').blind);
  still('he hunts, the torch is dead');
  assert.ok(t.seat('alex').blind);
});

test('on Bunica\'s floor: her show goes on while somebody is locked in, he leaves her floor afterwards, and nothing stays shut', () => {
  const t = setup();
  (t.room as unknown as { climb: object }).climb = { floor: 0, since: 0, entered: false, adita: { move() {}, tick() {}, view() {} }, hurried: 0, search: 0, odd: [], quiet: 0 };
  t.inside.arrive(1);
  t.inside.arrive(2);
  const puzzle = () => t.room.snapshot().stairs!.puzzle as unknown as { kind: string; tv: string; bolted?: boolean };
  assert.equal(puzzle().kind, 'adverts');
  Object.assign(t.inner, { state: 'Hunt', path: [], cycle: 'hunt', sweep: { solo: false, n: 1, left: 200, rooms: [], last: '', checks: 0, over: false, going: 0, said: false }, coming: 0 });
  t.place('rada', { ...stairPoints.arrive[0] });
  t.capture('alex');
  // Rada walks in to her: as always while Sebi is about (M-053) the show goes on, so nobody is shut in on both sides.
  t.place('rada', { x: 8.6, z: 3.4 });
  t.run(30, undefined, () => {
    assert.deepEqual([puzzle().tv, !!puzzle().bolted, t.room.snapshot().closed.includes('living')], ['show', false, false]);
    assert.ok(t.seat('alex').locked === 'in' && shut(t));
  });
  t.out('alex');
  assert.equal(shut(t), false);
  t.place('alex', { ...stairPoints.arrive[1] });
  t.place('rada', far);
  assert.ok(t.run(40, () => !t.seat('alex').locked), 'free');
  assert.equal(t.sebi().state, 'Leave');
  assert.ok(t.run(20, () => t.sebi().state === 'Stairs'), 'and he leaves her floor, now ' + t.sebi().state + t.room.snapshot().phase + t.room.snapshot().stairs?.floor);
  assert.equal(t.room.snapshot().closed.includes('living') && !puzzle().bolted, false, 'her door is not left shut');
});

test('nothing of the director\'s from the capture until 10 s after they are free', () => {
  const t = setup();
  t.capture('alex');
  const from = t.inside.director.log.length;
  t.out('alex');
  t.place('alex', { x: 1.2, z: 1.6 });
  assert.ok(t.run(30, () => !t.seat('alex').locked));
  t.run(LOCKUP.quietTicks / HZ - .1, () => false, () => { t.inner.cycle = 'calm'; });
  assert.equal(t.inside.director.log.length, from);
});

test('he never opens the locked door in passing, and every other door of the hall is one he can listen at', () => {
  for (const { id } of doors) {
    if (id === BALCONY) continue;
    const at = doorSide(id as never).hall;
    assert.equal(roomAt(at), 'hall', id);
    assert.equal(blocked(at, doors.map((d) => d.id)), false, id);
  }
  const t = setup(['alex']);
  t.inside.closed.push('gaming', 'kitchen', 'living', 'sebi', 'bath');
  t.capture('alex');
  t.run(40, () => false, () => assert.ok(shut(t)));
  assert.deepEqual(t.room.snapshot().closed.filter((id) => id !== 'bath2' && id !== RED.door).sort(), ['bath', 'gaming', 'kitchen', 'living', 'sebi']);
});

test('walking out of there and lighting him is something a player can do', () => {
  const t = setup(['alex']);
  t.capture('alex');
  t.atDoor('alex', 'in');
  t.push('alex');
  assert.ok(t.run(40, () => t.seat('alex').locked === 'out'));
  // They step into the hall and turn to him as soon as he is in sight.
  let lit = false;
  t.run(30, () => lit || !!t.seat('alex').ghost || t.room.snapshot().phase !== 'playing', () => {
    const me = t.session('alex').pose, he = t.sebi();
    const [x, z] = stickToward(me, { x: 6, z: 9.6 });
    t.input.alex = { x, z, yaw: facing(me, he) };
    lit = he.state === 'Flee';
  });
  assert.ok(lit);
});
