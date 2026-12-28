// M-039: Adiță on the stairs. He is never in anyone's way (the gate, Sebi, the USE order). His scene in the lift: M-052.
import assert from 'node:assert/strict';
import test from 'node:test';
import { climb as walkUp } from '../scripts/climb.ts';
import { Room } from '../server/room.ts';
import { DRUNK, Drunk } from '../server/adita.ts';
import { ACTS, HZ, SEARCH, SNATCH } from '../shared/constants.ts';
import { stairPoints, type Point } from '../shared/level/apartment.ts';
import { allTargets } from '../shared/level/items.ts';
import { HOME, TOP } from '../shared/level/stairs.ts';
import { blocked } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import { ADITA_SOUNDS, type AditaSound } from '../shared/adita/lines.ts';
import { crawl, CRAWL, BELOW, handDown, CRAWL_CYCLE, liftPose, LIFT_SPOT, mouthAt, POOLS, sliding, STEP, talkPoint } from '../shared/adita/story.ts';
import { adita as text } from '../shared/strings.ro.ts';
import type { AditaView } from '../shared/protocol.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { through } from './burst.ts';

type Session = { character: string | null; pose: Point & { yaw: number }; ghost?: boolean; hidden?: string; carrying?: string; items?: string[] };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; phase: string; closed: string[];
  red: { thermostat: string; found: string[] }; climb?: { floor: number; since: number; entered: boolean; done?: number; hello?: number; odd: string[]; adita: Drunk };
  leave(s: Session, creak: boolean): void; arrive(floor: number): void; openTop(): void; goUp(): void;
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
    through(room);
  };
  const place = (c: string, at: Point, yaw = 0) => { session(c).pose = { x: at.x, z: at.z, yaw }; };
  const landing = () => characters.forEach((c, i) => place(c, stairPoints.arrive[i]));
  const to = (n: number) => {
    inside.arrive(n);
    park();
    landing();
    if (n < TOP) { inside.climb!.done = 1; for (let i = 0; i <= SEARCH.doorTicks; i++) room.tick(); landing(); }
    if (n === TOP) {
      inside.openTop();
      park();
      Object.assign(inside.climb!, { entered: true, hello: 1, odd: [] });
      inside.red.thermostat = 'carried';
      session('alex').carrying = 'thermostat';
    }
  };
  const up = () => { walkUp(room, [...inside.sessions.values()].flatMap((s, i) => s.character ? [{ socket: 'p' + i, character: s.character }] : [])); };
  out();
  for (let i = 0; i <= SNATCH.stillTicks; i++) room.tick();
  park();
  landing();
  if (floor > 0) to(floor);
  return { room, inside, session, place, landing, to, up, out, park, view: () => room.snapshot().stairs };
}
test('the last flight goes straight home: no scare on it, and he is not on the landing there', () => {
  const t = climb(TOP);
  t.up();
  assert.equal(t.view()!.floor, HOME);
  assert.equal(t.view()!.adita, undefined);
  assert.equal(t.room.scares.hits.length, 0);
});

test('he is in nobody\'s way: the gate, the walls and the order of USE do not know him', () => {
  for (const floor of [0, 1, 2]) {
    const t = climb(floor);
    assert.ok(t.view()!.adita, 'he is here');
    assert.equal(t.view()!.gate, true);
    const point = talkPoint(t.view()!.adita!.place)!;
    const stairs = { floor, adita: t.view()!.adita };
    // Wherever both are in reach, he never comes before a door or an item; alone he can be talked to.
    let alone = 0;
    for (const gate of [true, false]) for (let x = 8.2; x < 10; x += .1) for (let z = 10.6; z < 12.4; z += .1) {
      if (blocked({ x, z }, t.inside.closed)) continue;
      const yaw = Math.atan2(-(point.x - x), -(point.z - z));
      const scene = { ...(t.room as unknown as { scene(s: Session): object }).scene(t.session('alex')), stairs: { ...stairs, gate, adita: { ...stairs.adita!, free: true } } };
      const list = allTargets({ x, z }, yaw, scene as never).map((o) => o.kind as string);
      const at = list.indexOf('adita');
      if (at === 0 && !gate) alone++;
      for (const kind of ['door', 'pick', 'open']) if (at >= 0 && list.includes(kind)) { assert.ok(list.indexOf(kind) < at, `${kind} before him at ${x},${z}`); }
    }
    assert.ok(alone > 0, `floor ${floor}: he can be talked to`);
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
test('further up he comes a flight behind them, and only while nobody looks down there', () => {
  const t = climb(1), east = -Math.PI / 2, run = (n: number, yaw: number) => { for (let i = 0; i < n; i++) { t.place('alex', stairPoints.arrive[0], yaw); t.place('rada', stairPoints.arrive[1], Math.PI / 2); t.room.tick(); } };
  t.inside.climb!.adita.move('steps', 0);
  run(HZ, east);
  assert.equal(t.view()!.adita, undefined, 'he does not pop up before their eyes');
  run(2, Math.PI / 2);
  assert.equal(t.view()!.adita?.place, 'steps');
  run(HZ, east);
  assert.ok(t.view()!.adita, 'and there he stays');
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

test('his timetable: the crawl has no jumps, the mouth stays small', () => {
  // The clip runs on, or its end melts into the pose it begins again from.
  let last = crawl(0);
  for (let t = 0; t < 2 * CRAWL_CYCLE; t += 1 / 60) {
    const now = crawl(t);
    assert.equal(now.up, last.up);
    assert.ok(Math.abs(now.time - last.time) < .05 || last.next > .95 && Math.abs(now.time - CRAWL.from) < .05, `jump at ${t}`);
    last = now;
    const pose = liftPose(t);
    assert.ok(pose.weight >= .5 && pose.weight <= 1 && pose.time >= 0);
  }
  for (const id of Object.keys(ADITA_SOUNDS) as AditaSound[]) for (let t = 0; t < 6; t += .05) { const m = mouthAt(id, t); assert.ok(m >= 0 && m <= .45 + 1e-9); }
  assert.ok(STEP.run > 0 && BELOW.y < 0);
  assert.ok(handDown(10.4) === 0 && Math.abs(handDown(9.8) - STEP.rise) < 1e-9, 'on the landing his hands lie on the floor');
  for (const pool of Object.values(POOLS)) for (const id of pool) assert.ok(text.lines[id], `subtitle of ${id}`);
  for (const id of ['A01', 'A11', 'A16', 'A17']) assert.ok(text.lines[id]);
});
