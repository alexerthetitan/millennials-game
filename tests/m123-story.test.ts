// M-123: deaths last. A death is undone by going on from the last checkpoint before it: whoever died earlier stays dead, who died later lives.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Deaths, type Mark } from '../server/deaths.ts';
import { Room } from '../server/room.ts';
import type { Items } from '../server/items.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, RESERVE_MS, SNATCH, STARS, type Character } from '../shared/constants.ts';
import { FINALE } from '../shared/finale.ts';
import { blocked } from '../shared/level/motion.ts';
import { CHAIR_DOWN, FRONT_OPEN, onStairs, RED, roomAt } from '../shared/level/apartment.ts';
import type { ItemKind } from '../shared/level/items.ts';
import { atHome, HOME, TOP } from '../shared/level/stairs.ts';

type Session = { socket: string | null; character: Character | null; pose: { x: number; z: number; yaw: number }; ghost?: boolean; items?: ItemKind[]; carrying?: string };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; items: Items; closed: string[]; red: { thermostat: string; found: string[]; drawn: string[]; broken?: true }; climb?: { floor: number; home?: { items: Items } };
  sebi: { lockup: { used: boolean } }; notebook: { lies(place: string): boolean }; lose(s: Session): void; snatch(s: Session): void; arrive(floor: number): void; beginEnding(): void; inPieces(): boolean; finaleWorld(): { blow(): void } };

function setup(characters: Character[] = ['alex', 'rada', 'klax'], clock = { now: 0 }) {
  const room = new Room('BACK', () => clock.now, { ejects: false });
  const tokens = characters.map((c, i) => { const r = room.join('p' + i, 'BACK'); room.pick('p' + i, c); assert.ok(r.ok); return r.token; });
  assert.ok(room.start().ok);
  const inside = room as unknown as Inside;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) room.tick(); };
  const dark = () => { inside.round.temperature = ACTS.horror; run(1); assert.equal(room.snapshot().act, 3); };
  const up = (floor: number) => {
    session(characters[0]).carrying = 'thermostat';
    inside.red.thermostat = 'carried';
    inside.snatch(session(characters[0]));
    run(SNATCH.stillTicks + 1);
    for (let f = 1; f <= floor; f++) inside.arrive(f);
  };
  const die = (...who: string[]) => { for (const c of who) inside.lose(session(c)); run(1); };
  const ghosts = () => room.snapshot().players.filter((p) => p.ghost).map((p) => p.character);
  const back = (n: number) => { assert.deepEqual(room.again(n), { ok: true }); };
  /** Everybody stands free, where they can walk, a tick later too. */
  const sound = () => {
    const { closed, players, phase } = room.snapshot();
    assert.equal(phase, 'playing');
    for (const p of players) assert.ok(!blocked(p, closed), p.character + ' stands free');
    run(5);
    assert.equal(room.snapshot().phase, 'playing');
  };
  return { room, inside, tokens, clock, session, run, dark, up, die, ghosts, back, sound };
}

test('the list: everyone who died, in order; a big moment is one entry; earlier deaths stay, later ones go', () => {
  const mark = (place: number) => ({ place, temperature: 16, flat: 0, bags: new Map() }) as Mark<number>, deaths = new Deaths<number>();
  deaths.fell(['alex']);
  assert.deepEqual(deaths.choices(['alex']), [], 'before the first checkpoint there is nothing to go back to');
  deaths.reach(mark(1));
  deaths.fell(['alex']);
  deaths.big(mark(2));
  deaths.fell(['rada']);
  deaths.fell(['klax']);
  deaths.over();
  deaths.fell(['marica']);
  const all: Character[] = ['alex', 'rada', 'klax', 'marica'];
  assert.deepEqual(deaths.choices(all), [{ n: 0, who: ['alex'] }, { n: 1, who: ['rada', 'klax'] }, { n: 2, who: ['marica'] }]);
  assert.deepEqual(deaths.choices(['alex']), [{ n: 0, who: ['alex'] }], 'only what gives somebody who is here a life');
  const { mark: at, dead } = deaths.back(1);
  assert.deepEqual([at.place, dead], [2, ['alex']]);
  assert.deepEqual(deaths.choices(all).length, 1);
  deaths.fell(['rada']);
  assert.deepEqual(deaths.choices(all).at(-1), { n: 1, who: ['rada'] });
});

test('no clock: two hours of nothing lose no round', () => {
  const t = setup(['alex']);
  t.inside.round.elapsed = 2 * 60 * 60 * HZ;
  t.run(5);
  assert.equal(t.room.snapshot().phase, 'playing');
});

test('all dead is a loss; the TV chooses whose death has not happened; nobody else, nothing else', () => {
  const t = setup();
  t.dark();
  t.die('alex');
  assert.deepEqual([t.ghosts(), t.room.snapshot().phase, t.room.snapshot().choices], [['alex'], 'playing', undefined]);
  assert.equal(t.room.again(0).ok, false, 'not while they play');
  t.up(1);
  t.die('rada');
  t.die('klax');
  const lost = t.room.snapshot();
  assert.deepEqual([lost.phase, lost.allOut, lost.choices], ['lost', true, [{ n: 0, who: ['alex'] }, { n: 1, who: ['rada'] }, { n: 2, who: ['klax'] }]]);
  for (const wrong of [3, -1, '0', null, undefined, {}]) assert.equal(t.room.again(wrong).ok, false);
  const tick = lost.tick;
  t.back(1);
  const state = t.room.snapshot();
  assert.deepEqual([t.ghosts(), state.stairs!.floor, state.again], [['alex'], 1, 1]);
  assert.ok(state.tick >= tick, 'the ticks never run back');
  t.sound();
  t.die('rada', 'klax');
  t.back(0);
  assert.deepEqual([t.ghosts(), t.room.snapshot().stairs, t.room.snapshot().again], [[], undefined, 2]);
  assert.equal(t.room.snapshot().red!.thermostat, 'wall');
  t.sound();
});

test('M-128: how often he had each of them on his shoulder goes back with the story', () => {
  const t = setup(['alex', 'rada']), had = () => [...(t.room as unknown as { shouldered: Map<Character, number> }).shouldered];
  const taken = (t.room as unknown as { shouldered: Map<Character, number> }).shouldered;
  t.dark();
  taken.set('alex', 1);
  t.up(0);
  (t.room as unknown as { shouldered: Map<Character, number> }).shouldered.set('alex', 2).set('rada', 1);
  t.die('alex', 'rada');
  t.back(0);
  assert.deepEqual(had(), [['alex', 1]]);
});

test('every place: back there with what they had, and the same way again', () => {
  const t = setup(['alex', 'rada']);
  t.dark();
  t.session('alex').items = ['zara'];
  t.up(0);
  const again = () => { t.die('alex', 'rada'); assert.equal(t.room.snapshot().phase, 'lost'); t.back(0); assert.deepEqual(t.ghosts(), []); };
  t.session('alex').items = [];
  again();
  let state = t.room.snapshot();
  assert.deepEqual([state.stairs!.floor, state.red!.thermostat, state.closed.includes(FRONT_OPEN), t.session('alex').items], [0, 'hidden', true, ['zara']]);
  assert.ok(state.players.every((p) => !onStairs(p)), 'in the hall');
  t.sound();
  for (const floor of [1, 2, 3, TOP]) {
    t.inside.arrive(floor);
    again();
    state = t.room.snapshot();
    assert.deepEqual([state.stairs!.floor, state.red!.thermostat], [floor, 'hidden']);
    assert.ok(state.players.every((p) => onStairs(p)), 'on the landing of ' + floor);
    assert.deepEqual(t.session('alex').items, ['zara']);
    t.sound();
  }
  t.inside.arrive(HOME);
  again();
  state = t.room.snapshot();
  assert.deepEqual([state.stairs!.floor, state.red!.thermostat, state.players.filter((p) => p.carrying === 'thermostat').length], [HOME, 'carried', 1]);
  assert.ok(atHome(HOME, state.players[0]));
  t.sound();
  t.inside.red.thermostat = 'hung';
  for (const s of t.inside.sessions.values()) s.carrying = undefined;
  t.inside.beginEnding();
  again();
  state = t.room.snapshot();
  assert.deepEqual([state.stairs, state.finale!.phase, state.red!.thermostat, state.closed.includes(FRONT_OPEN)], [undefined, 'rush', 'hung', false]);
  t.sound();
});

test('home is as it was at the checkpoint, however often they go back', () => {
  const t = setup(['alex']);
  t.dark();
  const things = t.inside.items.things.length, kind = t.inside.items.things[0].kind;
  for (let n = 0; n < 3; n++) {
    t.inside.items.things = t.inside.items.things.slice(1);
    t.inside.items.open.add('gamingDesk');
    t.inside.closed.push('kitchen');
    t.die('alex');
    t.back(0);
    assert.deepEqual([t.inside.items.things.length, t.inside.items.things[0].kind, t.inside.items.open.size], [things, kind, 0]);
    assert.deepEqual(t.room.snapshot().closed, [RED.door]);
  }
});

test('who is dead at that place leaves their bag to the others', () => {
  const t = setup(['alex', 'rada']);
  t.session('alex').items = ['zara', 'cheie'];
  t.dark();
  t.die('alex');
  const lying = t.inside.items.things.length;
  t.die('rada');
  t.back(1);
  assert.deepEqual([t.ghosts(), t.session('alex').items], [['alex'], []]);
  assert.equal(t.inside.items.things.length, lying);
});

test('review: a dead player\'s bag, and the bag of who is away, is there after every return, at every place', () => {
  for (const place of ['dark', 'stairs', 2, HOME, 'home'] as const) {
    const t = setup(), fuses = () => {
      const all = (items?: { things: { kind: string }[] }) => items?.things.filter((q) => q.kind === 'siguranta').length ?? 0;
      return all(t.inside.items) + (t.inside.climb && t.inside.climb.floor < HOME ? all(t.inside.climb.home?.items) : 0) + [...t.inside.sessions.values()].flatMap((s) => s.items ?? []).filter((k) => k === 'siguranta').length;
    };
    t.session('alex').items = ['siguranta', 'siguranta'];
    t.session('klax').items = ['siguranta'];
    t.dark();
    t.die('alex');
    if (place !== 'dark') t.up(typeof place === 'number' ? place : 0);
    if (place === 'home') { t.inside.arrive(HOME); t.inside.red.thermostat = 'hung'; t.inside.beginEnding(); }
    const before = fuses();
    t.room.quit('p2');
    for (let n = 0; n < 3; n++) {
      t.die('rada');
      assert.equal(t.room.snapshot().phase, 'lost');
      t.back(1);
      assert.equal(fuses(), before, place + ' ' + n);
      assert.deepEqual(t.session('klax').items, [], 'who is away holds nothing');
    }
  }
});

test('review: who comes back while the TV asks plays on', () => {
  const room = new Room('BACK', () => 0, { ejects: false }), at = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const inside = room as unknown as Inside;
  room.join('p0', 'BACK'); room.pick('p0', 'alex');
  const rada = room.join('p1', 'BACK'); room.pick('p1', 'rada');
  assert.ok(rada.ok);
  room.disconnect('p1');
  room.start();
  inside.round.temperature = ACTS.horror;
  room.tick();
  inside.lose(at('alex'));
  room.tick();
  assert.equal(room.snapshot().phase, 'lost');
  assert.ok(room.join('p1', 'BACK', rada.token).ok);
  assert.ok(room.again(0).ok);
  inside.lose(at('alex'));
  room.tick();
  assert.equal(room.snapshot().phase, 'playing');
});

test('Baia 2 stays used, a page that was found stays found', () => {
  const t = setup(['alex']);
  t.dark();
  t.inside.sebi.lockup.used = true;
  const page = t.inside.items.pages[0];
  (t.inside as unknown as { takePage(s: Session, id: string): void }).takePage(t.session('alex'), (t.inside.items.open.add(page.in), String(page.id)));
  t.die('alex');
  t.back(0);
  assert.equal(t.inside.sebi.lockup.used, true);
  assert.equal(t.inside.items.pages.length, 1);
  assert.equal(t.room.snapshot().pages!.found, 1);
});

test('the ending: the last page lies in the open drawer by his bed; from 20 °C a checkpoint of its own; the hammer is everybody\'s end', () => {
  const t = setup(['alex', 'rada']);
  t.dark();
  t.up(TOP);
  t.inside.arrive(HOME);
  t.inside.red.thermostat = 'hung';
  t.inside.beginEnding();
  const drawer = t.room.snapshot().items!;
  assert.ok(drawer.open.includes('sebiNightstand') && drawer.pages!.some((p) => p.in === 'sebiNightstand'));
  assert.equal(roomAt(drawer.pages!.find((p) => p.in === 'sebiNightstand')!), 'sebi');
  t.inside.round.temperature = FINALE.rushTo;
  t.run(2);
  assert.equal(t.room.snapshot().finale!.phase, 'chase');
  // M-139: the eyes of M-112 stay for the whole ending, not only while it hangs.
  t.inside.red.thermostat = 'table';
  assert.equal(t.room.snapshot().house?.pack, 3);
  t.die('alex');
  // His own last blow, as his tick gives it; the pieces are looked at first.
  t.inside.finaleWorld().blow();
  for (t.inside.round.temperature = FINALE.breaksAt; !t.inside.red.broken;) t.inside.finaleWorld().blow();
  assert.equal(t.inside.inPieces(), false);
  t.inside.round.elapsed += FINALE.brokenTicks;
  assert.equal(t.inside.inPieces(), true);
  const lost = t.room.snapshot();
  assert.deepEqual([lost.phase, lost.broken, lost.choices], ['lost', true, [{ n: 0, who: ['alex'] }, { n: 1, who: ['rada'] }]]);
  t.back(1);
  assert.equal(t.room.snapshot().red!.broken, undefined, 'the thermostat is whole again');
  assert.deepEqual([t.ghosts(), t.room.snapshot().temperature], [['alex'], FINALE.rushTo]);
  t.run(2);
  assert.equal(t.room.snapshot().finale!.phase, 'chase', 'not the 20 s before it again');
});

test('who leaves: with only ghosts left to play it is a loss, and they can go on without them', () => {
  const t = setup(['alex', 'rada']);
  t.dark();
  t.die('alex');
  t.room.disconnect('p1');
  t.run(5);
  assert.equal(t.room.snapshot().phase, 'playing', 'a dropped phone has its time to come back');
  t.clock.now += 10 * RESERVE_MS;
  t.run(1);
  assert.equal(t.room.snapshot().phase, 'playing', 'a pause is no absence');
  t.run(RESERVE_MS / 1000 * HZ);
  assert.equal(t.room.snapshot().phase, 'lost');
  t.back(0);
  assert.deepEqual(t.ghosts(), []);
  t.sound();
  t.die('alex');
  assert.equal(t.room.snapshot().phase, 'lost', 'Rada is still away');
  t.back(0);
  // Left on purpose: at once.
  const q = setup(['alex', 'rada']);
  q.dark();
  q.die('alex');
  q.room.quit('p1');
  q.run(1);
  assert.equal(q.room.snapshot().phase, 'lost');
  // Nobody is here at all: it waits.
  const n = setup(['alex']);
  n.dark();
  n.room.disconnect('p0');
  n.run(2 * RESERVE_MS / 1000 * HZ);
  assert.equal(n.room.snapshot().phase, 'playing');
});

test('stars: none lost for a return that was not needed; a new game counts from none', () => {
  const t = setup(['alex']);
  t.dark();
  for (let n = 0; n <= STARS.returns; n++) { t.die('alex'); t.back(0); }
  t.inside.round.win();
  t.run(1);
  assert.deepEqual([t.room.snapshot().phase, t.room.snapshot().recap!.stars], ['won', 1]);
  assert.ok(t.room.navigate('replay').ok);
  assert.equal(t.room.snapshot().again, undefined);
});

test('M-139: on from a death: what the house, the scares and the silhouette have shown does not come again; a new game begins anew', () => {
  const t = setup(['alex', 'rada']);
  t.dark();
  const { room } = t, now = room.snapshot().tick;
  room.scares.record('tv', now);
  room.shades.seen.push({ spot: 'hall-west', from: now, until: now + 1 });
  room.house.eyes = now;
  (room.house as unknown as { events: object }).events = { eyes: { since: now, out: now, seen: 9, looked: 99 }, crawl: { since: now, seen: 0, looked: 0 } };
  t.die('alex', 'rada');
  t.back(0);
  assert.deepEqual([room.scares.hits.map((hit) => hit.id), room.shades.seen.length, room.house.eyes], [['tv'], 1, now]);
  assert.deepEqual(Object.keys(room.house.view()!), ['eyes'], 'what was still waiting comes anew');
});

test('M-115c: the kitchen chair Sebi went over lies there after a checkpoint from before it fell, once; a new game stands it up', () => {
  const t = setup(['alex']), chair = t.inside as unknown as { chairDown: boolean }, lies = () => t.room.snapshot().closed.filter((id) => id === CHAIR_DOWN).length;
  t.dark(); t.run(5);
  assert.equal(lies(), 0);
  chair.chairDown = true;
  t.die('alex'); t.back(0);
  assert.equal(lies(), 1);
  t.sound();
  t.die('alex'); t.back(0);
  assert.equal(lies(), 1);
  t.die('alex');
  assert.deepEqual(t.room.start(), { ok: true });
  assert.equal(chair.chairDown, false);
  assert.equal(lies(), 0);
});
