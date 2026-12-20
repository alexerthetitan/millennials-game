// M-024 step 5, "Ghosts" (Task 24 step 5, gameplay v2 §8b): a 0–1/3 midnight lecture makes a ghost for the rest of the
// run (also across a reconnect); a ghost watches the room cameras and knocks on radiators (a loud lure, 20 s per ghost,
// 10 s between any two knocks), never interrupting a hiding check at the spot, a lecture, an ear walk or his walk to
// the thermostat. The red-room ping has nothing to show until step 6: it must do nothing and keep its cooldown.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, GHOST, HZ, ROUND, SEBI, WALK_SPEED } from '../shared/constants.ts';
import { radiators, roomAt } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import type { SebiState } from '../shared/protocol.ts';
import { ro } from '../shared/strings.ro.ts';
import { facing, sebiAnswer, skipErrand } from './places.ts';

type Pose = { x: number; z: number; yaw: number };
type Session = { character: string | null; pose: Pose; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; sebi: Sebi };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const away = { x: 3.6, z: 10.3 };

function setup(characters = ['alex', 'rada']) {
  const room = new Room('ABCD');
  const tokens = characters.map((character, i) => {
    const joined = room.join('p' + i, 'ABCD');
    room.pick('p' + i, character);
    return joined.ok ? joined.token : '';
  });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.sebi = new Sebi(0, { random: seeded(11) });
  const socket = (character: string) => 'p' + characters.indexOf(character);
  const session = (character: string) => [...inside.sessions.values()].find((s) => s.character === character)!;
  const place = (character: string, at: Partial<Pose>) => { const s = session(character); s.pose = { ...s.pose, ...at }; };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  const sebi = () => room.snapshot().sebi!;
  const plans: Record<string, boolean[] | undefined> = {};
  const run = (seconds: number, until: () => boolean = () => false, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) {
      for (const character of characters) {
        const view = room.lectureView(socket(character)), plan = plans[character];
        if (!plan || !view) continue;
        if (view.stage === 'pick' && plan[view.index] !== undefined) {
          room.answer(socket(character), plan[view.index] ? sebiAnswer(view) : 1 - sebiAnswer(view));
        } else if (view.stage === 'verdict') room.answer(socket(character), 0);
      }
      each();
      room.tick();
    }
    return until();
  };
  const knock = (character: string, where: string) => room.ghost(socket(character), { kind: 'knock', room: where });
  for (const c of characters) place(c, away);
  return { room, inside, tokens, socket, session, place, seat, sebi, run, plans, knock };
}
type Setup = ReturnType<typeof setup>;

function toMidnight(t: Setup) {
  Object.assign(t.inside.round, { act: 3, temperature: 16, flipTick: t.inside.round.elapsed + 1 });
  // Step 6: this file is about the hunt after the stare, not the red-door errand (tests/m024-reddoor.test.ts).
  skipErrand(t.room);
  (t.inside.sebi as unknown as { alerts: number }).alerts = SEBI.alerts.filter((a) => a <= 16).length;
  // M-029: this file is about his hunt, not the ceiling moment (tests/m029-horror.test.ts) or the director.
  (t.inside.sebi as unknown as { ceilings: number }).ceilings = 2;
  (t.inside as unknown as { director: { nextAt: number } }).director.nextAt = Infinity;
  t.room.tick();
  assert.ok(t.run(ACTS.stareTicks / HZ + 1, () => t.sebi().state !== 'Stare'));
}

/** Stand `character` next to Sebi and talk: he takes them by the ear. */
function talk(t: Setup, character: string) {
  const s = t.sebi();
  for (let k = 0; k < 16; k++) {
    const angle = s.yaw + k * Math.PI / 8;
    const at = { x: s.x - Math.sin(angle) * .9, z: s.z - Math.cos(angle) * .9 };
    if (blocked(at, t.room.snapshot().closed) || roomAt(at) !== roomAt(s)) continue;
    t.place(character, { ...at, yaw: facing(at, s) });
    t.room.use(t.socket(character), { kind: 'talk', yaw: facing(at, s), id: 'sebi' });
    assert.equal(t.sebi().state, 'EjectPlayer');
    return;
  }
  throw new Error('no free floor next to Sebi');
}

/** Alex loses the midnight lecture 0/3 and is a ghost. */
function ghostAlex(t: Setup) {
  toMidnight(t);
  talk(t, 'alex');
  t.plans.alex = [false, false, false];
  assert.ok(t.run(60, () => !!t.seat('alex').ghost), 'Alex became a ghost');
  t.plans.alex = undefined;
  t.place('alex', away);
}

/** Run until Sebi is in `state`, then knock in the gaming room (far from him) and see whether he turns. */
function knockDuring(t: Setup, ghost: string) {
  const before = t.sebi().state;
  t.knock(ghost, 'gaming');
  t.room.tick();
  return { before, after: t.sebi().state };
}

test('every room has a radiator (M-026: 8, towel rails in the baths, a panel in the hall); the ghost constants are 20 s, 10 s and 70 %', () => {
  assert.deepEqual([...radiators].sort(), ['andrei', 'bath', 'bath2', 'gaming', 'hall', 'kitchen', 'living', 'sebi']);
  assert.equal(GHOST.cooldownTicks, 20 * HZ);
  assert.equal(GHOST.gapTicks, 10 * HZ);
  assert.equal(GHOST.speed, .7);
});

test('a 0/3 ghost stays a ghost through a reconnect; a new run clears it and the knock', () => {
  const t = setup();
  ghostAlex(t);
  assert.equal(t.room.snapshot().phase, 'playing', 'Rada is still alive');
  assert.equal(t.knock('alex', 'gaming'), undefined);
  assert.ok(t.room.snapshot().knock);
  t.room.disconnect('p0');
  t.room.tick();
  const back = t.room.join('p9', 'ABCD', t.tokens[0]);
  assert.equal(back.ok, true);
  t.room.tick();
  assert.equal(t.seat('alex').ghost, true, 'still a ghost after the reconnect');
  assert.equal(t.seat('alex').connected, true);
  assert.equal(t.seat('alex').knockIn, 20, 'the cooldown survives too');
  t.inside.round.fail();
  t.room.tick();
  assert.equal(t.room.navigate('replay').ok, true);
  const next = t.room.snapshot();
  assert.equal(next.players.find((p) => p.character === 'alex')!.ghost, undefined, 'alive again in the new run');
  assert.equal(next.players.find((p) => p.character === 'alex')!.knockIn, undefined);
  assert.equal(next.knock, undefined);
});

test('a knock: the snapshot carries it and the 20 s rest; Sebi walks to that room and looks', () => {
  const t = setup();
  t.session('alex').ghost = true;
  const at = t.room.snapshot().tick;
  t.knock('alex', 'gaming');
  assert.deepEqual(t.room.snapshot().knock, { room: 'gaming', tick: at });
  assert.equal(t.seat('alex').knockIn, 20);
  assert.equal(t.seat('rada').knockIn, undefined, 'the living carry no ghost timers');
  t.room.tick();
  assert.equal(t.sebi().state, 'Investigate');
  assert.ok(t.run(40, () => roomAt(t.sebi()) === 'gaming' && !t.sebi().moving), 'he reaches the gaming room');
  const now = t.room.snapshot().tick;
  assert.equal(t.seat('alex').knockIn, Math.max(0, Math.ceil((at + GHOST.cooldownTicks - now) / HZ)), 'counts down');
});

test('knocks only on a radiator: junk is refused and keeps the cooldown', () => {
  const t = setup();
  t.session('alex').ghost = true;
  for (const where of ['nowhere', '', 'red', 'balcony']) {
    t.knock('alex', where);
    assert.equal(t.room.snapshot().knock, undefined, where);
    assert.equal(t.seat('alex').knockIn, 0, where);
  }
  t.room.ghost('p0', null as never);
  t.room.ghost('p0', { kind: 'dance' } as never);
  t.room.ghost('p0', { kind: 'knock', room: { toString: () => 'gaming' } } as never);
  t.room.tick();
  assert.equal(t.room.snapshot().knock, undefined);
  t.knock('alex', 'kitchen');
  assert.equal(t.room.snapshot().knock?.room, 'kitchen');
});

test('the living cannot knock; nobody knocks outside a round', () => {
  const t = setup();
  t.knock('rada', 'gaming');
  t.room.tick();
  assert.equal(t.room.snapshot().knock, undefined);
  assert.notEqual(t.sebi().state, 'Investigate');
  t.session('alex').ghost = true;
  t.inside.round.fail();
  t.room.tick();
  assert.equal(t.room.snapshot().phase, 'lost');
  t.knock('alex', 'gaming');
  assert.equal(t.room.snapshot().knock, undefined);
});

test('per-ghost cooldown: a second knock within 20 s is refused, the next one after 20 s works', () => {
  const t = setup();
  t.session('alex').ghost = true;
  t.knock('alex', 'gaming');
  const first = t.room.snapshot().knock!.tick;
  t.run(15);
  t.knock('alex', 'living');
  assert.equal(t.room.snapshot().knock!.tick, first, 'refused at 15 s');
  assert.equal(t.seat('alex').knockIn, 5);
  t.run(5);
  assert.equal(t.seat('alex').knockIn, 0);
  t.knock('alex', 'living');
  assert.deepEqual(t.room.snapshot().knock, { room: 'living', tick: first + 20 * HZ });
});

test('shared gap: three ghosts cannot knock within 10 s of each other; a refused knock costs nothing', () => {
  const t = setup(['alex', 'rada', 'klax']);
  t.session('alex').ghost = t.session('klax').ghost = true;
  t.knock('alex', 'gaming');
  const first = t.room.snapshot().knock!.tick;
  t.run(5);
  t.knock('klax', 'living');
  assert.equal(t.room.snapshot().knock!.tick, first, 'refused 5 s after the last knock');
  assert.equal(t.seat('klax').knockIn, 0, 'Klax’s own rest is untouched');
  t.run(5);
  t.knock('klax', 'living');
  assert.deepEqual(t.room.snapshot().knock, { room: 'living', tick: first + 10 * HZ });
  // Over a minute of both hammering every tick: never two knocks closer than 10 s, each ghost at most every 20 s.
  const knocks: { room: string; tick: number }[] = [];
  let last = t.room.snapshot().knock!.tick;
  t.run(60, () => false, () => {
    t.knock('alex', 'sebi');
    t.knock('klax', 'andrei');
    const k = t.room.snapshot().knock!;
    if (k.tick !== last) { knocks.push(k); last = k.tick; }
  });
  const ticks = [first + 10 * HZ, ...knocks.map((k) => k.tick)];
  for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i] - ticks[i - 1] >= GHOST.gapTicks, `gap ${i}`);
  assert.ok(knocks.length >= 5 && knocks.length <= 6, `${knocks.length} knocks in 60 s`);
});

test('a knock does not pull him off a hiding check at the spot, an ear walk, a lecture or the thermostat walk', () => {
  // At the spot (warn or hold): he finishes his look.
  const check = setup();
  check.session('alex').ghost = true;
  toMidnight(check);
  assert.ok(check.run(60, () => !!check.sebi().check && check.sebi().check!.phase !== 'coming'), 'he checks a spot');
  const atSpot = knockDuring(check, 'alex');
  assert.equal(atSpot.after, 'Check', 'still checking the spot');
  assert.equal(check.room.snapshot().knock?.room, 'gaming', 'the knock itself happened (and is spent)');
  // On the thermostat walk.
  const thermo = setup();
  thermo.session('alex').ghost = true;
  thermo.inside.sebi.summon();
  assert.equal(thermo.sebi().state, 'GoToThermostat');
  assert.equal(knockDuring(thermo, 'alex').after, 'GoToThermostat');
  // The ear walk and the lecture: Alex is caught, Klax is the ghost.
  const ear = setup(['alex', 'rada', 'klax']);
  ear.session('klax').ghost = true;
  talk(ear, 'alex');
  assert.equal(knockDuring(ear, 'klax').after, 'EjectPlayer' as SebiState);
  assert.ok(ear.run(60, () => ear.sebi().state === 'Lecture'));
  ear.run(GHOST.cooldownTicks / HZ);
  assert.equal(knockDuring(ear, 'klax').after, 'Lecture' as SebiState);
});

test('a knock DOES turn him while he walks toward a check (coming) and in the hunt', () => {
  const t = setup();
  t.session('alex').ghost = true;
  toMidnight(t);
  assert.equal(t.sebi().state, 'Hunt');
  assert.equal(knockDuring(t, 'alex').after, 'Investigate');
});

test('the red-room ping with nothing to show (act 1; act 3 with the thermostat out of the ice) does nothing and keeps its cooldown', () => {
  const t = setup();
  t.session('alex').ghost = true;
  const before = JSON.stringify({ ...t.room.snapshot(), players: undefined });
  t.room.ghost('p0', { kind: 'ping' });
  assert.equal(JSON.stringify({ ...t.room.snapshot(), players: undefined }), before);
  assert.equal(t.seat('alex').pingIn, 0, 'act 1');
  toMidnight(t);
  const state = t.sebi().state;
  for (let i = 0; i < 5; i++) t.room.ghost('p0', { kind: 'ping' });
  t.room.tick();
  assert.equal(t.seat('alex').pingIn, 0, 'act 3: nothing pinged, nothing spent');
  assert.equal(t.sebi().state, state);
});

test('a hacked ghost: input moves it at 70 % at most, makes no noise, and it cannot hide, use doors or answer', () => {
  const t = setup(['alex', 'rada', 'klax']);
  t.session('alex').ghost = true;
  toMidnight(t);
  t.place('alex', { x: 6.0, z: 5.6 });
  const from = t.seat('alex');
  let seq = 0;
  t.run(1, () => false, () => t.room.input('p0', { x: 1, z: 0, yaw: 0, seq: ++seq }));
  const moved = Math.hypot(t.seat('alex').x - from.x, t.seat('alex').z - from.z);
  assert.ok(moved > 0 && moved <= WALK_SPEED * GHOST.speed + 1e-6, `moved ${moved.toFixed(2)} m in 1 s`);
  assert.notEqual(t.sebi().state, 'Investigate', 'a running ghost is not heard');
  const closed = [...t.room.snapshot().closed];
  t.room.interact('p0', 'door', 'andrei');
  t.room.interact('p0', 'light', 'hall');
  assert.deepEqual(t.room.snapshot().closed, closed);
  t.room.hide('p0', 'andreiBed');
  assert.equal(t.seat('alex').hidden, undefined);
  // Rada is lectured; the ghost's answers do not count for her.
  talk(t, 'rada');
  assert.ok(t.run(60, () => t.room.lectureView('p1')?.stage === 'pick'));
  const view = t.room.lectureView('p1')!;
  assert.equal(t.room.lectureView('p0'), null, 'the ghost sees no lecture of its own');
  t.room.answer('p0', sebiAnswer(view));
  assert.equal(t.room.lectureView('p1')!.stage, 'pick', 'Rada’s pick untouched');
  assert.equal(t.room.lectureView('p1')!.index, view.index);
});

test('a living player’s win is everyone’s; all of this round’s players ghosts: lost, "Sebi v-a prins pe toți!"', () => {
  const t = setup();
  t.session('alex').ghost = true;
  // Step 6: at 23 °C the thermostat must be back on the wall, or nothing heats.
  skipErrand(t.room);
  Object.assign(t.inside.round, { temperature: ROUND.target, holdTicks: ROUND.holdTicks - 3 });
  // M-026: an open radiator with the thermostat on keeps the finale going.
  (t.inside as unknown as { open: string[] }).open = ['living'];
  t.run(1, () => t.room.snapshot().phase !== 'playing');
  const won = t.room.snapshot();
  assert.equal(won.phase, 'won');
  assert.ok(won.participants!.includes('alex'), 'the ghost is in the win');
  const lost = setup();
  ghostAlex(lost);
  lost.session('rada').ghost = true;
  lost.room.tick();
  const end = lost.room.snapshot();
  assert.equal(end.phase, 'lost');
  assert.equal(end.allOut, true);
  assert.equal(ro.loseGhosts, 'Sebi v-a prins pe toți!');
  const timeUp = setup();
  timeUp.inside.round.elapsed = ROUND.durationTicks - 1;
  timeUp.run(1, () => timeUp.room.snapshot().phase !== 'playing');
  assert.equal(timeUp.room.snapshot().phase, 'lost');
  assert.equal(timeUp.room.snapshot().allOut, undefined, 'a plain loss is "A expirat timpul!"');
});
