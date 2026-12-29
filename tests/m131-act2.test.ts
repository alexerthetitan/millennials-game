// M-131: act 2's two chases: the race for the living room's radiator, and Sebi who only looks towards the red door.
import assert from 'node:assert/strict';
import test from 'node:test';
import { meddled } from './places.ts';
import type { ChaseView } from '../shared/chases.ts';
import { CHASE, CHASES, DANGER } from '../shared/chases.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import { Rhythm } from '../server/rhythm.ts';
import { doorSide, radiatorStand, route, seatVisitors, tvStand } from '../server/navigation.ts';
import { onFilm } from '../shared/slowmo.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { RHYTHM } from '../shared/rhythm.ts';
import { type Act2Chase } from '../shared/act2/chases.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createDoorBodies } from '../shared/act2/bodies.ts';
import { act2Eye, COFFEE_TABLE, onCoffeeTable, OUT_OF_SOFA, SCENES, seenHiding, tableAt } from '../shared/act2/stage.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { CASE_DOWN, CURTAIN_TORN, FRONT_OPEN, furniture, landmarks, roomAt, rooms, SHOVED, TABLE_SHOVED, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, distanceTo, freeNear, hideSpots, move, RADIUS, shovedTable, standSpot, targetsInView } from '../shared/level/motion.ts';
import { frontPoint, containers, onTop } from '../shared/level/items.ts';
import { seats, standUp } from '../shared/level/seats.ts';
import { chaseWords } from '../shared/strings.ro.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; hidden?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; dark: string[]; open: string[]; closed: string[]; moments: { note(now: number, by: string): void };
  sebi: { spared: Map<string, number>; stunned: number; shaken: boolean; state: string; target?: string | null; pose: Point & { yaw: number }; cycle: string; takeable: boolean; snapshot(): { slip?: object } } };
const START: Record<Exclude<Act2Chase, 'balcony'>, Point> = { race: { x: 6, z: 7 }, redDoor: { x: 3, z: 3.4 } };

/** M-191: he has left the thermostat in the hall, and `who` has it. */
const taken = (t: { inside: Inside; rhythm: Rhythm }, who: string) => { if (t.rhythm.waits('race') && t.inside.round.temperature >= RHYTHM.heat.race!.from) meddled(t.inside, 'race', who); };
function setup(id: Exclude<Act2Chase, 'balcony'>, names: Character[] = ['alex', 'rada'], animals = false) {
  const room = new Room('ACTU');
  names.forEach((c, i) => { room.join('p' + i, 'ACTU'); room.pick('p' + i, c); });
  // M-180: the steps of the story set them off, the race first.
  room.story = id === 'race' ? ['race', 'redDoor'] : ['redDoor'];
  room.start();
  const rhythm = (room as unknown as { rhythm: Rhythm }).rhythm;
  // Without the small animals (M-129): the rat that runs through the hall would take the minute between two moments.
  if (animals) (room as unknown as { vermin: { plays: string[] } }).vermin.plays = ['roaches', 'film', 'run'];
  else for (const kind of ['roaches', 'film', 'run']) (room as unknown as { vermin: { had: Set<string> } }).vermin.had.add(kind);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  let seq = 0;
  const tick = (n = 1) => { while (n--) { names.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  names.forEach((c) => { session(c).pose = { ...freeNear(landmarks.patrol.gaming, []), yaw: 0 }; });
  // The first knock (M-118) is not what these are about; in act 2 it waits for the slipper (M-130) and would come in between.
  Object.assign(room, { firstKnock: 0 });
  inside.round.temperature = 10;
  tick(2);
  inside.dark = [];
  const free = () => { Object.assign(inside.sebi, { state: 'Routine', cycle: 'calm' }); Object.assign(inside.sebi.pose, landmarks.patrol.kitchen); };
  /** M-182: both have walked to where it begins, and the thermostat was held. */
  const there = () => { const step = room as unknown as { cue?: { id: 'race' | 'redDoor'; done?: true; stuck?: true; leads?: { to: unknown; since: number } } }; if (step.cue) { step.cue.done = step.cue.stuck = true; if (step.cue.leads) step.cue.leads.since = -1e9; Object.assign(inside.sebi.pose, SCENES[step.cue.id].him); (inside.sebi as unknown as { path: unknown[] }).path = []; } };
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  /** Somebody walks in, and he is free for it. */
  const enter = (who = names[0], ticks = 40) => { taken({ inside, rhythm }, who); for (let n = 0; n < ticks && !view(); n++) { free(); there(); rhythm.off = true; session(who).pose = { ...START[id], yaw: 0 }; tick(); } return view(); };
  const begin = (who = names[0]) => { inside.round.temperature = RHYTHM.heat[id]!.from; assert.equal(enter(who)?.id, id); };
  /** Plays it to the end: `way` chosen (none: no answer), presses in time or not at all, holding or not. */
  const run = ({ way, press = true, hold = true, by = 'p0', early = 0 }: { way?: 0 | 1; press?: boolean | ((n: number) => boolean); hold?: boolean; by?: string; early?: number }, each: (it: ChaseView) => void = () => {}) => {
    const parts: string[] = [];
    let last: ChaseView | undefined, pressed = 0, n = 0;
    for (; view() && n < 60 * HZ; n++) {
      const it = last = view()!, now = room.snapshot().tick, part = CHASES[it.id].parts[it.part];
      if (parts.at(-1) !== it.part) parts.push(it.part);
      each(it);
      if (part.do === 'choose' && way !== undefined && it.picked === undefined && now >= it.at + 10) room.chaseAct(by, { part: it.part, at: now, pick: way });
      if (part.do === 'hold' && hold && !it.held) room.chaseAct(by, { part: it.part, at: now, hold: true });
      for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now + early && (typeof press === 'function' ? press(pressed++) : press)) room.chaseAct(by, { part: it.part, at: now });
      tick();
    }
    assert.ok(n < 60 * HZ, 'it ends');
    return { parts, last: last!, seconds: n / HZ };
  };
  return { room, inside, rhythm, session, tick, free, there, view, enter, begin, run };
}

test('each has its words, its numbers in the one table, and a scene for every part; nobody dies before 16 °C and the first miss costs nothing', () => {
  for (const id of ['race', 'redDoor'] as const) {
    assert.deepEqual(Object.keys(SCENES[id].parts).sort(), Object.keys(CHASES[id].parts).sort());
    assert.equal(DANGER[id].kills, false);
    assert.ok(DANGER[id].steps >= 2 && RHYTHM.heat[id]!.from >= 10 && RHYTHM.heat[id]!.from < 16);
    for (const part of Object.values(CHASES[id].parts)) for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : 'word' in part ? [part.word] : []) assert.match(chaseWords[word], /^[A-ZĂÂÎȘȚ]+$/);
  }
});

test('when: only from its degree on, once, and not while he has somebody in his hands', () => {
  const t = setup('race');
  t.inside.round.temperature = RHYTHM.heat.race!.from - .5;
  assert.equal(t.enter(), undefined, 'too cold');
  t.inside.round.temperature = RHYTHM.heat.race!.from;
  // M-180: neither a scare just before nor the light keeps it from coming.
  t.inside.dark = ['living'];
  t.inside.moments.note(t.room.snapshot().tick, 'test');
  assert.equal(t.enter()?.id, 'race');
  assert.ok(!t.inside.dark.includes('living'), 'the light is one of the ways');
  assert.deepEqual([t.view()!.who, t.inside.round.temperature], ['alex', RHYTHM.heat.race!.from]);
  t.run({ way: 0 });
  assert.equal(t.enter(), undefined, 'once in a game');
});

test('the next one a minute later, for whoever does its step, also twice running (M-182)', () => {
  for (const names of [['alex', 'rada'], ['alex']] as Character[][]) {
    const t = setup('race', names);
    t.begin('alex');
    t.run({ way: 0 });
    t.inside.round.temperature = RHYTHM.heat.redDoor!.from;
    assert.equal(t.enter('alex'), undefined, 'not within the minute');
    t.session('alex').pose = { ...freeNear(landmarks.patrol.gaming, []), yaw: 0 };
    for (let n = 0; n < RHYTHM.quietTicks; n++) { t.free(); t.tick(); }
    t.rhythm.off = true; t.free(); t.session('alex').pose = { ...START.redDoor, yaw: 0 };
    for (let n = 0; n < 10 && !t.view(); n++) { t.free(); t.there(); t.tick(); }
    assert.equal(t.view()?.id, 'redDoor');
    assert.equal(t.view()!.who, 'alex');
  }
});

test('the red door goes before the rat that runs through the hall (M-129), and the rat does not come within a minute of it', () => {
  const t = setup('redDoor', ['alex', 'rada'], true), hall = { x: 5.8, z: 5, yaw: Math.PI };
  t.begin();
  assert.equal(t.room.snapshot().vermin, undefined);
  t.run({ way: 0 });
  t.session('alex').pose = hall; t.tick();
  assert.equal(t.room.snapshot().vermin, undefined);
});

test('the game starts the race by itself: from 12 °C on, for whoever has the thermostat in the hall', () => {
  const t = setup('race', ['alex', 'rada'], true), hall = { x: 5.8, z: 5, yaw: Math.PI };
  const after = (temperature: number) => { t.inside.round.temperature = temperature; for (let n = 0; n < 40; n++) { t.free(); t.tick(); } taken(t, 'alex'); t.free(); for (let n = 0; n < 45 * HZ && !t.view(); n++) { /* (Held there: M-188, he has his legs back once before it is a cut.) */ t.session('alex').pose = { ...hall }; t.tick(); } return t.view()?.id; };
  assert.equal(after(10), undefined);
  assert.equal(after(12), 'race');
});

test('the kicked table and the fallen bookcase together: free where they stood, blocked where the table is now', () => {
  const box = furniture.find((f) => f.id === COFFEE_TABLE)!.box, was = { x: box.x + box.w / 2, z: box.z + .1 }, now = { x: was.x, z: box.z + box.d + SHOVED.z - .1 };
  for (const more of [[], [CASE_DOWN]]) {
    assert.ok(blocked(was, more) && !blocked(was, [...more, TABLE_SHOVED]));
    assert.ok(!blocked(now, more) && blocked(now, [...more, TABLE_SHOVED]));
  }
});

/** The coffee table where it stands during the race. */
const atTable = (p: Point) => { const { x, z, w, d } = furniture.find((f) => f.id === COFFEE_TABLE)!.box, n = z + OUT_OF_SOFA; return Math.hypot(p.x - Math.max(x, Math.min(x + w, p.x)), p.z - Math.max(n, Math.min(n + d, p.z))) < RADIUS; };
/** Nobody goes through furniture, a wall or the other, and nobody jumps; seen every tick. */
function watched(t: ReturnType<typeof setup>, id: Act2Chase) {
  let was: { part: string; you: Point; him: Point } | undefined, nearest = Infinity;
  return { get nearest() { return nearest; }, each: (it: ChaseView) => {
    const you = t.session(it.who), him = t.inside.sebi.pose, d = Math.hypot(you.pose.x - him.x, you.pose.z - him.z);
    // (He goes over the coffee table.)
    for (const [name, p] of [['you', you.pose], ['him', him]] as const) if (name === 'you' || !/^(kicked|out)$/.test(it.part)) assert.equal(id === 'race' ? blocked(p, [], undefined, .45) || atTable(p) : blocked(p, []), false, `${id} ${it.part} ${name} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`);
    if (was) for (const [name, a, b] of [['you', was.you, you.pose], ['him', was.him, him]] as const) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) * HZ < 6.2, `${id} ${it.part}: ${name} jumps ${(Math.hypot(a.x - b.x, a.z - b.z) * HZ).toFixed(1)} m/s`);
    if (!you.hidden) nearest = Math.min(nearest, d);
    was = { part: it.part, you: { ...you.pose }, him: { ...him } };
  } };
}

test('the race: the radiator first, the table between them, they kick it at him, he goes over it and they are gone; he leaves them alone', () => {
  const t = setup('race');
  t.inside.closed = ['living'];
  t.begin();
  let fell = false, on: string | undefined;
  const w = watched(t, 'race'), { parts, last, seconds } = t.run({}, (it) => { w.each(it); fell ||= !!t.inside.sebi.snapshot().slip; if (t.inside.open.includes('living')) on ??= it.part; });
  assert.deepEqual(parts, ['seen', 'run', 'into', 'turn', 'turned', 'round', 'across', 'kick', 'kicked', 'out']);
  assert.ok(seconds >= 8 && seconds <= 15, String(seconds));
  assert.ok(fell && on === 'turned', `${fell} ${on}`);
  assert.equal(last.closer, 0);
  assert.ok(!t.inside.closed.includes('living') && !t.inside.dark.includes('living'));
  assert.equal(t.inside.sebi.spared.get('alex')! - t.room.snapshot().tick, RHYTHM.quietTicks, 'all of the peace is still to come');
  t.tick(3 * HZ);
  assert.notEqual(t.inside.sebi.target, 'alex');
  assert.equal(t.inside.sebi.snapshot().slip, undefined);
});

test('the race: they stop on opposite sides of the table, facing each other; the kick sends it into his legs, and it never runs back', () => {
  const t = setup('race'), { x, z, w, d } = furniture.find((f) => f.id === COFFEE_TABLE)!.box;
  let far = 0, ended = 0;
  t.begin();
  t.run({}, (it) => {
    const { pose: you } = t.session('alex'), him = t.inside.sebi.pose, now = t.room.snapshot().tick, by = tableAt(it, now).z;
    if (process.env.SHOW) console.log(it.part, now - it.at, you.x.toFixed(2), you.z.toFixed(2), him.x.toFixed(2), him.z.toFixed(2), by.toFixed(2), you.yaw.toFixed(2), him.yaw.toFixed(2));
    assert.ok(by >= far - 1e-9, `${it.part} ${by}`);
    far = by;
    if (it.part === 'kick') {
      for (const p of [you, him]) assert.ok(p.x > x && p.x < x + w, `${p.x}`);
      assert.ok(you.z < z + OUT_OF_SOFA && him.z > z + d + OUT_OF_SOFA, `${you.z} ${him.z}`);
      for (const [a, b] of [[you, him], [him, you]]) assert.ok(-Math.sin(a.yaw) * (b.x - a.x) - Math.cos(a.yaw) * (b.z - a.z) > .95 * Math.hypot(b.x - a.x, b.z - a.z), 'they face each other');
    }
    if (it.part === 'out') ended = by;
  });
  assert.ok(ended > OUT_OF_SOFA + .4, String(ended));
});

test('the race: the hand slips and it goes on; no kick, and he has them, with the radiator on', () => {
  const t = setup('race'), w = watched(t, 'race');
  t.inside.closed = ['living'];
  t.begin();
  const once = t.run({ press: (n) => n > 0 }, w.each);
  assert.deepEqual(once.parts.slice(3), ['turn', 'slips', 'round', 'across', 'kick', 'kicked', 'out']);
  assert.equal(once.last.end?.won ?? true, true);
  const s = setup('race'), v = watched(s, 'race');
  s.begin();
  const { parts, last } = s.run({ press: (n) => n < 1 }, v.each);
  assert.deepEqual(parts.slice(3), ['turn', 'turned', 'round', 'across', 'kick', 'grabbed']);
  assert.equal(last.end?.won, false);
  assert.ok(s.inside.open.includes('living'));
});

test('the race: KICK far too early is a miss, but he has them when he would have; afterwards nothing is left of his fall', () => {
  for (const early of [16, 10, 6]) {
    const t = setup('race'), w = watched(t, 'race');
    t.begin();
    let kicks = 0;
    const { parts, last } = t.run({ early }, (it) => { w.each(it); if (it.part === 'kick') kicks++; });
    if (parts.includes('grabbed')) {
      assert.ok(kicks >= 18, `${early} ${kicks}`);
      assert.equal(last.end?.won, false);
      t.tick(2);
      assert.equal(t.inside.sebi.snapshot().slip, undefined);
    } else assert.notEqual(early, 16);
  }
});

test('somebody stands where they go behind the table: they are moved out of the way, and it begins (M-180)', () => {
  const t = setup('race');
  t.inside.round.temperature = RHYTHM.heat.race!.from;
  t.session('rada').pose = { x: 10.1, z: 1.6, yaw: 0 };
  assert.equal(t.enter()?.id, 'race');
  t.tick(2 * HZ);
  assert.ok(Math.hypot(t.session('rada').pose.x - 10.1, t.session('rada').pose.z - 1.6) > .3);
});

test('slow motion: while the rings close; time never stands still or runs back, on the pages as on the server', () => {
  const t = setup('race'), slowest: Record<string, number> = {};
  t.begin();
  let was: { real: number; film: number } | undefined;
  t.run({ way: 0 }, (it) => {
    const state = t.room.snapshot(), film = onFilm(state, state.tick);
    if (was) { const by = (film.tick - was.film) / (state.tick - was.real); assert.ok(by > .24 && by < 1.001, `${it.part} ${by}`); }
    was = { real: state.tick, film: film.tick };
    slowest[it.part] = Math.min(slowest[it.part] ?? 1, film.rate);
  });
  for (const [part, rate] of Object.entries(slowest)) assert.equal(rate < .3, ['turn', 'kick'].includes(part), `${part} ${rate}`);
  assert.equal(onFilm(t.room.snapshot(), t.room.snapshot().tick).lag, 0, 'over: the real time');
});

test('his room: under the bed or behind the curtain he stops in front of them for five seconds, looks towards the red door and goes', () => {
  for (const way of [0, 1] as const) {
    const t = setup('redDoor');
    t.inside.closed = ['sebi'];
    t.begin();
    let still = 0;
    const w = watched(t, 'redDoor'), { parts } = t.run({ way }, (it) => {
      w.each(it);
      const { x, z } = t.inside.sebi.pose, at = way ? { x: 2.9, z: 2.36 } : { x: 1.15, z: 2.65 };
      if (it.part !== 'steps' && Math.hypot(x - at.x, z - at.z) < 1.65) still++;
    });
    assert.deepEqual(parts.slice(2), way ? ['dive', 'under', 'underHush', 'underLeaves'] : ['slip', 'behind', 'behindHush', 'behindLeaves']);
    assert.ok(still >= 5 * HZ, `${still / HZ} s`);
    assert.equal(t.session('alex').hidden, way ? 'sebiBed' : 'sebiCurtain', 'still in there');
    assert.equal(roomAt(t.inside.sebi.pose), 'hall');
    // Out at once: he does not turn round for them.
    t.session('alex').hidden = undefined;
    t.session('alex').pose = { ...START.redDoor, yaw: 0 };
    for (let n = 0; n < RHYTHM.quietTicks - 5; n++) { t.tick(); assert.notEqual(t.inside.sebi.target, 'alex', `${n / HZ} s`); }
  }
});

test('whoever stands in the way, their phone gone too, steps out of it in the room (tests/bystanders.test.ts)', () => {
  const s = setup('redDoor');
  s.session('rada').pose = { x: 3, z: 3.6, yaw: 0 };
  s.room.disconnect('p1');
  s.inside.round.temperature = RHYTHM.heat.redDoor!.from;
  assert.equal(s.enter('alex')?.who, 'alex');
  assert.equal(roomAt(s.session('rada').pose), 'sebi');
  assert.ok(!blocked(s.session('rada').pose, s.inside.closed));
});

test('mistakes bring him nearer; at none left he has them: the ear, not death; with `kills` it is death', () => {
  for (const id of ['race', 'redDoor'] as const) {
    const t = setup(id), w = watched(t, id);
    t.begin();
    const { last } = t.run({ press: false, hold: false }, w.each);
    assert.equal(last.end?.won, false, id);
    const { x, z } = t.inside.sebi.pose, you = t.session('alex');
    const apart = Math.hypot(you.pose.x - x, you.pose.z - z);
    // (Out of a hiding place it is his ordinary catch that puts them right.)
    // (In the race he has them by the shirt across the table.)
    assert.ok(apart > (id === 'race' ? 1.5 : .4) && apart < (id === 'race' ? 2 : 1.1), `${id}: he stands before them, not in them (${apart})`);
    t.tick(3);
    assert.deepEqual([you.ghost, you.hidden], [undefined, undefined]);
    assert.equal(t.inside.sebi.target, 'alex');
    // One mistake is not the end.
    const one = setup(id);
    one.begin();
    assert.equal(one.run({ way: 0, press: (n) => n > 0 }).last.end?.won ?? true, true);
    const deadly = setup(id), was = DANGER[id].kills;
    DANGER[id].kills = true;
    try { deadly.begin(); deadly.run({ press: false, hold: false }); deadly.tick(2); assert.equal(deadly.session('alex').ghost, true); } finally { DANGER[id].kills = was; }
  }
});

test('every way through ends, wherever it goes wrong; the others and their buttons do nothing', () => {
  for (const id of ['race', 'redDoor'] as const) for (const way of [undefined, 0, 1] as const) for (const bad of [-1, 0, 1, 2, 3]) for (const hold of [true, false]) {
    const t = setup(id), w = watched(t, id);
    t.begin();
    t.run({ way, hold, press: (n) => n !== bad }, w.each);
    t.tick(HZ);
  }
  const t = setup('race');
  t.begin();
  assert.equal(t.run({ way: 0, by: 'p1' }).last.picked, undefined);
});

test('their phone goes in the middle: it waits, then goes on the safer way; the flat is as it was', () => {
  for (const [id, part] of [['race', 'run'], ['race', 'kicked'], ['race', 'round'], ['redDoor', 'where'], ['redDoor', 'under'], ['redDoor', 'behindLeaves']] as const) {
    const t = setup(id), way = part === 'under' ? 1 : 0;
    t.begin();
    for (let m = 0; t.view()?.part !== part && m < 60 * HZ; m++) {
      const it = t.view()!, now = t.room.snapshot().tick, does = CHASES[id].parts[it.part].do;
      if (does === 'choose' && it.picked === undefined && now >= it.at + 10) t.room.chaseAct('p0', { part: it.part, at: now, pick: way });
      if (does === 'hold' && !it.held) t.room.chaseAct('p0', { part: it.part, at: now, hold: true });
      for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) t.room.chaseAct('p0', { part: it.part, at: now });
      t.tick();
    }
    assert.equal(t.view()?.part, part);
    t.tick(part === 'kicked' ? 4 : 20);
    t.room.disconnect('p0');
    if (part === 'kicked') { t.tick(5 * HZ); assert.ok(t.room.snapshot().tick - (t.inside.sebi.snapshot().slip as { tick: number }).tick < 25, 'he lies there as long as it waits'); }
    let n = part === 'kicked' ? 5 * HZ : 0;
    while (t.view() && n++ < 60 * HZ) t.tick();
    assert.ok(n > CHASE.waits && n < 60 * HZ);
    assert.equal(t.session('alex').ghost, undefined);
  }
});

test('the cameras: inside their room and the flat, off the furniture except in the two hiding places', () => {
  for (const id of ['race', 'redDoor'] as const) for (const part of Object.keys(CHASES[id].parts)) {
    const eye = act2Eye({ kind: 'chase', id, who: 'alex', since: 0, part, at: 0, closer: 0 });
    assert.equal(roomAt(eye), eye.feed, `${id} ${part}`);
    if (!/^(under|behind)/.test(part)) assert.ok(!furniture.some((f) => f.solid && !f.hidden && f.height > eye.y && eye.x > f.box.x && eye.x < f.box.x + f.box.w && eye.z > f.box.z && eye.z < f.box.z + f.box.d), `${id} ${part}`);
    assert.ok(eye.y > .1 && eye.y < 2.4);
  }
});

test('the picture shows somebody who hides only behind the curtain, once he is there; a missed HUSH is not the end but has its own part', () => {
  const at = (id: Act2Chase, part: string) => ({ id, part }) as ChaseView;
  for (const id of ['race', 'redDoor'] as const) for (const part of Object.keys(CHASES[id].parts)) assert.equal(seenHiding(at(id, part)), id === 'redDoor' && /^behind(Hush|Stare|Leaves)$/.test(part), part);
  for (const [way, name] of [[0, 'behind'], [1, 'under']] as const) {
    const t = setup('redDoor');
    t.begin();
    const { parts, last } = t.run({ way, press: false });
    assert.deepEqual(parts.slice(-3), [name + 'Hush', name + 'Stare', name + 'Leaves']);
    assert.deepEqual([last.closer, last.end], [1, undefined]);
    const s = setup('redDoor');
    s.begin();
    // Never holding: found, and in the place where they are.
    assert.equal(s.run({ way, hold: false }).parts.at(-1), way ? 'foundUnder' : 'foundBehind');
  }
});

test('the filmed bodies: a page that comes in late shows what the others show, and a scene that waits holds them still', () => {
  const clip = (_: unknown, name: string) => ({ name }) as never, tick = 2000, HUSH = 46;
  const at = (part: string, begun: number, now: number, hit?: boolean) => ({ tick: now, phase: 'playing', sebi: { x: 2.1, z: 2.9, yaw: 1 }, players: [{ character: 'alex', x: 1.1, z: 2.65, yaw: 0 }],
    moment: { kind: 'chase', id: 'redDoor', who: 'alex', part, at: begun, since: 1900, marks: hit === undefined ? [] : [{ at: begun + 26, hit, said: begun + 26 }] } }) as unknown as Snapshot;
  const shown = (bodies: ReturnType<typeof createDoorBodies>, s: Snapshot) => bodies(s, s.tick * 50, () => undefined)!;
  {
    // Found at HUSH he is down there already: the bend goes on from where it is, in the same shot.
    const all = createDoorBodies(clip);
    let was = shown(all, at('underHush', tick, tick));
    for (let k = 1; k < HUSH; k++) was = shown(all, at('underHush', tick, tick + k, k > 27 ? false : undefined));
    const on = shown(all, at('foundLow', tick + HUSH, tick + HUSH));
    assert.ok(on.sebi.weight === 1 && Math.abs(on.sebi.t - was.sebi.t) < .1);
    assert.deepEqual(act2Eye({ ...at('foundLow', 0, 0).moment, closer: 3 } as never, 0).ty, act2Eye({ ...at('underStare', 0, 0).moment, closer: 1 } as never, 0).ty);
  }
  for (const way of ['under', 'behind']) {
    const all = createDoorBodies(clip);
    for (let k = 0; k < HUSH; k++) shown(all, at(way + 'Hush', tick, tick + k, k > 27 ? false : undefined));
    for (let k = 0; k <= 10; k++) shown(all, at(way + 'Stare', tick + HUSH, tick + HUSH + k));
    const here = shown(all, at(way + 'Stare', tick + HUSH, tick + HUSH + 11)), late = shown(createDoorBodies(clip), at(way + 'Stare', tick + HUSH, tick + HUSH + 11));
    assert.ok(Math.abs(here.sebi.t - late.sebi.t) < .1 && here.sebi.weight === late.sebi.weight, way);
    assert.equal(!!here.caught, !!late.caught);
    // Two seconds of waiting: the part begins later and later, and nobody moves.
    const before = here.sebi.t;
    let still = here;
    for (let k = 1; k <= 40; k++) still = shown(all, at(way + 'Stare', tick + HUSH + k, tick + HUSH + 11 + k));
    assert.ok(Math.abs(still.sebi.t - before) < 1e-6, way);
  }
});

test('the curtain he tears aside stays torn: for whoever comes in, after a death, not in a new game; nobody hides there', () => {
  const hides = (t: ReturnType<typeof setup>) => {
    const at = { ...standSpot('sebiCurtain', { x: 3, z: 3 }), yaw: 0 }, { closed } = t.room.snapshot();
    at.yaw = Math.atan2(at.x - 1.15, at.z - 2.65);
    t.session('rada').pose = at;
    const seen = targetsInView(at, at.yaw, { closed } as never).some((target) => target.id === 'sebiCurtain');
    t.room.hide('p1', 'sebiCurtain');
    const inside = t.session('rada').hidden === 'sebiCurtain';
    if (inside) t.room.hide('p1', null);
    return [seen, inside];
  };
  const safe = setup('redDoor');
  safe.begin();
  safe.run({ way: 0 });
  assert.ok(!safe.room.snapshot().closed.includes(CURTAIN_TORN), 'he went past it: it hangs as before');
  const t = setup('redDoor');
  assert.deepEqual(hides(t), [true, true]);
  // Out of his room again, and the place has rested. (Waiting for it, he might be at a lecture just then, and no chase begins in one.)
  t.tick();
  t.session('rada').pose = { ...freeNear(landmarks.patrol.gaming, []), yaw: 0 };
  (t.room as unknown as { rests: Record<string, number> }).rests = {};
  t.begin();
  // A phone that dropped while its player was behind it.
  t.session('rada').hidden = 'sebiCurtain';
  assert.equal(t.run({ way: 0, press: false, hold: false }).parts.at(-1), 'foundBehind');
  assert.ok(t.room.snapshot().closed.includes(CURTAIN_TORN));
  assert.equal(t.session('rada').hidden, undefined);
  t.tick(20 * HZ);
  assert.ok(t.room.snapshot().closed.includes(CURTAIN_TORN));
  t.session('alex').hidden = undefined;
  assert.deepEqual(hides(t), [false, false]);
  // On from a checkpoint of before it.
  const deaths = t.room as unknown as { phase: string; choices(): { n: number }[]; deaths: { back(n: number): unknown }; mark(place: string): { flat: { closed: string[] } }; };
  const mark = deaths.mark('dark');
  mark.flat.closed = mark.flat.closed.filter((id) => id !== CURTAIN_TORN);
  deaths.choices = () => [{ n: 0 }];
  deaths.deaths.back = () => ({ mark, dead: [] });
  deaths.phase = 'lost';
  assert.ok(t.room.again(0).ok);
  assert.equal(t.room.snapshot().closed.filter((id) => id === CURTAIN_TORN).length, 1);
  deaths.phase = 'lobby';
  assert.ok(t.room.start().ok);
  assert.ok(!t.room.snapshot().closed.includes(CURTAIN_TORN), 'a new game is tidy');
});

test('the coffee table kicked into his legs stays there, and what lay on it on the rug: for walking, after a death, not in a new game', () => {
  type Thing = Point & { id: number; y: number; in?: string; place?: string };
  type Flat = { closed: string[]; clothes: Point[]; items: { things: Thing[]; put(kind: string, at: Point, now: number, thrown: boolean): void }; phase: string; choices(): { n: number }[]; deaths: { back(n: number): unknown }; mark(place: string): { flat: Flat } };
  const home = furniture.find((f) => f.id === 'coffeeTable')!.box, middle = (b: typeof home) => ({ x: b.x + b.w / 2, z: b.z + b.d / 2 }), now = shovedTable();
  const lay = (flat: Flat) => { const thing = flat.items.things[0]!; delete thing.in; Object.assign(thing, onTop('coffeeTable', 0), { place: 'coffeeTable' }); return thing.id; };
  // Caught before it: it has not moved.
  const lost = setup('race');
  lost.begin();
  lost.run({ press: (n) => n < 1 });
  assert.ok(!lost.room.snapshot().closed.includes(TABLE_SHOVED));

  const t = setup('race'), flat = t.room as unknown as Flat, id = lay(flat);
  const thing = () => t.room.snapshot().items!.things.find((it) => it.id === id)!;
  t.begin();
  flat.items.put('ceai', middle(now), 0, false);
  const low = flat.items.things.at(-1)!.id;
  flat.clothes.push({ ...flat.clothes[0], ...middle(now) });
  t.session('rada').pose = { ...middle(now), yaw: 0 };
  t.run({}, (it) => { if (it.part === 'out') { assert.ok(t.room.snapshot().closed.includes(TABLE_SHOVED)); assert.ok(!blocked(t.session('rada').pose, flat.closed), 'Rada stands beside it'); } });
  const after = (flat: Flat, under = flat.items.things.find((it) => it.id === low)!) => {
    assert.ok(!onCoffeeTable(thing()) && thing().y < .1 && !blocked(thing(), flat.closed), 'on the rug, in reach');
    for (const it of [under, ...flat.clothes]) assert.ok(distanceTo(it, now) >= RADIUS - 1e-6, 'nothing lies inside it');
    assert.ok(blocked(middle(now), flat.closed) && !blocked(middle(home), flat.closed));
  };
  after(flat);
  for (const who of ['alex', 'rada']) assert.ok(!blocked(t.session(who).pose, flat.closed), who);
  assert.ok(!blocked(t.inside.sebi.pose, flat.closed));
  // Walked into it stops them, where it was they go through.
  assert.ok(move({ x: now.x + .3, z: now.z + now.d + .5 }, 0, -1, flat.closed).z >= now.z + now.d + RADIUS - 1e-6);
  // Whoever walks, he too, still gets everywhere in the room, and to its door.
  const closed = [FRONT_OPEN, TABLE_SHOVED], hall = landmarks.patrol.hall;
  seatVisitors(closed);
  try {
    const goals = [landmarks.airLiving, radiatorStand('living'), tvStand(), doorSide('living').inside, ...rooms.filter((r) => r.id !== 'hall').map((r) => landmarks.patrol[r.id as 'living']),
      ...hideSpots.filter((s) => s.id === 'livingWardrobe').map((s) => standSpot(s.id, landmarks.patrol.living)), ...seats.filter((s) => roomAt(s) === 'living').map((s) => standUp(s, s, [], closed)),
      ...containers.filter((c) => c.room === 'living').map((c) => freeNear(frontPoint(c), closed))];
    for (const to of goals) { assert.ok(!blocked(to, closed), `free: ${JSON.stringify(to)}`); assert.ok(route(hall, to).length, `he gets to ${JSON.stringify(to)}`); }
    for (const p of route(hall, landmarks.airLiving)) assert.ok(!blocked(p, closed));
  } finally { seatVisitors([]); }
  // On from a checkpoint of before it.
  t.tick(HZ);
  const mark = flat.mark('dark');
  mark.flat.closed = mark.flat.closed.filter((it) => it !== TABLE_SHOVED);
  Object.assign(mark.flat.items.things.find((it) => it.id === id)!, onTop('coffeeTable', 0), { place: 'coffeeTable' });
  Object.assign(mark.flat.items.things.find((it) => it.id === low)!, middle(now));
  Object.assign(mark.flat.clothes.at(-1)!, middle(now));
  flat.choices = () => [{ n: 0 }];
  flat.deaths.back = () => ({ mark, dead: [] });
  flat.phase = 'lost';
  assert.ok(t.room.again(0).ok);
  assert.equal(t.room.snapshot().closed.filter((it) => it === TABLE_SHOVED).length, 1);
  after(flat);
  flat.phase = 'lobby';
  assert.ok(t.room.start().ok);
  assert.ok(!t.room.snapshot().closed.includes(TABLE_SHOVED), 'a new game is tidy');
});
