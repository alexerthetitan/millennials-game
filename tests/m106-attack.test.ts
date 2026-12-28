// M-106: Bunica takes them by the throat, walks them backwards to the door, throws them out, and nobody is ever moved while they see.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Adverts } from '../server/granny.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, GRANNY_TIMES as T, HZ } from '../shared/constants.ts';
import { doors, roomAt, type Point } from '../shared/level/apartment.ts';
import { blocked, distanceTo } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { GRANNY } from '../shared/level/stairs.ts';
import { through } from './burst.ts';

type Session = { socket: string | null; character: string | null; pose: Point & { yaw: number }; ghost?: boolean; carrying?: string; items?: string[]; hidden?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { puzzle?: Adverts }; arrive(floor: number): void; closed: string[];
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; sebi: { coming: number; about: boolean; snapshot(): Point & { target?: string } }; players(): { character: string; held?: string; lives?: { now: number } }[] };
const leaf = doors.find((door) => door.id === 'living')!.box, FACE = 4.68;
/** Free corners of her room: the far one, by the sofa, behind her TV, by the door. */
const CORNERS = { far: { x: 11.6, z: 1.0 }, east: { x: 11.4, z: 4.0 }, tv: { x: 8.0, z: 1.2 }, door: { x: 7.95, z: 4.4 }, chair: { x: 9.6, z: 3.4 }, west: { x: 7.75, z: 3.0 } };

function setup(characters = ['alex', 'rada']) {
  const room = new Room('GRAN');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'GRAN'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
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
  const held = (c: string) => room.snapshot().players.find((p) => p.character === c)!.held;
  const put = (c: string, at: Point) => { session(c).pose = { ...at, yaw: 0 }; };
  const puzzle = () => inside.climb!.puzzle!;
  /** What the picture of `c` shows: black while they are put out in the dark. */
  const blind = (c: string) => { const o = tv().granny.out?.find((x) => x.who === c); return !!o?.dark && room.snapshot().tick - o.since >= T.dark[0] - 1; };
  const was = new Map<string, Point>();
  /** One tick, with everything that must hold in each. */
  const tick = () => {
    for (const c of characters) was.set(c, { ...session(c).pose });
    room.tick();
    const now = room.snapshot(), g = tv().granny;
    assert.equal(roomAt(g), 'living', 'she never leaves her room');
    if (now.closed.includes('living')) assert.ok(g.z + .15 < FACE, 'nothing of her in the shut door');
    for (const c of characters) {
      const s = session(c), a = was.get(c)!, far = Math.hypot(s.pose.x - a.x, s.pose.z - a.z), out = g.out?.find((o) => o.who === c);
      if (now.closed.includes('living')) assert.ok(s.ghost || roomAt(s.pose) !== 'living', 'nobody is shut in');
      // 3.5 m/s for who walks or is dragged; the throw is the throw.
      assert.ok(far <= (out && !out.dark ? .4 : .18) || blind(c), `${c} jumps ${far.toFixed(2)} m, ${g.act}`);
      if (g.grip?.who === c) assert.ok(!blocked(s.pose, now.closed), 'on free floor');
    }
  };
  const until = (so: () => boolean, most: number, each = () => {}) => {
    for (let i = 0; i < most; i++) { if (so()) return i; tick(); each(); }
    assert.fail('never came: ' + JSON.stringify(tv()));
  };
  const act = (a: string, most = 30 * HZ, each?: () => void) => until(() => tv().granny.act === a, most, each);
  const good = () => tv().tv === 'show' && tv().granny.act === 'sit' && !inside.closed.includes('living') && !tv().bolted && characters.every((c) => !held(c));
  return { room, inside, tokens, session, tv, held, put, puzzle, tick, until, act, good };
}
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

test('from every corner: held, walked backwards to the door, thrown into the hall, the door shuts, and it costs nothing', () => {
  for (const [name, at] of Object.entries(CORNERS)) {
    const t = setup();
    t.session('rada').items = ['ceai'];
    t.put('rada', at);
    const lives = JSON.stringify(t.inside.players().find((p) => p.character === 'rada')!.lives);
    assert.equal(t.puzzle().attack('rada' as never), true);
    t.act('hold');
    const from = t.tv().granny.since, out = t.tv().granny.grip!.out;
    assert.deepEqual([t.tv().granny.grip!.who, t.held('rada')], ['rada', 'granny']);
    assert.ok(out - from >= T.hold[0] && out - from <= T.hold[1], `${name}: ${out - from}`);
    t.act('throw', 6 * HZ, () => {
      // Their stick, their buttons: nothing.
      t.room.input('p1', { x: 1, z: 1, yaw: 2 });
      t.room.hide('p1', 'livingWardrobe');
      t.room.use('p1', { kind: 'item', slot: 0, yaw: 0 });
    });
    const g = t.tv().granny, rada = t.session('rada').pose;
    assert.equal(t.room.snapshot().tick, out);
    assert.ok(apart(rada, GRANNY.door.throw) < .5, `${name}: thrown from ${JSON.stringify(rada)}`);
    const gap = apart(g, rada), back = Math.cos(rada.yaw - Math.atan2(rada.x - g.x, rada.z - g.z));
    assert.ok(gap > .3 && gap < .7, `${name}: at arm's length ${gap}`);
    assert.ok(back > .9, name + ': face to face');
    assert.ok(rada.z > g.z, name + ': their back to the door');
    t.until(() => t.inside.closed.includes('living'), 3 * HZ);
    assert.ok(t.room.snapshot().tick - out <= 18, name + ': slammed at once');
    assert.ok(apart(t.session('rada').pose, GRANNY.door.land) < .1);
    assert.equal(t.held('rada'), 'granny', 'still on the floor');
    t.until(() => !t.held('rada'), 4 * HZ);
    assert.equal(roomAt(t.session('rada').pose), 'hall');
    assert.deepEqual([t.session('rada').items, t.session('rada').ghost], [['ceai'], undefined]);
    assert.equal(JSON.stringify(t.inside.players().find((p) => p.character === 'rada')!.lives), lives);
    t.until(t.good, 15 * HZ);
    assert.equal(t.room.snapshot().stairs!.mistake, undefined, 'nobody did anything wrong');
  }
});

test('attack() from outside: in her show the lamp fails first; not twice, not while she holds the door, not with Sebi there', () => {
  const t = setup();
  t.put('rada', CORNERS.chair);
  t.tick();
  assert.equal(t.puzzle().attack(), true);
  t.tick();
  assert.equal(t.tv().tv, 'warn');
  assert.equal(t.tv().granny.act, 'sit');
  const n = t.act('stand', T.warnTicks + 3);
  assert.ok(n >= T.warnTicks - 2, 'the whole warning');
  assert.equal(t.puzzle().attack(), false);
  t.until(() => !!t.tv().bolted, 20 * HZ);
  assert.equal(t.puzzle().attack(), false);
  t.until(t.good, 15 * HZ);
  assert.equal(t.puzzle().attack(), true);
  Object.defineProperty(t.inside.sebi, 'about', { get: () => true });
  for (let i = 0; i < 3 * HZ; i++) t.tick();
  assert.equal(t.tv().granny.act, 'sit');
  assert.equal(t.puzzle().attack(), false);
});

test('attack(who) takes that one first, whoever is nearer', () => {
  const t = setup(['alex', 'rada', 'marica']);
  t.put('rada', { x: 9.8, z: 3.4 });
  t.put('marica', CORNERS.tv);
  t.puzzle().attack('marica' as never);
  t.act('hold');
  assert.equal(t.tv().granny.grip!.who, 'marica');
});

test('two and four inside: one after the other, the others may run, nobody walks through them, the door shuts after the last', () => {
  for (const names of [['alex', 'rada'], ['alex', 'rada', 'marica', 'klax']]) {
    const t = setup(names), spots = [CORNERS.chair, CORNERS.tv, CORNERS.east, CORNERS.west];
    names.forEach((c, i) => t.put(c, spots[i]));
    t.puzzle().attack();
    let holds = 0, was = '', near = 9, slams = 0, shut = false;
    t.until(() => t.inside.closed.includes('living'), 60 * HZ, () => {
      const g = t.tv().granny;
      if (g.act === 'hold' && was !== 'hold') holds++;
      was = g.act;
      if (g.grip) for (const c of names) if (c !== g.grip.who && !t.held(c)) near = Math.min(near, apart(t.session(c).pose, g), apart(t.session(c).pose, t.session(g.grip.who).pose));
      // The last one runs at her all the time.
      const last = names.at(-1)!, p = t.session(last).pose;
      if (!t.held(last)) { const d = apart(p, g) || 1; t.room.input('p' + (names.length - 1), { x: (g.x - p.x) / d, z: (g.z - p.z) / d, yaw: 0 }); }
      const now = t.inside.closed.includes('living');
      if (now && !shut) slams++;
      shut = now;
    });
    assert.equal(slams, 1);
    assert.ok(holds >= 2, String(holds));
    assert.ok(near > .25, 'through her: ' + near);
    for (const c of names) assert.notEqual(roomAt(t.session(c).pose), 'living');
    for (const a of names) for (const b of names) if (a < b) assert.ok(apart(t.session(a).pose, t.session(b).pose) > .3, 'not on one spot');
    t.until(t.good, 20 * HZ);
  }
});

test('the chase clock stands still in a hold; when it runs out the picture goes black before anybody is moved', () => {
  const t = setup(['alex', 'rada', 'marica']);
  t.put('rada', CORNERS.chair);
  t.put('marica', CORNERS.tv);
  t.puzzle().attack('rada' as never);
  t.act('hold');
  const clock = () => (t.puzzle() as unknown as { chased: number }).chased, before = clock();
  t.act('throw');
  assert.equal(clock(), before);
  t.act('chase');
  (t.puzzle() as unknown as { chased: number }).chased = T.chaseTicks;
  t.tick();
  const out = t.tv().granny.out!.find((o) => o.who === 'marica')!;
  assert.equal(out.dark, true);
  assert.equal(roomAt(t.session('marica').pose), 'living');
  t.until(() => roomAt(t.session('marica').pose) === 'hall', T.dark[0] + 1);
  assert.equal(t.room.snapshot().tick - out.since, T.dark[0]);
  t.until(t.good, 30 * HZ);
});

test('somebody hidden: she does not see them, and they are put out in the dark before the door', () => {
  const t = setup(['alex', 'rada', 'marica']);
  t.put('rada', CORNERS.chair);
  t.put('marica', { x: 11.4, z: 3.4 });
  t.session('marica').hidden = 'livingWardrobe';
  t.puzzle().attack();
  t.act('hold');
  assert.equal(t.tv().granny.grip!.who, 'rada');
  t.until(() => t.inside.closed.includes('living'), 20 * HZ);
  assert.equal(t.session('marica').hidden, undefined);
  t.until(t.good, 20 * HZ);
});

test('a phone drops in the hold, in the air, on the floor: nobody stays held, and it ends well', () => {
  for (const [when, wait] of [['hold', 1], ['hold', 30], ['throw', 0], ['throw', 5], ['slam', 0], ['slam', 20]] as const) {
    const t = setup();
    t.put('rada', CORNERS.chair);
    t.puzzle().attack();
    t.act(when);
    for (let i = 0; i < wait; i++) t.tick();
    t.room.disconnect('p1');
    assert.equal(t.held('rada'), undefined, when);
    assert.notEqual(roomAt(t.session('rada').pose), 'living');
    assert.equal(t.tv().granny.grip, undefined);
    for (let i = 0; i < 10; i++) t.tick();
    assert.equal(t.room.join('p1', 'GRAN', t.tokens[1]).ok, true);
    assert.equal(t.held('rada'), undefined);
    t.until(t.good, 30 * HZ);
    assert.ok(distanceTo(t.session('rada').pose, leaf) > .1);
  }
});

test('Sebi comes up while she holds somebody: she lets go where they are and sits down; he does not take them out of her hands', () => {
  const t = setup();
  t.put('rada', CORNERS.far);
  t.puzzle().attack();
  t.act('hold');
  for (let i = 0; i < 30; i++) { t.tick(); assert.notEqual(t.inside.sebi.snapshot().target, 'rada'); }
  let at = { ...t.session('rada').pose }, last = '';
  // (His warning waits while she is up: whatever brings him anyway.)
  t.inside.sebi.coming = 201;
  for (let i = 0; i < 5; i++) t.tick();
  assert.equal(t.inside.sebi.about, false);
  Object.defineProperty(t.inside.sebi, 'about', { get: () => true });
  t.until(() => { const now = t.tv().granny.act; if (now === 'hold') { last = now; at = { ...t.session('rada').pose }; } return now !== 'hold'; }, 10 * HZ);
  assert.deepEqual([last, t.tv().granny.act], ['hold', 'back']);
  assert.equal(t.held('rada'), undefined);
  assert.ok(!blocked(t.session('rada').pose, t.inside.closed));
  assert.ok(apart(at, t.session('rada').pose) < .2);
});

test('everybody hears of it from the server alone: a phone that joins in the middle gets the same hold', () => {
  const t = setup();
  t.put('rada', CORNERS.far);
  t.puzzle().attack();
  t.act('hold');
  for (let i = 0; i < 20; i++) t.tick();
  t.room.disconnect('p0');
  assert.equal(t.room.join('p0', 'GRAN', t.tokens[0]).ok, true);
  const g = t.tv().granny;
  assert.equal(g.act, 'hold');
  assert.equal(t.room.snapshot().tick - g.since, 20);
  assert.ok(g.grip!.out > g.since);
});

test('somebody stands on the threshold, on the hall side: a step back, and the door shuts', () => {
  for (const z of [4.75, 4.8, 4.85, 4.9, 4.95]) {
    const t = setup();
    t.put('rada', CORNERS.chair);
    assert.equal(t.puzzle().attack('rada' as never), true);
    t.act('throw');
    t.put('alex', { x: 7.99, z });
    assert.equal(roomAt(t.session('alex').pose), 'hall');
    t.until(() => t.inside.closed.includes('living'), 3 * HZ);
    assert.equal(t.tv().bolted, true);
    t.until(t.good, 60 * HZ);
  }
});
