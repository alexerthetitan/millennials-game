// M-129: the cockroaches of the kitchen drawer, the rat in the washing machine, the rat that runs through the hall.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { Room } from '../server/room.ts';
import { APART } from '../server/moments.ts';
import { HZ } from '../shared/constants.ts';
import { furniture, roomAt, type Point } from '../shared/level/apartment.ts';
import { allTargets, containerById, frontPoint } from '../shared/level/items.ts';
import { blocked, distanceTo, freeNear, move } from '../shared/level/motion.ts';
import { standing } from '../shared/props.ts';
import { backWay } from '../server/vermin.ts';
import { MORE } from '../shared/players/slaps.ts';
import { shotOf } from '../shared/moment.ts';
import { cues } from '../shared/cues.ts';
import { filmRat } from '../shared/vermin/scene.ts';
import { poses } from '../shared/real/models.ts';
import { backAt, BENT, BRUSH, CUTS, DRUM_LOOK, FILM_DOOR, filmLit, filmShot, flowing, inWay, LANDS, RUN_LENGTH, runAt, SQUAT, VERMIN } from '../shared/vermin.ts';

type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: { temperature: number; elapsed: number }; closed: string[]; moments: { note(now: number, by: string): void }; items: { open: Set<string> }; phase: string };
function setup(characters = ['alex', 'rada']) {
  const room = new Room('VERM');
  room.story = [];
  characters.forEach((c, i) => { room.join('p' + i, 'VERM'); room.pick('p' + i, c); });
  room.start();
  // All of them, whichever the game plays now.
  (room as unknown as { vermin: { plays: string[] } }).vermin.plays = ['roaches', 'film', 'run'];
  // M-130's chases would come first.
  for (const id of ['bill', 'slipper', 'bath']) (room as unknown as { rhythm: { skip(id: string): void } }).rhythm.skip(id);
  const inside = room as unknown as Inside, session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  let seq = 0;
  const tick = (n = 1, x = 0) => { while (n--) { characters.forEach((c, i) => { if (session(c).socket) room.input('p' + i, { x, z: 0, yaw: session(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  const open = (c: string, id: string) => {
    const f = frontPoint(containerById(id)!), n = containerById(id)!.front, s = session(c), at = { x: f.x + n.x * .6, z: f.z + n.z * .6 };
    s.pose = { ...freeNear(at, inside.closed), yaw: 0 };
    s.pose.yaw = Math.atan2(-(f.x - s.pose.x), -(f.z - s.pose.z));
    room.use('p' + characters.indexOf(c), { kind: 'open', id, yaw: s.pose.yaw });
    assert.ok(inside.items.open.has(id), id + ' does not open');
  };
  tick();
  return { room, inside, session, tick, open, at: () => room.snapshot() };
}

test('the kitchen drawer: they climb on whoever opens it, taps brush them off, and it comes once', () => {
  const t = setup();
  t.open('alex', VERMIN.drawer);
  assert.equal(t.at().vermin?.brush?.who, 'alex');
  const { x, z } = t.session('alex').pose, other = { ...t.session('rada').pose };
  // Too early, and not theirs.
  t.room.tap('p0'); t.room.tap('p1');
  assert.equal(t.at().vermin!.brush!.bar, 0);
  t.tick(VERMIN.climbTicks, 1);
  // They do not walk: only the filmed step back from the drawer.
  t.tick(VERMIN.backTo * HZ - VERMIN.climbTicks, 1);
  const back = Math.hypot(t.session('alex').pose.x - x, t.session('alex').pose.z - z);
  assert.ok(back > VERMIN.back - .05 && back < 1.3, `${back} m back`);
  assert.notEqual(t.session('rada').pose.x, other.x);
  t.room.tap('p1');
  assert.equal(t.at().vermin!.brush!.bar, 0);
  let n = 0;
  while (!t.at().vermin!.brush!.end && n++ < 15 * HZ) { if (n % 5 === 0) t.room.tap('p0'); t.tick(); }
  assert.ok(t.at().vermin!.brush!.end!.won);
  assert.ok(n > 2 * HZ && n < 8 * HZ, `${n / HZ} s`);
  t.tick(BRUSH.afterTicks + 1);
  assert.equal(t.at().vermin, undefined);
  t.inside.items.open.delete(VERMIN.drawer);
  t.tick(APART);
  t.open('rada', VERMIN.drawer);
  assert.equal(t.at().vermin, undefined);
});

test('nobody has to tap: they fall off by themselves, and nothing is lost', () => {
  const t = setup();
  t.open('alex', VERMIN.drawer);
  t.tick(BRUSH.ticks);
  assert.ok(t.at().vermin!.brush!.end);
  t.tick(BRUSH.afterTicks);
  assert.equal(t.at().vermin, undefined);
  assert.equal(t.at().phase, 'playing');
  assert.equal(t.at().players.some((p) => p.ghost || p.held), false);
});

test('the washing machine: a film on the TV alone; whoever opened it is held there, the others walk on', () => {
  const t = setup();
  t.open('rada', VERMIN.washer);
  const was = t.at(), pose = { ...t.session('alex').pose };
  assert.equal(was.vermin?.film?.who, 'rada');
  assert.ok(shotOf(was, was.tick, true)?.key.startsWith('washer'));
  assert.equal(shotOf(was, was.tick, false), undefined, 'every phone keeps its own eyes');
  assert.equal(shotOf({ ...was, sebi: { ...was.sebi!, state: 'Hunt' } }, was.tick, true), undefined, 'the TV is needed for its cameras');
  t.tick(2 * HZ, 1);
  assert.notDeepEqual(t.session('alex').pose, pose);
  assert.ok(Math.hypot(t.session('rada').pose.x - SQUAT.x, t.session('rada').pose.z - SQUAT.z) < .02, 'at the machine');
  // Their hands are full, and nobody shuts it on them.
  t.room.use('p1', { kind: 'open', id: VERMIN.washer, yaw: SQUAT.yaw });
  t.room.hide('p1', 'wardrobe');
  assert.ok(t.inside.items.open.has(VERMIN.washer));
  t.tick(VERMIN.filmTicks - 2 * HZ - 1, 1);
  assert.ok(t.at().vermin?.film);
  t.tick();
  assert.equal(t.at().vermin, undefined);
  assert.ok(Math.hypot(t.session('rada').pose.x - VERMIN.after.x, t.session('rada').pose.z - VERMIN.after.z) < .02, 'a step back from it');
  assert.equal(blocked(t.session('rada').pose, t.at().closed), false);
  const { x } = t.session('rada').pose;
  t.tick(5, 1);
  assert.notEqual(t.session('rada').pose.x, x, 'and they walk again');
});

test('the game plays all three; one that is left out of `plays` stays away', () => {
  assert.deepEqual(VERMIN.plays, ['roaches', 'film', 'run']);
  const t = setup(), { vermin } = t.room as unknown as { vermin: { plays: readonly string[] } };
  vermin.plays = ['roaches', 'film'];
  t.inside.round.temperature = VERMIN.runAnyway;
  t.session('alex').pose = { x: 6, z: 5.8, yaw: 0 };
  assert.equal(roomAt(t.session('alex').pose), 'hall');
  t.tick(10);
  assert.equal(t.at().vermin, undefined);
  vermin.plays = VERMIN.plays;
  t.tick(2);
  assert.ok(t.at().vermin?.run);
});

test('nobody says a word at the washing machine, nor in the seconds after it', () => {
  const t = setup(), { chatter } = t.room, moments = ['cold', 'scared', 'works', 'fails', 'T1', 'T2', 'T4', 'T5'] as const, said = () => chatter.log.length;
  const anything = () => { for (const who of ['alex', 'rada'] as const) for (const moment of moments) chatter.note(moment, t.at().tick, { who, wait: 2 }); };
  t.open('rada', VERMIN.washer);
  const since = t.at().vermin!.film!.since, before = said();
  while (t.at().tick < since + VERMIN.filmTicks + VERMIN.silentTicks - 1) { anything(); t.tick(); assert.equal(said(), before, `${(t.at().tick - since) / HZ} s`); assert.equal(t.at().chats, undefined); }
  // And then they may again.
  for (let i = 0; i < HZ && said() === before; i++) { anything(); t.tick(); }
  assert.ok(said() > before);
});

test('its camera does not tremble: it glides, and jolts once as the rat lands on it', () => {
  const at = (t: number, calm = false) => { const s = filmShot(t, calm); return [s.x, s.y, s.z, s.tx, s.ty, s.tz]; }, cuts = Object.values(CUTS);
  for (const calm of [false, true]) {
    let turns = 0;
    for (let i = 2; i < VERMIN.filmTicks * 3; i++) {
      const [a, b, c] = [i - 2, i - 1, i].map((k) => at(k / 60, calm));
      if (cuts.some((cut) => cut > (i - 2) / 60 - 1e-6 && cut <= i / 60 + 1e-6)) continue;
      // Back the way it came: once for the jolt, else never.
      if (a.some((v, k) => (b[k] - v) * (c[k] - b[k]) < -1e-12)) { turns++; assert.ok(i / 60 > CUTS.leap + LANDS && i / 60 < CUTS.hall, `${i / 60} s`); }
    }
    assert.equal(turns, calm ? 0 : 1);
  }
});

test('the rat comes out through the porthole and fills the eyes it jumps at, the lens and the player\'s', () => {
  const shot = filmShot(CUTS.leap, true), own = { x: BENT.x, y: BENT.y, z: BENT.z, ...DRUM_LOOK };
  for (const [eyes, x, y, z] of [[undefined, shot.x, shot.y, shot.z], [own, own.x, own.y, own.z]] as const) {
    assert.equal(filmRat(CUTS.leap - .01, eyes), undefined);
    for (let t = CUTS.leap; t < CUTS.leap + LANDS; t += .004) { const at = filmRat(t, eyes)!; if (Math.abs(at.x - 6.236) < .03) assert.ok(Math.hypot(at.y! + .04 - .43, at.z - 4.103) < .12, `${at.y}`); }
    for (let t = CUTS.leap + LANDS; t < CUTS.hall; t += .03) { const at = filmRat(t, eyes)!; assert.ok(Math.hypot(at.x - x, at.y! - y, at.z - z) < .75 && at.size! > 3); }
  }
  // Down, and away along the hall, without a jump.
  let last = filmRat(CUTS.leap + LANDS, own)!;
  for (let t = CUTS.leap + LANDS; t < VERMIN.filmTicks / HZ; t += 1 / 60) { const at = filmRat(t, own); if (!at) break; assert.ok(Math.hypot(at.x - last.x, (at.y ?? 0) - (last.y ?? 0), at.z - last.z) < .16, `${t}`); last = at; }
  assert.equal(roomAt(last), 'hall');
});

test('its camera stays in the hall, but for the first picture and the search, from the doorway of the bathroom', () => {
  for (let s = 0; s < VERMIN.filmTicks / HZ; s += .05) { const shot = filmShot(s); assert.equal(roomAt(shot), s < CUTS.drum || s >= CUTS.search && s < CUTS.leap ? FILM_DOOR : 'hall', `${s}`); assert.ok(shot.y > .2 && shot.y < 2.4); }
});

test('the rat runs once, when somebody in the hall looks along its way and it is warm enough, and round whoever stands in its way', () => {
  const t = setup();
  t.session('alex').pose = { ...freeNear({ x: 6, z: 4.6 }, []), yaw: Math.PI };
  t.tick(5);
  assert.equal(t.at().vermin, undefined);
  t.session('alex').pose.yaw = 0;
  t.inside.round.temperature = VERMIN.runFrom;
  t.tick();
  // Their back to it: it waits.
  assert.equal(t.at().vermin, undefined);
  t.session('alex').pose.yaw = Math.PI;
  t.tick();
  assert.ok(t.at().vermin?.run);
  t.tick(VERMIN.runTicks + 1);
  assert.equal(t.at().vermin, undefined);
  t.tick(APART + 5);
  assert.equal(t.at().vermin, undefined);
  let last: Point | undefined, seconds = 0;
  for (let s = 0; s < VERMIN.runTicks / HZ; s += 1 / 60) {
    const at = runAt(s), round = runAt(s, [{ x: 6, z: 7 }]);
    if (!at) continue;
    seconds = s;
    assert.equal(roomAt(at), 'hall');
    assert.ok(Math.hypot(round!.x - 6, round!.z - 7) > .4);
    if (last) assert.ok(Math.hypot(at.x - last.x, at.z - last.z) < .06);
    last = at;
  }
  assert.ok(seconds > RUN_LENGTH / 2.2 && seconds < VERMIN.runTicks / HZ - .1);
});

test('the washing machine waits for no minute; opened while they are busy, its rat comes as soon as they are free', () => {
  const soon = setup();
  soon.inside.moments.note(soon.inside.round.elapsed, 'scare');
  soon.open('alex', VERMIN.washer);
  assert.ok(soon.at().vermin?.film);
  const t = setup(), { ballot } = t.room as unknown as { ballot: object };
  Object.defineProperty(ballot, 'busy', { configurable: true, get: () => true });
  t.open('alex', VERMIN.washer);
  t.tick(HZ);
  assert.equal(t.at().vermin?.film, undefined);
  Object.defineProperty(ballot, 'busy', { configurable: true, get: () => false });
  t.tick(2);
  assert.equal(t.at().vermin?.film?.who, 'alex');
});

test('a minute after another scare, never from 16 °C on; a new game has them again', () => {
  const t = setup();
  t.inside.moments.note(t.inside.round.elapsed, 'scare');
  t.open('alex', VERMIN.drawer);
  assert.equal(t.at().vermin, undefined);
  t.inside.items.open.delete(VERMIN.drawer);
  t.tick(APART);
  t.open('alex', VERMIN.drawer);
  assert.ok(t.at().vermin?.brush);
  // One at a time.
  t.open('rada', VERMIN.washer);
  assert.equal(t.at().vermin?.film, undefined);
  t.inside.phase = 'lost';
  t.room.start();
  t.tick();
  t.open('alex', VERMIN.drawer);
  assert.ok(t.at().vermin?.brush);
  t.tick(BRUSH.ticks + BRUSH.afterTicks + APART);
  t.inside.round.temperature = 16;
  t.tick();
  t.open('rada', VERMIN.washer);
  assert.equal(t.at().vermin?.film, undefined);
});

test('what the film begins with is no prank, and at the flip the cockroaches and the rat are gone', () => {
  const film = setup();
  const sebi = (film.room as unknown as { sebi: { prank(p: unknown): void } }).sebi;
  let pranks = 0;
  sebi.prank = () => { pranks++; };
  film.open('alex', VERMIN.washer);
  assert.ok(film.at().vermin?.film);
  assert.equal(pranks, 0);
  const flip = setup();
  flip.open('alex', VERMIN.drawer);
  assert.ok(flip.at().vermin?.brush);
  const { vermin, critters } = flip.room as unknown as { vermin: { tick(w: unknown): void; view(): unknown }; critters(): object };
  vermin.tick({ ...critters.call(flip.room), act: 3 });
  assert.equal(vermin.view(), undefined);
});

test('the brushing moves in every picture, though the server ticks 20 times a second', () => {
  for (const fps of [30, 60]) {
    let clock = 100;
    const steps: number[] = [];
    for (let i = 1; i <= fps * 3; i++) { const was = clock, real = 100.4 + i * HZ / fps; clock = flowing(clock, HZ / fps, Math.floor(real)); assert.ok(clock >= Math.floor(real) && clock <= Math.floor(real) + 1); steps.push(clock - was); }
    // Once it has found its place in the tick, every step is the same.
    for (const step of steps.slice(fps)) assert.ok(Math.abs(step - HZ / fps) < 1e-6, `${fps} fps: a step of ${step}`);
  }
  // A new round starts it again, a silent server holds it.
  assert.equal(flowing(500, 1, 3), 4);
  assert.equal(flowing(10.9, 5, 10), 11);
});

test('the washing machine is lit in its film and only there: the switches stay as they are', () => {
  const dark = ['hall', 'living'], state = { dark, vermin: { film: { who: 'alex' as const, since: 1 } } };
  assert.deepEqual(filmLit(state).dark, ['living']);
  assert.deepEqual(state.dark, ['hall', 'living']);
  const after = { dark, vermin: undefined };
  assert.equal(filmLit(after), after);
});

test('nothing in the film announces the rat: only the door and the laundry before the leap', () => {
  const was = { ...setup().at(), vermin: undefined }, heard: [number, string][] = [];
  for (let i = 0; i < VERMIN.filmTicks; i++) {
    const view = (tick: number) => ({ ...was, tick, vermin: { film: { who: 'klax' as const, since: 1000 } } });
    for (const { name } of cues(view(999 + i), view(1000 + i), 'klax')) heard.push([i / HZ, name]);
  }
  assert.deepEqual(new Set(heard.filter(([s]) => s < CUTS.leap).map(([, name]) => name)), new Set(['clothesDrop', 'cupboardOpen', 'laundry']));
  // With the picture of it, two ticks behind the snapshots: never before.
  for (const sound of ['ratSting', 'ratLeap']) assert.ok(heard.some(([s, name]) => name === sound && s >= CUTS.leap + .099 && s < CUTS.leap + .16), sound);
  // The others, by the machine or not, hear the rat but not the scare.
  const other = heard.length && [CUTS.leap + .05, CUTS.leap + .1, CUTS.leap + .15].flatMap((s) => { const view = (tick: number) => ({ ...was, tick, vermin: { film: { who: 'alex' as const, since: 1000 } } }), at = 1000 + Math.round(s * HZ); return cues(view(at - 1), view(at), 'rada').map(({ name }) => name); });
  assert.ok(Array.isArray(other) && !other.includes('ratSting'));
});

test('every clip the three moments ask for is one the game loads', () => {
  const asked = [...readFileSync('shared/vermin/scene.ts', 'utf8').matchAll(/'((?:Washer|Brush)[A-Za-z]*)'/g)].map((m) => m[1]);
  assert.deepEqual(new Set(asked), new Set(['WasherOpen', 'WasherSearch', 'WasherBack', 'Brush', 'BrushEnd']));
  for (const name of asked) assert.ok(MORE.test(name), name);
});

test('the film\'s cameras stand clear of the body where it is drawn, and right on it where it is hidden', () => {
  // showRoom (shared/world.ts) leaves out whoever is within .75 m of a film's camera.
  const near = (t: number) => { const shot = filmShot(t); return Math.hypot(shot.x - SQUAT.x, shot.z - SQUAT.z); };
  for (const t of [.05, 2, CUTS.drum - .05, CUTS.search + .05, 7, CUTS.leap - .05]) assert.ok(near(t) > .75, `${t} s`);
  assert.ok(near(CUTS.search - .05) < .75);
});

test('the whole TV shows whoever brushes, the phones do not, and the cameras are back with the end or a hunt', () => {
  const { room, session } = setup();
  Object.assign(session('alex').pose, { x: 10.2, z: 6.24, yaw: Math.PI });
  const vermin = (room as unknown as { vermin: import('../server/vermin.ts').Vermin; critters(): import('../server/vermin.ts').VerminWorld });
  assert.equal(vermin.vermin.opened(VERMIN.drawer, 'alex', { ...vermin.critters(), calm: true }), 'roaches');
  const now = room.snapshot(), shot = shotOf(now, now.tick, true)!;
  assert.equal(shot.key, 'brush');
  assert.equal(roomAt(shot), 'kitchen');
  assert.equal(shotOf(now, now.tick, false), undefined, 'every phone keeps its own picture');
  assert.equal(shotOf({ ...now, sebi: { ...now.sebi!, state: 'Hunt' } }, now.tick, true), undefined);
  assert.equal(shotOf({ ...now, sebi: { ...now.sebi!, state: 'Check', cycle: { phase: 'hunt', left: 5 } } }, now.tick, true), undefined, 'he searches a hiding place in a hunt');
  assert.equal(shotOf({ ...now, vermin: undefined }, now.tick, true), undefined);
  assert.ok(inWay({ x: 11.2, z: 6.3 }, shot) && !inWay({ x: 8.9, z: 6.35 }, shot));
});

test('from wherever the drawer can be opened they step back to where their arms have room, off the chairs and the table', () => {
  const boxes = furniture.filter((piece) => ['kitchenStoolWest', 'kitchenStoolSouth', 'kitchenTable'].includes(piece.id)).map((piece) => piece.box);
  let n = 0;
  for (let x = 9.4; x < 10.95; x += .05) for (let z = 6.2; z < 6.48; z += .04) {
    if (blocked({ x, z }, [])) continue;
    const { way, faces } = backWay({ x, z }, []);
    let p: Point = { x, z };
    for (let i = 0; i < 24; i++) p = move(p, way.x * VERMIN.back / 24, way.z * VERMIN.back / 24, []);
    n++;
    for (const box of boxes) assert.ok(distanceTo(p, box) > .4, `from ${x.toFixed(2)}, ${z.toFixed(2)} to ${p.x.toFixed(2)}, ${p.z.toFixed(2)}: ${distanceTo(p, box).toFixed(2)} m`);
    assert.ok(Math.abs(Math.atan2(way.x, way.z) - Math.atan2(Math.sin(faces), Math.cos(faces))) < 1e-6, 'backwards, as their feet go');
  }
  assert.ok(n > 60, `${n} places`);
});

test('whoever has far to go steps back twice: as far, without a jump, and in two parts', () => {
  const { twice, way } = backWay({ x: 10.9, z: 6.42 }, []), near = backWay({ x: 10.38, z: 6.3 }, []);
  assert.equal(twice, true);
  assert.equal(near.twice, false);
  const each = Math.hypot(way.x, way.z) * VERMIN.back / 2;
  assert.ok(each < .7, `${each.toFixed(2)} m a step`);
  let last = 0;
  for (let t = 0; t < 5; t += .05) { const now = backAt(t, true); assert.ok(now >= last && now - last < .05); last = now; }
  assert.ok(Math.abs(last - VERMIN.back) < 1e-9);
});

test('what stands in an opening drawer never goes up through the worktop, and is whole once it is open', () => {
  for (const deep of [.12, .24]) for (let k = 0; k <= 1.001; k += .02) {
    const now = standing(.285, .058, .32 * k, deep, k);
    if (.32 * k <= deep && k <= .75) assert.ok(now * .285 <= .0581, `${now}`);
    if (k >= 1) assert.equal(now, 1);
  }
  assert.equal(standing(.03, .058, 0, .12, 0), 1, 'what fits lies there as it is');
});

test('the rat in a face: no part of it comes so near that a lens (.04) cuts its head open', () => {
  const file = JSON.parse(readFileSync('shared/real/tv/ratface.json', 'utf8')), strides = poses('ratface', { bones: file.bones, mesh: file.tv }, 'run'), lens = filmShot(CUTS.leap, true);
  const camera = new THREE.PerspectiveCamera(), at = new THREE.Object3D(), v = new THREE.Vector3();
  camera.position.set(lens.x, lens.y, lens.z);
  camera.lookAt(lens.tx, lens.ty, lens.tz);
  camera.updateMatrixWorld();
  for (let t = CUTS.leap; t < CUTS.hall; t += 1 / 30) {
    const it = filmRat(t)!;
    at.position.set(it.x, it.y ?? 0, it.z);
    at.rotation.set(-(it.pitch ?? 0) * Math.PI / 180, it.head * Math.PI / 180, (it.roll ?? 0) * Math.PI / 180, 'YXZ');
    at.scale.setScalar(it.size ?? 1);
    at.updateMatrixWorld();
    for (const pose of strides) { const from = pose.getAttribute('position'); for (let i = 0; i < from.count; i += 7) assert.ok(-v.fromBufferAttribute(from, i).applyMatrix4(at.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z > .045, `${t}`); }
  }
});

test('while somebody has an arm in the washing machine, nobody else gets at it or at what lies in it', () => {
  const at = { ...frontPoint(containerById(VERMIN.washer)!) }, item = { id: 1, kind: 'cheie', x: at.x, y: .4, z: at.z, in: VERMIN.washer };
  const scene = { items: { open: [VERMIN.washer], things: [item], pages: [] } } as unknown as Parameters<typeof allTargets>[2], names = (busy?: string) => [0, 1.57, 3.14, -1.57].flatMap((yaw) => allTargets(at, yaw, { ...scene, busy })).map((o) => o.kind + o.id);
  assert.ok(names().includes('pick1') && names().includes('open' + VERMIN.washer));
  assert.ok(!names(VERMIN.washer).some((n) => n === 'pick1' || n === 'open' + VERMIN.washer));
});

test('the TV says nothing of the washing machine while it shows its cameras, because Sebi hunts', () => {
  const was = setup().at(), at = 1000 + Math.round((CUTS.leap + .1) * HZ);
  const heard = (state: string) => [0, 1, 2].flatMap((i) => { const view = (tick: number) => ({ ...was, tick, sebi: { ...was.sebi, state, cycle: undefined }, vermin: { film: { who: 'klax', since: 1000 } } }) as unknown as Parameters<typeof cues>[0]; return cues(view(at + i - 1)!, view(at + i)!, undefined).map(({ name }) => name); });
  assert.ok(heard('Patrol').includes('ratSting'));
  assert.ok(!heard('Hunt').some((name) => name.startsWith('rat')));
});

test('whoever stands by sees a rat as large as a rat, through the porthole and down without a jump', () => {
  let last = filmRat(CUTS.leap, 'aside')!;
  for (let t = CUTS.leap; t < VERMIN.filmTicks / HZ; t += 1 / 60) {
    const at = filmRat(t, 'aside');
    if (!at) break;
    assert.ok((at.size ?? 1.2) <= 1.2, `${t}`);
    if (Math.abs(at.x - 6.236) < .03) assert.ok(Math.abs(at.y! + .04 - .43) < .12, `${at.y}`);
    assert.ok(Math.hypot(at.x - last.x, (at.y ?? 0) - (last.y ?? 0), at.z - last.z) < .1, `${t}`);
    last = at;
  }
});
