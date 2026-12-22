// M-039: Adiță on the stairs. He is never in anyone's way (the gate, Sebi, the USE order), and the scare on the way home
// always ends at home, on time, whichever ending was drawn and whatever the screens do.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import { DRUNK, Drunk, Endings, excuse } from '../server/adita.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { landmarks, onStairs, stairPoints, type Point } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { ANOMALIES, FLOORS, HOME, TOP } from '../shared/level/stairs.ts';
import { blocked } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { ADITA_SOUNDS, type AditaSound } from '../shared/adita/lines.ts';
import { crawl, CRAWL_CYCLE, ENDINGS, FOOT, liftDoors, liftPose, LIFT_SPOT, mouthAt, planScare, POOLS, SCARE, sliding, STEP, talkPoint,
  type Ending, type ScarePlan } from '../shared/adita/story.ts';
import { adita as text } from '../shared/strings.ro.ts';
import type { AditaView } from '../shared/protocol.ts';
import type { ThermalRound } from '../server/thermal.ts';

type Session = { character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; phase: string; closed: string[]; endings: Endings; owed: boolean;
  red: { thermostat: string; found: string[] }; climb?: { floor: number; since: number; entered: boolean; spotted: boolean; anomaly?: string; scare?: ScarePlan; adita: Drunk };
  leave(s: Session, creak: boolean): void; arrive(floor: number): void; goUp(): void;
  sebi: { state: string; pose: Point & { yaw: number }; coming: number; frozen(): string | undefined } };

/** On `floor`'s landing with the thermostat, the way up open; Sebi parked. `ready`: a screen has Adiță. */
function climb(floor: number, { ready = true, characters = ['alex', 'rada'] } = {}) {
  const room = new Room('ADIT');
  characters.forEach((c, i) => { room.join('p' + i, 'ADIT'); room.pick('p' + i, c); });
  if (ready) room.prepared('tv', true);
  const inside = room as unknown as Inside;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const park = () => { inside.sebi.coming = 1e9; inside.sebi.state = 'Stairs'; inside.sebi.pose = { ...stairPoints.below, yaw: 0 }; };
  const out = () => {
    assert.equal(room.start().ok, true);
    inside.round.temperature = ACTS.horror;
    room.tick();
    park();
    inside.red = { ...inside.red, thermostat: 'carried', found: ['a', 'b', 'c'] };
    session('alex').carrying = 'thermostat';
    session('alex').pose = { ...redPoints.entry, yaw: 0 };
    inside.leave(session('alex'), false);
  };
  const place = (c: string, at: Point, yaw = 0) => { session(c).pose = { x: at.x, z: at.z, yaw }; };
  const landing = () => characters.forEach((c, i) => place(c, stairPoints.arrive[i]));
  const to = (n: number) => {
    inside.arrive(n);
    park();
    landing();
    const item = FLOORS[n - 1]?.item;
    if (item) session('alex').items = [item];
    if (n === TOP) Object.assign(inside.climb!, { entered: true, spotted: true });
  };
  const up = () => { place('alex', { x: 9.6, z: stairPoints.up.z }, -Math.PI / 2); room.use('p0', { kind: 'up', yaw: -Math.PI / 2, id: 'stairs' }); };
  out();
  landing();
  if (floor > 0) to(floor);
  return { room, inside, session, place, landing, to, up, out, park, view: () => room.snapshot().stairs };
}
/** Ticks until they are home; fails when it takes longer than a scare can. */
function home(t: ReturnType<typeof climb>) {
  let n = 0;
  while (t.view()!.floor !== HOME) { t.room.tick(); t.park(); assert.ok(++n < 10 * HZ, 'never home'); }
  return n;
}

test('the evening: A first, then the others in any order, none again before all four were seen', () => {
  for (let evening = 0; evening < 20; evening++) {
    const endings = new Endings(), seen: Ending[] = [];
    for (let round = 0; round < 200; round++) {
      const ending = endings.draw();
      assert.equal(endings.draw(), ending, 'drawn once, kept until used');
      endings.used(ending);
      seen.push(ending);
    }
    assert.equal(seen[0], 'A');
    for (let i = 0; i < 200; i += 4) assert.deepEqual([...seen.slice(i, i + 4)].sort(), [...ENDINGS]);
    seen.forEach((e, i) => assert.notEqual(e, seen[i - 1], 'never twice in a row'));
  }
});

test('a quiet ending because of Sebi keeps the drawn one for the next climb', () => {
  const endings = new Endings();
  assert.equal(endings.draw(), 'A');
  endings.used('D');
  assert.equal(endings.draw(), 'A');
  let last: AditaSound | undefined;
  for (let i = 0; i < 50; i++) { const next = excuse(last); assert.notEqual(next, last); last = next; }
});

test('the way home: the hold, his face, everyone home, and the clock gets the time back', () => {
  for (let i = 0; i < 40; i++) {
    const t = climb(TOP);
    const from = t.inside.round.elapsed, extra = t.inside.round.extra;
    assert.equal(t.view()!.gate, true);
    t.up();
    const { scare, floor, gate, adita } = t.view()!;
    assert.ok(scare && floor === TOP && !gate && !adita);
    assert.equal(scare.ending, 'A');
    assert.ok(scare.dark >= SCARE.minDark && scare.dark <= SCARE.maxDark && scare.hit === scare.dark);
    assert.equal(!!scare.name, scare.dark > SCARE.nameFrom);
    t.up();
    assert.deepEqual(t.view()!.scare, scare, 'a second tap changes nothing');
    home(t);
    const held = t.inside.climb!.since - from;
    assert.equal(held, Math.round(scare.end * HZ));
    assert.equal(t.inside.round.extra - extra, held);
    const after = t.view()!;
    assert.ok(!after.scare && after.adita?.place === 'asleep' && /A1[56]/.test(after.adita.line!.id));
    assert.equal(t.room.scares.hits.length, 1);
    assert.equal(t.room.scares.hits[0].tick, scare.tick + Math.round(scare.hit! * HZ));
    for (const s of t.inside.sessions.values()) assert.ok(onStairs(s.pose) && !s.ghost);
  }
});

test('Sebi on the stairs, about to be, or with someone: the quiet ending', () => {
  const near = [
    (t: ReturnType<typeof climb>) => { t.inside.sebi.coming = 7 * HZ; },
    (t: ReturnType<typeof climb>) => { t.inside.sebi.state = 'Patrol'; t.inside.sebi.pose = { ...stairPoints.middle, yaw: 0 }; },
    (t: ReturnType<typeof climb>) => { t.inside.sebi.frozen = () => 'rada'; },
  ];
  for (const set of near) {
    const t = climb(TOP);
    set(t);
    t.inside.goUp();
    const { scare } = t.view()!;
    assert.ok(scare?.ending === 'D' && scare.hit === undefined);
    assert.equal(t.inside.endings.draw(), 'A', 'the drawn ending waits');
    const frozen = { ...t.inside.sebi.pose };
    for (let i = 0; i < Math.round(scare.end * HZ) - 1; i++) t.room.tick();
    assert.deepEqual(t.inside.sebi.pose, frozen, 'Sebi stays away meanwhile');
    t.room.tick();
    assert.equal(t.view()!.floor, HOME);
    assert.equal(t.view()!.adita?.line?.id, 'A17');
    assert.equal(t.room.scares.hits.length, 0);
  }
});

test('no screen has him: straight home, as before', () => {
  const t = climb(TOP, { ready: false });
  const extra = t.inside.round.extra;
  t.up();
  assert.ok(t.view()!.floor === HOME && !t.view()!.scare);
  assert.equal(t.inside.round.extra, extra);
});

test('home always comes, also when every screen and player goes away in the silence', () => {
  const t = climb(TOP);
  t.up();
  t.room.tick();
  t.room.prepared('tv', false);
  t.room.disconnect('p1');
  t.room.disconnect('p0');
  home(t);
});

test('the fourth ending: quiet on the stairs, his face once over the recap of a win; a lost round does not count it', () => {
  const t = climb(TOP);
  t.inside.endings.used('A');
  t.inside.endings.draw = () => 'C';
  t.up();
  assert.ok(t.view()!.scare!.ending === 'C' && t.view()!.scare!.hit === undefined);
  home(t);
  assert.equal(t.view()!.adita?.line?.id, 'A17');
  assert.equal(t.room.recapShown(), undefined, 'not while they play');
  t.inside.phase = 'lost';
  assert.equal(t.room.recapShown(), undefined);
  t.inside.phase = 'won';
  const plan = t.room.recapShown()!;
  assert.ok(plan.hit! >= SCARE.recapFrom && plan.hit! <= SCARE.recapTo);
  assert.equal(t.room.recapShown(), undefined, 'once');
  let used = 0;
  t.inside.endings.used = (e) => { assert.equal(e, 'C'); used++; };
  for (let i = 0; i < SCARE.recapTo * HZ + 1; i++) t.room.idle();
  assert.equal(used, 1);
});

test('he is in nobody\'s way: the gate, the walls and the order of USE do not know him', () => {
  for (const floor of [0, 1, 2]) {
    const t = climb(floor);
    assert.ok(t.view()!.adita, 'he is here');
    assert.equal(t.view()!.gate, true);
    const point = talkPoint(t.view()!.adita!.place)!;
    const stairs = { floor, spotted: false, adita: t.view()!.adita };
    // Wherever both are in reach, he never comes before the stairs, a door or an item; alone he can be talked to.
    let both = 0, alone = 0;
    for (const gate of [true, false]) for (let x = 8.2; x < 10; x += .1) for (let z = 10.6; z < 12.4; z += .1) {
      if (blocked({ x, z }, t.inside.closed)) continue;
      const yaw = Math.atan2(-(point.x - x), -(point.z - z));
      const scene = { ...(t.room as unknown as { scene(s: Session): object }).scene(t.session('alex')), stairs: { ...stairs, gate, adita: { ...stairs.adita!, free: true } } };
      const list = allTargets({ x, z }, yaw, scene as never).map((o) => o.kind as string);
      const at = list.indexOf('adita');
      if (at === 0 && !gate) alone++;
      for (const kind of ['up', 'door', 'pick', 'open']) if (at >= 0 && list.includes(kind)) { both++; assert.ok(list.indexOf(kind) < at, `${kind} before him at ${x},${z}`); }
    }
    assert.ok(alone > 0, `floor ${floor}: he can be talked to`);
    if (floor < 2) assert.ok(both > 0, `floor ${floor}: he is by the stairs`);
    t.up();
    assert.equal(t.view()!.floor, floor + 1);
  }
  assert.ok(!blocked({ x: LIFT_SPOT.x, z: LIFT_SPOT.z + .1 }, []), 'no collider in front of the lift');
});

function live(place: 'floor' | 'steps' | 'lift' | 'above' | 'far', seconds: number, use = 0) {
  const him = new Drunk(), lines: { id: AditaSound; tick: number }[] = [];
  let view: AditaView | undefined, n = 0;
  him.move(place, 0);
  for (let now = 1; now < seconds * HZ; now++) {
    him.tick(now, true, false);
    if (use && now % use === 0) him.use(now);
    view = him.view(now);
    if (view?.line && view.line.n !== n) { n = view.line.n; lines.push(view.line); }
  }
  return lines;
}
test('what he says: the right lines in each place, never the same twice in a row, 20 to 35 s apart', () => {
  for (const place of ['floor', 'steps', 'lift'] as const) {
    const lines = live(place, 1200);
    assert.ok(lines.length > 25);
    if (place === 'floor') assert.ok(lines[0].id === 'A01' && lines[0].tick <= 1.1 * HZ);
    lines.forEach(({ id, tick }, i) => {
      if (id !== 'A01' || i) assert.ok(POOLS[place].includes(id), `${id} on ${place}`);
      if (!i) return;
      assert.notEqual(id, lines[i - 1].id);
      const gap = tick - lines[i - 1].tick - Math.ceil(ADITA_SOUNDS[lines[i - 1].id].seconds * HZ);
      // A07 waits for the next slide.
      assert.ok(gap >= DRUNK.gap[0] - 1 && (id === 'A07' || gap <= DRUNK.gap[1] + 1), `${gap} ticks`);
      if (id === 'A07') assert.ok(sliding(tick / HZ), 'said on the slide');
    });
  }
  assert.deepEqual(live('above', 300).map((l) => l.id), ['A11']);
  assert.deepEqual(live('far', 300), []);
});
test('USE: his next line, then 6 s of rest', () => {
  const lines = live('lift', 300, 1);
  lines.forEach(({ id, tick }, i) => {
    if (!i) return;
    assert.notEqual(id, lines[i - 1].id);
    assert.ok(tick - lines[i - 1].tick >= Math.ceil(ADITA_SOUNDS[lines[i - 1].id].seconds * HZ) + DRUNK.rest);
  });
  const him = new Drunk();
  him.move('lift', 0);
  him.use(5);
  him.tick(6, true, true);
  assert.equal(him.view(6)!.line, undefined, 'never over Sebi');
  assert.equal(him.use(7), false);
});

test('his timetable: the crawl has no jumps, the mouth stays small, the doors open before the hit', () => {
  // The clip itself climbs two steps: its end is its start plus two.
  const at = (t: number) => { const c = crawl(t); return c.up + (c.next ? 2 * (1 - c.next) : c.time >= 11.5 ? 2 : NaN); };
  let last = at(0);
  for (let t = 0; t < 2 * CRAWL_CYCLE; t += 1 / 60) {
    const now = at(t);
    if (!Number.isNaN(now) && !Number.isNaN(last)) assert.ok(Math.abs(now - last) < .25, `jump at ${t}`);
    last = now;
    const pose = liftPose(t);
    assert.ok(pose.weight >= .5 && pose.weight <= 1 && pose.time >= 0);
  }
  for (const id of Object.keys(ADITA_SOUNDS) as AditaSound[]) for (let t = 0; t < 6; t += .05) { const m = mouthAt(id, t); assert.ok(m >= 0 && m <= .45 + 1e-9); }
  const b = planScare(100, 'B', 2);
  assert.ok(liftDoors(b, b.dark) === 0 && liftDoors(b, b.hit! - .45) === 1);
  assert.ok(b.end - b.hit! < 1.6 && SCARE.hit < 1);
  assert.ok(STEP.run > 0 && FOOT.x > 10);
  for (const pool of Object.values(POOLS)) for (const id of pool) assert.ok(text.lines[id], `subtitle of ${id}`);
  for (const id of ['A01', 'A11', 'A15', 'A16', 'A17']) assert.ok(text.lines[id]);
  assert.ok(ANOMALIES.length > 1 && landmarks.patrol.hall);
});
