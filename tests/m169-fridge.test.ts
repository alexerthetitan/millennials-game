// M-169: chase 11, the fridge: one miss is no death, two are; both ends of the film are the same until a ring is known.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { FILM, GOES, LANDS, leafAt, LIES, tiltAt, toRoom, HINGE, LEAF } from '../shared/act5/fridge/fall.ts';

/** Plays it: which of the two rings are pressed. */
function play(presses: [boolean, boolean]) {
  const it = new Chase('fridge', 'alex', 0), parts: string[] = [];
  for (let now = 1; now < 900; now++) {
    const v = it.view(); if (parts.at(-1) !== v.part) parts.push(v.part);
    if (v.part === 'what' && v.picked === undefined && now === v.at + 20) it.act({ part: v.part, at: now, pick: 0 }, now);
    (v.marks ?? []).forEach((mark, i) => { if ((v.part !== 'push' || presses[i]) && mark.hit === undefined && mark.at === now) it.act({ part: v.part, at: now }, now); });
    if (it.tick(now, true)) break;
  }
  return { parts, dead: it.dead, closer: it.closer };
}
test('both presses, or one of them, and the fridge goes over on him', () => {
  assert.deepEqual(play([true, true]), { parts: ['place', 'bangs', 'backs', 'what', 'arm', 'bursts', 'push', 'over', 'takes', 'out'], dead: false, closer: 0 });
  for (const one of [[true, false], [false, true]] as [boolean, boolean][]) { const it = play(one); assert.equal(it.dead, false); assert.equal(it.closer, 1); }
});
test('both missed: he has them', () => {
  assert.deepEqual(play([false, false]), { parts: ['place', 'bangs', 'backs', 'what', 'arm', 'bursts', 'push', 'under'], dead: true, closer: 2 });
});
test('nothing of the fridge tells before a ring how it will go', () => {
  for (let g = 0; g <= FILM.first; g += .02) { assert.ok(Math.abs(tiltAt(g, 'saved') - tiltAt(g, 'missed')) < 1e-5); assert.ok(Math.abs(leafAt(g, 'saved') - leafAt(g, 'missed')) < .005); }
});
test('saved: it goes over and lies, its door out of the floor; missed: it stands again; neither jumps', () => {
  for (const end of ['saved', 'missed'] as const) {
    for (let g = 0; g < 8; g += .01) {
      assert.ok(Math.abs(tiltAt(g + .01, end) - tiltAt(g, end)) < .05);
      assert.ok(Math.abs(leafAt(g + .01, end) - leafAt(g, end)) < .025);
      if (end === 'saved' && g > LANDS) for (const y of [LEAF.low, LEAF.high]) { const a = leafAt(g, end); assert.ok(toRoom({ x: HINGE.x - Math.cos(a) * LEAF.long, y, z: 0 }, tiltAt(g, end)).y > 0); }
    }
    assert.ok(Math.abs(tiltAt(8, end) - (end === 'saved' ? LIES : 0)) < .001); assert.ok(LANDS > GOES);
  }
});

// ── In a real game ──
import { Room } from '../server/room.ts';
import { reachableNear, route, seatVisitors } from '../server/navigation.ts';
import type { Finale } from '../server/finale.ts';
import type { Items } from '../server/items.ts';
import type { Sebi } from '../server/sebi.ts';
import { routines } from '../server/routines.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { doors, FRIDGE_DOWN, FRIDGE_LIES, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, FRIDGE } from '../shared/level/items.ts';
import { blocked, distanceTo, freeNear, RADIUS } from '../shared/level/motion.ts';
import { PLACES, TIPS_FROM } from '../shared/act5/fridge/stage.ts';
import { chaseOf } from '../shared/moment.ts';
import { readFileSync } from 'node:fs';
import { useLayout } from '../shared/level/layout.ts';
import { doing } from '../shared/players/moves.ts';
import { crushed, takenSeats } from '../shared/level/seats.ts';

// The flat as it is played: with its furniture arranged.
useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; carrying?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: { temperature: number }; sebi: Sebi; closed: string[]; fallen: string[]; finale?: Finale; items: Items; moments: { last: number };
  red: { thermostat: string; at?: Point }; clothes: { id: number; x: number; z: number; since: number }[]; beginEnding(): void; phase: string };

/** The ending at 21 °C, Alex in the kitchen with the thermostat, a minute since the last scare. */
function kitchen(characters = ['alex', 'rada']) {
  const room = new Room('FRIG'), inside = room as unknown as Inside;
  room.story = ['fridge'];
  characters.forEach((c, i) => { room.join('p' + i, 'FRIG'); room.pick('p' + i, c); });
  room.start();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const place = (c: string, p: Point) => { session(c).pose = { ...freeNear(p, inside.closed), yaw: 0 }; };
  let seq = 0;
  const tick = (n = 1) => { while (n--) { characters.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  inside.round.temperature = ACTS.horror;
  tick();
  characters.forEach((c) => place(c, landmarks.patrol.gaming));
  inside.red.thermostat = 'hung';
  inside.beginEnding();
  for (let n = 0; n < 40 * HZ && !(inside.finale!.phase === 'chase' && inside.sebi.afoot); n++) tick();
  assert.equal(inside.finale!.phase, 'chase');
  const ready = (at: Point = PLACES.you) => { inside.finale!.air = undefined; session('alex').carrying = 'thermostat'; inside.red.thermostat = 'carried'; inside.round.temperature = TIPS_FROM; inside.items.open.add(FRIDGE); inside.moments.last = -1e9; /* M-182: both are where it begins. */ inside.sebi.place(PLACES.him); place('alex', at); };
  const chase = () => chaseOf(room.snapshot().moment);
  /** Plays it to its end: the choice, and whether the rings are pressed. */
  const through = (pick: 0 | 1, presses: boolean) => {
    const parts: string[] = [];
    for (let n = 0, it = chase(); it && n < 60 * HZ; n++, it = chase()) {
      const now = room.snapshot().tick;
      if (parts.at(-1) !== it.part) parts.push(it.part);
      if (it.part === 'what' && it.picked === undefined && now >= it.at + 10) room.chaseAct('p0', { part: it.part, at: now, pick });
      if (it.part === 'table' && it.picked === undefined && now >= it.at + 10) room.chaseAct('p0', { part: it.part, at: now, pick: 1 });
      // (Everybody presses; only the one whose turn it is counts.)
      if (presses || it.part !== 'push') for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) characters.forEach((_, i) => room.chaseAct('p' + i, { part: it.part, at: now }));
      tick();
    }
    return parts;
  };
  return { room, inside, session, place, tick, ready, chase, through };
}
const under = (at: Point) => distanceTo(at, FRIDGE_LIES) < RADIUS - 1e-6;

test('a game begins it by itself: 21 °C and the fridge open; not colder, not with it shut, and a scare just before does not matter', () => {
  const t = kitchen();
  t.ready(); t.inside.round.temperature = TIPS_FROM - .5; t.tick(); assert.equal(t.chase(), undefined);
  t.ready(); t.inside.items.open.delete(FRIDGE); t.tick(); assert.equal(t.chase(), undefined);
  t.ready(landmarks.patrol.hall); t.tick(); assert.notEqual(t.chase()?.id, 'fridge', 'nobody is at it');
  t.ready(); t.inside.moments.last = t.room.snapshot().tick; t.tick();
  assert.equal(t.chase()?.id, 'fridge'); assert.equal(t.chase()?.who, 'alex');
});
test('saved: they keep the thermostat, are out in the hall, and the fridge lies there for good; it does not come twice', () => {
  const t = kitchen(); t.ready(); t.place('rada', { x: 9.9, z: 5.2 });
  const { items } = t.inside, was = items.things.length;
  items.things.push({ id: 900, kind: 'fuse', in: FRIDGE, x: 0, z: 0, y: 1 } as never); items.things.push({ id: 901, kind: 'fuse', x: 9.9, z: 5.2, y: 0 } as never);
  items.pages.push({ id: 900, key: 'x', in: FRIDGE, x: 0, z: 0, y: 1 });
  t.inside.clothes.push({ id: 900, x: 9.8, z: 5.2, since: 0 });
  // (M-188: it has been held open; Rada runs out of the kitchen first.)
  for (let n = 0; n < 6 * HZ && !t.chase(); n++) { t.tick(); const { cue } = t.room as unknown as { cue?: { done?: true } }; if (cue) cue.done = true; }
  assert.deepEqual(t.through(0, true), ['place', 'bangs', 'backs', 'what', 'arm', 'bursts', 'push', 'over', 'takes', 'out']);
  const alex = t.session('alex');
  assert.equal(alex.carrying, 'thermostat'); assert.equal(t.inside.red.thermostat, 'carried'); assert.equal(roomAt(alex.pose), 'hall'); assert.ok(!alex.ghost);
  assert.ok(t.inside.closed.includes(FRIDGE_DOWN)); assert.ok(!t.inside.closed.includes('kitchen')); assert.ok(!t.inside.sebi.afoot);
  // Nothing and nobody is under it, and what was in it can be had.
  assert.equal(items.things.length, was + 2); assert.ok(items.things.every((it) => it.in !== FRIDGE && (it.in || it.place || !under(it))));
  assert.ok(items.pages.every((page) => page.in !== FRIDGE)); assert.ok(t.inside.clothes.every((pile) => !under(pile)));
  for (const { pose } of t.inside.sessions.values()) assert.ok(!blocked(pose, t.inside.closed));
  assert.ok(!blocked(t.inside.sebi.snapshot(), t.inside.closed));
  assert.ok(!items.open.has(FRIDGE));
  t.ready(); t.tick(5); assert.notEqual(t.chase()?.id, 'fridge');
});
test('under the table and out by the friend\'s hand, then both pushes missed: he has them; it can be played again from home, with the fridge on its feet', () => {
  const t = kitchen(); t.ready(); t.tick();
  assert.deepEqual(t.through(1, false), ['place', 'bangs', 'backs', 'what', 'dives', 'table', 'pull', 'push', 'under']);
  assert.ok(t.session('alex').ghost || t.inside.phase !== 'playing'); assert.ok(!t.inside.closed.includes(FRIDGE_DOWN)); assert.notEqual(t.inside.red.thermostat, 'carried');
  const won = kitchen(); won.ready(); won.tick(); assert.deepEqual(won.through(1, true), ['place', 'bangs', 'backs', 'what', 'dives', 'table', 'pull', 'push', 'over', 'takes', 'out']);
});
test('where it lies it is in nobody\'s way: the whole kitchen can still be reached, and no other door of the flat is touched', () => {
  const closed = [FRIDGE_DOWN]; seatVisitors(closed);
  try {
    const hall = freeNear(landmarks.patrol.hall, closed);
    for (const [name, at] of [['patrol', landmarks.patrol.kitchen], ['cooking', landmarks.cooking], ['bill', landmarks.bill], ['air', landmarks.airKitchen], ['letters', landmarks.letters]] as [string, Point][]) {
      const to = reachableNear(freeNear(at, closed), hall), path = route(hall, to);
      assert.ok(path.length, name); assert.ok(path.every((p) => !blocked(p, closed)), name);
      assert.ok(Math.hypot(to.x - at.x, to.z - at.z) < .6, `${name} ${Math.hypot(to.x - at.x, to.z - at.z)}`);
    }
    // From the door to the table's far side a body goes straight.
    for (let x = 8.8; x < 10.1; x += .05) assert.ok(!blocked({ x, z: 6.2 }, closed), x.toFixed(2));
    assert.ok(doors.every(({ box }) => distanceTo({ x: box.x + box.w / 2, z: box.z + box.d / 2 }, FRIDGE_LIES) > .5)); assert.ok(routines.length);
    assert.ok(!blocked(freeNear(PLACES.runs, closed), closed));
  } finally { seatVisitors([]); }
  const view = { open: [], things: [], pages: [] } as never, at = { x: 8.85, z: 5.8 };
  const has = (closed: string[]) => allTargets(at, 0, { items: view, closed } as never).some((it) => it.id === FRIDGE);
  assert.ok(has([])); assert.ok(!has([FRIDGE_DOWN]));
});

test('a phone that drops in the middle and is back has the thermostat; one that stays away leaves it in the hall', () => {
  for (const back of [true, false]) {
    const t = kitchen(); t.ready(); t.tick(4);
    const alex = t.session('alex'), { socket } = alex;
    t.room.disconnect('p0'); assert.equal(t.inside.red.thermostat, 'floor');
    if (back) alex.socket = socket;
    for (let n = 0; t.chase() && n < 60 * HZ; n++) { const it = t.chase()!; for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === t.room.snapshot().tick) t.room.chaseAct('p0', { part: it.part, at: mark.at }); t.tick(); }
    if (back) { assert.equal(alex.carrying, 'thermostat'); assert.equal(t.inside.red.thermostat, 'carried'); }
    else assert.equal(t.inside.red.thermostat !== 'floor' || roomAt(t.inside.red.at!) === 'hall', true);
  }
});
test('behind a chained door too, and with the flat as it is furnished the stool it falls on is no seat any more', () => {
  // M-180: a chain on the kitchen's door does not keep it from coming: whoever has the fridge open is in there.
  const t = kitchen(); t.ready(); (t.inside.items as { chain?: object }).chain = { door: 'kitchen', until: 1e9 }; t.inside.closed.push('kitchen'); t.tick(); assert.equal(t.chase()?.id, 'fridge');
  assert.deepEqual(crushed([]), []); assert.ok(crushed([FRIDGE_DOWN]).some((id) => id.startsWith('kitchenStoolWest'))); assert.ok(takenSeats([], [FRIDGE_DOWN]).length);
});

test('both hands are free for the door while it lasts, though they hold the thermostat', () => {
  const t = kitchen(); t.ready(); t.tick(4);
  const state = t.room.snapshot(), alex = state.players.find((p) => p.character === 'alex')!;
  assert.equal(alex.carrying, 'thermostat');
  assert.equal(doing(alex, state).carry, false);
  assert.equal(doing(alex, { ...state, moment: undefined }).carry, true);
});
