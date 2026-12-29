// M-126: the saxophone: Sebi dances to it near enough and in the mood; it never saves anybody; it is heard as long as it is played.
// M-192: one USE is 15 s of it, twice in a game; then it breaks and lies on the floor for good.
import * as THREE from 'three';
import { lying } from '../shared/items/models.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Items } from '../server/items.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS as ACTS_OF_HEAT, HZ, ITEMS } from '../shared/constants.ts';
import { landmarks, stairPoints, toRed, type Point } from '../shared/level/apartment.ts';
import { ITEM_KINDS, itemsFor, type ItemKind } from '../shared/level/items.ts';
import { pickedUse } from '../shared/level/picked.ts';
import { shoulderAt } from '../shared/level/shoulder.ts';
import { TOP } from '../shared/level/stairs.ts';
import { ACTS } from '../shared/players/acts.ts';
import { createCatching } from '../shared/players/catching.ts';
import { doing } from '../shared/players/moves.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createSaxSound } from '../shared/saxsound.ts';
import { controls } from '../shared/strings.ro.ts';
import { calm } from './places.ts';

type Session = { character: string; pose: Point & { yaw: number }; items?: ItemKind[]; carrying?: string; act?: unknown };
type Him = { state: string; cycle: string; pose: Point & { yaw: number }; path: Point[]; seen: string[]; stunned: number; target: string | null; holding: boolean };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; items: Items; sebi: Him; closed: string[]; noises: { kind: string }[] };

function start() {
  const room = new Room('ONEJ', undefined, { ejects: true, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) { room.join(socket, 'ONEJ'); room.pick(socket, character); }
  assert.equal(room.start().ok, true);
  calm(room);
  const inside = room as unknown as Inside, alex = [...inside.sessions.values()].find((s) => s.character === 'alex')!;
  const { living, kitchen } = landmarks.patrol;
  Object.assign(alex.pose, living, { yaw: 0 });
  alex.items = ['saxofon'];
  const far = (at: Point) => { Object.assign(inside.sebi.pose, at); inside.sebi.path = []; };
  far({ x: living.x + .8, z: living.z });
  const snap = () => room.snapshot(), run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  const use = () => room.use('one', { kind: 'item', slot: 0, yaw: 0 } as never);
  return { room, inside, alex, kitchen, far, snap, run, press: use,
    /** Pressed, and up to the first note. */
    use(just?: () => void) { use(); const at = { ...inside.sebi.pose }; run(ITEMS.saxLead - 1); far(at); if (!just) return run(1); just(); (room as unknown as { saxTick(now: number): void }).saxTick(inside.items.tune!.tick); } };
}

test('it lies in no flat (only the Santas give it), and the button gives nothing away', () => {
  assert.ok(ITEM_KINDS.includes('saxofon'));
  for (const n of [1, 2, 3, 4]) assert.equal(itemsFor(n).saxofon, undefined);
  const at = landmarks.patrol.living;
  assert.equal(pickedUse('saxofon', undefined, at, 0, {}), 'play');
  assert.equal(pickedUse('saxofon', { kind: 'pick' }, at, 0, {}), undefined, 'what lies there goes first');
  assert.equal(pickedUse('saxofon', undefined, at, 0, { stairs: { floor: TOP } } as never), undefined);
  assert.equal(controls.use, 'USE');
});

test('one USE is the whole tune, about 15 s, and Sebi near it dances to it; the second time it breaks, falls to the floor and nobody can take it', () => {
  assert.equal(ITEMS.saxTicks / HZ, 15.6);
  const t = start();
  for (const take of [1, 2] as const) {
    t.use();
    const now = t.snap(), him = { x: now.sebi!.x, z: now.sebi!.z }, dances = ITEMS.saxTicks - (take === 2 ? ITEMS.squawkTicks : 0);
    assert.equal(now.items!.tune!.take, take);
    assert.equal(now.sebi!.dance!.take, take);
    assert.equal(now.players.find((p) => p.character === 'alex')!.act!.do, 'sax');
    t.run(dances - 3);
    assert.ok(t.snap().sebi!.dance, 'still');
    assert.deepEqual({ x: t.snap().sebi!.x, z: t.snap().sebi!.z }, him, 'on the spot');
    t.run(5);
    assert.equal(t.snap().sebi!.dance, undefined);
    if (take === 2) { assert.ok(t.snap().items!.tune, 'it squawks'); assert.deepEqual(t.alex.items, ['saxofon']); t.run(ITEMS.squawkTicks); }
    assert.equal(t.snap().items!.tune, undefined);
    assert.equal(!!t.snap().items!.broken, take === 2);
    t.inside.sebi.cycle = 'calm';
    Object.assign(t.inside.sebi, { state: 'Routine' });
    t.far({ x: t.alex.pose.x + .8, z: t.alex.pose.z });
  }
  const { broken, things } = t.snap().items!;
  assert.deepEqual(t.alex.items, []);
  assert.ok(!things.some((thing) => thing.kind === 'saxofon'), 'nothing to pick up');
  assert.ok(Math.hypot(broken!.x - t.alex.pose.x, broken!.z - t.alex.pose.z) <= .51);
  t.press(); t.run(ITEMS.saxLead + 2);
  assert.equal(t.snap().items!.tune, undefined);
  assert.deepEqual(t.snap().items!.broken, broken, 'it stays');
});

test('it counts whether he dances or not, whoever plays it; put away in the middle of the second it is broken too', () => {
  const t = start(), rada = [...t.inside.sessions.values()].find((s) => s.character === 'rada')!;
  t.far({ x: t.alex.pose.x + ITEMS.saxReach + 1, z: t.alex.pose.z });
  t.use();
  assert.equal(t.snap().sebi!.dance, undefined);
  t.run(30);
  t.room.input('one', { x: 1, z: 0, yaw: 0, seq: 1 } as never);
  t.run(2);
  assert.deepEqual(t.alex.items, ['saxofon'], 'once is not twice');
  t.alex.items = []; rada.items = ['saxofon'];
  t.far(t.kitchen);
  t.room.use('two', { kind: 'item', slot: 0, yaw: 0 } as never);
  t.run(ITEMS.saxLead + 20);
  assert.equal(t.snap().items!.tune!.take, 2);
  t.room.use('two', { kind: 'discard', slot: 0, yaw: 0 } as never);
  t.run(2);
  assert.ok(t.snap().items!.broken);
  assert.deepEqual(rada.items, []);
  assert.ok(!t.inside.items.things.some((thing) => thing.kind === 'saxofon'));
});

test('out of the mood, it only calls him: he comes and stops a step before them, also when they stand just inside a door, and never walks into them', () => {
  const { living, kitchen } = landmarks.patrol;
  const pairs: [Point, Point][] = [[{ x: living.x + 1.6, z: living.z - .7 }, living], [{ x: living.x - 2, z: living.z + .5 }, living], [kitchen, living],
    // Just inside a doorway, and round a corner of the hall.
    [{ x: 4.13, z: 9.38 }, { x: 5.93, z: 10.38 }], [{ x: 3.74, z: 3.03 }, { x: 5, z: 4.31 }], [{ x: 8.04, z: 4.89 }, { x: 5.88, z: 3.48 }], [{ x: 4.05, z: 4.3 }, { x: 4.92, z: 5.96 }],
    [{ x: 3.52, z: 9.82 }, { x: 7.91, z: 7.3 }]];
  for (const [from, to] of pairs) {
    const t = start(), what = JSON.stringify([from, to]);
    Object.assign(t.alex.pose, to);
    t.far(from);
    (t.inside.sebi as unknown as { dance(): boolean }).dance = () => false;
    t.use();
    const off = () => Math.hypot(t.inside.sebi.pose.x - to.x, t.inside.sebi.pose.z - to.z);
    let near = Infinity, came = false;
    for (let i = 0; i < 20 * HZ && !came; i++) {
      t.run(1);
      near = Math.min(near, off());
      came = t.inside.sebi.state === 'Investigate' && !t.inside.sebi.path.length;
    }
    assert.ok(came, 'he comes ' + what);
    assert.ok(near > ITEMS.saxStep - .15, near.toFixed(2) + ' ' + what);
    assert.ok(off() < ITEMS.saxStep + .5, off().toFixed(2) + ' ' + what);
  }
});

test('a step breaks it off: he stops too; at once it does not count, later it does', () => {
  for (const [wait, next] of [[3, 1], [30, 2]] as const) {
    const t = start();
    t.use();
    t.run(wait);
    t.room.input('one', { x: 1, z: 0, yaw: 0, seq: 1 } as never);
    t.run(2);
    assert.equal(t.snap().items!.tune, undefined);
    assert.equal(t.snap().sebi!.dance, undefined);
    assert.equal(t.alex.act, undefined);
    assert.equal(t.inside.sebi.stunned, 0);
    t.room.input('one', { x: 0, z: 0, yaw: 0, seq: 2 } as never);
    t.run(2);
    t.inside.sebi.cycle = 'calm';
    t.far({ x: t.alex.pose.x + .8, z: t.alex.pose.z });
    t.use();
    assert.equal(t.snap().items!.tune!.take, next);
  }
});

test('it saves nobody: not in a hunt, not on his way to somebody, not with a check, a scene or the red room', () => {
  for (const state of ['EjectPlayer', 'Lecture', 'Stare', 'Carry', 'Relocate', 'Ceiling', 'Stairs', 'Visitor', 'LockUp', 'Flee', 'Check', 'RedCheck', 'Leave', 'Tea']) {
    const t = start();
    // Whatever he takes up while it is on its way to the lips.
    t.use(() => { t.inside.sebi.state = state; if (state === 'EjectPlayer') t.inside.sebi.target = 'rada'; });
    assert.equal(t.snap().sebi!.dance, undefined, state);
    assert.equal(t.inside.sebi.stunned, 0, state);
  }
  for (const cycle of ['signs', 'hunt', 'release']) {
    const t = start();
    t.use(() => { t.inside.sebi.cycle = cycle; });
    assert.equal(t.snap().sebi!.dance, undefined, cycle);
  }
  const t = start();
  Object.assign(t.alex.pose, toRed(landmarks.patrol.andrei));
  t.use();
  assert.equal(t.snap().items!.tune, undefined);
});

test('the player stands with it for the whole tune, and his dance is drawn from the spot he stood on, out softly when it breaks', () => {
  const t = start();
  t.use();
  const state = t.snap(), alex = state.players.find((p) => p.character === 'alex')!;
  assert.deepEqual([doing(alex, state).act!.clip, ACTS.sax.seconds], ['PlaySax', 16.6]);
  const asked: string[] = [], clip = [{ bone: 'Hips', what: 'quaternion', at: () => [0, 0, 0, 1] }] as never, update = createCatching((_, name) => { asked.push(name); return /^DanceCalus/.test(name) ? clip : undefined; });
  const at = () => undefined;
  update(state, 0, at);
  const full = update({ ...state, tick: state.tick + 20 }, 1000, at)!;
  assert.equal(full.sebi.weight, 1);
  // Three dances, his two by turns, each from its beginning.
  const later = update({ ...state, tick: state.tick + 130 }, 6500, at)!;
  assert.equal(asked.at(-1), 'DanceCalusKick');
  assert.ok(Math.abs(later.sebi.t - 1.3) < .06);
  update({ ...state, tick: state.tick + 230 }, 11500, at);
  assert.equal(asked.at(-1), 'DanceCalus');
  update({ ...state, tick: state.tick + 20 }, 1000, at);
  const gone = { ...state, tick: state.tick + 21, sebi: { ...state.sebi!, dance: undefined } };
  assert.ok(update(gone, 1050, at)!.sebi.weight > .9);
  const half = update(gone, 1275, at)!.sebi.weight;
  assert.ok(half > .3 && half < .7, String(half));
  assert.equal(update(gone, 1600, at), undefined);
});

test('heard once per tune, breaks off with it, rings out by itself, and nobody hears one that is long under way', () => {
  const played: string[] = [];
  let stopped = 0;
  const sound = createSaxSound(undefined, ((name: string) => { played.push(name); return () => { stopped++; }; }) as never), t = start();
  t.use();
  const state = t.snap(), tune = state.items!.tune!;
  const on = (tick: number, still = true) => sound.update({ ...state, tick, items: { ...state.items!, tune: still ? tune : undefined } } as Snapshot);
  on(state.tick); on(state.tick + 1);
  assert.deepEqual(played, ['saxTune1']);
  on(state.tick + HZ, false);
  assert.equal(stopped, 1, 'broken off');
  on(state.tick); on(tune.until, false);
  assert.equal(stopped, 1, 'over by itself');
  on(state.tick + 40);
  assert.equal(played.length, 2);
  // The second one ends in the squawk.
  Object.assign(tune, { take: 2, until: tune.until + 1 });
  on(state.tick); on(tune.until - ITEMS.squawkTicks - 1); on(tune.until - ITEMS.squawkTicks); on(tune.until - 1);
  assert.deepEqual(played.slice(2), ['saxTune2', 'saxSquawk']);
});

test('nobody gets more than two out of it: only the first that breaks off at once is given back', () => {
  const t = start();
  let dances = 0;
  for (let i = 0; i < 12; i++) {
    t.inside.sebi.cycle = 'calm';
    t.far({ x: t.alex.pose.x + .8, z: t.alex.pose.z });
    t.use();
    if (t.snap().sebi!.dance) dances++;
    t.run(3);
    t.room.input('one', { x: 1, z: 0, yaw: 0, seq: i * 2 + 1 } as never);
    t.run(2);
    t.room.input('one', { x: 0, z: 0, yaw: 0, seq: i * 2 + 2 } as never);
    t.run(2);
  }
  assert.equal(dances, ITEMS.saxPlays + 1);
});

test('16 °C, a vote and a hand on something else end it at once; not on the stairs', () => {
  const inner = (t: ReturnType<typeof start>) => t.room as unknown as { flip(): void; enter(floor: number): void };
  const over = (t: ReturnType<typeof start>, why: string) => {
    assert.equal(t.snap().sebi?.dance, undefined, why);
    assert.equal(t.inside.items.tune, undefined, why);
    assert.equal(t.alex.act, undefined, why);
  };
  let t = start();
  t.use(); t.run(20);
  inner(t).flip();
  over(t, 'flip');
  assert.equal(t.inside.sebi.state, 'Stare');
  assert.equal(t.inside.sebi.stunned, 0);
  t = start();
  t.use(); t.run(20);
  t.room.interact('one', 'door');
  over(t, 'door');
  t = start();
  t.use(); t.run(20);
  (t.alex as { valve?: unknown }).valve = { on: 'living', ticks: 1 };
  (t.room as unknown as { saxTick(now: number): void }).saxTick(t.inside.round.elapsed);
  over(t, 'valve');
  t = start();
  t.use(); t.run(20);
  const him = t.inside.sebi as unknown as { call(p: unknown, all: boolean): boolean };
  him.call(t.snap().players.find((p) => p.character === 'rada'), false);
  assert.equal(t.snap().sebi!.dance, undefined, 'vote');
  t = start();
  const landing = stairPoints.middle;
  Object.assign(t.alex.pose, landing);
  t.far(landing);
  t.use();
  assert.equal(t.snap().sebi!.dance, undefined, 'stairs');
});

test('nothing is heard and nobody dances until it is at the lips; broken off before that it costs nothing', () => {
  const t = start(), played: string[] = [], sound = createSaxSound(undefined, ((name: string) => { played.push(name); return () => {}; }) as never);
  t.press();
  for (let i = 0; i < ITEMS.saxLead; i++) {
    assert.equal(t.snap().sebi!.dance, undefined);
    sound.update(t.snap());
    assert.deepEqual(played, []);
    t.run(1);
  }
  assert.ok(t.snap().sebi!.dance);
  sound.update(t.snap());
  assert.deepEqual(played, ['saxTune1']);
  const u = start();
  u.press(); u.run(5);
  u.room.input('one', { x: 1, z: 0, yaw: 0, seq: 1 } as never);
  u.run(2);
  assert.equal(u.snap().items!.tune, undefined);
  assert.equal((u.room as unknown as { saxPlays: number }).saxPlays, 0);
});

test('it lies on what is under it, wherever its own middle is', () => {
  const model = new THREE.Mesh(new THREE.BoxGeometry(.35, .66, .14));
  model.position.set(.1, .331, .05);
  const box = new THREE.Box3().setFromObject(lying(model)), near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ' + b);
  near(box.min.y, 0);
  near(box.max.y, .14);
  near(box.min.x + box.max.x, 0);
  near(box.min.z + box.max.z, 0);
});

test('a round that ends in the middle of a dance takes nothing from the next one', () => {
  const t = start(), room = t.inside as unknown as { danced: boolean; saxPlays: number };
  t.use();
  assert.ok(room.danced);
  (t.room as unknown as { phase: string }).phase = 'won';
  assert.equal(t.room.start().ok, true);
  assert.equal(room.danced, false);
  assert.equal(room.saxPlays, 0);
});

test('a slap breaks it off, whoever gives it', () => {
  for (const gives of ['alex', 'rada']) {
    const t = start(), rada = [...t.inside.sessions.values()].find((s) => s.character === 'rada')!;
    Object.assign(rada.pose, { x: t.alex.pose.x, z: t.alex.pose.z - (gives === 'alex' ? .7 : -.7), yaw: 0 });
    t.use();
    assert.ok(t.snap().sebi!.dance);
    t.room.use(gives === 'alex' ? 'one' : 'two', { kind: 'slap', id: gives === 'alex' ? 'rada' : 'alex', yaw: 0 } as never);
    assert.equal(t.snap().items!.tune, undefined, gives);
    assert.equal(t.snap().sebi!.dance, undefined, gives);
  }
});

test('from 16 °C on he neither dances nor stops: it is a loud noise that brings him from anywhere in the flat', () => {
  const { living, sebi: own } = landmarks.patrol;
  for (const from of [{ x: living.x + 1.6, z: living.z - .7 }, own]) {
    const t = start(), off = () => Math.hypot(t.inside.sebi.pose.x - t.alex.pose.x, t.inside.sebi.pose.z - t.alex.pose.z);
    // (Until the first note he is out of sight: near by he would have them before it.)
    t.far(own);
    t.inside.round.temperature = ACTS_OF_HEAT.horror;
    t.inside.round.act = 3;
    t.press();
    t.run(ITEMS.saxLead - 1);
    Object.assign(t.inside.sebi, { state: 'Routine', cycle: 'calm', stunned: 0 });
    t.far(from);
    assert.ok(t.inside.items.tune, 'still at it');
    (t.room as unknown as { saxTick(now: number): void }).saxTick(t.inside.items.tune!.tick);
    const heard = t.inside.noises.find((n) => n.kind === 'sax') as { loud?: boolean } | undefined, before = off();
    assert.equal(heard?.loud, true);
    let near = before;
    for (let i = 0; i < 6 * HZ; i++) {
      t.run(1);
      assert.equal(t.snap().sebi!.dance, undefined);
      near = Math.min(near, off());
    }
    assert.ok(near < before - .5, `he comes: ${before.toFixed(2)} to ${near.toFixed(2)}`);
    assert.equal((t.room as unknown as { saxPlays: number }).saxPlays > 0, true, 'it counts all the same');
  }
});

test('any moment ends it at once: a chase, the hammer, the door, the PC on by itself', () => {
  type Starts = { chase(id: 'struggle', who: Session, stand: unknown): boolean; grapple(who: Session): void; holdDoor(lost: number): void; haunting(): void; finale?: unknown; haunted: { tick(): void; view?: unknown } };
  const begin: Record<string, (r: Starts, who: Session) => void> = {
    chase: (r, who) => { assert.ok(r.chase('struggle', who, shoulderAt(who.pose, []))); },
    hammer: (r, who) => { r.finale = { kept: 0 }; r.grapple(who); },
    door: (r) => r.holdDoor(0),
    pc: (r) => { r.haunted.tick = () => { r.haunted.view = {}; }; r.haunting(); },
  };
  for (const [name, now] of Object.entries(begin)) {
    const t = start();
    t.use();
    assert.ok(t.inside.items.tune && t.snap().sebi!.dance, name);
    now(t.room as unknown as Starts, t.alex);
    assert.equal(t.inside.items.tune, undefined, name);
    assert.equal(t.inside.sebi.stunned, 0, name);
    assert.equal(t.alex.act, undefined, name);
    // And none begins under it.
    t.press();
    assert.equal(t.inside.items.tune, undefined, `${name}: not during it`);
  }
});
