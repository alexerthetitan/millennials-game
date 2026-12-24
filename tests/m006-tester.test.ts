// M-006 tester cases (subagent): edges the eject / lecture / hide tests do not cover.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ, LECTURE, ROUND } from '../shared/constants.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';
import { roomAt } from '../shared/level/apartment.ts';
import { canHide } from '../shared/level/motion.ts';
import type { LectureView, Player } from '../shared/protocol.ts';
import { sees } from '../server/navigation.ts';
import { answerLecture, atHallSwitch, byAndreiBed, farHall, inFront, lightSwitch, sebiStart, world } from './places.ts';

type Pose = { x: number; z: number; yaw: number };
type Inside = {
  sessions: Map<string, { character: string | null; pose: Pose; hidden?: string }>;
  sebi: { pose: Pose; investigate: Sebi['investigate'] };
  round: ThermalRound;
  dark: string[];
};

const sebiAnswer = (view: LectureView) => view.answers.indexOf(sebiTakes.find((t) => t.take === view.take)!.answerSebi);
// inFront: ahead of Sebi at his anime stop, inside his room. byAndreiBed: beside Andrei's bed (tests/places.ts).
// Under the gaming-room bed, and Rada at the light switch inside Sebi's doorway, in his cone while he chases inFront.
const byGamingBed = { x: 3.0, z: 10.9 };
const atSebiSwitch = { x: 4.45, z: 3.9 };
// Just inside Andrei's doorway; walking west he looks across the room at the bed.
const andreiDoorway = { x: 4.9, z: 6.2, yaw: Math.PI / 2 };

/** Sockets a (alex) and b (rada); Sebi on routine `variant` so runs are repeatable. */
function round(variant = 0) {
  const room = new Room('ABCD');
  const tokens: Record<string, string> = {};
  for (const [socket, character] of [['a', 'alex'], ['b', 'rada']]) {
    const joined = room.join(socket, 'ABCD');
    assert.ok(joined.ok);
    tokens[socket] = joined.token;
    room.pick(socket, character);
  }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.sebi = new Sebi(variant) as unknown as Inside['sebi'];
  const place = (character: string, pose: Partial<Pose>) => {
    for (const s of inside.sessions.values()) if (s.character === character) s.pose = { ...s.pose, ...pose };
  };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  const sebi = () => room.snapshot().sebi!;
  const run = (seconds: number, until: () => boolean = () => false) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) room.tick();
    return until();
  };
  return { room, inside, tokens, place, seat, sebi, run };
}

/** Alex at the hall light switch, Sebi 0.9 m away in the hall looking at him: one light flick = caught. Step 4: he
 *  takes the ear and walks Alex to the kitchen, where the lecture starts. */
function lectured() {
  const r = round();
  r.place('alex', atHallSwitch.player);
  r.inside.sebi.pose = { ...atHallSwitch.sebi };
  r.room.tick();
  assert.ok(r.sebi().seen.includes('alex'));
  r.room.interact('a', 'light');
  assert.equal(r.sebi().state, 'EjectPlayer');
  assert.ok(r.run(30, () => r.room.lectureView('a')?.stage === 'pick'));
  assert.equal(r.sebi().state, 'Lecture');
  return r;
}

/** Ends the round on the next tick (time runs out). */
function timeUp(inside: Inside) { inside.round.elapsed = ROUND.durationTicks - 1; }

// Step 4 replaced "still walked out (to the hall), released": the walk now ends in the kitchen with a lecture that
// runs on its timeouts while the phone is gone; the reconnected phone gets it and answers.
test('a held player whose phone drops is still walked to the kitchen, lectured, released, and plays on after reconnecting', () => {
  const { room, place, seat, sebi, run, tokens } = round();
  place('alex', inFront);
  assert.ok(run(4, () => seat('alex').held === 'ear'));
  room.disconnect('a');
  assert.equal(seat('alex').connected, false);
  assert.ok(run(30, () => sebi().ejections === 1), 'the ear walk reaches the kitchen with the phone gone');
  assert.equal(seat('alex').held, 'lecture');
  assert.equal(roomAt(seat('alex')), 'kitchen');
  const back = room.join('a2', 'ABCD', tokens.a);
  assert.ok(back.ok && back.character === 'alex', 'same seat after reconnecting');
  assert.ok(room.lectureView('a2'), 'the new phone gets the lecture');
  assert.ok(run(70, () => { answerLecture(room, 'a2'); return sebi().lectures === 1; }), 'the lecture ends');
  assert.equal(seat('alex').held, undefined);
  assert.equal(sebi().state, 'Routine');
  const free = seat('alex');
  room.input('a2', { x: -1, z: 0, yaw: 0, seq: 1 });
  room.tick();
  // M-024 step 2: the sweater halves the speed for 5 s after a release before 16 °C.
  assert.ok(Math.hypot(seat('alex').x - free.x, seat('alex').z - free.z) > .02, 'walks again from the new socket');
});

test('a chase whose target drops ends cleanly: Sebi is back on his routine and nobody is left held', () => {
  const { room, place, seat, sebi, run } = round();
  place('alex', inFront);
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  room.disconnect('a');
  assert.ok(run(25, () => sebi().state !== 'EjectPlayer'), 'the eject ends (released or given up)');
  assert.equal(seat('alex').held, undefined);
  assert.equal(sebi().target, null);
  assert.ok(sebi().ejections <= 1);
});

test('a lectured player whose phone drops keeps the lecture; the new socket gets it, the old one is dead', () => {
  const { room, run, sebi, seat, tokens } = lectured();
  const take = room.lectureView('a')!.take;
  room.disconnect('a');
  assert.equal(room.lectureView('a'), null, 'nothing goes to a closed socket');
  room.tick();
  assert.equal(seat('alex').held, 'lecture', 'still frozen while offline');
  assert.ok(room.join('a2', 'ABCD', tokens.a).ok);
  const view = room.lectureView('a2')!;
  assert.equal(view.take, take, 'the reconnected phone resumes the same take');
  room.answer('a', sebiAnswer(view));
  assert.equal(room.lectureView('a2')!.stage, 'pick', 'the old socket cannot answer');
  room.answer('a2', sebiAnswer(view));
  assert.equal(room.lectureView('a2')!.stage, 'right');
  assert.ok(run(10, () => sebi().lectures === 1 || room.lectureView('a2')?.stage === 'pick'));
});

test('an abandoned lecture times out on its own when nobody answers and Sebi goes back to his routine', () => {
  const { room, run, sebi, seat } = lectured();
  room.disconnect('a');
  const cap = (LECTURE.pickTicks + LECTURE.fullTicks + LECTURE.verdictTicks) / HZ;
  assert.ok(!run(cap - 3, () => sebi().lectures === 1), 'still lecturing just before the cap');
  assert.ok(run(5, () => sebi().lectures === 1), `done by ${cap} s without any answer`);
  assert.equal(seat('alex').held, undefined);
  assert.equal(sebi().state, 'Routine');
});

test('answers from the other phone or an unknown socket never touch the lecture', () => {
  const { room } = lectured();
  const before = room.lectureView('a')!;
  for (const socket of ['b', 'ghost', '']) for (const choice of [0, 1]) room.answer(socket, choice);
  assert.deepEqual(room.lectureView('a'), before);
  // Drive it into the verdict stage, then try again from Rada's phone.
  room.answer('a', 1 - sebiAnswer(before));
  for (let i = 0; i < LECTURE.fullTicks; i++) room.tick();
  assert.equal(room.lectureView('a')!.stage, 'verdict');
  const verdict = room.lectureView('a')!;
  room.answer('b', 0);
  room.answer('b', 1);
  assert.equal(room.lectureView('a')!.stage, 'verdict');
  assert.equal(room.lectureView('a')!.index, verdict.index);
  assert.equal(room.lectureView('b'), null);
});

test('time running out mid-eject, mid-lecture and while hidden: the replay starts everyone free and visible', () => {
  // Alex held by the ear, Rada under the gaming-room bed.
  const ear = round();
  ear.place('alex', inFront);
  assert.ok(canHide(byGamingBed, 'gamingBed'));
  ear.place('rada', byGamingBed);
  ear.room.hide('b', 'gamingBed');
  assert.ok(ear.run(4, () => ear.seat('alex').held === 'ear'));
  assert.equal(ear.seat('rada').hidden, 'gamingBed');
  timeUp(ear.inside);
  ear.room.tick();
  assert.equal(ear.room.snapshot().phase, 'lost');
  assert.equal(ear.room.navigate('replay').ok, true);
  for (const c of ['alex', 'rada']) {
    assert.equal(ear.seat(c).held, undefined, c + ' not held');
    assert.equal(ear.seat(c).hidden, undefined, c + ' not hidden');
  }
  assert.equal(ear.sebi().state, 'Routine');
  assert.equal(ear.sebi().ejections, 0);
  const start = ear.seat('alex');
  ear.room.input('a', { x: 1, z: 0, yaw: 0, seq: 1 });
  ear.room.tick();
  assert.ok(Math.hypot(ear.seat('alex').x - start.x, ear.seat('alex').z - start.z) > .05, 'Alex walks in the new round');

  // Alex in a lecture when time runs out.
  const talk = lectured();
  timeUp(talk.inside);
  talk.room.tick();
  assert.equal(talk.room.snapshot().phase, 'lost');
  assert.equal(talk.room.lectureView('a'), null, 'the lecture screen closes with the round');
  talk.room.answer('a', 0);
  assert.equal(talk.room.navigate('replay').ok, true);
  assert.equal(talk.room.lectureView('a'), null);
  assert.equal(talk.seat('alex').held, undefined);
  assert.equal(talk.sebi().state, 'Routine');
  assert.equal(talk.sebi().lectures, 0);
});

test('the result screen does not show a lectured player as still held', () => {
  const talk = lectured();
  timeUp(talk.inside);
  talk.room.tick();
  assert.equal(talk.room.snapshot().phase, 'lost');
  assert.equal(talk.seat('alex').held, undefined);
});

test('two players in the same bed (M-074: only when a dropped phone comes back to it); both are invisible and each comes out where they went in', () => {
  const { room, inside, place, seat, sebi } = round();
  const radaPose = { x: 3.3, z: 7.4, yaw: Math.PI };
  assert.ok(canHide(byAndreiBed, 'andreiBed') && canHide(radaPose, 'andreiBed'));
  place('alex', byAndreiBed);
  place('rada', radaPose);
  room.hide('a', 'andreiBed');
  room.hide('b', 'andreiBed');
  assert.equal(seat('alex').hidden, 'andreiBed');
  assert.equal(seat('rada').hidden, undefined, 'one player per place');
  for (const s of inside.sessions.values()) if (s.character === 'rada') (s as { hidden?: string }).hidden = 'andreiBed';
  assert.equal(seat('rada').hidden, 'andreiBed');
  // Sebi in the doorway of Andrei's room walking west into it (a standing Sebi snaps to his stop's heading).
  for (const at of [byAndreiBed, radaPose]) assert.ok(sees(andreiDoorway, at, [], []), 'both are in his cone from the doorway');
  const look = () => {
    inside.sebi.pose = { ...andreiDoorway };
    inside.sebi.investigate({ x: andreiDoorway.x - 1, z: andreiDoorway.z });
    room.tick();
  };
  for (let i = 0; i < HZ; i++) {
    look();
    assert.deepEqual(sebi().seen, []);
  }
  room.hide('a', null);
  assert.equal(seat('alex').hidden, undefined);
  assert.equal(seat('rada').hidden, 'andreiBed', 'Rada stays hidden when Alex comes out');
  assert.deepEqual([seat('alex').x, seat('alex').z], [byAndreiBed.x, byAndreiBed.z]);
  assert.deepEqual([seat('rada').x, seat('rada').z], [radaPose.x, radaPose.z]);
  look();
  assert.ok(sebi().seen.includes('alex') && !sebi().seen.includes('rada'), 'control: out of the bed Alex is seen from there');
});

test('hidden in a dark room, Sebi walking right past the bed never sees them (control: unhidden he does)', () => {
  const walkPast = (hide: boolean) => {
    const { room, inside, place, sebi } = round();
    place('alex', byAndreiBed);
    if (hide) room.hide('a', 'andreiBed');
    inside.dark.push('andrei');
    inside.sebi.pose = { ...andreiDoorway };
    inside.sebi.investigate({ x: 2.6, z: 7.2 });
    let seen = 0, closest = Infinity;
    for (let i = 0; i < 12 * HZ; i++) {
      room.tick();
      const s = sebi();
      closest = Math.min(closest, Math.hypot(s.x - byAndreiBed.x, s.z - byAndreiBed.z));
      if (s.seen.includes('alex')) seen++;
      assert.equal(s.target, null);
    }
    return { seen, closest, ejections: sebi().ejections, lectures: sebi().lectures };
  };
  const open = walkPast(false);
  assert.ok(open.closest < 1, `he passes within ${open.closest.toFixed(2)} m`);
  assert.ok(open.seen > 0, 'unhidden, he sees Alex up close even in the dark');
  const hidden = walkPast(true);
  assert.equal(hidden.seen, 0);
  assert.equal(hidden.ejections + hidden.lectures, 0);
});

test('a prank in front of Sebi while he ejects someone starts no lecture', () => {
  const { room, place, seat, sebi, run } = round();
  place('alex', inFront);
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  // Rada at the light switch inside his room doorway, flicking it in front of him while he is busy with Alex.
  assert.ok(Math.hypot(atSebiSwitch.x - lightSwitch('sebi').x, atSebiSwitch.z - lightSwitch('sebi').z) < 1.25);
  place('rada', atSebiSwitch);
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  assert.ok(sebi().seen.includes('rada'), 'he sees Rada');
  room.interact('b', 'light');
  assert.deepEqual(room.snapshot().dark, ['sebi'], 'the light did change');
  assert.equal(sebi().state, 'EjectPlayer');
  assert.equal(sebi().target, 'alex');
  assert.equal(seat('rada').held, undefined);
  assert.equal(room.lectureView('b'), null);
  room.interact('b', 'light');
  assert.ok(run(30, () => sebi().ejections === 1));
  assert.equal(sebi().target, 'alex', 'the kitchen lecture is Alex’s');
  assert.equal(room.lectureView('b'), null);
});

test('while he lectures one player he ignores another in his room, then ejects them once the lecture ends', () => {
  const { room, inside, place, seat, sebi, run } = lectured();
  // Move Sebi into his room facing Rada, who stands in front of him.
  inside.sebi.pose = { ...sebiStart };
  place('rada', inFront);
  run(2);
  assert.ok(sebi().seen.includes('rada'), 'he sees Rada');
  assert.equal(sebi().state, 'Lecture', 'but finishes the lecture first');
  assert.equal(seat('rada').held, undefined);
  for (let i = 0; i < 30 * HZ && sebi().lectures === 0; i++) {
    const v = room.lectureView('a');
    if (v?.stage === 'pick') room.answer('a', sebiAnswer(v));
    inside.sebi.pose.yaw = sebiStart.yaw;
    place('rada', inFront);
    room.tick();
  }
  assert.equal(sebi().lectures, 1);
  assert.ok(run(1, () => sebi().state === 'EjectPlayer'));
  assert.equal(sebi().target, 'rada');
});

test('a lecture that interrupts the walk to the thermostat resumes it afterwards', () => {
  const heat = new ThermalRound();
  const sebi = new Sebi(0);
  const players: Player[] = [];
  // Hold-to-heat: a scripted holder keeps USE down while `held`; in v2 Sebi no longer switches anything off.
  let held = false;
  const step = () => { heat.tick({ radiators: held ? 1 : 0, windows: 0, away: false }); sebi.tick(world({ round: heat, closed: [], dark: [], players })); };
  sebi.investigate(farHall);
  for (let i = 0; i < 12 * HZ && roomAt(sebi.snapshot()) !== 'hall'; i++) step();
  for (let i = 0; i < 2 * HZ; i++) step();
  held = true;
  sebi.summon();
  step();
  assert.equal(sebi.snapshot().state, 'GoToThermostat');
  players.push({ character: 'alex', connected: true, yaw: 0, x: 0, z: 0 });
  // Keep Alex a step ahead of him in the hallway until he sees them, then Alex "pranks".
  for (let i = 0; i < HZ && !sebi.snapshot().seen.includes('alex'); i++) {
    const at = sebi.snapshot();
    Object.assign(players[0], { x: at.x - Math.sin(at.yaw) * 1.0, z: at.z - Math.cos(at.yaw) * 1.0 });
    step();
  }
  assert.ok(sebi.snapshot().seen.includes('alex'));
  assert.notEqual(roomAt(players[0]), 'sebi');
  assert.equal(sebi.prank(players[0]), true);
  // Step 4: the prank starts the chase; the ear walk and the kitchen lecture follow.
  assert.equal(sebi.snapshot().state, 'EjectPlayer');
  for (let i = 0; i < 80 * HZ && sebi.snapshot().lectures === 0; i++) {
    const held = sebi.captive();
    if (held) Object.assign(players[0], { x: held.x, z: held.z });
    const v = sebi.lecture?.view();
    if (v?.stage === 'pick') sebi.lecture!.answer(sebiAnswer(v));
    step();
  }
  assert.equal(sebi.snapshot().lectures, 1);
  assert.equal(sebi.snapshot().state, 'GoToThermostat', 'he heads back to the thermostat');
  const visits = sebi.snapshot().visits;
  for (let i = 0; i < 15 * HZ && sebi.snapshot().visits === visits; i++) step();
  assert.equal(sebi.snapshot().visits, visits + 1, 'and reaches it (v2: arriving switches nothing off)');
});
