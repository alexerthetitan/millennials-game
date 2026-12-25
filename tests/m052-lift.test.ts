// M-052: Adiță in the lift before floor 23. The door of 23 opens exactly once, on time, whoever presses, drops out or
// never comes back; Sebi stays below until then; the hit is recorded once, and nothing but it may hit meanwhile.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Room } from '../server/room.ts';
import { PLACES, Scares } from '../server/scares.ts';
import { ACTS, HZ, STAIRS } from '../shared/constants.ts';
import { FRONT_OPEN, LANDING, onStairs, stairPoints, type Point } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { blocked, move, RADIUS } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { SLEEPER, SOFA, TOP } from '../shared/level/stairs.ts';
import { redObjective, useLabel } from '../shared/highlight.ts';
import { ADITA_SOUNDS } from '../shared/adita/lines.ts';
import { hitAt, LIFT, LIFT_CLEAR, LIFT_SCENE, liftDoors, liftLight, liftLine, liftShake, liftShot, liftSilence, lookUp, offWay, POOLS, SCARE, standStill, thuds, thudsBetween, type LiftView, UP } from '../shared/adita/story.ts';
import { adita as text, stairwell } from '../shared/strings.ro.ts';

type Session = { character: string | null; socket: string | null; pose: Point & { yaw: number }; ghost?: boolean; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: { elapsed: number; extra: number; temperature: number }; closed: string[];
  red: { thermostat: string; found: string[] }; climb: { floor: number; since: number; entered: boolean; looped: boolean; opened?: boolean; lift?: LiftView };
  ballot: { busy: boolean; start(...args: unknown[]): boolean };
  leave(s: Session, creak: boolean): void; arrive(floor: number): void; openTop(): void; goUp(): void;
  sebi: { state: string; due: number; follow(ticks: number): void; tick(world: unknown): void } };

/** On the landing before 23, everybody at their arrival spots. `ready`: a screen has Adiță. */
function landing({ ready = true, characters = ['alex', 'rada'] } = {}) {
  const room = new Room('LIFT');
  characters.forEach((c, i) => { room.join('p' + i, 'LIFT'); room.pick('p' + i, c); });
  if (ready) room.prepared('tv', true);
  const inside = room as unknown as Inside;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  assert.equal(room.start().ok, true);
  inside.round.temperature = ACTS.horror;
  room.tick();
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session('alex').carrying = 'thermostat';
  session('alex').pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session('alex'), false);
  // How often the door of 23 went from shut to open, and Sebi's moves while it was shut.
  const seen = { opened: 0, follows: 0, moves: 0 };
  const { follow, tick } = inside.sebi;
  inside.sebi.follow = function (ticks) { seen.follows++; follow.call(this, ticks); };
  inside.sebi.tick = function (world) { if (inside.climb?.floor === TOP && !inside.closed.includes(FRONT_OPEN)) seen.moves++; tick.call(this, world); };
  inside.arrive(TOP);
  let open = inside.closed.includes(FRONT_OPEN);
  if (open) seen.opened++;
  const run = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds * HZ); i++) {
      room.tick();
      each?.();
      const now = inside.closed.includes(FRONT_OPEN);
      if (now && !open) seen.opened++;
      open = now;
    }
  };
  const press = (i = 0) => {
    const s = session(characters[i]);
    room.use('p' + i, { kind: 'lift', id: 'lift', yaw: Math.atan2(-(LIFT_SCENE.x - s.pose.x), -(LIFT_SCENE.z - s.pose.z)) });
  };
  return { room, inside, session, run, press, seen, view: () => room.snapshot().stairs!, lift: () => room.snapshot().stairs?.lift };
}

test('waiting: the door of 23 is shut, nobody goes up or in, the objective and the button are there', () => {
  const t = landing();
  assert.deepEqual(t.lift(), {});
  assert.equal(t.view().adita?.place, 'inside');
  assert.ok(!t.inside.closed.includes(FRONT_OPEN) && t.inside.closed.includes(SOFA.id));
  Object.assign(t.inside.climb, { entered: true });
  assert.equal(t.view().gate, false);
  assert.equal(redObjective(t.room.snapshot()), stairwell.inLift);
  assert.equal(useLabel({ kind: 'lift' }, false), 'OPEN');
  assert.ok(blocked({ x: 7.8, z: LANDING.z }, t.inside.closed), 'the doorway is shut');
  // In reach from where they arrive, whoever carries what.
  for (const at of stairPoints.arriveTop.slice(0, 2)) for (const carrying of [undefined, 'thermostat'] as const) {
    const yaw = Math.atan2(-(LIFT_SCENE.x - at.x), -(LIFT_SCENE.z - at.z));
    assert.equal(allTargets(at, yaw, { act: 3, carrying, stairs: t.view() })[0]?.kind, 'lift');
  }
  assert.equal(allTargets({ x: 7.6, z: 12 }, 0, { act: 3, stairs: t.view() }).some((o) => o.kind === 'lift'), false, 'not from across the landing');
});

test('a press: the timetable, one hit, the door on time, the clock and Sebi start again', () => {
  const t = landing(), extra = t.inside.round.extra, came = t.inside.round.elapsed;
  t.run(6);
  t.press();
  const from = t.lift()!.from!;
  assert.equal(from, t.inside.round.elapsed);
  assert.equal(t.view().adita, undefined, 'the humming breaks off');
  t.run(3);
  t.press(1);
  assert.equal(t.lift()!.from, from, 'a later press changes nothing');
  assert.equal(t.room.scares.mayHit('tv'), false);
  t.run(LIFT.hit - 3);
  assert.deepEqual(t.room.scares.hits, [{ id: 'adita', tick: from + Math.round(LIFT.hit * HZ) }]);
  t.run(LIFT.open - LIFT.hit - .05);
  assert.deepEqual([t.lift()!.open, t.seen.opened, t.seen.moves], [undefined, 0, 0]);
  t.run(.05);
  assert.equal(t.inside.round.elapsed, from + LIFT.open * HZ);
  assert.deepEqual([t.lift()!.open, t.seen.opened], [true, 1]);
  assert.equal(t.inside.round.extra - extra, t.inside.round.elapsed - came, 'every second of it is given back');
  assert.equal(t.inside.sebi.due, Infinity, 'he stays away while they look for what is wrong (M-051)');
  assert.equal(t.room.scares.mayHit('tv'), true);
  t.run(5);
  assert.ok(t.seen.opened === 1 && t.room.scares.hits.length === 1);
});

test('two presses at once start it once', () => {
  const t = landing();
  t.run(3);
  t.press(0);
  const { from } = t.lift()!;
  t.press(1);
  assert.equal(t.lift()!.from, from);
  t.run(LIFT.open + 3);
  assert.ok(t.seen.opened === 1 && t.room.scares.hits.length === 1);
});

test('nobody presses: after 40 s it opens by itself, at most 40 s are given back for the wait', () => {
  const t = landing(), extra = t.inside.round.extra;
  t.run(LIFT.alone - .1);
  assert.equal(t.lift()!.from, undefined);
  t.run(.1);
  assert.ok(t.lift()!.from !== undefined);
  t.run(LIFT.open);
  assert.equal(t.seen.opened, 1);
  assert.ok(Math.abs(t.inside.round.extra - extra - (LIFT.alone + LIFT.open) * HZ) <= 1);
});

test('alone, and with everybody gone in the middle: it runs on by its ticks', () => {
  const solo = landing({ characters: ['alex'] });
  solo.press();
  solo.run(LIFT.open + 1);
  assert.equal(solo.seen.opened, 1);
  assert.ok(solo.inside.sebi.due > STAIRS.followSoloTicks - 3 * HZ);
  for (const when of [0, 4, 7.5, 12]) {
    const t = landing();
    t.press();
    t.run(when);
    t.room.prepared('tv', false);
    t.room.disconnect('p0');
    t.room.disconnect('p1');
    t.run(LIFT.open - when + 1);
    assert.ok(t.seen.opened === 1 && t.seen.moves === 0, `gone at ${when} s`);
  }
  const nobody = landing();
  nobody.room.disconnect('p0');
  nobody.room.disconnect('p1');
  nobody.run(LIFT.alone + LIFT.open + 1);
  assert.equal(nobody.seen.opened, 1, 'gone before the press');
});

test('a phone that drops and comes back in the middle gets the same scene, from the same tick', () => {
  const t = landing();
  t.press();
  const { from } = t.lift()!, token = [...t.inside.sessions.entries()].find(([, s]) => s.character === 'rada')![0];
  t.run(5);
  t.room.disconnect('p1');
  t.run(4);
  const back = t.room.join('p1b', 'LIFT', token);
  assert.ok(back.ok && back.character === 'rada');
  assert.equal(t.lift()!.from, from);
  t.run(LIFT.open - 9);
  assert.equal(t.seen.opened, 1);
});

test('no screen has him: no lift, the door of 23 is open at once, as before', () => {
  const t = landing({ ready: false }), extra = t.inside.round.extra;
  assert.equal(t.lift(), undefined);
  assert.ok(t.seen.opened === 1 && t.inside.closed.includes(FRONT_OPEN));
  t.press();
  t.run(50);
  assert.ok(t.lift() === undefined && t.seen.opened === 1 && t.room.scares.hits.length === 0);
  assert.equal(t.inside.round.extra, extra);
});

test('nobody walks from the hit until the light is back; in the black his way is cleared', () => {
  const four = ['alex', 'rada', 'marica', 'klax'];
  // Everybody in the worst places: before the doors, on his way, against the sofa.
  const places = [{ x: 9.35, z: 10.75 }, { x: 9.2, z: 11.3 }, { x: 8.8, z: 11.75 }, { x: 8.35, z: 12.15 }];
  for (const start of [places, stairPoints.arriveTop]) {
    const t = landing({ characters: four });
    t.press();
    t.run(1);
    four.forEach((c, i) => { t.session(c).pose = { ...start[i], yaw: 0 }; });
    let seq = 0;
    const walk = () => four.forEach((_, i) => t.room.input('p' + i, { x: .3, z: 0, yaw: 0, seq: seq++ }));
    t.run(LIFT.hit - 1.1);
    const before = four.map((c) => ({ ...t.session(c).pose }));
    t.run(.2, walk);
    t.run(LIFT.aside - LIFT.hit - .3, () => { walk(); four.forEach((c, i) => assert.ok(Math.hypot(t.session(c).pose.x - before[i].x, t.session(c).pose.z - before[i].z) < .2)); });
    const stood = four.map((c) => ({ ...t.session(c).pose }));
    t.run(LIFT.light - LIFT.aside - .05, walk);
    four.forEach((c, i) => {
      const at = t.session(c).pose;
      assert.ok(offWay(at) >= LIFT_CLEAR && onStairs(at) && !blocked(at, t.inside.closed), `${c} at ${at.x},${at.z}`);
      if (offWay(stood[i]) >= LIFT_CLEAR) assert.deepEqual(at, stood[i], 'who is out of his way stays');
      four.forEach((d) => { if (d !== c) assert.ok(Math.hypot(at.x - t.session(d).pose.x, at.z - t.session(d).pose.z) >= 2 * RADIUS - .01); });
    });
    const free = four.map((c) => ({ ...t.session(c).pose }));
    t.run(1, () => four.forEach((_, i) => t.room.input('p' + i, { x: 0, z: .5, yaw: 0, seq: seq++ })));
    assert.ok(four.some((c, i) => Math.hypot(t.session(c).pose.x - free[i].x, t.session(c).pose.z - free[i].z) > .1), 'they walk again');
  }
  for (const [t, rooted] of [[7.15, false], [7.2, true], [8.6, true], [8.7, false]] as const) assert.equal(standStill({ from: 100 }, 100 + Math.round(t * HZ)), rooted);
  assert.equal(standStill({}, 100), false);
});

test('no vote, no other scare and no ghost behind the shut door while it lasts', () => {
  const t = landing({ characters: ['alex', 'rada', 'marica'] });
  assert.equal(t.room.scares.held, true);
  t.inside.ballot.start(t.inside.round.elapsed, 'tv', ['alex', 'rada'], ['alex', 'rada']);
  t.inside.arrive(TOP);
  assert.equal(t.inside.ballot.busy, false);
  const ghost = t.session('marica');
  ghost.ghost = true;
  ghost.pose = { x: 7.8, z: 10.7, yaw: 0 };
  let seq = 0;
  t.run(2, () => t.room.input('p2', { x: 0, z: -1, yaw: 0, seq: seq++ }));
  assert.ok(ghost.pose.z > LANDING.z, 'as on the ghost\'s own phone');
  const round = new Scares();
  for (let i = 0; i < PLACES; i++) if (round.mayHit('tv')) round.record('tv', i);
  assert.ok(round.hits.length === PLACES - 1 && round.mayHit('adita'), 'one place is his');
});

test('scares off: no hit, everything else at its time; the calm switch: a slow light', () => {
  assert.equal(hitAt({ noScares: true }), undefined);
  assert.equal(hitAt({}), LIFT.hit);
  for (let t = 0; t < 12; t += .01) {
    const light = liftLight(t, true), next = liftLight(t + .01, true);
    if (light !== undefined && next !== undefined) assert.ok(Math.abs(next - light) < .02);
  }
  assert.ok(liftLight(LIFT.hit + .1, false) === 0 && liftLight(LIFT.light - .01, false) === 0 && liftLight(LIFT.light + .1, false) === 1);
});

test('M-116: nothing tells that the hit comes: the light stays, everybody can walk, he only looks up and talks', () => {
  for (let t = 0; t < LIFT.hit; t += .01) for (const calm of [true, false]) assert.equal(liftLight(t, calm), 1);
  for (let i = 0; i < Math.round(LIFT.hit * HZ); i++) assert.equal(standStill({ from: 0 }, i), false);
  assert.equal(liftLine(LIFT.says)?.id, 'A03');
  // The hit comes in the middle of his last word.
  assert.ok(liftLine(LIFT.hit)?.id === 'A03' && LIFT.says + ADITA_SOUNDS.A03.seconds < LIFT.sorry);
  assert.ok(lookUp(UP.from) === 0 && lookUp(UP.up) === 1 && lookUp(LIFT.hit) === 1 && lookUp(UP.to) === 0);
  assert.ok(Object.values(POOLS).every((lines) => !lines.includes('A03')), 'new in the lift');
  const code = readFileSync(new URL('../shared/adita/sound.ts', import.meta.url), 'utf8');
  assert.ok(!/hush\(true|duck\(|setMaster/.test(code), 'the game does not get quieter before it');
  // The silence begins with the hit, whenever a page looks at the clock, and is over at the same moment for everybody.
  const back = LIFT.hit + SCARE.hit + SCARE.quietAfter;
  for (let t = 0; t < back; t += .05) {
    const [from, to] = liftSilence(t)!;
    assert.ok(t + from >= LIFT.hit - 1e-9 && Math.abs(t + to - back) < 1e-9);
  }
  assert.ok(liftSilence(back) === undefined && liftSilence(10) === undefined, 'a phone that wakes up later loses nothing');
});

test('the timetable holds together: doors, lines, pictures, and the clip is as long as the scene', () => {
  assert.ok(liftDoors(undefined) === 0 && liftDoors(LIFT.doorsFrom) === 0 && liftDoors(LIFT.doorsTo) === 1 && liftDoors(100) === 1);
  assert.ok(Math.abs(LIFT.hit + SCARE.hit + SCARE.black - LIFT.light) < 1e-9);
  assert.equal(liftLine(LIFT.sorry)?.id, 'A16');
  assert.equal(liftLine(LIFT.sleep)?.id, 'A17');
  assert.equal(liftLine(LIFT.sorry + ADITA_SOUNDS.A16.seconds + .01), undefined);
  for (const id of ['A03', 'A16', 'A17']) assert.ok(text.lines[id]);
  assert.equal(liftShot({ lift: {} }, 5), undefined);
  assert.equal(liftShot({ lift: { from: 0 } }, 0)!.fov, 62);
  assert.equal(liftShot({ lift: { from: 0 } }, 14 * HZ)!.fov, 72);
  assert.equal(liftShot({ lift: { from: 0 } }, LIFT.open * HZ)!.fov, 62);
  assert.equal(liftShot({ lift: { from: 0 } }, (LIFT.open + 2) * HZ), undefined);
  // The scene after the credits plays PassedOut from the TV's file.
  const clips = (file: string) => {
    const bytes = readFileSync(new URL(file, import.meta.url));
    return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as { animations: { name: string; samplers: { input: number }[] }[]; accessors: { max?: number[] }[] };
  };
  const tv = clips('../shared/adita/tv/adita.glb'), phone = clips('../shared/adita/phone/adita.glb');
  assert.deepEqual(tv.animations.map((a) => a.name).sort(), ['CrawlStairs', 'LiftScene', 'MxArgue1', 'MxTalk2', 'PassedOut', 'Scare']);
  assert.deepEqual(phone.animations.map((a) => a.name).sort(), ['CrawlStairs', 'LiftScene', 'MxArgue1', 'MxTalk2', 'Scare']);
  for (const file of [tv, phone]) {
    const scene = file.animations.find((a) => a.name === 'LiftScene')!;
    assert.ok(Math.abs(Math.max(...scene.samplers.map((s) => file.accessors[s.input].max![0])) - LIFT.open) < .05);
  }
});

test('the thuds: the same on every screen, 4 to 7 s apart, louder each time, often after 25 s, none after 40', () => {
  for (let since = 0; since < 3000; since += 37) {
    const list = [...thuds(since)];
    assert.deepEqual(list, [...thuds(since)]);
    assert.equal(list[0].at, LIFT.first);
    list.forEach((thud, i) => {
      assert.ok(thud.at < LIFT.alone && thud.loud <= 1);
      if (!i) return;
      const gap = thud.at - list[i - 1].at, before = list[i - 1].at < LIFT.often;
      assert.ok(before ? gap >= 4 - 1e-9 && gap <= 7 : gap >= LIFT.rush[0] && gap <= LIFT.rush[1], `${gap} s`);
      assert.ok(thud.loud >= list[i - 1].loud);
    });
    assert.ok(list.filter(({ at }) => at > LIFT.often).length >= 5);
    assert.equal(thudsBetween(since, 0, 100).length, list.length);
    for (let t = 0; t < 40; t += .05) assert.ok(Math.abs(liftShake(since, t)) <= .006);
  }
});

test('M-103: nobody walks through the legs of the one asleep on the sofa, and there is room to pass', () => {
  const asleep = [FRONT_OPEN, SOFA.id, SLEEPER.id], { box } = SLEEPER;
  assert.ok(move({ x: 8.35, z: 11.6 }, 0, 1, asleep).z <= box.z - RADIUS + .01, 'they stop before his feet');
  for (let x = 7.5; x <= 9.5; x += .05) assert.ok(!blocked({ x, z: 11.9 }, asleep), `free at ${x}`);
  for (let x = LANDING.x; x < LANDING.x + LANDING.w; x += .1) for (let z = LANDING.z; z < LANDING.z + LANDING.d; z += .1) {
    if (offWay({ x, z }) >= LIFT_CLEAR) assert.ok(blocked({ x, z }, asleep) === blocked({ x, z }, [FRONT_OPEN, SOFA.id]), 'whoever was put out of his way does not stand in them');
  }
});
