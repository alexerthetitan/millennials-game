// M-166, chase 8 on the stairs: what is heard, on the clips' clock: each step and palm once, whichever way it goes, and nothing of him while nothing moves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../server/chase.ts';
import { stairSounds } from '../shared/act4/stairsounds.ts';
import type { Drunk } from '../server/adita.ts';
import { Room } from '../server/room.ts';
import { DANGER, type ChaseView } from '../shared/chases.ts';
import { ACTS, HZ, SNATCH } from '../shared/constants.ts';
import { onStairs, stairPoints, WELL } from '../shared/level/apartment.ts';
import { redPoints } from '../shared/level/red.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { through as redDoor } from './burst.ts';

/** Plays it with each UP pressed or not. */
function play(first: boolean, second: boolean) {
  const c = new Chase('stairs', 'alex', 0, { danger: DANGER.stairs, nth: 0 }), heard: string[] = [], parts: string[] = [];
  let was: Snapshot | undefined;
  for (let now = 0; now < 900; now++) {
    const it = c.view();
    if (parts.at(-1) !== it.part) parts.push(it.part);
    if (it.marks?.some((m) => m.hit === undefined && m.at === now) && (it.part === 'trip' ? first : second)) c.act({ part: it.part, at: now }, now);
    const is = { phase: 'playing', tick: now, moment: structuredClone(c.view()) } as unknown as Snapshot;
    // (The same tick can come twice: heard once.)
    if (was) for (const [at, name] of [...stairSounds(was, is), ...stairSounds(is, is)]) heard.push(`${c.view().part} ${name} ${at}`);
    was = is;
    if (c.tick(now, true)) return { heard, parts };
  }
  throw new Error('it ends');
}
const count = (list: string[], what: string) => list.filter((it) => it.includes(what)).length;

test('M-193, KICK in time: the sole in his belly, he comes down the steps, and on they go', () => {
  const { heard, parts } = play(true, false);
  assert.deepEqual(parts, ['run', 'flight', 'trip', 'kick', 'falls']);
  assert.equal(count(heard, 'palmDown'), 2);
  assert.equal(count(heard, 'clothesDrop'), 0);
  assert.deepEqual([count(heard, 'kick shoveHit'), count(heard, 'falls bodyFall')], [1, 1]);
  assert.ok(count(heard, 'falls runStair') >= 4, heard.join());
  assert.equal(new Set(heard).size, heard.length);
});
test('missed twice: both palms, the knees, his fist and the jerk, in that order', () => {
  const { heard, parts } = play(false, false), end = heard.map((it) => it.split(' ')[1]);
  assert.deepEqual(parts, ['run', 'flight', 'trip', 'down', 'taken']);
  assert.equal(count(heard, 'palmDown'), 2);
  assert.ok(end.indexOf('bodyFall') < end.indexOf('clothesDrop') && end.indexOf('clothesDrop') < end.indexOf('shoveHit'));
  assert.equal(count(heard, 'taken runStair'), 0, 'they do not run any more');
});

test('missed once, then up: off both palms, and they run; he never has them', () => {
  const { heard, parts } = play(false, true);
  assert.deepEqual(parts, ['run', 'flight', 'trip', 'down', 'flee']);
  assert.equal(count(heard, 'palmDown'), 2);
  assert.equal(count(heard, 'clothesDrop'), 0);
  assert.ok(count(heard, 'flee runStair') >= 3, heard.join());
});

// ── What begins it in a game (server/room.ts) ──
type Session = { character: string | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; carrying?: string };
interface Inside { sessions: Map<string, Session>; round: { temperature: number; elapsed: number }; moment?: { kind: string; view(): ChaseView; act(what: object, now: number): void }
  climb?: { floor: number; adita: Drunk; done?: number; walk?: { turned: boolean; under: Set<unknown> } }; red: { thermostat: string; found: string[] }; phase: string
  leave(s: Session, creak: boolean): void; arrive(floor: number): void; moments: { note(now: number, by: string): void }; again(n: number): { ok: boolean } }
/** Everybody on the landing of `floor`, the way up free. */
function climbing(floor: number, characters = ['alex', 'rada']) {
  const room = new Room('FLED');
  room.story = ['stairs'];
  characters.forEach((c, i) => { room.join('p' + i, 'FLED'); room.pick('p' + i, c); });
  assert.equal(room.start().ok, true);
  // M-200: nobody comes to help.
  (room as unknown as { friends: { help(): undefined } }).friends.help = () => undefined;
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!, run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  inside.round.temperature = ACTS.horror;
  run(1);
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session('alex').carrying = 'thermostat';
  session('alex').pose = { ...redPoints.entry, yaw: 0 };
  inside.leave(session('alex'), false);
  redDoor(room);
  run(SNATCH.stillTicks + 1);
  for (let f = 1; f <= floor; f++) inside.arrive(f);
  run(61 * HZ);
  inside.climb!.done = inside.round.elapsed;
  characters.forEach((c, i) => { session(c).pose = { ...stairPoints.arrive[i], yaw: 0 }; });
  run(1);
  /** This one is so far up the steps. */
  const up = (who: string, by: number) => { session(who).pose = { x: WELL.x + by, z: stairPoints.up.z, yaw: 0 }; run(1); };
  /** To the end of it; `presses`: which UP is pressed. */
  const through = (...presses: string[]) => {
    const parts: string[] = [], floors: number[] = [];
    for (let n = 0; inside.moment?.kind === 'chase'; n++) {
      assert.ok(n < 900, 'it ends');
      const it = inside.moment.view(), now = inside.round.elapsed;
      if (it.part !== 'run' && inside.climb!.walk) assert.ok(!inside.climb!.walk.under.has(session(it.who)), 'the screens have them at the new landing, not a storey below');
      if (parts.at(-1) !== it.part) { parts.push(it.part); floors.push(inside.climb!.floor); }
      if (it.marks?.some((m) => m.hit === undefined && m.at === now + 1) && presses.includes(it.part)) inside.moment.act({ part: it.part, at: now }, now);
      for (const [i] of characters.entries()) room.input('p' + i, { x: 0, z: 0, yaw: 0, seq: now + 1 });
      room.tick();
    }
    return { parts, floors };
  };
  return { room, inside, session, run, up, through };
}

test('it begins on the way from floor 1 to 2, for the first of them, and they come out on the landing of floor 2', () => {
  const t = climbing(1);
  t.inside.climb!.adita.say('A01', t.inside.round.elapsed);
  t.up('rada', .3);
  assert.ok(t.inside.climb!.walk, 'they are on their way');
  assert.equal(t.inside.moment, undefined, 'not on the first step');
  t.up('rada', 1);
  assert.equal((t.inside.moment as Inside['moment'])?.view().who, 'rada');
  assert.equal(t.inside.climb!.adita.view(t.inside.round.elapsed)?.line, undefined, 'the drunk does not talk over it');
  const { parts, floors } = t.through('trip');
  assert.deepEqual(parts, ['run', 'flight', 'trip', 'kick', 'falls']);
  assert.equal(floors[0], 1, 'the lower flight goes up from floor 1');
  assert.equal(t.inside.climb!.floor, 2);
  assert.ok(!t.session('rada').ghost);
  assert.ok(onStairs(t.session('rada').pose) && t.session('rada').pose.x < WELL.x, 'she stands on the landing');
  assert.ok(t.inside.climb!.walk, 'the other one still comes up');
  t.up('alex', 1);
  assert.equal(t.inside.moment, undefined, 'once');
});
test('on no other floor; right after another scare too (M-180: there is only this one way up)', () => {
  for (const floor of [2, 3]) { const t = climbing(floor); t.up('alex', 1); assert.equal(t.inside.moment, undefined, `from floor ${floor}`); }
  const t = climbing(1);
  t.inside.moments.note(t.inside.round.elapsed, 'scare');
  t.up('alex', 1);
  assert.notEqual(t.inside.moment, undefined);
});
test('two misses: dead, what they carried lies up there, and the way back is to floor 1 with its way up free', () => {
  const t = climbing(1, ['alex']);
  t.up('alex', 1);
  assert.deepEqual(t.through().parts, ['run', 'flight', 'trip', 'down', 'taken']);
  assert.ok(t.session('alex').ghost);
  assert.notEqual(t.session('alex').carrying, 'thermostat');
  for (let i = 0; i < 60 * HZ && t.inside.phase !== 'lost'; i++) t.run(1);
  assert.equal(t.inside.phase, 'lost');
  assert.equal(t.inside.again(0).ok, true);
  assert.equal(t.inside.climb!.floor, 1);
  assert.notEqual(t.inside.climb!.done, undefined, 'floor 1 is not searched again');
  assert.ok(!t.session('alex').ghost);
});

test('after a return the second miss is still death; got away once, he does not come there again', () => {
  for (const returns of [1, 2]) {
    const chase = new Chase('stairs', 'alex', 0, { returns });
    for (let n = 0; n < 900 && !chase.tick(n, true); n++);
    assert.equal(chase.dead, true, `${returns} returns`);
  }
  const t = climbing(1);
  t.up('rada', 1);
  t.through('trip');
  t.inside.climb!.walk = undefined;
  t.inside.arrive(1);
  t.run(61 * HZ);
  t.inside.climb!.done = t.inside.round.elapsed;
  t.up('rada', 1);
  assert.equal(t.inside.moment, undefined);
});
