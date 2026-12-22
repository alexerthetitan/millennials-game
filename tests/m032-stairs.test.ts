// M-032 "Scara blocului", with M-051's order: Sebi takes the thermostat at the red door, the group goes up three themed floors
// together (each has a hiding place to search), floor 23 has seven wrong things, Sebi follows a floor behind, and the
// thermostat only hangs in the real home. Then the door shuts and the round goes on as before.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { route, sees } from '../server/navigation.ts';
import type { Items } from '../server/items.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, ROUND, SNATCH, STAIRS } from '../shared/constants.ts';
import { FRONT_OPEN, landmarks, onStairs, RED, roomAt, stairPoints, type Point } from '../shared/level/apartment.ts';
import { containerById, allTargets, isTop } from '../shared/level/items.ts';
import { ANOMALIES, FLOORS, HOME, TOP } from '../shared/level/stairs.ts';
import { blocked, move } from '../shared/level/motion.ts';
import { insetFor } from '../host/inset.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { approachable, redObjective } from '../shared/highlight.ts';
import { redPoints } from '../shared/level/red.ts';

type Session = { character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string; items?: string[]; quietUntil?: number };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; items: Items; open: string[]; noises: { kind: string }[];
  red: { thermostat: string; found: string[]; at?: Point }; climb?: { floor: number; done?: number; odd: string[] }; breaks(s: Session, id: string): void; leave(s: Session, creak: boolean): void;
  sebi: { state: string; pose: Point & { yaw: number }; coming: number } };

/** A round in act 3 with `alex` coming out of the red room, the thermostat in hand; Sebi parked, not hunting. */
function setup(characters = ['alex', 'rada']) {
  const room = new Room('STAI');
  characters.forEach((c, i) => { room.join('p' + i, 'STAI'); room.pick('p' + i, c); });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const socket = (c: string) => 'p' + characters.indexOf(c);
  const calm = () => { inside.sebi.coming = 1e9; if (inside.sebi.state !== 'Stairs') { inside.sebi.state = 'Stairs'; inside.sebi.pose = { ...stairPoints.below, yaw: 0 }; } };
  const out = () => {
    calm();
    inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
    session('alex').carrying = 'thermostat';
    session('alex').pose = { ...redPoints.entry, yaw: 0 };
    inside.leave(session('alex'), false);
  };
  const place = (c: string, at: Point, yaw = 0) => { session(c).pose = { x: at.x, z: at.z, yaw }; };
  const landing = () => characters.forEach((c, i) => place(c, stairPoints.arrive[i]));
  const up = () => { place('alex', { x: 9.6, z: stairPoints.up.z }, -Math.PI / 2); room.use(socket('alex'), { kind: 'up', yaw: -Math.PI / 2, id: 'stairs' }); };
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  /** This floor is finished: its hiding place is open; on floor 23 every wrong thing is found and alex has the thermostat. */
  const finish = () => {
    const c = inside.climb!;
    if (c.floor < TOP) { c.done = inside.round.elapsed; return; }
    for (const p of characters) if (!session(p).ghost) place(p, landmarks.patrol.hall);
    run(2);
    for (const { id } of ANOMALIES) inside.breaks(session('alex'), id);
    calm();
    inside.red.thermostat = 'carried';
    session('alex').carrying = 'thermostat';
  };
  const down = () => { place('alex', { x: 9.4, z: stairPoints.top.z }, -Math.PI / 2); room.use(socket('alex'), { kind: 'down', yaw: -Math.PI / 2, id: 'stairs' }); };
  const view = () => room.snapshot().stairs;
  return { room, inside, session, socket, out, place, landing, up, down, finish, run, view, calm };
}
type T = ReturnType<typeof setup>;
function climbTo(t: T, floor: number) {
  t.out();
  climbOn(t, floor);
}
function climbOn(t: T, floor: number) {
  while (t.view()!.floor < floor) {
    const at = t.view()!.floor;
    t.run(SNATCH.goneTicks + 1);
    t.calm();
    if (at) t.finish();
    t.landing();
    if (at === TOP) t.down(); else t.up();
    assert.equal(t.view()!.floor, at + 1);
    t.calm();
  }
}

test('the front door is a wall until the stairwell opens; then hall and landing are one walk', () => {
  const inHall = { x: 7.8, z: 9.9 };
  assert.ok(move(inHall, 0, 1.2, []).z < 10.1);
  assert.ok(move(inHall, 0, 1.2, [FRONT_OPEN]).z > 10.9);
  for (const at of [stairPoints.middle, stairPoints.top, ...stairPoints.arrive]) {
    assert.ok(!blocked(at, []) && onStairs(at) && roomAt(at) === RED.door);
    const path = route(at, landmarks.patrol.kitchen);
    assert.ok(path.length > 20, 'Sebi can walk in from the landing');
    assert.ok(path.every((p) => !blocked(p, [FRONT_OPEN])));
  }
  assert.ok(blocked({ x: 10.4, z: 11 }, [FRONT_OPEN]), 'the flights are not walkable');
  const eye = { x: 7.8, z: 9.5, yaw: Math.PI };
  assert.equal(sees(eye, { x: 7.8, z: 11.5 }, [], []), false);
  assert.equal(sees(eye, { x: 7.8, z: 11.5 }, [FRONT_OPEN], []), true);
});

test('step 1: the thermostat leaves the red room: Sebi takes it, the front door opens, the clock gets its minutes', () => {
  const t = setup();
  assert.equal(t.view(), undefined);
  t.out();
  assert.equal(t.view()!.taken!.how, 'snatch');
  t.run(SNATCH.doorTicks + 1);
  const state = t.room.snapshot();
  assert.ok(state.closed.includes(FRONT_OPEN) && !state.closed.includes('sebi'));
  assert.equal(state.extra, STAIRS.clockTicks);
  assert.equal(t.session('alex').carrying, undefined);
  t.run(SNATCH.goneTicks);
  assert.equal(t.room.snapshot().red!.thermostat, 'hidden');
  assert.match(redObjective(t.room.snapshot()), /Căutați termostatul/);
});

test('step 4: the way up opens only with every living player on the landing and the hiding place searched', () => {
  const t = setup();
  t.out();
  t.run(SNATCH.goneTicks);
  t.calm();
  t.place('alex', stairPoints.middle);
  assert.equal(t.view()!.gate, false, 'rada is still inside');
  t.up();
  assert.equal(t.view()!.floor, 0);
  t.landing();
  assert.equal(t.view()!.gate, true);
  t.up();
  assert.equal(t.view()!.floor, 1);
  for (const c of ['alex', 'rada']) assert.ok(onStairs(t.session(c).pose));
  // The button is there, but nothing happens before the floor is finished.
  t.up();
  assert.equal(t.view()!.floor, 1);
  assert.equal(t.view()!.gate, false);
  t.finish();
  assert.equal(t.view()!.gate, true, 'without its item: nobody needs it');
  // A ghost and a dropped phone are not waited for.
  t.place('rada', landmarks.patrol.living);
  assert.equal(t.view()!.gate, false);
  t.session('rada').ghost = true;
  assert.equal(t.view()!.gate, true);
  t.session('rada').ghost = false;
  t.room.disconnect('p1');
  assert.equal(t.view()!.gate, true);
});

test('step 3: every floor is a fresh flat with its item in the hiding place and two small things elsewhere', () => {
  for (const floor of FLOORS) for (const id of floor.spawns) assert.ok(containerById(id) || isTop(id), id);
  const t = setup(['alex']);
  climbTo(t, 1);
  const things = t.inside.items.things, own = things.find((x) => x.kind === 'papuci')!;
  assert.equal(things.length, 3);
  assert.equal(roomAt(own), 'bath');
  assert.ok(things.filter((x) => x !== own).every((x) => (FLOORS[0].finds as readonly string[]).includes(x.kind) && x.in && roomAt(x) !== 'bath' && roomAt(x) !== RED.door));
  const from = { x: own.x - .5, z: own.z }, yaw = -Math.PI / 2;
  assert.equal(blocked(from, []), false);
  t.place('alex', from, yaw);
  t.room.use('p0', { kind: 'pick', yaw });
  assert.deepEqual(t.session('alex').items, ['papuci']);
});

test('step 5: Sebi is out of sight, then on the stairs, then on the floor 40 s after the group, hunting', () => {
  const t = setup();
  climbTo(t, 2);
  t.inside.sebi.coming = STAIRS.followTicks;
  t.place('alex', landmarks.patrol.gaming);
  t.place('rada', landmarks.patrol.gaming);
  assert.equal(t.room.snapshot().sebi!.away, true);
  for (let i = 0; i < STAIRS.followTicks - 20; i++) t.room.tick();
  const coming = t.room.snapshot().sebi!;
  assert.equal(coming.away, undefined);
  assert.equal(coming.state, 'Stairs');
  assert.ok(onStairs(coming) && coming.moving);
  for (let i = 0; i < 20 + 6 * HZ; i++) t.room.tick();
  const here = t.room.snapshot().sebi!;
  assert.notEqual(here.state, 'Stairs');
  assert.equal(here.cycle!.phase, 'hunt');
  assert.ok(!onStairs(here), 'he walked into the flat');
});

test('step 6: floor 23: everything wrong has to go, then the thermostat comes off its wall and the way is down', () => {
  const t = setup();
  climbTo(t, TOP);
  assert.equal(t.view()!.odd!.length, ANOMALIES.length);
  for (const c of ['alex', 'rada']) t.place(c, landmarks.patrol.hall);
  t.run(2);
  assert.ok(t.view()!.shut && t.view()!.hello !== undefined, 'the door slams behind them');
  const take = () => { t.place('alex', landmarks.thermostat, -Math.PI / 2); t.room.use('p0', { kind: 'take', yaw: -Math.PI / 2, id: 'thermostat' }); };
  take();
  assert.equal(t.session('alex').carrying, undefined, 'it holds');
  for (const [n, odd] of ANOMALIES.entries()) {
    // Through a real USE on it.
    let at: Point | undefined;
    for (let r = .4; r <= odd.reach && !at; r += .1) for (let a = -1; a <= 1 && !at; a += .1) {
      const turn = Math.atan2(odd.normal.x, odd.normal.z) + a, p = { x: odd.x + Math.sin(turn) * r, z: odd.z + Math.cos(turn) * r };
      if (!blocked(p, []) && allTargets(p, turn, { act: 3, stairs: t.view() }).some((o) => o.id === odd.id)) at = p;
    }
    t.place('alex', at!, Math.atan2(-(odd.x - at!.x), -(odd.z - at!.z)));
    t.room.use('p0', { kind: 'anomaly', yaw: t.session('alex').pose.yaw, id: odd.id });
    assert.equal(t.view()!.find!.n, n + 1, odd.id);
    assert.equal(!!t.view()!.shut, n + 1 < ANOMALIES.length);
  }
  t.calm();
  t.landing();
  t.down();
  assert.equal(t.view()!.floor, TOP, 'not without it');
  take();
  assert.equal(t.session('alex').carrying, 'thermostat');
  t.landing();
  t.up();
  assert.equal(t.view()!.floor, TOP, 'there is no way up');
  t.down();
  assert.equal(t.view()!.floor, HOME);
});

test('each anomaly can be reached and used from free floor in its room', () => {
  for (const odd of ANOMALIES) {
    let ok = false;
    for (let r = .4; r <= odd.reach && !ok; r += .1) for (let a = -1; a <= 1 && !ok; a += .1) {
      const n = Math.atan2(odd.normal.x, odd.normal.z) + a, at = { x: odd.x + Math.sin(n) * r, z: odd.z + Math.cos(n) * r };
      if (blocked(at, []) || !route(landmarks.patrol[odd.room], at).length) continue;
      ok = allTargets(at, n, { act: 3, carrying: 'thermostat', stairs: { floor: TOP, gate: false, odd: [odd.id] } })[0]?.kind === 'anomaly';
    }
    assert.ok(ok, odd.id);
  }
});

test('home again: the flat is as it was left, the thermostat hangs, the door shuts behind Sebi and the hold wins', () => {
  const t = setup();
  t.inside.open.push('kitchen');
  const before = t.inside.items;
  climbTo(t, HOME);
  assert.equal(t.inside.items, before);
  assert.deepEqual(t.room.snapshot().heat!.open, ['kitchen']);
  assert.ok(!t.room.snapshot().closed.includes('sebi'));
  t.place('alex', landmarks.thermostat, -Math.PI / 2);
  t.room.interact('p0', 'hang', 'sebi', true);
  assert.equal(t.room.snapshot().red!.thermostat, 'hung');
  t.room.tick();
  assert.ok(t.view(), 'open until Sebi is in');
  t.inside.sebi.coming = 1;
  t.inside.sebi.state = 'Stairs';
  // He catches rada on the landing and walks them in first; the lecture is answered or runs out.
  for (let i = 0; i < 90 * HZ && t.view(); i++) t.room.tick();
  const state = t.room.snapshot();
  assert.equal(state.stairs, undefined);
  assert.ok(!state.closed.includes(FRONT_OPEN));
  assert.ok(!onStairs(t.session('rada').pose), 'nobody is left outside');
  assert.ok(!onStairs(state.sebi!));
});

test('the floors\' items work at home only: slippers, the grandmother\'s remote, the boiler key', () => {
  const t = setup();
  climbTo(t, 1);
  t.session('alex').items = ['papuci', 'bunica', 'boiler'];
  const use = (kind: string) => t.room.use('p0', { kind: 'item', yaw: 0, id: kind, slot: t.session('alex').items!.indexOf(kind) });
  use('boiler');
  assert.equal(t.session('alex').items!.length, 3);
  t.inside.climb = undefined;
  t.inside.closed = [];
  t.place('alex', landmarks.patrol.gaming);
  const warm = t.inside.round.temperature;
  use('boiler');
  assert.equal(t.inside.round.temperature, warm + 1);
  use('bunica');
  assert.ok(t.room.snapshot().items!.oldTv);
  use('papuci');
  assert.equal(t.session('alex').items!.length, 0);
  const seen: string[] = [];
  const noises = t.inside.noises;
  noises.push = (...n) => { seen.push(...n.map((x) => x.kind)); return 0; };
  t.room.input('p0', { x: 0, z: 1, yaw: 0, seq: 1 });
  t.room.tick();
  assert.ok(!seen.includes('run'), 'silent');
  t.inside.round.temperature = ROUND.target;
  assert.equal(t.inside.round.boost(), false);
});

test('a rematch starts without a stairwell', () => {
  const t = setup();
  climbTo(t, 2);
  t.inside.round.fail();
  t.room.tick();
  (t.room as unknown as { phase: string }).phase = 'lost';
  assert.equal(t.room.navigate('replay').ok, true);
  const state = t.room.snapshot();
  assert.deepEqual([state.stairs, state.extra, state.closed.length], [undefined, undefined, 0]);
});

test('review: a bag dropped on a floor waits at home, only the floor\'s own item falls there', () => {
  const t = setup();
  climbTo(t, 1);
  const own = FLOORS[0].item;
  t.session('rada').items = ['scandura', own, 'cuie'];
  t.room.disconnect('p1');
  const loose = t.inside.items.things.filter((x) => !x.in).map((x) => x.kind);
  assert.ok(loose.includes(own) && !loose.includes('scandura'), loose.join());
  climbOn(t, HOME);
  const home = t.inside.items.things.filter((x) => ['scandura', 'cuie'].includes(x.kind) && !x.in && !onStairs(x));
  assert.ok(home.length >= 2, 'both parts are in the flat');
  assert.ok(home.every((x) => !blocked(x, t.inside.closed)));
});

test('review: at home the shut door leaves nothing on the landing, and Sebi does not walk out through it', () => {
  const t = setup();
  climbTo(t, HOME);
  t.inside.items.put('scandura', { x: 9, z: 12 }, 0, false);
  t.inside.items.oldTv = { x: 9, z: 12, since: 0 };
  const sebi = t.inside.sebi as unknown as { state: string; pose: Point & { yaw: number }; path: Point[] };
  Object.assign(sebi, { state: 'Distracted', pose: { ...landmarks.patrol.kitchen, yaw: 0 }, path: route(landmarks.patrol.kitchen, { x: 9, z: 12 }) });
  assert.ok(onStairs(sebi.path.at(-1)!));
  for (const c of ['alex', 'rada']) { t.place(c, landmarks.patrol.gaming); t.session(c).ghost = c === 'rada'; }
  t.inside.red.thermostat = 'hung';
  t.session('alex').carrying = undefined;
  t.room.tick();
  assert.equal(t.inside.climb, undefined);
  assert.ok(![...t.inside.items.things, t.inside.items.oldTv!].some((x) => onStairs(x)));
  for (let i = 0; i < 30 * HZ; i++) { t.room.tick(); assert.ok(!onStairs(t.room.snapshot().sebi!), 'tick ' + i); }
});

test('review: who opened a radiator at home is not mixed up with the floors', () => {
  const t = setup();
  const by = (t.room as unknown as { openedBy: Map<string, string> }).openedBy;
  by.set('living', 'alex');
  climbTo(t, 1);
  assert.equal(by.size, 0);
  by.set('living', 'rada');
  climbOn(t, HOME);
  assert.equal(by.get('living'), 'alex');
});

test('review: on a floor no build spot is offered, and only home has a hook for the thermostat', () => {
  const at = { x: landmarks.thermostat.x, z: landmarks.thermostat.z };
  const items = { open: [], things: [], builds: [{ id: 'jam' as const, n: 0, total: 3 }], tv: { living: false, sebi: false } };
  const kinds = (floor: number) => allTargets(at, -Math.PI / 2, { act: 3, items, selected: 'banda', carrying: 'thermostat',
    red: { thermostat: 'carried', found: [] } as never, stairs: { floor, gate: false } as never }).map((x) => x.kind);
  assert.ok(!kinds(1).includes('place'));
  assert.ok(!kinds(TOP).includes('hang'));
  assert.ok(kinds(HOME).includes('hang') && kinds(HOME).includes('place'));
});

test('review: the red-room inset and TALK stay off where they mean nothing', () => {
  const state = { act: 3, red: { inside: 'rada' }, sebi: { state: 'Stairs' } } as unknown as Snapshot;
  assert.equal(insetFor(state)?.mode, 'red');
  assert.equal(insetFor({ ...state, stairs: { floor: 0 } } as unknown as Snapshot), undefined);
  assert.equal(approachable(state.sebi), false);
});
