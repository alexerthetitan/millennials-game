// M-188: what the second audit of 28 December found from the lobby to floor 1: nobody is held fast for a scene that does not come, no scene is walked past,
// and nobody is moved where somebody sees it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { meddled } from './places.ts';
import { readLayout } from '../server/layout.ts';
import { Moments } from '../server/moments.ts';
import { Rhythm } from '../server/rhythm.ts';
import { Room } from '../server/room.ts';
import { chaseOf } from '../shared/moment.ts';
import { ACTS, HZ, SANTAS, SNATCH } from '../shared/constants.ts';
import { FRONT_OPEN, furniture, inRed, landmarks, onStairs, roomAt, stairPoints, type Point } from '../shared/level/apartment.ts';
import { seats } from '../shared/level/seats.ts';
import { feeds, onCamera } from '../shared/level/cameras.ts';
import { allTargets } from '../shared/level/items.ts';
import { useLayout } from '../shared/level/layout.ts';
import { redPoints } from '../shared/level/red.ts';
import { questStep } from '../shared/quest.ts';
import { quest } from '../shared/strings.ro.ts';

useLayout(readLayout('public/levels/apartment-layout.json'));
const ALL = ['alex', 'rada', 'marica', 'klax'], EAST = -Math.PI / 2;
/** `n` of them at `temperature`; `story`: the chases still to come. */
function game(n: number, story: string[], temperature: number) {
  const room = new Room('AUD2', Date.now, { ejects: true }) as any, names = ALL.slice(0, n);
  names.forEach((c, i) => { room.join('p' + i, 'AUD2'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  room.rhythm = new Rhythm(story as never);
  const who = (c: string) => [...room.sessions.values()].find((s: any) => s.character === c) as any;
  const sticks = new Map<string, { x: number; z: number }>(), holds = new Map<string, string>();
  let seq = 0;
  const tick = (k = 1, each?: () => void) => { while (k--) { names.forEach((c, i) => { if (who(c).socket === 'p' + i) room.input('p' + i, { x: 0, z: 0, ...sticks.get(c), yaw: who(c).pose.yaw, seq: ++seq, ...(holds.has(c) ? { hold: true, on: holds.get(c) } : {}) }); }); room.tick(); each?.(); } };
  const place = (c: string, x: number, z: number, yaw = 0) => { who(c).pose = { x, z, yaw }; };
  const looks = (c: string, x: number, z: number) => { const { pose } = who(c); pose.yaw = Math.atan2(-(x - pose.x), -(z - pose.z)); };
  room.scares.on = false; room.moments = new Moments();
  room.round.temperature = temperature; tick(2);
  const up = (floor: number) => {
    who('alex').carrying = 'thermostat'; room.red = { ...room.red, thermostat: 'carried', opened: true };
    room.snatch('alex', []); tick(SNATCH.stillTicks + 5);
    for (let f = 1; f <= floor; f++) room.arrive(f);
    room.scares.on = false; room.moments = new Moments();
  };
  return { room, names, who, tick, place, looks, sticks, holds, up, chase: () => chaseOf(room.moment?.view()) };
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

test('1: what sets it off is gone while they are led to a scene: they have their legs back, and it comes once it is there again', () => {
  const t = game(1, ['race'], 12), { room } = t;
  meddled(room, 'race', 'alex');
  t.place('alex', 6.3, 6.9);
  for (let n = 0; n < 30 * HZ && !room.cue?.leads; n++) t.tick();
  assert.ok(room.cue?.leads);
  // (Hung back meanwhile: he has to fetch it once more.)
  room.stat = { room: 'sebi', on: true, tape: 0, carried: false }; t.who('alex').carrying = undefined; room.round.temperature = 10;
  t.tick(3);
  const { x, z } = t.who('alex').pose;
  t.sticks.set('alex', { x: 0, z: 1 }); t.tick(HZ);
  assert.ok(far(t.who('alex').pose, { x, z }) > .5, 'they walk');
  assert.ok(!room.snapshot().players[0].led);
  t.sticks.clear(); t.place('alex', 6.3, 6.9); meddled(room, 'race', 'alex');
  for (let n = 0; n < 60 * HZ && !t.chase(); n++) t.tick();
  assert.equal(t.chase()?.id, 'race');
});

/** The thermostat hangs in the dry bathroom (M-191), its scene next. */
const bath = (n: number) => { const t = game(n, ['bath'], 7); t.room.water.clear(); meddled(t.room, 'bath'); return t; };
const TAP = (t: ReturnType<typeof game>) => t.room.cue?.holds?.[0] as string;
test('2: whoever quits in the bathroom\'s doorway keeps nobody waiting', () => {
  const t = bath(2);
  t.place('alex', 5.277, 3.312, 2.656); t.place('rada', 5.86, 5.5);
  const warm = () => { t.room.round.temperature = 7; };
  t.tick(11 * HZ, warm);
  t.room.closed = t.room.closed.filter((id: string) => id !== 'bath');
  t.place('rada', 5.85, 3.756); t.tick(1, warm); t.room.quit('p1');
  for (let n = 0; n < 40 * HZ && !t.chase(); n++) { const on = TAP(t); if (on) t.holds.set('alex', on); else t.holds.clear(); t.tick(1, warm); }
  assert.equal(t.chase()?.id, 'bath');
  assert.ok(t.room.closed.includes('bath'));
});
test('4: the scene is for whoever holds the thermostat, not for whoever stands about in there', () => {
  const t = bath(2), warm = () => { t.room.round.temperature = 7; };
  t.place('alex', 5.81, 2.31); t.place('rada', 9.5, 3); t.tick(3 * HZ, warm);
  t.place('rada', 5.277, 3.312, 2.656);
  let left = 0;
  for (let n = 0; n < 40 * HZ && !t.chase(); n++) { const on = TAP(t); if (on) t.holds.set('rada', on); else t.holds.clear(); t.tick(1, warm); if (!t.chase() && roomAt(t.who('rada').pose) !== 'bath') left++; }
  assert.deepEqual([t.chase()?.id, t.chase()?.who, left], ['bath', 'rada', 0]);
});
test('4: they let go, and another one takes it over', () => {
  const t = bath(2), warm = () => { t.room.round.temperature = 7; };
  t.place('alex', 5.277, 3.312, 2.656); t.place('rada', 9.5, 3);
  for (let n = 0; n < 10 && !TAP(t); n++) t.tick(1, warm);
  t.holds.set('alex', TAP(t)); t.tick(10, warm); t.holds.clear(); t.tick(5, warm);
  t.place('rada', 5.277, 3.312, 2.656);
  for (let n = 0; n < 40 * HZ && !t.chase(); n++) { const on = TAP(t); if (on) t.holds.set('rada', on); else t.holds.clear(); t.tick(1, warm); }
  assert.deepEqual([t.chase()?.id, t.chase()?.who], ['bath', 'rada']);
});

test('3: the handle opens nothing while he is still in the flat: the bookcase comes first', () => {
  const t = game(2, ['bookcase'], ACTS.horror), { room } = t;
  t.up(1);
  room.closed = [...new Set([...room.closed, FRONT_OPEN])];
  Object.assign(room.sebi, { state: 'Hunt', path: [], cycle: 'calm' }); room.sebi.sweep.rooms = ['kitchen']; room.sebi.sweep.left = 1e6; Object.assign(room.sebi.pose, { x: 7.5, z: 6.15 });
  room.sebi.spare(ALL, 1e9);
  t.place('alex', 6.25, 4.25); t.looks('alex', 5.97, 3.9); t.place('rada', 9.4, 12);
  room.lantern.handle.by = 'alex'; t.holds.set('alex', 'fit:bath');
  let n = 0;
  for (; n < 90 * HZ && !t.chase(); n++) { room.lantern.colour = 'red'; t.tick(); if (!t.chase()) assert.ok(!room.lantern.open && room.climb.done === undefined, `open at ${n}`); }
  assert.equal(t.chase()?.id, 'bookcase');
  assert.notEqual(room.climb.done, undefined);
});

test('5: back under the bed: the button they press again stays pressed', () => {
  const t = game(2, ['redDoor'], 14.5), { room } = t;
  t.place('alex', 2.9, 4.1); t.place('rada', 9.5, 3);
  assert.ok(room.stages('redDoor', t.who('alex')));
  for (let n = 0; n < 60 * HZ && t.chase()?.part !== 'under'; n++) { const it = t.chase()!; if (it.part !== 'under' && it.picked === undefined) for (const pick of [1, 0]) if (JSON.stringify((room.moment.it.ways ?? [])[pick] ?? '').includes('under')) room.chaseAct('p0', { part: it.part, at: room.round.elapsed, pick }); t.tick(); }
  assert.equal(t.chase()?.part, 'under');
  const before = t.chase()!.closer;
  const [token] = [...room.sessions.entries()].find(([, s]: any) => s.character === 'alex') as [string];
  room.disconnect('p0'); t.tick(HZ / 2);
  assert.ok(room.join('p0', 'AUD2', token).ok);
  t.tick(5);
  room.chaseAct('p0', { part: 'under', at: room.round.elapsed, hold: true });
  t.tick(1); assert.ok(t.chase()!.held, 'held');
  t.tick(110);
  assert.deepEqual([t.chase()?.closer, t.chase()?.part === 'foundUnder'], [before, false]);
  room.disconnect('p0'); t.tick(1);
  assert.ok(!t.chase()?.held, 'and gone again it is let go');
});

test('6: what falls out of a bag behind the red door lies in the hall', () => {
  const t = game(1, [], ACTS.horror), { room } = t;
  room.red = { ...room.red, thermostat: 'ice', opened: true };
  t.place('alex', redPoints.entry.x, redPoints.entry.z); t.who('alex').items = ['cheie', 'ceai'];
  room.useItem(t.who('alex'), { kind: 'discard', slot: 0, id: 'cheie', yaw: 0 });
  room.disconnect('p0');
  const lies = room.items.things.filter((it: any) => !it.in && ['cheie', 'ceai'].includes(it.kind));
  assert.ok(lies.length >= 2);
  for (const it of lies.slice(-2)) assert.ok(!inRed(it) && roomAt(it) === 'hall', `${it.kind} ${it.x} ${it.z}`);
});

test('8: on the last steps of the flight he does not vanish before somebody\'s eyes', () => {
  const t = game(2, ['bookcase'], ACTS.horror), { room } = t, { sebi } = room;
  t.up(1);
  room.closed = [...new Set([...room.closed, FRONT_OPEN])];
  sebi.spare(ALL, 1e9);
  t.place('rada', 9.5, 5); t.place('alex', 9.5, 3);
  for (let n = 0; n < 400 * HZ && !(sebi.state === 'Stairs' && sebi.warned && sebi.pose.x < 10.4); n++) t.tick();
  assert.ok(sebi.warned && sebi.state === 'Stairs');
  t.place('rada', 9.6, 11.08, EAST); t.place('alex', 9.5, 3);
  room.lantern.handle.by = 'alex';
  let was = { ...sebi.snapshot() };
  for (let n = 0; n < 20 * HZ && !t.chase(); n++) {
    t.tick();
    const now = sebi.snapshot();
    // (At the bottom of the flight down he is out of the picture.)
    if (!was.away && !now.away && was.x < stairPoints.below.x - .1) assert.ok(far(was, now) < .6, `${far(was, now)} m at ${n}`);
    was = { ...now };
  }
});

test('9: the thermostat waits for him, however long he is kept', () => {
  const t = game(2, ['redDoor'], 14.5), { room } = t;
  room.rhythm.off = true; room.stat = { ...room.stat, room: 'sebi', on: false, tape: 0 };
  room.closed = [...new Set([...room.closed, 'kitchen'])];
  room.items.chain = { door: 'kitchen', until: room.round.elapsed + 20 * HZ };
  Object.assign(room.sebi.pose, landmarks.patrol.kitchen);
  const { box } = furniture.find((f) => f.kind === 'thermostat')!;
  t.place('alex', 4.1, 3.6); t.looks('alex', box.x + box.w / 2, box.z + box.d / 2); t.place('rada', 9.5, 10);
  for (let n = 0; n < 60 * HZ && !t.chase(); n++) {
    t.holds.set('alex', 'thermostat:sebi'); room.round.temperature = 14.5;
    t.tick();
    if (!t.chase()) assert.ok(room.cue?.there || !room.stat.on, `on without him at ${n}`);
  }
  assert.equal(t.chase()?.id, 'redDoor');
});

test('10: whoever sits gets up and walks to where the scene begins', () => {
  const t = game(1, ['slipper'], 6), { room } = t;
  meddled(room, 'slipper');
  const stool = seats.find((s) => s.room === 'kitchen')!;
  t.who('alex').seat = { ...stool, from: { x: 9.5, z: 5 }, let: true };
  t.who('alex').pose = { x: stool.x, z: stool.z, yaw: 0 };
  let was = { ...t.who('alex').pose }, most = 0, sat = true;
  for (let n = 0; n < 60 * HZ && !t.chase(); n++) { room.round.temperature = 6; t.tick(); const now = t.who('alex').pose, up = sat && !t.who('alex').seat; if (up) { sat = false; assert.ok(!t.chase(), 'up before it begins'); assert.ok(far(was, now) < 1, 'only out of the seat'); } else most = Math.max(most, far(was, now)); was = { ...now }; }
  assert.equal(t.chase()?.id, 'slipper');
  assert.ok(most < .2, String(most));
});

test('11: he is on the last steps behind them as soon as they are up, before they look back', () => {
  const t = game(1, [], ACTS.horror), { room } = t;
  t.up(1);
  t.place('alex', 9.35, 12.68, Math.PI / 2); t.tick();
  t.place('alex', 9.35, 12.68, EAST); t.tick(2);
  assert.equal(room.snapshot().stairs.adita?.place, 'steps');
});

test('12: the film of the Santas leaves everybody where they are', () => {
  const t = game(4, [], ACTS.horror), { room } = t;
  t.up(0);
  t.place('alex', 9.5, 3); t.place('rada', 7.9, 5); t.place('klax', 8, 8); t.who('klax').ghost = true;
  t.place('marica', 13.6, 12.45, EAST);
  room.use('p2', { kind: 'entrance', id: 'street', yaw: EAST });
  t.tick();
  assert.ok(room.snapshot().stairs.santas);
  t.tick(SANTAS.filmTicks + 2);
  assert.ok(far(t.who('alex').pose, { x: 9.5, z: 3 }) < .1 && far(t.who('rada').pose, { x: 7.9, z: 5 }) < .1 && far(t.who('marica').pose, { x: 13.6, z: 12.45 }) < .1);
  t.sticks.set('marica', { x: -1, z: 0 }); t.tick(4 * HZ);
  assert.ok(onStairs(t.who('marica').pose) && t.who('marica').pose.x < 10, 'and walks back up');
});

test('13: at 3 °C with the wrong radiators open the goal names a room', () => {
  const t = game(1, ['bill'], 3), { room } = t;
  room.open = ['kitchen', 'hall', 'bath', 'bath2']; t.place('alex', 10, 6);
  const goal = () => questStep(room.snapshot(), false, 'alex').text;
  t.tick(5 * HZ);
  assert.notEqual(goal(), quest.early.living);
  for (let n = 0; n < 60 * HZ; n++) { room.round.temperature = 3; t.tick(); }
  assert.equal(goal(), quest.early.living);
});

test('14: the red door can be tried from the blackout on, and stays shut', () => {
  const t = game(1, ['balcony'], ACTS.horror), { room } = t;
  t.place('alex', 5.8, 6.19);
  for (const thermostat of ['wall', 'sebi', 'ice']) {
    room.red.thermostat = thermostat;
    const kinds = Array.from({ length: 16 }, (_, i) => allTargets(t.who('alex').pose, i * Math.PI / 8, room.scene(t.who('alex')))).flat().map((o) => o.kind);
    assert.ok(kinds.includes('red'), thermostat);
    room.redUse(t.who('alex'), 'red');
    assert.ok(!inRed(t.who('alex').pose));
  }
  assert.equal(questStep(room.snapshot(), false, 'alex').text, quest.needsKey);
});

test('15: with a ghost at the cameras he walks into the picture', () => {
  const t = game(2, ['balcony'], ACTS.horror), { room } = t, { sebi } = room;
  room.red.thermostat = 'ice'; sebi.beginHaunt({ round: room.round, solo: false }); sebi.goDown();
  t.who('rada').ghost = true;
  t.place('alex', 4, 1.3); room.red.key = { by: 'alex' };
  for (let n = 0; n < 20 && !sebi.waits; n++) t.tick();
  const { x, z, away } = sebi.snapshot();
  assert.ok(!away);
  assert.ok(!feeds.some((f) => onCamera(f.id, { x, z }, 1.3)), `${x} ${z}`);
});

test('16: a key that fell is not looked for in the bed', () => {
  const t = game(1, ['balcony'], ACTS.horror), { room } = t;
  room.red.thermostat = 'ice'; room.red.key = { by: 'alex' }; t.place('alex', 3.41, 3.64);
  room.dropKey(t.who('alex'));
  assert.equal(questStep(room.snapshot(), false, 'alex').text, quest.keyFell);
});
