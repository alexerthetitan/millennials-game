// A scene is played by two: whoever else is in its room runs out of it on their own feet; who cannot stays, and is not drawn.
import { FRIEND, friendSeen } from '../shared/friendplace.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { inView, type Ground } from '../server/leaving.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import { type ChaseId } from '../shared/chases.ts';
import { ACTS, HZ, SNATCH, type Character } from '../shared/constants.ts';
import { inRed, landmarks, onStairs, roomAt, rooms, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, freeNear } from '../shared/level/motion.ts';
import { leftOut } from '../shared/moment.ts';
import { meddled } from './places.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
type Session = { character: Character; pose: Point & { yaw: number }; hidden?: string; ghost?: boolean };
const ALL: Character[] = ['alex', 'rada', 'marica', 'klax'];

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** The story comes to `id` with all four in its room: he sets off, and Alex does what the step asks for once he is near. */
const STORY = {
  slipper: { room: 'kitchen', skip: ['bill'], heat: 9, at: [{ x: 10.5, z: 6.2 }, { x: 9.4, z: 6.2 }, { x: 10, z: 6.4 }, { x: 9.6, z: 5.6 }] },
  bath: { room: 'bath', skip: ['bill', 'slipper'], heat: 10.5, at: [{ x: 5.277, z: 3.312 }, { x: 5.9, z: 2.6 }, { x: 5.4, z: 2.4 }, { x: 5.8, z: 3.2 }] },
  redDoor: { room: 'sebi', skip: ['bill', 'slipper', 'bath', 'race'], heat: 14.5, at: [{ x: 2.9, z: 4.1 }, { x: 2.4, z: 3.6 }, { x: 3.5, z: 3.6 }, { x: 4.3, z: 4.1 }] },
} as const;
for (const [id, { room: where, skip, heat, at }] of Object.entries(STORY)) test(`${id}, as the story brings it, all four in there: the other three have run out of the room on their own feet before it begins`, () => {
  const room = new Room('STRY') as any, session = (c: string): Session => [...room.sessions.values()].find((s: Session) => s.character === c)!;
  ALL.forEach((c, i) => { room.join('p' + i, 'STRY'); room.pick('p' + i, c); });
  room.start();
  for (const one of skip) room.rhythm.skip(one);
  let seq = 0, on: string | undefined;
  const tick = () => { ALL.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, ...(i || !on ? {} : { hold: true, on }) })); room.round.temperature = heat; room.tick(); };
  tick(); tick();
  room.rhythm.ended = -Infinity;
  if (id === 'redDoor') { room.rhythm.off = true; room.stat = { ...room.stat, room: 'sebi', on: false, tape: 0 }; }
  else meddled(room, id as 'slipper' | 'bath');
  Object.assign(room.sebi.pose, landmarks.patrol.gaming);
  ALL.forEach((c, i) => { session(c).pose = { ...freeNear(at[i], room.closed), yaw: id === 'bath' && !i ? 2.656 : 0 }; });
  const was = new Map(ALL.map((c) => [c, { ...session(c).pose }]));
  let n = 0, fled = 0;
  for (; n < 90 * HZ && !room.moment; n++) {
    on = room.cue?.holds?.[0];
    // (Its thermostat: once he is there it is on.)
    if (id === 'redDoor' && room.cue?.there) { room.cue.done = true; room.stat.on = true; }
    tick();
    if (room.moment) break;
    for (const c of ALL) {
      const { pose } = session(c);
      assert.ok(far(pose, was.get(c)!) < .3, `${c} jumps ${far(pose, was.get(c)!).toFixed(2)} m`);
      was.set(c, { ...pose });
    }
    for (const p of room.snapshot().players) if (p.flees) { fled++; assert.ok(p.character !== 'alex' && far(p, room.sebi.snapshot()) > .4, `${p.character} runs through him`); }
  }
  assert.equal(room.moment?.view().id, id);
  assert.equal(room.moment.view().who, 'alex');
  assert.ok(fled > 0, 'they ran');
  for (const c of ALL.slice(1)) assert.notEqual(roomAt(session(c).pose), where, `${c} is still in there`);
  const { x, z } = session('rada').pose;
  for (let k = 0; k < 5 * HZ; k++) tick();
  assert.ok(far(session('rada').pose, { x, z }) < .01, 'and waits outside');
});

/** Every chase there is, all four of them in its rooms, played to its end, won and lost. */
const EVERY: Record<Exclude<ChaseId, 'burst' | 'hammer'>, { floor?: number; room: string }> = {
  bill: { room: 'living' }, slipper: { room: 'kitchen' }, bath: { room: 'bath' }, race: { room: 'living' }, redDoor: { room: 'sebi' }, balcony: { room: 'sebi' }, struggle: { room: 'living' },
  bookcase: { room: 'gaming', floor: 1 }, roachman: { room: 'hall', floor: 3 }, stairs: { room: 'stairs', floor: 1 }, rail: { room: 'stairs', floor: 23 }, fridge: { room: 'kitchen' }, pass: { room: 'hall' }, ankle: { room: 'hall' },
};
for (const [id, { floor, room: where }] of Object.entries(EVERY) as [Exclude<ChaseId, 'burst' | 'hammer'>, { floor?: number; room: string }][]) for (const wins of [true, false]) test(`${id}, ${wins ? 'won' : 'lost'}: nobody who only stands there is put anywhere else`, () => {
  const staged = ['race', 'redDoor', 'balcony', 'bookcase'].includes(id), room = new Room('EVRY', Date.now, { ejects: staged });
  ALL.forEach((c, i) => { room.join('p' + i, 'EVRY'); room.pick('p' + i, c); });
  room.story = [];
  room.start();
  const inside = room as any, session = (c: string): Session => [...inside.sessions.values()].find((s: Session) => s.character === c)!, gather = inside.gather;
  let grounds: Ground | undefined;
  inside.gather = (g: Ground, ...more: unknown[]) => { grounds = g; gather.call(inside, g, ...more); };
  // (M-197: whoever has a part in it is where the picture has them.)
  const REST = id === 'fridge' ? ALL.slice(2) : id === 'pass' ? ALL.slice(3) : ALL.slice(1);
  let seq = 0;
  const tick = () => { ALL.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq })); room.tick(); };
  tick(); tick();
  if (floor) {
    inside.round.temperature = ACTS.horror; tick();
    inside.snatch(session('alex'));
    for (let n = 0; n <= SNATCH.stillTicks; n++) tick();
    for (let f = 1; f <= Math.min(floor, 23); f++) inside.arrive(f);
    if (where === 'stairs') { inside.climb.done = 0; inside.setOff(); }
  }
  Object.assign(inside.sebi, { state: 'Routine', cycle: 'calm' }); Object.assign(inside.sebi.pose, landmarks.patrol[where === 'kitchen' ? 'living' : 'kitchen']);
  if (id === 'bookcase') inside.sebi.state = 'Stairs';
  // Side by side in the middle of it, where the two will come through.
  const middle: Point = where === 'stairs' ? { x: 8.9, z: 11.6 } : (landmarks.patrol as Record<string, Point>)[where] ?? { x: 0, z: 0 };
  ALL.forEach((c, i) => { session(c).pose = { ...freeNear({ x: middle.x + [0, .5, -.5, 0][i], z: middle.z + [0, 0, 0, .5][i] }, inside.closed), yaw: 0 }; });
  const alex = session('alex');
  const act1 = () => { const it = inside.act1.next({ now: 1e6, act: id === 'bill' ? 1 : 2, temperature: 14, living: 4, open: [where], closed: inside.closed, barred: [], players: [{ who: 'alex', at: alex.pose }] }, [id]); return inside.staged(id, alex, it.stage); };
  const was = new Map(REST.map((c) => [c, { x: session(c).pose.x, z: session(c).pose.z }]));
  const begins: Record<string, () => unknown> = {
    bill: act1, slipper: act1, bath: act1, struggle: () => inside.struggle('alex'), roachman: () => room.roachman(alex as never), stairs: () => room.flight(alex as never), rail: () => room.rail(alex as never), fridge: () => room.toFridge(alex as never, session('rada') as never), pass: () => inside.passes(alex, 'run', [session('rada'), session('marica')]), ankle: () => room.ankle(alex as never),
  };
  assert.equal(begins[id] ? begins[id]() : inside.stages(id, alex, floor), true, 'it begins');
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  /** Whoever is seen running runs out of the picture, not through it. */
  const clear = () => {
    const it = room.snapshot(), away = leftOut(it);
    for (const c of REST) assert.equal(away.includes(c), !it.players.find((p) => p.character === c)!.flees && !(it.moment?.kind === 'chase' && friendSeen(it.moment) === c), `${c} is drawn only while they run or help`);
    for (const p of it.players) if (p.flees && grounds && n > HZ / 2) assert.ok(inView(p, grounds.parts?.[grounds.parts && Object.keys(grounds.parts)[0]] ?? grounds) < .3, `${p.character} is before the camera`);
  };
  let most = 0, n = 0, helped: string | undefined;
  const look = () => { for (const c of REST) { const { pose } = session(c), before = was.get(c)!; /* (M-198: whoever helps is put on their mark, seen there, and stays.) */ if (view()?.friend === c) helped = c; if (helped === c) { assert.ok(view()?.friend !== c || far(pose, FRIEND[id]!) < .01, 'on their mark'); continue; } most = Math.max(most, far(pose, before)); /* (Whoever stands undrawn where the bookcase falls is beside it then.) */ assert.ok(far(pose, before) < (view()?.id === 'bookcase' && view()!.part === 'out' ? .75 : .3), `${c} jumps ${far(pose, before).toFixed(2)} m in ${view()?.part ?? 'the end'} (${n})`); was.set(c, { x: pose.x, z: pose.z }); } };
  look();
  for (; view() && n < 60 * HZ; n++) {
    const it = view()!, now = room.snapshot().tick;
    if (wins) { if (!it.held) room.chaseAct('p0', { part: it.part, at: now, hold: true }); for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct('p0', { part: it.part, at: now }); }
    tick(); look();
    if (view()) clear();
  }
  assert.ok(n < 60 * HZ, 'it ends');
  assert.equal(!!helped, !wins && ['bath', 'stairs', 'roachman'].includes(id), 'a friend is asked, once they are lost');
  for (const c of REST) assert.equal(blocked(session(c).pose, inside.closed), false, `${c} is not in the furniture`);
  if (where !== 'stairs') for (const c of REST) assert.ok(!onStairs(session(c).pose) && !inRed(session(c).pose) && rooms.some((r) => r.id === roomAt(session(c).pose)));
  // Nor right after it.
  for (let i = 0; i < 2 * HZ; i++) { tick(); look(); }
});
