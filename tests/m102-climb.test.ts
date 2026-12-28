// M-102: they climb the stairs themselves. The flat becomes the next one while they are on the flight, and nobody is moved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { climb, climbTo } from '../scripts/climb.ts';
import { ACTS, HZ, SEARCH, SNATCH, WALK, WALK_SPEED } from '../shared/constants.ts';
import { FRONT_OPEN, landmarks, onStairs, stairPoints, WELL, type Point } from '../shared/level/apartment.ts';
import { heightOn, lanes, TOP, type WalkView } from '../shared/level/stairs.ts';
import { redPoints } from '../shared/level/red.ts';
import { cues } from '../shared/cues.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { through } from './burst.ts';

type Session = { character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string };
interface Inside { sessions: Map<string, Session>; closed: string[]; round: { temperature: number; elapsed: number; extra: number }; climb?: { floor: number; since: number; done?: number; hello?: number; entered: boolean; odd: string[] };
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; openTop(): void; arrive(floor: number): void; sebi: { state: string; pose: Point & { yaw: number }; coming: number } }

function setup(characters = ['alex', 'rada'], floor = 0) {
  const room = new Room('KLIM');
  room.story = [];
  characters.forEach((c, i) => { room.join('p' + i, 'KLIM'); room.pick('p' + i, c); });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const park = () => { inside.sebi.coming = 1e9; inside.sebi.state = 'Stairs'; inside.sebi.pose = { ...stairPoints.below, yaw: 0 }; };
  park();
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session('alex').carrying = 'thermostat';
  session('alex').pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session('alex'), false);
  through(room);
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  run(SNATCH.stillTicks + 1);
  park();
  const landing = () => characters.forEach((c, i) => { session(c).pose = { ...(inside.climb?.floor === TOP ? stairPoints.arriveTop : stairPoints.arrive)[i], yaw: 0 }; });
  const ready = () => {
    const c = inside.climb!;
    if (c.floor && c.floor < TOP) c.done = inside.round.elapsed;
    if (c.floor === TOP) { inside.openTop(); Object.assign(c, { entered: true, hello: 1, odd: [] }); inside.red.thermostat = 'carried'; session('alex').carrying = 'thermostat'; }
    run(SEARCH.doorTicks + 1);
    park();
    landing();
  };
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  ready();
  const who = (list = characters) => list.map((character) => ({ socket: 'p' + characters.indexOf(character), character }));
  let seq = 0;
  /** One tick in which only these walk on. */
  const step = (list: string[], state = room.snapshot()) => {
    const stairs = state.stairs!, way = stairs.walk?.way ?? (stairs.floor === TOP ? 'down' : 'up');
    for (const { socket, character } of who(list)) {
      const p = state.players.find((q) => q.character === character)!, near = !stairs.walk || stairs.walk.under.includes(p.character);
      const to = climbTo(p, way, near, { x: 8.4, z: 12 }), d = Math.hypot(to.x - p.x, to.z - p.z);
      room.input(socket, { x: d < .05 ? 0 : (to.x - p.x) / d, z: d < .05 ? 0 : (to.z - p.z) / d, yaw: 0, seq: ++seq });
    }
    room.tick();
  };
  return { room, inside, session, run, landing, ready, who, step, park, view: () => room.snapshot().stairs! };
}
/** Metres above our own front door: floor by floor, whatever the floor's number says. */
const above = (state: Snapshot, who: string, base: number, way: WalkView['way']) => {
  const p = state.players.find((q) => q.character === who)!, s = state.stairs!;
  return heightOn(p, s, p.character) + (s.floor - base) * (way === 'up' ? 1 : -1) * WELL.storey;
};

test('every climb is one walk: no step longer than a stride, no height that jumps, a storey in all', () => {
  for (let floor = 0; floor <= TOP; floor++) {
    const t = setup(['alex', 'rada', 'marica', 'klax'], floor), way = floor === TOP ? 'down' as const : 'up' as const;
    assert.equal(t.view().floor, floor);
    assert.equal(t.view().gate, true, 'floor ' + floor);
    let was = t.room.snapshot();
    const start = above(was, 'alex', floor, way), stride = WALK_SPEED / HZ * 1.05;
    const ticks = climb(t.room, t.who(), { each() {
      const now = t.room.snapshot();
      for (const p of now.players) {
        const q = was.players.find((o) => o.character === p.character)!, far = Math.hypot(p.x - q.x, p.z - q.z);
        // (Whoever stands in the doorway as it shuts is put a hand's breadth out of it.)
        assert.ok(far <= stride, `floor ${floor}: ${p.character} moved ${far.toFixed(2)} m in a tick`);
        assert.ok(Math.abs(above(now, p.character, floor, way) - above(was, p.character, floor, way)) <= stride, `floor ${floor}: ${p.character} jumped in height`);
      }
      was = now;
    } });
    assert.equal(t.view().floor, floor + 1);
    assert.equal(t.view().walk, undefined);
    assert.ok(ticks < 12 * HZ, `floor ${floor}: ${ticks} ticks`);
    assert.ok(Math.abs(above(was, 'alex', floor, way) - start - (way === 'up' ? 1 : -1) * WELL.storey) < .01);
    for (const p of was.players) assert.ok(onStairs(p) && p.x < WELL.x);
  }
});

test('the door shuts as the first sets off, the flat changes while it is shut, and opens for the last', () => {
  const t = setup();
  for (let i = 0; i < 20 * HZ && t.view().floor === 0; i++) { t.step(['alex']); if (t.view().walk && t.view().floor === 0) assert.ok(!t.inside.closed.includes(FRONT_OPEN)); }
  const changed = t.room.snapshot();
  assert.equal(changed.stairs!.walk!.turned, true);
  assert.deepEqual(changed.stairs!.walk!.under, ['rada']);
  assert.ok(!t.inside.closed.includes(FRONT_OPEN), 'rada cannot go back into another flat');
  assert.deepEqual(t.session('rada').pose, { ...stairPoints.arrive[1], yaw: 0 }, 'she is where she was');
  assert.equal(heightOn(t.session('rada').pose, changed.stairs, 'rada'), -WELL.storey, 'a storey below the one who went ahead');
  for (let i = 0; i < 5 * HZ; i++) t.step(['alex']);
  assert.ok(!t.inside.closed.includes(FRONT_OPEN), 'the new door waits for her');
  assert.equal(t.view().here, 1);
  for (let i = 0; i < 12 * HZ && t.view().walk; i++) t.step(['rada']);
  assert.equal(t.view().walk, undefined);
  assert.equal(t.view().floor, 1);
  assert.ok(t.inside.closed.includes(FRONT_OPEN));
});

test('whoever stays behind is brought up behind a dark screen, once, and nobody else', () => {
  const t = setup();
  let first: number | undefined;
  for (let i = 0; i < 60 * HZ && t.view().walk?.fetched === undefined; i++) {
    t.step(['alex']);
    if (first === undefined && t.view().here === 1 && t.view().walk?.turned) first = t.room.snapshot().tick;
  }
  const dark = t.room.snapshot();
  assert.deepEqual(Object.keys(dark.stairs!.walk!.fetched!), ['rada']);
  assert.ok(dark.tick - first! >= WALK.waitTicks - 1);
  assert.ok(Math.hypot(t.session('rada').pose.x - stairPoints.arrive[1].x, t.session('rada').pose.z - stairPoints.arrive[1].z) < .01, 'not before it is dark');
  t.run(WALK.fadeTicks - 2);
  assert.ok(t.view().walk, 'still there while the screen goes dark');
  t.run(4);
  assert.equal(t.view().walk, undefined);
  assert.equal(t.view().floor, 1);
  const [a, b] = ['alex', 'rada'].map((c) => t.session(c).pose);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .3, 'not into one another');
});

test('somebody who is on the steps is given the time to come up', () => {
  const t = setup();
  for (let i = 0; i < 60 * HZ && t.view().here < 1 || !t.view().walk?.turned; i++) t.step(['alex']);
  t.run(WALK.waitTicks - 2 * HZ);
  for (let i = 0; i < 12 * HZ && t.view().walk; i++) { t.step(['rada']); assert.equal(t.view().walk?.fetched, undefined, JSON.stringify([i, t.session('rada').pose])); }
  assert.equal(t.view().walk, undefined);
});

test('turning round on the half-landing and coming back changes nothing for the others', () => {
  const t = setup(['alex']);
  for (let i = 0; i < 20 * HZ && !t.view().walk?.turned; i++) t.step(['alex']);
  assert.equal(t.view().floor, 1);
  // Back down to the landing they came from, which is still theirs.
  let seq = 1e5;
  const go = (x: number, z: number, ticks: number) => { for (let i = 0; i < ticks; i++) { t.room.input('p0', { x, z, yaw: 0, seq: ++seq }); t.room.tick(); } };
  for (let i = 0; i < HZ && t.session('alex').pose.z > 11.37; i++) go(0, -1, 1);
  assert.deepEqual(t.view().walk!.under, ['alex']);
  go(-1, 0, 3 * HZ);
  const p = t.session('alex').pose;
  assert.ok(p.x < WELL.x, 'on the lower landing: ' + p.x);
  assert.equal(heightOn(p, t.view(), 'alex'), -WELL.storey);
  assert.equal(t.view().floor, 1);
  assert.equal(climb(t.room, t.who()) < 20 * HZ, true);
  assert.equal(t.view().floor, 1, 'the same floor, once');
  assert.equal(t.view().walk, undefined);
});

test('a ghost and a phone that dropped are not waited for, and are up there with the rest', () => {
  const t = setup(['alex', 'rada', 'marica']);
  t.session('rada').ghost = true;
  t.room.disconnect('p2');
  assert.equal(t.view().gate, true);
  assert.ok(climb(t.room, t.who(['alex'])) < 12 * HZ);
  assert.equal(t.view().floor, 1);
  for (const c of ['rada', 'marica']) assert.ok(onStairs(t.session(c).pose) && t.session(c).pose.x < WELL.x, c);
});

test('nobody left on the stairs: the others go on; the one who dropped comes back up there', () => {
  const t = setup();
  for (let i = 0; i < 20 * HZ && !t.view().walk?.turned; i++) t.step(['alex']);
  t.room.disconnect('p1');
  for (let i = 0; i < 12 * HZ && t.view().walk; i++) t.step(['alex']);
  assert.equal(t.view().walk, undefined);
  assert.equal(t.view().floor, 1);
  assert.ok(Math.abs(heightOn(t.session('rada').pose, t.view(), 'rada')) < .01);
});

test('the stairs are shut before the way is free; the flight down to the building\'s door never', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').pose = { ...landmarks.patrol.hall, yaw: 0 };
  assert.equal(t.view().gate, false);
  let seq = 1e7;
  const push = (z: number) => { t.session('alex').pose = { x: 9.8, z, yaw: 0 }; for (let i = 0; i < 2 * HZ; i++) { t.room.input('p0', { x: 1, z: 0, yaw: 0, seq: ++seq }); t.room.tick(); } return t.session('alex').pose.x; };
  assert.ok(push(11.37) < WELL.x);
  // M-127: down to the building's door, before and after the carol singers.
  assert.ok(push(12.5) > WELL.x);
  (t.inside as { santas?: unknown }).santas = { tick: 0, by: 'alex', end: 0 };
  assert.ok(push(12.5) > WELL.x);
  t.landing();
  // M-192: Sebi runs up that flight first.
  for (let i = 0; i < 12 * HZ && !t.view().gate; i++) t.room.tick();
  assert.equal(t.view().gate, true);
  assert.ok(push(12.5) > WELL.x, 'down, with the way up free');
  assert.equal(t.view().walk, undefined);
  const top = setup(['alex'], TOP);
  assert.equal(top.view().gate, true);
  top.session('alex').pose = { x: 9.8, z: 11.37, yaw: 0 };
  for (let i = 0; i < 2 * HZ; i++) { top.room.input('p0', { x: 1, z: 0, yaw: 0, seq: i }); top.room.tick(); }
  assert.ok(top.session('alex').pose.x < WELL.x, 'nothing over floor 23');
});

test('Sebi waits for the walk; USE does nothing on it', () => {
  const t = setup();
  climb(t.room, t.who(), { each: () => t.room.use('p0', { kind: 'up', yaw: -Math.PI / 2, id: 'stairs' }) });
  assert.equal(t.view().floor, 1);
});

test('the sounds: no doors of the old flat as it changes, the new front door as it opens', () => {
  const t = setup(['alex']);
  let was = t.room.snapshot();
  const heard: string[] = [];
  climb(t.room, t.who(), { each() {
    const now = t.room.snapshot(), list = cues(was, now, 'alex').map((c) => c.name);
    if (was.stairs!.floor !== now.stairs!.floor) assert.ok(!list.some((n) => /door|window|cupboard/i.test(n)), list.join());
    heard.push(...list);
    was = now;
  } });
  assert.ok(heard.includes('doorClose') && heard.includes('redDoorCreak'), heard.join());
  // M-116: their feet are client/tread.ts's.
  assert.ok(!heard.includes('stairStep'));
});


test('review: what a dropped phone let fall on the steps lies on the landing at home', () => {
  const t = setup(['alex', 'rada'], TOP);
  for (let i = 0; i < 20 * HZ && !t.view().walk?.turned; i++) t.step(['alex']);
  t.room.disconnect('p0');
  climb(t.room, t.who(['rada']));
  assert.equal(t.view().walk, undefined);
  const { red } = t.room.snapshot();
  assert.equal(red!.thermostat, 'floor');
  assert.ok(red!.at!.x < WELL.x - .5, 'within reach');
});

test('review: a phone that dropped in the flat and comes back during the walk is on the landing with the rest', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').pose = { ...landmarks.patrol.hall, yaw: 0 };
  t.room.disconnect('p1');
  assert.equal(t.view().gate, true);
  for (let i = 0; i < 5 * HZ && !t.view().walk; i++) t.step(['alex']);
  assert.ok(onStairs(t.session('rada').pose));
  assert.ok(t.view().walk!.under.includes('rada'), 'on the near side');
  assert.equal(t.view().floor, 0);
});

test('review: he is as solid on a phone without his picture', () => {
  const stairs = { floor: 0, gate: true }, him = { place: 'floor', since: 0 } as const;
  assert.deepEqual(lanes([], { ...stairs, unseen: { now: him } }, 'alex'), lanes([], { ...stairs, adita: him }, 'alex'));
});
