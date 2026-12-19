import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, ROUND } from '../shared/constants.ts';
import { landmarks, roomAt, rooms } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import { nearby } from '../shared/level/motion.ts';
import { atHallSwitch, center, facing, farHall, piece } from './places.ts';

// M-024 step 1: hold-to-heat in the Room, and the 16 °C flip (power cut, Sebi stares, one sting to every screen).
const code = 'ABCD';
type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; round: ThermalRound };
const dial = center(piece('thermostat').box);
const atDial = landmarks.thermostat;

function start() {
  // Ejects off: the holders stand in Sebi's room; the ear walk has its own tests.
  const room = new Room(code, undefined, { ejects: false });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    room.join(socket, code);
    room.pick(socket, character);
  }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const place = (character: string, at: { x: number; z: number }) => {
    for (const s of inside.sessions.values()) if (s.character === character) s.pose = { ...s.pose, x: at.x, z: at.z };
  };
  const socketOf = { alex: 'one', rada: 'two' } as const;
  /** Send this tick's input: standing still, looking along `yaw`, USE held or not. */
  const input = (character: 'alex' | 'rada', yaw: number, hold: boolean) =>
    room.input(socketOf[character], { x: 0, z: 0, yaw, seq: inside.round.elapsed + 1, hold } as never);
  return { room, inside, place, input };
}

test('in reach and facing the dial, a held USE heats; a tap on the thermostat does nothing', () => {
  assert.equal(roomAt(atDial), 'sebi');
  assert.equal(nearby(atDial).thermostat, true);
  const { room, inside, place, input } = start();
  place('alex', atDial);
  room.interact('one', 'thermostat');
  for (let i = 0; i < ROUND.riseTicks + 1; i++) room.tick();
  assert.equal(inside.round.temperature, 0, 'a tap does not heat');
  for (let i = 0; i < ROUND.riseTicks; i++) {
    input('alex', facing(atDial, dial), true);
    room.tick();
  }
  assert.equal(inside.round.temperature, 1, 'held in reach, facing the dial: +1 °C in 6 s');
  assert.equal(room.snapshot().heating, true);
});

test('holding needs reach, facing the dial and a live input stream', () => {
  const { room, inside, place, input } = start();
  place('alex', farHall);
  assert.equal(roomAt(farHall), 'hall');
  for (let i = 0; i < 2 * ROUND.riseTicks; i++) {
    input('alex', facing(farHall, dial), true);
    room.tick();
  }
  assert.equal(inside.round.temperature, 0, 'out of reach: no heat');
  assert.equal(room.snapshot().heating, false);
  place('alex', atDial);
  for (let i = 0; i < 2 * ROUND.riseTicks; i++) {
    input('alex', facing(atDial, dial) + Math.PI, true);
    room.tick();
  }
  assert.equal(inside.round.temperature, 0, 'looking away: no heat');
  for (let i = 0; i < 2 * ROUND.riseTicks; i++) {
    input('alex', facing(atDial, dial), false);
    room.tick();
  }
  assert.equal(inside.round.temperature, 0, 'not held: no heat');
  // One held input, then silence: the hold goes stale after a quarter second.
  input('alex', facing(atDial, dial), true);
  for (let i = 0; i < 2 * ROUND.riseTicks; i++) room.tick();
  assert.equal(inside.round.temperature, 0, 'a stale hold does not heat');
  assert.equal(room.snapshot().heating, false);
});

test('two players holding heat at 1.5x: a degree in riseTicks / 1.5 (13.35 s at 20 s a degree)', () => {
  const { room, inside, place, input } = start();
  const beside = { x: atDial.x, z: atDial.z + .3 };
  assert.equal(nearby(beside).thermostat, true);
  place('alex', atDial);
  place('rada', beside);
  let ticks = 0;
  while (inside.round.temperature === 0 && ticks < ROUND.riseTicks) {
    input('alex', facing(atDial, dial), true);
    input('rada', facing(beside, dial), true);
    room.tick();
    ticks++;
  }
  assert.equal(ticks, Math.ceil(ROUND.riseTicks / (1 + ROUND.extraHolder)));
});

test('at 16 °C the power goes, switches die, Sebi stares into his room camera for 4 s, and one sting goes out', () => {
  const { room, inside, place, input } = start();
  place('alex', atDial);
  place('rada', atHallSwitch.player);
  assert.equal(nearby(atHallSwitch.player).light, 'hall');
  room.interact('two', 'light');
  assert.deepEqual(room.snapshot().dark, ['hall'], 'before the flip the switch works');
  room.interact('two', 'light');
  assert.deepEqual(room.snapshot().dark, []);
  assert.equal(room.takeSting(), undefined);

  inside.round.temperature = ACTS.horror - 1;
  let flipped = false;
  for (let i = 0; i < ROUND.riseTicks + 1 && !flipped; i++) {
    input('alex', facing(atDial, dial), true);
    room.tick();
    flipped = room.snapshot().act === 3;
  }
  assert.ok(flipped, 'act 3 at 16 °C');
  const state = room.snapshot();
  assert.equal(state.temperature, ACTS.horror);
  assert.equal(state.flipTick, state.tick);
  assert.deepEqual([...state.dark].sort(), rooms.map((r) => r.id).sort(), 'every room dark');

  assert.equal(room.takeSting(), state.flipTick, 'takeSting hands over the flip tick');
  assert.equal(room.takeSting(), undefined, 'exactly once');

  const sebi = state.sebi!;
  assert.equal(sebi.state, 'Stare');
  const lens = feeds.find((feed) => feed.id === roomAt(sebi));
  assert.ok(lens, `a camera in ${roomAt(sebi)}`);
  const want = facing(sebi, lens);
  const off = Math.abs(Math.atan2(Math.sin(sebi.yaw - want), Math.cos(sebi.yaw - want)));
  assert.ok(off < 1e-6, `faces the camera (off by ${off} rad)`);

  const at = { x: sebi.x, z: sebi.z };
  let stare = 1;
  while (room.snapshot().sebi!.state === 'Stare' && stare < 10 * HZ) {
    room.tick();
    const now = room.snapshot().sebi!;
    if (now.state !== 'Stare') break;
    assert.equal(now.x, at.x, 'stands still');
    assert.equal(now.z, at.z);
    stare++;
  }
  // Snapshots show the stare for 79 ticks (3.95 s) of ACTS.stareTicks = 80: it counts down on the flip tick itself.
  assert.ok(Math.abs(stare - ACTS.stareTicks) <= 1, `stare lasted ${stare} ticks`);
  assert.notEqual(room.snapshot().sebi!.state, 'Stare');

  room.interact('two', 'light');
  assert.ok(room.snapshot().dark.includes('hall'), 'the hall switch does nothing after the flip');
  for (let i = 0; i < 30 * HZ; i++) room.tick();
  room.interact('two', 'light');
  assert.equal(room.snapshot().dark.length, rooms.length, 'still dead 30 s later');

  for (let i = 0; i < 3 * ROUND.riseTicks; i++) {
    input('alex', facing(atDial, dial), true);
    room.tick();
  }
  assert.equal(room.takeSting(), undefined, 'no second sting');
  assert.equal(room.snapshot().flipTick, state.flipTick);
  assert.ok(room.snapshot().temperature >= ACTS.horror);
});

test('a replay resets the act, the darkness and the stings', () => {
  const { room, inside, place, input } = start();
  place('alex', atDial);
  inside.round.temperature = ACTS.horror - 1;
  for (let i = 0; i < ROUND.riseTicks + 1; i++) {
    input('alex', facing(atDial, dial), true);
    room.tick();
  }
  assert.equal(room.snapshot().act, 3);
  for (let i = 0; i < ROUND.durationTicks && room.playing; i++) room.tick();
  assert.equal(room.snapshot().phase, 'lost');
  assert.equal(room.navigate('replay').ok, true);
  const fresh = room.snapshot();
  assert.equal(fresh.act, 1);
  assert.equal(fresh.flipTick, undefined);
  assert.deepEqual(fresh.dark, []);
  assert.equal(room.takeSting(), undefined, 'an unsent sting from the last round is dropped');
});
