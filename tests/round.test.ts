import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.ts';
import { ROUND } from '../shared/constants.ts';
import { nearby } from '../shared/level/motion.ts';
import { landmarks, roomAt } from '../shared/level/apartment.ts';
import { answerLecture, center, closeWindows, facing, piece, skipErrand, stickToward, walkTo } from './places.ts';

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

test('walk from couch to bedroom, heat, win, return and replay with saved progress', () => {
  const room = start();
  // Step 6: the thermostat stays on the wall (the red-door errand has its own tests), so heat runs 0 → 23.
  skipErrand(room);
  room.interact('a', 'thermostat');
  assert.equal(room.snapshot().heating, false);
  // Right behind the thermostat wall, in the bath: out of reach.
  const throughWall = { x: 5.1, z: landmarks.thermostat.z };
  assert.equal(roomAt(throughWall), 'bath');
  assert.equal(nearby(throughWall).thermostat, false);
  const alex = () => room.snapshot().players.find((p) => p.character === 'alex')!;
  assert.ok(walkTo(landmarks.thermostat, alex, (x, z) => room.input('a', {x, z, yaw: 0}), () => room.tick()), 'walks to the thermostat');
  assert.equal(roomAt(alex()), 'sebi');
  // Hold-to-heat: a tap does nothing; USE held in the input stream while facing the dial heats.
  room.interact('a', 'thermostat');
  room.tick();
  assert.equal(room.snapshot().heating, false, 'a tap does not heat');
  const dial = center(piece('thermostat').box);
  const hold = () => room.input('a', { x: 0, z: 0, yaw: facing(alex(), dial), hold: true } as never);
  hold();
  room.tick();
  assert.equal(room.snapshot().heating, true);
  assert.equal(room.snapshot().sebi?.state, 'GoToThermostat');
  // M-024 step 2: in act 3 Sebi catches whoever he sees, so a lone holder is lectured at the dial. Rada comes over
  // and holds as well; she keeps heating while he deals with Alex.
  const rada = () => room.snapshot().players.find((p) => p.character === 'rada')!;
  assert.ok(walkTo(landmarks.thermostat, rada, (x, z) => { hold(); room.input('b', { x, z, yaw: 0 }); }, () => room.tick()), 'rada walks over');
  const holdRada = () => room.input('b', { x: 0, z: 0, yaw: facing(rada(), dial), hold: true } as never);
  // Step 4: a catch is the ear walk to the kitchen and a lecture; after 16 °C a midnight one where 0–1 right makes
  // a ghost and two ghosts lose the run. Both answer Sebi's way (3/3: they survive).
  // Released in the kitchen, each walks back to the dial and holds again.
  const back = (socket: string, me: () => { x: number; z: number }, holdNow: () => void) => {
    if (Math.hypot(me().x - landmarks.thermostat.x, me().z - landmarks.thermostat.z) < .05) { holdNow(); return; }
    const [x, z] = stickToward(me(), landmarks.thermostat);
    room.input(socket, { x, z, yaw: 0 });
  };
  // Two holders heat at 1.5x: 23 degrees take 23 x riseTicks / 1.5 (5.1 min at 20 s a degree) plus the catches,
  // so the loop runs up to the whole 15 min clock and stops at the result.
  for (let i = 0; i < ROUND.durationTicks && room.playing; i++) {
    back('a', alex, hold);
    back('b', rada, holdRada);
    answerLecture(room, 'a');
    answerLecture(room, 'b');
    closeWindows(room);
    room.tick();
  }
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

test('idle timeout never unlocks a level and allows everyone back to the lobby', () => {
  const room = start();
  for (let i = 0; i < ROUND.durationTicks; i++) room.tick();
  assert.equal(room.snapshot().phase, 'lost');
  assert.equal(room.snapshot().cleared, false);
  assert.equal(room.navigate('select').ok, true);
  assert.equal(room.navigate('lobby').ok, true);
});
