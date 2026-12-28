// M-145: act 3's chase: the bookcase in the gaming room.
import assert from 'node:assert/strict';
import test from 'node:test';
import { type Bone, Group, Vector3 } from 'three';
import { CHASE, CHASES, DANGER, type ChaseView } from '../shared/chases.ts';
import { readLayout } from '../server/layout.ts';
import { radiatorStand, route, seatVisitors } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { LATE, ACT3 } from '../shared/act3/chases.ts';
import { chaseSounds } from '../shared/act3/sounds.ts';
import { behind, onFilm } from '../shared/slowmo.ts';
import { createBookcase } from '../shared/act3/bookcase.ts';
import { cues } from '../shared/cues.ts';
import { timeline } from '../shared/interpolation.ts';
import type { Snapshot } from '../shared/protocol.ts';
import type { SlapClip } from '../shared/players/slaps.ts';
import { act2Eye, SCENES } from '../shared/act2/stage.ts';
import { GRIP, FRONT, TAKEN } from '../shared/act3/stage.ts';
import { AT } from '../shared/players/struggling.ts';
import { carriedOn, createCarrying, LIFTED } from '../shared/players/carrying.ts';
import { HZ, type Character, REDROOM } from '../shared/constants.ts';
import { CASE_DOWN, furniture, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { OVER, within } from '../shared/level/clearance.ts';
import { useLayout } from '../shared/level/layout.ts';
import { besideCase, blocked, caseLies, distanceTo, footing, freeNear, hideSpots, move, onCase } from '../shared/level/motion.ts';
import { createSebiLayer } from '../shared/sebi/layer.ts';
import { chaseWords } from '../shared/strings.ro.ts';
import { clips, pathOf, skeleton } from './clip-path.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; hidden?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; red: { thermostat: string }; act2: { done: Set<string> };
  sebi: { spared: Map<string, number>; state: string; target: string | null; pose: Point & { yaw: number }; cycle: string; prowls: boolean; haunt?: object } };

function setup(names: Character[] = ['alex', 'rada']) {
  const room = new Room('ACTU', Date.now, { ejects: true });
  names.forEach((c, i) => { room.join('p' + i, 'ACTU'); room.pick('p' + i, c); });
  room.start();
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  let seq = 0;
  const tick = (n = 1) => { while (n--) { names.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  const rest = () => names.forEach((c) => { session(c).pose = { ...freeNear(landmarks.patrol.kitchen, []), yaw: 0 }; });
  rest();
  tick(2);
  inside.round.temperature = 16;
  tick(2);
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' && it.id === 'bookcase' ? it : undefined; };
  let prowls = true;
  Object.defineProperty(inside.sebi, 'prowls', { configurable: true, get: () => prowls });
  const enter = (who = names[0], ticks = 3) => {
    inside.red.thermostat = 'ice';
    for (let n = 0; n < ticks && !view(); n++) { rest(); Object.assign((room as unknown as { moments: object }).moments, { free: () => true }); session(who).pose = { x: 5.9, z: 8, yaw: 0 }; tick(); }
    return view();
  };
  const run = ({ way, then, press = true, hold = true, by = 'p0' }: { way?: 0 | 1; then?: 0 | 1; press?: boolean | ((n: number) => boolean); hold?: boolean | ((t: number) => boolean); by?: string } = {}, each: (it: ChaseView) => void = () => {}) => {
    const parts: string[] = [];
    let last: ChaseView | undefined, pressed = 0, n = 0;
    for (; view() && n < 60 * HZ; n++) {
      const it = last = view()!, now = room.snapshot().tick, part = CHASES.bookcase.parts[it.part], pick = it.part === 'where' ? way : then;
      if (parts.at(-1) !== it.part) parts.push(it.part);
      each(it);
      if (part.do === 'choose' && pick !== undefined && it.picked === undefined && now >= it.at + 10) room.chaseAct(by, { part: it.part, at: now, pick });
      const holds = typeof hold === 'function' ? hold(now - it.at) : hold;
      if (part.do === 'hold' && holds !== !!it.held) room.chaseAct(by, { part: it.part, at: now, hold: holds });
      for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now && (typeof press === 'function' ? press(pressed++) : press)) room.chaseAct(by, { part: it.part, at: now });
      tick();
    }
    assert.ok(n < 60 * HZ, 'it ends');
    return { parts, last: last!, seconds: n / HZ };
  };
  return { room, inside, session, tick, view, enter, run, busy: () => { prowls = false; } };
}
const PULLS = ['pull1', 'pull2', 'pull3', 'falls', 'out', 'door'];

test('a scene, a camera and a word for every part; one mistake is not death, three are', () => {
  assert.deepEqual(Object.keys(SCENES.bookcase.parts).sort(), Object.keys(CHASES.bookcase.parts).sort());
  assert.deepEqual([DANGER.bookcase.kills, DANGER.bookcase.steps], [true, 3]);
  for (const [name, part] of Object.entries(CHASES.bookcase.parts)) {
    for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : 'word' in part ? [part.word] : []) assert.match(chaseWords[word], /^[A-Z]+$/);
    for (const at of [0, part.ticks]) {
      const eye = act2Eye({ kind: 'chase', id: 'bookcase', who: 'alex', since: 0, part: name, at: 0, closer: 0 }, at);
      assert.equal(roomAt(eye), eye.feed, name);
      if (name !== 'under') assert.ok(!furniture.some((f) => f.solid && !f.hidden && f.height > eye.y && eye.x > f.box.x && eye.x < f.box.x + f.box.w && eye.z > f.box.z && eye.z < f.box.z + f.box.d), name);
    }
    if (part.do === 'press') for (const marks of part.marks) assert.ok(marks[0] >= CHASE.lead && marks.at(-1)! < part.ticks, `${name}: every ring has its time`);
  }
});

test('when: on a visit after 16 °C, somebody in the inner hall or the gaming room, once; nobody else in there', () => {
  const t = setup();
  assert.equal(t.enter()?.who, 'alex');
  assert.ok(!t.inside.closed.includes('gaming'));
  t.run({ way: 0, then: 1 });
  assert.equal(t.enter(), undefined, 'once in a game');
  const busy = setup();
  busy.busy();
  assert.equal(busy.enter(), undefined, 'he is not there, or after somebody');
  const shut = setup();
  Object.defineProperty(shut.room, 'locked', { get: () => ['gaming'] });
  assert.equal(shut.enter(), undefined, 'the door does not open');
});

test('the case and the door: three heaves, it falls on him, he pulls at the door; it stays shut and he lets them be', () => {
  const t = setup();
  t.enter();
  const { parts, last, seconds } = t.run({ way: 0, then: 1 });
  assert.deepEqual(parts, ['hall', 'in', 'where', ...PULLS, 'slam', 'shut', 'closed']);
  assert.ok(seconds >= 15 && seconds <= 30, String(seconds));
  assert.equal(last.closer, 0);
  assert.ok(t.inside.closed.includes('gaming'));
  assert.deepEqual([roomAt(t.session('alex').pose), roomAt(t.inside.sebi.pose)], ['hall', 'gaming']);
  assert.equal(t.inside.sebi.spared.get('alex')! - t.room.snapshot().tick, ACT3.spareTicks);
  assert.equal(blocked(t.session('alex').pose, t.inside.closed), false);
  for (let n = 0; n < ACT3.spareTicks - 5; n++) { t.tick(); assert.equal(t.session('alex').ghost, undefined); }
});

test('the bed: out from under it again, one step nearer, torn loose they are at the case; on down the hall costs one too', () => {
  const t = setup();
  t.enter();
  let hid = false;
  const { parts, last } = t.run({ way: 1, then: 0 }, (it) => { if (it.part === 'under') hid ||= t.session('alex').hidden === 'gamingBed'; if (it.part === 'gripped' && it.at < t.room.snapshot().tick) assert.equal(t.session('alex').hidden, undefined); });
  assert.deepEqual(parts, ['hall', 'in', 'where', 'dive', 'under', 'gripped', 'loose', ...PULLS, 'flee', 'gone']);
  assert.ok(hid);
  assert.deepEqual([last.closer, last.end], [2, undefined]);
  assert.equal(roomAt(t.session('alex').pose), 'hall');
  assert.equal(blocked(t.session('alex').pose, t.inside.closed), false);
});

test('a missed heave is done again; letting go of the door lets him nearer; three mistakes and he has them, where they are', () => {
  const once = setup();
  once.enter();
  const { parts, last } = once.run({ way: 0, then: 1, press: (n) => n !== 1 });
  assert.deepEqual(parts.slice(3, 9), ['pull1', 'pull2', 'slip2', 'pull2', 'pull3', 'falls']);
  assert.deepEqual([last.closer, last.end], [1, undefined]);
  for (const [how, part] of [[{ way: 0, press: false }, 'lifted'], [{ way: 1, press: false }, 'lifted'], [{ way: 0, then: 1, hold: false }, 'borne'], [{ way: 0, then: 0, press: (n: number) => n < 3 }, 'borne']] as const) {
    const t = setup();
    t.enter();
    // (Letting go costs a step each time, so the door is lost by itself; in the hall two presses and the way there make three.)
    const end = t.run(how);
    assert.deepEqual([end.parts.at(-1), end.last.end?.won], [part, false], part);
    assert.equal(t.session('alex').ghost, true, part);
    t.tick(HZ);
    assert.equal(t.session('rada').ghost, undefined);
  }
});

test('whoever died in it meets it again from before it', () => {
  const t = setup(['alex']);
  t.enter();
  t.run({ way: 0, press: false });
  t.tick(2);
  assert.equal(t.inside.act2.done.has('bookcase'), true, 'whoever plays on has had it');
  t.tick(5 * HZ);
  assert.deepEqual(t.room.again(0), { ok: true });
  assert.equal(t.inside.act2.done.has('bookcase'), false);
});

test('every way through ends, with any press missed, and a phone that goes is waited for', () => {
  for (const way of [undefined, 0, 1] as const) for (const then of [undefined, 0, 1] as const) for (const bad of [-1, 0, 2, 4]) for (const hold of [true, false]) {
    const t = setup();
    t.enter();
    t.run({ way, then, hold, press: (n) => n !== bad });
    t.tick(HZ);
  }
  for (const part of ['hall', 'where', 'under', 'pull2', 'falls', 'shut', 'gone']) {
    const t = setup(), way = part === 'under' ? 1 : 0, then = part === 'gone' ? 0 : 1;
    t.enter();
    t.run({ way, then }, (it) => { if (it.part === part && t.session('alex').socket) t.room.disconnect('p0'); });
    assert.equal(t.session('alex').ghost, undefined, part);
  }
});

test('the bodies: he never goes back, theirs runs on through the ring, everything stays a number', () => {
  const clip = (who: string, name: string) => ({ name, who }) as unknown as SlapClip;
  for (const press of [true, (n: number) => n !== 1, false] as const) for (const then of [0, 1] as const) {
    const { room, enter, run } = setup(['klax', 'rada']), bodies = createBookcase(clip);
    enter('klax');
    let his = 0, theirs = 0, part = '';
    const { parts } = run({ way: 0, then, press }, () => {
      const s = room.snapshot(), it = s.moment as ChaseView;
      for (const by of [0, 25]) {
        // (Drawn by the picture's time, slow while a ring closes.)
        const film = onFilm(s, s.tick + by / 50), got = bodies(film.state, film.tick * 50, () => undefined), tilt = bodies.wreck().tilt;
        assert.ok(Number.isFinite(tilt) && tilt >= 0 && tilt <= 90, `${it.part}: the case at ${tilt}`);
        for (const body of [got?.sebi, got?.caught]) if (body) for (const v of [body.x, body.z, body.turn, body.t]) assert.ok(Number.isFinite(v), `${it.part}: a number`);
        if (!/^(pull|slip)/.test(it.part)) continue;
        assert.ok(got?.caught, it.part + ': both are drawn');
        assert.ok(got.sebi.t >= his - 1e-9 && got.sebi.t - his < .2 || !his, `${it.part}: he went from ${his} to ${got.sebi.t}`);
        his = got.sebi.t;
        if (part === it.part && it.part.startsWith('pull') && it.marks![0].hit !== false) assert.ok(got.caught.t >= theirs - 1e-9, it.part + ': no way back');
        part = it.part; theirs = got.caught.t;
      }
    });
    assert.ok(parts.includes('pull1'));
  }
});

test('the case comes down only after the third heave, and lies there ever after', () => {
  const { room, enter, run, tick } = setup(['klax', 'rada']), bodies = createBookcase((who, name) => ({ name, who }) as unknown as SlapClip);
  enter('klax');
  const most: Record<string, number> = {};
  run({ way: 0, then: 1 }, (it) => { const s = room.snapshot(); bodies(s, s.tick * 50, () => undefined); most[it.part] = Math.max(most[it.part] ?? 0, bodies.wreck().tilt); });
  assert.ok(most.pull1 < 6 && most.pull2 < 12, `leans ${most.pull1}, ${most.pull2}`);
  assert.ok(most.pull3 > 25, `goes over: ${most.pull3}`);
  tick(2);
  const s = room.snapshot();
  bodies(s, s.tick * 50, () => undefined);
  assert.ok(room.snapshot().closed.includes(CASE_DOWN), 'the snapshot says so to every screen, also to one that comes in later');
  tick(5 * HZ);
  assert.ok(room.snapshot().closed.includes(CASE_DOWN));
});

test('let go of the handle, the door comes open again and is shut all the same at the end', () => {
  const { room, enter, run } = setup(['klax', 'rada']), bodies = createBookcase((who, name) => ({ name, who }) as unknown as SlapClip);
  enter('klax');
  let was = 0, back = 0, end = 0, n = 0;
  run({ way: 0, then: 1, hold: () => n < 34 || n > 46 }, (it) => {
    const s = room.snapshot(), seen = onFilm(s, s.tick), got = bodies(seen.state, seen.tick * 50, () => undefined);
    if (!/^(shut|again|closed)$/.test(it.part)) return;
    n++;
    back = Math.max(back, was - got!.sebi.t); was = end = got!.sebi.t;
  });
  assert.ok(back > .02, 'goes back');
  assert.ok(end > 3.2, 'and is shut: ' + end);
});

test('held late, let go or not at all: the film goes on without a jump, every sound comes where it is seen, the door is shut at the end', () => {
  const clip = (who: string, name: string) => ({ who, name }) as unknown as SlapClip;
  const ways: [string, (all: number) => boolean, number][] = [['at once', () => true, 0], ['late', (t) => t >= 28, 0], ['very late', (t) => t >= 70, 1], ['let go early', (t) => t < 22 || t > 32, 0],
    // (So near the end he has no time left to tear it open.)
    ...[[44, 1], [49, 1], [54, 0]].map(([from, misses]): [string, (t: number) => boolean, number] => ['let go at ' + from, (t) => t < from || t > from + 12, misses]), ['never', () => false, 3]];
  for (const [say, hold, misses] of ways) {
    const { room, enter, run } = setup(['klax', 'rada']), bodies = createBookcase(clip);
    enter('klax');
    let was = room.snapshot(), film = 0, on = 0, off = 0, closer = 0, began = 0, n = 0, prior: ChaseView | undefined, open = 1;
    const heard: [string, number, string][] = [];
    const { parts } = run({ way: 0, then: 1, hold: () => hold(n) }, (it) => {
      const s = room.snapshot(), seen = onFilm(s, s.tick), got = bodies(seen.state, seen.tick * 1000 / HZ, () => undefined);
      if (/^(slam|shut|again|closed)$/.test(it.part)) {
        began ||= s.tick; n = s.tick - began;
        const now = got!.sebi.t, part = CHASES.bookcase.parts[it.part];
        if (film) { on = Math.max(on, now - film); off = Math.max(off, film - now); }
        film = now;
        // The ring has closed on the button when a step is lost.
        if (it.closer > closer && prior) assert.ok(open < .05, `${say}: the ring stood at ${open}`);
        open = part.do === 'hold' ? Math.max(0, 1 - (s.tick - it.at - behind(it, s.tick)) / part.from) : 1;
        closer = it.closer; prior = it;
        for (const c of cues(was, s, 'klax')) if (/^door|^dropThud/.test(c.name)) heard.push([c.name, now, it.part === 'again' && s.tick - it.at < 5 ? 'torn' : it.part]);
      } else if (it.end) closer = it.closer;
      was = s;
    });
    assert.equal(closer, misses, `${say}: ${parts}`);
    assert.ok(on < .13, `${say}: jumps on by ${on}`);
    const tears = parts.filter((part) => part === 'again').length;
    if (misses < 3) {
      assert.ok(film > 3.2, `${say}: shut at the end, ${film}`);
      assert.equal(tears, misses, say);
      assert.ok(misses || off < .001, `${say}: goes back by ${off}`);
      // Shut: heard once, with the leaf shut.
      assert.deepEqual(heard.filter(([name, , part]) => name === 'dropThud' && part === 'closed').map(([, at]) => at > 2.75), [true], say);
    }
    // His pulls at the door: each where his film has it.
    for (const [name, at, part] of heard) if (name === 'doorShove' && part !== 'torn') assert.ok([1.1, 1.45, 2.3].some((pull) => Math.abs(at - pull) < .13), `${say}: a pull at ${at}`);
    const shoves = heard.filter(([name]) => name === 'doorShove').length;
    assert.ok(shoves <= 3 + 2 * misses, `${say}: ${JSON.stringify(heard)}`);
  }
});

test('every press is heard once, whenever it is known', () => {
  for (const [bad, sound] of [[-1, 'drawerOpen'], [1, 'cupboardClose']] as const) {
    const { room, enter, run } = setup(['klax', 'rada']);
    enter('klax');
    let was = room.snapshot(), heard = 0;
    run({ way: 0, then: 1, press: (n) => n !== bad }, (it) => { const s = room.snapshot(); if (/^(pull|slip|falls)/.test(it.part)) heard += cues(was, s, 'klax').filter((c) => c.name === sound && c.volume >= .55).length; was = s; });
    assert.equal(heard, bad < 0 ? 3 : 5, sound);
  }
});

test('it begins by itself on an ordinary visit of his, nothing put in his way', () => {
  const random = Math.random;
  let seed = 7;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  try {
    const room = new Room('VISB', Date.now, { ejects: true }), who = ['alex', 'rada'] as Character[];
    who.forEach((c, i) => { room.join('p' + i, 'VISB'); room.pick('p' + i, c); });
    room.start();
    const inside = room as unknown as Inside & { round: { flipTick: number } }, bodies = [...inside.sessions.values()];
    let seq = 0;
    const chase = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
    // Out of his sight in the bathroom until he searches, then one of them in the inner hall.
    const step = () => {
      const prowls = inside.sebi.prowls;
      if (!chase()) bodies.forEach((s, i) => { s.pose = prowls && !i ? { x: 5.9, z: 8, yaw: 0 } : { ...freeNear(landmarks.patrol.bath2, []), yaw: 0 }; });
      bodies.forEach((s, i) => room.input('p' + i, { x: 0, z: 0, yaw: s.pose.yaw, seq: ++seq }));
      room.tick();
    };
    inside.round.temperature = 16;
    step();
    inside.round.flipTick -= REDROOM.homeTicks;
    for (let n = 0; n < 400 * HZ && chase()?.id !== 'bookcase'; n++) step();
    assert.equal(chase()?.id, 'bookcase');
    assert.ok(inside.sebi.haunt, 'he is on a visit');
  } finally { Math.random = random; }
});

test('after the cut to the hall they run at once, with him behind them and not in them', () => {
  const t = setup();
  t.enter();
  let first: { turned: number; apart: number } | undefined, least = 9;
  t.run({ way: 0, then: 0 }, (it) => {
    if (it.part !== 'flee' || t.room.snapshot().tick <= it.at) return;
    const you = t.session('alex').pose, him = t.inside.sebi.pose, apart = Math.hypot(you.x - him.x, you.z - him.z);
    first ??= { turned: Math.cos(you.yaw), apart };
    least = Math.min(least, apart);
  });
  assert.ok(first && first.turned > .9, `they face down the hall: ${first?.turned}`);
  assert.ok(least > .6, `he is ${least} m from them`);
});

test('with the case on the floor everybody still gets everywhere in the room, over it', () => {
  const down = [CASE_DOWN], hall = { x: 5.9, z: 9.6 };
  seatVisitors(down);
  try {
    const goals = [radiatorStand('gaming'), landmarks.patrol.gaming, ...hideSpots.filter((it) => it.id.startsWith('gaming')).map(({ box }) => freeNear({ x: box.x + box.w / 2, z: box.z > 10 ? box.z - .25 : box.z + box.d + .25 }, down))];
    assert.equal(goals.length, 4);
    for (const to of goals) assert.ok(route(hall, to).length, `he gets to ${JSON.stringify(to)}`);
    // A player walks straight across it.
    let at: Point = { x: 4.6, z: 10 }, most = 0, was = 0;
    for (let n = 0; n < 60; n++) { at = move(at, -.05, 0, down); const h = onCase(at, down); assert.ok(Math.abs(h - was) < .16, 'no jump up'); was = h; most = Math.max(most, h); }
    assert.ok(at.x < 2.4 && most > .38 && onCase(at, down) === 0, `${at.x} ${most}`);
    assert.equal(onCase({ x: 3.5, z: 10 }, []), 0);
  } finally { seatVisitors([]); }
});

test('whoever and whatever is where it falls is beside it then; a death before it falls leaves it standing', () => {
  const { room, inside, session, enter, run, tick } = setup(['klax', 'rada']);
  enter('klax');
  const items = (room as unknown as { items: { put(kind: string, at: Point, now: number, thrown: boolean): { x: number; z: number; y: number } } }).items, thing = items.put('cola', { x: 3.6, z: 10 }, 0, false);
  run({ way: 0, then: 1 }, (it) => { if (it.part === 'falls') session('rada').pose = { x: 3.5, z: 10, yaw: 0 }; });
  assert.ok(distanceTo(thing, caseLies()) > .18 && distanceTo(session('rada').pose, caseLies()) > .18);
  assert.deepEqual(besideCase({ x: 2.3, z: 10 }, inside.closed), { x: 2.3, z: 10 });
  const later = items.put('cola', { x: 3.6, z: 10 }, 0, false);
  tick();
  assert.ok(later.y > .38, 'dropped on it, it lies on it');
  const lost = setup(['klax', 'rada']);
  lost.enter('klax');
  lost.run({ way: 0, press: false });
  assert.ok(!lost.room.snapshot().closed.includes(CASE_DOWN));
});

test('it lies there for the whole game: after a later death too, for a phone that comes back; the next game begins tidy', () => {
  const { room, inside, session, enter, run, tick } = setup(['klax', 'rada']), down = () => room.snapshot().closed.includes(CASE_DOWN);
  enter('klax');
  run({ way: 0, then: 1 });
  assert.ok(down());
  room.disconnect('p1'); tick(3);
  room.join('p1', 'ACTU'); tick(2);
  assert.ok(down());
  const all = room as unknown as { lose(s: Session): void };
  all.lose(session('klax')); tick(2); all.lose(session('rada')); tick(6 * HZ);
  assert.equal(room.snapshot().phase, 'lost');
  // (The only checkpoint is from before it fell: he has had it all the same.)
  assert.deepEqual(room.again(0), { ok: true });
  tick(2);
  assert.ok(down() && inside.act2.done.has('bookcase'));
  for (const who of ['klax', 'rada']) if (!session(who).ghost) { all.lose(session(who)); tick(2); }
  tick(6 * HZ);
  assert.deepEqual(room.start(), { ok: true });
  assert.ok(!down());
});

test('killed in it after the case came down, and taken back: it stands again and can be met again', () => {
  const t = setup(['alex']);
  t.enter();
  t.run({ way: 0, then: 1, hold: false });
  assert.ok(t.room.snapshot().closed.includes(CASE_DOWN));
  t.tick(6 * HZ);
  assert.deepEqual(t.room.again(0), { ok: true });
  assert.ok(!t.room.snapshot().closed.includes(CASE_DOWN) && !t.inside.act2.done.has('bookcase'));
});

test('the HOLD lost: the door flies wide open, them with it, before the picture goes to the hall', () => {
  const { room, enter, run } = setup(['klax', 'rada']), bodies = createBookcase((who, name) => ({ who, name }) as unknown as SlapClip);
  enter('klax');
  let wide = 0, was = 9, jump = 0;
  const { parts, last } = run({ way: 0, then: 1, hold: false }, (it) => {
    const s = room.snapshot(), seen = onFilm(s, s.tick), got = bodies(seen.state, seen.tick * 1000 / HZ, () => undefined), door = bodies.wreck().door;
    if (!/^(shut|again|burst)$/.test(it.part)) return;
    if (it.part === 'burst') { assert.ok(got?.caught && door! >= was - .001, `opens only: ${was} ${door}`); jump = Math.max(jump, door! - was); wide = door!; }
    was = door!;
  });
  assert.deepEqual(parts.slice(-3), ['again', 'burst', 'borne']);
  assert.ok(last.end && !last.end.won);
  assert.ok(wide > .8 && jump < .2, `${wide}, ${jump} in a tick`);
});

test('nobody is drawn in their new place before the picture cuts to it; a step into the next part is drawn as ever', () => {
  const state = (tick: number, part: string, x: number) => ({ tick, players: [{ character: 'alex', x, z: 6, yaw: 0 }], moment: { kind: 'chase', since: 0, part } }) as unknown as Snapshot;
  const between = (part: string, x: number) => { const line = timeline(state(0, 'flee', 7), 0); for (let n = 1; n <= 3; n++) line.push(state(n, n < 3 ? 'flee' : part, n < 3 ? 7 : x), n * 50); return line.sample(225).players[0].x; };
  assert.equal(between('borne', 6), 7);
  assert.equal(between('borne', 5), 7);
  assert.ok(Math.abs(between('gone', 7.2) - 7.1) < .06, String(between('gone', 7.2)));
});

test('where he takes them onto his shoulder, no wall, door or furniture cuts through either of them, whoever they are', async () => {
  const points = [['Head', .12], ['Head', 0], ['LeftHand', 0], ['RightHand', 0], ['LeftLowerArm', 0], ['RightLowerArm', 0], ['LeftFoot', 0], ['RightFoot', 0]] as const;
  const sebi = skeleton('shared/sebi/phone/sebi.glb'), his = await clips('shared/players/carry/sebi.glb');
  for (const part of ['lifted', 'borne'] as const) {
    const on = TAKEN[part], closed = part === 'lifted' ? [] : [CASE_DOWN], room = part === 'lifted' ? 'gaming' : 'hall', ends = (CHASES.bookcase.parts[part].ticks + LATE) / HZ;
    for (const who of ['alex', 'klax', 'rada', 'marica'] as const) for (const [root, films, of] of [[skeleton(`shared/players/tv/${who}.glb`), await clips(`shared/players/carry/${who}.glb`), ''], [sebi, his, '_' + who]] as const) {
      const lift = pathOf(root, [...films], 'ShoulderUp' + of, 0, LIFTED - .01, points), walk = pathOf(root, [...films], 'ShoulderWalk' + of, 0, ends - LIFTED, points).map((p) => ({ ...p, t: p.t + LIFTED }));
      for (const { t, left, ahead } of [...lift, ...walk]) {
        const from = carriedOn(on, t), sin = Math.sin(on.yaw), cos = Math.cos(on.yaw), at = { x: from.x - sin * ahead - cos * left, z: from.z - cos * ahead + sin * left };
        assert.ok(within(at, room) && !blocked(at, closed, .05, OVER), `${part}, ${of ? 'Sebi with ' : ''}${who} at ${t.toFixed(2)} s: ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
      }
    }
  }
});

test('his catch is the shared carry, on its own places, and nobody of the two is held by the hand', () => {
  const clip = (who: string, name: string) => ({ who, name }) as unknown as SlapClip, carry = createCarrying(clip), sebi = { x: 5, z: 9, yaw: 0 }, alex = { character: 'alex', x: 4, z: 9, yaw: 1 };
  for (const part of ['lifted', 'borne'] as const) for (const t of [.5, 2, 3.4]) {
    const got = createBookcase(clip)({ phase: 'playing', tick: 1000 + t * HZ, sebi, players: [alex], moment: { kind: 'chase', id: 'bookcase', who: 'alex', part, at: 1000, since: 900, closer: 3, end: { tick: 1000, won: false } } } as unknown as Snapshot, 9000, () => undefined);
    assert.deepEqual(got, carry.at('alex', t + LATE / HZ, TAKEN[part], sebi, alex as unknown as typeof sebi));
    assert.equal(got?.clasp, undefined);
  }
});

test('a hold lost at any moment does not move the camera at the gap', () => {
  const eye = (part: string, t: number) => act2Eye({ kind: 'chase', id: 'bookcase', who: 'rada', since: 0, part, at: 0, closer: 0 }, t);
  for (const t of [30, 36, 50]) assert.deepEqual(eye('shut', t), eye('again', 0));
});

test('the jacket is darker only from in front, in the room, and only Marica\'s', () => {
  const lining = (who: 'marica' | 'rada', part: string, t: number) => act2Eye({ kind: 'chase', id: 'bookcase', who, since: 0, part, at: 0, closer: 0 }, t * HZ).lining;
  assert.deepEqual([FRONT - 1 / HZ, FRONT, 2].map((t) => lining('marica', 'lifted', t) !== undefined), [false, true, true]);
  assert.ok(lining('marica', 'borne', 1) === undefined && lining('rada', 'lifted', 1) === undefined);
});

test('on the fallen case his feet stand on it, not on the floor under it', () => {
  const model = skeleton('shared/sebi/phone/sebi.glb'), group = new Group(), bones: Record<string, Bone> = {}, at = { x: 3.7, z: 10 }, high = onCase(at, [CASE_DOWN]);
  model.traverse((it) => { bones[it.name] ??= it as Bone; });
  group.add(model);
  group.updateMatrixWorld(true);
  const toe = () => bones.LeftToes.getWorldPosition(new Vector3()).y, was = toe();
  assert.ok(high > .4);
  for (const [closed, up] of [[[CASE_DOWN], high], [[], 0]] as const) {
    const layer = createSebiLayer(model, bones, (x, z) => footing({ x, z }, closed));
    group.position.set(at.x, up, at.z);
    for (let n = 0; n < 20; n++) { layer.restore(); layer.update(1 / 30, { speed: 0, attention: 0, look: false, feet: true, jumped: !n }); group.updateMatrixWorld(true); }
    assert.ok(Math.abs(toe() - was - up) < .03, `${toe() - was} m up, the case is ${up}`);
    group.position.set(0, 0, 0); layer.release(); group.updateMatrixWorld(true);
  }
});

test('torn loose in front of the bed they stay where they are: nobody goes into the window behind them, and the next is free floor', async () => {
  // Without the stumble backwards, whoever it is and however they pressed.
  for (const press of [true, (n: number) => n !== 0, (n: number) => n !== 1]) {
    const { room, enter, run } = setup(), bodies = createBookcase(() => []), over: (string | undefined)[] = [];
    enter();
    run({ way: 1, then: 0, press }, (it) => {
      const state = room.snapshot(), got = bodies(state, state.tick * 1000 / HZ, (who) => state.players.find((p) => p.character === who));
      if (it.part === 'loose') { const tears = got?.caught?.over; assert.ok(tears || state.tick === it.at, 'they tear at his hand'); over.push(tears?.over && 'stumbles'); }
    });
    if (press === true) assert.equal(over.length, CHASES.bookcase.parts.loose.ticks);
    assert.ok(over.every((it) => !it), 'they stumble back into the window');
  }
  // One shot: the camera goes on from where the presses left it.
  const { ticks } = CHASES.bookcase.parts.gripped, eye = (part: string, t: number) => act2Eye({ kind: 'chase', id: 'bookcase', who: 'alex', since: 0, part, at: 0, closer: 0 }, t), a = eye('gripped', ticks), b = eye('loose', 0);
  assert.ok(a.key === b.key && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < .01 && Math.abs(a.fov - b.fov) < .1);
  // The board under the window ends at 2.03 (apartment.glb), the radiator at 1.94: a body's own width clear of both, all the way.
  const board = 2.03, turn = 55 * Math.PI / 180, points = ['Head', 'Hips', 'LeftUpperLeg', 'RightUpperLeg', 'LeftLowerLeg', 'RightLowerLeg', 'LeftFoot', 'RightFoot', 'LeftHand', 'LeftLowerArm'].map((bone) => [bone, 0] as const);
  for (const who of ['alex', 'klax', 'rada', 'marica'] as const) {
    const root = skeleton(`shared/players/tv/${who}.glb`), films = await clips(`shared/players/moves/${who}.glb`);
    // (The pull lies turned and moved over the drag: TURN and BRACE in players/struggling.ts.)
    const tug = pathOf(root, films, 'Tug', 0, .5, points).map(({ t, left, ahead }) => ({ t, left: left * Math.cos(turn) + ahead * Math.sin(turn) + .05, ahead: ahead * Math.cos(turn) - left * Math.sin(turn) - .85 }));
    for (const { t, left, ahead } of [...tug, ...pathOf(root, films, 'PullVictim', AT[3], AT[1], points)]) {
      const at = { x: GRIP.x + ahead, z: GRIP.z - left };
      assert.ok(at.x > board + .15 && within(at, 'gaming') && !blocked(at, [], .05, OVER), `${who} at ${t.toFixed(2)} s: ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
    }
  }
  const [, x, z] = SCENES.bookcase.parts.pull1.you!.legs![0];
  assert.ok(!blocked({ x, z }, []) && within({ x, z }, 'gaming') && x > board + .3);
});

test('how a press went is heard once, also while the scene waits for a phone', () => {
  const heard: string[] = [], add = (name: string) => { heard.push(name); }, mark = { at: 24, hit: true, said: 23 }, it = { part: 'pull1', at: 0, since: 0, marks: [mark] } as unknown as ChaseView;
  const on = (by: number) => ({ ...it, at: by, since: by, marks: [{ ...mark, at: 24 + by, said: 23 + by }] }) as ChaseView;
  chaseSounds(it, 24, { ...it, marks: [{ at: 24 }] } as ChaseView, 23, add);
  assert.equal(heard.length, 2);
  for (let k = 1; k < 9; k++) chaseSounds(on(k), 24 + k, on(k - 1), 23 + k, add);
  assert.equal(heard.length, 2);
});

test('a last press that went wrong is heard as they come loose, and as what it was', () => {
  const marks = [{ at: 24, hit: true, said: 24 }, { at: 50 }], prior = { part: 'gripped', at: 0, since: 0, marks } as unknown as ChaseView;
  for (const hit of [true, false]) {
    const heard: string[] = [], next = { part: 'loose', at: 58, since: 0, before: [marks[0], { at: 50, hit, said: 58 }] } as unknown as ChaseView;
    chaseSounds(next, 58, prior, 57, (name) => { heard.push(name); });
    assert.equal(heard.filter((name) => name === 'dropThud').length, hit ? 0 : 1, String(heard));
  }
});
