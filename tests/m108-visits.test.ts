// M-108: from 16 °C until he tears the thermostat away Sebi is out of the flat and comes for visits: a true sign first, the door says
// which rooms, he finds nobody he has not seen or heard, and he leaves again. Before 16 °C, on the climb and after it nothing of this runs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../server/room.ts';
import type { Sebi } from '../server/sebi.ts';
import { Visits } from '../server/visits.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { REDROOM, ACTS, HAUNT, HZ, ITEMS } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { offCameras, WAYS, type Way } from '../shared/haunt.ts';
import { landmarks, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { spotRoom, standSpot } from '../shared/level/motion.ts';
import { redPoints } from '../shared/level/red.ts';
import type { Snapshot } from '../shared/protocol.ts';

type Session = { character: string; pose: Point & { yaw: number }; hidden?: string };
type Haunt = { when: Pick<Visits, 'why'> & { due: number; where?: RoomId }; sign?: { way: Way; until: number } };
type Him = Omit<Sebi, 'pose'> & { state: string; haunt?: Haunt; sweep?: { rooms: RoomId[] }; pose: Point & { yaw: number }; redAt: number; follow(ticks?: number): void };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; sebi: Him; closed: string[]; dark: string[]; red: { thermostat: string; alarm: boolean };
  noises: ({ kind: string; range?: number; loud?: boolean } & Point)[] };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** 16 °C, the thermostat in the ice, and him out of the flat. Everybody hides and holds their breath. */
function setup(seed = 7, spots = ['gamingWardrobe', 'sebiBed'], characters = ['alex', 'rada']) {
  const random = Math.random;
  Math.random = seeded(seed);
  try {
    const room = new Room('VISI');
    characters.forEach((c, i) => { room.join('p' + i, 'VISI'); room.pick('p' + i, c); });
    room.start();
    const inside = room as unknown as Inside;
    const at = () => room.snapshot(), him = () => at().sebi!;
    const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
    const place = (c: string, p: Point, yaw = 0) => { session(c).hidden = undefined; session(c).pose = { x: p.x, z: p.z, yaw }; };
    const hide = (c: string, spot: string) => { place(c, standSpot(spot, landmarks.patrol[spotRoom.get(spot)!])); room.hide('p' + characters.indexOf(c), spot); assert.equal(session(c).hidden, spot); };
    let seq = 0;
    const tick = () => {
      characters.forEach((c, i) => room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, breath: !!session(c).hidden }));
      room.tick();
    };
    const until = (done: () => boolean, seconds: number) => { let n = 0; while (!done() && n < seconds * HZ) { tick(); n++; } assert.ok(done(), `not within ${seconds} s`); return n; };
    inside.round.temperature = ACTS.horror;
    tick();
    // M-123: without the minute at home before it.
    (inside.round as unknown as { flipTick: number }).flipTick -= REDROOM.homeTicks;
    characters.forEach((c) => place(c, { x: 5.6, z: 2.2 }));
    until(() => !!inside.sebi.haunt, 60);
    const leaving = him();
    until(() => him().away === true, 40);
    characters.forEach((c, i) => hide(c, spots[i]));
    return { room, inside, at, him, session, place, hide, tick, until, leaving };
  } finally { Math.random = random; }
}
const signed = (t: ReturnType<typeof setup>) => t.him().sweep === 'warn';

test('he walks out through the front door, is away 55 to 100 s, and every visit has a sign of 8 to 10 s and ends', () => {
  for (const seed of [3, 11, 29]) {
    const t = setup(seed);
    assert.equal(t.leaving.state, 'Leave');
    for (let n = 0; n < 4; n++) {
      const quiet = t.until(() => signed(t), 110);
      assert.equal(t.him().away, true);
      const { way } = t.him();
      assert.ok(way && t.him().cycle!.phase === 'signs');
      const sign = t.until(() => !t.him().away, 25), away = (quiet + sign) / HZ;
      assert.ok(sign >= HAUNT.signTicks[0] - 2 && sign <= HAUNT.signTicks[1] + 2, `a sign of ${sign / HZ} s`);
      assert.ok(away >= HAUNT.leastTicks[0] / HZ + 7 && away <= HAUNT.awayTicks[1] / HZ + 1, `away for ${away} s`);
      const rooms = [...t.him().heading ? [t.him().heading!] : [], ...t.inside.sebi.sweep!.rooms];
      assert.deepEqual(rooms, [...WAYS[way].rooms]);
      assert.ok(Math.hypot(t.him().x - WAYS[way].at.x, t.him().z - WAYS[way].at.z) < (way === 'front' ? 3.5 : 2), 'he comes in where it was heard: ' + way);
      t.until(() => t.him().away === true, 100);
      assert.equal(t.him().cycle!.phase, 'calm');
    }
  }
});

test('he goes where they are only if something led him there: the same rooms whoever is in them', () => {
  const list = (...spots: string[]) => {
    const t = setup(5, spots);
    t.until(() => signed(t), 110);
    const { way } = t.him();
    t.until(() => !t.him().away, 25);
    return [way, t.him().heading, ...t.inside.sebi.sweep!.rooms];
  };
  assert.deepEqual(list('gamingWardrobe', 'gamingBed'), list('sebiBed', 'sebiCurtain'));
});

test('a noise brings him sooner, by a way that leads past it, and never before the least time', () => {
  for (const seed of [3, 11, 29, 41]) {
    const t = setup(seed), when = t.inside.sebi.haunt!.when, before = when.due, bath = landmarks.patrol.bath;
    t.inside.noises.push({ kind: 'slam', range: 9, ...bath });
    t.tick();
    assert.ok(when.due <= before);
    if (when.due < before) assert.equal(when.where, 'bath');
    const quiet = t.until(() => signed(t), 110);
    assert.ok(quiet >= HAUNT.leastTicks[0] - 2 && quiet <= HAUNT.leastTicks[1] + 2, `${quiet / HZ} s`);
    if (when.why === 'noise') assert.equal(t.him().way, 'pipes');
  }
});

test('on a visit a noise turns him first, then he comes', () => {
  const t = setup(3);
  t.until(() => signed(t), 110);
  t.until(() => t.him().state === 'Hunt', 30);
  // (Not the clothes on the hall's floor.)
  (t.inside.sebi as unknown as { lureFree: number }).lureFree = Infinity;
  const point = landmarks.patrol.hall;
  t.inside.noises.push({ kind: 'slam', loud: true, ...point });
  t.tick();
  const { x, z } = t.him();
  for (let i = 0; i < HAUNT.heedTicks - 3; i++) t.tick();
  assert.ok(Math.hypot(t.him().x - x, t.him().z - z) < .01 && !t.him().moving, 'he stands and listens');
  t.until(() => t.him().state === 'Investigate', 2);
});

test('somebody in the bathroom, hidden or not: he does not come out of the pipes; behind the red door: not through it', () => {
  for (let seed = 1; seed < 12; seed++) {
    const t = setup(seed);
    if (seed % 2) t.place('rada', landmarks.patrol.bath); else { t.place('rada', { x: 5.6, z: 2.2 }); t.hide('rada', 'bathCurtain'); }
    t.place('alex', redPoints.stand);
    t.until(() => signed(t), 110);
    assert.equal(t.him().way, 'front');
  }
});

test('the bathroom is watched as the knocking ends: the front door gets its own sign and he comes that way', () => {
  const t = setup(3);
  (t.inside.sebi.haunt!.when as unknown as { way(): Way }).way = () => 'pipes';
  t.until(() => signed(t), 110);
  t.place('rada', landmarks.patrol.bath);
  t.until(() => t.him().way === 'front', 16);
  const sign = t.until(() => !t.him().away, 15);
  assert.ok(sign >= HAUNT.signTicks[0] - 2, `${sign / HZ} s`);
  assert.ok(t.him().x > 7);
});

test('he looks into the red room only after a sign, too', () => {
  const t = setup(7);
  t.place('alex', redPoints.stand);
  t.tick();
  t.inside.red.alarm = true;
  t.until(() => signed(t), 110);
  t.until(() => !t.him().away, 25);
  t.until(() => t.him().state === 'RedCheck', 5);
});

test('an empty red room forgets the wrong object', () => {
  const t = setup(7);
  t.place('alex', redPoints.stand);
  t.tick();
  t.inside.red.alarm = true;
  t.tick();
  assert.equal(t.inside.red.alarm, true);
  t.place('alex', { x: 5.6, z: 2.2 });
  t.tick(); t.tick();
  assert.equal(t.inside.red.alarm, false);
});

test('a hot radiator off his way does not call him there', () => {
  for (const seed of [2, 5, 9]) {
    const t = setup(seed), sebi = t.inside.sebi as unknown as { haunt: { when: { way(): Way } }; lure?: { kind: string } };
    const lure = { kind: 'radiator', id: 'gaming', ...landmarks.patrol.gaming, since: -1e6 };
    (t.room as unknown as { lures(): unknown[] }).lures = () => [lure];
    sebi.haunt.when.way = () => 'pipes';
    t.until(() => !t.him().away, 130);
    t.until(() => { assert.equal(sebi.lure, undefined); return t.him().away === true; }, 100);
    sebi.haunt.when.way = () => 'front';
    t.until(() => t.him().lure?.id === 'gaming', 200);
  }
});

test('oil under him in a chase: he falls and has lost them', () => {
  const t = setup(3), sebi = t.inside.sebi as unknown as { startChase(p: unknown): void; stun: Sebi['stun'] };
  t.until(() => signed(t), 110);
  t.until(() => t.him().state === 'Hunt', 30);
  sebi.startChase({ character: 'rada', x: t.him().x, z: t.him().z });
  assert.equal(t.him().state, 'EjectPlayer');
  assert.ok(sebi.stun(ITEMS.slipTicks, 'slip'));
  assert.equal(t.him().target, null);
  t.until(() => !t.him().slip, ITEMS.slipTicks / HZ + 1);
  t.tick();
  assert.notEqual(t.him().state, 'EjectPlayer');
  t.until(() => t.him().away === true, 100);
});

test('it is over when the climb begins', () => {
  const t = setup(7);
  t.until(() => signed(t), 110);
  t.inside.sebi.follow();
  t.tick();
  assert.equal(t.inside.sebi.haunt, undefined);
  assert.equal(t.him().way, undefined);
  assert.equal(t.him().cycle!.phase, 'calm');
});

test('the sign is heard from its door; the cameras keep him on a visit until he runs after somebody', () => {
  const t = setup(3);
  const heard = new Map<string, Point>();
  let last: Snapshot = t.at();
  t.until(() => { const now = t.at(); for (const cue of cues(last, now, 'rada')) if (cue.spot && now.sebi?.way && now.sebi.away) heard.set(cue.name, cue.spot); last = now; return !!now.sebi && !now.sebi.away; }, 130);
  const { way } = t.him(), names = { front: ['footstep', 'lockRattle'], red: ['redDoorCreak'], pipes: ['radiatorKnock'] }[way!];
  for (const name of names) assert.deepEqual({ x: heard.get(name)?.x, z: heard.get(name)?.z }, WAYS[way!].at, name);
  assert.equal(offCameras(t.him()), false);
  assert.equal(offCameras({ cycle: { phase: 'hunt', left: 3 }, way, state: 'EjectPlayer' }), true);
  assert.equal(offCameras({ cycle: { phase: 'hunt', left: 3 }, state: 'Hunt' }), true);
});

test('his ways stay on the plan', () => {
  for (const way of Object.values(WAYS)) for (const id of way.rooms) assert.equal(roomAt(landmarks.patrol[id]), id);
});
