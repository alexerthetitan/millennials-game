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

type Pose = { x: number; z: number; yaw: number };
type Inside = {
  sessions: Map<string, { character: string | null; pose: Pose; hidden?: string }>;
  sebi: { pose: Pose; investigate: Sebi['investigate'] };
  round: ThermalRound;
  dark: string[];
};

const sebiAnswer = (view: LectureView) => view.answers.indexOf(sebiTakes.find((t) => t.take === view.take)!.answerSebi);
const inFront = { x: 2.0, z: 8.75 }; // 2.2 m ahead of Sebi at his anime stop, inside his room
const byAndreiBed = { x: 7.3, z: 10.0, yaw: Math.PI / 2 };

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

/** Alex at the hall light switch, Sebi 0.9 m away in the hall looking at him: one light flick = lecture. */
function lectured() {
  const r = round();
  r.place('alex', { x: 4.8, z: 4.6 });
  r.inside.sebi.pose = { x: 5.6, z: 5.0, yaw: Math.PI / 2 };
  r.room.tick();
  assert.ok(r.sebi().seen.includes('alex'));
  r.room.interact('a', 'light');
  assert.equal(r.sebi().state, 'Lecture');
  assert.ok(r.run(5, () => r.room.lectureView('a')?.stage === 'pick'));
  return r;
}

/** Ends the round on the next tick (time runs out). */
function timeUp(inside: Inside) { inside.round.elapsed = ROUND.durationTicks - 1; }

test('a held player whose phone drops is still walked out, released, and plays on after reconnecting', () => {
  const { room, place, seat, sebi, run, tokens } = round();
  place('alex', inFront);
  assert.ok(run(4, () => seat('alex').held === 'ear'));
  room.disconnect('a');
  assert.equal(seat('alex').connected, false);
  assert.ok(run(25, () => sebi().ejections === 1), 'the eject finishes with the phone gone');
  assert.equal(seat('alex').held, undefined);
  assert.equal(roomAt(seat('alex')), 'hall');
  assert.equal(sebi().state, 'Routine');
  const back = room.join('a2', 'ABCD', tokens.a);
  assert.ok(back.ok && back.character === 'alex', 'same seat after reconnecting');
  const free = seat('alex');
  room.input('a2', { x: 0, z: -1, yaw: 0, seq: 1 });
  room.tick();
  assert.ok(Math.hypot(seat('alex').x - free.x, seat('alex').z - free.z) > .05, 'walks again from the new socket');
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

test('an abandoned lecture times out on its own after the one-minute cap and Sebi goes back to his routine', () => {
  const { room, run, sebi, seat } = lectured();
  room.disconnect('a');
  const cap = LECTURE.maxTicks / HZ;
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
  // Alex held by the ear, Rada under Marica's bed.
  const ear = round();
  ear.place('alex', inFront);
  ear.place('rada', { x: 10.7, z: 9.6 });
  ear.room.hide('b', 'maricaBed');
  assert.ok(ear.run(4, () => ear.seat('alex').held === 'ear'));
  assert.equal(ear.seat('rada').hidden, 'maricaBed');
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

test('two players can hide in the same bed; both are invisible and each comes out where they went in', () => {
  const { room, inside, place, seat, sebi } = round();
  const radaPose = { x: 7.3, z: 10.8, yaw: Math.PI / 2 };
  assert.ok(canHide(byAndreiBed, 'andreiBed') && canHide(radaPose, 'andreiBed'));
  place('alex', byAndreiBed);
  place('rada', radaPose);
  room.hide('a', 'andreiBed');
  room.hide('b', 'andreiBed');
  assert.equal(seat('alex').hidden, 'andreiBed');
  assert.equal(seat('rada').hidden, 'andreiBed');
  // Sebi in the doorway of Andrei's room walking toward the bed (a standing Sebi snaps to his stop's heading).
  const look = () => {
    inside.sebi.pose = { x: 7.4, z: 8.5, yaw: Math.PI };
    inside.sebi.investigate({ x: 7.4, z: 8.9 });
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
    inside.sebi.pose = { x: 7.4, z: 8.4, yaw: Math.PI };
    inside.sebi.investigate({ x: 7.6, z: 10.6 });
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
  // Rada at the light switch inside his room doorway, flicking it while he is busy with Alex.
  place('rada', { x: 4.6, z: 8.5 });
  room.interact('b', 'light');
  assert.deepEqual(room.snapshot().dark, ['sebi'], 'the light did change');
  assert.equal(sebi().state, 'EjectPlayer');
  assert.equal(sebi().target, 'alex');
  assert.equal(seat('rada').held, undefined);
  assert.equal(room.lectureView('b'), null);
  room.interact('b', 'light');
  assert.ok(run(25, () => sebi().ejections === 1));
  assert.equal(sebi().lectures, 0);
});

test('while he lectures one player he ignores another in his room, then ejects them once the lecture ends', () => {
  const { room, inside, place, seat, sebi, run } = lectured();
  // Move Sebi into his room facing Rada, who stands in front of him.
  inside.sebi.pose = { x: 3.8, z: 10, yaw: Math.PI / 2 };
  place('rada', inFront);
  run(2);
  assert.ok(sebi().seen.includes('rada'), 'he sees Rada');
  assert.equal(sebi().state, 'Lecture', 'but finishes the lecture first');
  assert.equal(seat('rada').held, undefined);
  for (let i = 0; i < 30 * HZ && sebi().lectures === 0; i++) {
    const v = room.lectureView('a');
    if (v?.stage === 'pick') room.answer('a', sebiAnswer(v));
    inside.sebi.pose.yaw = Math.PI / 2;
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
  const step = () => { heat.tick(); sebi.tick(heat, [], [], players); };
  sebi.investigate({ x: 8.4, z: 5.9 });
  for (let i = 0; i < 12 * HZ && roomAt(sebi.snapshot()) !== 'hall'; i++) step();
  for (let i = 0; i < 2 * HZ; i++) step();
  heat.toggle();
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
  assert.equal(sebi.snapshot().state, 'Lecture');
  for (let i = 0; i < 40 * HZ && !sebi.lecture?.done && sebi.snapshot().state === 'Lecture'; i++) {
    const v = sebi.lecture?.view();
    if (v?.stage === 'pick') sebi.lecture!.answer(sebiAnswer(v));
    step();
  }
  assert.equal(sebi.snapshot().lectures, 1);
  assert.equal(sebi.snapshot().state, 'GoToThermostat', 'he heads back to the thermostat');
  for (let i = 0; i < 15 * HZ && heat.heating; i++) step();
  assert.equal(heat.heating, false, 'and switches the heating off');
});
