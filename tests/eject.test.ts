import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import type { Player } from '../shared/protocol.ts';
import { HZ } from '../shared/constants.ts';
import { landmarks, roomAt } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import { sees } from '../server/navigation.ts';
import { behind, farHall, hallway, inFront, sebiStart, world } from './places.ts';

const code = 'ABCD';
type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; round: { temperature: number; heating: boolean } };

// Every round starts with Sebi watching anime at the foot of his bed, facing +z toward his dresser TV.
function round(characters = ['alex', 'rada']) {
  const room = new Room(code);
  characters.forEach((character, i) => {
    room.join('p' + i, code);
    room.pick('p' + i, character);
  });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const place = (character: string, x: number, z: number) => {
    for (const s of inside.sessions.values()) if (s.character === character) s.pose = { ...s.pose, x, z };
  };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  const sebi = () => room.snapshot().sebi!;
  const run = (seconds: number, until: () => boolean = () => false) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) room.tick();
    return until();
  };
  return { room, inside, place, seat, sebi, run };
}

test('the eject poses: one in front of him in his room, one behind him', () => {
  for (const at of [inFront, behind]) {
    assert.equal(roomAt(at), 'sebi');
    assert.equal(blocked(at, []), false);
  }
  assert.equal(sees(sebiStart, inFront, [], []), true);
  assert.ok(Math.hypot(inFront.x - sebiStart.x, inFront.z - sebiStart.z) > 1, 'beyond grab range');
  assert.equal(sees(sebiStart, behind, [], []), false);
  assert.equal(roomAt(hallway), 'hall');
  assert.equal(blocked(hallway, []), false);
});

test('a player Sebi sees in his room is grabbed by the ear and walked out to the hallway', () => {
  const { room, place, seat, sebi, run } = round();
  place('alex', inFront.x, inFront.z);
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  assert.equal(sebi().target, 'alex');
  assert.ok(sebi().speed > 2, 'he hurries while chasing');
  assert.ok(run(3, () => seat('alex').held === 'ear'), 'he reaches and grabs the player');
  assert.equal(sebi().speed, 1.4, 'then walks the player out at his normal pace');
  const grabbed = seat('alex');
  for (let i = 0; i < HZ; i++) {
    room.input('p0', { x: 1, z: 0, yaw: 0, seq: 100 + i });
    room.interact('p0', 'light');
    room.tick();
  }
  assert.ok(Math.hypot(seat('alex').x - grabbed.x, seat('alex').z - grabbed.z) > 0, 'the held player moves with Sebi, not with the stick');
  assert.equal(room.snapshot().dark.length, 0, 'a held player cannot use anything');
  let wall = 0;
  const done = run(20, () => {
    if (blocked(seat('alex'), room.snapshot().closed)) wall++;
    return sebi().ejections === 1;
  });
  assert.ok(done, 'the eject finishes');
  assert.equal(wall, 0, 'the held player never stands inside a wall or furniture');
  assert.equal(seat('alex').held, undefined);
  assert.equal(roomAt(seat('alex')), 'hall');
  assert.ok(Math.hypot(sebi().x - landmarks.ejectDrop.x, sebi().z - landmarks.ejectDrop.z) < .2, 'released at the hallway drop point');
  assert.equal(sebi().state, 'Routine');
  assert.equal(sebi().target, null);
  assert.equal(seat('rada').held, undefined, 'the other player is untouched');
  // M-024 step 2: released before 16 °C, the player wears Sebi's sweater: half speed for 5 s.
  assert.equal(seat('alex').sweater, true);
  room.input('p0', { x: 0, z: -1, yaw: 0, seq: 500 });
  const free = seat('alex');
  room.tick();
  assert.ok(Math.hypot(seat('alex').x - free.x, seat('alex').z - free.z) > .02, 'released player moves again (slowed)');
});

test('a player behind Sebi in his room is not seen and not ejected', () => {
  const { room, place, sebi, run } = round();
  place('alex', behind.x, behind.z);
  run(5);
  assert.notEqual(sebi().state, 'EjectPlayer');
  assert.equal(sebi().ejections, 0);
  void room;
});

test('a player outside his room is never ejected, even in full view', () => {
  const { room, place, sebi, run } = round();
  room.tick();
  place('alex', hallway.x, hallway.z);
  // He walks past on his way to the kitchen: make sure he really looked at the player.
  let seen = 0;
  run(40, () => { if (sebi().seen.includes('alex')) seen++; return false; });
  assert.ok(seen > 0, 'he saw the player in the hall');
  assert.equal(sebi().ejections, 0);
  assert.equal(sebi().target, null);
});

test('he gives up when the player escapes his room or he loses them in the dark', () => {
  const escape = round();
  escape.place('alex', inFront.x, inFront.z);
  escape.room.tick();
  assert.equal(escape.sebi().state, 'EjectPlayer');
  escape.place('alex', hallway.x, hallway.z);
  escape.room.tick();
  assert.equal(escape.sebi().state, 'Routine');
  assert.equal(escape.sebi().target, null);

  // Keep the player 1.5 m ahead of him (out of reach, beyond dark sight) so only the lost sight can end the chase.
  const chaseFor = (lightsOff: boolean) => {
    const r = round();
    r.place('alex', inFront.x, inFront.z);
    r.room.tick();
    assert.equal(r.sebi().state, 'EjectPlayer');
    if (lightsOff) (r.room as unknown as { dark: string[] }).dark.push('sebi');
    const away = r.run(4, () => {
      const s = r.sebi();
      const options = [1.5, -1.5].map((d) => ({ x: s.x - Math.sin(s.yaw) * d, z: s.z - Math.cos(s.yaw) * d }));
      const at = options.find((o) => roomAt(o) === 'sebi')!;
      assert.ok(at, 'the player stays in his room');
      r.place('alex', at.x, at.z);
      return s.state !== 'EjectPlayer';
    });
    return { away, held: r.seat('alex').held };
  };
  const dark = chaseFor(true);
  assert.ok(dark.away, 'after two seconds without seeing the player he goes back to his routine');
  assert.equal(dark.held, undefined);
  assert.equal(chaseFor(false).away, false, 'control: with the light on he keeps chasing');
});

test('alerts wait while he ejects someone, then he goes to the thermostat', () => {
  const { room, inside, place, sebi, run } = round();
  place('alex', inFront.x, inFront.z);
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  inside.round.heating = true;
  inside.round.temperature = 5;
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer', 'the 5 °C alert does not interrupt the eject');
  assert.equal(sebi().alerts, 0);
  assert.ok(run(25, () => sebi().ejections === 1));
  room.tick();
  room.tick();
  assert.equal(sebi().state, 'GoToThermostat', 'after the release he answers the alert');
  assert.ok(sebi().alerts >= 1);
});

test('an eject that interrupts the walk to the thermostat resumes it afterwards', () => {
  const heat = new ThermalRound();
  const sebi = new Sebi(0);
  const players: Player[] = [];
  // Hold-to-heat: a scripted holder keeps USE down while `held`; in v2 Sebi no longer switches anything off.
  let held = false;
  const step = () => { heat.tick({ holders: held ? 1 : 0, windows: 0, away: false }); sebi.tick(world({ round: heat, closed: [], dark: [], players })); };
  // Send him to the far end of the hallway first, then start the heating.
  assert.equal(roomAt(farHall), 'hall');
  sebi.investigate(farHall);
  for (let i = 0; i < 12 * HZ && roomAt(sebi.snapshot()) !== 'hall'; i++) step();
  for (let i = 0; i < 2 * HZ; i++) step();
  held = true;
  step();
  assert.equal(sebi.snapshot().state, 'GoToThermostat');
  // Wait until he steps into his room, then stand right in front of him.
  for (let i = 0; i < 10 * HZ && roomAt(sebi.snapshot()) !== 'sebi'; i++) step();
  assert.equal(roomAt(sebi.snapshot()), 'sebi');
  players.push({ character: 'alex', connected: true, yaw: 0, x: 0, z: 0 });
  // He turns at the doorway: keep the player a step ahead of his current heading until he notices.
  for (let i = 0; i < HZ && sebi.snapshot().state !== 'EjectPlayer'; i++) {
    const at = sebi.snapshot();
    Object.assign(players[0], { x: at.x - Math.sin(at.yaw) * 1.1, z: at.z - Math.cos(at.yaw) * 1.1 });
    step();
  }
  assert.equal(sebi.snapshot().state, 'EjectPlayer');
  assert.equal(heat.heating, true);
  for (let i = 0; i < 25 * HZ && sebi.snapshot().ejections === 0; i++) {
    const held = sebi.captive();
    if (held) Object.assign(players[0], { x: held.x, z: held.z });
    step();
  }
  assert.equal(sebi.snapshot().ejections, 1);
  assert.equal(sebi.snapshot().state, 'GoToThermostat', 'he goes back to the thermostat he was heading for');
  const visits = sebi.snapshot().visits;
  for (let i = 0; i < 10 * HZ && sebi.snapshot().visits === visits; i++) step();
  assert.equal(sebi.snapshot().visits, visits + 1, 'and reaches it (v2: arriving switches nothing off)');
});

test('alerts missed during a lecture or eject fire as one alert, one trip to the thermostat', () => {
  // Found by the M-006 Sebi sims: three alerts fired on back-to-back ticks after a long lecture.
  const sebi = new Sebi(0, { ejects: false });
  const heat = new ThermalRound();
  const busy = sebi as unknown as { state: string };
  sebi.tick(world({ round: heat, closed: [], dark: [], players: [] }));
  busy.state = 'Lecture';
  (sebi as unknown as { lecture: { started: boolean; done: boolean; tick(): void } }).lecture =
    { started: true, done: false, tick() {} };
  (heat as unknown as { temperature: number }).temperature = 21;
  for (let i = 0; i < 5; i++) sebi.tick(world({ round: heat, closed: [], dark: [], players: [] }));
  assert.equal(sebi.snapshot().alerts, 0, 'nothing while he is busy');
  (sebi as unknown as { resume(w: unknown): void }).resume(world({ round: heat, closed: [], dark: [], players: [] }));
  sebi.tick(world({ round: heat, closed: [], dark: [], players: [] }));
  sebi.tick(world({ round: heat, closed: [], dark: [], players: [] }));
  sebi.tick(world({ round: heat, closed: [], dark: [], players: [] }));
  assert.equal(sebi.snapshot().state, 'GoToThermostat');
  assert.equal(sebi.snapshot().alerts, 5, '5, 10, 13, 16, 19 °C all counted');
  assert.equal(sebi.snapshot().nextAlert, 22);
});

test('a chased player whose phone drops is let go', () => {
  const { room, place, sebi, run } = round();
  place('alex', inFront.x, inFront.z);
  assert.ok(run(1, () => sebi().state === 'EjectPlayer'));
  room.disconnect('p0');
  run(1);
  assert.notEqual(sebi().state, 'EjectPlayer');
  assert.equal(sebi().ejections, 0);
});
