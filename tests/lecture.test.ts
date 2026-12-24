import assert from 'node:assert/strict';
import test from 'node:test';
import { bind, type Hub } from '../server/bind.ts';
import { Lecture } from '../server/lecture.ts';
import { Room } from '../server/room.ts';
import { HZ, LECTURE } from '../shared/constants.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';
import type { LectureView, Snapshot } from '../shared/protocol.ts';
import { sees } from '../server/navigation.ts';
import { landmarks, roomAt, widen } from '../shared/level/apartment.ts';
import { blocked, nearby } from '../shared/level/motion.ts';
import { atHallSwitch, center, door, facing, inFront, sebiStart, world } from './places.ts';

const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sebiAnswer = (view: LectureView) => {
  const take = sebiTakes.find((t) => t.take === view.take)!;
  return view.answers.indexOf(take.answerSebi);
};
const ticks = (lecture: Lecture, n: number) => { for (let i = 0; i < n; i++) lecture.tick(); };

test('the takes file has the 20 takes from the vault note, complete, with comma-below letters', () => {
  assert.equal(sebiTakes.length, 20);
  assert.equal(new Set(sebiTakes.map((t) => t.id)).size, 20);
  for (const take of sebiTakes) {
    for (const field of ['id', 'topic', 'take', 'answerSebi', 'answerOther', 'fullTake'] as const) assert.ok(take[field].trim(), `${take.id}.${field}`);
    assert.notEqual(take.answerSebi, take.answerOther);
    assert.ok(take.answerSebi.length <= 44 && take.answerOther.length <= 44, `${take.id}: answers fit a phone button`);
    assert.doesNotMatch(JSON.stringify(take), /[\u015e\u015f\u0162\u0163]/, `${take.id} uses cedilla letters`);
    // Sebi must not guess there is a level about him (vault note v3): nothing about heat or the game.
    assert.doesNotMatch(Object.values(take).join(" "), /căldur|termostat|calorifer|grade|Sebi/i, `${take.id} gives the level away`);
  }
});

test('a lecture is four different takes with both answers in random order', () => {
  const lecture = new Lecture('alex', { random: seeded() });
  assert.equal(lecture.view().stage, 'coming');
  lecture.begin();
  const seen = new Set<string>();
  let sebiFirst = 0;
  while (!lecture.done) {
    const view = lecture.view();
    assert.equal(view.stage, 'pick');
    assert.equal(view.total, LECTURE.topics);
    seen.add(view.take);
    const take = sebiTakes.find((t) => t.take === view.take)!;
    assert.deepEqual([...view.answers].sort(), [take.answerSebi, take.answerOther].sort());
    assert.equal(view.fullTake, undefined, 'the full take stays hidden until a wrong answer');
    if (view.answers[0] === take.answerSebi) sebiFirst++;
    lecture.answer(sebiAnswer(view));
    assert.equal(lecture.view().stage, 'right');
    ticks(lecture, LECTURE.rightTicks);
  }
  assert.equal(seen.size, LECTURE.topics);
  const orders = new Set(Array.from({ length: 40 }, (_, i) => {
    const l = new Lecture('alex', { random: seeded(i + 1) });
    const v = l.view();
    return v.answers[0] === sebiTakes.find((t) => t.take === v.take)!.answerSebi;
  }));
  assert.equal(orders.size, 2, 'Sebi’s answer is sometimes first, sometimes second');
  void sebiFirst;
});

test('M-089: right answers keep him talking, take after take; the first wrong one costs his full take and a verdict, and is the last', () => {
  const fast = new Lecture('alex', { random: seeded() });
  fast.begin();
  let fastTicks = 0;
  while (!fast.done) {
    if (fast.view().stage === 'pick') fast.answer(sebiAnswer(fast.view()));
    fast.tick();
    fastTicks++;
  }
  assert.equal(fastTicks, LECTURE.topics * LECTURE.rightTicks);

  const slow = new Lecture('rada', { random: seeded() });
  slow.begin();
  const view = slow.view();
  slow.answer(1 - sebiAnswer(view));
  assert.equal(slow.view().stage, 'full');
  assert.equal(slow.view().fullTake, sebiTakes.find((t) => t.take === view.take)!.fullTake);
  slow.answer(0);
  assert.equal(slow.view().stage, 'full', 'his full take cannot be skipped');
  ticks(slow, LECTURE.fullTicks);
  assert.equal(slow.view().stage, 'verdict');
  slow.answer(1);
  assert.equal(slow.view().stage, 'grumble', 'Nu makes him grumble');
  slow.answer(0);
  ticks(slow, LECTURE.grumbleTicks - 1);
  assert.equal(slow.view().stage, 'grumble', 'the grumbling costs its full time');
  slow.tick();
  assert.ok(slow.done, 'nothing more after a wrong answer');
  assert.deepEqual(slow.stats, { wrong: 1, disagreed: 1 });
  const agrees = new Lecture('rada', { random: seeded() });
  agrees.begin();
  agrees.answer(sebiAnswer(agrees.view()));
  ticks(agrees, LECTURE.rightTicks);
  agrees.answer(1 - sebiAnswer(agrees.view()));
  ticks(agrees, LECTURE.fullTicks);
  agrees.answer(0);
  assert.ok(agrees.done, 'De acord ends it at once');
});

test('no answer counts as wrong, no verdict counts as agreeing, and junk input is ignored', () => {
  const lecture = new Lecture('klax', { random: seeded() });
  lecture.answer(0);
  assert.equal(lecture.view().stage, 'coming', 'nothing to answer before Sebi arrives');
  lecture.begin();
  for (const junk of [2, -1, '0', null, 0.5, undefined]) lecture.answer(junk);
  assert.equal(lecture.view().stage, 'pick');
  assert.equal(lecture.view().seconds, LECTURE.pickTicks / HZ);
  ticks(lecture, LECTURE.pickTicks);
  assert.equal(lecture.view().stage, 'full');
  ticks(lecture, LECTURE.fullTicks + LECTURE.verdictTicks);
  assert.ok(lecture.done);
});

type Inside = { sessions: Map<string, { character: string | null; pose: { x: number; z: number; yaw: number } }>;
  sebi: { pose: { x: number; z: number; yaw: number } }; dark: string[]; closed: string[] };

test('the lecture poses: next to the hall switch in his sight, by the living door in his sight', () => {
  const { player, sebi } = atHallSwitch;
  assert.equal(roomAt(player), 'hall');
  assert.equal(roomAt(sebi), 'hall');
  assert.equal(blocked(player, []), false);
  assert.equal(nearby(player).light, 'hall');
  assert.equal(sees(sebi, player, [], []), true);
  assert.equal(roomAt(byLivingDoor.player), 'living');
  assert.equal(nearby(byLivingDoor.player).door, 'living');
  assert.equal(sees(byLivingDoor.sebi, byLivingDoor.player, [], []), true);
  assert.equal(roomAt(kitchen), 'kitchen');
  assert.equal(sees({ ...kitchen, yaw: facing(kitchen, player) }, player, [], []), false, 'the kitchen wall hides the hall switch');
});

// Alex in the living room right by its door; Sebi 0.9 m north of them facing south (his anime heading).
const byLivingDoor = { player: { x: widen(7.43), z: 4.4 }, sebi: { x: widen(7.43), z: 3.5, yaw: Math.PI } };
const kitchen = { x: widen(9.0), z: 6.4 };

// Sebi stands in the hallway facing south; Alex is 0.9 m away next to the hall light switch.
function caughtAtSwitch() {
  const room = new Room('ABCD');
  room.join('a', 'ABCD'); room.pick('a', 'alex');
  room.join('b', 'ABCD'); room.pick('b', 'rada');
  room.start();
  const inside = room as unknown as Inside;
  for (const s of inside.sessions.values()) {
    if (s.character === 'alex') s.pose = { ...s.pose, ...atHallSwitch.player };
  }
  inside.sebi.pose = { ...atHallSwitch.sebi };
  room.tick();
  return { room, inside, sebi: () => room.snapshot().sebi!, seat: (c: string) => room.snapshot().players.find((p) => p.character === c)! };
}

// Step 4: the in-place lecture is gone. A prank he sees starts the same catch as everything else: chase, ear,
// the walk to the kitchen, and the lecture there, face to face.
test('a prank he sees outside his room: chase, ear, walk to the kitchen, lecture there; frozen until the end', () => {
  const { room, inside, sebi, seat } = caughtAtSwitch();
  assert.ok(sebi().seen.includes('alex'));
  room.interact('a', 'light');
  assert.deepEqual(inside.dark, ['hall']);
  assert.equal(sebi().state, 'EjectPlayer');
  assert.equal(sebi().target, 'alex');
  for (let i = 0; i < 2 * HZ && seat('alex').held !== 'ear'; i++) room.tick();
  assert.equal(seat('alex').held, 'ear', 'he takes the ear');
  for (let i = 0; i < 30 * HZ && sebi().state !== 'Lecture'; i++) room.tick();
  assert.equal(sebi().state, 'Lecture');
  assert.equal(seat('alex').held, 'lecture');
  assert.equal(roomAt(seat('alex')), 'kitchen');
  assert.equal(roomAt(sebi()), 'kitchen');
  assert.ok(Math.hypot(seat('alex').x - landmarks.lecture.player.x, seat('alex').z - landmarks.lecture.player.z) < 1e-6);
  assert.equal(room.lectureView('b'), null, 'the other phone never gets the lecture');
  const view = room.lectureView('a')!;
  assert.equal(view.stage, 'pick');
  const start = seat('alex');
  room.input('a', { x: 1, z: 0, yaw: 0, seq: 50 });
  room.interact('a', 'light');
  room.tick();
  assert.deepEqual([seat('alex').x, seat('alex').z], [start.x, start.z], 'cannot walk away');
  assert.deepEqual(inside.dark, ['hall'], 'cannot use anything');
  for (let i = 0; i < 30 * HZ && room.lectureView('a'); i++) {
    const v = room.lectureView('a')!;
    if (v.stage === 'pick') room.answer('a', sebiAnswer(v));
    room.answer('b', 0);
    room.tick();
  }
  assert.equal(room.lectureView('a'), null);
  assert.equal(seat('alex').held, undefined);
  assert.equal(seat('alex').sweater, true, 'before 16 °C: the sweater after release');
  assert.equal(sebi().lectures, 1);
  assert.equal(sebi().state, 'Routine');
});

test('no lecture when Sebi does not see it, when nothing changed, or inside his room', () => {
  const unseen = caughtAtSwitch();
  // In the kitchen behind the wall: no line of sight to the hall switch.
  unseen.inside.sebi.pose = { ...kitchen, yaw: facing(kitchen, atHallSwitch.player) };
  unseen.room.tick();
  assert.equal(unseen.sebi().seen.includes('alex'), false);
  unseen.room.interact('a', 'light');
  assert.equal(unseen.sebi().state === 'Lecture', false);

  const idle = caughtAtSwitch();
  idle.room.interact('a', 'thermostat');
  assert.equal(idle.sebi().state === 'Lecture', false, 'out of reach of the thermostat nothing happens');
});

test('M-009: a phone that comes back after its lecture ended is told so (its old sheet must go)', () => {
  const room = new Room('ABCD');
  const got: (LectureView | null)[] = [];
  let connect: Parameters<Hub['on']>[1] = () => {};
  bind({ on: (_e, handle) => { connect = handle; }, to: () => ({ emit() {} }) as never }, room, 'url', 'qr');
  const on: Record<string, (...args: never[]) => void> = {};
  connect({ id: 'back', handshake: { headers: { origin: 'http://x:5174' } }, join() {},
    emit: (name: string, view: LectureView | null) => { if (name === 'lecture') got.push(view); },
    on: (name: string, h: (...args: never[]) => void) => { on[name] = h; } } as never);
  (on.join as (c: string, t: null, r: () => void) => void)('ABCD', null, () => {});
  assert.deepEqual(got, [null]);
});

test('the lecture screen goes privately to the lectured phone only', () => {
  const room = new Room('ABCD');
  const sent: Record<string, { lecture: (LectureView | null)[] }> = {};
  const publicStates: Snapshot[] = [];
  let connect: Parameters<Hub['on']>[1] = () => {};
  const hub: Hub = { on: (_e, handle) => { connect = handle; },
    to: () => ({ emit: (_n: string, s: Snapshot) => { publicStates.push(s); } }) as never };
  const tick = bind(hub, room, 'url', 'qr');
  const handlers: Record<string, Record<string, (...args: never[]) => void>> = {};
  for (const id of ['a', 'b']) {
    sent[id] = { lecture: [] };
    handlers[id] = {};
    connect({ id, handshake: { headers: { origin: 'http://x:5174' } }, join() {},
      emit: (name: string, view: LectureView | null) => { if (name === 'lecture') sent[id].lecture.push(view); },
      on: (name: string, h: (...args: never[]) => void) => { handlers[id][name] = h; } } as never);
    (handlers[id].join as (c: string, t: null, r: () => void) => void)('ABCD', null, () => {});
    (handlers[id].pick as (c: string, r: () => void) => void)(id === 'a' ? 'alex' : 'rada', () => {});
  }
  room.start();
  const inside = room as unknown as Inside;
  for (const s of inside.sessions.values()) if (s.character === 'alex') s.pose = { ...s.pose, ...byLivingDoor.player };
  inside.sebi.pose = { ...byLivingDoor.sebi };
  tick();
  // Alex closes the living-room door next to him, in front of Sebi.
  (handlers.a.interact as (r: object) => void)({ kind: 'door', yaw: facing(byLivingDoor.player, center(door('living'))), pitch: -.1 });
  assert.deepEqual(inside.closed, ['living']);
  // Step 4: the lecture starts once he has walked Alex to the kitchen.
  for (let i = 0; i < 40 * HZ && !sent.a.lecture.some((v) => v?.stage === 'pick'); i++) tick();
  assert.ok(sent.a.lecture.some((v) => v?.stage === 'pick'), 'Alex gets the lecture');
  assert.ok(sent.b.lecture.every((v) => v === null), 'Rada gets nothing but "no lecture"');
  // M-028 step 2: the others see the take to advise (snapshot.advice); nowhere else in the public snapshot.
  assert.ok(publicStates.every((s) => !JSON.stringify({ ...s, advice: undefined }).includes(sent.a.lecture.at(-1)!.take)), 'no take outside advice');
  assert.ok(publicStates.some((s) => s.advice?.character === 'alex' && s.advice.take === sent.a.lecture.at(-1)!.take), 'the take is advice for the others');
  const before = sent.a.lecture.length;
  tick();
  assert.equal(sent.a.lecture.length, before, 'unchanged screens are not resent');
  const view = sent.a.lecture.at(-1)!;
  (handlers.a.answer as (c: number) => void)(sebiAnswer(view));
  assert.equal(sent.a.lecture.at(-1)!.stage, 'right', 'an answer is confirmed at once');
});

// Step 4 replaced "inside his room a prank is an eject matter, never a lecture": there is one catch now, so a
// prank he sees in his room starts the same chase.
test('inside his room a prank he sees starts the same chase as any catch', async () => {
  const { Sebi } = await import('../server/sebi.ts');
  const { ThermalRound } = await import('../server/thermal.ts');
  const sebi = new Sebi(0, { ejects: false });
  const alex = { character: 'alex' as const, connected: true, ...inFront, yaw: 0 };
  assert.equal(roomAt(alex), 'sebi');
  assert.equal(sebi.snapshot().x, sebiStart.x);
  sebi.tick(world({ round: new ThermalRound(), closed: [], dark: [], players: [alex] }));
  assert.ok(sebi.snapshot().seen.includes('alex'), 'he sees Alex in his room');
  assert.equal(sebi.prank(alex), true);
  assert.equal(sebi.snapshot().state, 'EjectPlayer');
  assert.equal(sebi.snapshot().target, 'alex');
});
