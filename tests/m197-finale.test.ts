// M-197: the finale with the thermostat in hand: every number of players, each with their own buttons, from the hall to the fridge.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Room } from '../server/room.ts';
import { Chase } from '../server/chase.ts';
import { FRIDGE_CHASE } from '../shared/act5/fridge/chase.ts';
import type { Sebi } from '../server/sebi.ts';
import type { Finale } from '../server/finale.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { partOf, turnOf } from '../shared/chases.ts';
import { AFTER, CLIPS, IN_FRIDGE, inFridge, lastEye, lastOne, rolesOf, TAKES } from '../shared/last/scene.ts';
import { FALLEN, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { hideSpots, blocked, freeNear } from '../shared/level/motion.ts';
import { useLayout } from '../shared/level/layout.ts';
import { LIES } from '../shared/act5/fridge/fall.ts';
import box from '../shared/last/box.json' with { type: 'json' };
import { TIPS_FROM } from '../shared/act5/fridge/stage.ts';
import { chaseOf } from '../shared/moment.ts';
import type { AnimationClip as Clip } from 'three';
import { load } from './model-file.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
const ALL = ['alex', 'rada', 'marica', 'klax'];
type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; carrying?: string; hidden?: string; ghost?: boolean };
type Inside = { sessions: Map<string, Session>; round: { temperature: number; progress: number }; sebi: Sebi; closed: string[]; finale?: Finale; red: { thermostat: string; at?: Point }; beginEnding(): void; phase: string };

function game(count: number, heat: number = TIPS_FROM) {
  const room = new Room('LAST'), inside = room as unknown as Inside, cast = ALL.slice(0, count);
  room.story = ['fridge'];
  cast.forEach((c, i) => { room.join('p' + i, 'LAST'); room.pick('p' + i, c); });
  room.start();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  let seq = 0;
  const tick = (n = 1) => { while (n--) { cast.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  inside.round.temperature = ACTS.horror;
  tick();
  cast.forEach((c) => { session(c).pose = { ...freeNear(landmarks.patrol.gaming, inside.closed), yaw: 0 }; });
  inside.red.thermostat = 'hung';
  inside.beginEnding();
  for (let n = 0; n < 40 * HZ && !(inside.finale!.phase === 'chase' && inside.sebi.afoot); n++) tick();
  const chase = () => chaseOf(room.snapshot().moment), holder = () => ALL.find((c) => cast.includes(c) && session(c).carrying === 'thermostat');
  /** Alex has it in the hall and he is right behind. */
  const reach = () => {
    inside.finale!.air = undefined; inside.round.temperature = heat; session('alex').carrying = 'thermostat'; inside.red.thermostat = 'carried'; inside.red.at = undefined;
    cast.forEach((c, i) => { session(c).pose = { ...freeNear([{ x: 7.8, z: 5.6 }, { x: 5.8, z: 6.4 }, { x: 5.8, z: 4.6 }, { x: 5.9, z: 9 }][i], inside.closed), yaw: 0 }; });
    inside.sebi.place({ x: 7.8, z: 6.6 });
    inside.sebi.robbed(room.snapshot().tick, -1);
    for (let n = 0; n < 6 * HZ && !chase(); n++) tick();
  };
  /** Plays on: `pick` says which way at a choice, `hits` whether a button is pressed. Whoever it is not for presses the wrong thing first. */
  const through = (pick: (part: string) => 0 | 1 | undefined, hits: (part: string, who: string) => boolean = () => true) => {
    const seen: string[] = [], pressed: string[] = [];
    for (let n = 0, it = chase(); it && n < 90 * HZ; n++, it = chase()) {
      const now = room.snapshot().tick, part = partOf(it), who = turnOf(it, part), name = it.id === 'pass' ? it.part : it.part;
      if (seen.at(-1) !== name) seen.push(name);
      for (const [i, c] of cast.entries()) if (c !== who) room.chaseAct('p' + i, { part: it.part, at: now, pick: 0 });
      const i = cast.indexOf(who);
      if (part.do === 'choose' && it.picked === undefined && now >= it.at + 10) { const way = pick(it.part); if (way !== undefined) pressed.push(`${it.part}:${who}`), room.chaseAct('p' + i, { part: it.part, at: now, pick: way }); }
      for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now && hits(it.part, who)) { pressed.push(`${it.part}:${who}`); room.chaseAct('p' + i, { part: it.part, at: now }); }
      tick();
    }
    return { seen, pressed };
  };
  return { room, inside, session, tick, reach, chase, holder, through, cast };
}
/** Always on to whoever has not had it; the door held. */
const onwards = (part: string): 0 | 1 => part.startsWith('ends') || part === 'duos' ? 1 : 0;
const KITCHEN = ['place', 'bangs', 'backs', 'what', 'arm', 'bursts', 'push', 'over', 'takes', 'out'];
const RUNS: Record<number, string[]> = {
  1: ['slip'], 2: ['duo', 'duos', 'right1', 'pair', 'pairs', 'slip2'], 3: ['run', 'runs', 'left', 'mid', 'mids', 'across', 'end', 'ends', 'last'], 4: ['run', 'runs', 'left', 'mid', 'mids', 'across', 'end', 'ends', 'last'],
};
for (const count of [1, 2, 3, 4]) test(`${count}: from hand to hand to the kitchen, one alone in there, and over goes the fridge`, () => {
  const t = game(count); t.reach();
  assert.equal(t.chase()?.id, 'pass');
  const { seen, pressed } = t.through(onwards);
  assert.deepEqual(seen, [...RUNS[count], ...KITCHEN]);
  assert.ok(t.holder(), 'somebody has it'); assert.ok(!t.session('alex').ghost);
  const push = pressed.filter((p) => p.startsWith('push')).map((p) => p.split(':')[1]);
  // (M-200: alone the other one is made for a friend nobody plays.)
  assert.equal(push.length, count > 1 ? 2 : 1); assert.equal(new Set(push).size, push.length, 'one push each');
  for (const c of t.cast) { const { pose } = t.session(c); assert.ok(!blocked(pose, t.inside.closed), c); }
  assert.ok(!t.inside.closed.includes('kitchen'));
});
test('four: everybody has had something to press', () => {
  const t = game(4); t.reach();
  assert.equal(new Set(t.through(onwards).pressed.map((p) => p.split(':')[1])).size, 4);
});
test('back to whoever it came from: he has it', () => {
  const t = game(3); t.reach();
  assert.deepEqual(t.through((part) => part === 'mids' ? 1 : 0).seen, ['run', 'runs', 'left', 'mid', 'mids', 'back']);
  assert.equal(t.inside.red.thermostat, 'sebi'); assert.equal(t.holder(), undefined);
});
test('not caught: it lies there, and he goes for it; DODGE too late: he has it, and nobody dies', () => {
  const two = game(2); two.reach(); two.through(onwards, () => false);
  assert.equal(two.inside.red.thermostat, 'floor'); assert.equal(roomAt(two.inside.red.at!), 'hall');
  const one = game(1); one.reach(); assert.deepEqual(one.through(onwards, () => false).seen, ['slip']);
  assert.equal(one.inside.red.thermostat, 'sebi'); assert.ok(!one.session('alex').ghost);
});
test('his arm through the kitchen\'s door: the hole stays in it, wherever the game goes on from', () => {
  const t = game(2); t.reach(); assert.ok(!t.inside.closed.some((id) => id.startsWith('kitchen:hole')));
  t.through(onwards); const hole = t.inside.closed.filter((id) => id.startsWith('kitchen:hole')); assert.equal(hole.length, 1); assert.ok(FALLEN.includes(hole[0]));
  const under = game(2); under.reach(); under.through((part) => part === 'what' || part === 'table' ? 1 : onwards(part)); assert.ok(!under.inside.closed.some((id) => id.startsWith('kitchen:hole')), 'he never put his arm through it');
});
test('under the table: the friend beckons; quiet is death', () => {
  const t = game(2); t.reach();
  const { seen } = t.through((part) => part === 'what' || part === 'table' ? 1 : onwards(part));
  assert.deepEqual(seen.slice(-9), ['backs', 'what', 'dives', 'table', 'pull', 'push', 'over', 'takes', 'out']);
  const dead = game(1); dead.reach();
  assert.equal(dead.through((part) => part === 'what' ? 1 : 0).seen.at(-1), 'found'); assert.ok(dead.session('alex').ghost || dead.inside.phase !== 'playing');
});
test('his arm through the door: a TAP missed is death', () => {
  const t = game(1); t.reach();
  assert.equal(t.through(onwards, (part) => part !== 'arm').seen.at(-1), 'choked'); assert.ok(t.session('alex').ghost || t.inside.phase !== 'playing');
});
test('below 21 °C it is one throw, and then a while without him', () => {
  const t = game(3, TIPS_FROM - 1.5); t.reach();
  assert.deepEqual(t.through(onwards).seen, ['run', 'runs', 'left']);
  assert.equal(t.holder(), 'rada');
  for (let n = 0; n < 8 * HZ; n++) { t.tick(); assert.equal(t.chase(), undefined); }
});
test('whose phone is gone when it is their turn: it waits, and then goes on without them', () => {
  const t = game(3); t.reach();
  for (let n = 0; n < 9 * HZ && t.chase()?.part !== 'left'; n++) { const it = t.chase()!; if (it.part === 'runs') t.room.chaseAct('p0', { part: 'runs', at: t.room.snapshot().tick, pick: 0 }); t.tick(); }
  assert.equal(t.chase()?.part, 'left'); t.room.disconnect('p1'); t.tick(2); assert.ok(t.chase()?.waits);
  t.through(onwards); assert.equal(t.chase(), undefined);
});
test('hidden with it: no warmer, and he looks elsewhere; out again and it goes on', () => {
  const t = game(1, TIPS_FROM - 1.5), alex = t.session('alex'), spot = hideSpots.find((s) => roomAt({ x: s.box.x + s.box.w / 2, z: s.box.z + s.box.d / 2 }) === 'andrei')!;
  t.inside.finale!.air = undefined; alex.carrying = 'thermostat'; t.inside.red.thermostat = 'carried'; t.inside.round.temperature = TIPS_FROM - 1.5;
  t.inside.sebi.place(freeNear(landmarks.patrol.living, t.inside.closed));
  const b = spot.box, inside = { x: b.x + b.w / 2, z: b.z + b.d / 2 };
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { alex.pose = { ...freeNear({ x: inside.x + dx * (b.w / 2 + .4), z: inside.z + dz * (b.d / 2 + .4) }, t.inside.closed), yaw: 0 }; t.room.hide('p0', spot.id); if (alex.hidden) break; }
  assert.equal(alex.hidden, spot.id); assert.equal(alex.carrying, 'thermostat');
  const was = t.inside.round.temperature + t.inside.round.progress;
  const at = { ...t.room.snapshot().sebi! }; let far = 0;
  for (let n = 0; n < 40 * HZ; n++) { t.tick(); assert.equal(t.chase(), undefined, 'found'); const is = t.room.snapshot().sebi!; far = Math.max(far, Math.hypot(is.x - at.x, is.z - at.z)); }
  assert.ok(far > 2, 'he goes and looks');
  assert.ok(t.inside.round.temperature + t.inside.round.progress <= was + 1e-6);
  t.room.hide('p0', null); assert.ok(!alex.hidden); assert.equal(alex.carrying, 'thermostat');
});
test('it goes over with the fridge, along its shelf, and lies there where they bend for it', () => {
  assert.deepEqual([...inFridge(0).at].map((v) => +v.toFixed(6)), [...IN_FRIDGE]);
  const { at } = inFridge(LIES); assert.ok(at[0] > 10 && at[0] < 10.6 && at[1] > .3 && at[1] < .8 && at[2] < 5.7, at.join());
  for (const who of ALL) { const way = (box.at as Record<string, number[][]>)[`Takes_a_${who}`], lies = way[Math.round(1.1 * box.fps)], has = way[Math.round(1.9 * box.fps)]; assert.ok(Math.hypot(lies[0] - at[0], lies[1] - at[1], lies[2] - at[2]) < .02, who); assert.ok(has[1] > .85, `${who} has it up: ${has[1]}`); }
});
test('every part has a clip as long as it is shown, a camera, and people who are in it', () => {
  for (const [part, take] of Object.entries(TAKES)) {
    assert.ok((take.from ?? 0) < CLIPS[take.clip], part);
    const it = { kind: 'chase', id: 'fridge', who: 'alex', cast: ['alex', 'rada', 'marica'], part, at: 0, since: 0, closer: 0 } as never;
    assert.ok(lastOne(it)); const eye = lastEye(it, 5); assert.equal(roomAt({ x: eye.x, z: eye.z }), eye.feed, part); assert.ok(rolesOf(it).length);
  }
  for (const [part, { cast, sebi }] of Object.entries(AFTER)) for (const [x, z] of [...cast, sebi]) assert.ok(!blocked({ x, z }, []), `${part} ${x} ${z}`);
});

test('seen going into a hiding place with it: he has them out of there', () => {
  const t = game(1, TIPS_FROM - 1.5), alex = t.session('alex');
  t.inside.finale!.air = undefined; alex.carrying = 'thermostat'; t.inside.red.thermostat = 'carried'; t.inside.round.temperature = TIPS_FROM - 1.5;
  const spot = hideSpots.find((s) => roomAt({ x: s.box.x + s.box.w / 2, z: s.box.z + s.box.d / 2 }) === 'andrei')!, b = spot.box;
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    alex.pose = { ...freeNear({ x: b.x + b.w / 2 + dx * (b.w / 2 + .4), z: b.z + b.d / 2 + dz * (b.d / 2 + .4) }, t.inside.closed), yaw: 0 };
    t.inside.sebi.place(freeNear({ x: alex.pose.x + dx * 2, z: alex.pose.z + dz * 2 }, t.inside.closed)); t.tick(); assert.equal(t.chase(), undefined); t.room.hide('p0', spot.id); if (alex.hidden) break;
  }
  assert.ok(alex.hidden);
  for (let n = 0; n < 20 * HZ && !t.chase(); n++) t.tick();
  assert.equal(t.chase()?.id, 'pass'); assert.ok(!alex.hidden);
});
test('nothing said under the table is STAY QUIET, and that is death', () => {
  const it = new Chase('fridge', 'alex', 0); (it as unknown as { enter(p: string, n: number): void }).enter('table', 0);
  let n = 0; while (!it.tick(++n, true) && n < 400);
  assert.ok(it.dead); const { table } = FRIDGE_CHASE.parts; assert.ok(table.do === 'choose' && table.silent === 0);
});
test('the thrower\'s phone goes while it flies: to one who never had it is not back', () => {
  const t = game(3); t.reach();
  for (let n = 0; n < 200 && t.chase()?.part !== 'left' && t.chase()?.part !== 'right'; n++) { const it = t.chase()!; if (it.part === 'runs') t.room.chaseAct('p0', { part: 'runs', at: t.room.snapshot().tick, pick: 0 }); t.tick(); }
  assert.equal(t.chase()?.part, 'left');
  t.session('alex').socket = null;
  for (let n = 0; n < 200 && t.chase()?.part === 'left'; n++) { const m = t.chase()!.marks![0]; if (m.at === t.room.snapshot().tick) t.room.chaseAct('p1', { part: 'left', at: m.at }); t.tick(); }
  assert.equal(t.chase()?.who, 'rada'); assert.equal(t.chase()?.part, 'duo'); assert.deepEqual(t.chase()?.cast, ['rada', 'marica']);
});
test('the first throw to the other end: the same from there; and what is seen of each is where the last picture had them', () => {
  for (const count of [3, 4]) {
    const t = game(count); t.reach();
    assert.deepEqual(t.through((part) => part === 'runs' ? 1 : onwards(part)).seen.slice(0, 9), ['run', 'runs', 'right', 'mid2', 'mids2', 'across2', 'end2', 'ends2', 'last2']);
  }
  const hips = (clip: Clip, second: number) => { const n = Math.round(second * 30) * 3, all = clip.tracks.find((it) => it.name === 'Hips.position')!.values; return [all[Math.min(n, all.length - 3)], all[Math.min(n, all.length - 3) + 2]]; };
  // [clip and role, the second it is left at, what follows]: never further than a step. (Answered at once a choice's clip has run for a second.)
  const on: [string, number, string][] = [['Run_a', 1.9, 'Left_a'], ['Run_f', 2, 'Left_f'], ['Run_g', 2, 'Left_g'], ['Run_a', 1.9, 'Right_a'], ['Run_g', 2, 'Right_f'], ['Left_f', 1.7, 'MidL_a'], ['Left_a', 1.7, 'MidL_g'], ['Left_g', 1.7, 'MidL_f'], ['Right_f', 1.7, 'MidR_a'], ['Right_a', 1.7, 'MidR_g'], ['Right_g', 1.7, 'MidR_f'],
    ['MidL_a', 1, 'OverL_a'], ['MidL_f', 1, 'OverL_f'], ['MidL_g', 1, 'OverL_g'], ['MidR_a', 1, 'OverR_a'], ['MidR_f', 1, 'OverR_f'], ['OverL_f', 1.7, 'EndL_a'], ['OverL_a', 1.7, 'EndL_g'], ['OverL_g', 1.7, 'EndL_h'], ['OverL_g', 1.7, 'EndL_i'], ['OverR_f', 1.7, 'EndR_a'], ['OverR_g', 1.7, 'EndR_i'],
    ['EndL_a', 1, 'LastL_a'], ['EndL_f', 1, 'LastL_f'], ['EndL_i', 1, 'LastL_f'], ['EndR_a', 1, 'LastR_a'], ['MidL_a', 1, 'BackL_a'], ['MidL_g', 1, 'BackL_g'], ['MidL_f', 1, 'BackL_h'], ['MidR_a', 1, 'DodgeR_a'], ['LastL_f', 1.7, 'Place_a'], ['LastR_f', 1.7, 'Place_a']];
  const him: [string, number, string][] = [['Run', 2, 'Left'], ['Run', 2, 'Right'], ['Run', 2, 'Dodge'], ['Left', 1.72, 'MidL'], ['Right', 1.72, 'MidR'], ['MidL', 1, 'OverL'], ['MidR', 1, 'OverR'], ['MidL', 1, 'BackL'], ['MidR', 1, 'DodgeR'], ['OverL', 1.72, 'EndL'], ['OverR', 1.72, 'EndR'], ['EndL', 1, 'LastL'], ['EndR', 1, 'LastR'], ['EndL', 1, 'BackEL']];
  return Promise.all([...ALL.map((who) => [who, on] as const), ['sebi', him] as const].map(async ([who, list]) => {
    const clips = new Map((await load(new URL(`../shared/last/moves/${who}.glb`, import.meta.url).href)).animations.map((clip) => [clip.name, clip]));
    for (const [from, second, to] of list) { const [x, z] = hips(clips.get(from)!, second), [x1, z1] = hips(clips.get(to)!, 0), far = Math.hypot(x - x1, z - z1); assert.ok(far < .35, `${who} ${from} > ${to}: ${far.toFixed(2)} m`); }
    // Nobody shoots across the hall, nobody is in its walls (its west one stands at x 5.33, the clips count from 7.97).
    for (const [name, clip] of clips) if (/^(Run|Left|Right|Mid|Over|End|Last|Back[LRE]|Dodge)/.test(name)) for (let t = .1; t < clip.duration; t += 1 / 30) {
      const [x, z] = hips(clip, t), [x0, z0] = hips(clip, t - .1), speed = Math.hypot(x - x0, z - z0) / .1;
      assert.ok(speed < 6.5, `${who} ${name} ${t.toFixed(2)}: ${speed.toFixed(1)} m/s`); assert.ok(x > -2.5, `${who} ${name} ${t.toFixed(2)}: in the wall, x ${x.toFixed(2)}`);
    }
  })).then(() => undefined);
});
