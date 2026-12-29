// M-130: act 1's three chases: the scripts, where they are played, when they begin, and what comes of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Act1, linesAt, type Act1World } from '../server/act1.ts';
import { Chase } from '../server/chase.ts';
import { readLayout } from '../server/layout.ts';
import { APART } from '../server/moments.ts';
import { Room } from '../server/room.ts';
import { PACE, Staging, type Stage } from '../server/staging.ts';
import { blocks, hidden } from '../server/takes.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { LEAVES } from '../shared/act1/bath.ts';
import { jumps, SITS_ON } from '../shared/act1/bill.ts';
import { ACT1, ACT1_CHASES, ACT1_DANGER, type Act1Chase } from '../shared/chases-act1.ts';
import { fellow } from '../shared/act1/left.ts';
import { heard, UP } from '../shared/act1/slipper.ts';
import type { ChaseView } from '../shared/chases.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { doors, furniture, landmarks, radiators, roomAt, walls, type Point, type RoomId } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, distanceTo, heaterInReach } from '../shared/level/motion.ts';
import { leftOut, shotOf } from '../shared/moment.ts';
import { onFilm } from '../shared/slowmo.ts';
import { chaseWords } from '../shared/strings.ro.ts';
import { doorSide, radiatorStand } from '../server/navigation.ts';
import { meddled } from './places.ts';

const world = (over: Partial<Act1World> = {}): Act1World => ({ now: ACT1.bill, act: 1, temperature: 4, living: 2, open: [], closed: [], barred: [], players: [], ...over });
/** The kitchen's radiator is behind the table, Baia 2 has no floor for two, Baia's is a ladder, the hall no place for a camera. */
const warm = radiators.filter((room) => room !== 'kitchen' && room !== 'bath2' && room !== 'bath' && room !== 'hall');
/** Every stage there is, by what begins it. */
function stages(): { id: Act1Chase; stage: Stage; closed: string[] }[] {
  const out = warm.map((room) => ({ id: 'bill' as const, closed: [] as string[], stage: new Act1().next(world({ open: [room], players: [{ who: 'alex', at: radiatorStand(room) }] }))!.stage }));
  // Shut doors: he opens them.
  for (const room of warm) out.push({ id: 'bill', closed: [], stage: new Act1().next(world({ open: [room], closed: [room], players: [{ who: 'alex', at: radiatorStand(room) }] }))!.stage });
  const kitchen = new Act1().next(world({ temperature: ACT1.slipper, players: [{ who: 'alex', at: landmarks.patrol.kitchen }] }))!;
  const bath = (['bath'] as const).map((room) => ({ id: 'bath' as const, closed: [room as string], stage: new Act1().next(world({ temperature: ACT1.bath, closed: [room], players: [{ who: 'alex', at: landmarks.patrol[room] }] }))!.stage }));
  return [...out, { id: kitchen.id as 'slipper', closed: [], stage: kitchen.stage }, ...bath] as never;
}
/** Plays one with the choice `way`, pressing right, wrong or not at all. */
function play(id: Act1Chase, stage: Stage, closed: string[], way: 0 | 1 | undefined, good: boolean) {
  const it = new Chase(id, 'alex', 0), staging = new Staging(stage, closed), seen: { shut: string[]; part: string; sebi: Point; you: Point }[] = [];
  let now = 0, before: { part: string; t: number } | undefined;
  for (; now < 60 * HZ; now++) {
    const v = it.view();
    if (way !== undefined && v.part === 'pick' && now === v.at + 20) it.act({ part: v.part, at: now, pick: way }, now);
    if (good) { for (const m of v.marks ?? []) if (m.hit === undefined && m.at === now) it.act({ part: v.part, at: now }, now); it.act({ part: v.part, at: now, hold: true }, now); }
    const over = it.tick(now, true);
    // The door he throws open, by the picture's time (server/room.ts does it).
    const film = onFilm({ tick: now, phase: 'playing', moment: it.view() }, now), view = film.state.moment as ChaseView, t = film.tick - view.at, was = before?.part === view.part ? before.t : -1;
    before = { part: view.part, t };
    if (stage.opens && view.part === stage.opens.part && t >= stage.opens.at) staging.closed = staging.closed.filter((door) => door !== stage.opens!.door);
    for (const turn of stage.turns ?? []) if (turn.what === 'door' && view.part === turn.part && t >= turn.at && was < turn.at) staging.closed = turn.on ? staging.closed.filter((door) => door !== turn.id) : [...staging.closed, turn.id];
    staging.tick(view, film.tick);
    seen.push({ shut: staging.closed, part: it.view().part, sebi: { ...staging.poses.sebi }, you: { ...staging.poses.you } });
    if (over) break;
  }
  assert.ok(now < 30 * HZ, `${id} ends`);
  return { it, seen, now };
}

const plans: [string, () => void][] = [['the plain flat', () => useLayout(undefined)], ['Xer\'s layout', () => useLayout(readLayout())]];
for (const [name, lay] of plans) test(`${name}: every way through each: on free floor, no jumps, never through each other, seen by the camera`, () => {
  lay();
  try {
    for (const { id, stage, closed } of stages()) {
      const label = `${name} ${id} ${stage.room}`;
      for (const [mark, at] of Object.entries(stage.marks)) assert.equal(blocked(at, mark === 'sill' ? [] : closed), false, `${label} ${mark}`);
      // The cameras: in the flat, nobody right in front of them, and in every shot from inside the one who is chased is seen.
      const theirs = { ...stage.marks[stage.start.you], y: 1.5 };
      for (const [part, takes] of Object.entries(stage.takes)) for (const { from: eye, room = stage.room, key } of takes) {
        assert.ok(roomAt(eye) === room && eye.fov >= 30 && eye.fov <= 64, `${label} ${part} ${key}: where it is`);
        if (['both', 'side', 'low'].includes(key) && stage.start.you === 'you') assert.equal(hidden(eye, theirs, blocks(room, closed)), false, `${label} ${key}: sees them`);
      }
      assert.equal(stage.takes[ACT1_CHASES[id].first]![0].at, 0);
      // Whatever he turned off on his rounds: every room with a camera is lit from the first picture on.
      for (const room of new Set(Object.values(stage.takes).flatMap((takes) => takes.map((take) => take.room ?? stage.room)))) assert.ok(stage.turns?.some((turn) => turn.what === 'light' && turn.on && turn.id === room && turn.part === ACT1_CHASES[id].first && turn.at === 0), `${label}: ${room} is lit`);
      for (const way of [0, 1, undefined] as const) for (const good of [true, false]) {
        const { it, seen } = play(id, stage, closed, way, good);
        assert.equal(it.end!.won, good || it.closer < ACT1_DANGER[id].steps, `${label} ${way} ${good}`);
        assert.equal(it.dead, false);
        seen.forEach((s, i) => {
          for (const who of ['sebi', 'you'] as const) {
            assert.equal(blocked(s[who], s.shut), false, `${label} ${s.part} ${who} ${s[who].x} ${s[who].z}`);
            // He is on his way, or he has them, or he takes up the slipper: never a second on one spot before he has turned away.
            if (who === 'sebi' && i >= HZ && ['comes', 'pick', 'cover', 'aims'].includes(s.part) && seen[i - HZ].part === s.part && s.sebi.x === seen[i - HZ].sebi.x && s.sebi.z === seen[i - HZ].sebi.z && !(id === 'slipper' && i <= UP + 1)) assert.equal(id, 'bath', `${label} ${s.part}: he waits`);
            if (i) assert.ok(Math.hypot(s[who].x - seen[i - 1][who].x, s[who].z - seen[i - 1][who].z) <= PACE.run / HZ + 1e-6, `${label} ${s.part} ${who} jumps`);
          }
          if (roomAt(s.sebi) === roomAt(s.you)) assert.ok(Math.hypot(s.sebi.x - s.you.x, s.sebi.z - s.you.z) >= .45, `${label} ${s.part}: into each other, ${Math.hypot(s.sebi.x - s.you.x, s.sebi.z - s.you.z)}`);
        });
      }
    }
  } finally { useLayout(undefined); }
});

test('everything right gets away; doing nothing at all does not', () => {
  for (const { id, stage, closed } of stages()) {
    for (const way of [0, 1] as const) assert.equal(play(id, stage, closed, way, true).it.end!.won, true);
    assert.equal(play(id, stage, closed, undefined, false).it.end!.won, false, id);
  }
  for (const script of Object.values(ACT1_CHASES)) for (const part of Object.values(script.parts)) for (const word of part.do === 'choose' ? part.ways.map((w) => w.word) : part.do === 'watch' ? [] : [part.word]) assert.ok(chaseWords[word]);
});

test('when: a room with an open radiator after 45 s, the kitchen from 4 °C, a bathroom from 7 °C, the last two in act 2 as well; once; somebody else first', () => {
  const at = (room: RoomId) => landmarks.patrol[room], alex = (p: Point) => [{ who: 'alex' as Character, at: p }];
  const first = (over: Partial<Act1World>) => new Act1().next(world(over))?.id;
  assert.equal(heaterInReach(radiatorStand('andrei'))?.room, 'andrei');
  assert.equal(first({ open: ['andrei'], players: alex(radiatorStand('andrei')) }), 'bill');
  assert.equal(first({ open: ['andrei'], players: alex(at('living')) }), undefined, 'nobody in there');
  const warm = { open: ['andrei' as RoomId], players: alex(at('andrei')) };
  assert.equal(first(warm), 'bill', 'anywhere in the room');
  assert.equal(first({ ...warm, now: ACT1.bill - 1 }), undefined, 'not in the first 45 s');
  assert.equal(first({ ...warm, act: 2 }), undefined, 'act 1 only');
  const door = (room: RoomId) => doorSide(room).hall;
  assert.equal(first({ open: ['andrei'], barred: ['andrei'], players: alex(radiatorStand('andrei')) }), undefined, 'he cannot get in');
  assert.equal(first({ temperature: 3.9, players: alex(at('kitchen')) }), undefined);
  assert.equal(first({ temperature: 4, players: alex(at('kitchen')) }), 'slipper');
  assert.equal(first({ temperature: 12, act: 2, players: alex(at('kitchen')) }), 'slipper');
  assert.equal(first({ temperature: 4, players: alex(door('kitchen')) }), undefined, 'M-182: only who is in there');
  const bath = { temperature: 7, closed: ['bath'], players: alex(at('bath')) };
  for (const over of [{}, { act: 2 }, { closed: [] }]) assert.equal(first({ ...bath, ...over }), 'bath', JSON.stringify(over));
  for (const over of [{ temperature: 6.9 }, { players: alex(at('living')) }, { players: alex(door('bath')) }]) assert.equal(first({ ...bath, ...over }), undefined, JSON.stringify(over));
  const said = (dry: boolean) => linesAt({ id: 'bath', part: 'handle' }, (at) => at === 20, dry);
  assert.ok(said(false)!.includes('W01') && !said(true)!.includes('W01'), 'nothing about water where none runs');
  // An ordinary catch: 20 s, no whole minute.
  const c = new Act1();
  c.breathe(ACT1.bill);
  assert.equal(c.next(world({ ...warm, now: ACT1.bill + ACT1.breath - 1 })), undefined);
  assert.equal(c.next(world({ ...warm, now: ACT1.bill + ACT1.breath }))?.id, 'bill');
  // Turns.
});

type Session = { character: string; pose: Point & { yaw: number }; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; open: RoomId[]; closed: string[]; water: Map<string, number>; act1: Act1; moments: { note(now: number, by: string): void; free(now: number): boolean };
  sebi: { hunting: boolean; easy: boolean; state: string; target?: string; lecture?: unknown; pose: Point; frozen(): string | undefined } };
function game(names: string[], story: Act1Chase[] = ['bill', 'slipper', 'bath']) {
  const room = new Room('ACTU'), inside = room as unknown as Inside;
  names.forEach((c, i) => { room.join('p' + i, 'ACTU'); room.pick('p' + i, c); });
  room.story = story;
  room.start();
  // M-200: nobody comes to help.
  (room as unknown as { friends: { help(): undefined } }).friends.help = () => undefined;
  let seq = 0;
  const tick = (n = 1) => { while (n--) { names.forEach((_, i) => room.input('p' + i, { x: 0, z: 0, yaw: 0, seq: ++seq })); room.tick(); } };
  const put = (who: string, at: Point) => { [...inside.sessions.values()].find((s) => s.character === who)!.pose = { ...at, yaw: 0 }; };
  const view = (): ChaseView | undefined => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  const run = (good: boolean, way: 0 | 1 = 0) => {
    let n = 0;
    for (; view() && n < 40 * HZ; n++) {
      const it = view()!, now = room.snapshot().tick, by = 'p' + names.indexOf(it.who);
      if (good && it.part === 'pick' && now === it.at + 20) room.chaseAct(by, { part: it.part, at: now, pick: way });
      if (good) { for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct(by, { part: it.part, at: now }); room.chaseAct(by, { part: it.part, at: now, hold: true }); }
      tick();
    }
    assert.ok(n < 40 * HZ);
    return n;
  };
  tick(3);
  inside.round.elapsed = ACT1.bill;
  /** M-182: until he has walked up and it begins. */
  const meet = () => { for (let n = 0; n < 40 * HZ && !view(); n++) tick(); return view()?.id; };
  return { room, inside, tick, put, view, run, meet };
}

test('in a game of 1, 2 and 4: the radiator begins it, the game stands still, everybody has the picture, then a minute of quiet', () => {
  for (const names of [['alex'], ['alex', 'rada'], ['alex', 'rada', 'marica', 'klax']]) {
    const g = game(names), others = names.slice(1);
    g.put('alex', radiatorStand('living'));
    for (const o of others) g.put(o, landmarks.patrol.living);
    g.inside.open.push('living');
    g.meet();
    assert.equal(g.view()?.id, 'bill', String(names.length));
    const s = g.room.snapshot();
    assert.ok(shotOf(s, s.tick, true) && shotOf(s, s.tick, false));
    assert.deepEqual([...leftOut(s)].sort(), s.players.filter((p) => p.character !== 'alex' && !p.flees).map((p) => p.character).sort(), 'the two of them, and whoever still runs out of there');
    const seconds = g.run(true) / HZ;
    assert.ok(seconds > 6 && seconds < 20, `${seconds} s`);
    assert.equal(g.room.snapshot().temperature, s.temperature);
    g.tick(5 * HZ);
    assert.equal(g.inside.sebi.frozen(), undefined);
    assert.notEqual(g.inside.sebi.target, 'alex', 'he lets them be');
    g.inside.round.temperature = 5;
    g.put(names.at(-1)!, landmarks.patrol.kitchen);
    g.tick();
    assert.equal(g.view(), undefined, 'not within a minute');
  }
});

test('lost: a catch as any before 16 °C, no death; in the bathroom he comes in for them; the switch makes it a death', () => {
  const g = game(['alex', 'rada']);
  g.put('alex', radiatorStand('living'));
  g.inside.open.push('living');
  g.meet();
  g.run(false);
  g.tick(3);
  assert.equal(g.inside.sebi.frozen(), 'alex');
  assert.equal([...g.inside.sessions.values()][0].ghost, undefined);
  const b = game(['alex', 'rada'], ['bath']);
  b.inside.round.temperature = 7;
  b.inside.closed.push('bath');
  b.inside.water.set('bathtub', b.room.snapshot().tick);
  b.put('alex', landmarks.patrol.bath); meddled(b.room, 'bath', 'alex');
  b.meet();
  assert.equal(b.view()?.id, 'bath');
  b.run(false);
  let n = 0;
  for (; n < 8 * HZ && b.inside.sebi.frozen() !== 'alex'; n++) b.tick();
  assert.equal(b.inside.sebi.frozen(), 'alex', 'through the door');
  const was = ACT1_DANGER.bill.kills;
  ACT1_DANGER.bill.kills = true;
  try {
    const d = game(['alex', 'rada']);
    d.put('alex', radiatorStand('living'));
    d.inside.open.push('living');
    d.meet();
    d.run(false);
    d.tick(2);
    assert.equal([...d.inside.sessions.values()][0].ghost, true);
  } finally { ACT1_DANGER.bill.kills = was; }
});

test('not while he hunts, nor from 10 °C on; the first knock keeps its minute from them', () => {
  const g = game(['alex', 'rada'], ['bath']);
  g.inside.round.temperature = 7;
  g.put('alex', landmarks.patrol.kitchen);
  Object.assign(g.inside.sebi, { cycle: 'hunt' });
  g.tick();
  assert.equal(g.view(), undefined);
  const k = game(['alex', 'rada'], ['bath']);
  k.inside.moments.note(k.room.snapshot().tick, 'chase');
  k.inside.round.temperature = 7.5;
  k.tick(5);
  assert.equal((k.inside as unknown as { firstKnock?: number }).firstKnock, undefined);
  assert.ok(APART >= 60 * HZ && doors.length);
});

test('a shut room opens for him; nobody slides off after the scene; not while he is chained in, nor right after his talk', () => {
  for (const room of ['gaming', 'andrei'] as const) {
    const g = game(['alex', 'rada']);
    g.inside.closed.push(room);
    g.put('alex', radiatorStand(room));
    g.inside.open.push(room);
    g.meet();
    assert.equal(g.view()?.id, 'bill');
    assert.equal(g.inside.closed.includes(room), false);
    g.run(true);
  }
  const b = game(['alex', 'rada'], ['bath']), me = [...b.inside.sessions.values()][0];
  b.inside.round.temperature = 7;
  b.inside.water.set('bathtub', b.room.snapshot().tick);
  // The door is open and rada stands in it: not now.
  const leaf = doors.find((d) => d.id === 'bath')!.box;
  b.put('alex', landmarks.patrol.bath); meddled(b.room, 'bath', 'alex');
  b.put('rada', { x: leaf.x + leaf.w / 2, z: leaf.z + leaf.d / 2 });
  b.tick();
  assert.equal(b.view(), undefined, 'somebody in the doorway');
  assert.equal(b.inside.closed.includes('bath'), false);
  const open = game(['alex'], ['bath']);
  open.inside.round.temperature = 7;
  open.put('alex', landmarks.patrol.bath); meddled(open.room, 'bath', 'alex');
  open.inside.water.set('bathtub', open.room.snapshot().tick);
  open.meet();
  assert.equal(open.view()?.id, 'bath');
  assert.ok(open.inside.closed.includes('bath'), 'it is shut behind the cut');
  b.put('rada', landmarks.patrol.living);
  // Won: they stay where the scene left them, though the door was open before.
  // Lost at the toilet: the door he flung open in the scene pushes nobody afterwards either, and it stays open.
  const l = game(['alex'], ['bath']), lost = [...l.inside.sessions.values()][0];
  l.inside.round.temperature = 7;
  l.put('alex', landmarks.patrol.bath); meddled(l.room, 'bath', 'alex');
  l.inside.water.set('bathtub', l.room.snapshot().tick);
  l.meet();
  for (let it = l.view(); it; it = l.view()) { if (it.part === 'pick') l.room.chaseAct('p0', { part: 'pick', at: l.room.snapshot().tick, pick: 1 }); l.tick(); }
  assert.ok(!l.inside.closed.includes('bath'), 'the door is open');
  const left = { ...lost.pose };
  l.tick(10);
  assert.ok(Math.hypot(lost.pose.x - left.x, lost.pose.z - left.z) < .05, 'nor the one from the scene');
  const two = game(['alex'], ['bath']), him = [...two.inside.sessions.values()][0];
  two.inside.round.temperature = 7;
  two.put('alex', landmarks.patrol.bath2);
  two.tick();
  assert.equal(two.view(), undefined, 'Baia 2 has no glass to see him through');
  two.put('alex', landmarks.patrol.bath); meddled(two.room, 'bath', 'alex');
  two.inside.water.set('bathtub', two.room.snapshot().tick);
  two.meet();
  assert.equal(two.view()?.id, 'bath');
  two.run(true);
  const was = { ...him.pose };
  two.tick(20);
  assert.ok(Math.hypot(him.pose.x - was.x, him.pose.z - was.z) < .05, 'no door pushes them');
  // It shuts on them: the step aside it wants is from before the scene.
  b.put('alex', { x: 5.9, z: 3.2 });
  b.inside.closed.push('bath');
  b.meet();
  assert.equal(b.view()?.id, 'bath');
  b.run(true);
  const at = { ...me.pose };
  b.tick(10);
  assert.ok(Math.hypot(me.pose.x - at.x, me.pose.z - at.z) < .05, 'they stay where the scene left them');
  const c = game(['alex', 'rada'], ['slipper']);
  c.inside.round.temperature = 5;
  c.put('alex', landmarks.patrol.kitchen);
  Object.assign(c.inside.sebi, { state: 'Locked' });
  Object.defineProperty(c.inside.sebi, 'pen', { get: () => 'living', set() {} });
  c.tick();
  assert.equal(c.view(), undefined, 'chained in');
  const t = game(['alex', 'rada'], ['slipper']);
  t.put('alex', landmarks.patrol.kitchen);
  t.inside.round.temperature = 5;
  (t.inside.sebi as unknown as { released: unknown[] }).released.push({ character: 'alex', outcome: 'sitcom', asked: false, perfect: true });
  t.tick(5);
  assert.equal(t.view(), undefined, 'he has only just let go of them');
});

test('what they chose stays with the picture: the blanket lies over it to the end, also after their phone was gone', () => {
  const g = game(['alex']);
  g.put('alex', radiatorStand('living'));
  g.inside.open.push('living');
  g.meet();
  assert.equal(g.view()!.stand!.chose, undefined);
  const parts = new Map<string, string | undefined>();
  for (let n = 0; g.view() && n < 40 * HZ; n++) {
    const it = g.view()!, now = g.room.snapshot().tick;
    parts.set(it.part, it.stand!.chose);
    if (it.part === 'pick' && now === it.at + 20) g.room.chaseAct('p0', { part: it.part, at: now, pick: 0 });
    for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) g.room.chaseAct('p0', { part: it.part, at: now });
    g.tick();
  }
  assert.equal(parts.get('sniffs'), 'cover');
});

test('the first knock lets the slipper go first in act 2, but not for ever', () => {
  const knocked = (temperature: number, done: Act1Chase[]) => {
    const g = game(['alex', 'rada'], (['bill', 'slipper', 'bath'] as const).filter((id) => !done.includes(id)));
    const inside = g.inside as unknown as { firstKnock?: number; knocking(): void; scares: { quiet(now: number): boolean } };
    for (const [name, value] of Object.entries({ hunting: false, talking: false, lecture: undefined, room: 'sebi' })) Object.defineProperty(g.inside.sebi, name, { get: () => value, configurable: true });
    inside.scares.quiet = () => false;
    for (const who of ['alex', 'rada']) g.put(who, landmarks.patrol.living);
    Object.assign(g.inside.round, { act: 2, temperature });
    inside.knocking();
    return inside.firstKnock !== undefined;
  };
  assert.equal(knocked(ACT1.knock - .1, ['bill', 'bath']), false);
  assert.equal(knocked(ACT1.knock - .1, ['bill', 'bath', 'slipper']), true);
  assert.equal(knocked(ACT1.knock, ['bill']), true);
});

test('M-180: bill, slipper, bathroom, in this order; it gets no warmer before each has been; each for whoever is there (M-182)', () => {
  const g = game(['alex', 'rada']), rhythm = (g.inside as unknown as { rhythm: { most(): number | undefined; over(id: string, now: number, died: boolean): void } }).rhythm;
  g.inside.round.temperature = 3;
  g.put('alex', landmarks.patrol.kitchen); g.put('rada', landmarks.patrol.gaming);
  g.tick(HZ);
  assert.deepEqual([g.view(), rhythm.most()], [undefined, 3], 'the bill first');
  g.put('alex', radiatorStand('living')); g.inside.open.push('living');
  g.meet();
  assert.deepEqual([g.view()?.id, g.view()?.who, rhythm.most()], ['bill', 'alex', 6]);
  g.run(true);
  g.inside.round.temperature = 5;
  g.put('alex', landmarks.patrol.kitchen);
  g.tick(HZ);
  assert.equal(g.view(), undefined, 'the quiet');
  rhythm.over('bill', -99999, false);
  g.put('alex', landmarks.patrol.living);
  g.inside.round.temperature = 6; g.tick(20 * HZ); meddled(g.room, 'slipper');
  for (let n = 0; !g.view() && n < 90 * HZ; n++) { g.put('alex', landmarks.patrol.kitchen); g.tick(); }
  assert.deepEqual([g.view()?.id, g.view()?.who, rhythm.most()], ['slipper', 'alex', 9]);
});

test('the heat waits for somebody to go in there: after half a minute the goal says where it is still cold, until they do', () => {
  for (const [id, room, most] of [['slipper', 'kitchen', 6], ['bath', 'bath', 9]] as const) {
    const g = game(['alex', 'rada'], [id]), goal = () => g.room.snapshot().quest;
    const wait = (n: number) => { while (n--) { g.inside.round.temperature = most; for (const who of ['alex', 'rada']) g.put(who, landmarks.patrol.living); g.tick(); } };
    wait(1); meddled(g.room, id); if (id === 'slipper') g.inside.open.length = 0;
    wait(29 * HZ);
    assert.notEqual(goal(), room);
    wait(2 * HZ);
    assert.equal(goal(), room);
    g.put('alex', landmarks.patrol[room]);
    g.tick();
    assert.notEqual(goal(), room);
  }
});

test('the slipper begins in a game: one player in the kitchen, from its temperature on', () => {
  const g = game(['alex', 'rada'], ['slipper']);
  g.inside.round.temperature = 6;
  g.put('alex', landmarks.patrol.kitchen);
  g.tick(5 * HZ);
  assert.equal(g.view(), undefined, 'M-191: he has not been there yet');
  meddled(g.room, 'slipper');
  g.tick(5 * HZ);
  assert.equal(g.view()?.id, 'slipper');
});

test('sat on it: he is out of the room before they cry out, at a walk, in every room', () => {
  for (const { id, stage } of stages().filter((one) => one.id === 'bill')) for (const slips of [0, 1]) {
    const it = new Chase(id, 'alex', 0), staging = new Staging(stage, []), room = roomAt(stage.marks.you);
    let was: Point | undefined, out = false, checked = false;
    for (let n = 0; n < 60 * HZ && !checked; n++) {
      const now = it.view();
      if (now.part === 'pick') it.act({ part: 'pick', at: n, pick: 1 }, n);
      it.act({ part: now.part, at: n, hold: !(slips && now.part === 'sit' && n - now.at === 30) }, n);
      if (it.tick(n, true)) break;
      const w = it.view();
      staging.tick(w, n);
      it.stand = { ...it.stand!, chose: staging.chose };
      if (w.part !== 'sniffs') continue;
      const he = staging.poses.sebi;
      if (was) assert.ok(Math.hypot(he.x - was.x, he.z - was.z) * HZ < 2, `${room}: a walk`);
      was = { ...he };
      out ||= roomAt(he) !== room;
      if (n - w.at === Math.floor(jumps({ closer: w.closer, stand: { ...w.stand!, chose: 'sit' } }))) { assert.ok(out, `${room}: gone`); checked = true; }
    }
    assert.ok(checked, `${room} ${slips}: it came that far`);
  }
  const { ticks, after } = ACT1_CHASES.bill.parts.sniffs as { ticks: number; after?: Record<string, number> };
  assert.equal(after!.sit, SITS_ON);
  // And played: the blanket's way is as long as it was.
  for (const way of [0, 1] as const) {
    const it = new Chase('bill', 'alex', 0), staging = new Staging(stages().find((one) => one.id === 'bill')!.stage, []);
    let from = 0, n = 0;
    for (; n < 60 * HZ; n++) {
      const now = it.view();
      if (now.part === 'pick') it.act({ part: 'pick', at: n, pick: way }, n);
      for (const m of now.marks ?? []) if (m.at === n) it.act({ part: now.part, at: n }, n);
      it.act({ part: now.part, at: n, hold: true }, n);
      if (it.tick(n, true)) break;
      staging.tick(it.view(), n);
      it.stand = { ...it.stand!, chose: staging.chose };
      if (it.view().part === 'sniffs') from ||= it.view().at;
      else if (from) break;
    }
    assert.equal(n - from, way ? SITS_ON : ticks, String(way));
  }
});

test('the blanket and the slippers stay where they came to lie: at the next checkpoint too, not in a new game', () => {
  const lying = (id: 'bill' | 'slipper', good: boolean, way: 0 | 1 = 0) => {
    const g = game(['alex', 'rada'], [id]);
    if (id === 'bill') { g.put('alex', radiatorStand('living')); g.inside.open.push('living'); }
    else { g.inside.round.temperature = 6; g.put('alex', landmarks.patrol.kitchen); meddled(g.room, 'slipper'); }
    assert.equal(g.room.snapshot().left, undefined, 'a new game is tidy');
    g.meet();
    assert.equal(g.view()?.id, id);
    let last = g.room.snapshot().left;
    g.run(good, way);
    last = structuredClone(g.room.snapshot().left);
    g.tick(5 * HZ);
    assert.deepEqual(g.room.snapshot().left, last, 'and nothing moves it');
    return { g, left: last! };
  };
  const covered = lying('bill', true), sat = lying('bill', true, 1), slow = lying('bill', false);
  assert.ok(covered.left.blanket!.lop! < .1, 'patted straight');
  for (const { left } of [sat, slow]) assert.ok(left.blanket, 'folded, or over it crooked');
  assert.equal(sat.left.blanket!.lop, undefined);
  for (const [good, way] of [[true, 0], [true, 1], [false, 0]] as const) {
    const { left } = lying('slipper', good, way), shoe = left.shoe!;
    assert.ok(walls.every((w) => distanceTo(shoe, w) > .13), `clear of the walls: ${JSON.stringify(shoe)}`);
    assert.ok(Math.hypot(shoe.x - fellow().x, shoe.z - fellow().z) > .2, `not on the other one: ${JSON.stringify(shoe)}`);
    assert.ok(!furniture.some((f) => !f.hidden && f.height > .05 && shoe.x > f.box.x && shoe.x < f.box.x + f.box.w && shoe.z > f.box.z && shoe.z < f.box.z + f.box.d), 'not in the furniture');
  }
  // Death and on from a checkpoint: the same list of what the flat goes back to does not have it.
  // M-161: theirs lies on the bed in the red room from 16 °C on, not at the radiator too.
  covered.g.inside.round.temperature = 16;
  covered.g.tick();
  assert.equal(covered.g.room.snapshot().left?.blanket, undefined);
  const { g, left } = sat, room = g.room as unknown as { phase: string; again(n: unknown): { ok: boolean }; deaths: { back(n: number): unknown }; choices(): { n: number }[]; lose(who: unknown): void };
  g.inside.round.temperature = 16;
  g.tick();
  assert.equal(g.room.snapshot().act, 3);
  for (const s of g.inside.sessions.values()) room.lose(s);
  g.tick(12 * HZ);
  assert.equal(room.phase, 'lost');
  assert.ok(room.again(room.choices()[0].n).ok);
  g.tick();
  assert.deepEqual(g.room.snapshot().left, left);
  // (What a new game begins with.)
  (g.room as unknown as { phase: string }).phase = 'lobby';
  assert.ok(g.room.start().ok);
  assert.equal(g.room.snapshot().left, undefined);
});

test('a part on the film\'s ticks: rings as far apart in the picture as written, and all of its film is shown, however well they press', () => {
  for (const [id, to] of [['bill', 'cover'], ['slipper', 'round'], ['slipper', 'low']] as const) for (const late of [0, 5, 99]) {
    const script = { ...ACT1_CHASES[id], first: to }, part = script.parts[to], it = new Chase(id, 'alex', 0, { script, danger: { ...ACT1_DANGER[id], steps: 99 } });
    assert.ok(part.do === 'press' && part.film);
    let shown = 0, last = 0;
    for (let now = 0; now < 400; now++) {
      for (const m of it.view().marks ?? []) if (m.hit === undefined && now === m.at + late) it.act({ part: to, at: now }, now);
      it.tick(now, true);
      const v = it.view(), film = onFilm({ tick: now, phase: 'playing', moment: v }, now);
      if (v.part !== to) break;
      const seen = film.state.moment as ChaseView;
      assert.ok(film.tick - seen.at >= last - 1e-6, 'never back'); last = film.tick - seen.at;
      shown = last;
      if (seen.marks!.every((m) => m.hit !== undefined)) seen.marks!.forEach((m, i) => assert.ok(Math.abs(m.at - seen.at - part.marks[0][i]) < 1, `${id} ${to} ${late} ring ${i}: ${m.at - seen.at}`));
    }
    assert.ok(shown > part.ticks - 1.5, `${id} ${to} ${late}: ${shown} of ${part.ticks}`);
  }
});

test('a ducked slipper lands before the part is over, however early the press', () => {
  for (const early of [0, 4, 6, 8, 15]) {
    const it = new Chase('slipper', 'alex', 0); let landed = 0;
    for (let now = 1; now < 600; now++) {
      const v = it.view();
      if (v.part === 'pick') it.act({ part: v.part, at: now, pick: 0 }, now);
      const mark = v.marks?.find((m) => m.hit === undefined);
      if (mark && now >= mark.at - (v.part === 'low' ? early : 0)) it.act({ part: v.part, at: now }, now);
      const before = onFilm({ tick: now, phase: 'playing', moment: it.view() }, now), was = before.state.moment;
      if (it.tick(now, true)) break;
      if (was.part === 'low' && it.view().part !== 'low') { landed = 1; const next = onFilm({ tick: now, phase: 'playing', moment: was }, now); assert.ok(next.tick >= was.marks![0].at + (ACT1_CHASES.slipper.parts.low as { lands: number }).lands - 1, `${early} early: over at ${next.tick - was.at}`); }
    }
    assert.ok(landed, 'low was played');
  }
});

test('too early, too late or not at all as they run past him: the slipper is on their head before the picture cuts', () => {
  for (const first of [0, 99]) for (const early of [7, 10, 13, 16, -7, -99]) {
    const it = new Chase('slipper', 'alex', 0); let struck = false;
    for (let now = 1; now < 600 && !struck; now++) {
      const v = it.view();
      if (v.part === 'pick') it.act({ part: v.part, at: now, pick: 1 }, now);
      const i = v.marks?.findIndex((m) => m.hit === undefined) ?? -1;
      if (v.part === 'round' && i >= 0 && now === v.marks![i].at - (i ? early : first && -first)) it.act({ part: v.part, at: now }, now);
      const was = onFilm({ tick: now, phase: 'playing', moment: it.view() }, now).state.moment as ChaseView;
      if (it.tick(now, true)) break;
      if (was.part !== 'round' || it.view().part === 'round') continue;
      const next = onFilm({ tick: now, phase: 'playing', moment: was }, now); struck = true;
      assert.equal(was.marks![1].hit, false);
      assert.ok(next.tick - was.at >= heard(was)!, `${first} ${early}: over at ${next.tick - was.at}, heard at ${heard(was)}`);
    }
    assert.ok(struck, `${first} ${early}: round was played`);
  }
});

test('behind the door: letting go gives them away only until he has turned to go', () => {
  // (Later he would be found with the door already shutting, and the leaf would jump open.)
  const run = (until: number) => {
    const it = new Chase('bath', 'alex', 0); let now = 0;
    for (; now < 60 * HZ; now++) {
      const v = it.view(); if (v.part === 'pick' && now === v.at + 20) it.act({ part: v.part, at: now, pick: 1 }, now);
      if (v.part === 'dark') it.act({ part: v.part, at: now, hold: now - v.at < until }, now);
      if (it.tick(now, true)) break;
    }
    return { won: it.end!.won, closer: it.closer };
  };
  assert.deepEqual(run(LEAVES), { won: true, closer: 0 });
  assert.equal(run(LEAVES - 60).won, false);
});

test('they run past him in one picture, however early they press RUN', () => {
  const { stage } = stages().find((one) => one.id === 'slipper')!;
  for (const early of [0, 4, 8, 12]) {
    const it = new Chase('slipper', 'alex', 0), staging = new Staging(stage, []), begins = new Set<number>();
    let pressed = 0;
    for (let now = 1; now < 900; now++) {
      const view = it.view();
      if (view.part === 'pick' && now === view.at + 20) it.act({ part: view.part, at: now, pick: 1 }, now);
      const mark = view.part === 'round' ? view.marks?.find((one) => one.hit === undefined) : undefined;
      if (mark && now >= mark.at - (pressed ? early : 0)) { it.act({ part: view.part, at: now }, now); pressed++; }
      if (it.tick(now, true)) break;
      const after = it.view(), film = onFilm({ tick: now, phase: 'playing', moment: after }, now);
      staging.tick(film.state.moment as ChaseView, film.tick);
      if (after.part === 'round' && staging.eye) begins.add(staging.eye.since);
      if (after.part !== 'round' && pressed) break;
    }
    assert.equal(begins.size, 1, `${early} early: ${[...begins]}`);
  }
});

test('behind the door with the phone gone for good: they keep still, as if HOLD were held', () => {
  const it = new Chase('bath', 'alex', 0);
  let there = true, dark = 0;
  for (let now = 1; now < 2000; now++) {
    if (it.view().part === 'pick' && now === it.view().at + 20) it.act({ part: 'pick', at: now, pick: 1 }, now);
    if (it.view().part === 'dark') there = false;
    if (it.tick(now, there)) break;
    const view = it.view();
    if (view.part === 'dark' && !view.waits && !there) { dark++; assert.ok(view.held); }
  }
  assert.ok(dark > 50);
});
