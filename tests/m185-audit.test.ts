// M-185: what the audit of 28 December found from floor 1 to the ending: no step of the story can be walked past, whoever comes back comes back to the right
// place, and nobody is taken into a scene from somewhere else.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLayout } from '../server/layout.ts';
import { route } from '../server/navigation.ts';
import { Moments } from '../server/moments.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { PLACES as ANKLE_AT } from '../shared/act5/stage.ts';
import { ACTS, HZ, LAST, ROUND, SEARCH, SNATCH, WALK } from '../shared/constants.ts';
import { FRONT_OPEN, landmarks, onStairs, roomAt, WELL, type Point } from '../shared/level/apartment.ts';
import { containerById, frontPoint } from '../shared/level/items.ts';
import { useLayout } from '../shared/level/layout.ts';
import { LAMP_DOOR } from '../shared/level/lamp.ts';
import { HOME, PADLOCK, TOP } from '../shared/level/stairs.ts';
import { settled } from '../shared/chases.ts';
import { Hammer } from '../server/hammer.ts';
import { chaseOf } from '../shared/moment.ts';
import { questStep } from '../shared/quest.ts';
import { quest, stairwell } from '../shared/strings.ro.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
const ALL = ['alex', 'rada', 'marica', 'klax'];
/** `n` of them after 16 °C; `story`: the chases still to come. */
function game(n: number, story: string[]) {
  const room = new Room('AUDI', Date.now, { ejects: true }) as any, names = ALL.slice(0, n);
  names.forEach((c, i) => { room.join('p' + i, 'AUDI'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  // M-200: nobody comes to help.
  (room as unknown as { friends: { help(): undefined } }).friends.help = () => undefined;
  room.rhythm = new Rhythm(story as never);
  const who = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any;
  const sticks = new Map<string, { x: number; z: number }>(), holds = new Map<string, string>();
  let seq = 0;
  const tick = (k = 1, each?: () => void) => { while (k--) { names.forEach((c, i) => { if (who(c).socket) room.input('p' + i, { x: 0, z: 0, ...sticks.get(c), yaw: who(c).pose.yaw, seq: ++seq, ...(holds.has(c) ? { hold: true, on: holds.get(c) } : {}) }); }); room.tick(); each?.(); } };
  const chase = () => chaseOf(room.moment?.view());
  const place = (c: string, at: Point, yaw = 0) => { who(c).pose = { x: at.x, z: at.z, yaw }; };
  /** To its end, every ring hit or missed. */
  const play = (hit: boolean) => { for (let k = 0; k < 60 * HZ && chase(); k++) { const it = chase()!, now = room.round.elapsed, p = 'p' + names.indexOf(it.who); if (it.marks?.some((m) => m.hit === undefined && m.at === now) && hit) room.chaseAct(p, { part: it.part, at: now }); tick(); } };
  room.round.temperature = ACTS.horror; tick();
  const up = (floor: number) => {
    who('alex').carrying = 'thermostat'; room.red = { ...room.red, thermostat: 'carried', opened: true };
    room.snatch('alex', []); tick(SNATCH.stillTicks + 5);
    for (let f = 1; f <= floor; f++) room.arrive(f);
    room.sebi.follow(Infinity); room.scares.on = false; room.moments = new Moments();
  };
  /** (Nothing here is about his grabbing them.) */
  const away = () => { Object.assign(room.sebi.pose, landmarks.patrol.living); };
  const ending = () => {  room.red.thermostat = 'hung'; room.beginEnding(); for (let k = 0; k < 60 * HZ && room.finale.phase !== 'chase'; k++) tick(); room.sebi.spare(names, 1e9); };
  const carries = (c: string, temperature: number) => { for (const s of room.sessions.values()) s.carrying = undefined; who(c).carrying = 'thermostat'; room.red.thermostat = 'carried'; room.red.at = undefined; room.finale.air = undefined; room.finale.hands.clear(); room.round.temperature = temperature; room.round.warm = 0; };
  return { room, who, away, tick, chase, place, play, up, ending, carries, sticks, holds };
}
const landing = { x: 9.2, z: 12.2 };

// ── Floor 3, the man made of cockroaches ────────────────────────────────────────────────────────────────────────────
function padlock(n = 2) {
  const t = game(n, ['roachman']);
  t.up(3); t.tick(65 * HZ);
  ALL.slice(1, n).forEach((c, i) => t.place(c, { x: landing.x, z: landing.z - i * .5 }));
  const open = (at: Point, yaw: number) => { const front = frontPoint(containerById(PADLOCK)!); t.place('alex', at, Math.atan2(-(front.x - at.x), -(front.z - at.z))); t.room.unlock('p0', t.room.climb.puzzle.code); assert.notEqual(t.room.climb.done, undefined); t.who('alex').pose.yaw = yaw; };
  return { ...t, open };
}
for (const [name, from, yaw, stick] of [['running straight out', { x: 8.03, z: 8.96 }, Math.PI, 1], ['backing out', { x: 8, z: 7.75 }, 0, 1]] as const) {
  test('floor 3: nobody gets past him by ' + name, () => {
    const t = padlock();
    t.open(from, yaw);
    t.sticks.set('alex', { x: 0, z: stick });
    for (let k = 0; k < 5 * HZ && !t.chase() && !onStairs(t.who('alex').pose); k++) t.tick();
    assert.deepEqual([t.chase()?.id, t.chase()?.who], ['roachman', 'alex']);
  });
}
test('floor 3: whoever only comes in, or sits hidden nearer to the door, is not taken for the one who leaves', () => {
  const t = padlock(3);
  t.open({ x: 8, z: 7 }, 0);
  t.place('rada', { x: 8, z: 10.9 });
  t.sticks.set('rada', { x: 0, z: -1 });
  t.tick(HZ);
  assert.equal(t.chase(), undefined, 'in');
  t.sticks.clear();
  t.place('rada', { x: 7.9, z: 9 }); t.who('rada').hidden = 'x';
  t.tick(7 * HZ);
  t.place('alex', { x: 8, z: 8 }, Math.PI); t.sticks.set('alex', { x: 0, z: 1 });
  t.tick(2);
  assert.equal(t.chase()?.who, 'alex');
});

// ── The stairs ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** Floor 1 done, or floor 23 with the thermostat in Alex's hand; all on the landing. */
function flight(way: 'up' | 'down', n: number) {
  const t = game(n, [way === 'up' ? 'stairs' : 'rail']), { room } = t;
  t.up(way === 'up' ? 1 : TOP);
  if (way === 'up') { room.lantern.open = true; room.climb.done = room.round.elapsed; } else { room.climb.lift = undefined; room.climb.opened = true; room.climb.odd = []; room.climb.hello = room.round.elapsed; t.who('alex').carrying = 'thermostat'; room.red.thermostat = 'carried'; }
  if (!room.closed.includes(FRONT_OPEN)) room.closed.push(FRONT_OPEN);
  ALL.slice(0, n).forEach((c, i) => t.place(c, { x: 9 - (i % 2) * .7, z: 12.3 - Math.floor(i / 2) * .6 }));
  t.tick(5);
  assert.ok(room.gate, 'the way is free');
  const lane = WELL.middle + (way === 'up' ? -.6 : .6);
  return { ...t, lane };
}
for (const [way, id] of [['up', 'stairs'], ['down', 'rail']] as const) for (const n of [1, 2]) {
  test(`${id}, ${n} playing: whoever stands about on the first step walks into it, and is not carried past it`, () => {
    const t = flight(way, n);
    t.place('alex', { x: WELL.x + .3, z: t.lane });
    t.tick();
    assert.ok(t.room.climb.walk);
    let was = { ...t.who('alex').pose }, most = 0;
    for (let k = 0; k < WALK.mostTicks + WALK.graceTicks + 10 * HZ && !t.chase() && t.room.climb.walk; k++) {
      t.tick();
      const { pose } = t.who('alex');
      if (!t.chase()) most = Math.max(most, Math.hypot(pose.x - was.x, pose.z - was.z));
      was = { ...pose };
    }
    assert.deepEqual([t.chase()?.id, t.chase()?.who], [id, 'alex']);
    assert.ok(most < .2, `${most}`);
  });
}
test('the banister: the others are home long before the carrier has moved, and it still comes', () => {
  const t = flight('down', 2);
  t.place('rada', { x: WELL.x + .3, z: t.lane }); t.tick();
  t.place('rada', { x: 9, z: 11 }); t.room.climb.walk.under.delete(t.who('rada')); t.tick();
  assert.equal(t.room.climb.floor, HOME);
  for (let k = 0; k < WALK.waitTicks + 15 * HZ && !t.chase() && t.room.climb.walk; k++) t.tick();
  assert.deepEqual([t.chase()?.id, t.chase()?.who], ['rail', 'alex']);
});
test('the banister: a scare a moment ago does not call it off', () => {
  const t = flight('down', 1);
  t.room.moments.note(t.room.round.elapsed, 'scare');
  t.place('alex', { x: WELL.x + 1, z: t.lane });
  t.tick(2);
  assert.equal(t.chase()?.id, 'rail');
});
test('the banister: dead of it after the others had gone ahead, they come back to floor 23 with the way down still before them', () => {
  const t = flight('down', 2), { room } = t;
  t.place('rada', { x: WELL.x + .3, z: t.lane }); t.tick();
  room.climb.walk.under.delete(t.who('rada')); t.place('rada', { x: 9, z: 11 }); t.tick();
  assert.equal(room.climb.floor, HOME);
  t.place('alex', { x: WELL.x + 1, z: t.lane }); t.tick(2);
  assert.equal(t.chase()?.id, 'rail');
  t.play(false);
  assert.ok(t.who('alex').ghost);
  room.lose(t.who('rada')); room.round.fail(); room.phase = 'lost';
  const n = room.choices().find((c: any) => c.who.includes('alex')).n;
  assert.ok(room.again(n).ok);
  assert.deepEqual([room.climb.floor, room.climb.odd.length, room.rhythm.waits('rail')], [TOP, 0, true]);
  assert.ok([...room.sessions.values()].some((s: any) => s.carrying === 'thermostat'));
});

// ── Floor 1 again ──────────────────────────────────────────────────────────────────────────────────────────────────
test('floor 1: dead on the stairs, its puzzle stays solved', () => {
  const t = flight('up', 1), { room } = t;
  t.place('alex', { x: WELL.x + 1, z: t.lane }); t.tick(2);
  assert.equal(t.chase()?.id, 'stairs');
  t.play(false);
  for (let k = 0; k < 60 * HZ && room.phase !== 'lost'; k++) t.tick();
  assert.ok(room.again(0).ok);
  assert.deepEqual([room.climb.floor, room.lantern.open, room.climb.done !== undefined, room.closed.includes(LAMP_DOOR)], [1, true, true, false]);
});
test('floor 1: dead of the bookcase, they stand before that door again, its handle in their hand', () => {
  const t = game(1, ['bookcase', 'stairs']), { room } = t;
  t.up(1);
  room.lantern.handle.by = 'alex';
  Object.defineProperty(room.sebi, 'seizable', { value: true });
  assert.ok(room.stages('bookcase', t.who('alex'), 1));
  room.deaths.big({ ...room.mark(1), searched: true });
  assert.equal(t.chase()?.id, 'bookcase');
  t.play(false);
  if (!t.who('alex').ghost) room.lose(t.who('alex'));
  for (let k = 0; k < 60 * HZ && room.phase !== 'lost'; k++) t.tick();
  assert.ok(room.again(0).ok);
  assert.deepEqual([room.rhythm.waits('bookcase'), room.climb.done, room.lantern.open, room.lantern.handle.by, room.closed.includes(LAMP_DOOR)], [true, undefined, false, 'alex', true]);
});

// ── Floor 2 ────────────────────────────────────────────────────────────────────────────────────────────────────────
function cabinet(n: number) {
  const t = game(n, []), { room } = t;
  t.up(2); t.tick(3 * HZ);
  room.climb.puzzle.key = room.round.elapsed; room.climb.puzzle.pulled = 9;
  return t;
}
test('floor 2: the cabinet takes its second, however many hold it', () => {
  const took = [1, 4].map((n) => {
    const t = cabinet(n);
    ALL.slice(0, n).forEach((c, i) => { t.place(c, { x: 9.25 + (i % 2) * .3, z: 3.88 - Math.floor(i / 2) * .3 }, Math.PI); t.holds.set(c, 'search:livingTvUnit'); });
    let k = 0;
    for (; k < 5 * HZ && t.room.climb.done === undefined; k++) t.tick();
    return k;
  });
  assert.equal(took[0], took[1]);
  assert.ok(Math.abs(took[0] - SEARCH.holdTicks) <= 1, String(took));
});
test('floor 2: with the cabinet open her evening ends before the last of them is out of the door', () => {
  const t = cabinet(1), { room } = t;
  t.place('alex', { x: 9.25, z: 3.88 }, Math.PI); t.holds.set('alex', 'search:livingTvUnit');
  for (let k = 0; k < 5 * HZ && room.climb.done === undefined; k++) t.tick();
  t.holds.clear();
  t.sticks.set('alex', { x: -1, z: 0 }); t.tick(14);
  t.sticks.set('alex', { x: 0, z: 1 });
  for (let k = 0; k < 3 * HZ && roomAt(t.who('alex').pose) === 'living' && !room.climb.puzzle.trapped; k++) t.tick();
  assert.ok(room.climb.puzzle.trapped);
  assert.equal(roomAt(t.who('alex').pose), 'living');
});

// ── Floor 23 ───────────────────────────────────────────────────────────────────────────────────────────────────────
test('floor 23: one looks in and goes out again: its door does not take them all in', () => {
  const t = game(2, []), { room } = t;
  t.up(TOP); room.climb.lift = undefined; room.climb.opened = true;
  if (!room.closed.includes(FRONT_OPEN)) room.closed.push(FRONT_OPEN);
  t.place('rada', landing);
  t.place('alex', { x: 8, z: 9 }); t.tick();
  t.place('alex', { x: 8, z: 11.5 });
  t.tick(LAST.waitTicks + HZ);
  assert.ok(room.climb.hello === undefined && onStairs(t.who('alex').pose) && onStairs(t.who('rada').pose));
  t.place('alex', { x: 8, z: 9 }); t.tick(LAST.waitTicks - HZ);
  assert.equal(room.climb.hello, undefined, 'counted anew');
  t.tick(2 * HZ);
  assert.notEqual(room.climb.hello, undefined);
});
test('floor 23: with the last wrong thing gone the goal says what can be taken now', () => {
  const t = game(1, []), { room } = t;
  t.up(TOP); room.climb.lift = undefined; room.climb.opened = true; room.climb.odd = []; room.climb.hello = room.round.elapsed;
  t.place('alex', { x: 8, z: 9 }); t.tick();
  assert.equal(questStep(room.snapshot(), true, 'alex').text, stairwell.onWall);
});

// ── The ending ─────────────────────────────────────────────────────────────────────────────────────────────────────
test('the fridge: only for whoever has the thermostat in there', () => {
  const t = game(2, ['fridge']), { room } = t;
  t.ending(); t.carries('alex', 21);
  room.items.open.add('fridge');
  t.place('alex', landmarks.patrol.gaming); t.place('rada', { x: 8.9, z: 6.2 });
  t.tick(15 * HZ, () => { t.away(); if (!t.chase()) { t.carries('alex', 21); t.place('alex', landmarks.patrol.gaming); } });
  assert.equal(t.chase(), undefined);
  for (let k = 0; k < 40 * HZ && !t.chase(); k++) { room.items.open.add('fridge'); t.carries('alex', 21); if (!room.cue?.leads) t.place('alex', { x: 8.9, z: 6.2 }); t.tick(); }
  assert.deepEqual([t.chase()?.id, t.chase()?.who], ['fridge', 'alex']);
});
test('the fridge: lost with somebody left, it still burns and still wants its cold thing', () => {
  const t = game(2, ['fridge']), { room } = t;
  t.ending(); t.carries('alex', 21); t.place('rada', landmarks.patrol.gaming);
  assert.ok(room.toFridge(t.who('alex')));
  t.play(false);
  assert.ok(t.who('alex').ghost);
  t.carries('rada', 21); t.tick(2);
  assert.ok(room.rhythm.waits('fridge') && room.finale.burns && room.burning);
  assert.ok(room.toFridge(t.who('rada')), 'and can be had again');
  t.play(true); t.tick();
  assert.deepEqual([room.rhythm.waits('fridge'), room.burning], [false, false]);
});
test('a blow takes it under 21 °C: it burns no more until it is there again', () => {
  const t = game(1, ['fridge']), { room } = t;
  t.ending(); t.carries('alex', 21); t.place('alex', landmarks.patrol.gaming); t.tick();
  assert.equal(room.snapshot().red.burns, true);
  t.carries('alex', 20); t.tick();
  assert.equal(room.snapshot().red.burns, undefined);
  t.carries('alex', 21); t.tick();
  assert.equal(room.snapshot().red.burns, true);
});
test('the last scene is still to come: in his room it does not get to 23 °C, one brought in at 23 loses it, the goal says where to go, and nobody is carried off to the hall', () => {
  const t = game(2, ['ankle']), { room } = t;
  t.ending(); t.place('rada', landmarks.patrol.gaming);
  t.carries('alex', ROUND.target - 1); t.place('alex', { x: 4.5, z: 3.303 });
  t.tick(60 * HZ, () => { t.away(); t.who('alex').carrying = 'thermostat'; room.red.thermostat = 'carried'; room.finale.air = undefined; });
  assert.equal(room.round.temperature, ROUND.target - 1);
  t.carries('alex', ROUND.target); t.place('alex', { x: 4.5, z: 3.303 }); t.tick(2);
  assert.equal(room.round.temperature, ROUND.target - 1);
  assert.equal(questStep(room.snapshot(), false, 'alex').text, quest.out);
  room.use('p0', { kind: 'hang', id: 'sebi', yaw: 0 }); t.tick();
  assert.deepEqual([t.chase(), roomAt(t.who('alex').pose)], [undefined, 'sebi']);
  // Out in the hall it is soon there again, and he comes.
  for (let k = 0; k < 60 * HZ && !t.chase(); k++) { if (t.who('alex').carrying !== 'thermostat') t.carries('alex', ROUND.target - 1); if (!room.cue?.leads) t.place('alex', ANKLE_AT.you); t.tick(); }
  assert.equal(t.chase()?.id, 'ankle');
});
test('the last scene has whoever only runs through the hall: to and fro between it and his room is no way past', () => {
  const t = game(1, ['ankle']), { room } = t;
  t.ending(); t.carries('alex', ROUND.target); t.place('alex', { x: 4.5, z: 3.303 });
  let before = t.who('alex').pose, jump = 0;
  // As the bots did it: at 23 °C to his wall, under it out again.
  for (let k = 0; k < 60 * HZ && !t.chase(); k++) {
    if (t.who('alex').carrying !== 'thermostat') t.carries('alex', ROUND.target);
    const at = t.who('alex').pose, to = room.red.end === 'ready' ? { x: 4.5, z: 3.303 } : { x: 5.6, z: 5 }, next = route(at, to).find((p) => Math.hypot(p.x - at.x, p.z - at.z) > .25) ?? to, d = Math.hypot(next.x - at.x, next.z - at.z) || 1;
    t.sticks.set('alex', { x: (next.x - at.x) / d, z: (next.z - at.z) / d });
    before = at; t.tick();
    jump = Math.hypot(t.who('alex').pose.x - before.x, t.who('alex').pose.z - before.z);
  }
  assert.equal(t.chase()?.id, 'ankle');
  assert.ok(jump < .3, `they walked there: ${jump.toFixed(2)} m at the cut`);
});
test('thrown along the floor it reaches nobody behind a shut door', () => {
  for (const shut of [true, false]) {
    const t = game(2, ['ankle']), { room } = t;
    t.ending(); t.carries('alex', ROUND.target);
    assert.ok(room.ankle(t.who('alex')));
    // In the room beside the hall, or in the hall with them.
    if (shut) { t.place('rada', { x: 3.44, z: 10.26 }); if (!room.closed.includes('gaming')) room.closed.push('gaming'); } else t.place('rada', { x: 5.9, z: 8.4 });
    for (let k = 0; k < 60 * HZ && t.chase(); k++) { const it = t.chase()!, now = room.round.elapsed; if (it.part === 'held' && it.picked === undefined && now >= it.at + 10) room.chaseAct('p0', { part: it.part, at: now, pick: 0 }); if (it.marks?.some((m) => m.hit === undefined && m.at === now)) room.chaseAct('p0', { part: it.part, at: now }); t.tick(); }
    t.tick(2 * HZ);
    assert.equal(t.who('rada').carrying, shut ? undefined : 'thermostat');
    if (shut) assert.deepEqual([room.red.thermostat, roomAt(room.red.at)], ['floor', 'hall']);
  }
});
test('the hammer: the two choices are shown from the tick they count, and one made then counts', () => {
  const at = 100, first = [...Array(60).keys()].map((n) => at + n).find((now) => settled({ id: 'hammer', at }, now))!;
  for (const now of [first - 1, first]) {
    const it = new Hammer(at, 'alex');
    it.act({ part: 'choose', at: now, pick: 0 }, now);
    assert.equal((it.view() as any).chase.picked, now < first ? undefined : 0);
  }
});
