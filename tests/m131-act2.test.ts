// M-131: act 2's two chases: the race for the living room's radiator, and Sebi who only looks towards the red door.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChaseView } from '../shared/chases.ts';
import { CHASE, CHASES, DANGER } from '../shared/chases.ts';
import { readLayout } from '../server/layout.ts';
import { APART as QUIET } from '../server/moments.ts';
import { Room } from '../server/room.ts';
import { Act2 } from '../server/act2.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACT2, type Act2Chase } from '../shared/act2/chases.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createDoorBodies } from '../shared/act2/bodies.ts';
import { act2Eye, APART, SCENES, seenHiding, tableAt } from '../shared/act2/stage.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { CURTAIN_TORN, furniture, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, freeNear, standSpot, targetsInView } from '../shared/level/motion.ts';
import { chaseWords } from '../shared/strings.ro.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; hidden?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; dark: string[]; open: string[]; closed: string[]; moments: { note(now: number, by: string): void };
  sebi: { spared: Map<string, number>; stunned: number; shaken: boolean; state: string; target?: string | null; pose: Point & { yaw: number }; cycle: string; takeable: boolean; snapshot(): { slip?: object } } };
const START: Record<Exclude<Act2Chase, 'balcony'>, Point> = { race: { x: 6, z: 7 }, redDoor: { x: 3, z: 3.4 } };

function setup(id: Exclude<Act2Chase, 'balcony'>, names: Character[] = ['alex', 'rada'], animals = false) {
  const room = new Room('ACTU');
  names.forEach((c, i) => { room.join('p' + i, 'ACTU'); room.pick('p' + i, c); });
  room.start();
  // Both, whichever of them the game plays now.
  (room as unknown as { act2: Act2 }).act2 = new Act2(['race', 'redDoor']);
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
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  /** Somebody walks in, and he is free for it. */
  const enter = (who = names[0], ticks = 40) => { for (let n = 0; n < ticks && !view(); n++) { free(); session(who).pose = { ...START[id], yaw: 0 }; tick(); } return view(); };
  const begin = (who = names[0]) => { inside.round.temperature = ACT2.from[id]; assert.equal(enter(who)?.id, id); };
  /** Plays it to the end: `way` chosen (none: no answer), presses in time or not at all, holding or not. */
  const run = ({ way, press = true, hold = true, by = 'p0' }: { way?: 0 | 1; press?: boolean | ((n: number) => boolean); hold?: boolean; by?: string }, each: (it: ChaseView) => void = () => {}) => {
    const parts: string[] = [];
    let last: ChaseView | undefined, pressed = 0, n = 0;
    for (; view() && n < 60 * HZ; n++) {
      const it = last = view()!, now = room.snapshot().tick, part = CHASES[it.id].parts[it.part];
      if (parts.at(-1) !== it.part) parts.push(it.part);
      each(it);
      if (part.do === 'choose' && way !== undefined && it.picked === undefined && now >= it.at + 10) room.chaseAct(by, { part: it.part, at: now, pick: way });
      if (part.do === 'hold' && hold && !it.held) room.chaseAct(by, { part: it.part, at: now, hold: true });
      for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now && (typeof press === 'function' ? press(pressed++) : press)) room.chaseAct(by, { part: it.part, at: now });
      tick();
    }
    assert.ok(n < 60 * HZ, 'it ends');
    return { parts, last: last!, seconds: n / HZ };
  };
  return { room, inside, session, tick, free, view, enter, begin, run };
}

test('each has its words, its numbers in the one table, and a scene for every part; nobody dies before 16 °C and the first miss costs nothing', () => {
  for (const id of ['race', 'redDoor'] as const) {
    assert.deepEqual(Object.keys(SCENES[id].parts).sort(), Object.keys(CHASES[id].parts).sort());
    assert.equal(DANGER[id].kills, false);
    assert.ok(DANGER[id].steps >= 2 && ACT2.from[id] >= 10 && ACT2.from[id] < 16);
    for (const part of Object.values(CHASES[id].parts)) for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : 'word' in part ? [part.word] : []) assert.match(chaseWords[word], /^[A-ZĂÂÎȘȚ]+$/);
  }
});

test('when: only from its degree on, once, with a minute of quiet, and not while he is busy or the light is off', () => {
  const t = setup('race');
  t.inside.round.temperature = ACT2.from.race - .5;
  assert.equal(t.enter(), undefined, 'too cold');
  t.inside.round.temperature = ACT2.from.race;
  t.inside.dark = ['living'];
  assert.equal(t.enter(), undefined, 'the light is one of the ways');
  t.inside.dark = [];
  t.inside.moments.note(t.room.snapshot().tick, 'test');
  assert.equal(t.enter(), undefined, 'something was just seen');
  t.inside.moments.note(-QUIET, 'test');
  Object.assign(t.inside.moments, { last: -Infinity });
  assert.equal(t.enter()?.id, 'race');
  assert.deepEqual([t.view()!.who, t.inside.round.temperature], ['alex', ACT2.from.race]);
  t.run({ way: 0 });
  Object.assign(t.inside.moments, { last: -Infinity });
  assert.equal(t.enter(), undefined, 'once in a game');
});

test('the second one goes to somebody else, for a minute; alone it is theirs at once', () => {
  const t = setup('race');
  t.begin('alex');
  t.run({ way: 0 });
  const next = (names: Character[]) => {
    const s = setup('redDoor', names);
    s.begin();
    return s;
  };
  assert.equal(next(['alex']).view()!.who, 'alex');
  t.inside.round.temperature = 15;
  Object.assign(t.inside.moments, { last: -Infinity });
  const enter = (who: Character) => { t.free(); t.session(who).pose = { ...START.redDoor, yaw: 0 }; t.tick(); };
  enter('alex');
  assert.equal(t.view(), undefined);
  t.session('alex').pose = { ...freeNear(landmarks.patrol.gaming, []), yaw: 0 };
  enter('rada');
  assert.equal(t.view()?.who, 'rada');
});

test('the red door goes before the rat that runs through the hall (M-129), and neither comes within a minute of the other', () => {
  const t = setup('redDoor', ['alex', 'rada'], true), hall = { x: 5.8, z: 5, yaw: Math.PI };
  (t.room as unknown as { act2: Act2 }).act2 = new Act2();
  t.inside.round.temperature = 14.6;
  assert.equal(roomAt(hall), 'hall');
  for (let n = 0; n < 40; n++) { t.free(); t.tick(); }
  t.free(); t.session('alex').pose = hall; t.tick();
  assert.equal(t.view()?.id, 'redDoor');
  assert.equal(t.room.snapshot().vermin, undefined);
  t.run({ way: 0 });
  t.session('alex').pose = hall; t.tick();
  assert.equal(t.room.snapshot().vermin, undefined);
});

/** Nobody goes through furniture, a wall or the other, and nobody jumps; seen every tick. */
function watched(t: ReturnType<typeof setup>, id: Act2Chase) {
  let was: { part: string; you: Point; him: Point } | undefined, nearest = Infinity;
  return { get nearest() { return nearest; }, each: (it: ChaseView) => {
    const you = t.session(it.who), him = t.inside.sebi.pose, d = Math.hypot(you.pose.x - him.x, you.pose.z - him.z);
    for (const [name, p] of [['you', you.pose], ['him', him]] as const) assert.equal(blocked(p, []), false, `${id} ${it.part} ${name} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`);
    if (was) for (const [name, a, b] of [['you', was.you, you.pose], ['him', was.him, him]] as const) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) * HZ < 6.2, `${id} ${it.part}: ${name} jumps ${(Math.hypot(a.x - b.x, a.z - b.z) * HZ).toFixed(1)} m/s`);
    if (!you.hidden) nearest = Math.min(nearest, d);
    was = { part: it.part, you: { ...you.pose }, him: { ...him } };
  } };
}

test('the race, the table: he goes over it and lies there, the radiator is on, he leaves them alone', () => {
  const t = setup('race');
  t.inside.closed = ['living'];
  t.begin();
  let fell = false, moved = 0;
  const w = watched(t, 'race'), { parts, last, seconds } = t.run({ way: 1 }, (it) => { w.each(it); fell ||= !!t.inside.sebi.snapshot().slip; moved = Math.max(moved, tableAt(it, t.room.snapshot().tick).z); });
  assert.deepEqual(parts, ['seen', 'run', 'door', 'table', 'falls', 'valve']);
  assert.ok(seconds >= 10 && seconds <= 30, String(seconds));
  assert.ok(fell && moved > .6 && w.nearest >= APART - .2, `${fell} ${moved} ${w.nearest}`);
  assert.equal(last.closer, 0);
  assert.ok(t.inside.open.includes('living') && !t.inside.closed.includes('living'));
  assert.equal(t.inside.sebi.spared.get('alex')! - t.room.snapshot().tick, ACT2.spareTicks, 'all of the peace is still to come');
  t.tick(3 * HZ);
  assert.notEqual(t.inside.sebi.target, 'alex');
  assert.equal(t.inside.sebi.snapshot().slip, undefined);
});

test('the race, the light: it is dark, he runs past within reach and shuts the radiator', () => {
  const t = setup('race');
  t.inside.open = ['living'];
  t.begin();
  let past = Infinity;
  const w = watched(t, 'race'), { parts } = t.run({ way: 0 }, (it) => { w.each(it); if (it.part === 'dark') past = Math.min(past, w.nearest); });
  assert.deepEqual(parts, ['seen', 'run', 'door', 'dark', 'past']);
  assert.ok(t.inside.dark.includes('living') && !t.inside.open.includes('living'));
  assert.ok(past < .9 && past > .35, String(past));
  assert.equal(roomAt(t.session('alex').pose), 'living');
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
    for (let n = 0; n < ACT2.spareTicks - 5; n++) { t.tick(); assert.notEqual(t.inside.sebi.target, 'alex', `${n / HZ} s`); }
  }
});

test('not in the tick in which he shakes something off; whose phone is gone stands in the way too', () => {
  const t = setup('race');
  t.inside.round.temperature = ACT2.from.race;
  t.free();
  t.inside.sebi.shaken = true;
  assert.equal(t.inside.sebi.takeable, false);
  t.inside.sebi.shaken = false;
  assert.equal(t.inside.sebi.takeable, true);
  const s = setup('redDoor');
  s.session('rada').pose = { x: 3, z: 3.6, yaw: 0 };
  s.room.disconnect('p1');
  s.inside.round.temperature = ACT2.from.redDoor;
  assert.equal(s.enter('alex'), undefined);
});

test('the coffee table never jumps, pressed or missed, and is there before he falls', () => {
  for (const press of [true, false]) {
    const t = setup('race');
    t.begin();
    let was = 0, step = 0, there = 0;
    t.run({ way: 1, press: (n) => n === 0 || press }, (it) => { const { z } = tableAt(it, t.room.snapshot().tick); step = Math.max(step, z - was); was = z; if (it.part === 'table') there = z; });
    assert.ok(step > 0 && step < .25 && there > .7, `${press} ${step} ${there}`);
  }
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
    assert.ok(apart > (id === 'race' ? .65 : .4) && apart < 1.1, `${id}: he stands before them, not in them (${apart})`);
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
  for (const [id, part] of [['race', 'run'], ['race', 'falls'], ['race', 'dark'], ['redDoor', 'where'], ['redDoor', 'under'], ['redDoor', 'behindLeaves']] as const) {
    const t = setup(id), way = part === 'falls' || part === 'under' ? 1 : 0;
    t.begin();
    for (let m = 0; t.view()?.part !== part && m < 60 * HZ; m++) {
      const it = t.view()!, now = t.room.snapshot().tick, does = CHASES[id].parts[it.part].do;
      if (does === 'choose' && it.picked === undefined && now >= it.at + 10) t.room.chaseAct('p0', { part: it.part, at: now, pick: way });
      if (does === 'hold' && !it.held) t.room.chaseAct('p0', { part: it.part, at: now, hold: true });
      for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) t.room.chaseAct('p0', { part: it.part, at: now });
      t.tick();
    }
    assert.equal(t.view()?.part, part);
    t.tick(20);
    t.room.disconnect('p0');
    if (part === 'falls') { t.tick(5 * HZ); assert.ok(t.room.snapshot().tick - (t.inside.sebi.snapshot().slip as { tick: number }).tick < 25, 'he lies there as long as it waits'); }
    let n = part === 'falls' ? 5 * HZ : 0;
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
