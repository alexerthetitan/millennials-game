// M-206: what GPT Astra's audit of the new scenes found and was real: what a round leaves behind for the next one, a phone or a TV page that is gone at the wrong
// moment, and names, sounds and wounds shown wrong. (What needs a page: 04 and 06, seen in a browser.)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { celebrate } from '../host/celebration.ts';
import { VICTORY_SECONDS } from '../host/victory.ts';
import type { Finale } from '../server/finale.ts';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import { partOf, STRUGGLE, turnOf, type ChaseView } from '../shared/chases.ts';
import type { Connection } from '../shared/connection.ts';
import { ACTS, CHARACTERS, HZ, SCARES } from '../shared/constants.ts';
import { FILM_SECONDS } from '../shared/film.ts';
import { landmarks, type Point } from '../shared/level/apartment.ts';
import { useLayout } from '../shared/level/layout.ts';
import { freeNear, hideSpots, spotRoom, standSpot } from '../shared/level/motion.ts';
import { PC_SEAT, seatById, standUp } from '../shared/level/seats.ts';
import { chaseOf } from '../shared/moment.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createPulse } from '../shared/pulse.ts';
import { TIPS_FROM } from '../shared/act5/fridge/stage.ts';
import { page as screen } from './screen.ts';

registerHooks({ load: (url, context, next) => url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context) });
const { createChaseBar } = await import('../shared/chasebar.ts');
useLayout(JSON.parse(readFileSync(new URL('../public/levels/apartment-layout.json', import.meta.url), 'utf8')));
type Session = { character: string; socket: string | null; pose: Point & { yaw: number }; carrying?: string; hidden?: string; seat?: { id: string } };
function game(count: number) {
  const room = new Room('AUDIT'), inside = room as any, cast = CHARACTERS.slice(0, count), tokens: string[] = [];
  cast.forEach((c, i) => { const it = room.join('p' + i, 'AUDIT'); if (it.ok) tokens.push(it.token); room.pick('p' + i, c); });
  room.start();
  const of = (c: string): Session => [...inside.sessions.values()].find((s: Session) => s.character === c);
  let seq = 0;
  const tick = (n = 1, x = 0, z = 0) => { while (n--) { cast.forEach((c, i) => { if (of(c).socket === 'p' + i) room.input('p' + i, { x, z, yaw: of(c).pose.yaw, seq: ++seq }); }); room.tick(); } };
  return { room, inside, of, tick, cast, tokens, chase: () => chaseOf(room.snapshot().moment) as ChaseView | undefined };
}
/** Into the ending, the thermostat in Alex's hands. */
function ending(count: number, heat: number) {
  const t = game(count), { inside, of, tick } = t;
  t.room.story = ['fridge'];
  t.room.navigate('select'); t.room.start();
  inside.round.temperature = ACTS.horror;
  tick();
  t.cast.forEach((c) => { of(c).pose = { ...freeNear(landmarks.patrol.gaming, inside.closed), yaw: 0 }; });
  inside.red.thermostat = 'hung';
  inside.beginEnding();
  const sebi = inside.sebi as Sebi;
  for (let n = 0; n < 40 * HZ && !((inside.finale as Finale).phase === 'chase' && sebi.afoot); n++) tick();
  Object.assign(inside.finale, { air: undefined });
  inside.round.temperature = heat;
  of('alex').carrying = 'thermostat';
  Object.assign(inside.red, { thermostat: 'carried', at: undefined });
  return { ...t, sebi };
}

test('01: a round left while the game walks somebody to a scene: in the next one they walk where they want', () => {
  const { room, inside, tick, of } = game(1);
  tick(5);
  inside.round.elapsed = 9000;
  inside.cue = { id: 'ankle', who: 'alex', him: { x: 6, z: 7 }, ground: {}, since: 8990, seen: 9000, leads: { to: { x: 5.9, z: 7.5 }, since: 8995, least: 3 } };
  assert.ok(room.navigate('select').ok); assert.ok(room.start().ok);
  tick(1);
  const from = { ...of('alex').pose };
  tick(20);
  assert.deepEqual(of('alex').pose, from, 'nobody walks them');
  let far = 0;
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { tick(8, x, z); far = Math.max(far, Math.hypot(of('alex').pose.x - from.x, of('alex').pose.z - from.z)); }
  assert.ok(far > .4, `${far}`);
});

test('02: taken out from under his own bed with it, and torn loose: they can walk', () => {
  const t = ending(1, TIPS_FROM - 1.5), alex = t.of('alex');
  const spot = hideSpots.find((s) => spotRoom.get(s.id) === 'sebi')!.id;
  t.inside.closed = [];
  alex.pose = { ...standSpot(spot, landmarks.patrol.sebi), yaw: 0 };
  t.sebi.place(freeNear({ x: alex.pose.x, z: alex.pose.z + 1.5 }, []));
  t.sebi.robbed(t.room.snapshot().tick, -1);
  t.tick();
  t.room.hide('p0', spot);
  assert.equal(alex.hidden, spot);
  // (Baia 2 has had them already.)
  (t.sebi as unknown as { lockup: { used: boolean } }).lockup.used = true;
  for (let n = 0; n < 20 * HZ && !t.chase(); n++) t.tick();
  assert.equal(t.chase()?.id, 'struggle');
  assert.equal(alex.hidden, undefined);
  for (let n = 0; n < 40 * HZ && t.chase(); n++) {
    const it = t.chase()!, now = t.room.snapshot().tick;
    for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) t.room.chaseAct('p0', { part: it.part, at: now });
    t.tick();
  }
  const from = { ...alex.pose };
  let far = 0;
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { t.tick(5, x, z); far = Math.max(far, Math.hypot(alex.pose.x - from.x, alex.pose.z - from.z)); }
  assert.ok(far > .2, `${far}`);
});

test('03: the first thrower\'s phone goes while it flies to the third: the two who are left have their choice', () => {
  const t = ending(3, TIPS_FROM);
  t.cast.forEach((c, i) => { t.of(c).pose = { ...freeNear([{ x: 7.8, z: 5.6 }, { x: 5.8, z: 6.4 }, { x: 5.8, z: 4.6 }][i], t.inside.closed), yaw: 0 }; });
  t.sebi.place({ x: 7.8, z: 6.6 });
  t.sebi.robbed(t.room.snapshot().tick, -1);
  for (let n = 0; n < 6 * HZ && !t.chase(); n++) t.tick();
  const seen: string[] = [];
  for (let n = 0; n < 40 * HZ && t.chase() && t.chase()!.part !== 'duos'; n++) {
    const it = t.chase()!, now = t.room.snapshot().tick, i = t.cast.indexOf(turnOf(it, partOf(it)));
    if (seen.at(-1) !== it.part) { seen.push(it.part); if (it.part === 'across') t.room.disconnect('p0'); }
    if (partOf(it).do === 'choose' && it.picked === undefined && now >= it.at + 10) t.room.chaseAct('p' + i, { part: it.part, at: now, pick: 0 });
    for (const mark of it.marks ?? []) if (mark.hit === undefined && mark.at === now) t.room.chaseAct('p' + i, { part: it.part, at: now });
    t.tick();
  }
  assert.deepEqual(seen, ['run', 'runs', 'left', 'mid', 'mids', 'across', 'duo']);
  assert.equal(t.chase()?.who, 'marica');
  assert.deepEqual(t.chase()?.cast, ['marica', 'rada']);
});

test('05: the page is loaded again as a scare builds up on it, or after the hit: nobody is torn out unseen, and it is still to come', () => {
  for (const after of ['build', 'hit', 'hit, line lost'] as const) {
    const t = game(1), { inside, room } = t, spot = 'livingWardrobe';
    inside.round.temperature = ACTS.horror;
    t.tick();
    const { scares } = inside, now = inside.round.elapsed;
    t.of('alex').pose = { ...standSpot(spot, landmarks.patrol[spotRoom.get(spot)!]), yaw: 0 };
    t.of('alex').hidden = spot;
    if (after === 'build') scares.start({ scare: 'hiding', who: 'alex', spot, may: true, end: now + SCARES.silence[0], until: now + 999 }, now);
    else { scares.record('hiding', now, 'alex', 'eye'); inside.tears(); assert.ok(inside.tearing); }
    if (after === 'hit, line lost') room.disconnect('p0');
    assert.ok(room.join('new', 'AUDIT', t.tokens[0]).ok);
    assert.equal(scares.brewing, false, after);
    assert.equal(inside.tearing, undefined, after);
    assert.ok(!scares.hits.some((hit: { id: string }) => hit.id === 'hiding'), after);
    assert.equal(t.of('alex').hidden, spot, after);
  }
});

test('07: the drawn film stands in for a broken one for as long as the phones have theirs; a page without one ends as ever', () => {
  const anything: unknown = new Proxy(() => anything, { get: () => anything });
  const pen = (canvas: object) => new Proxy({}, { get: (_t, key) => key === 'canvas' ? canvas : anything, set: () => true });
  for (const film of [{ id: 1, take: 0 }, undefined]) {
    let frame: ((now: number) => void) | undefined, ended = 0;
    screen.open((tag: string) => { if (tag === 'p') return screen.element(); const node: any = { tag, dataset: {}, width: 0, height: 0, setAttribute() {}, append() {}, replaceChildren() {}, addEventListener() {}, removeEventListener() {}, getContext: () => pen(node) }; return node; });
    Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, location: { search: '' }, requestAnimationFrame(run: (now: number) => void) { frame = run; return 1; }, cancelAnimationFrame() { frame = undefined; } });
    const state = { phase: 'won', players: [], participants: ['alex'], ...(film ? { film } : {}) } as unknown as Snapshot, start = performance.now();
    celebrate({ replaceChildren() {} } as unknown as HTMLElement, state, { emit() {}, on() {}, off() {} } as unknown as Connection, () => ended++);
    frame!(start + (VICTORY_SECONDS + 1) * 1000);
    assert.equal(ended, film ? 0 : 1);
    if (film) { frame!(start + (FILM_SECONDS.won + 1) * 1000); assert.equal(ended, 1); }
  }
});

test('08: whoever asked for the chair and whose phone is gone does not get it', () => {
  const room = new Room('PALS'), inside = room as any;
  for (const it of ['alex', 'rada']) { room.join(it, 'PALS'); room.pick(it, it); }
  room.start();
  inside.closed = [];
  Object.assign(inside.sebi.pose, { x: 14, z: 2 });
  const of = (c: string): Session => [...inside.sessions.values()].find((s: Session) => s.character === c), seat = seatById(PC_SEAT)!;
  const sit = (c: string) => { const at = standUp(seat, seat, [], []); of(c).pose = { ...at, yaw: Math.atan2(-(seat.x - at.x), -(seat.z - at.z)) }; room.use(c, { kind: 'sit', yaw: of(c).pose.yaw, id: PC_SEAT }); };
  sit('alex');
  for (let n = 0; n < 5; n++) room.tick();
  room.disconnect('alex');
  for (let n = 0; n < 4 * HZ; n++) room.tick();
  assert.equal(of('alex').seat, undefined);
  of('alex').pose = { x: 6, z: 7, yaw: 0 };
  sit('rada');
  for (let n = 0; n < 4 * HZ && !of('rada').seat; n++) room.tick();
  assert.equal(of('rada').seat?.id, PC_SEAT);
});

test('09: the catch that kills is no new wound on their screen', () => {
  const t = game(2), { inside } = t, at = landmarks.patrol.hall, seen = new Set<number | undefined>();
  inside.round.temperature = ACTS.horror;
  t.tick(3);
  inside.shouldered.set('alex', STRUGGLE.escapes);
  t.of('alex').pose = { ...at, yaw: 0 };
  Object.assign(inside.sebi.pose, at);
  Object.assign(inside.sebi, { holding: true, state: 'EjectPlayer', target: 'alex', grip: { player: { character: 'alex', connected: true, ...at, yaw: 0 } } });
  for (let n = 0; n < 60 * HZ && !(t.of('alex') as { ghost?: boolean }).ghost; n++) { t.tick(); seen.add(t.room.snapshot().players[0].hurt); }
  assert.ok((t.of('alex') as { ghost?: boolean }).ghost);
  assert.ok(!seen.has(STRUGGLE.escapes + 1), [...seen].join());
});

test('10: the TV says whose button it is when a friend helps, and nothing over the chased one\'s own', () => {
  const made: any[] = [];
  const node = (): any => { const it: any = { dataset: {}, style: { setProperty() {} }, hidden: true, textContent: '', children: [], classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append(...more: any[]) { it.children.push(...more); }, addEventListener() {}, remove() {}, querySelector: () => node(), querySelectorAll: () => [], getContext: () => null, replaceChildren() {} }; made.push(it); return it; };
  screen.open(node);
  const names = { alex: 'Alex', rada: 'Rada', marica: 'Marica', klax: 'Klax' }, words = new Proxy({}, { get: (_t, key) => String(key) }) as never;
  const says = (it: Partial<ChaseView>) => { made.length = 0; const bar = createChaseBar(node(), words, names); bar.frame({ kind: 'chase', id: 'bath', who: 'alex', since: 0, at: 0, closer: 0, ...it } as ChaseView, 5); return made.map((one) => one.textContent).filter((text) => Object.values(names).some((name) => name.toUpperCase() === text)); };
  assert.deepEqual(says({ part: 'knocks', friend: 'rada' }), ['RADA']);
  assert.deepEqual(says({ part: 'song', friend: 'rada' }), []);
});

test('11: the next throw\'s choice clicks and has its heart, though it is as far in as the last one\'s', () => {
  const heard: string[] = [], pulse = createPulse({ tv: true, sound: (name) => { heard.push(name); return () => {}; } });
  const it = (who: string, part: string, since: number, more = {}) => ({ kind: 'chase', id: 'pass', who, cast: ['alex', 'rada', 'marica'], since, part, at: since + 11, closer: 0, ...more }) as unknown as ChaseView;
  pulse.frame(0, it('rada', 'mids', 100, { picked: 0 }), 115);
  heard.length = 0;
  pulse.frame(5000, it('marica', 'ends', 160), 175);
  assert.deepEqual(heard, ['heart']);
  pulse.frame(5500, it('marica', 'ends', 160, { picked: 1 }), 180);
  assert.deepEqual(heard, ['heart', 'choice']);
});
