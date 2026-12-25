// M-118: the first knock behind the door that turns red later, and the pieces on the climb's floors.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.ts';
import { ACTS, FIRST_KNOCK } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { doors, mounts, RED, roomAt } from '../shared/level/apartment.ts';
import { MARKS } from '../shared/decor/floors.ts';
import { photoSpots } from '../shared/story/drawings.ts';
import { PIECES } from '../shared/story/pieces.ts';
import type { Snapshot } from '../shared/protocol.ts';

function round() {
  const room = new Room('TEST', Date.now, { flow: false, ejects: false });
  room.join('a', 'TEST'); room.pick('a', 'alex');
  assert.ok(room.start().ok);
  return { room, inside: room as unknown as { round: { temperature: number }; sessions: Map<string, { pose: { x: number; z: number; yaw: number } }>; knocking(): void; firstKnock?: number; sebi: object; scares: { quiet(now: number): boolean } } };
}
/** The moment is his own business (sebi.ts): here he is calm and elsewhere. */
const calm = (inside: ReturnType<typeof round>['inside']) => {
  for (const [name, value] of Object.entries({ hunting: false, talking: false, lecture: undefined, room: 'sebi' })) Object.defineProperty(inside.sebi, name, { get: () => value, configurable: true });
  inside.scares.quiet = () => false;
};

test('M-118: it knocks once a round, from 7 degrees on, and not while somebody is in that room', () => {
  assert.ok(FIRST_KNOCK < ACTS.unease);
  const { room, inside } = round();
  calm(inside);
  inside.round.temperature = FIRST_KNOCK - .1; inside.knocking();
  assert.equal(room.snapshot().firstKnock, undefined, 'too cold');
  inside.round.temperature = FIRST_KNOCK;
  const [alex] = inside.sessions.values(), before = { ...alex.pose }, { box } = mounts[RED.door];
  alex.pose = { x: box.x - .6, z: box.z, yaw: 0 };
  assert.equal(roomAt(alex.pose), RED.door);
  inside.knocking();
  assert.equal(room.snapshot().firstKnock, undefined, 'somebody in there would see that nobody knocks');
  alex.pose = before; inside.knocking();
  const first = room.snapshot().firstKnock;
  assert.notEqual(first, undefined);
  room.tick(); inside.knocking();
  assert.equal(room.snapshot().firstKnock, first, 'once');
});

test('M-118: the game itself knocks, and again in the next round', () => {
  const { room, inside } = round();
  const knocks = () => {
    calm(inside);
    assert.equal(room.snapshot().firstKnock, undefined, 'a new round has not knocked yet');
    for (let i = 0; i < 5 && room.snapshot().firstKnock === undefined; i++) { inside.round.temperature = FIRST_KNOCK + .5; room.tick(); }
    assert.notEqual(room.snapshot().firstKnock, undefined);
  };
  knocks();
  (room as unknown as { phase: string }).phase = 'lost';
  assert.ok(room.start().ok);
  knocks();
});

test('M-118: every player hears the knock from that door, dull, wherever they are; the TV has it even', () => {
  const { room } = round(), before = room.snapshot() as Snapshot, now = { ...before, tick: before.tick + 1, firstKnock: before.tick + 1 } as Snapshot;
  const [mine] = cues(before, now, 'alex').filter((c) => c.name === 'wallKnock'), door = doors.find((d) => d.id === RED.door)!.box;
  assert.ok(mine.volume >= .4 && mine.spot?.dull && Math.hypot(mine.spot.x - door.x, mine.spot.z - door.z) < 1);
  assert.equal(cues(before, now).find((c) => c.name === 'wallKnock')?.spot, undefined);
  assert.equal(cues(now, { ...now, tick: now.tick + 1 }, 'alex').filter((c) => c.name === 'wallKnock').length, 0);
});

test('M-118: what hangs on the hall’s wall is in the hall, and no stain of floor 3 lies over the thermostat', () => {
  for (const { x, z, normal } of Object.values(PIECES)) assert.equal(roomAt({ x: x + normal.x * .3, z }), 'hall');
  const { x, y, z, w } = PIECES.thermostat;
  for (const m of MARKS()) if (m.room === 'hall' && Math.abs(m.at[0] - x) < .1) assert.ok(Math.hypot(m.at[1] - y, m.at[2] - z) > w / 2 + .13, m.id);
});

test('M-118: one to four photographs fit on a contract', () => {
  for (const n of [1, 2, 3, 4]) for (const { x, y, w, h } of photoSpots(n)) assert.ok(x > 12 && x + w < 408 && y > 80 && y + h < 460, `${n}`);
});
