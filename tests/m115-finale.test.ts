// M-115a: the thermostat hangs at home, the flat heats by itself to 20 °C, Sebi takes it to his hammer, and it only heats on in a hand.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Finale } from '../server/finale.ts';
import { Moment } from '../server/moment.ts';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, LOCKUP, ROUND, type Character } from '../shared/constants.ts';
import { ANVIL, FINALE, SMITH } from '../shared/finale.ts';
import { CHAIR_DOWN, mountPoint, landmarks, roomAt, rooms, type Point } from '../shared/level/apartment.ts';
import { blocked, freeNear } from '../shared/level/motion.ts';
import { seats, takenSeats, TOPPLES } from '../shared/level/seats.ts';
import { allTargets } from '../shared/level/items.ts';
import { chaseOf, shotOf, type MomentView } from '../shared/moment.ts';
import { catcher } from '../shared/level/throw.ts';
import { questStep } from '../shared/quest.ts';
import { quest } from '../shared/strings.ro.ts';
import { doorSide } from '../server/navigation.ts';

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; hidden?: string; carrying?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; sebi: Omit<Sebi, 'pose'> & { pose: Point & { yaw: number } }; closed: string[]; dark: string[]; finale?: Finale;
  red: { thermostat: string; at?: Point }; climb?: { floor: number }; beginEnding(): void };
const face = (a: Point, b: Point) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

/** 16 °C, up and down the stairs, and it hangs again. */
function setup(characters = ['alex', 'rada']) {
  const room = new Room('FINA'); room.story = [];
  characters.forEach((c, i) => { room.join('p' + i, 'FINA'); room.pick('p' + i, c); });
  room.start();
  const inside = room as unknown as Inside;
  const at = () => room.snapshot(), session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const place = (c: string, p: Point, yaw = 0) => { session(c).pose = { ...freeNear(p, inside.closed), yaw }; };
  let seq = 0;
  const tick = (n = 1) => { while (n--) { characters.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  const until = (done: () => boolean, seconds: number) => { let n = 0; while (!done() && n < seconds * HZ) { tick(); n++; } assert.ok(done(), `not within ${seconds} s`); return n; };
  inside.round.temperature = ACTS.horror;
  tick();
  characters.forEach((c) => place(c, landmarks.patrol.gaming));
  inside.red.thermostat = 'hung';
  inside.beginEnding();
  const grab = (c: string) => { place(c, { x: ANVIL.x, z: ANVIL.z - .6 }); session(c).pose.yaw = face(session(c).pose, ANVIL); room.use('p' + characters.indexOf(c), { kind: 'take', yaw: session(c).pose.yaw, id: 'thermostat' }); };
  /** Whoever came for it chooses (0 the push, 1 a hand on it) and presses, `off` ticks beside the middle, until the picture is gone. */
  const choose = (pick?: 0 | 1, off = 0) => {
    while (at().moment) {
      const { moment, tick: now } = at(), it = chaseOf(moment)!, p = 'p' + characters.indexOf(moment!.who as string);
      if (it.part === 'choose' && it.picked === undefined && pick !== undefined && now >= it.at + HZ) room.chaseAct(p, { part: it.part, at: now, pick });
      for (const mark of it.marks ?? []) if (mark.hit === undefined && now === mark.at + off) room.chaseAct(p, { part: it.part, at: now });
      tick();
    }
  };
  const take = (c: string) => { grab(c); choose(0); };
  const toss = (c: string, yaw: number) => room.use('p' + characters.indexOf(c), { kind: 'throw', yaw });
  const table = () => until(() => inside.red.thermostat === 'table', 60);
  return { room, inside, at, session, place, tick, until, grab, choose, take, toss, table };
}

test('16 to 20 °C takes 20 s with the light on and him gone; then it is dark and he comes for it', () => {
  const t = setup();
  t.tick();
  assert.equal(t.at().finale!.phase, 'rush');
  assert.equal(t.at().sebi!.away, true);
  assert.deepEqual(t.at().dark, []);
  assert.equal(t.at().heating, true);
  const n = t.until(() => t.at().finale!.phase === 'chase', 30);
  assert.ok(Math.abs(n / HZ - 20) < 1, `${n / HZ} s`);
  assert.equal(t.at().temperature, FINALE.rushTo);
  assert.equal(t.at().dark.length, 8);
  assert.equal(t.at().sebi!.away, undefined);
  assert.equal(questStep(t.at(), false).text, '', 'nothing says that he is there');
  t.until(() => t.at().finale!.blows === 1, 60);
  assert.equal(questStep(t.at(), false).text, quest.smash);
  t.tick(4 * HZ);
  assert.equal(questStep(t.at(), false).text, quest.smash, 'it stays for as long as it is so (M-196)');
});

test('nobody comes: four blows from 20 °C, a degree each, the fifth breaks it and the round is lost', () => {
  const t = setup();
  t.table();
  const start = t.at().tick, fell: number[] = [];
  let blows = 0;
  t.until(() => { const f = t.at().finale; if (f && f.blows > blows) { blows = f.blows; fell.push(t.at().tick - start); assert.equal(t.at().temperature, Math.max(FINALE.breaksAt, 20 - blows)); } return !!t.at().red!.broken; }, 60);
  assert.equal(fell.length, 5);
  // It is seen in pieces, and nobody takes it any more.
  const broke = t.at().tick;
  t.take('rada');
  assert.equal(t.at().moment, undefined);
  t.until(() => t.at().phase === 'lost', 5);
  assert.equal(t.at().tick - broke, FINALE.brokenTicks);
  assert.ok(fell.every((at, i) => Math.abs(at - FINALE.firstTicks - i * FINALE.blowTicks) <= 1), fell.join());
  assert.equal(t.at().allOut, undefined);
});

test('taken from his table: he waits a moment, then he is after that one only; it heats in the hand', () => {
  const t = setup();
  t.table();
  t.place('alex', { x: SMITH.x, z: SMITH.z + .9 });
  t.take('rada');
  assert.equal(t.session('rada').carrying, 'thermostat');
  t.tick(FINALE.graceTicks - 2);
  assert.equal(t.session('rada').carrying, 'thermostat');
  assert.equal(t.at().sebi!.target, 'rada');
  t.place('rada', landmarks.patrol.gaming);
  const from = t.at().temperature;
  let n = 0;
  while (t.at().temperature === from && n++ < 30 * HZ) { t.inside.sebi.pose = { ...t.inside.sebi.pose, ...landmarks.patrol.living }; t.place('alex', landmarks.patrol.living); if (t.inside.red.thermostat === 'floor') { t.inside.red.thermostat = 'carried'; t.inside.red.at = undefined; t.session('rada').carrying = 'thermostat'; } t.tick(); }
  assert.ok(Math.abs(n / HZ - 20) < 4, `${n / HZ} s a degree`);
  assert.notEqual(t.at().players.find((p) => p.character === 'alex')!.held, 'ear');
});

test('M-128: soon after a struggle he only takes the thermostat out of their hands; after that time he has them again', () => {
  for (const soon of [true, false]) {
    const t = setup();
    t.table();
    t.take('rada');
    // (M-197: in his own room only; anywhere else it is a scene: m197-finale.test.ts.)
    t.place('rada', landmarks.patrol.sebi);
    (t.inside.sebi as unknown as { torn: Map<string, number> }).torn.set('rada', soon ? Infinity : 0);
    t.until(() => t.inside.red.thermostat === 'sebi', 30);
    assert.equal(t.session('rada').carrying, undefined);
    t.tick(2);
    assert.equal(t.at().sebi!.state === 'EjectPlayer', !soon, t.at().sebi!.state);
  }
});

test('a hand lets go at 12 s, and never with nobody to throw it to', () => {
  const far = (t: ReturnType<typeof setup>) => { t.inside.sebi.pose = { ...t.inside.sebi.pose, ...landmarks.patrol.living }; };
  const t = setup();
  t.table();
  t.take('rada');
  t.place('rada', landmarks.patrol.gaming);
  let n = 0;
  while (t.session('rada').carrying && n < 20 * HZ) { far(t); t.tick(); n++; }
  assert.ok(Math.abs(n - FINALE.burnTicks) <= 1, `${n}`);
  assert.equal(t.inside.red.thermostat, 'floor');
  const alone = setup(['alex']);
  alone.table();
  alone.take('alex');
  alone.place('alex', landmarks.patrol.gaming);
  for (let i = 0; i < 15 * HZ; i++) { far(alone); alone.tick(); }
  assert.equal(alone.session('alex').carrying, 'thermostat');
  assert.equal(alone.at().finale!.alone, true);
});

test('a throw reaches whoever is within 25° of the middle and in sight; else it lies on free floor', () => {
  const t = setup();
  t.table();
  t.take('rada');
  t.place('rada', landmarks.patrol.living);
  t.place('alex', { x: t.session('rada').pose.x, z: t.session('rada').pose.z - 1.6 });
  const a = t.session('rada').pose, yaw = face(a, t.session('alex').pose);
  assert.ok(catcher({ ...a, yaw: yaw + .4 }, [t.session('alex').pose], t.inside.closed));
  assert.equal(catcher({ ...a, yaw: yaw + .5 }, [t.session('alex').pose], t.inside.closed), undefined);
  t.toss('rada', yaw + .3);
  assert.equal(t.inside.red.thermostat, 'air');
  assert.equal(t.at().finale!.air!.who, 'alex');
  t.until(() => t.session('alex').carrying === 'thermostat', 2);
  t.toss('alex', face(t.session('alex').pose, a) + Math.PI / 2);
  t.until(() => t.inside.red.thermostat === 'floor', 2);
  assert.ok(!blocked(t.inside.red.at!, t.inside.closed));
});

test('wherever it is thrown, somebody can reach it', () => {
  const t = setup();
  t.table();
  t.take('rada');
  for (const id of ['living', 'kitchen', 'hall', 'bath', 'bath2', 'sebi', 'gaming'] as const) for (let i = 0; i < 16; i++) {
    t.inside.red.thermostat = 'carried'; t.inside.red.at = undefined;
    t.inside.finale!.air = undefined;
    t.session('alex').carrying = undefined;
    t.session('rada').carrying = 'thermostat';
    t.place('rada', landmarks.patrol[id]);
    t.place('alex', id === 'living' ? landmarks.patrol.gaming : landmarks.patrol.living);
    t.inside.sebi.pose = { ...t.inside.sebi.pose, ...landmarks.patrol[id === 'hall' ? 'living' : 'hall'] };
    t.toss('rada', i / 16 * Math.PI * 2);
    t.until(() => t.inside.red.thermostat !== 'air', 2);
    if (t.inside.red.thermostat !== 'floor') continue;
    const at = t.inside.red.at!, pose = { ...freeNear(at, t.inside.closed) };
    assert.ok(!blocked(at, t.inside.closed) && roomAt(at) !== 'andrei', `${id} ${i}`);
    const by = freeNear({ x: at.x + .5, z: at.z }, t.inside.closed);
    assert.ok([by, pose].some((p) => allTargets(p, face(p, at), { red: { thermostat: 'floor', at, hits: 0, searched: [] }, act: 3 }).some((o) => o.kind === 'take')), `${id} ${i} is out of reach`);
  }
});

test('he catches the carrier: Baia 2 once, the thermostat goes back under the hammer, the others can take it again', () => {
  const t = setup();
  t.table();
  t.take('rada');
  t.place('alex', landmarks.patrol.living);
  // (M-197: in his own room; anywhere else it is a scene: m197-finale.test.ts.)
  t.place('rada', landmarks.patrol.sebi);
  t.until(() => t.at().players.find((p) => p.character === 'rada')!.held !== undefined, 30);
  assert.equal(t.inside.red.thermostat, 'sebi');
  t.until(() => t.inside.sebi.lockup.state('rada') === 'in', 20);
  assert.ok(t.at().closed.includes(LOCKUP.room));
  t.table();
  assert.equal(t.at().sebi!.state, 'Smash');
  t.take('alex');
  assert.equal(t.session('alex').carrying, 'thermostat');
  t.place('alex', landmarks.patrol.sebi);
  t.until(() => { t.inside.sebi.pose = { ...t.inside.sebi.pose, ...landmarks.patrol.living }; return !t.inside.sebi.lockup.active; }, 60);
  assert.equal(t.inside.sebi.lockup.used, true);
});

test('a carrier who drops out lets it fall; a barred door gives', () => {
  const t = setup();
  t.table();
  t.take('rada');
  t.place('rada', landmarks.patrol.gaming);
  t.room.disconnect('p1');
  assert.equal(t.inside.red.thermostat, 'floor');
  const he = setup();
  he.table();
  he.take('rada');
  he.place('rada', landmarks.patrol.bath);
  he.place('alex', landmarks.patrol.living);
  const items = (he.room as unknown as { items: { chain?: { door: string; until: number }; unlock(id?: string): void } }).items;
  items.chain = { door: 'bath', until: Infinity } as never;
  he.inside.closed.push('bath');
  he.inside.sebi.pose = { ...he.inside.sebi.pose, ...doorSide('bath').hall };
  let n = 0;
  while (items.chain && n < 30 * HZ) { he.tick(); n++; }
  assert.ok(!items.chain && n >= FINALE.barTicks, `${n}`);
});

test('under 23 °C it does not go back on the wall; at 23 it does, and the door falls shut (M-115b)', () => {
  const t = setup(['alex']);
  t.table();
  t.take('alex');
  const wall = mountPoint('sebi');
  t.place('alex', { x: wall.x, z: wall.z + .5 });
  const s = t.session('alex');
  s.pose.yaw = face(s.pose, wall);
  t.inside.sebi.pose = { ...t.inside.sebi.pose, ...landmarks.patrol.living };
  t.tick();
  t.room.use('p0', { kind: 'hang', yaw: s.pose.yaw, id: 'sebi' });
  assert.equal(t.inside.red.thermostat, 'carried');
  t.inside.round.temperature = ROUND.target;
  t.tick();
  assert.equal(questStep(t.at(), false).text, quest.wall);
  t.room.use('p0', { kind: 'hang', yaw: s.pose.yaw, id: 'sebi' });
  assert.equal(t.inside.red.thermostat, 'hung');
  t.tick();
  assert.equal(t.at().phase, 'playing');
  assert.equal(t.at().moment!.kind, 'door');
});

test('no corner is safe from him, and nothing but a hand heats', () => {
  // The pocket behind the leaf of Baia 2: free floor for a player, none on his grid.
  const t = setup(['alex']);
  t.table();
  t.take('alex');
  t.session('alex').pose = { x: 5.6, z: 11.3, yaw: 0 };
  t.until(() => t.at().moment?.kind === 'chase', 25);
  const he = setup();
  he.table();
  he.place('alex', landmarks.patrol.gaming);
  he.session('alex').pose.yaw = 0;
  Object.assign(he.session('alex'), { items: ['boiler'] });
  he.room.use('p0', { kind: 'item', yaw: 0, id: 'boiler', slot: 0 });
  assert.equal(he.at().temperature, 20);
});

test('whoever catches it sitting down can throw it on', () => {
  const t = setup();
  t.table();
  t.take('rada');
  t.place('rada', landmarks.patrol.living);
  Object.assign(t.session('rada'), { seat: { ...seats.find((seat) => roomAt(seat) === 'living')!, from: { ...t.session('rada').pose } } });
  t.toss('rada', 0);
  assert.equal(t.inside.red.thermostat, 'air');
});

test('TAKE under his hammer begins the choice: nobody moves or loses a degree; pushed over, he lets them have it', () => {
  const t = setup();
  t.table();
  t.grab('rada');
  const it = t.at().moment!;
  assert.equal(it.kind, 'hammer');
  assert.equal(it.who, 'rada');
  assert.equal(it.chase!.part, 'choose');
  assert.equal(t.inside.red.thermostat, 'table');
  const before = t.at().temperature, stood = { ...t.session('rada').pose };
  assert.ok(Math.hypot(stood.x - ANVIL.x, stood.z - ANVIL.z) < 1.3 && Math.hypot(stood.x - SMITH.x, stood.z - SMITH.z) > .4, 'beside him, not in him');
  // Neither THROW nor TAKE does anything meanwhile, nobody walks, and nobody else chooses.
  t.room.use('p0', { kind: 'take', yaw: 0, id: 'thermostat' });
  t.room.input('p1', { x: 1, z: 1, yaw: 2, seq: 1e6 });
  t.room.chaseAct('p0', { part: 'choose', at: t.at().tick, pick: 1 });
  t.room.tick();
  assert.deepEqual(t.session('rada').pose, stood);
  assert.equal(chaseOf(t.at().moment)!.picked, undefined);
  t.choose(0);
  assert.equal(t.session('rada').carrying, 'thermostat');
  assert.ok(t.at().temperature >= before);
  assert.equal(t.at().finale!.blows, 0);
  assert.notEqual(t.at().finale!.fell, undefined);
});

test('pushed, he lies there as long as the picture is, and it is in their hand before it goes', () => {
  const t = setup();
  t.table(); t.grab('rada');
  let end = 0, had = 0, gone = 0;
  const { tick } = t;
  const it = () => t.at().moment;
  while (it() && !it()!.end) { const c = chaseOf(it())!, now = t.at().tick; if (c.part === 'choose' && c.picked === undefined) t.room.chaseAct('p1', { part: 'choose', at: now, pick: 0 }); for (const m of c.marks ?? []) if (now === m.at) t.room.chaseAct('p1', { part: c.part, at: now }); tick(); }
  assert.equal(it()!.end!.won, true);
  end = it()!.end!.tick;
  while (it()) { if (!had && t.session('rada').carrying === 'thermostat') had = t.at().tick; assert.equal(t.at().sebi!.state === 'Smash' || !!had, true); tick(); gone = t.at().tick; }
  assert.ok(Math.abs(had - end - FINALE.snatchTicks) <= 1, `${had - end}`);
  assert.ok(Math.abs(gone - end - FINALE.lieTicks) <= 1, `${gone - end}`);
});

for (const [how, pick, off] of [['take', 1, 0], ['missed', 0, -9], ['late', undefined, 0]] as const) test(`the hammer comes down once and he keeps it: ${how}`, () => {
  const t = setup();
  t.table();
  t.grab('rada');
  let seen: string | undefined;
  const { chaseAct } = t.room, tick = t.room.tick.bind(t.room);
  void chaseAct;
  t.room.tick = () => { tick(); seen = (t.at().moment as MomentView | undefined)?.how ?? seen; };
  t.choose(pick, off);
  assert.equal(seen, how);
  assert.equal(t.at().finale!.blows, 1);
  assert.equal(t.at().temperature, FINALE.rushTo - 1);
  assert.equal(t.inside.red.thermostat, 'table');
  assert.equal(t.session('rada').carrying, undefined);
  assert.equal(t.inside.finale!.kept, 1);
  assert.equal(t.at().finale!.fell, undefined);
  // And again: this time he is pushed.
  t.take('rada');
  assert.equal(t.session('rada').carrying, 'thermostat');
});

/** Up to the tick he is pushed on. */
function push(t: ReturnType<typeof setup>, c: string, p: string) {
  t.grab(c);
  for (let it = t.at().moment!; !it.end; it = t.at().moment!) {
    const now = t.at().tick, chase = chaseOf(it)!;
    if (chase.part === 'choose' && chase.picked === undefined) t.room.chaseAct(p, { part: 'choose', at: now, pick: 0 });
    for (const m of chase.marks ?? []) if (now === m.at) t.room.chaseAct(p, { part: chase.part, at: now });
    t.tick();
  }
  assert.ok(t.at().moment!.end!.won);
}

test('the second tap of a double TAKE chooses nothing, and no answer is no hand on it', () => {
  const t = setup();
  t.table(); t.grab('rada');
  t.room.chaseAct('p1', { part: 'choose', at: t.at().tick, pick: 1 });
  t.tick(4);
  assert.equal(chaseOf(t.at().moment)!.picked, undefined);
  while (!t.at().moment!.end) { t.tick(); assert.equal(chaseOf(t.at().moment)!.picked, undefined); }
  assert.equal((t.at().moment as MomentView).how, 'late');
});

test('on the floor he follows no lure and says nothing; a phone that goes away meanwhile leaves it on the floor', () => {
  const t = setup();
  t.table();
  const { clothes } = t.room as unknown as { clothes: { id: number; x: number; z: number; since: number }[] };
  clothes.push({ id: 99, x: ANVIL.x - 3, z: ANVIL.z + 1.4, since: t.at().finale!.since + 1 });
  push(t, 'rada', 'p1');
  const said = t.at().sebi!.say?.n, stood = t.at().sebi!;
  t.tick(FINALE.snatchTicks / 2);
  t.room.disconnect('p1');
  while (t.at().moment) {
    t.tick();
    const { sebi, tick } = t.at();
    if (t.at().moment) assert.ok(Math.hypot(sebi!.x - stood.x, sebi!.z - stood.z) < .01, `${tick}: ${sebi!.x} ${sebi!.z} ${sebi!.state}`);
    if (t.at().moment) assert.equal(sebi!.say?.n, said);
  }
  assert.equal(t.session('rada').carrying, undefined);
  assert.equal(t.inside.red.thermostat, 'floor');
});

test('stunned, he still strikes when somebody has a hand on it; whoever sits on his chair gets up', () => {
  const t = setup();
  t.table();
  (t.inside.sebi as unknown as { stunned: number }).stunned = 100;
  const alex = t.session('alex') as Session & { seat?: unknown };
  alex.seat = { ...seats.find((s) => s.id === 'kitchenStoolSouth')!, from: { ...alex.pose } };
  t.grab('rada');
  assert.equal(alex.seat, undefined);
  t.choose(1);
  assert.equal(t.at().finale!.blows, 1);
});

test('whoever is dead or not chosen cannot answer for them', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').ghost = true;
  t.table(); t.grab('alex');
  t.room.chaseAct('p1', { part: 'choose', at: t.at().tick, pick: 0 });
  t.tick(2);
  assert.equal(chaseOf(t.at().moment)!.picked, undefined);
});

test('whoever grabbed it loses the connection: the moment is over and the hammer goes on', () => {
  const t = setup();
  t.table(); t.grab('rada');
  t.room.disconnect('p1');
  t.tick(2);
  assert.equal(t.at().moment, undefined);
  assert.equal(t.inside.red.thermostat, 'table');
  t.until(() => t.at().finale!.blows === 1, FINALE.firstTicks / HZ + 1);
});

test('the film camera: the TV has it from his first blow on, a phone only in the moment', () => {
  const t = setup();
  t.table();
  assert.equal(shotOf(t.at(), t.at().tick, true), undefined, 'nothing shows him before he strikes');
  t.until(() => t.at().finale!.blows === 1, 10);
  assert.equal(shotOf(t.at(), t.at().tick, true)!.feed, 'kitchen');
  assert.equal(shotOf(t.at(), t.at().tick, false), undefined);
  t.grab('rada');
  assert.equal(shotOf(t.at(), t.at().tick, false)!.feed, 'kitchen');
  // Always inside its room, off the walls, from the first tick to the last.
  const { areas } = rooms.find((r) => r.id === 'kitchen')!;
  const inside = () => { const s = shotOf(t.at(), t.at().tick, false)!; assert.ok(areas.some((a) => s.x > a.x + .1 && s.x < a.x + a.w - .1 && s.z > a.z + .1 && s.z < a.z + a.d - .1), `${s.x} ${s.z}`); keys.add(s.key); };
  const keys = new Set<string>(), tick = t.room.tick.bind(t.room);
  t.room.tick = () => { tick(); if (t.at().moment) inside(); };
  t.choose(0);
  assert.deepEqual([...keys], ['hammer:choice', 'hammer:fall', 'hammer:hate']);
});

test('a bar: who tapped once and stopped does not hold the others back', () => {
  const won = (idle: Character[]) => {
    const m = new Moment('hammer', 0, 'alex');
    for (let now = 1; !m.end; now++) {
      if (now === 1) for (const who of idle) m.tap(who, now);
      if (now % 3 === 0) m.tap('alex', now);
      m.tick(now);
    }
    return m.end.won;
  };
  assert.ok(won([]) && won(['rada']) && won(['rada', 'marica', 'klax']));
});

test('M-115c: the chair he goes over lies there for the rest of the game, for everybody, and nobody sits on it', () => {
  const t = setup(), lies = () => t.at().closed.includes(CHAIR_DOWN), seat = seats.find((s) => s.id === TOPPLES)!;
  t.table(); t.grab('rada'); t.choose(1);
  assert.ok(!lies(), 'a hand on the thermostat moves no chair');
  push(t, 'rada', 'p1');
  assert.ok(!lies(), 'the scene moves it as long as it runs');
  t.until(() => !t.at().moment, 12);
  assert.equal(t.at().closed.filter((id) => id === CHAIR_DOWN).length, 1);
  // Whoever comes back sees the same list.
  t.room.disconnect('p0'); t.tick(5); t.room.join('p0b', 'FINA');
  assert.ok(lies());
  assert.deepEqual(takenSeats([{ seat: 'andreiChair' }], t.at().closed), ['andreiChair', TOPPLES]);
  const rada = t.session('rada') as Session & { seat?: unknown };
  rada.carrying = undefined; rada.pose = { ...freeNear(seat, t.inside.closed), yaw: 0 };
  t.room.use('p1', { kind: 'sit', yaw: 0, id: TOPPLES });
  assert.equal(rada.seat, undefined);
  // Nobody's way is another: what was free still is.
  for (let x = 8.8; x < 12.7; x += .1) for (let z = 4.8; z < 7.2; z += .1) assert.equal(blocked({ x, z }, [CHAIR_DOWN]), blocked({ x, z }, []));
});
