import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HEAT, HZ, ROUND } from '../shared/constants.ts';
import { landmarks, roomAt, rooms } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import { nearby } from '../shared/level/motion.ts';
import { atHallSwitch, facing } from './places.ts';

// M-024 step 1 (M-026: radiators instead of hold-to-heat): the 16 °C flip (power cut, Sebi stares, one sting to every screen).
const code = 'ABCD';
type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; round: ThermalRound; open: string[];
  stat: { on: boolean; tape: number; carried: boolean; room: string } };
/** M-026: every radiator open and the thermostat kept on (a player switches it back at once): the fastest heat. */
const heatAll = (inside: Inside) => {
  inside.open = rooms.map((r) => r.id);
  // (M-026 step 7: a moved, taped thermostat is put back and untaped too.)
  Object.assign(inside.stat, { on: true, tape: 0, carried: false, room: 'sebi' });
};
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

test('at 16 °C the power goes, switches die, Sebi stares into his room camera for 4 s, and one sting goes out', () => {
  const { room, inside, place } = start();
  place('alex', atDial);
  place('rada', atHallSwitch.player);
  assert.equal(nearby(atHallSwitch.player).light, 'hall');
  room.interact('two', 'light');
  assert.deepEqual(room.snapshot().dark, ['hall'], 'before the flip the switch works');
  room.interact('two', 'light');
  assert.deepEqual(room.snapshot().dark, []);
  assert.equal(room.takeSting(), undefined);

  inside.round.temperature = ACTS.horror - 1;
  heatAll(inside);
  let flipped = false;
  for (let i = 0; i < HEAT.degreeTicks + 1 && !flipped; i++) {
    heatAll(inside);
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

  for (let i = 0; i < 3 * HEAT.degreeTicks; i++) room.tick();
  assert.equal(room.takeSting(), undefined, 'no second sting');
  assert.equal(room.snapshot().flipTick, state.flipTick);
  assert.ok(room.snapshot().temperature >= ACTS.horror);
});

test('a replay resets the act, the darkness and the stings', () => {
  const { room, inside, place } = start();
  place('alex', atDial);
  inside.round.temperature = ACTS.horror - 1;
  heatAll(inside);
  for (let i = 0; i < HEAT.degreeTicks + 1 && room.snapshot().act < 3; i++) { heatAll(inside); room.tick(); }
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
