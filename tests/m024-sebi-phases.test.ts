// M-024 step 2, "Sebi per phase" (gameplay v2 §5 verbs 1, 3, 6 and §6): the routine with letters, bill and air,
// windows, the act 2 hiding check with held breath, the act 3 hunt, hearing running, and the sweater.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { routines } from '../server/routines.ts';
import { type Noise, Sebi, type World } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { CHECK, HABIT, HEAR, HUNT, HZ, RUN, SEBI, WALK_SPEED } from '../shared/constants.ts';
import { landmarks, roomAt } from '../shared/level/apartment.ts';
import { canHide, hideSpots, spotRoom, standSpot, targetsInView } from '../shared/level/motion.ts';
import { sees } from '../server/navigation.ts';
import type { Player } from '../shared/protocol.ts';
import { answerLecture, behind, calm as rhythmCalm, inFront, sebiAnswer } from './places.ts';

/** Open kitchen floor north of the lecture spot (step 4 releases there). */
const SWEATER_DIR = { x: 0, z: -1 };

type Pose = { x: number; z: number; yaw: number };
type Inner = {
  pose: Pose; state: string; act: number;
  startCheck(room: string, world: World): boolean;
};
const inner = (sebi: Sebi) => sebi as unknown as Inner;
/** Put the round in an act at a temperature (the round only ever rises, so tests jump there). */
function act(round: ThermalRound, n: 1 | 2 | 3, temperature = n === 1 ? 0 : n === 2 ? 11 : 17) {
  Object.assign(round as unknown as { act: number; temperature: number }, { act: n, temperature });
}
function world(round: ThermalRound, extra: Partial<World> = {}): World {
  return { round, closed: [], dark: [], windows: [], burned: [], noises: [], lures: [], fix: () => {}, players: [], found: () => [], hiding: () => undefined,
    red: { thermostat: 'hung', cracks: 0, alarm: false, rip: () => {}, place: () => {} }, ...extra };
}
/** The watch alerts below `temperature` already happened (a jump in temperature would fire them all at once). */
function calm(sebi: Sebi, round: ThermalRound) {
  (sebi as unknown as { alerts: number }).alerts = SEBI.alerts.filter((t) => t <= round.temperature).length;
}
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('act 1: the routine visits every stop, opens the window at the air stop and switches lights off', () => {
  for (const variant of [0, 1]) {
    const sebi = new Sebi(variant, { freeTalk: true });
    rhythmCalm(sebi);
    const round = new ThermalRound();
    const w = world(round);
    const reached: string[] = [];
    let windowAt = '';
    for (let tick = 0; tick < 200 * HZ; tick++) {
      round.tick();
      sebi.tick(w);
      const s = sebi.snapshot();
      if (!s.moving && s.state === 'Routine' && reached.at(-1) !== s.activity) reached.push(s.activity);
      if (w.windows.length && !windowAt) {
        windowAt = s.activity;
        assert.equal(s.say?.id, 'L04', 'he says why he opens it');
      }
    }
    const stops = routines[variant];
    assert.deepEqual(reached.slice(0, stops.length), stops.map((stop) => stop.activity), `variant ${variant} order`);
    assert.equal(windowAt, 'air');
    assert.deepEqual(w.windows, [stops.find((stop) => stop.window)!.window]);
    for (const stop of stops) if (stop.lightsOff) assert.ok(w.dark.includes(stop.lightsOff), `${stop.lightsOff} light off`);
  }
});

function roomRound(ejects = true) {
  const room = new Room('ABCD', undefined, { ejects, freeTalk: true });
  ['alex', 'rada'].forEach((character, i) => { room.join('p' + i, 'ABCD'); room.pick('p' + i, character); });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as {
    sessions: Map<string, { character: string | null; pose: Pose; hidden?: string }>;
    windows: string[]; round: ThermalRound; sebi: Sebi;
  };
  const place = (character: string, at: Partial<Pose>) => {
    for (const s of inside.sessions.values()) if (s.character === character) s.pose = { ...s.pose, ...at };
  };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  return { room, inside, place, seat };
}

test('an open window cools a degree per 15 s through the Room; USE on it closes it; only an open window is a target', () => {
  const { room, inside, place } = roomRound();
  const aim = landmarks.airKitchen;
  assert.deepEqual(targetsInView(aim, aim.yaw, { windows: [] }).filter((t) => t.kind === 'window'), [], 'closed: no target');
  assert.equal(targetsInView(aim, aim.yaw, { windows: ['kitchen'] })[0]?.kind, 'window');
  place('rada', aim);
  room.use('p1', { kind: 'window', yaw: aim.yaw });
  assert.deepEqual(room.snapshot().windows, [], 'USE on a closed window does nothing');
  act(inside.round, 1, 8);
  inside.windows = ['kitchen'];
  for (let i = 0; i < 15 * HZ; i++) room.tick();
  assert.equal(room.snapshot().temperature, 7, 'one degree in 15 s');
  inside.windows = ['kitchen', 'living'];
  for (let i = 0; i < 7.5 * HZ; i++) room.tick();
  assert.equal(room.snapshot().temperature, 6, 'two windows: a degree in 7.5 s');
  inside.windows = ['kitchen'];
  room.use('p1', { kind: 'window', yaw: aim.yaw });
  assert.deepEqual(room.snapshot().windows, []);
  for (let i = 0; i < 30 * HZ; i++) room.tick();
  assert.equal(room.snapshot().temperature, 6, 'no more loss once closed');
});

test('the gas bill is a safe window: he sees and hears nobody, left counts 10 to 1', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const round = new ThermalRound();
  const noises: Noise[] = [];
  const players: Player[] = [];
  const w = world(round, { noises, players });
  let tick = 0;
  for (; tick < 120 * HZ && sebi.snapshot().left === undefined; tick++) { round.tick(); sebi.tick(w); }
  assert.equal(sebi.snapshot().activity, 'bill');
  const pose = sebi.snapshot();
  const front = { x: pose.x - Math.sin(pose.yaw) * 1.5, z: pose.z - Math.cos(pose.yaw) * 1.5 };
  assert.ok(sees(pose, front, [], []), 'the spot is in his cone');
  players.push({ character: 'alex', connected: true, ...front, yaw: 0 } as Player);
  const left: number[] = [];
  while (sebi.snapshot().left !== undefined) {
    noises.splice(0, noises.length, { kind: 'knock', loud: true, x: landmarks.patrol.gaming.x, z: landmarks.patrol.gaming.z });
    sebi.summon();
    round.tick();
    sebi.tick(w);
    const s = sebi.snapshot();
    if (s.left !== undefined) {
      if (left.at(-1) !== s.left) left.push(s.left);
      assert.deepEqual(s.seen, [], 'sees nobody while reading');
      assert.equal(s.state, 'Routine', 'nothing pulls him away');
      assert.equal(sebi.prank(players[0]), false);
    }
  }
  assert.deepEqual(left, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
});

/** Sebi walks into the gaming room (two spots) in act 2 or 3 and checks; returns the spots in check order. */
function checkGaming(n: 2 | 3, burned: string[] = []) {
  const sebi = new Sebi(0, { freeTalk: true, random: seeded(7) });
  const round = new ThermalRound();
  act(round, n);
  const w = world(round, { burned });
  inner(sebi).pose = { ...landmarks.patrol.gaming, yaw: 0 };
  inner(sebi).act = n;
  calm(sebi, round);
  assert.equal(inner(sebi).startCheck('gaming', w), true);
  const spots: string[] = [];
  for (let i = 0; i < 60 * HZ && sebi.snapshot().state === 'Check'; i++) {
    const spot = sebi.snapshot().check!.spot;
    if (spots.at(-1) !== spot) spots.push(spot);
    round.tick();
    sebi.tick(w);
  }
  assert.notEqual(sebi.snapshot().state, 'Check', 'the check ends');
  return { spots, burnedAfter: w.burned };
}

test('act 2 checks exactly one spot per room arrival (the nearest); burned spots are checked first', () => {
  const gaming = hideSpots.filter((spot) => spotRoom.get(spot.id) === 'gaming').map((spot) => spot.id);
  assert.equal(gaming.length, 2, 'gaming room has a bed and a wardrobe');
  const from = landmarks.patrol.gaming;
  const near = (id: string) => { const s = standSpot(id, from); return Math.hypot(s.x - from.x, s.z - from.z); };
  const [nearest, farthest] = [...gaming].sort((a, b) => near(a) - near(b));
  const fresh = checkGaming(2);
  assert.deepEqual(fresh.spots, [nearest]);
  assert.deepEqual(fresh.burnedAfter, [nearest], 'a checked spot is burned');
  assert.deepEqual(checkGaming(2, [farthest]).spots, [farthest], 'the burned one comes first');
});

test('act 3 checks every spot of the room, burned first', () => {
  const from = landmarks.patrol.gaming;
  const gaming = hideSpots.filter((spot) => spotRoom.get(spot.id) === 'gaming').map((spot) => spot.id);
  const near = (id: string) => { const s = standSpot(id, from); return Math.hypot(s.x - from.x, s.z - from.z); };
  const [nearest, farthest] = [...gaming].sort((a, b) => near(a) - near(b));
  assert.deepEqual(checkGaming(3).spots, [nearest, farthest]);
  assert.deepEqual(checkGaming(3, [farthest]).spots, [farthest, nearest]);
});

test('hold your breath: a hidden player holding breath stays hidden, one who lets go is found; 0.25 s grace', () => {
  for (const scenario of ['hold', 'none', 'late-ok', 'late-bad'] as const) {
    const { room, inside, place, seat } = roomRound();
    act(inside.round, 2);
    calm(inside.sebi, inside.round);
    place('rada', { x: 9.5, z: 3.8 });
    // Alex crawls under Sebi's bed from beside its head.
    place('alex', behind);
    assert.ok(canHide(behind, 'sebiBed'));
    room.hide('p0', 'sebiBed');
    assert.equal(seat('alex').hidden, 'sebiBed');
    inside.sebi.investigate(inFront);
    let holdTicks = 0, warned = false;
    for (let i = 0; i < 30 * HZ; i++) {
      const check = room.snapshot().sebi!.check;
      if (check?.phase === 'warn') warned = true;
      if (check?.phase === 'hold') holdTicks++;
      const breath = scenario === 'hold' ? check?.phase === 'hold'
        : scenario === 'none' ? false
        // The Room counts this check's hold ticks one ahead of the snapshot read here: `holdTicks + 1` on this tick.
        : scenario === 'late-ok' ? holdTicks + 1 > CHECK.graceTicks : holdTicks + 1 > CHECK.graceTicks + 1;
      room.input('p0', { x: 0, z: 0, yaw: 0, breath } as never);
      room.tick();
      if (warned && !room.snapshot().sebi!.check) break;
    }
    assert.ok(warned, `${scenario}: he warned first`);
    assert.ok(holdTicks >= CHECK.holdTicks - 1, `${scenario}: a 3 s hold (${holdTicks})`);
    const found = scenario === 'none' || scenario === 'late-bad';
    assert.equal(seat('alex').hidden, found ? undefined : 'sebiBed', scenario);
    if (found) assert.equal(room.snapshot().sebi!.target, 'alex', `${scenario}: caught`);
    else assert.notEqual(room.snapshot().sebi!.state, 'Lecture', scenario);
  }
});

test('act 3 hunts after the stare: never Routine, faster in the hall than in rooms', () => {
  const sebi = new Sebi(1, { freeTalk: true, random: seeded(3) });
  const round = new ThermalRound();
  act(round, 3);
  const w = world(round);
  (round as unknown as { phase: string }).phase = 'playing';
  sebi.flip();
  // His act 3 walk between rooms (the calm of his rhythm; a hunt is faster still, see m026-cycles).
  rhythmCalm(sebi);
  const states = new Set<string>();
  let hall = 0, rooms = 0, ticks = 0;
  for (; ticks < 300 * HZ; ticks++) {
    round.tick();
    sebi.tick(w);
    const s = sebi.snapshot();
    states.add(s.state);
    if (s.state === 'Hunt' && s.moving) {
      if (roomAt(s) === 'hall') hall = Math.max(hall, s.speed); else rooms = Math.max(rooms, s.speed);
    }
  }
  assert.ok(!states.has('Routine'), [...states].join());
  assert.ok(states.has('Hunt') && states.has('Check'));
  assert.ok(Math.abs(hall - HUNT.walk * HUNT.hallBoost) < 1e-9, `hall ${hall}`);
  assert.ok(Math.abs(rooms - HUNT.walk) < 1e-9, `rooms ${rooms}`);
  assert.ok(rooms > WALK_SPEED * RUN.threshold, 'quicker than a sneaking player');
});

test('act 2: running within 4.5 m is heard, walking (stick ≤ 0.62) is not', () => {
  for (const [stick, heard] of [[1, true], [RUN.threshold, false], [.5, false]] as const) {
    // No eject here: this is about the ears (whether he sees her is the eject tests' business).
    const { room, inside, place, seat } = roomRound(false);
    act(inside.round, 2);
    calm(inside.sebi, inside.round);
    // Rada behind Sebi in his room (out of sight), walking south toward the door.
    place('rada', behind);
    place('alex', { x: 9.5, z: 3.8 });
    const sebi = () => room.snapshot().sebi!;
    assert.ok(Math.hypot(behind.x - sebi().x, behind.z - sebi().z) < HEAR.unease);
    let investigated = false;
    for (let i = 0; i < HZ / 2; i++) {
      room.input('p1', { x: 0, z: stick, yaw: 0 });
      room.tick();
      if (sebi().state === 'Investigate') investigated = true;
    }
    assert.ok(Math.hypot(seat('rada').x - behind.x, seat('rada').z - behind.z) > .1, 'she moved');
    assert.equal(investigated, heard, `stick ${stick}`);
  }
});

test('released from an act 1 catch, the player wears the sweater: half speed for 5 s', () => {
  const { room, place, seat } = roomRound();
  place('alex', inFront);
  // Step 4: the catch ends after the kitchen lecture.
  let released = false;
  for (let i = 0; i < 80 * HZ && !released; i++) {
    answerLecture(room, 'p0');
    room.tick();
    released = room.snapshot().sebi!.lectures === 1;
  }
  assert.ok(released);
  assert.equal(seat('alex').sweater, true);
  const step = () => {
    const from = seat('alex');
    room.input('p0', { x: SWEATER_DIR.x, z: SWEATER_DIR.z, yaw: 0 });
    room.tick();
    return Math.hypot(seat('alex').x - from.x, seat('alex').z - from.z);
  };
  assert.ok(Math.abs(step() - WALK_SPEED / HZ * HABIT.sweaterSlow) < 1e-6, 'half speed');
  for (let i = 0; i < 5 * HZ; i++) room.tick();
  assert.equal(seat('alex').sweater, undefined);
  // Back to full speed (the kitchen floor north of the lecture spot is open).
  assert.ok(Math.abs(step() - WALK_SPEED / HZ) < 1e-6, 'full speed again');
});

/** Alex under Sebi's bed in act 2 while he investigates in his room and checks it. `each` runs every tick with the
 *  check phase seen before the tick; returns once the check is over. */
function bedCheck(each: (phase: string | undefined, room: Room) => void) {
  const { room, inside, place, seat } = roomRound();
  act(inside.round, 2);
  calm(inside.sebi, inside.round);
  place('rada', { x: 9.5, z: 3.8 });
  place('alex', behind);
  room.hide('p0', 'sebiBed');
  assert.equal(seat('alex').hidden, 'sebiBed');
  inside.sebi.investigate(inFront);
  let warned = false;
  for (let i = 0; i < 30 * HZ; i++) {
    const phase = room.snapshot().sebi!.check?.phase;
    if (phase === 'warn') warned = true;
    each(phase, room);
    room.tick();
    if (warned && !room.snapshot().sebi!.check) break;
  }
  assert.ok(warned);
  return { room, seat };
}

test('coming out during the warn or hold of a check keeps you in the spot, and you are found when it ends', () => {
  for (const when of ['warn', 'hold'] as const) {
    let tried = false, stayed = true;
    const { room, seat } = bedCheck((phase, r) => {
      if (phase === when && !tried) {
        tried = true;
        r.hide('p0', null);
        stayed = r.snapshot().players.find((p) => p.character === 'alex')!.hidden === 'sebiBed';
      }
      // Even holding breath afterwards does not save them.
      r.input('p0', { x: 0, z: 0, yaw: 0, breath: phase === 'hold' } as never);
    });
    assert.ok(tried && stayed, `${when}: still in the spot after USE`);
    assert.equal(seat('alex').hidden, undefined, `${when}: found`);
    assert.equal(room.snapshot().sebi!.target, 'alex', `${when}: caught`);
  }
});

test('a hidden player whose phone drops during the check counts as not holding breath and is found', () => {
  const { room, seat } = bedCheck((phase, r) => {
    if (phase === 'warn' && r.snapshot().players.find((p) => p.character === 'alex')!.connected) r.disconnect('p0');
  });
  assert.equal(seat('alex').connected, false);
  assert.equal(seat('alex').hidden, undefined, 'found');
  assert.equal(room.snapshot().sebi!.target, 'alex');
});

test('act 3: a player he just let go is spared for 4 s, then caught again', () => {
  const sebi = new Sebi(0, { freeTalk: true, random: seeded(5) });
  const round = new ThermalRound();
  act(round, 3);
  calm(sebi, round);
  const alex = { character: 'alex', connected: true, x: 0, z: 0, yaw: 0 } as Player;
  const w = world(round, { players: [alex] });
  sebi.flip();
  // Step 4: Alex stands 0.6 m in front of him (within grab), follows the ear walk, and answers 3/3 in the kitchen.
  const step = () => {
    const p = sebi.snapshot();
    const held = sebi.captive();
    if (held) Object.assign(alex, { x: held.x, z: held.z });
    else Object.assign(alex, { x: p.x - Math.sin(p.yaw) * .6, z: p.z - Math.cos(p.yaw) * .6 });
    const v = sebi.lecture?.view();
    if (v?.stage === 'pick') sebi.lecture!.answer(sebiAnswer(v));
    round.tick();
    sebi.tick(w);
  };
  let i = 0;
  for (; i < 30 * HZ && sebi.snapshot().state !== 'EjectPlayer'; i++) step();
  assert.equal(sebi.snapshot().target, 'alex', 'caught in the hunt');
  for (i = 0; i < 120 * HZ && sebi.snapshot().lectures === 0; i++) step();
  assert.equal(sebi.snapshot().lectures, 1, 'the lecture ends');
  const released = round.elapsed;
  for (i = 0; i < 20 * HZ && sebi.snapshot().state !== 'EjectPlayer'; i++) step();
  const again = round.elapsed - released;
  assert.equal(sebi.snapshot().state, 'EjectPlayer', 'chased again later');
  assert.ok(again >= HUNT.spareTicks, `not within 4 s (re-caught after ${again / HZ} s)`);
  assert.ok(again <= HUNT.spareTicks + 2 * HZ, `but right after (${again / HZ} s)`);
});

test('the gas bill is the full 10 s in act 2 too', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const round = new ThermalRound();
  act(round, 2);
  calm(sebi, round);
  const w = world(round);
  const index = routines[0].findIndex((stop) => stop.activity === 'bill');
  const stop = routines[0][index];
  // Walk into the bill stop as `advance` does in act 2 (from the stop before it).
  Object.assign(sebi as unknown as Record<string, unknown>, { stop: index - 1, habitDone: true, arrived: true, remaining: 1,
    pose: { x: routines[0][index - 1].x, z: routines[0][index - 1].z, yaw: 0 } });
  const random = () => .99;
  (sebi as unknown as { random: () => number }).random = random;
  const left: number[] = [];
  for (let i = 0; i < 60 * HZ; i++) {
    round.tick();
    sebi.tick(w);
    const l = sebi.snapshot().left;
    if (l !== undefined && left.at(-1) !== l) left.push(l);
    if (left.length && l === undefined) break;
  }
  assert.equal(stop.seconds, 10);
  assert.deepEqual(left, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
});
