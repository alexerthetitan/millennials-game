import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ } from '../shared/constants.ts';
import { landmarks } from '../shared/level/apartment.ts';
import { answerLecture, calm, closeWindows, keepRadiatorsOpen, skipErrand, stickToward, walkTo, uncaught } from './places.ts';

// These scripted rounds test heat and results; Sebi's ear eject has its own tests.
function start() {
  const room = new Room('CODE', undefined, { ejects: false });
  room.join('a','CODE');
  room.join('b','CODE');
  room.pick('a', 'alex');
  room.pick('b', 'rada');
  room.navigate('select');
  room.navigate(1);
  return room;
}

test('walk to a radiator, turn the valve, keep the thermostat on, win, return and replay with saved progress', () => {
  const room = start();
  // M-030: two players heat faster (PACE); this round counts his trips at the M-026 pace.
  (room as unknown as { round: ThermalRound }).round = new ThermalRound();
  // Step 6: the thermostat stays on the wall (the red-door errand has its own tests).
  skipErrand(room);
  const inside = room as unknown as { open: string[]; stat: { on: boolean } };
  assert.equal(room.snapshot().heating, false, 'every radiator starts closed');
  assert.equal(room.snapshot().heat!.thermostat.on, true, 'the thermostat starts on');
  const alex = () => room.snapshot().players.find((p) => p.character === 'alex')!;
  const rada = () => room.snapshot().players.find((p) => p.character === 'rada')!;
  // M-026: Alex walks to Sebi's radiator under the window and holds USE on the valve for 2.5 s.
  const valve = { x: .55, z: 2.0 };
  assert.ok(walkTo(valve, alex, (x, z) => room.input('a', { x, z, yaw: 0 }), () => room.tick()), 'walks to the radiator');
  room.interact('a', 'radiator');
  room.tick();
  assert.equal(room.snapshot().heat!.open.length, 0, 'a tap does not open it');
  const west = Math.PI / 2;
  for (let i = 0; i < 3 * HZ && !room.snapshot().heat!.open.includes('sebi'); i++) {
    room.input('a', { x: 0, z: 0, yaw: west, hold: true } as never);
    room.tick();
  }
  assert.deepEqual(room.snapshot().heat!.open, ['sebi'], 'held 2.5 s: open');
  assert.equal(room.snapshot().heating, true);
  // The other seven are opened by hand in their own tests; here they open at once, and Rada keeps the thermostat on:
  // whenever Sebi switches it off she walks over and taps it.
  inside.open = ['sebi', 'living', 'kitchen', 'andrei', 'gaming', 'bath', 'bath2', 'hall'];
  // The alert trips are what this round counts; his hunts have their own tests (m026-cycles).
  calm(room);
  let offs = 0;
  const back = (socket: string, me: () => { x: number; z: number }, to: { x: number; z: number }) => {
    if (Math.hypot(me().x - to.x, me().z - to.z) < .05) return true;
    const [x, z] = stickToward(me(), to);
    room.input(socket, { x, z, yaw: 0 });
    return false;
  };
  for (let i = 0; i < 15 * 60 * HZ && room.playing; i++) {
    const heat = room.snapshot().heat!;
    if (!heat.thermostat.on && back('b', rada, landmarks.thermostat) && room.snapshot().sebi?.state !== 'GoToThermostat') {
      room.interact('b', 'thermostat');
      if (room.snapshot().heat!.thermostat.on) offs++;
    }
    back('a', alex, valve);
    answerLecture(room, 'a');
    answerLecture(room, 'b');
    uncaught(room);
    closeWindows(room);
    keepRadiatorsOpen(room);
    room.tick();
  }
  assert.ok(offs >= 3, `Rada switched it back on ${offs} times`);
  // Act 3 has no fixed alert trips any more: he goes for the heat at most every 25 s and catches what he sees.
  assert.ok((room.snapshot().sebi?.visits ?? 0) >= 4);
  assert.ok((room.snapshot().sebi?.alerts ?? 0) >= 4);
  assert.equal(room.snapshot().phase, 'won');
  assert.deepEqual(room.snapshot().participants, ['alex', 'rada']);
  assert.equal(room.snapshot().cleared, true);
  assert.equal(room.navigate('select').ok, true);
  assert.equal(room.navigate(2).ok, false);
  assert.equal(room.navigate(1).ok, true);
  const state = room.snapshot();
  assert.equal(state.sebi?.visits, 0);
  assert.deepEqual([state.tick, state.temperature, state.heating, state.cleared], [0,0,false,true]);
});

test('a loss never unlocks a level and allows everyone back to the lobby', () => {
  const room = start();
  (room as unknown as { round: ThermalRound }).round.fail();
  room.tick();
  assert.equal(room.snapshot().phase, 'lost');
  assert.equal(room.snapshot().cleared, false);
  assert.equal(room.navigate('select').ok, true);
  assert.equal(room.navigate('lobby').ok, true);
});
