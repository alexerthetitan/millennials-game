// M-145: act 3's chase: the bookcase in the gaming room.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CHASE, CHASES, DANGER, type ChaseView } from '../shared/chases.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACT3 } from '../shared/act3/chases.ts';
import { act2Eye, SCENES } from '../shared/act2/stage.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { furniture, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, freeNear } from '../shared/level/motion.ts';
import { chaseWords } from '../shared/strings.ro.ts';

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
  assert.deepEqual(parts, ['hall', 'in', 'where', ...PULLS, 'shut', 'closed']);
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
  for (const [how, part] of [[{ way: 0, press: false }, 'dragged'], [{ way: 1, press: false }, 'hauled'], [{ way: 0, then: 1, hold: false }, 'torn'], [{ way: 0, then: 0, press: (n: number) => n < 3 }, 'grabbed']] as const) {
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
