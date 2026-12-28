// Whoever is in the room of a scene is in its picture: from where they stand, out of its way, and still there when it is over.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BESIDE, besideLine, groundOf, inDoor, inView } from '../server/bystanders.ts';
import { readLayout } from '../server/layout.ts';
import { Room } from '../server/room.ts';
import type { Rhythm } from '../server/rhythm.ts';
import type { StagedChase } from '../shared/act2/stage.ts';
import { CHASES, type ChaseId } from '../shared/chases.ts';
import { ACTS, HZ, SNATCH, type Character } from '../shared/constants.ts';
import { inRed, landmarks, onStairs, roomAt, rooms, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { blocked, freeNear } from '../shared/level/motion.ts';
import { doing } from '../shared/players/moves.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
type Session = { character: Character; pose: Point & { yaw: number }; hidden?: string; ghost?: boolean };
const ALL: Character[] = ['alex', 'rada', 'marica', 'klax'];

export function begun(id: StagedChase, at: readonly Point[], dress: (s: Session, i: number) => void = () => {}) {
  const room = new Room('BYST');
  ALL.forEach((c, i) => { room.join('p' + i, 'BYST'); room.pick('p' + i, c); });
  room.story = [];
  room.start();
  const inside = room as unknown as { sessions: Map<string, Session>; round: { temperature: number }; closed: string[]; sebi: { state: string; cycle: string; pose: Point }; rhythm: Rhythm; stages(id: StagedChase, doer: Session): boolean; chosen(s: Session): Session };
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  let seq = 0;
  const tick = () => { ALL.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq })); room.tick(); };
  tick(); tick();
  Object.assign(inside.sebi, { state: 'Routine', cycle: 'calm' }); Object.assign(inside.sebi.pose, landmarks.patrol.kitchen);
  ALL.forEach((c, i) => { session(c).pose = { ...freeNear(at[i], inside.closed), yaw: 0 }; dress(session(c), i); });
  inside.chosen = (s) => s;
  assert.ok(inside.stages(id, session('alex')), 'it begins');
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  const play = (each: () => void) => { for (let n = 0; view() && n < 60 * HZ; n++) {
    const it = view()!, now = room.snapshot().tick, part = CHASES[it.id].parts[it.part];
    if (part.do === 'hold' && !it.held) room.chaseAct('p0', { part: it.part, at: now, hold: true });
    for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct('p0', { part: it.part, at: now });
    each(); tick();
  } };
  return { room, session, view, play, closed: () => inside.closed };
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

test('all four in his room: the other three stay in the scene, step out of its way and are there afterwards', () => {
  const at = [{ x: 2.9, z: 4.1 }, { x: 2.4, z: 3.6 }, { x: 3.5, z: 3.6 }, { x: 4.3, z: 4.1 }], { room, session, view, play, closed } = begun('redDoor', at);
  assert.deepEqual([...view()!.beside!].sort(), ['klax', 'marica', 'rada']);
  const ground = groundOf('redDoor', 'alex'), was = new Map(ALL.slice(1).map((c, i) => [c, { x: at[i + 1].x, z: at[i + 1].z }]));
  let n = 0;
  play(() => {
    n++;
    for (const c of ALL.slice(1)) {
      const { pose } = session(c), before = was.get(c)!;
      assert.ok(far(pose, before) < 2.4 / HZ + (n === 1 ? .3 : .001), `${c} walks, never jumps`);
      assert.ok(!blocked(pose, closed()), `${c} is not in the furniture`);
      was.set(c, { x: pose.x, z: pose.z });
      assert.equal(doing(room.snapshot().players.find((p) => p.character === c)!, room.snapshot()).scared, true);
    }
    if (n > 2 * HZ) for (const c of ALL.slice(1)) assert.ok(Math.min(...ground.walks.map((l) => besideLine(session(c).pose, l))) > .45, `${c} is off their way`);
  });
  const end = room.snapshot();
  for (const c of ALL.slice(1)) { assert.ok(far(session(c).pose, was.get(c)!) < .01, 'where the scene left them'); assert.equal(roomAt(session(c).pose), 'sebi'); assert.equal(doing(end.players.find((p) => p.character === c)!, end).act, undefined); }
  for (const a of ALL.slice(1)) for (const b of ALL.slice(1)) if (a < b) assert.ok(far(session(a).pose, session(b).pose) > BESIDE.apart - .15, `${a} and ${b} are apart`);
});

test('who is elsewhere, dead or hidden is not in it', () => {
  const { view, session } = begun('redDoor', [{ x: 2.9, z: 4.1 }, landmarks.patrol.kitchen, { x: 3.5, z: 3.6 }, { x: 4.3, z: 4.1 }], (s, i) => { if (i === 2) s.ghost = true; });
  assert.deepEqual(view()!.beside, ['klax']);
  assert.equal(roomAt(session('rada').pose), 'kitchen');
});

/** Every chase there is, all four of them in its rooms, played to its end, won and lost. */
const EVERY: Record<Exclude<ChaseId, 'burst' | 'hammer'>, { floor?: number; room: string }> = {
  bill: { room: 'living' }, slipper: { room: 'kitchen' }, bath: { room: 'bath' }, race: { room: 'living' }, redDoor: { room: 'sebi' }, balcony: { room: 'sebi' }, struggle: { room: 'living' },
  bookcase: { room: 'gaming', floor: 1 }, roachman: { room: 'hall', floor: 3 }, stairs: { room: 'stairs', floor: 1 }, rail: { room: 'stairs', floor: 23 }, fridge: { room: 'kitchen' }, ankle: { room: 'hall' },
};
for (const [id, { floor, room: where }] of Object.entries(EVERY) as [Exclude<ChaseId, 'burst' | 'hammer'>, { floor?: number; room: string }][]) for (const wins of [true, false]) test(`${id}, ${wins ? 'won' : 'lost'}: nobody who only stands there is put anywhere else`, () => {
  const staged = ['race', 'redDoor', 'balcony', 'bookcase'].includes(id), room = new Room('EVRY', Date.now, { ejects: staged });
  ALL.forEach((c, i) => { room.join('p' + i, 'EVRY'); room.pick('p' + i, c); });
  room.story = [];
  room.start();
  const inside = room as any, session = (c: string): Session => [...inside.sessions.values()].find((s: Session) => s.character === c)!;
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
  const was = new Map(ALL.slice(1).map((c) => [c, { x: session(c).pose.x, z: session(c).pose.z }]));
  const begins: Record<string, () => unknown> = {
    bill: act1, slipper: act1, bath: act1, struggle: () => inside.struggle('alex'), roachman: () => room.roachman(alex as never), stairs: () => room.flight(alex as never), rail: () => room.rail(alex as never), fridge: () => room.toFridge(alex as never), ankle: () => room.ankle(alex as never),
  };
  assert.equal(begins[id] ? begins[id]() : inside.stages(id, alex, floor), true, 'it begins');
  const view = () => { const it = room.snapshot().moment; return it?.kind === 'chase' ? it : undefined; };
  // (Too little floor for five or six in there: whoever has no place that is out of the way is left out of the picture, but not all of them.)
  const small = ['slipper', 'bath', 'fridge'].includes(id);
  assert.ok((view()!.beside?.length ?? 0) >= (small ? 1 : 3), 'they are in the picture');
  /** Who stands: in no doorway the two go through, in nobody's way, and not before the camera. */
  const clear = () => {
    const it = view()!, { ground, ones } = inside.bystanders, now = ground.parts ? ground.parts[it.part] : ground.stairs ? undefined : ground;
    if (now) for (const one of ones) if (it.beside?.includes(one.who) && !one.path.length) {
      const at = one.pose as Point, says = `${one.who} in ${it.part}, at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`;
      assert.ok(inDoor(at, now) < .06, 'a doorway: ' + says);
      assert.ok(inView(at, now) < .15, 'before the camera: ' + says);
    }
  };
  let most = 0, n = 0;
  const look = () => { for (const c of ALL.slice(1)) { const { pose } = session(c), before = was.get(c)!; most = Math.max(most, far(pose, before)); assert.ok(far(pose, before) < .3, `${c} jumps ${far(pose, before).toFixed(2)} m in ${view()?.part ?? 'the end'} (${n})`); was.set(c, { x: pose.x, z: pose.z }); } };
  look();
  for (; view() && n < 60 * HZ; n++) {
    const it = view()!, now = room.snapshot().tick;
    if (wins) { if (!it.held) room.chaseAct('p0', { part: it.part, at: now, hold: true }); for (const m of it.marks ?? []) if (m.hit === undefined && m.at === now) room.chaseAct('p0', { part: it.part, at: now }); }
    tick(); look();
    if (view()) clear();
  }
  assert.ok(n < 60 * HZ, 'it ends');
  for (const c of ALL.slice(1)) assert.equal(blocked(session(c).pose, inside.closed), false, `${c} is not in the furniture`);
  if (where !== 'stairs') for (const c of ALL.slice(1)) assert.ok(!onStairs(session(c).pose) && !inRed(session(c).pose) && rooms.some((r) => r.id === roomAt(session(c).pose)));
  // Nor right after it.
  for (let i = 0; i < 2 * HZ; i++) { tick(); look(); }
});
