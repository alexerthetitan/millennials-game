// M-118: the first knock behind the door that turns red later, and the pieces on the climb's floors.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dread } from '../server/dread.ts';
import { Room } from '../server/room.ts';
import { routines } from '../server/routines.ts';
import { Sebi as SebiBrain } from '../server/sebi.ts';
import { ACTS, DREAD, FIRST_KNOCK, HZ } from '../shared/constants.ts';
import { cues } from '../shared/cues.ts';
import { doors, mounts, RED, roomAt } from '../shared/level/apartment.ts';
import { MARKS } from '../shared/decor/floors.ts';
import { photoSpots } from '../shared/story/drawings.ts';
import { containerById } from '../shared/level/items.ts';
import { SEARCHED } from '../shared/level/stairs.ts';
import { createPieces, LIE, PIECES, SHEET } from '../shared/story/pieces.ts';
import { voiceCut } from '../shared/strings.ro.ts';
import { BROKEN, LINE_SECONDS } from '../shared/voice-lines.ts';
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
  assert.equal(FIRST_KNOCK, ACTS.unease);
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

test('M-118: in act 2 some jokes break off in a pause of the recording, with a look at the red door', () => {
  const dread = new Dread(), door = doors.find((d) => d.id === RED.door)!.box, at = { x: door.x + door.w / 2, z: door.z + door.d / 2 };
  assert.equal(dread.breaks('D1', 1, 0), undefined, 'act 1: whole');
  assert.equal(dread.breaks('D2', 2, 0), undefined, 'not every line');
  const cut = dread.breaks('D1', 2, 0)!, pose = { x: at.x + 6, z: at.z + 1, yaw: 0 };
  for (const [id, seconds] of Object.entries(BROKEN)) assert.ok(seconds < LINE_SECONDS[id] - .3 && voiceCut[id], id);
  assert.equal(dread.tick(pose, true, 1), false, 'he is still speaking');
  let looked = 0;
  for (let now = Math.round(cut * HZ); dread.tick(pose, true, now); now++) { looked++; if (looked === 20) assert.ok(Math.abs(Math.atan2(-(at.x - pose.x), -(at.z - pose.z)) - pose.yaw) < .1, 'towards it'); }
  assert.equal(looked, DREAD.brokenTicks);
  assert.equal(pose.yaw, 0, 'and on as before');
});

test('M-118: in act 2 he stops at the red door in passing, not every time, and hurries to an open radiator', () => {
  const dread = new Dread(), { box } = doors.find((d) => d.id === RED.door)!, pose = { x: box.x + box.w / 2 + 2, z: box.z + box.d / 2, yaw: 0 };
  assert.equal(roomAt(pose), 'hall');
  let ticks = 0;
  for (let now = 0; now < 30 * HZ; now++) if (dread.tick(pose, true, now)) ticks++;
  assert.ok(ticks >= DREAD.lookTicks && ticks <= 2 * DREAD.lookTicks, `${ticks}`);
  assert.equal(new Dread().tick(pose, false, 0), false, 'busy: no look');
  const speeds = [1, 2].map((act) => { const sebi = new SebiBrain(0) as unknown as { act: number; state: string; lure: unknown; speed: number }; Object.assign(sebi, { act, state: 'Distracted', lure: { kind: 'radiator' } }); return sebi.speed; });
  assert.ok(speeds[1] > speeds[0] * 1.3);
});

test('M-118: the real round: the bill\u2019s joke breaks off and he turns to the red door; what he tells Proprietara stays whole', () => {
  type Inner = { state: string; path: unknown[]; arrived: boolean; stop: number; variant: number; remaining: number; cycle: string; cycleLeft: number; quietUntil: number; alerts: number; pose: { x: number; z: number; yaw: number }; tell(id: string): void; looks: boolean; habitDone: boolean };
  const { room, inside } = round(), sebi = inside.sebi as unknown as Inner;
  const hold = () => { inside.round.temperature = 11; sebi.cycle = 'calm'; sebi.cycleLeft = 1e6; sebi.alerts = 99; };
  hold(); room.tick(); hold(); room.tick();
  const variant = routines.findIndex((r) => r.some((s) => s.activity === 'bill')), stop = routines[variant].findIndex((s) => s.activity === 'bill'), at = routines[variant][stop];
  Object.assign(sebi, { variant, stop, state: 'Routine', path: [], arrived: false, habitDone: false, remaining: 10 * HZ, quietUntil: 0, queued: undefined, talkedAt: -1e9 });
  Object.assign(sebi.pose, { x: at.x, z: at.z });
  hold(); room.tick();
  const said = room.snapshot().sebi!.say!;
  assert.deepEqual([said.id, said.cut], ['L06', BROKEN.L06]);
  const door = doors.find((d) => d.id === RED.door)!.box, to = Math.atan2(-(door.x + door.w / 2 - at.x), -(door.z + door.d / 2 - at.z));
  let looked = 0, nearest = 9;
  for (let i = 0; i < 9 * HZ; i++) { hold(); room.tick(); if (sebi.looks) { looked++; const off = sebi.pose.yaw - to; nearest = Math.min(nearest, Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))); } }
  assert.ok(looked >= DREAD.brokenTicks - 1 && nearest < .1, `${looked} ${nearest}`);
  Object.assign(sebi, { state: 'Visitor', quietUntil: 0 });
  sebi.tell('D5');
  assert.deepEqual([room.snapshot().sebi!.say!.id, room.snapshot().sebi!.say!.cut], ['D5', undefined]);
});

test('M-118: the contracts lie on the drawer that opens, none beside it', () => {
  const { box } = containerById(SEARCHED)!, wide = Math.max(box.w, box.d);
  for (const { along, turn } of LIE) assert.ok(Math.abs(along) + (SHEET.w * Math.cos(turn) + SHEET.h * Math.abs(Math.sin(turn))) / 2 <= wide / 2 + .01, String(along));
});

test('M-118: the man in the drawing is there in the lamp\u2019s red only', () => {
  const ctx: unknown = new Proxy(() => {}, { get: () => ctx, apply: () => ({ width: 1 }), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
  const pieces = createPieces(true), at = (colour: string, open?: boolean) => { pieces.update({ phase: 'playing', stairs: { floor: 1, puzzle: { kind: 'lamp', colour, open } } } as unknown as Snapshot); return pieces.man.visible; };
  assert.deepEqual([at('plain'), at('yellow'), at('blue'), at('red'), at('red', true)], [false, false, false, true, false]);
  pieces.dispose();
});
