import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { Sebi, type Lure, type Noise } from '../server/sebi.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, LURE, SEBI } from '../shared/constants.ts';
import { CLOTHES_FROM, landmarks, roomAt, rooms, taps } from '../shared/level/apartment.ts';
import { approach, pieceRoom, targetsInView } from '../shared/level/motion.ts';
import { center, facing, piece, skipErrand, world } from './places.ts';

// M-024 step 3, "Lures" (gameplay v2 §6b): clothes on the floor, a light a player switched on, water left running.
const code = 'LURE';
type Pose = { x: number; z: number; yaw: number };
type Session = { character: string | null; pose: Pose; hidden?: string; carrying?: string };
type InnerSebi = { pose: Pose; path: unknown[]; state: string; frozen(): string | undefined };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; sebi: InnerSebi; closed: string[]; dark: string[];
  lures(): Lure[] };

const dresser = piece(CLOTHES_FROM).box;
const atDresser = approach(dresser, 'sebi');
/** In the living room, far from his first stops: piles dropped here are in another room than him. */
const living = { x: 9.5, z: 2.6 };
const tapPose = (id: string) => { const box = piece(id).box; return { ...approach(box, pieceRoom(box)), yaw: facing(approach(box, pieceRoom(box)), center(box)) }; };
const livingSwitch = rooms.find((r) => r.id === 'living')!.switch;
const atLivingSwitch = { x: livingSwitch.x, z: livingSwitch.z - .5 };
/** In the hall, looking at the living-room door and the room behind it (10 m sight for lit rooms). */
const hallLookingIn = { x: 6.0, z: 5.6, yaw: facing({ x: 6.0, z: 5.6 }, landmarks.patrol.living) };
const dial = center(piece('thermostat').box);

function start() {
  const room = new Room(code, undefined, { ejects: false, freeTalk: true });
  for (const [socket, character] of [['one', 'alex'], ['two', 'rada']] as const) {
    room.join(socket, code);
    room.pick(socket, character);
  }
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  const session = (character: string) => [...inside.sessions.values()].find((s) => s.character === character)!;
  const place = (character: string, at: { x: number; z: number; yaw?: number }) => {
    const s = session(character);
    s.pose = { ...s.pose, ...at };
  };
  // Rada waits in the far bathroom out of everyone's way.
  place('rada', tapPose('bath2Shower'));
  const socketOf = { alex: 'one', rada: 'two' } as const;
  const use = (character: 'alex' | 'rada', kind: Parameters<Room['use']>[1]['kind'], id?: string) =>
    room.use(socketOf[character], { kind, yaw: session(character).pose.yaw, id });
  const input = (character: 'alex' | 'rada', yaw: number, hold: boolean) =>
    room.input(socketOf[character], { x: 0, z: 0, yaw, seq: inside.round.elapsed + 1, hold } as never);
  const sebi = () => room.snapshot().sebi!;
  /** Tick until `done` (true) or `max` ticks (false). */
  const until = (done: () => boolean, max = 60 * HZ, each?: () => void) => {
    for (let i = 0; i < max; i++) { each?.(); room.tick(); if (done()) return true; }
    return false;
  };
  /** Alex takes a pile at Sebi's dresser and throws it down at `at`. Returns the tick of the drop. */
  const throwClothes = (at: { x: number; z: number }) => {
    place('alex', { ...atDresser, yaw: facing(atDresser, center(dresser)) });
    use('alex', 'clothes', CLOTHES_FROM);
    assert.equal(session('alex').carrying, 'clothes', 'picked up');
    place('alex', at);
    use('alex', 'drop', 'clothes');
    assert.equal(session('alex').carrying, undefined, 'thrown down');
    return inside.round.elapsed;
  };
  return { room, inside, session, place, use, input, sebi, until, throwClothes };
}

test('clothes: he notices the pile from another room after the delay, walks over, picks it up in 4 s, says L05, goes back', () => {
  const t = start();
  const dropped = t.throwClothes(living);
  const pile = t.room.snapshot().clothes;
  assert.equal(pile.length, 1);
  assert.equal(roomAt(pile[0]), 'living');
  // Alex leaves for the far bathroom.
  t.place('alex', tapPose('bath2Sink'));
  assert.ok(t.until(() => t.sebi().state === 'Distracted', 10 * HZ), 'pulled away');
  assert.equal(t.inside.round.elapsed - dropped, LURE.delayTicks, 'after the notice delay');
  assert.notEqual(roomAt(t.sebi()), 'living', 'from another room');
  assert.deepEqual(t.sebi().lure?.kind, 'clothes');
  assert.ok(t.until(() => t.sebi().say?.id === 'L05', 40 * HZ), 'reaches the pile and says L05');
  const said = t.inside.round.elapsed;
  assert.ok(Math.hypot(t.sebi().x - pile[0].x, t.sebi().z - pile[0].z) < .5, 'at the pile');
  assert.ok(t.until(() => t.room.snapshot().clothes.length === 0, 10 * HZ), 'pile gone');
  assert.ok(Math.abs(t.inside.round.elapsed - said - (LURE.fixTicks - 1)) <= 1, `fix took ${t.inside.round.elapsed - said} ticks`);
  assert.equal(t.sebi().state, 'Routine', 'back to the routine');
  assert.equal(t.sebi().lure, undefined);
});

test('water: a tap in a bathroom pulls him from anywhere after 2 s; he closes it in 4 s and says W01', () => {
  for (const id of ['bathSink', 'bath2Sink']) {
    const t = start();
    const pose = tapPose(id);
    t.place('alex', pose);
    assert.ok(targetsInView(pose, pose.yaw).some((o) => o.kind === 'tap' && o.id === id), `${id} is a USE target`);
    t.use('alex', 'tap', id);
    assert.deepEqual(t.room.snapshot().water, [id]);
    const opened = t.inside.round.elapsed;
    t.place('alex', living);
    assert.ok(t.until(() => t.sebi().state === 'Distracted', 10 * HZ));
    assert.equal(t.inside.round.elapsed - opened, LURE.delayTicks);
    assert.notEqual(roomAt(t.sebi()), roomAt(pose), 'heard from another room');
    assert.ok(t.until(() => t.sebi().say?.id === 'W01', 40 * HZ), 'reaches the tap');
    assert.equal(roomAt(t.sebi()), roomAt(pose));
    const said = t.inside.round.elapsed;
    assert.ok(t.until(() => t.room.snapshot().water.length === 0, 10 * HZ), 'tap closed');
    assert.ok(Math.abs(t.inside.round.elapsed - said - (LURE.fixTicks - 1)) <= 1);
    assert.equal(t.sebi().state, 'Routine');
  }
  assert.deepEqual(taps.map((p) => roomAt(center(p.box))).sort(), ['bath', 'bath', 'bath2', 'bath2']);
});

test('light: only a light a player switched on, and only once he can see into the lit room', () => {
  const t = start();
  // Every light starts on: a lit room he can see is not a lure by itself.
  assert.deepEqual(t.room.snapshot().dark, []);
  t.inside.sebi.pose = { ...hallLookingIn };
  for (let i = 0; i < 3 * HZ; i++) {
    t.room.tick();
    assert.notEqual(t.sebi().lure?.kind, 'light', 'lights on from the start are no lure');
  }
  // A light someone switched off and back on is bait.
  t.place('alex', { ...atLivingSwitch, yaw: facing(atLivingSwitch, livingSwitch) });
  assert.equal(roomAt(atLivingSwitch), 'living');
  t.use('alex', 'light', 'living');
  assert.ok(t.room.snapshot().dark.includes('living'));
  t.use('alex', 'light', 'living');
  assert.ok(!t.room.snapshot().dark.includes('living'));
  t.place('alex', tapPose('bath2Sink'));
  // He is in his own room facing away from the living room: no line of sight, no pull, however long it burns.
  const blind = { ...landmarks.patrol.sebi, yaw: facing(landmarks.patrol.sebi, landmarks.patrol.gaming) };
  for (let i = 0; i < 5 * HZ; i++) {
    t.inside.sebi.pose = { ...blind };
    t.inside.sebi.path = [];
    t.room.tick();
    assert.notEqual(t.sebi().state, 'Distracted', `blind at tick ${i}`);
  }
  // Now he stands in the hall looking in: he goes and turns it off.
  t.inside.sebi.pose = { ...hallLookingIn };
  assert.ok(t.until(() => t.sebi().state === 'Distracted', 2), 'sees the lit room');
  assert.equal(t.sebi().lure?.kind, 'light');
  assert.ok(t.until(() => t.sebi().say?.id === 'L08', 30 * HZ), 'at the switch, L08');
  assert.equal(roomAt(t.sebi()), 'living');
  assert.ok(Math.hypot(t.sebi().x - livingSwitch.x, t.sebi().z - livingSwitch.z) < 1, 'by the switch');
  assert.ok(t.until(() => t.room.snapshot().dark.includes('living'), 10 * HZ), 'light off');
  assert.equal(t.sebi().state, 'Routine');
});

test('the light lure needs line of sight: the room Room hands Sebi has look points he checks against closed doors', () => {
  const t = start();
  t.place('alex', { ...atLivingSwitch, yaw: facing(atLivingSwitch, livingSwitch) });
  t.use('alex', 'light', 'living');
  t.use('alex', 'light', 'living');
  const lure = t.inside.lures().find((l) => l.kind === 'light')!;
  assert.ok(lure?.look?.length, 'a light lure carries look points');
  const sebi = new Sebi(0, { freeTalk: true });
  const round = t.inside.round;
  for (let i = 0; i < LURE.delayTicks; i++) round.tick();
  // Same hall pose, but the living-room door shut: he cannot see in.
  Object.assign(sebi as unknown as InnerSebi, { pose: { ...hallLookingIn } });
  sebi.tick(world({ round, closed: ['living'], dark: [], players: [], lures: [lure] }));
  assert.notEqual(sebi.snapshot().state, 'Distracted', 'door shut: no sight');
  Object.assign(sebi as unknown as InnerSebi, { pose: { ...hallLookingIn } });
  sebi.tick(world({ round, closed: [], dark: [], players: [], lures: [lure] }));
  assert.equal(sebi.snapshot().state, 'Distracted', 'door open: he sees it');
});

test('cooldown: 30 s per kind from the pull; a second pile during it is ignored, a tap is not', () => {
  const t = start();
  t.throwClothes(living);
  t.place('alex', tapPose('bath2Sink'));
  assert.ok(t.until(() => t.room.snapshot().clothes.length === 0, 60 * HZ), 'first pile fixed');
  const fixed = t.inside.round.elapsed;
  // A second pile right away, in the hall far from him.
  t.throwClothes(landmarks.patrol.hall);
  t.place('alex', tapPose('bathSink'));
  t.use('alex', 'tap', 'bathSink');
  t.place('alex', tapPose('bath2Sink'));
  const kinds = new Set<string>();
  let clothesAt: number | undefined;
  t.until(() => t.room.snapshot().clothes.length === 0, 90 * HZ, () => {
    const l = t.sebi().lure;
    if (l) kinds.add(l.kind);
    if (l?.kind === 'clothes' && clothesAt === undefined) clothesAt = t.inside.round.elapsed;
  });
  assert.ok(kinds.has('water'), 'the tap pulls him during the clothes cooldown');
  assert.ok(clothesAt !== undefined, 'the second pile is taken eventually');
  assert.ok(clothesAt! - fixed >= LURE.cooldownTicks, `second pile followed ${(clothesAt! - fixed) / HZ} s after the first fix`);
  assert.equal(t.room.snapshot().clothes.length, 0);
});

test('carrying: only drop is offered, no heating or hiding; piles are capped; hidden or caught players cannot pick up', () => {
  const t = start();
  const pose = { ...atDresser, yaw: facing(atDresser, center(dresser)) };
  assert.deepEqual(targetsInView(pose, pose.yaw).map((o) => o.kind), ['clothes']);
  assert.deepEqual(targetsInView(pose, pose.yaw, { carrying: 'clothes' }).map((o) => o.kind), ['drop']);
  const atDial = landmarks.thermostat;
  assert.deepEqual(targetsInView(atDial, facing(atDial, dial), { carrying: 'clothes' }).map((o) => o.kind), ['drop']);
  // Carrying, a held USE at the dial does not heat.
  t.place('alex', pose);
  t.use('alex', 'clothes', CLOTHES_FROM);
  assert.equal(t.room.snapshot().players.find((p) => p.character === 'alex')!.carrying, 'clothes', 'in the snapshot');
  t.place('alex', atDial);
  for (let i = 0; i < 2 * HZ; i++) { t.input('alex', facing(atDial, dial), true); t.room.tick(); }
  assert.equal(t.room.snapshot().heating, false, 'cannot heat with full arms');
  t.use('alex', 'door', 'sebi');
  assert.equal(t.session('alex').carrying, 'clothes', 'a door USE does nothing while carrying');
  t.room.hide('one', 'sebi');
  assert.equal(t.session('alex').hidden, undefined, 'cannot hide with full arms');
  t.use('alex', 'drop', 'clothes');
  // Max piles.
  for (let i = 0; i < LURE.piles + 2; i++) t.throwClothes({ x: 6 + i * .3, z: 9.4 });
  const piles = t.room.snapshot().clothes;
  assert.equal(piles.length, LURE.piles, 'capped');
  const thrown = 1 + LURE.piles + 2;
  assert.deepEqual(piles.map((p) => p.id), Array.from({ length: LURE.piles }, (_, i) => thrown - LURE.piles + 1 + i), 'oldest piles go first');
  // Hidden: USE only comes out.
  const alex = t.session('alex');
  t.place('alex', pose);
  alex.hidden = 'sebi';
  t.use('alex', 'clothes', CLOTHES_FROM);
  assert.equal(alex.carrying, undefined, 'hidden cannot pick up');
  alex.hidden = undefined;
  // Caught (held by the ear or lectured): no pick up; being caught empties the arms.
  t.inside.sebi.frozen = () => 'alex';
  t.use('alex', 'clothes', CLOTHES_FROM);
  assert.equal(alex.carrying, undefined, 'caught cannot pick up');
  delete (t.inside.sebi as Partial<InnerSebi>).frozen;
  t.use('alex', 'clothes', CLOTHES_FROM);
  assert.equal(alex.carrying, 'clothes');
  // Step 4: the arms empty where the Room places the captive (on the ear walk and in the kitchen lecture).
  t.inside.sebi.frozen = () => 'alex';
  (t.inside.sebi as unknown as { captive: () => object }).captive = () => ({ character: 'alex', x: alex.pose.x, z: alex.pose.z });
  t.room.tick();
  assert.equal(alex.carrying, undefined, 'caught: the clothes are gone');
});

test('act 3 (the hunt): a pile dropped in the hunt pulls him out of it (design §7); light lures are impossible', () => {
  const t = start();
  // The flip clears every bait and kills the switches.
  t.place('alex', { ...atLivingSwitch, yaw: facing(atLivingSwitch, livingSwitch) });
  t.use('alex', 'light', 'living');
  t.use('alex', 'light', 'living');
  assert.ok(t.inside.lures().some((l) => l.kind === 'light'), 'bait before the flip');
  const round = t.inside.round;
  // Step 6: straight to the hunt, without the red-door errand (tested in m024-reddoor).
  skipErrand(t.room);
  Object.assign(round as unknown as { temperature: number }, { temperature: ACTS.horror });
  (t.inside.sebi as unknown as { alerts: number }).alerts = SEBI.alerts.filter((x) => x <= ACTS.horror).length;
  assert.ok(t.until(() => round.act === 3, 30 * HZ), 'the flip');
  assert.ok(t.until(() => t.sebi().state === 'Hunt', ACTS.stareTicks + 2 * HZ), `hunting after the stare (${t.sebi().state})`);
  t.until(() => false, 3 * HZ);
  assert.ok(!t.inside.lures().some((l) => l.kind === 'light'), 'bait cleared at the flip');
  t.use('alex', 'light', 'living');
  t.use('alex', 'light', 'living');
  assert.ok(!t.inside.lures().some((l) => l.kind === 'light'), 'switches are dead in act 3: no new bait');
  // Clothes thrown in the hunt pull him (players hidden away from him).
  t.throwClothes(landmarks.patrol.living);
  // Both players out of his sight for the rest (any sighting in the hunt is a catch): marked hidden in no real spot.
  t.session('alex').hidden = t.session('rada').hidden = 'test-nowhere';
  const pulled = t.until(() => t.sebi().state === 'Distracted', 40 * HZ);
  assert.ok(pulled, `pulled out of the hunt (state ${t.sebi().state})`);
  assert.equal(t.sebi().lure?.kind, 'clothes');
  assert.ok(t.until(() => t.room.snapshot().clothes.length === 0, 60 * HZ), 'pile picked up in act 3');
  assert.ok(['Hunt', 'Check'].includes(t.sebi().state), `back to the hunt, not the routine: ${t.sebi().state}`);
});

test('running footsteps next to him while he fixes a pile do not stop the fix (act 2)', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  Object.assign(round as unknown as { act: number; temperature: number }, { act: 2, temperature: 11 });
  (sebi as unknown as { alerts: number }).alerts = SEBI.alerts.filter((x) => x <= 11).length;
  const pile = { x: landmarks.patrol.hall.x, z: landmarks.patrol.hall.z };
  const lures: Lure[] = [{ kind: 'clothes', id: '1', ...pile, since: round.elapsed }];
  const noises: Noise[] = [];
  let fixedAt: number | undefined;
  const w = world({ round, closed: [], dark: [], players: [], lures, noises, fix: (l) => { lures.splice(lures.indexOf(l), 1); fixedAt = round.elapsed; } });
  let saidAt: number | undefined;
  const states = new Set<string>();
  for (let i = 0; i < 60 * HZ && fixedAt === undefined; i++) {
    const me = sebi.snapshot();
    // A player jogging 2 m from him every tick from the moment he starts fixing.
    noises.splice(0, noises.length, ...(saidAt === undefined ? [] : [{ kind: 'run' as const, x: me.x + 2, z: me.z }]));
    round.tick({ radiators: 0, windows: 0, away: false });
    sebi.tick(w);
    if (saidAt === undefined && sebi.snapshot().say?.id === 'L05') saidAt = round.elapsed;
    if (saidAt !== undefined) states.add(sebi.snapshot().state);
  }
  assert.ok(saidAt !== undefined, 'reached the pile');
  assert.ok(fixedAt !== undefined, 'the fix ends');
  assert.ok(Math.abs(fixedAt! - saidAt! - (LURE.fixTicks - 1)) <= 1, `fix took ${(fixedAt! - saidAt!) / HZ} s with footsteps`);
  assert.ok(!states.has('Investigate'), `did not turn for the footsteps while fixing: ${[...states]}`);
});

test('abuse: tap on, he leaves, tap off before he arrives, tap on again: no pull for 30 s, his routine goes on', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  const lures: Lure[] = [];
  const w = world({ round, closed: [], dark: [], players: [], lures, fix: (l) => lures.splice(lures.indexOf(l), 1) });
  const inner = sebi as unknown as { remaining: number; arrived: boolean; path: unknown[] };
  const step = () => { round.tick({ radiators: 0, windows: 0, away: false }); sebi.tick(w); };
  // Let him settle at his first stop.
  for (let i = 0; i < 2 * HZ; i++) step();
  assert.equal(sebi.snapshot().state, 'Routine');
  const activity = sebi.snapshot().activity;
  const water = (): Lure => ({ kind: 'water', id: 'bath2Sink', ...tapPose('bath2Sink'), since: round.elapsed });
  lures.push(water());
  for (let i = 0; i < 3 * HZ && sebi.snapshot().state !== 'Distracted'; i++) step();
  assert.equal(sebi.snapshot().state, 'Distracted', 'the first tap pulls him');
  const pulledAt = round.elapsed;
  const remainingAtPull = inner.remaining;
  for (let i = 0; i < HZ; i++) step();
  lures.length = 0; // tap off before he arrives
  step();
  assert.equal(sebi.snapshot().state, 'Routine', 'never mind: back to the routine');
  assert.ok(inner.remaining <= remainingAtPull, 'the stop is not restarted');
  lures.push(water()); // tap on again
  let pulledAgain: number | undefined;
  const remainings: number[] = [];
  for (let i = 0; i < 40 * HZ && pulledAgain === undefined; i++) {
    step();
    if (sebi.snapshot().state === 'Distracted') pulledAgain = round.elapsed;
    if (sebi.snapshot().activity === activity && inner.arrived && !inner.path.length) remainings.push(inner.remaining);
  }
  assert.ok(pulledAgain === undefined || pulledAgain - pulledAt >= LURE.cooldownTicks,
    `second tap pulled him ${((pulledAgain ?? 0) - pulledAt) / HZ} s after the first pull`);
  assert.ok(remainings.length > 1 && remainings.at(-1)! < remainings[0] || sebi.snapshot().activity !== activity,
    'his stop keeps counting down (or he has moved on)');
});

test('after any lure ends no lure of any kind pulls him for 8 s', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  const pile = { x: landmarks.patrol.hall.x, z: landmarks.patrol.hall.z };
  const lures: Lure[] = [{ kind: 'clothes', id: '1', ...pile, since: 0 }];
  let fixedAt: number | undefined;
  const w = world({ round, closed: [], dark: [], players: [], lures, fix: (l) => { lures.splice(lures.indexOf(l), 1); fixedAt = round.elapsed; } });
  const step = () => { round.tick({ radiators: 0, windows: 0, away: false }); sebi.tick(w); };
  for (let i = 0; i < 60 * HZ && fixedAt === undefined; i++) step();
  assert.ok(fixedAt !== undefined);
  lures.push({ kind: 'water', id: 'bathSink', ...tapPose('bathSink'), since: round.elapsed - LURE.delayTicks });
  let pulled: number | undefined;
  for (let i = 0; i < 20 * HZ && pulled === undefined; i++) { step(); if (sebi.snapshot().state === 'Distracted') pulled = round.elapsed; }
  assert.ok(pulled !== undefined, 'the tap pulls him after the gap');
  assert.ok(Math.abs(pulled! - fixedAt! - LURE.gapTicks) <= 1, `pulled ${(pulled! - fixedAt!) / HZ} s after the fix`);
});

test('the gas bill is not interrupted by a lure; he follows it after', () => {
  const sebi = new Sebi(0, { freeTalk: true });
  const t = start();
  const round = t.inside.round;
  const lures: Lure[] = [];
  const w = world({ round, closed: [], dark: [], players: [], lures, fix: (l) => lures.splice(lures.indexOf(l), 1) });
  for (let i = 0; i < 120 * HZ && sebi.snapshot().left === undefined; i++) { round.tick({ radiators: 0, windows: 0, away: false }); sebi.tick(w); }
  assert.ok(sebi.snapshot().left !== undefined, 'reading the bill');
  lures.push({ kind: 'clothes', id: '1', x: landmarks.patrol.hall.x, z: landmarks.patrol.hall.z, since: round.elapsed },
    { kind: 'water', id: 'bathSink', ...tapPose('bathSink'), since: round.elapsed });
  while (sebi.snapshot().left !== undefined) {
    round.tick({ radiators: 0, windows: 0, away: false });
    sebi.tick(w);
    if (sebi.snapshot().left !== undefined) assert.equal(sebi.snapshot().state, 'Routine');
  }
  let distracted = false;
  for (let i = 0; i < 5 * HZ && !distracted; i++) {
    round.tick({ radiators: 0, windows: 0, away: false });
    sebi.tick(w);
    distracted = sebi.snapshot().state === 'Distracted';
  }
  assert.ok(distracted, 'the lure pulls him once the bill is done');
});

test('an alert beats a lure: the heat reaching 5 °C sends him to the thermostat mid-lure', () => {
  const t = start();
  t.throwClothes(living);
  t.place('alex', tapPose('bath2Sink'));
  assert.ok(t.until(() => t.sebi().state === 'Distracted', 10 * HZ));
  // M-026: the heat reaches an alert (5 °C) while he fixes the pile.
  (t.inside as unknown as { open: string[] }).open = ['living', 'kitchen'];
  t.inside.round.temperature = 5;
  assert.ok(t.until(() => t.sebi().state !== 'Distracted', 3 * HZ));
  assert.equal(t.room.snapshot().heating, true);
  assert.equal(t.sebi().state, 'GoToThermostat');
  assert.equal(t.room.snapshot().clothes.length, 1, 'the pile is still there');
});

test('a lure behind a closed door: he opens it on his way and fixes it', () => {
  const t = start();
  const pose = tapPose('bath2Sink');
  t.place('alex', pose);
  t.use('alex', 'tap', 'bath2Sink');
  t.place('alex', living);
  t.place('rada', living);
  t.inside.closed.push('bath2');
  assert.ok(t.until(() => t.sebi().state === 'Distracted', 10 * HZ));
  assert.ok(t.until(() => t.room.snapshot().water.length === 0, 60 * HZ), 'water off');
  assert.ok(!t.room.snapshot().closed.includes('bath2'), 'he opened the door');
  assert.equal(roomAt(t.sebi()), 'bath2');
});
