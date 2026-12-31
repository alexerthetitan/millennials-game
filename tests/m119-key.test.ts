// M-119: the key in her lap. The aerial keeps her show alive, her laughs give the key, the cabinet ends her evening, and Sebi and she never meet.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Adverts } from '../server/granny.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, AERIAL, EVENING, GRANNY_TIMES as T, HZ, KEY } from '../shared/constants.ts';
import { keyAt, laughing, possessed, torchLevel } from '../shared/granny/act.ts';
import { outlineState } from '../shared/highlight.ts';
import { asSeen, unseen } from '../shared/granny/attack.ts';
import { createStory, untold } from '../shared/granny/story.ts';
import { roomAt, type Point } from '../shared/level/apartment.ts';
import { AERIAL_ID, allTargets, atAerial, containerById, frontPoint } from '../shared/level/items.ts';
import { blocked, hideSpots } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { GRANNY, SEARCHED } from '../shared/level/stairs.ts';
import { through } from './burst.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; carrying?: string; hidden?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { puzzle?: Adverts; done?: number }; arrive(floor: number): void; closed: string[];
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { coming: number; about: boolean; state: string } };
const AT_AERIAL = { x: 9.75, z: 1.42 }, AT_STRING = { x: 9.95, z: 3.72 }, cabinet = frontPoint(containerById(SEARCHED)!), AT_CABINET = { x: cabinet.x - .3, z: cabinet.z - .45 };
const IN_ROOM = { x: 8.6, z: 3.4 };
const face = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

function setup(characters = ['alex', 'rada']) {
  const room = new Room('KEYS');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'KEYS'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).carrying = 'thermostat';
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session(characters[0]), false);
  through(room);
  inside.arrive(1);
  inside.arrive(2);
  inside.sebi.coming = 1e6;
  characters.forEach((c, i) => { session(c).pose = { x: 7.9 - .5 * i, z: 7, yaw: 0 }; });
  const tv = () => { const p = room.snapshot().stairs!.puzzle!; return p.kind === 'adverts' ? p : assert.fail(); };
  const put = (c: string, at: Point, to: Point = GRANNY) => { session(c).pose = { ...at, yaw: face(at, to) }; };
  let seq = 0;
  /** This tick `c` holds USE on `on` and looks this way. */
  const hold = (c: string, on: string, yaw: number, dial?: number) => room.input('p' + characters.indexOf(c), { x: 0, z: 0, yaw, seq: ++seq, hold: true, on, ...(dial === undefined ? {} : { dial }) });
  /** M-210: the finger so far down on the string. */
  const swipe = (c: string, at: number) => room.input('p' + characters.indexOf(c), { x: 0, z: 0, yaw: face(session(c).pose, GRANNY.string.arm), seq: ++seq, hold: true, on: 'string:key', pull: at });
  const free = (c: string) => room.input('p' + characters.indexOf(c), { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq });
  /** The dial stays on the station. */
  const tune = (c: string) => {
    const p = inside.climb!.puzzle as unknown as { best: number; angle: number };
    hold(c, 'aerial:' + AERIAL_ID, session(c).pose.yaw, p.best);
  };
  const pull = (c: string) => hold(c, 'string:key', face(session(c).pose, GRANNY.string.arm));
  const until = (so: () => boolean, most: number, each = () => {}) => {
    for (let i = 0; i < most; i++) { if (so()) return i; each(); room.tick(); }
    assert.fail('never came: ' + JSON.stringify(tv()));
  };
  const laughs = () => { const l = tv().laugh; return !!l && room.snapshot().tick - l.since < KEY.laughTicks; };
  /** Three steps in three laughs. */
  const fetch = (puller: string, tuner?: string) => until(() => tv().key.out !== undefined, 90 * HZ, () => { if (tuner) tune(tuner); if (laughs()) pull(puller); else free(puller); });
  const open = (c: string) => { put(c, AT_CABINET, cabinet); until(() => room.snapshot().stairs!.done !== undefined, 5 * HZ, () => hold(c, 'search:' + SEARCHED, face(AT_CABINET, cabinet))); };
  const mistakes = () => room.snapshot().stairs!.mistake?.n ?? 0;
  return { room, inside, tokens, session, tv, put, hold, free, tune, pull, swipe, until, laughs, fetch, open, mistakes };
}

test('the places: the dial from every side of the set, the string at her left, both reached on free floor', () => {
  const t = setup(), closed = t.inside.closed;
  for (const at of [AT_AERIAL, AT_STRING, AT_CABINET]) assert.ok(!blocked(at, closed), JSON.stringify(at));
  assert.ok(atAerial(AT_AERIAL) && atAerial({ x: 8.4, z: 1.9 }));
  assert.ok(atAerial({ x: GRANNY.set.x + .7 * Math.sin(GRANNY.set.yaw), z: GRANNY.set.z + .7 * Math.cos(GRANNY.set.yaw) }), 'and from the front, where everybody goes first');
  assert.ok(!atAerial(AT_STRING) && !atAerial(AT_CABINET));
  const scene = () => { const s = t.room.snapshot(); return { stairs: s.stairs, items: s.items, closed: s.closed }; };
  assert.equal(allTargets(AT_AERIAL, face(AT_AERIAL, GRANNY.set), scene())[0]?.kind, 'aerial');
  assert.equal(allTargets(AT_STRING, face(AT_STRING, GRANNY.string.arm), scene())[0]?.kind, 'string');
  assert.equal(allTargets(AT_CABINET, face(AT_CABINET, cabinet), scene())[0]?.kind, 'search');
});

test('two of them: one keeps the picture, the other gets the key in three laughs, and nothing goes wrong', () => {
  const t = setup();
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.put('rada', AT_STRING, GRANNY.string.arm);
  const pulls: number[] = [];
  t.until(() => t.tv().key.out !== undefined, 90 * HZ, () => {
    t.tune('alex');
    if (t.laughs()) t.pull('rada'); else t.free('rada');
    if (pulls.at(-1) !== t.tv().key.pull) pulls.push(t.tv().key.pull);
    if (pulls.length > 1) assert.ok(t.tv().signal > .85);
  });
  assert.deepEqual(pulls, [0, 1, 2]);
  assert.equal(t.tv().laugh!.n, 3, 'one step a laugh, however long they hold');
  assert.equal(t.tv().tv, 'show');
  assert.equal(t.mistakes(), 0);
  assert.equal(t.tv().glance, undefined);
});

test('alone: found once it stays for `stillTicks`, let go or not, then the picture goes, and she stops laughing; turned back it returns', () => {
  const t = setup(['alex']);
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.until(() => t.tv().signal > .97, 3 * HZ, () => t.tune('alex'));
  // In the hand it stays where they found it, however long.
  const dial = t.tv().aerial.angle;
  for (let i = 0; i < 40 * HZ; i++) { t.hold('alex', 'aerial:set', 0, dial); t.room.tick(); assert.ok(t.tv().signal > .97); }
  t.free('alex');
  const clear = t.until(() => t.tv().signal < .9, AERIAL.stillTicks + 20 * HZ);
  assert.ok(clear > AERIAL.stillTicks && clear < AERIAL.stillTicks + 4 * HZ, String(clear / HZ));
  t.until(() => t.tv().signal < .55, 10 * HZ);
  let n = t.tv().laugh!.n;
  const poor = () => { if (t.tv().laugh!.n !== n) { n = t.tv().laugh!.n; assert.ok(t.tv().signal > KEY.picture - .02, 'no laugh at snow'); } };
  for (let i = 0; i < HZ; i++) { t.room.tick(); poor(); }
  t.until(() => t.tv().signal > .9, 5 * HZ, () => { poor(); t.tune('alex'); });
  assert.equal(t.tv().tv, 'show');
  // One walk to the string and back is enough for a step.
  t.put('alex', AT_STRING, GRANNY.string.arm);
  t.until(() => t.tv().key.pull === 1, 12 * HZ, () => { if (t.laughs()) t.pull('alex'); else t.free('alex'); });
});

test('M-208: from wherever the dial stands every turn says warmer or colder, and a sixth of its way is good enough', () => {
  for (let round = 0; round < 40; round++) {
    const she = new Adverts(0) as any, off = Math.abs(she.angle - she.best);
    assert.ok(off >= AERIAL.start[0] && off <= AERIAL.start[1] && Math.abs(she.best) <= .9);
    assert.ok(she.signal > .1 && she.signal < AERIAL.dead, String(she.signal));
    const at = (angle: number) => { she.angle = angle; return she.clarity() as number; }, way = Math.sign(she.best - she.angle), from = she.angle;
    for (let d = 0; d + .05 < off - AERIAL.clear; d += .05) assert.ok(at(from + way * (d + .05)) > at(from + way * d) + .02, 'warmer with every notch');
    let good = 0;
    for (let a = -1; a <= 1; a += .01) if (at(a) >= KEY.picture) good += .005;
    assert.ok(good > .16, 'share of the dial at which she laughs: ' + good);
  }
});

test('M-208: no adverts while somebody has the dial, however badly it goes; the first time 45 s without, later 15 s', () => {
  const t = setup(['alex']);
  t.put('alex', AT_AERIAL, GRANNY.set);
  const bad = t.tv().aerial.angle;
  for (let i = 0; i < 120 * HZ; i++) { t.hold('alex', 'aerial:set', 0, bad); t.room.tick(); assert.equal(t.tv().tv, 'show'); }
  t.free('alex');
  const first = t.until(() => t.tv().tv === 'warn', 60 * HZ);
  assert.ok(first > 44 * HZ && first < 47 * HZ, String(first / HZ));
  t.until(() => t.tv().tv === 'show', 10 * HZ);
  t.until(() => t.tv().signal > .97, 3 * HZ, () => t.tune('alex'));
  t.free('alex');
  const later = t.until(() => t.tv().tv === 'warn', AERIAL.stillTicks + 40 * HZ);
  assert.ok(later > AERIAL.stillTicks + 16 * HZ && later < AERIAL.stillTicks + 25 * HZ, String(later / HZ));
});

test('M-208: two in the room: the station wanders off slowly under the hand, and a small turn brings it back', () => {
  const t = setup();
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.put('rada', AT_STRING, GRANNY.string.arm);
  t.until(() => t.tv().signal > .97, 3 * HZ, () => t.tune('alex'));
  const dial = t.tv().aerial.angle, keep = () => t.hold('alex', 'aerial:set', 0, dial);
  const gone = t.until(() => t.tv().signal < .9, 60 * HZ, keep);
  assert.ok(gone > 9 * HZ, String(gone / HZ));
  // Lost, it waits there for them.
  for (let i = 0; i < 20 * HZ; i++) { keep(); t.room.tick(); }
  assert.ok(t.tv().signal > .6 && t.tv().signal < KEY.picture);
  t.until(() => t.tv().signal > .97, 2 * HZ, () => t.tune('alex'));
});

test('M-208: let go of anywhere on the dial the picture is really gone in the end, never stuck halfway', () => {
  for (let round = 0; round < 60; round++) for (const signal of [.76, .85, .97]) {
    const she = new Adverts(0) as any, way = Math.sign(she.best - she.angle);
    while (she.clarity() < signal) she.angle += way * .005;
    she.still = 0;
    for (let i = 0; i < 90 * HZ; i++) she.drift(i, false);
    assert.ok(she.signal < AERIAL.dead, `let go at ${signal}, ${she.angle}: ${she.signal}`);
  }
});

test('M-208: two in the room: let go of for a moment and taken again, the station still wanders', () => {
  const t = setup();
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.put('rada', AT_STRING, GRANNY.string.arm);
  t.until(() => t.tv().signal > .97, 3 * HZ, () => t.tune('alex'));
  const dial = t.tv().aerial.angle, keep = () => t.hold('alex', 'aerial:set', 0, dial);
  for (let i = 0; i < 9 * HZ; i++) { keep(); t.room.tick(); }
  t.free('alex');
  for (let i = 0; i < 4; i++) t.room.tick();
  t.until(() => t.tv().signal < .9, 60 * HZ, keep);
});

test('the picture dies: the dark, no mistake while nobody moves, and her show returns poor, with time to get back', () => {
  const t = setup();
  t.put('rada', AT_STRING);
  t.until(() => t.tv().tv === 'warn', 60 * HZ);
  t.until(() => t.tv().tv === 'show', 10 * HZ);
  assert.equal(t.mistakes(), 0);
  assert.ok(t.tv().signal > .3 && t.tv().signal < KEY.picture);
  assert.ok(t.until(() => t.tv().tv === 'warn', 60 * HZ) > 12 * HZ);
});

test('pulled while she is quiet: her head turns to them; the second time she gets up, a mistake; what is out stays out', () => {
  const t = setup();
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.put('rada', AT_STRING, GRANNY.string.arm);
  const quiet = () => t.until(() => !t.laughs() && t.room.snapshot().tick - (t.tv().laugh?.since ?? -1e6) === KEY.laughTicks + KEY.lateTicks + 2, 60 * HZ, () => { t.tune('alex'); t.free('rada'); });
  t.until(() => t.tv().key.pull === 1, 20 * HZ, () => { t.tune('alex'); if (t.laughs()) t.pull('rada'); else t.free('rada'); });
  quiet();
  // A tap is nothing.
  for (let i = 0; i < 3; i++) { t.tune('alex'); t.pull('rada'); t.room.tick(); }
  for (let i = 0; i < 3; i++) { t.tune('alex'); t.free('rada'); t.room.tick(); }
  assert.equal(t.tv().glance, undefined);
  quiet();
  t.until(() => !!t.tv().glance, 2 * HZ, () => { t.tune('alex'); t.pull('rada'); });
  assert.ok(t.tv().glance!.look > 1, 'to her left, where they stand');
  assert.equal(t.tv().tv, 'show');
  // They do not let go: nothing more comes of it.
  for (let i = 0; i < 1.5 * HZ; i++) { t.tune('alex'); t.pull('rada'); t.room.tick(); }
  assert.equal(t.tv().tv, 'show');
  quiet();
  t.until(() => t.tv().tv === 'warn', 2 * HZ, () => { t.tune('alex'); t.pull('rada'); });
  t.until(() => t.tv().granny.act === 'hold', 15 * HZ);
  assert.equal(t.tv().granny.grip!.who, 'rada', 'she takes who woke her');
  assert.equal(t.mistakes(), 1);
  t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show', 60 * HZ);
  assert.equal(t.tv().key.pull, 1);
});

test('the dial goes where it is turned, to its ends and no further; one hand at a time; nothing else is taken for a number', () => {
  const t = setup();
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.put('rada', { x: 8.4, z: 1.5 }, GRANNY.set);
  t.hold('alex', 'aerial:set', 0, 1); t.room.tick();
  assert.deepEqual([t.tv().aerial.by, t.tv().aerial.angle], ['alex', 1]);
  t.hold('alex', 'aerial:set', 2, .4); t.room.tick();
  assert.equal(t.tv().aerial.angle, .4);
  for (const odd of [1.2, NaN, Infinity, '1' as unknown as number]) { t.hold('alex', 'aerial:set', 0, odd); t.room.tick(); assert.equal(t.tv().aerial.angle, .4); }
  t.hold('rada', 'aerial:set', 0, -1);
  t.hold('alex', 'aerial:set', 0, .4);
  t.room.tick();
  assert.deepEqual([t.tv().aerial.by, t.tv().aerial.angle], ['alex', .4]);
  for (let i = 0; i < 3; i++) { t.free('alex'); t.hold('rada', 'aerial:set', 0, .3); t.room.tick(); }
  assert.deepEqual([t.tv().aerial.by, t.tv().aerial.angle], ['rada', .3]);
});

test('the end: the TV goes off, she leaves her chair in the dark, out of view, comes for them, and sits down again for good', () => {
  for (const who of [['alex', 'rada'], ['alex']]) {
    const t = setup(who), puller = who.at(-1)!;
    (t.inside.climb!.puzzle as unknown as { key: number }).key = 0;
    if (who[1]) t.put('alex', AT_AERIAL, GRANNY.set);
    t.open(puller);
    const off = t.until(() => t.tv().tv === 'off', 10 * HZ);
    assert.ok(Math.abs(off - EVENING.waitTicks) <= 2, String(off));
    t.until(() => t.tv().granny.act === 'lurk', HZ);
    const g = t.tv().granny;
    assert.ok(!blocked(g, t.inside.closed) && roomAt(g) === 'living');
    for (const c of who) {
      const at = t.session(c).pose;
      assert.ok(Math.hypot(at.x - g.x, at.z - g.z) >= 1.1, 'not on top of them');
      assert.ok(Math.abs(Math.atan2(Math.sin(face(at, g) - at.yaw), Math.cos(face(at, g) - at.yaw))) > .8, 'not before their eyes');
    }
    const seconds = t.until(() => t.tv().granny.act === 'hold', 6 * HZ);
    assert.ok(seconds >= EVENING.lurk[0] - 1);
    t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show', 60 * HZ);
    assert.equal(t.mistakes(), 0);
    // Nothing more, whoever comes back in.
    t.until(() => !t.inside.closed.includes('living'), 10 * HZ);
    t.put(puller, AT_CABINET);
    for (let i = 0; i < 40 * HZ; i++) { t.room.tick(); assert.equal(t.tv().tv, 'show'); }
    assert.equal(t.tv().signal, 1);
  }
});

test('nobody stays to see it: her evening waits, and does not end behind an empty door', () => {
  const t = setup();
  (t.inside.climb!.puzzle as unknown as { key: number }).key = 0;
  t.open('rada');
  t.put('rada', { x: 7.9, z: 7 });
  for (let i = 0; i < 30 * HZ; i++) t.room.tick();
  assert.equal(t.tv().tv, 'show');
  t.put('rada', AT_CABINET);
  t.until(() => t.tv().tv === 'off', 5 * HZ);
  // Nobody left in there (a phone that dropped): the door opens again.
  t.put('rada', { x: 7.9, z: 7 });
  t.room.tick();
  assert.ok(!t.inside.closed.includes('living') && !t.tv().bolted);
  t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show', 30 * HZ);
});

test('one of those in the room is caught for certain: whoever runs for the door, round the table, or for the wardrobe', () => {
  const spots = [AT_CABINET, AT_STRING, AT_AERIAL, IN_ROOM, { x: 7.95, z: 3.6 }, { x: 7.95, z: 4.0 }, { x: 11.3, z: 1.2 }];
  for (const from of spots) for (const way of ['door', 'away', 'still', 'wardrobe']) {
    const t = setup(['alex', 'rada']), where = JSON.stringify({ from, way });
    (t.inside.climb!.puzzle as unknown as { key: number }).key = 0;
    t.open('rada');
    t.put('rada', from);
    const run = () => {
      const at = t.session('rada').pose, g = t.tv().granny;
      if (way === 'still' || t.session('rada').hidden) return;
      let best = { x: 0, z: 0 }, most = -Infinity;
      for (let a = 0; a < 16; a++) {
        const x = Math.sin(a * Math.PI / 8), z = Math.cos(a * Math.PI / 8), to = { x: at.x + x * .3, z: at.z + z * .3 };
        if (blocked(to, t.inside.closed)) continue;
        const good = way === 'away' && g.act !== 'sit' ? Math.hypot(to.x - g.x, to.z - g.z) : -Math.hypot(to.x - 7.9, to.z - 5);
        if (good > most) { most = good; best = { x, z }; }
      }
      t.room.input('p1', { ...best, yaw: at.yaw });
      if (way === 'door') t.room.interact('p1', 'door', 'living');
      if (way === 'wardrobe') for (const nook of hideSpots) t.room.hide('p1', nook.id);
    };
    t.until(() => t.tv().tv === 'off', 6 * HZ);
    assert.ok(t.inside.closed.includes('living') && t.tv().bolted, where);
    const ticks = t.until(() => t.tv().granny.act === 'hold', 20 * HZ, run);
    assert.equal(t.tv().granny.grip?.who, 'rada', where);
    assert.ok(ticks < 10 * HZ, where + ' ' + ticks);
    // Shut until she throws them out; in the end the way is free.
    assert.ok(t.tv().bolted);
    t.until(() => t.tv().granny.act === 'throw', 6 * HZ);
    assert.ok(!t.inside.closed.includes('living'), where);
    t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show', 60 * HZ);
    t.until(() => !t.inside.closed.includes('living') || !t.tv().bolted, 10 * HZ);
    assert.equal(t.mistakes(), 0);
  }
});

/** The cabinet is open and the TV off, with everybody at these places. */
const ending = (places: Record<string, Point>) => {
  const t = setup(Object.keys(places));
  (t.inside.climb!.puzzle as unknown as { key: number }).key = 0;
  t.open(Object.keys(places)[0]);
  for (const [who, at] of Object.entries(places)) t.put(who, at);
  t.until(() => t.tv().tv === 'off', 6 * HZ);
  return t;
};

test('everybody in the room is taken in the same tick and thrown in the same tick, each lands on a place of their own; one by chance is the one the TV shows', () => {
  const shown = new Set<string>(), all = ['alex', 'rada', 'marica', 'klax'];
  for (let round = 0; round < 24; round++) {
    const t = ending({ alex: AT_CABINET, rada: AT_AERIAL, marica: IN_ROOM, klax: { x: 7.95, z: 6.5 } });
    t.until(() => t.tv().granny.act === 'hold', 6 * HZ);
    const g = t.tv().granny, state = t.room.snapshot();
    assert.deepEqual(g.each!.map((h) => h.who).sort(), ['alex', 'marica', 'rada']);
    shown.add(g.grip!.who);
    for (const h of g.each!) {
      const at = t.session(h.who).pose, seen = asSeen(state, h.who).stairs!.puzzle!;
      const d = Math.hypot(h.x - at.x, h.z - at.z);
      assert.ok(d > .3 && d < .95 && !blocked(h, t.inside.closed) && roomAt(h) === 'living', JSON.stringify([h, at]));
      assert.ok(seen.kind === 'adverts' && seen.granny.grip!.who === h.who && seen.granny.x === h.x && seen.granny.z === h.z);
      assert.equal(state.players.find((p) => p.character === h.who)!.held, 'granny');
      assert.deepEqual([...unseen(asSeen(state, h.who), h.who)].sort(), g.each!.map((o) => o.who).filter((o) => o !== h.who).sort());
    }
    // Whoever is not in there has the TV's one.
    assert.equal(asSeen(state, 'klax'), state);
    assert.equal(unseen(state, undefined, true).length, 2);
    let last = 0;
    t.until(() => t.tv().granny.act === 'throw', 6 * HZ, () => {
      for (const h of t.tv().granny.each ?? []) assert.ok(!blocked(h, t.inside.closed.filter((id) => id !== 'living')), JSON.stringify(h));
      last++;
    });
    assert.ok(last <= T.hold[1] + 2);
    const out = t.tv().granny.out!;
    assert.equal(new Set(out.map((o) => o.since)).size, 1);
    assert.equal(out.at(-1)!.who, g.grip!.who);
    assert.deepEqual(out.map((o) => o.aside), [true, true, false]);
    const thrown = asSeen(t.room.snapshot(), out[0].who).stairs!.puzzle!;
    assert.ok(thrown.kind === 'adverts' && thrown.granny.out!.at(-1)!.who === out[0].who);
    for (let i = 0; i < T.flyTicks + 1; i++) t.room.tick();
    const lie = all.map((c) => t.session(c).pose);
    lie.forEach((a, i) => { assert.equal(roomAt(a), 'hall'); lie.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= .35, JSON.stringify(lie))); });
    t.until(() => t.inside.closed.includes('living'), 2 * HZ);
    t.until(() => !t.tv().granny.out, 5 * HZ);
    assert.equal(t.mistakes(), 0);
    assert.deepEqual(unseen(t.room.snapshot(), undefined, true), []);
  }
  assert.equal(shown.size, 3, [...shown].join());
});

test('in her hands a phone drops, or Sebi comes: the others are still thrown out; he frees them all', () => {
  for (const which of ['shown', 'other', 'both']) {
    const t = ending({ alex: AT_CABINET, rada: AT_AERIAL });
    t.until(() => t.tv().granny.act === 'hold', 6 * HZ);
    for (let i = 0; i < 20; i++) t.room.tick();
    const first = t.tv().granny.grip!.who, drops = ['alex', 'rada'].filter((c) => which === 'both' || (c === first) === (which === 'shown'));
    for (const c of drops) t.room.disconnect('p' + ['alex', 'rada'].indexOf(c));
    t.room.tick();
    if (which !== 'both') assert.equal(t.tv().granny.grip!.who, ['alex', 'rada'].find((c) => !drops.includes(c)));
    t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show', 60 * HZ);
    t.until(() => !t.tv().bolted, 10 * HZ);
    assert.ok(!t.inside.closed.includes('living') || which === 'both');
  }
  const s = ending({ alex: AT_CABINET, rada: AT_AERIAL });
  s.until(() => s.tv().granny.act === 'hold', 6 * HZ);
  Object.defineProperty(s.inside.sebi, 'about', { get: () => true, configurable: true });
  s.room.tick(); s.room.tick();
  assert.ok(!s.tv().granny.grip && !s.tv().granny.each && !s.tv().bolted && !s.inside.closed.includes('living'));
  for (const c of ['alex', 'rada']) assert.ok(!s.room.snapshot().players.find((p) => p.character === c)!.held);
});

test('who comes out of hiding while she has the others is not locked in, also if those phones drop', () => {
  const t = ending({ alex: AT_CABINET, rada: { x: 10.9, z: 1.3 } });
  const rada = [...t.inside.sessions.values()].find((s) => s.character === 'rada')!;
  rada.hidden = 'livingWardrobe';
  t.until(() => t.tv().granny.act === 'hold', 6 * HZ);
  assert.deepEqual(t.tv().granny.each?.map((h) => h.who), ['alex']);
  for (let i = 0; i < 10; i++) t.room.tick();
  t.room.hide('p1', null);
  for (let i = 0; i < 5; i++) t.room.tick();
  t.room.disconnect('p0');
  t.until(() => !t.tv().bolted && !t.inside.closed.includes('living'), 2 * HZ);
  assert.equal(roomAt(rada.pose), 'living');
});

test('the TV tells it as a scene: from the dead set to the shut door, from inside her room, then its cameras are back', () => {
  const t = ending({ alex: AT_CABINET, rada: { x: 7.95, z: 4.0 } }), story = createStory(), cuts: string[] = [];
  let shut = 0;
  t.until(() => !story(t.room.snapshot()), 30 * HZ, () => {
    const shot = story(t.room.snapshot())!;
    if (cuts.at(-1) !== shot.key) cuts.push(shot.key);
    assert.equal(roomAt(shot), 'living', JSON.stringify(shot));
    if (t.tv().granny.act === 'slam' && t.inside.closed.includes('living')) shut++;
  });
  assert.deepEqual(cuts, ['dark', 'throat', 'door']);
  assert.ok(shut > HZ);
  assert.equal(createStory()(setup().room.snapshot()), undefined);
});

test('M-194: woken in the middle of her evening the TV has the scene too, of the one she has, from the grab to the shut door; before it and for the next one\'s chase the cameras', () => {
  for (const all of [['alex'], ['alex', 'rada']]) {
    const t = setup(all), story = createStory(), cuts: string[] = [];
    t.put('alex', IN_ROOM);
    if (all[1]) t.put('rada', { x: 10.9, z: 1.3 });
    t.until(() => t.tv().tv === 'show' && !t.tv().granny.grip, HZ);
    assert.ok((t.inside.climb!.puzzle as unknown as { attack(who: string): boolean }).attack('alex'));
    let held = 0;
    t.until(() => t.tv().granny.act === 'back', 60 * HZ, () => {
      const state = t.room.snapshot(), g = t.tv().granny, shot = story(state);
      assert.equal(g.each, undefined);
      if (g.act === 'stand' || g.act === 'chase') { assert.equal(shot, undefined, g.act); assert.deepEqual(untold(state), []); return; }
      if (g.act !== 'hold' && g.act !== 'throw') return;
      assert.ok(shot, g.act);
      held++;
      assert.equal(roomAt(shot), 'living', JSON.stringify(shot));
      assert.deepEqual(untold(state), all.filter((c) => c !== (g.grip?.who ?? g.out!.at(-1)!.who)));
      if (cuts.at(-1) !== shot.key) cuts.push(shot.key);
    });
    assert.ok(held > 2 * HZ && cuts[0] === 'throat' && cuts.includes('door'), cuts.join());
    t.until(() => t.tv().granny.act === 'sit', 20 * HZ);
    assert.equal(story(t.room.snapshot()), undefined);
  }
});

test('everybody hidden, or somebody in the doorway: she goes on watching until she can have one', () => {
  const t = setup();
  (t.inside.climb!.puzzle as unknown as { key: number }).key = 0;
  t.open('rada');
  t.put('rada', { x: 7.95, z: 4.62 });
  for (let i = 0; i < 6 * HZ; i++) t.room.tick();
  assert.equal(t.tv().tv, 'show');
  t.put('rada', AT_CABINET);
  t.session('rada').hidden = 'livingWardrobe';
  for (let i = 0; i < 6 * HZ; i++) t.room.tick();
  assert.equal(t.tv().tv, 'show');
  t.session('rada').hidden = undefined;
  t.until(() => t.tv().tv === 'off', HZ);
});

test('Sebi and she: he does not set out from the moment the TV goes off; while he is about nothing moves on, and she stays down', () => {
  const t = setup();
  (t.inside.climb!.puzzle as unknown as { key: number }).key = 0;
  t.open('rada');
  t.until(() => t.tv().tv === 'off', 10 * HZ);
  t.inside.sebi.coming = 1;
  t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show' && !t.tv().bolted, 90 * HZ, () => assert.ok(!t.inside.sebi.about, t.tv().granny.act));

  const s = setup();
  s.put('alex', AT_AERIAL, GRANNY.set);
  s.put('rada', AT_STRING, GRANNY.string.arm);
  s.until(() => s.laughs(), 5 * HZ, () => s.tune('alex'));
  Object.defineProperty(s.inside.sebi, 'about', { get: () => true, configurable: true });
  s.room.tick();
  const { laugh, signal } = s.tv();
  for (let i = 0; i < 40 * HZ; i++) { s.pull('rada'); s.room.tick(); }
  assert.deepEqual([s.tv().laugh, s.tv().signal, s.tv().tv, s.tv().glance, s.tv().granny.act], [laugh, signal, 'show', undefined, 'sit']);

  // The cabinet is open and he is there: the end waits for him to go.
  const e = setup();
  (e.inside.climb!.puzzle as unknown as { key: number }).key = 0;
  e.open('rada');
  let about = true;
  Object.defineProperty(e.inside.sebi, 'about', { get: () => about, configurable: true });
  for (let i = 0; i < 20 * HZ; i++) e.room.tick();
  assert.equal(e.tv().tv, 'show');
  about = false;
  e.until(() => e.tv().granny.act === 'lurk', 8 * HZ);
  about = true;
  e.until(() => e.tv().granny.act === 'back', 2 * HZ);
  e.until(() => e.tv().granny.act === 'sit' && e.tv().tv === 'show', 20 * HZ, () => assert.ok(!['chase', 'hold'].includes(e.tv().granny.act)));
});

test('the aerial is not lost to a gap in the net, turned away as they are; the second hand has it as soon as the first lets go', () => {
  const t = setup();
  t.put('alex', AT_AERIAL, GRANNY.set);
  t.put('rada', { x: 8.4, z: 1.5 }, GRANNY.set);
  const away = t.session('alex').pose.yaw + 1.5, other = t.session('rada').pose.yaw + 1.5;
  t.hold('alex', 'aerial:set', away - 1.5); t.room.tick();
  t.hold('alex', 'aerial:set', away); t.room.tick();
  t.free('alex');
  for (let i = 0; i < 6; i++) t.room.tick();
  assert.equal(t.tv().aerial.by, undefined);
  for (let i = 0; i < 3; i++) { t.hold('alex', 'aerial:set', away); t.hold('rada', 'aerial:set', other); t.room.tick(); }
  assert.equal(t.tv().aerial.by, 'alex');
  for (let i = 0; i < 4; i++) { t.free('alex'); t.hold('rada', 'aerial:set', other); t.room.tick(); }
  assert.equal(t.tv().aerial.by, 'rada');
});

test('Sebi sets out in her adverts: whoever moves then does not wake her', () => {
  const t = setup();
  t.put('rada', IN_ROOM);
  t.until(() => t.tv().tv === 'adverts', 60 * HZ);
  Object.defineProperty(t.inside.sebi, 'about', { get: () => true, configurable: true });
  let k = 0;
  t.until(() => t.tv().tv === 'show', 8 * HZ, () => { t.room.input('p1', { x: k++ % 2 ? .3 : -.3, z: 0, yaw: 0 }); assert.equal(t.tv().granny.act, 'sit'); });
  assert.equal(t.mistakes(), 0);
});

test('a phone drops with the aerial, with the string, in the last dark: the others go on', () => {
  for (const when of ['aerial', 'string', 'lurk']) {
    const t = setup();
    t.put('alex', AT_CABINET, cabinet);
    t.put('rada', when === 'string' ? AT_STRING : AT_AERIAL, GRANNY);
    if (when === 'lurk') { (t.inside.climb!.puzzle as unknown as { key: number }).key = 0; t.open('alex'); t.until(() => t.tv().granny.act === 'lurk', 12 * HZ); } else for (let i = 0; i < 5; i++) { if (when === 'aerial') t.tune('rada'); else t.pull('rada'); t.room.tick(); }
    t.room.disconnect('p1');
    for (let i = 0; i < 5; i++) t.room.tick();
    assert.equal(t.tv().aerial.by, undefined);
    assert.equal(t.room.join('p1', 'KEYS', t.tokens[1]).ok, true);
    t.until(() => t.tv().granny.act === 'sit' && t.tv().tv === 'show', 60 * HZ);
  }
});

test('the picture: she laughs only when the server says so, nobody sees her leave, the key goes one way', () => {
  const t = setup(), p = t.tv(), at = (o: object) => ({ ...p, ...o }) as typeof p;
  assert.equal(laughing(at({ laugh: { since: 100, n: 1 } }), 100 / HZ + 1), 1);
  assert.equal(laughing(at({ laugh: { since: 100, n: 1 } }), (100 + KEY.laughTicks) / HZ), 0);
  assert.equal(laughing(p, 5), 0);
  const off = at({ tv: 'off', since: 0 });
  for (const calm of [false, true]) { assert.ok(torchLevel(off, EVENING.moveTicks / HZ, calm) < .01); assert.ok(torchLevel(off, 2, calm) === 1); }
  assert.ok(!possessed(off, .1) && possessed(off, EVENING.moveTicks / HZ));
  let last = -1;
  for (const key of [{ pull: 0 }, { pull: 1 }, { pull: 2 }, { pull: 3, out: 0 }]) for (const s of [0, .3, .6, 1]) { const now = keyAt(at({ key }), s); assert.ok(now >= last); last = now; }
  assert.equal(last, 1);
  assert.ok(T.advertTicks > 0);
});

test('M-210: the string shows by itself when it gives: green and coming with the hand while she laughs, grey and tight when she does not', () => {
  const t = setup(['alex']), way = () => { const s = t.room.snapshot(); return keyAt(t.tv(), s.tick / HZ); };
  const colour = () => outlineState('string', 'key', t.room.snapshot());
  t.until(() => t.tv().signal > .97, 9 * HZ, () => { t.put('alex', AT_AERIAL, GRANNY.set); t.tune('alex'); });
  t.free('alex');
  t.put('alex', AT_STRING, GRANNY.string.arm);
  t.until(() => t.laughs(), 9 * HZ);
  assert.equal(colour(), 'on');
  let last = way(), moved = 0;
  t.until(() => t.tv().key.pull === 1, 2 * HZ, () => { t.pull('alex'); const now = way(); assert.ok(now >= last && now - last < .03, 'no jump'); if (now > last) moved++; last = now; assert.equal(t.tv().key.tight, undefined); });
  assert.ok(moved > 8, 'it comes bit by bit: ' + moved);
  t.free('alex');
  t.until(() => !t.laughs(), 4 * HZ);
  for (let i = 0; i < .6 * HZ; i++) t.room.tick();
  assert.equal(colour(), 'shut');
  const stood = way();
  t.pull('alex'); t.room.tick(); t.pull('alex'); t.room.tick();
  assert.equal(t.tv().key.tight, true);
  assert.equal(way(), stood);
  t.free('alex'); t.room.tick(); t.room.tick();
  assert.equal(t.tv().key.tight, undefined);
});

test('M-210: the string comes with the finger, down and up; a finger that only waits on it wakes nobody', () => {
  const t = setup(['alex']), key = () => t.tv().key;
  t.put('alex', AT_AERIAL); t.until(() => t.tv().signal > .95, 6 * HZ, () => t.tune('alex'));
  t.put('alex', AT_STRING, GRANNY.string.arm);
  t.until(() => t.laughs(), 12 * HZ, () => t.swipe('alex', .1));
  assert.equal(t.tv().glance, undefined, 'resting on it through her quiet');
  for (let i = 0; i < 8; i++) { t.swipe('alex', .5); t.room.tick(); }
  const half = key().tug!; assert.ok(half > .4 && half < .7, String(half));
  for (let i = 0; i < 3; i++) { t.swipe('alex', .3); t.room.tick(); }
  assert.ok(key().tug! < half, 'back up with it');
  t.until(() => key().pull === 1, .6 * HZ, () => t.swipe('alex', 1));
  // One a laugh; the next needs the finger back at the top, but not off the glass.
  t.until(() => !t.laughs(), 4 * HZ, () => t.swipe('alex', 0));
  assert.equal(key().pull, 1);
  t.until(() => t.laughs(), 12 * HZ, () => t.swipe('alex', 0));
  t.until(() => key().pull === 2, 1 * HZ, () => t.swipe('alex', 1));
  // Begun while she laughed and still held long after: nobody's mistake, and nothing more comes of it.
  t.until(() => !t.laughs(), 4 * HZ, () => t.free('alex')); t.until(() => t.laughs(), 12 * HZ, () => t.free('alex'));
  t.until(() => !t.laughs(), 4 * HZ, () => t.swipe('alex', .7));
  for (let i = 0; i < 2 * HZ && !t.laughs(); i++) { t.swipe('alex', .7); t.room.tick(); }
  assert.deepEqual([t.tv().glance, key().pull], [undefined, 2]);
  // Pulled for good while she is quiet.
  t.until(() => !t.laughs(), 4 * HZ, () => t.free('alex'));
  for (let i = 0; i < KEY.lateTicks; i++) { t.free('alex'); t.room.tick(); }
  assert.equal(t.tv().glance, undefined);
  // Quick as it was: three ticks of it (a flick, client/play.ts).
  for (let i = 0; i < 3; i++) { t.swipe('alex', 1); t.room.tick(); }
  assert.ok(t.tv().glance);
});

test('M-210: the string is taken wherever one looks at it, the cabinet where one looks past it', () => {
  const t = setup(['alex']), { lap, arm, lock } = GRANNY.string, s = t.room.snapshot(), scene = { stairs: s.stairs, items: s.items, closed: s.closed };
  const first = (from: Point, to: Point) => { assert.ok(!blocked(from, t.inside.closed), JSON.stringify(from)); return allTargets(from, face(from, to), scene)[0]?.kind; };
  const middle = { x: (arm.x + lock.x) / 2, z: (arm.z + lock.z) / 2 };
  assert.equal(first({ x: 9.4, z: 3.75 }, middle), 'string', 'in the middle of its way');
  assert.equal(first({ x: 9.3, z: 3.2 }, arm), 'string');
  assert.equal(first({ x: 9.65, z: 2.75 }, lap), 'string', 'from in front of her');
  assert.equal(first(AT_CABINET, cabinet), 'search');
});

test('on the way up, before her evening is there, the tricks of the dark open nothing that is shut, on any floor', () => {
  for (const floor of [1, 2, 3]) {
    const t = setup(), inside = t.inside as unknown as { climb: { puzzle?: Adverts }; closed: string[]; clothes: unknown[]; changes(): void; director: { waiting: boolean; nextAt: number; log: { kind: string }[] } };
    if (floor !== 2) t.inside.arrive(floor);
    inside.climb.puzzle = undefined;
    for (const c of ['alex', 'rada']) t.session(c).pose = { x: 13, z: 12, yaw: 0 };
    const shut = [...inside.closed].sort();
    if (floor === 2) assert.ok(shut.includes(GRANNY.id) && shut.includes(GRANNY.set.id) && !shut.includes('living'), 'her chair and her set, her door open');
    let done = 0;
    for (let i = 0; i < 60; i++) {
      inside.clothes = [];
      Object.assign(inside.director, { waiting: false, nextAt: 0 });
      const before = inside.director.log.length;
      inside.changes();
      done += inside.director.log.length - before;
    }
    assert.ok(done > 30, 'the tricks did run on floor ' + floor + ': ' + done);
    assert.deepEqual([...inside.closed].sort(), shut, 'floor ' + floor);
  }
});
