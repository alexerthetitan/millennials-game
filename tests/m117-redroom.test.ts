// M-117: the red room: a hammer to find, ice to break, and the one in the bed who wakes meanwhile.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Bed } from '../server/bed.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, CHARACTERS, HZ, REDROOM, type Character } from '../shared/constants.ts';
import { inRed, roomAt, type Point } from '../shared/level/apartment.ts';
import { blocked, targetsInView } from '../shared/level/motion.ts';
import { hideHammer, nooks, redPoints, type NookId } from '../shared/level/red.ts';
import { BED, FILM } from '../shared/possessed.ts';
import type { UseKind } from '../shared/protocol.ts';
import { facing } from './places.ts';

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
type Session = { character: Character; pose: Point & { yaw: number }; ghost?: boolean; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; bed?: Bed; red: { thermostat: string }; sebi?: unknown;
  redUse(who: Session, kind: 'red' | 'ice' | 'take'): void; leave(who: Session, creak: boolean): void };

function setup(cast: Character[] = ['alex', 'rada']) {
  const room = new Room('REDD', Date.now, { stairs: false }); room.story = [];
  cast.forEach((character, i) => { room.join('p' + i, 'REDD'); room.pick('p' + i, character); });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  Object.assign(inside.round, { act: 3, temperature: ACTS.horror });
  inside.sebi = undefined;
  inside.red.thermostat = 'ice';
  const who = (character: Character) => [...inside.sessions.values()].find((s) => s.character === character)!;
  const red = () => room.snapshot().red!;
  let seq = 0;
  const run = (seconds: number, until: () => boolean = () => false, hold?: Character) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) {
      if (hold) room.input('p' + cast.indexOf(hold), { x: 0, z: 0, yaw: who(hold).pose.yaw, seq: ++seq, hold: true });
      room.tick();
    }
    return until();
  };
  /** `wakes`: M-117's friend, who gets up; else Sebi, who only sits up (M-182). */
  const enter = (character: Character, wakes = false) => { inside.redUse(who(character), 'red'); if (wakes) Object.assign(inside.bed!, { wakes }); };
  /** Stands where USE picks that first. */
  const aim = (character: Character, kind: UseKind, id: string, at: Point) => {
    for (let r = .3; r <= 1.4; r += .1) for (let a = 0; a < 32; a++) {
      const from = { x: at.x + Math.sin(a * Math.PI / 16) * r, z: at.z + Math.cos(a * Math.PI / 16) * r };
      if (blocked(from, []) || !inRed(from)) continue;
      const yaw = facing(from, at), first = targetsInView(from, yaw, { act: 3, red: red() })[0];
      if (first?.kind === kind && first.id === id) { who(character).pose = { ...from, yaw }; return yaw; }
    }
    throw new Error(`nowhere to use ${kind}:${id} from`);
  };
  const search = (character: Character, id: NookId) => {
    aim(character, 'rummage', id, nooks.find((nook) => nook.id === id)!);
    return run(REDROOM.searchTicks / HZ + .3, () => red().searched.includes(id), character);
  };
  const hit = (character: Character) => {
    const yaw = aim(character, 'ice', 'ice', redPoints.ice);
    room.use('p' + cast.indexOf(character), { kind: 'ice', yaw, id: 'ice' });
    run(REDROOM.blowTicks / HZ);
  };
  return { room, inside, who, red, run, enter, aim, search, hit };
}

test('the hammer is in any of the five places, never twice running in the same', () => {
  const random = seeded(17), seen = new Set<NookId>();
  let last: NookId | undefined;
  for (let i = 0; i < 200; i++) { const next = hideHammer(last, random); assert.notEqual(next, last); seen.add(last = next); }
  assert.equal(seen.size, nooks.length);
});

test('M-182: in the bed lies Sebi; M-117\'s friend was any of the others, never the one who goes in', () => {
  for (const visitor of CHARACTERS) {
    assert.equal(new Bed(visitor).who, 'sebi');
    const seen = new Set(Array.from({ length: 100 }, () => new Bed(visitor, undefined, Math.random, true).who));
    assert.equal(seen.has('sebi') || seen.has(visitor), false);
    assert.equal(seen.size, CHARACTERS.length - 1);
  }
});

test('every place can be searched, by holding USE; an empty one stays searched; the hammer ends the search', () => {
  const t = setup();
  t.enter('alex');
  const { place } = t.inside.bed!;
  for (const { id } of nooks) if (id !== place) { assert.ok(t.search('alex', id), id); assert.equal(t.red().hammer, undefined); }
  assert.throws(() => t.aim('alex', 'rummage', nooks.find((n) => n.id !== place)!.id, nooks.find((n) => n.id !== place)!));
  assert.ok(t.search('alex', place));
  assert.equal(t.red().hammer, true);
});

test('bare hands do nothing; four blows of the hammer break the ice, no faster than the arm', () => {
  const t = setup();
  t.enter('alex');
  t.hit('alex');
  assert.deepEqual([t.red().hits, t.red().knocks], [0, 1]);
  t.search('alex', t.inside.bed!.place);
  const yaw = t.aim('alex', 'ice', 'ice', redPoints.ice);
  for (let i = 0; i < 5; i++) t.room.use('p0', { kind: 'ice', yaw, id: 'ice' });
  t.run(REDROOM.blowTicks / HZ);
  assert.equal(t.red().hits, 1);
  for (let i = 1; i < REDROOM.blows; i++) t.hit('alex');
  assert.equal(t.red().hits, REDROOM.blows);
  assert.equal(t.red().bed!.up, undefined);
  t.aim('alex', 'take', 'thermostat', redPoints.ice);
});

/** Seconds until the film is there, with a blow every `every` seconds. */
function wake(to: number, blows = 0) {
  const bed = new Bed('alex', undefined, seeded(3), true);
  bed.hammer = true;
  for (let tick = 1; tick < 300 * HZ; tick++) {
    if (blows && tick % (4 * HZ) === 0) { bed.strike(); blows--; }
    if (bed.tick() || bed.view().bed!.t >= to) return tick / HZ;
  }
  return Infinity;
}
test('it wakes in steps, sooner with every blow, and never jumps', () => {
  const calm = [FILM.out, FILM.sat, FILM.seated, FILM.leant].map((to) => wake(to));
  assert.deepEqual([...calm].sort((a, b) => a - b), calm);
  assert.ok(calm[0] > BED.stages[0].from && calm[3] < BED.patience, calm.join(' '));
  assert.ok(wake(FILM.seated, 3) < wake(FILM.seated) - 10);
  const bed = new Bed('alex', undefined, seeded(3), true);
  let was = 0;
  for (;;) { const over = bed.tick(), t = bed.view().bed!.t; assert.ok(t >= was && t - was < .5, `${was} to ${t}`); was = t; if (over) break; }
  assert.equal(was, FILM.up);
});

test('four seconds from the last blow: out in time with it, or caught: black, the red door again, nobody dead', () => {
  const t = setup();
  t.enter('alex', true);
  t.search('alex', t.inside.bed!.place);
  for (let i = 0; i < REDROOM.blows; i++) t.hit('alex');
  t.inside.redUse(t.who('alex'), 'take');
  assert.equal(t.who('alex').carrying, 'thermostat');
  assert.equal(t.run(2, () => !!t.red().caught), false, 'time to run');
  t.inside.leave(t.who('alex'), false);
  t.run(5);
  assert.deepEqual([t.red().thermostat, t.red().caught, roomAt(t.who('alex').pose)], ['carried', undefined, 'hall']);

  const u = setup();
  u.enter('alex', true);
  const first = u.inside.bed!.place;
  u.search('alex', first);
  for (let i = 0; i < REDROOM.blows; i++) u.hit('alex');
  u.inside.redUse(u.who('alex'), 'take');
  assert.ok(u.run(BED.riseTicks / HZ + .2, () => !!u.red().caught));
  assert.deepEqual([u.red().thermostat, u.red().hits, u.red().bed, u.who('alex').carrying], ['ice', 0, undefined, undefined]);
  assert.equal(roomAt(u.who('alex').pose), 'hall');
  assert.equal(!!u.who('alex').ghost, false);
  // Again, from the start.
  u.enter('alex', true);
  assert.notEqual(u.inside.bed!.place, first);
  assert.deepEqual([u.red().searched, u.red().hammer, u.red().bed!.t], [[], undefined, 0]);
});

test('who does nothing in there is caught too, in the end', () => {
  const t = setup();
  t.enter('alex', true);
  assert.equal(t.run(BED.patience, () => !!t.red().caught), false);
  assert.ok(t.run(BED.riseTicks / HZ + 1, () => !!t.red().caught));
});

test('M-182: the sheet slides off him all the time, sooner for who searches and strikes; he only sits and looks, and never has them', () => {
  const at = (seconds: number, busy: boolean) => {
    const bed = new Bed('alex', undefined, seeded(3), false);
    let was = 0;
    for (let tick = 1; tick <= seconds * HZ; tick++) {
      if (busy && tick === 3 * HZ) bed.search(nooks.find(({ id }) => id !== bed.place)!.id);
      if (busy && tick === 5 * HZ) bed.strike();
      assert.equal(bed.tick(), false);
      const { t } = bed.view().bed!;
      assert.ok(t >= was && t - was < .1, `${was} to ${t}`);
      if (tick % HZ === 0 && t < FILM.seated) assert.ok(t > was - .1);
      was = t;
    }
    return was;
  };
  const calm = [5, 10, 20, 40, 60].map((seconds) => at(seconds, false));
  calm.forEach((t, i) => assert.ok(t > (calm[i - 1] ?? 0) + .5, calm.join(' ')));
  assert.ok(at(20, true) > at(20, false) + 1);
  assert.equal(at(300, true), FILM.seated);
  const t = setup();
  t.enter('alex');
  t.search('alex', t.inside.bed!.place);
  for (let i = 0; i < REDROOM.blows; i++) t.hit('alex');
  t.inside.redUse(t.who('alex'), 'take');
  assert.equal(t.run(BED.patience + 10, () => !!t.red().caught || !!t.red().bed!.up), false);
  assert.equal(t.who('alex').carrying, 'thermostat');
});

test('the place shows itself after a while, and for a moment when a ghost shows it', () => {
  const t = setup();
  t.enter('alex');
  t.who('rada').ghost = true;
  assert.equal(t.red().glint, undefined);
  t.room.ghost('p1', { kind: 'ping' });
  assert.equal(t.red().glint, t.inside.bed!.place);
  t.run(REDROOM.showTicks / HZ + .1);
  assert.equal(t.red().glint, undefined);
  t.run(REDROOM.glintTicks / HZ);
  assert.equal(t.red().glint, t.inside.bed!.place);
});

test('one at a time, and a phone that is gone lets the next one in', () => {
  const t = setup();
  t.enter('alex');
  t.enter('rada');
  assert.equal(inRed(t.who('rada').pose), false);
  t.room.disconnect('p0');
  t.run(.1);
  assert.equal(t.inside.bed, undefined);
  t.enter('rada');
  assert.equal(t.red().inside, 'rada');
});

test('M-123: who dies while somebody is in there shares one entry; after the visit each has their own', () => {
  const { inside, who, enter } = setup(['alex', 'rada', 'klax', 'marica']);
  const it = inside as unknown as Inside & { deaths: { reach(mark: unknown): void; choices(here: Character[]): { who: Character[] }[] }; mark(place: string): unknown; lose(s: Session): void };
  it.deaths.reach(it.mark('dark'));
  enter('alex');
  it.lose(who('rada'));
  it.lose(who('klax'));
  inside.leave(who('alex'), false);
  it.lose(who('marica'));
  assert.deepEqual(it.deaths.choices([...CHARACTERS]).map((c) => c.who), [['rada', 'klax'], ['marica']]);
});

test('M-128: a struggle that ends in the flat does not close the entry of whoever is in there; another chase does', () => {
  for (const [id, entries] of [['struggle', [['klax', 'marica']]], ['hall', [['klax'], ['marica']]]] as const) {
    const { inside, who, enter } = setup(['alex', 'rada', 'klax', 'marica']);
    const it = inside as unknown as { deaths: { reach(mark: unknown): void; choices(here: Character[]): { who: Character[] }[] }; mark(place: string): unknown; lose(s: Session): void; chasing(it: unknown): void };
    it.deaths.reach(it.mark('dark'));
    enter('alex');
    it.lose(who('klax'));
    it.chasing({ id, who: 'rada', dead: false, tick: () => true, view: () => ({ id }) });
    it.lose(who('marica'));
    assert.deepEqual(it.deaths.choices([...CHARACTERS]).map((c) => c.who), entries, id);
  }
});
