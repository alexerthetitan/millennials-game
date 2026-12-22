// M-024 step 4, "Lectures" (gameplay v2 §5 "Ia-l la vorbă", §8, §8b): every catch is chase → ear → the walk to the
// kitchen → a face-to-face lecture there. Before 16 °C the sitcom lecture and the sweater (a catch, not a talk);
// from 16 °C the midnight lecture (3 takes, 8 s each): 3/3 survive and he stays stuck 15 s, 2/3 escape with a 3 s
// head start, 0–1/3 ghost.
import assert from 'node:assert/strict';
import test from 'node:test';
import { roomOccupants } from '../host/cameras.ts';
import { Lecture, TakeDeck } from '../server/lecture.ts';
import { Room } from '../server/room.ts';
import { Sebi, type World } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, EJECT, HABIT, HEAT, HUNT, HZ, LECTURE, SEBI } from '../shared/constants.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';
import { approachable, useLabel } from '../shared/highlight.ts';
import { doors, landmarks, roomAt } from '../shared/level/apartment.ts';
import { blocked, canHide, targetsInView } from '../shared/level/motion.ts';
import type { Player, SebiState } from '../shared/protocol.ts';
import { controls } from '../shared/strings.ro.ts';
import { behind, byAndreiBed, center, door, facing, farHall, inFront, piece, sebiAnswer, skipErrand, stickToward, world } from './places.ts';

type Pose = { x: number; z: number; yaw: number };
type Session = { character: string | null; pose: Pose; hidden?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; sebi: Sebi; closed: string[]; dark: string[] };
type InnerSebi = { pose: Pose; state: SebiState; alerts: number; target: string | null };
const inner = (sebi: Sebi) => sebi as unknown as InnerSebi;
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const dial = center(piece('thermostat').box);
const near = (a: { x: number; z: number }, b: { x: number; z: number }, d = 1e-6) => Math.hypot(a.x - b.x, a.z - b.z) < d;
/** Far from everything, in the gaming room. */
const away = { x: 3.6, z: 10.3 };

/** Alex on p0, Rada on p1 (Klax on p2 when asked), Sebi on routine 0 with a seeded deck. */
function setup(characters = ['alex', 'rada'], beforeStart: (room: Room) => void = () => {}) {
  const room = new Room('ABCD');
  characters.forEach((character, i) => { room.join('p' + i, 'ABCD'); room.pick('p' + i, character); });
  beforeStart(room);
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.sebi = new Sebi(0, { random: seeded(11) });
  const socket = (character: string) => 'p' + characters.indexOf(character);
  const session = (character: string) => [...inside.sessions.values()].find((s) => s.character === character)!;
  const place = (character: string, at: Partial<Pose>) => { const s = session(character); s.pose = { ...s.pose, ...at }; };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  const sebi = () => room.snapshot().sebi!;
  /** Per character: which picks they answer right (by take index); no plan = no answers at all (timeouts). */
  const plans: Record<string, boolean[] | undefined> = {};
  const answer = () => {
    for (const character of characters) {
      const plan = plans[character];
      const view = room.lectureView(socket(character));
      if (!plan || !view) continue;
      if (view.stage === 'pick' && plan[view.index] !== undefined) {
        room.answer(socket(character), plan[view.index] ? sebiAnswer(view) : 1 - sebiAnswer(view));
      } else if (view.stage === 'verdict') room.answer(socket(character), 0);
    }
  };
  const run = (seconds: number, until: () => boolean = () => false, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) { answer(); each(); room.tick(); }
    return until();
  };
  /** USE "TALK" aimed straight at Sebi from where `character` stands. */
  const talk = (character: string) => {
    const at = seat(character);
    room.use(socket(character), { kind: 'talk', yaw: facing(at, sebi()), id: 'sebi' });
  };
  /** Stand `d` metres in front of Sebi (or behind him when that is a wall), in his room. */
  const besideSebi = (character: string, d = .9) => {
    const s = sebi();
    for (let k = 0; k < 16; k++) {
      const angle = s.yaw + k * Math.PI / 8;
      const at = { x: s.x - Math.sin(angle) * d, z: s.z - Math.cos(angle) * d };
      if (!blocked(at, room.snapshot().closed) && roomAt(at) === roomAt(s)) { place(character, { ...at, yaw: facing(at, s) }); return; }
    }
    throw new Error(`no free floor ${d} m from Sebi`);
  };
  return { room, inside, socket, session, place, seat, sebi, run, plans, talk, besideSebi };
}
type Setup = ReturnType<typeof setup>;

/** Jump to 16 °C: the next tick is the flip; then the stare runs out and he hunts. */
function toMidnight(t: Setup) {
  Object.assign(t.inside.round, { act: 3, temperature: 16, flipTick: t.inside.round.elapsed + 1 });
  // Step 6: this file is about the hunt after the stare, not the red-door errand (tests/m024-reddoor.test.ts).
  skipErrand(t.room);
  inner(t.inside.sebi).alerts = SEBI.alerts.filter((a) => a <= 16).length;
  t.room.tick();
  assert.equal(t.sebi().state, 'Stare');
  assert.ok(t.run(ACTS.stareTicks / HZ + 1, () => t.sebi().state !== 'Stare'));
}

/** Catch `character` on purpose (talk) and run to the kitchen. */
function talkedToKitchen(t: Setup, character: string) {
  t.besideSebi(character);
  t.talk(character);
  assert.equal(t.sebi().state, 'EjectPlayer');
  assert.equal(t.sebi().target, character);
  assert.equal(t.seat(character).held, 'ear', 'talking hands him the ear at once');
  assert.ok(t.run(40, () => t.sebi().state === 'Lecture'), 'the ear walk reaches the kitchen');
  assert.equal(t.seat(character).held, 'lecture');
  assert.equal(roomAt(t.seat(character)), 'kitchen');
}

/** Follow the ear walk: every tick the captive is on free floor (with the doors as they are on that tick), and once
 *  they trail his footsteps they move one step at a time right behind him. Returns the doors he opened on the way
 *  and the first move of the captive away from the grab spot (see the BUG test below). */
function followEarWalk(t: Setup, character: string) {
  const closedBefore = [...t.room.snapshot().closed];
  const grab = t.seat(character);
  let ticks = 0, last = grab, firstMove = 0, trailing = false, close = false;
  while (t.sebi().state === 'EjectPlayer' && ticks < 60 * HZ) {
    t.room.tick();
    ticks++;
    const me = t.seat(character), s = t.sebi(), closed = t.room.snapshot().closed;
    if (me.held !== 'ear') break;
    assert.equal(blocked(me, closed), false, `captive inside a wall or a closed door at ${me.x.toFixed(2)}, ${me.z.toFixed(2)}`);
    assert.equal(blocked(s, closed), false, 'Sebi inside a wall or a closed door');
    const step = Math.hypot(me.x - last.x, me.z - last.z);
    if (!trailing && step > 1e-9) { trailing = true; firstMove = step; }
    else if (trailing) {
      // Pulled in at two steps a tick, then one step a tick behind him.
      assert.ok(step <= 2 * SEBI.walk / HZ + 1e-6, 'dragged along his path, never a jump');
      // He first pulls them to him (standing still); from then on they stay an arm behind.
      const gap = Math.hypot(me.x - s.x, me.z - s.z);
      if (gap <= EJECT.trail + .1) close = true;
      else assert.ok(!close, 'right behind him once pulled in');
    }
    last = me;
  }
  return { opened: closedBefore.filter((id) => !t.room.snapshot().closed.includes(id)), firstMove };
}

/** Heat in one-radiator ticks: whole degrees x degreeTicks plus the partial degree in progress. */
const heatProgress = (round: ThermalRound) => round.temperature * HEAT.degreeTicks + (round as unknown as { warm: number }).warm;

test('(a) at his radiator: he comes back, chases, takes the ear, walks to the kitchen and lectures; sitcom + sweater', () => {
  const t = setup();
  t.place('rada', { x: 9.5, z: 3.8 });
  t.inside.sebi.investigate(farHall);
  assert.ok(t.run(15, () => roomAt(t.sebi()) === 'hall'));
  const alex = () => t.seat('alex');
  // M-026: Alex opens Sebi's radiator from the balcony (a 2.5 s hold on the valve), then waits in his room.
  t.place('alex', { x: .5, z: 2.9 });
  let turning = false;
  assert.ok(t.run(5, () => t.room.snapshot().heat!.open.includes('sebi'), () => {
    t.room.input('p0', { x: 0, z: 0, yaw: Math.PI / 2, hold: true } as never);
    turning ||= (alex().valve ?? 0) > 0;
  }), 'the radiator opens');
  assert.ok(turning, 'Alex was turning the valve');
  t.place('alex', inFront);
  t.inside.sebi.summon();
  assert.ok(t.run(60, () => t.sebi().state === 'EjectPlayer'), 'he comes for Alex');
  assert.equal(t.sebi().target, 'alex');
  assert.ok(t.run(5, () => alex().held === 'ear'));
  followEarWalk(t, 'alex');
  assert.equal(t.sebi().state, 'Lecture');
  assert.ok(near(alex(), landmarks.lecture.player), 'the player stands at the lecture spot');
  assert.ok(near(t.sebi(), landmarks.lecture.sebi, .05), 'Sebi by the fridge');
  assert.ok(Math.abs(t.sebi().yaw - landmarks.lecture.sebi.yaw) < 1e-6, 'facing the player');
  const view = t.room.lectureView('p0')!;
  assert.equal(view.midnight, false, 'before 16 °C: the sitcom lecture');
  assert.equal(view.seconds, LECTURE.pickTicks / HZ);
  t.plans.alex = [true, false, true];
  assert.ok(t.run(60, () => t.sebi().lectures === 1));
  assert.equal(alex().held, undefined);
  assert.equal(alex().ghost, undefined, 'no ghosts before 16 °C, wrong answers or not');
  assert.equal(alex().sweater, true, 'a catch leaves the sweater');
  t.run(HABIT.sweaterTicks / HZ);
  assert.equal(alex().sweater, undefined, 'for 5 s');
});

test('(b) found in a hiding check: the ear at once, then the kitchen lecture', () => {
  const t = setup();
  Object.assign(t.inside.round, { act: 2, temperature: 11 });
  inner(t.inside.sebi).alerts = SEBI.alerts.filter((a) => a <= 11).length;
  t.place('rada', { x: 9.5, z: 3.8 });
  t.place('alex', behind);
  t.room.hide('p0', 'sebiBed');
  assert.equal(t.seat('alex').hidden, 'sebiBed');
  t.inside.sebi.investigate(inFront);
  assert.ok(t.run(30, () => t.seat('alex').held === 'ear'), 'found (no held breath) and taken by the ear');
  assert.equal(t.seat('alex').hidden, undefined);
  assert.equal(t.sebi().state, 'EjectPlayer');
  followEarWalk(t, 'alex');
  assert.equal(t.sebi().state, 'Lecture');
  assert.equal(roomAt(t.seat('alex')), 'kitchen');
  assert.equal(t.room.lectureView('p0')!.midnight, false);
});

test('(c) an intruder in his room: chase, ear, the walk opens the closed doors on the way, kitchen lecture', () => {
  const t = setup();
  t.place('rada', { x: 9.5, z: 3.8 });
  // Every door shut except his own (so the chase stays in his room): he must open the rest on the way.
  t.inside.closed.splice(0, t.inside.closed.length, ...doors.map((d) => d.id).filter((id) => id !== 'sebi'));
  t.place('alex', inFront);
  t.room.tick();
  assert.equal(t.sebi().state, 'EjectPlayer');
  assert.ok(t.sebi().speed > SEBI.walk, 'he hurries while chasing');
  assert.ok(t.run(3, () => t.seat('alex').held === 'ear'));
  const { opened } = followEarWalk(t, 'alex');
  assert.equal(t.sebi().state, 'Lecture');
  assert.ok(opened.includes('kitchen'), `he opened the kitchen door (opened: ${opened.join(', ')})`);
});

test('(d) "Ia-l la vorbă": USE "TALK" starts the same sequence, no sweater after; the other player heats meanwhile', () => {
  const t = setup();
  t.place('rada', landmarks.thermostat);
  t.besideSebi('alex', 1.1);
  const at = t.seat('alex');
  const targets = targetsInView(at, facing(at, t.sebi()), { windows: [], sebi: t.sebi() });
  assert.deepEqual(targets.map((o) => o.kind), ['talk']);
  assert.equal(useLabel(targets[0], false), controls.talk);
  assert.equal(controls.talk, 'TALK');
  t.talk('alex');
  assert.equal(t.seat('alex').held, 'ear');
  // M-026: an open radiator keeps heating through the lecture (counted in one-radiator ticks).
  (t.inside as unknown as { open: string[] }).open = ['living'];
  const start = heatProgress(t.inside.round);
  t.plans.alex = [true, false, true];
  let heating = 0;
  assert.ok(t.run(60, () => t.sebi().lectures === 1, () => { if (t.inside.round.heating) heating++; }));
  const gained = heatProgress(t.inside.round) - start;
  assert.ok(heating >= 5 * HZ, `the radiator heated through the lecture (${heating / HZ} s)`);
  assert.ok(gained >= heating - 2, `heat gained meanwhile (${gained} of ${heating} ticks)`);
  assert.equal(t.seat('rada').held, undefined);
  assert.equal(t.seat('alex').sweater, undefined, 'a lecture you asked for has no penalty (§8b)');
});

test('talk only when he is approachable and within reach; highlight.approachable mirrors Sebi.approachable', () => {
  const t = setup(['alex', 'rada', 'klax']);
  t.place('rada', { x: 9.5, z: 3.8 });
  t.place('klax', away);
  t.besideSebi('alex', LECTURE.talk + .3);
  assert.ok(Math.hypot(t.seat('alex').x - t.sebi().x, t.seat('alex').z - t.sebi().z) > LECTURE.talk, 'really out of reach');
  t.talk('alex');
  assert.equal(t.sebi().state, 'Routine', 'out of reach: nothing');
  assert.equal(t.inside.sebi.talk({ ...t.seat('alex') } as Player), false);
  t.besideSebi('alex', 1);
  t.talk('alex');
  assert.equal(t.sebi().target, 'alex');
  t.place('rada', { ...t.sebi(), x: t.sebi().x + .5 });
  t.talk('rada');
  assert.equal(t.sebi().target, 'alex', 'no talk while he drags someone');
  assert.ok(t.run(40, () => t.sebi().state === 'Lecture'));
  t.place('rada', { x: landmarks.lecture.sebi.x - .5, z: landmarks.lecture.sebi.z });
  t.talk('rada');
  assert.equal(t.sebi().target, 'alex', 'no talk while he lectures');
  assert.equal(t.seat('rada').held, undefined);
  const sebi = new Sebi(0);
  for (const state of ['Routine', 'GoToThermostat', 'Investigate', 'Check', 'Hunt', 'Distracted', 'EjectPlayer', 'Lecture', 'Stare'] as const) {
    inner(sebi).state = state;
    assert.equal(approachable(sebi.snapshot()), sebi.approachable, state);
  }
  assert.equal(approachable({ ...sebi.snapshot(), state: 'Stuck' }), false);
  assert.equal(approachable({ ...sebi.snapshot(), state: 'Routine', left: 5 }), false, 'reading the gas bill');
});

test('talk is offered only when aiming almost straight at him, and any other target in front wins', () => {
  const at = landmarks.thermostat;
  // M-026: the dial is a target only while it is off.
  const statOff = { open: [], thermostat: { room: 'sebi', on: false } };
  const toDial = facing(at, dial);
  const sebiAt = (angle: number, d: number) => ({ x: at.x - Math.sin(toDial + angle) * d, z: at.z - Math.cos(toDial + angle) * d, yaw: 0 });
  // Sebi right between the player and the dial: USE takes the dial.
  const between = sebiAt(0, .5);
  assert.equal(targetsInView(at, toDial, { heat: statOff, sebi: between })[0]?.kind, 'thermostat');
  // Sebi off to the side: aimed at the dial → the dial; aimed right at him → talk; a bit off him (> π·0.12) → no talk.
  for (const side of [.75, -.75]) {
    const s = sebiAt(side, .8);
    if (blocked(s, [])) continue;
    assert.equal(targetsInView(at, toDial, { heat: statOff, sebi: s })[0]?.kind, 'thermostat', `side ${side}: aiming at the dial`);
    assert.equal(targetsInView(at, facing(at, s), { heat: statOff, sebi: s })[0]?.kind, 'talk', `side ${side}: aiming at him`);
    const off = facing(at, s) + Math.sign(side) * Math.PI * .14;
    assert.ok(!targetsInView(at, off, { heat: statOff, sebi: s }).some((o) => o.kind === 'talk'), `side ${side}: just outside his cone`);
  }
});

test('a chased player who hides: he goes to the spot only if he saw them crawl in, else where he saw them last', () => {
  const chaseThenHide = (outOfSightFirst: boolean) => {
    const sebi = new Sebi(0, { random: seeded(3) });
    const round = new ThermalRound();
    Object.assign(round, { act: 2, temperature: 11 });
    inner(sebi).alerts = SEBI.alerts.filter((a) => a <= 11).length;
    const alex = { character: 'alex', connected: true, ...inFront, yaw: 0 } as Player;
    const spot: { id?: string } = {};
    const w: World = world({ round, closed: [], dark: [], players: [alex], hiding: () => spot.id });
    const step = () => { round.tick(); sebi.tick(w); };
    step();
    assert.equal(sebi.snapshot().state, 'EjectPlayer');
    const lastSeen = { x: alex.x, z: alex.z };
    if (outOfSightFirst) {
      Object.assign(alex, farHall);
      for (let i = 0; i < HZ / 2; i++) step();
      assert.equal(sebi.snapshot().state, 'EjectPlayer', 'still chasing before the 2 s are up');
    }
    // Alex slips under Sebi's bed: the Room leaves hidden players out of the World.
    spot.id = 'sebiBed';
    w.players = [];
    step();
    return { s: sebi.snapshot(), lastSeen, pose: inner(sebi).pose };
  };
  const watched = chaseThenHide(false);
  assert.equal(watched.s.state, 'Check');
  assert.equal(watched.s.check?.spot, 'sebiBed', 'he watched them crawl in');
  const lost = chaseThenHide(true);
  assert.equal(lost.s.state, 'Investigate', 'he only knows where he saw them last');
  assert.equal(lost.s.check, undefined);
});

test('gives up the chase after 2 s out of sight, then looks where he saw them last (act 2)', () => {
  const sebi = new Sebi(0, { random: seeded(3) });
  const round = new ThermalRound();
  Object.assign(round, { act: 2, temperature: 11 });
  inner(sebi).alerts = SEBI.alerts.filter((a) => a <= 11).length;
  const alex = { character: 'alex', connected: true, ...inFront, yaw: 0 } as Player;
  const w: World = world({ round, closed: [], dark: [], players: [alex] });
  round.tick();
  sebi.tick(w);
  assert.equal(sebi.snapshot().state, 'EjectPlayer');
  Object.assign(alex, farHall);
  let ticks = 0;
  for (; ticks < 5 * HZ && sebi.snapshot().state === 'EjectPlayer'; ticks++) { round.tick(); sebi.tick(w); }
  assert.ok(ticks > EJECT.lostTicks && ticks <= EJECT.lostTicks + 2, `gave up after ${ticks} ticks`);
  assert.equal(sebi.snapshot().state, 'Investigate');
  assert.equal(sebi.snapshot().target, null);
  // Control: in sight (out of reach) he keeps chasing past 2 s, until EJECT.maxTicks.
  const s2 = new Sebi(0, { random: seeded(3) });
  inner(s2).alerts = SEBI.alerts.filter((a) => a <= 11).length;
  const rada = { character: 'rada', connected: true, ...inFront, yaw: 0 } as Player;
  const w2: World = world({ round, closed: [], dark: [], players: [rada] });
  s2.tick(w2);
  let chased = 0;
  for (; chased < 15 * HZ && s2.snapshot().state === 'EjectPlayer' && !s2.captive(); chased++) {
    const p = s2.snapshot();
    const options = [1.5, -1.5].map((d) => ({ x: p.x - Math.sin(p.yaw) * d, z: p.z - Math.cos(p.yaw) * d }));
    Object.assign(rada, options.find((o) => roomAt(o) === 'sebi' && !blocked(o, [])) ?? rada);
    s2.tick(w2);
  }
  assert.ok(chased > EJECT.lostTicks + HZ, `kept chasing while in sight (${chased / HZ} s)`);
  assert.ok(chased <= EJECT.maxTicks[2] + 1, `but not forever (${chased / HZ} s)`);
});

test('midnight lecture: 3 distinct takes, 8 s per pick, a timeout counts as wrong', () => {
  const lecture = new Lecture('alex', { midnight: true, random: seeded(4) });
  lecture.begin();
  const takes = new Set<string>();
  assert.equal(lecture.view().midnight, true);
  assert.equal(LECTURE.midnight.pickTicks, 8 * HZ);
  for (let index = 0; index < 3; index++) {
    const view = lecture.view();
    assert.equal(view.stage, 'pick');
    assert.equal(view.index, index);
    assert.equal(view.seconds, 8);
    takes.add(view.take);
    for (let i = 0; i < LECTURE.midnight.pickTicks - 1; i++) lecture.tick();
    assert.equal(lecture.view().stage, 'pick', 'still the full 8 s');
    lecture.tick();
    assert.equal(lecture.view().stage, 'miss', 'timeout = wrong');
    assert.equal(lecture.view().score, 0);
    for (let i = 0; i < LECTURE.midnight.beatTicks; i++) lecture.tick();
  }
  assert.equal(takes.size, 3);
  assert.equal(lecture.view().stage, 'result');
  assert.equal(lecture.view().outcome, 'ghost');
});

test('TakeDeck: 20 distinct takes before any repeat across lectures, then a fresh shuffle; one deck per run', () => {
  const deck = new TakeDeck(seeded(9));
  const seq: string[] = [];
  for (let i = 0; i < 14; i++) seq.push(...deck.draw(3).map((t) => t.id));
  assert.equal(sebiTakes.length, 20);
  assert.equal(new Set(seq.slice(0, 20)).size, 20, 'the first 20 are all different');
  // The reshuffle leaves out the takes already in the hand being drawn, so the next cycle starts a take or two late.
  const counts = sebiTakes.map((take) => seq.filter((id) => id === take.id).length);
  assert.ok(counts.every((n) => n >= 1 && n <= 3), `every take comes back after the reshuffle (${counts.join(',')})`);
  for (let i = 0; i + 3 <= seq.length; i += 3) assert.equal(new Set(seq.slice(i, i + 3)).size, 3, 'no repeat inside one lecture');
  assert.notDeepEqual(seq.slice(0, 20), seq.slice(20, 40), 'a new order after the reshuffle');
  // Through the Room: seven talks in one run.
  const t = setup();
  t.place('rada', away);
  const topics: string[] = [];
  for (let n = 0; n < 7; n++) {
    assert.ok(t.run(30, () => t.inside.sebi.approachable), `approachable again (talk ${n})`);
    talkedToKitchen(t, 'alex');
    t.plans.alex = [true, true, true];
    let index = -1;
    assert.ok(t.run(60, () => t.sebi().state !== 'Lecture', () => {
      const v = t.room.lectureView('p0');
      if (v && v.index !== index) { index = v.index; topics.push(v.take); }
    }));
    t.plans.alex = undefined;
  }
  assert.equal(topics.length, 21);
  assert.equal(new Set(topics.slice(0, 20)).size, 20, 'no take twice in one run before all 20 are used');
});

/** Act 3, Rada out of the way (her phone dropped after the start: still in the run, but he cannot see her). */
function midnight(plan: boolean[] | undefined) {
  const t = setup();
  t.place('rada', away);
  t.room.disconnect('p1');
  toMidnight(t);
  talkedToKitchen(t, 'alex');
  t.plans.alex = plan;
  assert.equal(t.room.lectureView('p0')!.midnight, true);
  return t;
}

test('midnight 3/3: he survives, Sebi stays Stuck 15 s talking to him, then he is free; Rada heats meanwhile', () => {
  const t = setup();
  t.place('rada', away);
  toMidnight(t);
  talkedToKitchen(t, 'alex');
  t.plans.alex = [true, true, true];
  assert.ok(t.run(30, () => t.sebi().state === 'Stuck'));
  assert.equal(t.room.lectureView('p0')!.outcome, 'survive');
  assert.equal(t.room.lectureView('p0')!.score, 3);
  // 15 s stuck is shorter than one degree: count heat in ticks, not whole degrees.
  (t.inside as unknown as { open: string[] }).open = ['living'];
  const start = heatProgress(t.inside.round);
  let stuck = 0, heating = 0;
  const rada = () => t.seat('rada');
  t.run(20, () => t.sebi().state !== 'Stuck', () => {
    stuck++;
    if (t.inside.round.heating) heating++;
    // M-026: an open radiator heats; Rada stands at the dial and switches it back on whenever it is off.
    if (near(rada(), landmarks.thermostat, .05)) { if (!t.room.snapshot().heat!.thermostat.on) t.room.interact('p1', 'thermostat'); }
    else { const [x, z] = stickToward(rada(), landmarks.thermostat); t.room.input('p1', { x, z, yaw: 0 }); }
    assert.equal(t.seat('alex').held, 'lecture', 'he keeps talking to Alex');
    assert.equal(rada().held, undefined, 'Rada is free');
  });
  assert.ok(Math.abs(stuck - LECTURE.midnight.stuckTicks) <= 2, `stuck ${stuck / HZ} s`);
  assert.ok(heating >= 5 * HZ, `the heat ran while he was stuck (${heating / HZ} s)`);
  assert.ok(heatProgress(t.inside.round) - start >= heating - 2, `Rada heated (${heatProgress(t.inside.round) - start} of ${heating} ticks)`);
  assert.equal(t.sebi().lectures, 1);
  assert.equal(t.seat('alex').held, undefined);
  assert.equal(t.seat('alex').ghost, undefined);
  assert.equal(t.seat('alex').sweater, undefined, 'no sweater after 16 °C');
});

test('midnight 2/3: he escapes with a 3 s head start (Sebi stares)', () => {
  const t = midnight([true, false, true]);
  assert.ok(t.run(30, () => t.sebi().lectures === 1));
  assert.equal(t.seat('alex').ghost, undefined);
  assert.equal(t.seat('alex').held, undefined);
  assert.equal(t.sebi().state, 'Stare');
  let stare = 0;
  t.run(10, () => t.sebi().state !== 'Stare', () => { stare++; });
  assert.ok(Math.abs(stare - LECTURE.midnight.headStartTicks) <= 1, `stared ${stare / HZ} s`);
  assert.ok(LECTURE.midnight.headStartTicks <= HUNT.spareTicks, 'the spare time covers the head start');
});

for (const right of [1, 0]) {
  test(`midnight ${right}/3: a ghost — not seen, not caught, not on the TV roster, cannot talk or heat`, () => {
    const t = midnight([right === 1, false, false]);
    assert.ok(t.run(40, () => t.sebi().lectures === 1));
    assert.equal(t.seat('alex').ghost, true);
    assert.equal(t.seat('alex').held, undefined);
    assert.equal(t.room.snapshot().phase, 'playing', 'Rada is still in the run');
    for (const id of ['kitchen', 'living', 'hall', 'sebi'] as const) assert.ok(!roomOccupants(t.room.snapshot(), id).includes('alex'));
    t.run(10, () => false, () => {
      const s = t.sebi();
      t.place('alex', { x: s.x - Math.sin(s.yaw) * .5, z: s.z - Math.cos(s.yaw) * .5 });
      assert.ok(!t.sebi().seen.includes('alex'));
      assert.notEqual(t.sebi().target, 'alex');
    });
    t.besideSebi('alex', 1);
    t.talk('alex');
    assert.notEqual(t.sebi().target, 'alex', 'a ghost cannot talk him into a lecture');
    t.place('alex', landmarks.thermostat);
    for (let i = 0; i < 3 * HZ; i++) {
      t.room.input('p0', { x: 0, z: 0, yaw: facing(landmarks.thermostat, dial), hold: true } as never);
      t.room.tick();
    }
    assert.equal(t.room.snapshot().heating, false, 'a ghost does not heat');
  });
}

test('ghosts are no bodies: a ghost in a doorway does not stop a door closing, nor push a hider’s exit aside', () => {
  const closeWith = (ghost: boolean) => {
    const t = setup();
    t.place('rada', center(door('andrei')));
    if (ghost) t.session('rada').ghost = true;
    const from = { x: 4.9, z: 6.2 };
    t.place('alex', from);
    t.room.interact('p0', 'door', 'andrei');
    return t.room.snapshot().closed.includes('andrei');
  };
  assert.equal(closeWith(false), false, 'control: a living player in the doorway blocks it');
  assert.equal(closeWith(true), true, 'a ghost does not');
  const exitWith = (rada: 'none' | 'alive' | 'ghost', at?: { x: number; z: number }) => {
    const t = setup();
    t.place('alex', byAndreiBed);
    assert.ok(canHide(byAndreiBed, 'andreiBed'));
    t.room.hide('p0', 'andreiBed');
    t.place('rada', rada === 'none' ? away : at!);
    if (rada === 'ghost') t.session('rada').ghost = true;
    t.room.hide('p0', null);
    return t.seat('alex');
  };
  const free = exitWith('none');
  const alive = exitWith('alive', free);
  const ghost = exitWith('ghost', free);
  assert.ok(!near(alive, free, .05), 'control: a living player on the exit spot pushes it aside');
  assert.ok(near(ghost, free), 'a ghost does not');
});

test('every player of the round a ghost: lost at once; a seat that dropped in the lobby is not a survivor', () => {
  const t = setup();
  t.place('rada', away);
  toMidnight(t);
  t.session('rada').ghost = true;
  talkedToKitchen(t, 'alex');
  t.plans.alex = [false, false, true];
  assert.ok(t.run(40, () => t.room.snapshot().phase !== 'playing'));
  assert.equal(t.room.snapshot().phase, 'lost');
  // Rada's phone dropped in the lobby and she never played: Alex alone becoming a ghost loses the round.
  const lobby = setup(['alex', 'rada'], (room) => room.disconnect('p1'));
  lobby.place('rada', away);
  // M-034: that round started with one player; its second chance is already used here (tests/m034-solo.test.ts).
  (lobby.room as unknown as { chance: boolean }).chance = false;
  toMidnight(lobby);
  talkedToKitchen(lobby, 'alex');
  lobby.plans.alex = [false, false, false];
  assert.ok(lobby.run(40, () => lobby.room.snapshot().phase !== 'playing'));
  assert.equal(lobby.room.snapshot().phase, 'lost');
});

test('a captive whose phone drops mid-walk or mid-lecture never freezes Sebi', () => {
  // Mid-walk, at midnight: the walk ends in the kitchen and the lecture runs on its timeouts (3 misses = ghost).
  const walk = setup();
  walk.place('rada', away);
  walk.room.disconnect('p1');
  toMidnight(walk);
  walk.besideSebi('alex');
  walk.talk('alex');
  walk.room.tick();
  walk.room.disconnect('p0');
  const bound = 15 + 3 * (LECTURE.midnight.pickTicks + LECTURE.midnight.beatTicks) / HZ + LECTURE.midnight.resultTicks / HZ + 2;
  assert.ok(walk.run(bound, () => !['EjectPlayer', 'Lecture', 'Stuck'].includes(walk.sebi().state)), `free within ${bound} s`);
  assert.equal(walk.sebi().target, null);
  assert.equal(walk.seat('alex').ghost, true, 'an unanswered midnight lecture is lost');
  // Mid-lecture, act 1: the one-minute cap ends it.
  const talk = setup();
  talk.place('rada', away);
  talkedToKitchen(talk, 'alex');
  talk.room.disconnect('p0');
  assert.ok(talk.run(LECTURE.maxTicks / HZ + 1, () => talk.sebi().state !== 'Lecture'));
  assert.equal(talk.sebi().target, null);
  assert.equal(talk.seat('alex').held, undefined);
});

test('two players seen at once in the hunt: he takes one, the other stays free', () => {
  const t = setup();
  toMidnight(t);
  const s = t.sebi();
  const ahead = (d: number, side: number) => ({ x: s.x - Math.sin(s.yaw) * d + Math.cos(s.yaw) * side, z: s.z - Math.cos(s.yaw) * d - Math.sin(s.yaw) * side });
  const a = ahead(1.5, .3), b = ahead(1.5, -.3);
  assert.ok(!blocked(a, []) && !blocked(b, []), 'both on free floor');
  t.place('alex', a);
  t.place('rada', b);
  assert.ok(t.run(2, () => t.sebi().state === 'EjectPlayer'));
  const target = t.sebi().target!;
  const other = target === 'alex' ? 'rada' : 'alex';
  assert.ok(t.run(5, () => t.seat(target).held === 'ear'));
  assert.equal(t.seat(other).held, undefined);
  const from = t.seat(other);
  for (let i = 0; i < 3; i++) { t.room.input(t.socket(other), { x: 0, z: 1, yaw: 0 }); t.room.tick(); }
  assert.ok(!near(t.seat(other), from), 'the other one can walk');
  assert.equal(t.sebi().target, target);
});

// BUG (step 4, server/sebi.ts grab()/captive()): the trail starts with only the grab spot, so the captive stands still
// at the grab spot for EJECT.trail of his walk (~0.45 s, stretching to ~0.85 m from him) and then jumps onto his
// path in one tick: 0.7 m after a normal grab, 1.7 m after a hiding-check grab (the hider stands across the bed
// from him). Visible on the TV feeds as a teleport. Expected: dragged a step at a time from the first tick.
test('the captive is pulled in and dragged from the grab, never teleported onto his path', () => {
  const t = setup();
  Object.assign(t.inside.round, { act: 2, temperature: 11 });
  inner(t.inside.sebi).alerts = SEBI.alerts.filter((a) => a <= 11).length;
  t.place('rada', { x: 9.5, z: 3.8 });
  t.place('alex', behind);
  t.room.hide('p0', 'sebiBed');
  t.inside.sebi.investigate(inFront);
  assert.ok(t.run(30, () => t.seat('alex').held === 'ear'));
  const found = followEarWalk(t, 'alex').firstMove;
  const caught = setup();
  caught.place('rada', { x: 9.5, z: 3.8 });
  caught.place('alex', inFront);
  assert.ok(caught.run(3, () => caught.seat('alex').held === 'ear'));
  const grabbed = followEarWalk(caught, 'alex').firstMove;
  assert.ok(Math.max(found, grabbed) <= 2 * SEBI.walk / HZ + 1e-6,
    `first move after the grab: ${grabbed.toFixed(2)} m (seen), ${found.toFixed(2)} m (found hiding); a step is ${(SEBI.walk / HZ).toFixed(2)} m`);
});
