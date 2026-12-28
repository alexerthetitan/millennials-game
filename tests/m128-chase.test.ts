// M-128: chases with choices: parts, choices, presses in time, holding, how close he gets, a phone that goes; and the short struggle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { useLayout } from '../shared/level/layout.ts';
import { Chase } from '../server/chase.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { CHASE, CHASES, DANGER, STRUGGLE, type ChaseId, type ChaseScript, type ChaseView, type Danger } from '../shared/chases.ts';
import { ACTS, HZ, type Character } from '../shared/constants.ts';
import { landmarks, onStairs, roomAt, rooms, type Point } from '../shared/level/apartment.ts';
import { within } from '../shared/level/clearance.ts';
import { blocked } from '../shared/level/motion.ts';
import { clear, gone, struggleAt, struggleEye, struggling } from '../shared/level/struggle.ts';
import { AT, createStruggling, HIM, OFF, SHORT } from '../shared/players/struggling.ts';
import { shotOf } from '../shared/moment.ts';
import { clips, pathOf, skeleton } from './clip-path.ts';
import { timeline } from '../shared/interpolation.ts';
import type { Snapshot } from '../shared/protocol.ts';

const SCRIPT: ChaseScript = { first: 'pick', caught: 'caught', parts: {
  pick: { do: 'choose', ticks: 60, ways: [{ word: 'pull', to: 'press' }, { word: 'pull', to: 'press', costs: 1 }], silent: 1 },
  press: { do: 'press', ticks: 60, word: 'pull', marks: [[20, 40], [24, 50]], next: 'hold' },
  hold: { do: 'hold', ticks: 50, word: 'pull', from: 10, next: 'away' },
  caught: { do: 'watch', ticks: 20, next: 'away' },
} };
const EASY: Danger = { kills: true, steps: 3, miss: 1, silent: 1, window: 4 };

/** Plays it: `does` is asked every tick what the player does; `there`: whether their phone is. */
function play(does: (it: ChaseView, tick: number, c: Chase) => void, danger = EASY, { there = () => true, nth = 0 }: { there?: (tick: number) => boolean; nth?: number } = {}) {
  const c = new Chase('struggle', 'alex', 0, { script: SCRIPT, danger, nth }), parts = new Set<string>();
  let now = 0;
  for (; now < 60 * HZ; now++) {
    parts.add(c.view().part);
    if (there(now)) does(c.view(), now, c);
    if (c.tick(now, there(now))) break;
  }
  assert.ok(now < 60 * HZ, 'it ends');
  return { c, parts: [...parts], now };
}
const good = (off = 0, pick: 0 | 1 = 0) => (it: ChaseView, now: number, c: Chase) => {
  if (it.part === 'pick' && it.picked === undefined && now === it.at + 20) c.act({ part: it.part, at: now, pick }, now);
  if (it.marks?.some((m) => m.hit === undefined && m.at + off === now)) c.act({ part: it.part, at: now }, now);
  if (it.part === 'hold' && !it.held) c.act({ part: it.part, at: now, hold: true }, now);
};

// The furniture as Xer has placed it.
useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));

test('everything right: away, and he is no closer', () => {
  const { c, parts } = play(good());
  assert.deepEqual(parts, ['pick', 'press', 'hold']);
  assert.deepEqual([c.end!.won, c.dead, c.closer], [true, false, 0]);
});

test('a worse choice, a missed press, no answer: each brings him closer, and at none left he has them', () => {
  assert.equal(play(good(0, 1)).c.closer, 1);
  assert.equal(play(good(0, 1)).c.end!.won, true);
  const none = play(() => {});
  assert.deepEqual([none.c.end!.won, none.c.dead, none.parts.at(-1)], [false, true, 'caught']);
  assert.equal(play(() => {}, { ...EASY, kills: false }).c.dead, false, 'before 16 °C nobody dies');
  assert.equal(play(good(0, 1), { ...EASY, steps: 1 }).c.dead, true, 'a very critical one: the first mistake');
  assert.equal(play(good(), { ...EASY, steps: 1 }).c.dead, false);
});

test('a press counts within its window, by the tick the phone showed; the first one decides; tapping away does not win', () => {
  for (const off of [-EASY.window, 0, EASY.window]) assert.equal(play(good(off)).c.closer, 0, String(off));
  for (const off of [-EASY.window - 1, EASY.window + 1]) assert.equal(play(good(off), { ...EASY, steps: 9 }).c.closer, 2, String(off));
  const late = play((it, now, c) => {
    good(99)(it, now, c);
    const mark = it.marks?.find((m) => m.hit === undefined && m.at + 6 === now);
    if (mark) c.act({ part: it.part, at: mark.at }, now);
  });
  assert.equal(late.c.closer, 0, 'sent in time, there .3 s later');
  const mash = play((it, now, c) => { good()(it, now, c); if (it.part === 'press') c.act({ part: it.part, at: now }, now); }, { ...EASY, steps: 9 });
  assert.equal(mash.c.closer, 2);
  // The real rings of the struggle: one press too late is one miss, not two.
  for (const nth of [0, 1, 2]) for (const by of [6, 7, 8, 9]) {
    const c = new Chase('struggle', 'alex', 0, { nth });
    for (let now = 0; now < 20 * HZ; now++) {
      c.view().marks?.forEach((m, i) => { if (m.hit === undefined && now === m.at + (i ? 0 : by)) c.act({ part: 'held', at: now }, now); });
      if (c.tick(now, true)) break;
    }
    assert.deepEqual([c.end?.won, c.closer], [true, 1], `${nth} ${by}`);
  }
});

test('letting go costs, a wrong message does nothing, and the next time the presses come at other moments', () => {
  const off = play((it, now, c) => { good()(it, now, c); if (it.part === 'hold' && now >= it.at + 20) c.act({ part: it.part, at: now, hold: false }, now); }, { ...EASY, steps: 9 });
  assert.ok(off.c.closer >= 2 && off.c.closer <= 4, String(off.c.closer));
  const c = new Chase('struggle', 'alex', 0, { script: SCRIPT, danger: EASY });
  for (const what of [undefined, {}, { part: 'pick', at: NaN, pick: 0 }, { part: 'hold', at: 1, pick: 0 }, { part: 'pick', at: 1, pick: 7 }]) c.act(what as never, 1);
  assert.equal(c.view().picked, undefined);
  const marks = (nth: number) => { let at = ''; play((it, now, c2) => { good()(it, now, c2); if (it.marks) at = it.marks.map((m) => m.at - it.at).join(); }, EASY, { nth }); return at; };
  assert.deepEqual([marks(0), marks(1), marks(2)], ['20,40', '24,50', '20,40']);
  assert.equal(play(good(), EASY, { nth: 1 }).c.closer, 0);
});

test('after returns the windows are wider: a ring let go by and an early press for the next are one miss, not two', () => {
  for (const returns of [0, 1, 2, 3]) for (const nth of [0, 1, 2]) for (const late of [0, 2, 3]) {
    const c = new Chase('struggle', 'alex', 0, { nth, returns }), wide = DANGER.struggle.window + Math.min(returns, CHASE.eased), marks = c.view().marks!.map((m) => m.at);
    for (let now = 0; now < 20 * HZ; now++) {
      for (const at of [marks[1] - wide, marks[2]]) if (now === at + late) c.act({ part: 'held', at }, now);
      if (c.tick(now, true)) break;
    }
    assert.deepEqual([c.end!.won, c.closer], [true, 1], `${returns} ${nth} ${late}`);
  }
});

test('M-123, after a return: one mistake more is forgiven, and a press may be further off, up to a limit', () => {
  const steps = (returns: number, off: number) => { const c = new Chase('struggle', 'alex', 0, { returns });
    for (let now = 0; now < 20 * HZ; now++) { if (c.view().marks?.some((m) => m.hit === undefined && now === m.at + off)) c.act({ part: 'held', at: now }, now); if (c.tick(now, true)) break; }
    return [c.end!.won, c.closer, c.view().eased]; };
  const wide = DANGER.struggle.window;
  assert.deepEqual(steps(0, wide + 1), [false, 2, undefined]);
  assert.deepEqual(steps(1, wide + 1), [true, 0, 1]);
  assert.deepEqual(steps(9, wide + CHASE.eased), [true, 0, CHASE.eased]);
  const nothing = new Chase('struggle', 'alex', 0, { returns: 1 });
  for (let now = 0; now < 20 * HZ && !nothing.tick(now, true); now++);
  assert.deepEqual([nothing.end!.won, nothing.closer], [false, DANGER.struggle.steps + 1], 'who does nothing still dies');
});

test('their phone goes: it waits, goes on where it stood when they are back, and by itself the safer way when not', () => {
  const back = play(good(), EASY, { there: (now) => now < 30 || now > 100 }), all = play(good());
  assert.equal(back.c.closer, 0);
  assert.equal(back.now, all.now + 71);
  const gone = play(good(), EASY, { there: (now) => now < 10 });
  assert.deepEqual([gone.c.end!.won, gone.c.closer], [true, 0]);
  assert.ok(gone.now > CHASE.waits);
});

test('every chase in the game: all its ways lead on, end, and give the ring its time', () => {
  for (const [id, script] of Object.entries(CHASES) as [ChaseId, ChaseScript][]) {
    assert.ok(DANGER[id].steps >= 1);
    for (const [name, part] of Object.entries(script.parts)) {
      for (const to of part.do === 'choose' ? part.ways.map((w) => w.to) : [part.next]) assert.ok(to === 'away' || script.parts[to], `${id} ${name} → ${to}`);
      if (part.do === 'press') for (const marks of part.marks) marks.forEach((at, i) => {
        // One tick long (M-115a's push): it waits for its ring, and is over with the press.
        assert.ok(at >= CHASE.lead && (part.ticks === 1 || at + DANGER[id].window <= part.ticks), `${id} ${name} ${at}`);
        if (i) assert.ok(at - marks[i - 1] >= CHASE.lead, `${id} ${name}: two rings at once`);
      });
    }
    assert.ok(script.parts[script.caught]);
  }
});

test('the struggle finds floor for both and for the camera from anywhere in the flat', () => {
  for (const [name, at] of [...Object.entries(landmarks.patrol), ['corner', { x: 5.2, z: 11.8 }]] as [string, Point][]) for (const closed of [[], ['bath', 'bath2', 'sebi', 'gaming', 'andrei', 'living', 'kitchen']]) {
    const stand = struggleAt(at, closed), { sebi, victim } = struggling(stand), eye = struggleEye(stand);
    for (const p of [sebi, victim, eye]) { assert.equal(p === eye ? blocked(p, closed, .1, 1.1) : blocked(p, closed), false, name); assert.equal(roomAt(p), stand.room, name); }
    assert.ok(stand.far >= 1.4, `${name} ${stand.far}`);
    assert.ok(clear(stand, closed), `${name}: a wall in the picture`);
  }
});

test('never outside the walls or behind a shut door, wherever they are caught, also on the landing', () => {
  for (const closed of [[], ['andrei'], ['bath', 'bath2', 'sebi', 'gaming', 'andrei', 'living', 'kitchen']]) for (let x = 1; x < 13; x += .7) for (let z = .6; z < 13; z += .7) {
    const at = { x, z }, own = roomAt(at), inside = within(at, own);
    if (blocked(at, closed) || !inside && !onStairs(at)) continue;
    const stand = struggleAt(at, closed), { sebi, victim } = struggling(stand);
    for (const p of [sebi, victim, struggleEye(stand)]) assert.ok(rooms.find((r) => r.id === stand.room)!.areas.some((a) => p.x >= a.x && p.x <= a.x + a.w && p.z >= a.z && p.z <= a.z + a.d), `${x} ${z} ${stand.room}`);
    assert.ok(clear(stand, closed), `${x} ${z}: a wall in the picture`);
    assert.ok(inside && stand.room === own || !closed.includes(stand.room), `${x} ${z}: shut in ${stand.room}`);
  }
});

test('the struggle: their heads and his hands stay clear of walls, panes and tall furniture all along the drag, wherever it is played', async () => {
  const sebi = skeleton('shared/sebi/phone/sebi.glb'), his = await clips('shared/sebi/moves.glb'), path: ReturnType<typeof pathOf> = [];
  for (const who of ['klax', 'alex', 'rada', 'marica']) path.push(
    ...pathOf(sebi, his, 'Pull_' + who[0].toUpperCase() + who.slice(1), AT[1], OFF, [['Head', .12], ['Head', 0], ['LeftMiddleIntermediate', 0]], HIM, .1),
    // And whoever he drags: the head, from the grip to the end.
    ...pathOf(skeleton(`shared/players/tv/${who}.glb`), await clips(`shared/players/moves/${who}.glb`), 'PullVictim', AT[3], OFF, [['Head', 0]], [0, 0], .1));
  assert.ok(Math.max(...path.map((p) => p.ahead)) > 1.9, 'he does not move');
  for (const closed of [[], ['bath', 'bath2', 'sebi', 'gaming', 'andrei', 'living', 'kitchen']]) for (let x = 1; x < 13; x += .7) for (let z = .6; z < 13; z += .7) {
    if (blocked({ x, z }, closed) || !within({ x, z }, roomAt({ x, z }))) continue;
    const on = struggleAt({ x, z }, closed), sin = Math.sin(on.yaw), cos = Math.cos(on.yaw);
    for (const { t, left, ahead } of path) if (t <= (on.short ? SHORT : OFF)) {
      const p = { x: on.x - sin * ahead - cos * left, z: on.z - cos * ahead + sin * left };
      assert.ok(within(p, on.room) && !blocked(p, closed, .05, .8), `${x} ${z}: ${on.room} at ${t.toFixed(2)}, ${left.toFixed(2)} ${ahead.toFixed(2)}`);
    }
  }
});

test('the struggle: camera and bodies go on without a jump from part to part, also past a phone that is away, and a page that joins later sees the same', () => {
  const stand = struggleAt(landmarks.patrol.living as Point, []), body = { x: stand.x, z: stand.z, yaw: stand.yaw };
  for (const plan of ['hhh', 'mm', 'hmm', 'mhm', 'mhhh', 'hhmhh'].flatMap((it) => [[it, false], [it, true]] as const)) {
    const [presses, drops] = plan, chase = new Chase('struggle', 'alex', 0, { stand }), page = createStruggling(() => []), seen: { tick: number; view: ReturnType<Chase['view']>; x: number; when: number; pulls?: number }[] = [];
    let n = 0;
    const look = (update: ReturnType<typeof createStruggling>, view: ReturnType<Chase['view']>, tick: number) => {
      const it = update({ phase: 'playing', tick, moment: view, sebi: body } as unknown as Parameters<typeof page>[0], tick * 50, () => body as never)!;
      return { x: it.sebi.x, when: it.sebi.t, pulls: it.caught?.over?.t };
    };
    for (let tick = 0; tick < 400; tick++) {
      const view = chase.view(), mark = view.marks?.find((m) => m.hit === undefined);
      if (mark && tick >= mark.at && presses[n] === 'h') { chase.act({ part: view.part, at: mark.at }, tick); n++; } else if (mark && tick > mark.at + DANGER.struggle.window + CHASE.late) n++;
      const now = chase.view();
      seen.push({ tick, view: now, ...look(page, now, tick) });
      if (chase.tick(tick + 1, !(drops && now.part !== 'held' && tick - now.at === 6 && !now.waits || drops && now.waits && tick % 5))) break;
    }
    const name = `${presses}${drops ? ', a phone away' : ''}`;
    assert.ok(seen.some(({ view }) => view.part !== 'held'), name);
    seen.slice(1).forEach((it, i) => {
      const was = seen[i];
      assert.ok(Math.abs(gone(it.view, it.tick) - gone(was.view, was.tick)) < .13, `${name}: the camera at ${it.tick}`);
      assert.ok(Math.abs(it.when - was.when) < .16 && Math.abs(it.x - was.x) < .08, `${name}: the bodies at ${it.tick}: ${was.when} ${it.when}`);
    });
    for (const it of seen.filter(({ view }) => view.part !== 'held')) {
      const joined = look(createStruggling(() => []), it.view, it.tick);
      assert.ok(Math.abs(joined.when - it.when) < .12 && Math.abs(joined.x - it.x) < .06, `${name}: joined at ${it.tick}, ${it.view.part}: ${joined.when} ${it.when}`);
    }
  }
});

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; moment?: { kind: string };
  sebi: { grip?: unknown; holding: boolean; state: string; target?: string; pose: Point & { yaw: number }; frozen(): string | undefined; snapshot(): { slip?: object } } };
function caught(names = ['alex', 'rada']) {
  const room = new Room('LUPT');
  names.forEach((c, i) => { room.join('p' + i, 'LUPT'); room.pick('p' + i, c); });
  room.start();
  const inside = room as unknown as Inside, me = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  let seq = 0;
  const tick = (n = 1) => { while (n--) { names.forEach((_, i) => room.input('p' + i, { x: 1, z: 0, yaw: 0, seq: ++seq })); room.tick(); } };
  inside.round.temperature = ACTS.horror;
  tick(3);
  me.pose = { ...landmarks.patrol.living, yaw: 0 };
  // As keep() leaves it: he has them, and Baia 2 is used up.
  Object.assign(inside.sebi, { holding: true, state: 'EjectPlayer', target: 'alex', grip: { player: { character: 'alex', connected: true, ...me.pose } } });
  tick(2);
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  assert.equal(view()?.id, 'struggle');
  const run = (press: boolean, by = 'p0') => { let n = 0; for (; view() && n < 30 * HZ; n++) { const it = view()!, now = room.snapshot().tick; if (press) for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct(by, { part: it.part, at: now }); tick(); } return n; };
  return { room, inside, me, tick, view, run };
}

test('the struggle: the game stands still, every screen has the picture; torn loose, he is on his back and leaves them alone', () => {
  const t = caught(), before = t.room.snapshot(), rada = before.players.find((p) => p.character === 'rada')!, who: Character = 'alex';
  assert.equal(t.view()!.who, who);
  for (const wall of [true, false]) assert.ok(shotOf(before, before.tick, wall));
  t.tick(10);
  const during = t.room.snapshot();
  assert.equal(during.temperature, before.temperature);
  assert.equal(during.players.find((p) => p.character === 'rada')!.x, rada.x, 'nobody walks');
  const ticks = t.run(true);
  assert.ok(ticks < 6 * HZ, `${ticks / HZ} s`);
  t.tick(2);
  assert.equal(t.me.ghost, undefined);
  assert.equal(t.inside.sebi.frozen(), undefined);
  assert.ok(t.inside.sebi.snapshot().slip);
  t.tick(STRUGGLE.spareTicks / 4);
  assert.equal(t.me.ghost, undefined);
});

test('the struggle lost: they are dead, the round goes on for the other; alone it is over; only their own presses count', () => {
  const t = caught();
  t.run(true, 'p1');
  t.tick(2);
  assert.equal(t.me.ghost, true);
  assert.equal(t.room.snapshot().phase, 'playing');
  const alone = caught(['alex']);
  alone.run(false);
  alone.tick(2);
  assert.equal(alone.room.snapshot().phase, 'lost');
});

test('a page loaded anew in the middle of it: the rings wait until it is drawn', () => {
  const t = caught();
  t.tick(5);
  const at = t.view()!.marks![0].at;
  t.room.disconnect('p0');
  t.room.tick();
  const token = [...t.inside.sessions].find(([, s]) => s === t.me)![0];
  assert.ok(t.room.join('p0', 'LUPT', token).ok);
  assert.equal(t.me.socket, 'p0');
  for (let i = 0; i < 40; i++) t.room.tick();
  assert.equal(t.view()!.marks![0].hit, undefined);
  assert.ok(t.view()!.marks![0].at >= at + 40);
  t.run(true);
  t.tick(2);
  assert.equal(t.me.ghost, undefined, 'then it goes on, and can be won');
});

test('M-117: a press right when the picture shows the ring closed counts, whatever the pages\' clock and the network do', (t) => {
  // The server's real ticks (51.5 ms), a way there and back with jitter, and now and then a stop on it; the press is judged by the tick on the picture.
  for (const [name, trip] of [['at home', (i: number) => 8 + i * 7 % 25], ['poor Wi-Fi', (i: number) => 30 + i * 37 % 90], ['a stop of .2 s', (i: number) => 15 + (i % 60 < 4 ? 200 - i % 60 * 51.5 : 0)]] as const) for (const off of [0, -3, 3]) {
    const state = (tick: number) => ({ tick, players: [] }) as unknown as Snapshot, late: number[] = [], done = new Set<number>();
    const c = new Chase('struggle', 'alex', 200, { script: SCRIPT, danger: DANGER.struggle });
    const clock = timeline(state(0), trip(0)), down: { at: number; tick: number; view: ChaseView }[] = [], up: { at: number; what: Parameters<Chase['act']>[0] }[] = [];
    let tick = 0, view: ChaseView | undefined, picked = false, held = false, hits = 0;
    for (let ms = 1; ms < 40e3 && !c.end; ms++) {
      if (ms >= (tick + 1) * 51.5) {
        tick++;
        up.sort((a, b) => a.at - b.at);
        while (up.length && up[0].at <= ms) { const { what } = up.shift()!; if (what!.at !== undefined) late.push(tick - what!.at!); c.act(what, tick); }
        if (tick >= 200) c.tick(tick, true);
        // One connection: nothing overtakes.
        down.push({ at: Math.max(ms + trip(tick), down.at(-1)?.at ?? 0), tick, view: structuredClone(c.view()) });
        hits = Math.max(hits, (c.view().marks ?? []).filter((m) => m.hit).length);
      }
      while (down.length && down[0].at <= ms) { const it = down.shift()!; clock.push(state(it.tick), it.at); view = it.view; }
      if (ms % 17 || !view || tick < 200) continue;
      const shown = clock.sample(ms).tick, tell = (what: object) => up.push({ at: ms + trip(ms % 97), what: { part: view!.part, at: shown, ...what } });
      if (view.part === 'pick' && !picked && shown > view.at + 20) { picked = true; tell({ pick: 0 }); }
      for (const m of view.marks ?? []) if (m.hit === undefined && !done.has(m.at) && shown >= m.at + off) { done.add(m.at); tell({}); }
      if (view.part === 'hold' && !held && shown >= view.at) { held = true; tell({ hold: true }); }
    }
    t.diagnostic(`${name}, ${off} ticks off: ${hits} of 2, a press reaches the server at most ${Math.max(...late).toFixed(1)} ticks after its picture (${CHASE.late} allowed)`);
    assert.equal(hits, 2, `${name}, ${off} ticks off`);
    assert.deepEqual([c.end?.won, c.closer], [true, 0], name);
  }
});

test('M-159: how somebody died last is told with the win, also after a checkpoint; a new game forgets it', () => {
  const t = caught();
  t.run(false);
  t.tick(3);
  assert.equal(t.me.ghost, true);
  const room = t.room as unknown as { lastDeath: Record<string, string>; phase: string };
  assert.deepEqual(room.lastDeath, { alex: 'struggle' });
  assert.equal(t.room.snapshot().lastDeath, undefined, 'only the film needs it');
  room.phase = 'won';
  assert.deepEqual(t.room.snapshot().lastDeath, { alex: 'struggle' });
  t.room.start();
  assert.deepEqual(room.lastDeath, {});
});
