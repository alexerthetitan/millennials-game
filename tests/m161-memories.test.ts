// M-161: what they chose early comes back once after 16 °C: the hiding place, the one they named, the blanket and the song.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ECHO, Memories, REMEMBERS } from '../server/memories.ts';
import { Room } from '../server/room.ts';
import type { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { WAYS } from '../shared/haunt.ts';
import { CURTAIN_TORN, landmarks, roomAt, type Point, type RoomId } from '../shared/level/apartment.ts';
import { standSpot } from '../shared/level/motion.ts';

type Session = { character: string; pose: Point & { yaw: number }; hidden?: string; socket: string | null };
type Inside = { sessions: Map<string, Session>; round: ThermalRound; closed: string[]; fallen: string[]; red: { thermostat: string }; memories: Memories; moments: { note(now: number, by: string): void };
  scares: { on: boolean }; bed?: unknown;
  sebi: { state: string; haunt?: { when: { due: number; soonest: number; rest: number }; sign?: object }; check?: { spot: string }; huntRoom?: RoomId; target: string | null; follow(ticks?: number): void; sweep?: { rooms: RoomId[] } } };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** After 16 °C, he is out of the flat; three players, far from his room. */
function setup(tell: (it: Memories) => void = () => {}, seed = 7) {
  const random = Math.random;
  Math.random = seeded(seed);
  const room = new Room('MEMO'), names = ['alex', 'rada', 'klax'], inside = room as unknown as Inside;
  // (M-182: the rules without the story; with it he hardly comes by at all.)
  room.story = [];
  names.forEach((c, i) => { room.join('p' + i, 'MEMO'); room.pick('p' + i, c); });
  room.start();
  inside.scares.on = false;
  const session = (c: string) => [...inside.sessions.values()].find((s) => s.character === c)!;
  const put = (c: string, at: Point) => { session(c).pose = { x: at.x, z: at.z, yaw: 0 }; };
  let seq = 0;
  const tick = (n = 1) => { while (n--) { names.forEach((c, i) => { room.input('p' + i, { x: 0, z: 0, yaw: session(c).pose.yaw, seq: ++seq, breath: !!session(c).hidden }); }); room.tick(); } };
  tell(inside.memories);
  names.forEach((c) => put(c, landmarks.patrol.kitchen));
  inside.round.temperature = ACTS.horror;
  for (let n = 0; n < 180 * HZ && !(inside.sebi.haunt && inside.sebi.state === 'Stairs'); n++) tick();
  assert.equal(inside.sebi.state, 'Stairs', 'he is out');
  /** His next visit begins: the rooms are as they are when he is in. */
  const comes = () => {
    Object.assign(inside.sebi.haunt!.when, { due: 0, soonest: 0, rest: 0 });
    for (let n = 0; n < 60 * HZ && inside.sebi.state === 'Stairs'; n++) tick();
    return { spot: inside.sebi.check?.spot, room: inside.sebi.huntRoom };
  };
  return { room, inside, session, put, tick, comes, done: () => { Math.random = random; } };
}
const chase = (way: 0 | 1) => (it: Memories) => it.after({ id: 'redDoor', chose: way });

test('the choice is read from the chase itself', () => {
  const it = new Memories();
  it.after({ id: 'redDoor', chose: 1 });
  assert.equal(it.spot, 'sebiBed');
  it.after({ id: 'redDoor', chose: 0 });
  assert.equal(it.spot, 'sebiCurtain');
  const none = new Memories();
  none.after({ id: 'redDoor' });
  none.after({ id: 'fridge', chose: 0 });
  assert.equal(none.spot, undefined);
});

test('first visit: straight to the bed or the curtain, once; torn down: into the room', () => {
  for (const [way, spot] of [[1, 'sebiBed'], [0, 'sebiCurtain']] as const) {
    const s = setup(chase(way));
    try {
      assert.equal(s.comes().spot, spot);
      assert.equal(s.inside.memories.spot, undefined, 'once');
    } finally { s.done(); }
  }
  const s = setup(chase(0));
  try {
    s.inside.closed = [...s.inside.closed, CURTAIN_TORN];
    s.inside.fallen.push(CURTAIN_TORN);
    assert.deepEqual(s.comes(), { spot: undefined, room: 'sebi' });
  } finally { s.done(); }
});

test('the one they named: first into their room, unless hidden; nothing said, nothing changes', () => {
  // (Named once he is out: at the power cut they all stand before him, and he would have gone for Klax there and then.)
  const s = setup();
  try {
    s.inside.memories.named('klax');
    s.put('klax', landmarks.patrol.gaming);
    assert.equal(s.comes().room, 'gaming');
    assert.equal(s.inside.memories.person, undefined);
  } finally { s.done(); }
  const h = setup(), plain = setup();
  try {
    h.inside.memories.named('klax');
    for (const it of [h, plain]) { Math.random = seeded(3); it.put('klax', standSpot('gamingWardrobe', landmarks.patrol.gaming)); it.room.hide('p2', 'gamingWardrobe'); assert.equal(it.session('klax').hidden, 'gamingWardrobe'); }
    Math.random = seeded(5);
    const a = h.comes();
    Math.random = seeded(5);
    assert.deepEqual(a, plain.comes(), 'as without a vote');
    assert.equal(h.inside.memories.person, 'klax', 'it still waits');
  } finally { plain.done(); h.done(); }
});

test('both: the place on the way in, then the person', () => {
  const s = setup(chase(1));
  try {
    s.inside.memories.named('klax');
    // (Not in the gaming room: the bookcase's chase would begin there.)
    s.put('klax', landmarks.patrol.living);
    assert.equal(s.comes().spot, 'sebiBed');
    assert.equal(s.inside.memories.person, 'klax');
    for (let n = 0; n < 40 * HZ && s.inside.memories.person; n++) { for (const c of ['alex', 'rada']) s.put(c, landmarks.patrol.kitchen); s.put('klax', landmarks.patrol.living); s.tick(); }
    assert.equal(s.inside.memories.person, undefined);
    assert.ok(s.inside.sebi.huntRoom === 'living' || s.inside.sebi.target === 'klax');
  } finally { s.done(); }
});

test('each can be switched off, and a checkpoint keeps or gives back', () => {
  const off = new Memories({ spot: false, person: false, blanket: false, echo: false });
  off.chose('redDoor', 'bed'); off.chose('bill', 'blanket'); off.chose('bath', 'sing'); off.named('rada');
  assert.deepEqual([off.spot, off.person, off.covered, off.listens(999, true)], [undefined, undefined, false, false]);
  assert.ok(Object.values(REMEMBERS).every(Boolean));
  const it = new Memories(), before = it.keep();
  it.chose('redDoor', 'bed');
  const chosen = it.keep();
  it.use('spot');
  const used = it.keep();
  it.back(used, false);
  assert.equal(it.spot, undefined, 'after it: once is once');
  it.back(chosen, false);
  assert.equal(it.spot, 'sebiBed', 'before it came back');
  it.back(used, true);
  assert.equal(it.spot, 'sebiBed', 'from the power cut');
  it.back(before, false);
  assert.equal(it.spot, undefined, 'before the choice');
});

test('COVER IT: their blanket in the red room; SIT ON IT or no chase: the plain one', () => {
  for (const [word, there] of [['blanket', true], ['sit', undefined], [undefined, undefined]] as const) {
    const s = setup((it) => { if (word) it.chose('bill', word); });
    try {
      s.inside.bed = { view: () => ({ hits: 0, knocks: 0, searched: [], bed: { who: 'alex', t: 0 } }) };
      assert.equal(s.room.snapshot().red?.bed?.blanket, there);
    } finally { s.done(); }
  }
});

test('SING or LIGHTS OFF: once behind the red door, near it, while he is out', () => {
  for (const [word, what, sound] of [['sing', 'song', 'redSong'], ['lights', 'breath', 'omenBreath']] as const) {
    const s = setup((it) => it.chose('bath', word));
    try {
      s.tick(ECHO.apartTicks);
      assert.equal(s.room.snapshot().echo, undefined, 'nobody near the door');
      Object.assign(s.inside.sebi.haunt!.when, { due: Infinity });
      const at = WAYS.red.at, near = { x: at.x, z: at.z };
      let heard: string[] = [], n = 0;
      for (; n < 60 * HZ && !heard.length; n++) {
        const was = s.room.snapshot();
        s.put('rada', roomAt(near) === 'hall' ? near : landmarks.patrol.hall);
        s.tick();
        heard = cues(was, s.room.snapshot()).map((c) => c.name).filter((name) => name === sound);
      }
      assert.deepEqual(heard, [sound]);
      const { echo } = s.room.snapshot();
      assert.equal(echo?.what, what);
      s.tick(ECHO.apartTicks + ECHO.afterTicks);
      assert.equal(s.room.snapshot().echo?.tick, echo?.tick, 'once');
    } finally { s.done(); }
  }
});
