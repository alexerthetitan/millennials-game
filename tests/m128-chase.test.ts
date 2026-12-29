// M-128: chases with choices: parts, choices, presses in time, holding, how close he gets, a phone that goes; and the short struggle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { useLayout } from '../shared/level/layout.ts';
import { Chase } from '../server/chase.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { CHASE, CHASES, DANGER, STRUGGLE, type ChaseId, type ChaseScript, type ChaseView, type Danger } from '../shared/chases.ts';
import { ACTS, CHARACTERS, HZ, TICK_MS, type Character } from '../shared/constants.ts';
import { kneeLands } from '../shared/shouldersounds.ts';
import { landmarks, onStairs, roomAt, type Point } from '../shared/level/apartment.ts';
import { within } from '../shared/level/clearance.ts';
import { blocked } from '../shared/level/motion.ts';
import { fits, freed, gone, REELS, shoulderAt, shoulderEye, shouldering, told } from '../shared/level/shoulder.ts';
import { HELD, LOOSE, TAKEN, TIGHT, TIGHT_FEET } from '../shared/level/shoulderpath.ts';
import { createShouldered } from '../shared/players/shouldered.ts';
import { readClips, type SlapClip } from '../shared/players/slaps.ts';
import type { SlapPose } from '../shared/players/slapping.ts';
import { onFilm } from '../shared/slowmo.ts';
import { Quaternion, Vector3 } from 'three';
import { shotOf } from '../shared/moment.ts';
import { clips, skeleton } from './clip-path.ts';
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

const SHUT = ['bath', 'bath2', 'sebi', 'gaming', 'andrei', 'living', 'kitchen'];
test('the struggle finds floor for both and for the camera wherever he catches them, also on the landing', () => {
  for (const closed of [[], ['andrei'], SHUT]) for (let x = 1; x < 13; x += .7) for (let z = .6; z < 13; z += .7) {
    const at = { x, z }, own = roomAt(at), inside = within(at, own);
    if (blocked(at, closed) || !inside && !onStairs(at)) continue;
    const stand = shoulderAt(at, closed), { sebi, victim } = shouldering(stand), eye = shoulderEye(stand);
    assert.ok(fits(stand, closed), `${x} ${z}: something is in their way or before the camera`);
    // (Little floor has room for the clip, not for somebody who walks: they are put on free floor afterwards.)
    for (const p of [sebi, victim, eye]) assert.ok((p === eye || stand.tight || !blocked(p, closed)) && within(p, stand.room), `${x} ${z} ${stand.room}`);
    assert.ok(stand.far >= (stand.tight ? 1.2 : 1.5), `${x} ${z} ${stand.far}`);
    const after = freed(stand, closed);
    for (const p of [after.sebi, after.victim]) assert.ok(!blocked(p, closed) && within(p), `${x} ${z}: no floor afterwards`);
    assert.ok(Math.hypot(after.sebi.x - after.victim.x, after.sebi.z - after.victim.z) > .5, `${x} ${z}: on top of each other`);
  }
});

const library = async (who: Character) => {
  const all = { sebi: new Map<string, SlapClip>(), [who]: new Map<string, SlapClip>() } as Record<string, Map<string, SlapClip>>;
  for (const [whose, file] of [['sebi', 'shared/sebi/moves.glb'], ['sebi', 'shared/players/carry/sebi.glb'], [who, `shared/players/moves/${who}.glb`], [who, `shared/players/carry/${who}.glb`]]) for (const [name, clip] of readClips(await clips(file))) all[whose].set(name, clip);
  return (whose: string, name: string) => all[whose]?.get(name);
};
/** Plays it: every tick, what is shown, on the picture's time. `drops`: the phone goes away in the middle. */
function plays(presses: string, drops: boolean, each: (view: ReturnType<Chase['view']>, tick: number) => void, { nth = 0, returns = 0, times = 0, tight = false, them = 'alex' as Character } = {}) {
  const stand = { x: 0, z: 0, yaw: Math.PI, room: 'living', side: 1, far: 2, ...(tight ? { tight: true as const, chose: 'tight' } : {}) } as const, chase = new Chase('struggle', them, 0, { stand, nth, returns, times });
  for (let tick = 0; tick < 500; tick++) {
    const view = chase.view(), n = view.marks?.findIndex((m) => m.hit === undefined) ?? -1;
    if (n >= 0 && tick >= view.marks![n].at && presses[n] === 'h') chase.act({ part: view.part, at: view.marks![n].at }, tick);
    const now = chase.view(), film = onFilm({ phase: 'playing', tick, moment: now }, tick);
    each(film.state.moment as typeof now, film.tick);
    if (chase.tick(tick + 1, !(drops && now.part !== 'held' && tick - now.at === 6 && !now.waits || drops && now.waits && tick % 5))) break;
  }
}
const PLANS = ['hhh', 'mhh', 'hmh', 'hhm', 'mm', 'hmm'];

test('the struggle: bodies and camera go on without a jump, also past a phone that is away, and a page that joins later sees the same', async () => {
  const clip = await library('alex'), body = { x: 0, z: 0, yaw: Math.PI };
  // The hips of the last clip that has all of the weight, and the whole pose's place.
  const at = (pose: SlapPose) => { let out = [0, 0, 0]; for (let it: SlapPose | undefined = pose; it; it = it.over) { const hips = it.clip.find((t) => t.bone === 'Hips' && t.what === 'position')?.at(it.t); if (hips) out = out.map((v, i) => v + (hips[i] - v) * it!.weight); } return [out[0] + pose.x, out[1], out[2] + pose.z]; };
  // M-199: on little floor too, and the last time, with nothing to press.
  for (const [presses, drops, how] of [{}, { tight: true }, { times: STRUGGLE.escapes }, { tight: true, times: STRUGGLE.escapes }].flatMap((how) => (how.times ? [''] : PLANS).flatMap((it) => [[it, false, how], [it, true, how]] as const))) {
    const page = createShouldered(clip), name = `${presses}${drops ? ', a phone away' : ''}${how.tight ? ', tight' : ''}${how.times ? ', the last' : ''}`, parts = new Set<string>();
    let was: { sebi: number[]; caught: number[]; went: number } | undefined;
    plays(presses, drops, (view, tick) => {
      parts.add(view.part);
      const look = (update: typeof page) => { const it = update({ phase: 'playing', tick, moment: view, sebi: body } as unknown as Snapshot, tick * 50, () => body as never)!; return { sebi: at(it.sebi), caught: at(it.caught!), went: gone(view, tick) }; };
      const is = look(page), off = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
      if (was) {
        assert.ok(off(is.sebi, was.sebi) < .16 && off(is.caught, was.caught) < .36, `${name}: the bodies at ${tick.toFixed(1)}: ${off(is.sebi, was.sebi).toFixed(2)} ${off(is.caught, was.caught).toFixed(2)}`);
        assert.ok(Math.abs(is.went - was.went) < .13, `${name}: the camera at ${tick}`);
      }
      const said = [...view.before ?? [], ...view.marks ?? []].findLast((m) => m.said !== undefined)?.said, joined = look(createShouldered(clip));
      // (A press it has only just heard of is drawn from its beginning.)
      if (said === undefined || tick - said > .3 * HZ) assert.ok(off(joined.sebi, is.sebi) < .06 && off(joined.caught, is.caught) < .12, `${name}: joined at ${tick}, ${view.part}`);
      was = is;
    }, how);
    assert.ok(parts.has(how.times || /m.*m/.test(presses) ? 'taken' : 'loose'), name);
  }
});

test('the struggle: his steps are the clips\' own, and nobody gets further than the floor that was looked for', async () => {
  const their = new Map(await Promise.all(CHARACTERS.map(async (who) => [who, await library(who)] as const))), clip = their.get('alex')!;
  for (const [i, name] of ['Stagger', 'LoadSway'].entries()) {
    const hips = clip('sebi', name)!.find((t) => t.bone === 'Hips' && t.what === 'position')!, from = Array.from(hips.at(0)), to = Array.from(hips.at(REELS[i].long));
    assert.ok(Math.hypot(to[0] - from[0] - REELS[i].left, to[2] - from[2] - REELS[i].ahead) < .03, name);
  }
  const body = { x: 0, z: 0, yaw: Math.PI };
  // The three others in the ways that go furthest: the table is made from all of them in every way.
  for (const tight of [false, true]) for (const them of CHARACTERS) for (const nth of [0, 1, 2]) for (const returns of them === 'alex' ? [0, 1, 3] : [0]) for (const presses of returns ? [...PLANS, 'mmh', 'mmm'] : PLANS) {
    const page = createShouldered(their.get(them)!);
    plays(presses, false, (view, tick) => {
    const it = page({ phase: 'playing', tick, moment: view, sebi: body } as unknown as Snapshot, tick * 50, () => body as never)!, path = tight ? [...TIGHT, ...TIGHT_FEET] : view.part === 'held' ? HELD : [...HELD, ...view.part === 'loose' ? LOOSE : TAKEN];
    const his = posed('shared/sebi/phone/sebi.glb', it.sebi), on = shoulder('shared/sebi/phone/sebi.glb', it.sebi), dx = it.rides ? (on.x - it.rides.at[0]) * it.rides.weight : 0, dz = it.rides ? (on.z - it.rides.at[2]) * it.rides.weight : 0;
    // (They hang on his shoulder wherever it is, as shared/world.ts has them.)
    for (const [who, list] of [['sebi', his], [them, posed(`shared/players/phone/${them}.glb`, it.caught!).map((p) => ({ ...p, x: p.x + dx, z: p.z + dz }))]] as const) for (const p of list)
      assert.ok(path.some(([left, ahead]) => Math.hypot(left - p.x, ahead - p.z) < .16), `${presses} ${nth} ${returns}, ${who} ${p.name} at ${tick.toFixed(1)}: ${p.x.toFixed(2)} ${p.z.toFixed(2)}`);
    }, { nth, returns, them, tight });
  }
});
const models = new Map<string, ReturnType<typeof skeleton>>();
/** Heads, hands and feet of a pose, in the world. */
function posed(file: string, pose: SlapPose) {
  const root = models.get(file) ?? skeleton(file), q = new Quaternion();
  models.set(file, root);
  for (let it: SlapPose | undefined = pose; it; it = it.over) for (const { bone, what, at } of it.clip) {
    const b = root.getObjectByName(bone), to = at(it.t);
    if (!b) continue;
    if (what === 'position') b.position.lerp(new Vector3(to[0], to[1], to[2]), it.weight); else b.quaternion.slerp(q.set(to[0], to[1], to[2], to[3]), it.weight);
  }
  root.updateMatrixWorld(true);
  return ['Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'].map((name) => { const v = root.getObjectByName(name)!.getWorldPosition(new Vector3()); return { name, x: v.x + pose.x, z: v.z + pose.z }; });
}

/** His right shoulder as he is posed now: what they ride on. */
function shoulder(file: string, pose: SlapPose) {
  const at = (name: string) => models.get(file)!.getObjectByName(name)!.getWorldPosition(new Vector3()), v = at('RightUpperArm').lerp(at('Neck'), .12);
  return { x: v.x + pose.x, z: v.z + pose.z };
}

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
  // (M-184: whoever is in the room with them runs out of it, on their own feet.)
  const aside = during.players.find((p) => p.character === 'rada')!;
  assert.ok(Math.hypot(aside.x - rada.x, aside.z - rada.z) < 2.41 * 10 / HZ, 'they walk, nobody puts them anywhere');
  const ticks = t.run(true);
  assert.ok(ticks < 8 * HZ, `${ticks / HZ} s`);
  t.tick(2);
  assert.equal(t.me.ghost, undefined);
  assert.equal(t.inside.sebi.frozen(), undefined);
  assert.ok(t.inside.sebi.snapshot().slip);
  // The others he lets be nearly as long, whoever is hidden too.
  const torn = (t.inside.sebi as unknown as { torn: Map<Character, number> }).torn;
  assert.equal(torn.size, 4);
  assert.equal(torn.get(who)! - torn.get('rada')!, STRUGGLE.spareTicks - STRUGGLE.othersTicks);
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

test('the same player on his shoulder again: a press has less time each time, and the third time there is nothing to press', () => {
  const run = (times: number, offs: (number | undefined)[], returns = 0) => {
    const c = new Chase('struggle', 'alex', 0, { times, returns }), marks = c.view().marks!.map((m) => m.at);
    for (let now = 0; now < 20 * HZ; now++) { marks.forEach((at, i) => { if (offs[i] !== undefined && now === at + offs[i]!) c.act({ part: 'held', at: now }, now); }); if (c.tick(now, true)) break; }
    return c.end!.won;
  };
  const wide = DANGER.struggle.window;
  // Everybody can: as far off as the first time allows, less two ticks the second time.
  for (const [times, w] of [[0, wide], [1, wide - 2]]) {
    assert.equal(run(times, [w, -w, w]), true, `${times}`);
    assert.equal(run(times, [w + 1, w + 1, 0]), false, `${times}`);
    assert.equal(run(times, [undefined, 0, 0]), times < 1, `one miss, ${times}`);
    assert.equal(run(times, [0, 0, undefined]), times < 1, `the last one missed, ${times}`);
    assert.equal(run(times, [undefined, 0, 0], 1), true, `after a return one more is forgiven, ${times}`);
  }
  assert.ok(wide - 2 >= 3, 'a person can still do it');
  // M-199: torn loose twice; whatever they press and however often they came back, he has them now.
  for (const times of [STRUGGLE.escapes, 7]) for (const returns of [0, 3]) {
    const c = new Chase('struggle', 'alex', 0, { times, returns }), parts = new Set<string>();
    for (let now = 0; now < 20 * HZ; now++) { parts.add(c.view().part); assert.equal(c.view().marks, undefined); c.act({ part: c.view().part, at: now }, now); if (c.tick(now, true)) break; }
    assert.deepEqual([c.end!.won, c.dead, [...parts]], [false, true, ['last', 'taken']]);
    assert.ok(c.end!.tick < 5 * HZ, 'and it is short');
  }
  assert.equal(new Chase('struggle', 'alex', 0).view().times, undefined);
});

test('every knee that lands is heard once, as it lands in the picture; a miss is not', () => {
  for (const [hits, want] of [['hhh', 3], ['hmh', 2], ['hhm', 3], ['mm', 0]] as const) {
    const c = new Chase('struggle', 'alex', 0, { stand: { x: 0, z: 0, yaw: 0, room: 'living', side: 1, far: 2.1 } }), snap = (tick: number) => ({ tick, phase: 'playing', players: [], closed: [], moment: c.view() }) as unknown as Snapshot;
    let before = snap(0); const heard: number[] = [], seen: number[] = [];
    for (let tick = 1; tick < 20 * HZ; tick++) {
      c.view().marks?.forEach((m, i) => { if (m.hit === undefined && tick === m.at && hits[i] === 'h') c.act({ part: c.view().part, at: m.at }, tick); });
      const over = c.tick(tick, true), now = snap(tick);
      if (kneeLands(before, now)) heard.push(tick * TICK_MS / 1000 + .067);
      // When it lands on the screen, two ticks behind the server.
      for (let k = 0; k < 10; k++) { const film = onFilm(now, tick - 2 + k / 10), it = film.state.moment as ChaseView, story = told(it, (film.tick - it.since) * TICK_MS / 1000), n = story.rings.filter((g) => g.hit && g.at !== undefined && story.t >= g.at).length; if (n > seen.length) seen.push((tick + k / 10) * TICK_MS / 1000); }
      before = now;
      if (over) break;
    }
    assert.equal(heard.length, want, hits);
    heard.forEach((at, i) => assert.ok(Math.abs(at - seen[i]) <= .05, `${hits} ${i}: heard ${at.toFixed(3)}, seen ${seen[i]?.toFixed(3)}`));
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
