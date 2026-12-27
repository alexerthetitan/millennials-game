// M-165: chase 12, held by the ankle: when the ending begins it, and what comes of each answer.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Finale } from '../server/finale.ts';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import { CLUTCH } from '../shared/act5/stage.ts';
import { ANKLE_SOUNDS } from '../shared/act5/sounds.ts';
import { cues } from '../shared/cues.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { ANVIL } from '../shared/finale.ts';
import { landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { freeNear } from '../shared/level/motion.ts';
import { chaseOf } from '../shared/moment.ts';

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; hidden?: string; carrying?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; sebi: Omit<Sebi, 'pose'> & { pose: Point & { yaw: number } }; closed: string[]; dark: string[]; finale?: Finale;
  red: { thermostat: string; at?: Point }; climb?: { floor: number }; beginEnding(): void };
const face = (a: Point, b: Point) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

/** 16 °C, up and down the stairs, and it hangs again. */
function setup(characters = ['alex', 'rada']) {
  const room = new Room('FINA');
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

/** 22.5 °C, one of them in the hall with it, and a minute since the last scare. */
function clutch(characters?: string[]) {
  const t = setup(characters);
  t.until(() => t.at().finale!.phase === 'chase', 30);
  t.table();
  t.take('alex');
  t.until(() => !t.at().moment && t.inside.sebi.afoot, 30);
  const inside = t.inside as typeof t.inside & { moments: { last: number }; red: { thermostat: string } };
  const ready = () => { t.session('alex').carrying = 'thermostat'; inside.red.thermostat = 'carried'; inside.round.temperature = CLUTCH.from; inside.moments.last = -1e9; t.place('alex', { x: 5.8, z: 6.5 }); };
  const heard: string[] = [];
  /** `off`: ticks beside the ring's middle. */
  const play = (pick: 0 | 1 | undefined, off = 0) => {
    const parts: string[] = [];
    heard.length = 0;
    let n = 0;
    while (t.at().moment && n++ < 60 * HZ) {
      const { moment, tick: now } = t.at(), it = chaseOf(moment)!;
      if (parts.at(-1) !== it.part) parts.push(it.part);
      if (it.part === 'held' && it.picked === undefined && pick !== undefined && now >= it.at + 10) t.room.chaseAct('p0', { part: it.part, at: now, pick });
      for (const mark of it.marks ?? []) if (mark.hit === undefined && now === mark.at + off) t.room.chaseAct('p0', { part: it.part, at: now });
      const was = t.at();
      t.tick();
      heard.push(...cues(was, t.at()).map((c) => c.name));
    }
    return parts;
  };
  return { ...t, ready, play, heard, moments: inside.moments };
}

test('it begins in the hall from 22.5 °C, for whoever carries it, and once', () => {
  const t = clutch();
  t.ready();
  t.inside.round.temperature = CLUTCH.from - 1;
  t.tick();
  assert.equal(t.at().moment, undefined, 'too cold');
  t.ready();
  t.moments.last = t.at().tick - 30 * HZ;
  t.tick();
  assert.equal(t.at().moment, undefined, 'half a minute after the last one');
  t.ready();
  t.place('alex', landmarks.patrol.living);
  t.tick();
  assert.equal(t.at().moment, undefined, 'in another room');
  t.ready();
  t.tick();
  assert.equal(chaseOf(t.at().moment)!.id, 'ankle');
  assert.equal(chaseOf(t.at().moment)!.who, 'alex');
  assert.deepEqual(t.play(1), ['run', 'held', 'keep', 'kick', 'free']);
  t.ready();
  t.tick();
  assert.equal(t.at().moment, undefined, 'once in an ending');
});

test('KEEP: they have it afterwards, and he is down', () => {
  const t = clutch();
  t.ready(); t.tick(); t.play(1);
  assert.equal(t.session('alex').carrying, 'thermostat');
  assert.equal(t.inside.red.thermostat, 'carried');
  assert.ok(!t.session('alex').ghost);
  assert.ok(!t.inside.sebi.afoot);
  assert.ok(t.session('alex').pose.z > 8.5, 'down the hall');
  t.until(() => t.inside.sebi.afoot, 10);
});

test('no answer is KEEP; only the one he has by the ankle answers', () => {
  const t = clutch();
  t.ready(); t.tick();
  while (chaseOf(t.at().moment)!.part === 'run') t.tick();
  const it = chaseOf(t.at().moment)!;
  t.room.chaseAct('p1', { part: it.part, at: t.at().tick, pick: 0 });
  t.tick();
  assert.equal(chaseOf(t.at().moment)!.picked, undefined);
  assert.ok(t.play(undefined).includes('keep'));
});

test('THROW: a friend has it; alone, it lies down the hall', () => {
  const t = clutch();
  t.ready(); t.tick();
  assert.ok(t.play(0).includes('throw'));
  assert.equal(t.session('alex').carrying, undefined);
  t.until(() => t.session('rada').carrying === 'thermostat', 5);
  assert.equal(t.inside.red.thermostat, 'carried');
  const one = clutch(['alex']);
  one.ready(); one.tick(); one.play(0);
  assert.equal(one.inside.red.thermostat, 'floor');
  assert.equal(roomAt(one.inside.red.at!), 'hall');
});

for (const [name, pick] of [['THROW', 0], ['KEEP', 1]] as const) test(`${name} and a missed KICK: dead for good, and the thermostat is not lost`, () => {
  const t = clutch();
  t.ready(); t.tick();
  assert.deepEqual(t.play(pick, 12).slice(-2), ['kick', 'drag']);
  assert.equal(t.session('alex').ghost, true);
  assert.equal(t.session('alex').carrying, undefined);
  if (pick) assert.equal(t.inside.red.thermostat, 'floor'); else t.until(() => t.session('rada').carrying === 'thermostat', 5);
  assert.ok(!t.session('rada').ghost);
});

test('every sound of its parts is heard once, in their order; none of the heel when it missed', () => {
  for (const [pick, off, parts] of [[0, 0, ['run', 'throw', 'free']], [1, 0, ['run', 'keep', 'free']], [1, 12, ['run', 'keep', 'drag']]] as const) {
    const t = clutch();
    t.ready(); t.tick(); t.play(pick, off);
    const want = parts.flatMap((part) => ANKLE_SOUNDS[part].map(([, name]) => name as string)), all = [...t.heard];
    for (const name of new Set(want)) assert.ok(all.filter((n) => n === name).length >= want.filter((n) => n === name).length, `${name} in ${parts}: ${all}`);
    assert.equal(all.filter((n) => n === 'shoveHit').length, want.filter((n) => n === 'shoveHit').length);
    assert.ok(all.includes('heartbeat'));
  }
});

test('KEEP and KICK: he lies there for the ending\'s few seconds, and the bathroom door is open', () => {
  const t = clutch();
  t.inside.closed.push('bath');
  const heats = [...(t.inside as unknown as { open: string[] }).open];
  t.ready(); t.tick();
  assert.ok(t.at().moment);
  assert.ok(!t.inside.closed.includes('bath'));
  assert.deepEqual((t.inside as unknown as { open: string[] }).open, heats, 'no radiator is turned on');
  t.play(1);
  t.tick();
  const { x, z } = t.inside.sebi.pose;
  for (let i = 0; i < 3 * HZ; i++) { t.tick(); assert.ok(!t.inside.sebi.afoot, `up after ${i} ticks`); }
  assert.ok(Math.hypot(t.inside.sebi.pose.x - x, t.inside.sebi.pose.z - z) < .01);
  assert.equal(t.session('alex').carrying, 'thermostat');
});

test('their phone drops in the middle: they still have it when they come back; if they do not, it lies there', () => {
  for (const back of [true, false]) {
    const t = clutch();
    t.ready(); t.tick(5);
    t.room.disconnect('p0');
    assert.equal(t.inside.red.thermostat, 'carried');
    const heard: string[] = [];
    for (let i = 0; i < 2 * HZ; i++) { const was = t.at(); t.tick(); heard.push(...cues(was, t.at()).map((c) => c.name)); }
    assert.ok(heard.filter((n) => n === 'bodyFall').length <= 1 && heard.filter((n) => n === 'heartbeat').length <= 3, String(heard));
    if (back) {
      t.room.join('p0', 'FINA', [...t.inside.sessions].find(([, s]) => s.character === 'alex')![0]);
      t.play(1);
      assert.equal(t.session('alex').carrying, 'thermostat');
      assert.equal(t.inside.red.thermostat, 'carried');
    } else {
      let n = 0;
      while (t.at().moment && n++ < 60 * HZ) t.tick();
      assert.notEqual(t.inside.red.thermostat, 'carried');
      assert.equal(t.session('alex').carrying, undefined);
      assert.ok(!t.session('alex').ghost);
    }
  }
});

test('what was chosen stays in the snapshot: a page that came after the throw knows it', () => {
  for (const pick of [0, 1] as const) {
    const t = clutch();
    t.ready(); t.tick();
    const seen = new Set<unknown>();
    const { tick } = t.room; t.room.tick = () => { tick.call(t.room); const it = chaseOf(t.at().moment); if (it?.part === 'free') seen.add(it.chose); };
    t.play(pick);
    assert.deepEqual([...seen], [pick]);
  }
});
