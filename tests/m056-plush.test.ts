// M-056: the plush animals of floor 1: toys on the sofa until somebody was in Sebi's room, then they walk only while no living
// player has them in view.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { interest } from '../host/focus.ts';
import { onHisWay, type Plushes } from '../server/plush.ts';
import type { Sebi } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import type { Rainbow } from '../server/puzzles.ts';
import { ACTS, HZ, PLUSH } from '../shared/constants.ts';
import { doors, FRONT_OPEN, landmarks, onStairs, roomAt, stairPoints, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { hideSpots, spotRoom, standSpot } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { containerById } from '../shared/level/items.ts';
import { darkRooms, FAREWELL, freeWidth, inPicture, mayStand, PLUSH_PLACES, SEBI_HALL, SEBI_ROOM, seatOf } from '../shared/level/plush.ts';
import type { Intent, PlushAnimal, Snapshot } from '../shared/protocol.ts';
import { createGaze } from '../shared/plush/gaze.ts';
import { createSteps } from '../shared/plush/steps.ts';
import { timeline } from '../shared/interpolation.ts';
import { stanceOf } from '../shared/plush/model.ts';

useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));

type Session = { socket: string | null; character: string; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; climb?: { floor: number; plush?: Plushes; puzzle?: unknown; done?: number }; arrive(floor: number): void; closed: string[];
  red: { thermostat: string; found: string[] }; leave(s: Session, creak: boolean): void; items: { things: { kind: string; in?: string }[] }; sebi: Omit<Sebi, 'pose'> & { coming: number; state: string } };

const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** On floor 1. `open`: the colours are over, the bathroom is open. Sebi stays away until he is called. */
function setup(characters = ['alex', 'rada'], open = true, seed = 7) {
  const room = new Room('PLUS');
  const tokens = characters.map((c, i) => { const joined = room.join('p' + i, 'PLUS'); room.pick('p' + i, c); return joined.ok ? joined.token : ''; });
  room.start();
  const inside = room as unknown as Inside;
  inside.round.temperature = ACTS.horror;
  room.tick();
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
  session(characters[0]).pose = { ...redPoints.entry, yaw: 0 };
  (session(characters[0]) as { carrying?: string }).carrying = 'thermostat';
  inside.leave(session(characters[0]), false);
  inside.arrive(1);
  const plush = inside.climb!.plush!;
  (plush as unknown as { random: () => number }).random = seeded(seed);
  inside.sebi.coming = Infinity;
  const place = (c: string, p: Point, yaw = session(c).pose.yaw) => { session(c).pose = { x: p.x, z: p.z, yaw }; };
  let seq = 0;
  const push = new Map<string, Point>();
  const tick = () => {
    characters.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x: 0, z: 0, ...push.get(c), yaw: session(c).pose.yaw, seq: ++seq, breath: true }); });
    room.tick();
  };
  const run = (seconds: number, each?: () => void) => { for (let i = 0; i < seconds * HZ; i++) { tick(); each?.(); } };
  const at = () => room.snapshot();
  const animals = () => at().stairs!.plush!.animals;
  const until = (done: () => boolean, most: number) => { let n = 0; while (!done() && n < most * HZ) { tick(); n++; } assert.ok(done(), `not within ${most} s`); return n / HZ; };
  characters.forEach((c, i) => place(c, { x: 7.7 + i * .2, z: 7 - i * .4 }, Math.PI));
  run(1.2);
  if (open) { (inside.climb!.puzzle as Rainbow).open = true; tick(); }
  return { room, inside, tokens, session, place, tick, run, at, animals, until, push, plush, characters };
}
const still = (a: PlushAnimal, b: PlushAnimal) => a.x === b.x && a.z === b.z && a.yaw === b.yaw && a.turn === b.turn && a.nod === b.nod && a.step === b.step && a.pose === b.pose;
const eyesOf = (s: Snapshot) => s.players.filter((p) => p.connected && !p.ghost && !p.hidden);
const shutOf = (s: Snapshot) => s.closed;
const sitting = (list: PlushAnimal[]) => list.filter((a) => a.pose === 'sit').length;

test('every place by hand is on free floor and leaves 0.7 m in its doorway, two of them too', () => {
  for (const p of PLUSH_PLACES) assert.ok(mayStand(p, [FRONT_OPEN, 'andrei']), `${p.x}, ${p.z}`);
  for (const { id } of doors) {
    const here = PLUSH_PLACES.filter((p) => p.door === id);
    assert.ok(freeWidth(id, here) >= PLUSH.doorway, id + ' ' + freeWidth(id, here));
  }
  for (const id of ['living', 'kitchen', 'sebi', 'gaming']) assert.ok(PLUSH_PLACES.some((p) => p.door === id), id);
});

test('on arrival all four sit on the sofa, still, eyes ahead, whoever walks about; it does not begin by itself while the colours are played', () => {
  const t = setup(['alex', 'rada'], false);
  const first = t.animals();
  assert.equal(sitting(first), 4);
  first.forEach((a, i) => { assert.ok(apart(a, seatOf(i)) < .01); assert.equal(a.turn, 0); assert.equal(a.nod, 0); assert.equal(roomAt(a), 'living'); });
  t.place('rada', { x: 9, z: 2.9 }, 0);
  t.run(15, () => assert.ok(t.animals().every((a, i) => still(a, first[i]))));
  // The doorway of Sebi's room is not far enough in.
  t.place('rada', { x: 4.2, z: 4.3 });
  t.run(5);
  assert.equal(sitting(t.animals()), 4);
});

test('one step into Sebi\'s room: the rabbit is behind them, round the corner of the hall, once; the others follow about 12 s apart, unseen', () => {
  const t = setup();
  t.place('alex', { x: 3.4, z: 3.4 }, Math.PI / 2);
  const came = t.until(() => sitting(t.animals()) === 3, 4);
  assert.ok(came < 2, `${came} s`);
  const rabbit = t.animals()[0];
  assert.ok(apart(rabbit, SEBI_HALL) < .01);
  assert.equal(rabbit.pose, 'peek');
  assert.ok(inPicture({ x: 3.4, z: 3.4, yaw: facing({ x: 3.4, z: 3.4 }, SEBI_HALL) }, rabbit, shutOf(t.at())), 'seen when they turn to leave');
  // Alone for 15 s, or until somebody sees it.
  t.run(10, () => { assert.equal(sitting(t.animals()), 3); assert.ok(still(t.animals()[0], rabbit) || t.animals()[0].x === rabbit.x); });
  t.session('alex').pose.yaw = facing(t.session('alex').pose, SEBI_HALL);
  t.tick();
  const looked = t.animals()[0];
  let second = 0;
  t.run(3, () => { assert.ok(still(t.animals()[0], looked), 'frozen under their eyes'); if (sitting(t.animals()) === 2) second ||= t.at().tick; });
  assert.ok(second, 'the bear comes meanwhile');
  t.session('alex').pose.yaw = Math.PI / 2;
  const gap = (t.at().tick - second) / HZ + t.until(() => sitting(t.animals()) === 1, 20);
  assert.ok(gap >= PLUSH.gapTicks / HZ - .1 && gap < 16, `${gap} s`);
  t.until(() => sitting(t.animals()) === 0, 20);
  t.run(30, () => assert.equal(sitting(t.animals()), 0, 'the sofa stays empty'));
});

test('nobody leaves the sofa while a living player looks at it, nor appears where one looks; the TV is dark for every one that is suddenly there', () => {
  const t = setup();
  t.place('rada', { x: 9.6, z: 3 }, 0);
  t.place('alex', { x: 3.4, z: 3.4 }, Math.PI / 2);
  t.run(20, () => assert.equal(sitting(t.animals()), 4));
  t.session('rada').pose.yaw = Math.PI;
  t.session('alex').pose.yaw = facing(t.session('alex').pose, SEBI_HALL);
  t.run(20, () => assert.equal(sitting(t.animals()), 4));
  t.session('alex').pose.yaw = Math.PI / 2;
  let dark = 0;
  t.until(() => { const { cut } = t.at().stairs!.plush!; if (cut) { dark++; assert.ok(cut.rooms.includes('living') && cut.rooms.includes('hall')); } return sitting(t.animals()) === 3; }, 5);
  assert.ok(dark >= PLUSH.cutTicks - 1);
  t.run(PLUSH.darkTicks / HZ);
  assert.equal(t.at().stairs!.plush!.cut?.tick === undefined || t.at().tick - t.at().stairs!.plush!.cut!.tick < PLUSH.darkTicks, true);
});

test('while the colours are played the rabbit waits for the end of a round and then stands on the room\'s side; nobody is ever in the hall', () => {
  const t = setup(['alex', 'rada'], false), game = t.inside.climb!.puzzle as Rainbow;
  t.until(() => game.phase === 'show', 20);
  t.place('alex', { x: 2.2, z: 3.3 }, Math.PI / 2);
  while (game.phase !== 'idle') { t.tick(); assert.equal(sitting(t.animals()), 4, game.phase); }
  t.until(() => { if (game.phase !== 'idle') assert.equal(sitting(t.animals()), 4); return sitting(t.animals()) === 3 || game.open; }, 60);
  // The pause between two rounds is shorter than the TV's cut: with everybody quick it comes when the colours are over.
  assert.ok(game.open || apart(t.animals()[0], SEBI_ROOM) < .01);
  const u = setup(['alex', 'rada'], false), still_ = u.inside.climb!.puzzle as Rainbow;
  (still_ as unknown as { entered: number }).entered = 1e9;
  u.place('alex', { x: 2.2, z: 3.3 }, Math.PI / 2);
  u.until(() => sitting(u.animals()) === 3, 5);
  assert.ok(apart(u.animals()[0], SEBI_ROOM) < .01);
  u.run(120, () => { u.session('alex').pose.yaw += .02; assert.ok(!still_.open); for (const a of u.animals()) assert.notEqual(roomAt(a), 'hall'); });
  assert.equal(sitting(u.animals()), 0);
});

for (const spot of ['sebiBed', 'builtInWardrobe']) {
  test(`not during a warning or a sweep: with somebody in ${spot} the rabbit comes when he has left`, () => {
    const t = setup(['alex', 'rada'], false);
    t.inside.sebi.coming = 12 * HZ;
    t.until(() => !!t.at().sebi!.sweep, 5);
    t.place('alex', standSpot(spot, landmarks.patrol[spotRoom.get(spot)!]), Math.PI / 2);
    t.tick();
    t.room.hide('p0', spot);
    t.place('rada', standSpot('gamingWardrobe', landmarks.patrol.gaming));
    t.room.hide('p1', 'gamingWardrobe');
    assert.ok(t.session('alex').hidden && t.session('rada').hidden);
    t.until(() => { assert.equal(sitting(t.animals()), 4); return !t.at().sebi!.sweep; }, 90);
    t.inside.sebi.coming = 1e6;
    t.until(() => sitting(t.animals()) === 3, 5);
    const rabbit = t.animals()[0];
    assert.notEqual(roomAt(rabbit), 'hall', 'the colours are still played');
    if (spot === 'sebiBed') assert.ok(apart(rabbit, SEBI_ROOM) < .01);
  });
}

test('nobody goes into Sebi\'s room: 20 s after the bathroom has opened they begin, at a door or at the end of the hall', () => {
  const t = setup(), waited = t.until(() => sitting(t.animals()) === 3, 40);
  assert.ok(waited >= PLUSH.lateTicks / HZ - 1.5 && waited < PLUSH.lateTicks / HZ + 4, `${waited} s after the bathroom`);
  assert.ok(t.animals()[0].pose === 'peek');
});

test('Sebi comes: still from the warning until he has left, but for whoever stands in his way, and he finds his way free', () => {
  let stirred = 0, inWay = 0, freed = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const t = setup(['alex', 'rada'], true, seed);
    t.place('alex', { x: 3.4, z: 3.4 }, Math.PI / 2);
    t.until(() => sitting(t.animals()) === 0, 90);
    t.run(5 + seed);
    for (const [i, spot] of ['sebiBed', 'gamingWardrobe'].entries()) { const c = t.characters[i]; t.place(c, standSpot(spot, landmarks.patrol[spotRoom.get(spot)!]), Math.PI / 2); t.room.hide('p' + i, spot); assert.ok(t.session(c).hidden); }
    t.inside.sebi.coming = 10 * HZ;
    t.until(() => t.at().sebi?.sweep === 'warn', 3);
    let before = t.animals();
    const blocked = before.map((a) => onHisWay(a));
    inWay += blocked.filter(Boolean).length;
    while (t.at().sebi?.sweep === 'warn') { t.tick(); const now = t.animals(); now.forEach((a, i) => { if (still(a, before[i])) return; stirred++; assert.ok(blocked[i], 'only out of his way'); }); before = now; }
    freed += before.filter((a, i) => blocked[i] && !onHisWay(a)).length;
    while (t.at().sebi?.sweep) { t.tick(); if (t.at().sebi?.sweep) assert.ok(t.animals().every((a, i) => still(a, before[i])), 'still while he is here'); }
  }
  if (process.env.SHOW) console.log({ stirred, inWay, freed });
  assert.ok(inWay && freed >= inWay * .7, `${freed} of ${inWay} made way`);
});

test('a player who drops in Sebi\'s room and one who comes back change nothing', () => {
  const t = setup();
  t.place('alex', { x: 3.4, z: 3.4 }, Math.PI / 2);
  t.until(() => sitting(t.animals()) === 3, 5);
  t.room.disconnect('p0');
  t.run(5);
  const was = sitting(t.animals());
  assert.ok(was >= 2);
  assert.ok(t.room.join('p0', 'PLUS', t.tokens[0]).ok);
  t.run(3);
  assert.ok(sitting(t.animals()) <= was, 'nobody is back on the sofa');
  t.room.disconnect('p1');
  t.run(60);
  assert.equal(sitting(t.animals()), 0);
});

test('one of the floor\'s two finds is in a drawer in Sebi\'s room, always', () => {
  for (let i = 0; i < 25; i++) {
    const { inside } = setup(['alex'], true, i + 1);
    const finds = inside.items.things.filter((thing) => ['sclipici', 'tort'].includes(thing.kind));
    assert.equal(finds.length, 2);
    assert.ok(finds.some((thing) => thing.in && containerById(thing.in)!.room === 'sebi'));
  }
});

test('everybody out and the way up open: all four stand in the front doorway, not while somebody looks, and they are gone when one goes back in', () => {
  for (const begun of [true, false]) {
    const t = setup();
    if (begun) { t.place('alex', { x: 3.4, z: 3.4 }, Math.PI / 2); t.until(() => sitting(t.animals()) === 0, 90); }
    const door = (p: Point) => facing(p, { x: 7.8, z: 10.1 });
    t.place('alex', stairPoints.arrive[0], door(stairPoints.arrive[0]));
    t.place('rada', stairPoints.arrive[1], -Math.PI / 2);
    t.run(3);
    assert.ok(t.at().stairs!.gate);
    assert.ok(t.animals().every((a) => FAREWELL.every((f) => apart(a, f) > .01)), 'somebody looks at the door');
    t.session('alex').pose.yaw = -Math.PI / 2;
    t.until(() => t.animals().every((a, i) => apart(a, FAREWELL[i]) < .01), 4);
    const cut = t.at().stairs!.plush!.cut!;
    assert.ok(cut.rooms.includes('andrei') && cut.rooms.includes('hall'));
    t.session('alex').pose.yaw = door(t.session('alex').pose);
    t.tick();
    const seen = t.animals();
    // One goes back in, right through them, looking at them all the way.
    t.place('rada', { x: 7.9, z: 9.2 }, Math.PI);
    t.run(3, () => assert.ok(t.animals().every((a, i) => still(a, seen[i]))));
    t.session('rada').pose.yaw = 0;
    t.session('alex').pose.yaw = -Math.PI / 2;
    t.until(() => t.animals().every((a) => FAREWELL.every((f) => apart(a, f) > .3)), 20);
    t.inside.arrive(2);
    assert.equal(t.at().stairs!.plush, undefined);
  }
});

/** Bots that turn at random and walk where the way is free. Every rule, every tick. */
function stroll(characters: string[], minutes: number, seed: number, game: boolean) {
  const random = seeded(seed), t = setup(characters, !game, seed);
  if (game) (t.inside.climb!.puzzle as unknown as { entered: number }).entered = 1e9;
  const to = new Map<string, { yaw: number; until: number; go: boolean }>();
  let last = t.at(), walked = 0, seenTicks = 0, close = Infinity;
  const rested = new Map<number, string>();
  for (let n = 0; n < minutes * 60 * HZ; n++) {
    for (const c of characters) {
      const s = t.session(c);
      let plan = to.get(c);
      if (!plan || n >= plan.until) {
        plan = { yaw: random() * Math.PI * 2, until: n + Math.ceil((.3 + random() * (random() < .25 ? 14 : 4)) * HZ), go: random() < .5 };
        to.set(c, plan);
        // Now and then somewhere else.
        if (random() < .08) { const rooms = ['living', 'sebi', 'hall', 'gaming', 'kitchen'] as const; t.place(c, landmarks.patrol[rooms[Math.floor(random() * rooms.length)]]); }
        else if (random() < .03) t.place(c, hall(random));
      }
      // As fast as a thumb.
      const d = Math.atan2(Math.sin(plan.yaw - s.pose.yaw), Math.cos(plan.yaw - s.pose.yaw));
      s.pose.yaw += Math.max(-.5, Math.min(.5, d));
      t.push.set(c, plan.go ? { x: -Math.sin(s.pose.yaw) * .8, z: -Math.cos(s.pose.yaw) * .8 } : { x: 0, z: 0 });
    }
    t.tick();
    const now = t.at(), a = last.stairs!.plush!.animals, b = now.stairs!.plush!.animals, eyes = eyesOf(now), before = eyesOf(last);
    b.forEach((animal, i) => {
      const same = still(animal, a[i]), seen = eyes.some((p) => inPicture(p, animal, shutOf(now))) || before.some((p) => inPicture(p, a[i], shutOf(last)));
      if (seen) { seenTicks++; assert.ok(same, `tick ${n}: ${i} moved while seen`); }
      if (animal.pose === 'sit') return;
      if (!same && animal.pose === 'walk') {
        walked++;
        const step = apart(animal, a[i]);
        assert.ok(step <= PLUSH.speed / HZ + .003, `tick ${n}: a step of ${step}`);
        for (const p of now.players) if (!p.ghost && step > 0 && apart(p, animal) < apart(p, a[i]) - 1e-3) { const d = apart(p, animal); if (d < PLUSH.near.at(-1)! - .002) assert.fail(`tick ${n}: walked to ${d.toFixed(2)} m`); close = Math.min(close, d); }
      }
      const crowd = characters.length > 1 ? PLUSH.crowd : PLUSH.crowdSolo;
      if (!same && animal.pose === 'walk' && a[i].pose === 'walk') for (const p of now.players) if (!p.ghost && apart(p, a[i]) >= crowd + .1 && apart(p, animal) < crowd) assert.ok(b.filter((o) => o.pose !== 'sit' && apart(o, p) < crowd).length <= 2, `tick ${n}: three round one player`);
      if (game) assert.notEqual(roomAt(animal), 'hall', `tick ${n}: on the squares`);
      if (same && animal.pose !== 'walk') {
        const key = `${animal.x},${animal.z},${animal.pose}`;
        if (rested.get(i) !== key) { rested.set(i, key); resting.push({ animal, closed: now.closed }); }
      }
    });
    // Two at one doorway leave room; whoever is frozen in the middle of a walk does not count.
    const placed = b.filter((x) => x.pose === 'peek' || x.pose === 'stand' && mayStand(x, now.closed));
    for (const { id } of doors) assert.ok(freeWidth(id, placed) >= PLUSH.doorway, `tick ${n}: ${id} ${freeWidth(id, placed)}`);
    last = now;
  }
  return { walked, seenTicks, close, sat: sitting(t.animals()) };
}
const hall = (random: () => number) => { const spots = hideSpots.filter((s) => s.box.x < 20); const s = spots[Math.floor(random() * spots.length)]; return standSpot(s.id, landmarks.patrol[spotRoom.get(s.id)!]); };
const resting: { animal: PlushAnimal; closed: string[] }[] = [];

/** Minutes of simulated evenings: SIM_MINUTES=200 for the card's number. */
const MINUTES = Number(process.env.SIM_MINUTES ?? 16);
/** SIM_PART=2/6: only every sixth round, from the third on, to run the parts side by side. */
const [PART, PARTS] = (process.env.SIM_PART ?? '0/1').split('/').map(Number);
test(`${MINUTES} simulated minutes with 1 to 4 bots that turn at random: no step in view, none too close, none on the squares`, () => {
  const all = ['alex', 'rada', 'marica', 'klax'], sum = { walked: 0, seenTicks: 0, close: Infinity };
  const each = 2, rounds = Math.max(8, Math.round(MINUTES / each));
  for (let k = PART; k < rounds; k += PARTS) {
    const r = stroll(all.slice(0, k % 4 + 1), MINUTES / rounds, 101 + k * 37, k % 8 >= 4);
    sum.walked += r.walked; sum.seenTicks += r.seenTicks; sum.close = Math.min(sum.close, r.close);
  }
  const bad = resting.filter(({ animal, closed }) => !mayStand(animal, closed) && FAREWELL.every((f) => apart(f, animal) > .01));
  if (process.env.SHOW) console.log(sum, 'rests', resting.length, 'in a forbidden place', bad.length, bad.slice(0, 5).map((b) => [b.animal.x, b.animal.z, b.animal.pose].join()));
  assert.equal(bad.length, 0, JSON.stringify(bad[0]));
  assert.ok(sum.walked > MINUTES / PARTS * 20 && sum.seenTicks > MINUTES / PARTS * 100, JSON.stringify(sum));
  assert.ok(resting.length > MINUTES / PARTS * 2);
  assert.ok(onHisWay(landmarks.patrol.hall) && !onStairs(landmarks.patrol.hall));
});

test('a phone 250 ms behind: fifty fast looks back, and nothing in its picture ever moves', () => {
  const t = setup(['alex'], true, 11), LAG = 5, FRAMES = 3, gaze = createGaze();
  t.place('alex', landmarks.patrol.sebi); t.run(1);
  const me = { ...landmarks.patrol.living, yaw: 0 };
  // What the phone knows of the server is LAG ticks old, and the server hears of its turns LAG ticks late.
  const sent: Intent[] = [], late: Snapshot[] = [];
  let ms = 0, looks = 0, changed = 0, held = 0, was: readonly PlushAnimal[] | undefined, eye: Intent = { ...me }, clock: ReturnType<typeof timeline> | undefined;
  const picture = () => {
    const shot = clock!.sample(ms), now = gaze.look(shot.stairs!.plush!.animals, eye, shot.closed, ms)!;
    now.forEach((a, i) => {
      if (!was || !(inPicture(eye, a, shot.closed) || inPicture(eye, was[i], shot.closed))) { if (was && !still(a, was[i])) changed++; return; }
      assert.deepEqual(stanceOf(a), stanceOf(was[i]));
      assert.ok(still(a, was[i]), `look ${looks}: ${JSON.stringify(was[i])} -> ${JSON.stringify(a)}`);
      if (!still(a, shot.stairs!.plush!.animals[i])) held++;
    });
    was = now;
  };
  const ticks = (n: number, turn = 0) => {
    for (let i = 0; i < n; i++) {
      sent.push({ ...eye });
      const heard = sent.at(-1 - LAG) ?? sent[0];
      t.place('alex', heard, heard.yaw); t.tick();
      late.push(t.at());
      const news = late.at(-1 - LAG);
      if (news) { if (clock) clock.push(news, ms); else clock = timeline(news, ms); }
      for (let f = 0; f < FRAMES; f++) { ms += 1000 / HZ / FRAMES; eye = { ...eye, yaw: eye.yaw + turn / n / FRAMES }; if (clock) picture(); }
    }
  };
  ticks(20);
  for (; looks < 50; looks++) {
    if (looks % 10 === 0) { const to = [landmarks.patrol.living, landmarks.patrol.kitchen, landmarks.patrol.sebi, landmarks.patrol.gaming, landmarks.patrol.living][looks / 10]; eye = { ...eye, ...to, yaw: eye.yaw }; was = undefined; ticks(30); }
    ticks(17 + looks % 5 * 9);
    // Round in a fifth of a second, a moment there, and back.
    ticks(4, Math.PI); ticks(6); ticks(4, looks % 2 ? Math.PI : -Math.PI);
  }
  if (process.env.SHOW) console.log({ changed, held });
  assert.ok(changed > 300, `they walked behind it (${changed} frames)`);
  assert.ok(held > 0, 'and news was held back');
});

test('the fabric steps: behind you, on the nearest phone, once in 20 s, gone when you turn', () => {
  let started = 0, stopped = 0;
  const t = setup(['alex', 'rada']), shot = t.at(), steps = createSteps(() => { started++; return () => { stopped++; }; });
  const eye = { ...landmarks.patrol.gaming, yaw: 0 }, walker = { x: eye.x, z: eye.z + 1.5, yaw: 0, pose: 'walk' as const, turn: 0, nod: 0, step: 0 };
  const state = (away: Point): Snapshot => ({ ...shot, players: shot.players.map((p) => p.character === 'rada' ? { ...p, ...away } : { ...p, ...eye }), stairs: { ...shot.stairs!, plush: { animals: [walker] } } });
  const alone = state(landmarks.patrol.sebi);
  steps(state({ x: walker.x, z: walker.z + .5 }), 'alex', eye, 0); assert.equal(started, 0, 'the other one is nearer');
  steps(alone, 'alex', { ...eye, yaw: Math.PI }, 0); assert.equal(started, 0, 'in view');
  steps(alone, 'alex', undefined, 0); assert.equal(started, 0, 'a ghost, or hidden');
  steps(alone, 'alex', eye, 100); assert.equal(started, 1);
  steps(alone, 'alex', { ...eye, yaw: .2 }, 200); assert.equal(stopped, 0);
  steps(alone, 'alex', { ...eye, yaw: .4 }, 300); assert.equal(stopped, 1);
  steps(alone, 'alex', eye, 19_000); assert.equal(started, 1);
  steps(alone, 'alex', eye, 20_200); assert.equal(started, 2);
});

test('the TV: both cameras of a jump are dark before and after it; the big picture is not held by Sebi a floor below', () => {
  const t = setup();
  t.place('alex', { x: 3.4, z: 3.4 }, Math.PI / 2);
  t.until(() => !!t.at().stairs!.plush!.cut, 4);
  let was = t.at(), jumps = 0;
  t.run(3, () => {
    const now = t.at();
    now.stairs!.plush!.animals.forEach((a, i) => {
      const from = was.stairs!.plush!.animals[i];
      if (apart(a, from) < .3) return;
      jumps++;
      for (const p of [a, from]) for (const s of [was, now]) assert.ok(darkRooms(s).includes(roomAt(p)!), roomAt(p));
    });
    was = now;
  });
  assert.equal(jumps, 1);
  assert.deepEqual(darkRooms(was), []);
  assert.equal(was.sebi!.away, true);
  assert.equal(interest(was, ['andrei'])[0], 0);
});

test('in view: beside a phone that looks down, and through the glass door; a wooden one hides them', () => {
  const eye = { ...landmarks.patrol.gaming, yaw: 0 }, beside = { x: eye.x + .9, z: eye.z + .12, yaw: 0 }, behind = { x: eye.x, z: eye.z + 1.2, yaw: 0 };
  assert.ok(!inPicture(eye, beside, []) && !inPicture({ ...eye, pitch: 0 }, beside, []));
  assert.ok(inPicture({ ...eye, pitch: -1.1 }, beside, []));
  for (const pitch of [-1.22, -.6, 0, 1.15]) assert.ok(!inPicture({ ...eye, pitch }, behind, []), 'a step behind is behind');
  for (const [id, from, to] of [['living', { x: 7.9, z: 6 }, { x: 7.9, z: 3.6 }], ['kitchen', { x: 7.7, z: 6.2 }, { x: 9.4, z: 6.2 }]] as const) {
    const looks = { ...from, yaw: facing(from, to) }, at = { ...to, yaw: 0 };
    assert.ok(inPicture(looks, at, []), id);
    assert.equal(inPicture(looks, at, [id]), id === 'living', id);
  }
});

test('Sebi comes while they stand in the front doorway: gone as soon as nobody looks', () => {
  const t = setup();
  t.place('alex', stairPoints.arrive[0], -Math.PI / 2);
  t.place('rada', stairPoints.arrive[1], -Math.PI / 2);
  t.until(() => t.animals().every((a, i) => apart(a, FAREWELL[i]) < .01), 6);
  Object.defineProperty(t.inside.sebi, 'about', { get: () => true, configurable: true });
  t.until(() => t.animals().every((a) => FAREWELL.every((f) => apart(a, f) > .3)), 5);
});
