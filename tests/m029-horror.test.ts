import assert from 'node:assert/strict';
import test from 'node:test';
import { Director, watched, type Stage } from '../server/horror.ts';
import { Room } from '../server/room.ts';
import { HORROR, HZ } from '../shared/constants.ts';
import type { Player } from '../shared/protocol.ts';
import { DOOR_ROOMS, doors, landmarks, roomAt } from '../shared/level/apartment.ts';

// M-029 step 1: the flat changes in the horror act where nobody is looking.
const P = landmarks.patrol;

function stage(extra: Partial<Stage> = {}) {
  const done: string[] = [];
  const s: Stage = {
    now: 0, act: 3, hunting: false, eyes: [], closed: [], stuck: [], tvOn: false, clothesInHall: false,
    pile: P.hall, tvAt: P.living,
    open: (door) => done.push('door:' + door), clothes: () => done.push('clothes'), tv: () => done.push('tv'),
    ...extra,
  };
  return { s, done };
}

test('watched: standing in the room, or looking into it from the hall; not with the back to it', () => {
  assert.ok(watched('living', [{ ...P.living, yaw: 0 }], []));
  // From the hall just outside the living-room door, facing north (yaw 0 looks toward -z) into the living room.
  const leaf = doors.find((d) => d.id === 'living')!.box;
  const door = { x: leaf.x + leaf.w / 2, z: leaf.z + leaf.d + .4 };
  assert.equal(roomAt(door), 'hall');
  const inside = { x: door.x, z: leaf.z - .5 };
  assert.ok(watched('living', [{ ...door, yaw: 0 }], [], inside), 'looking in through the open door');
  assert.equal(watched('living', [{ ...door, yaw: Math.PI }], [], inside), false, 'back to it');
  assert.equal(watched('living', [{ ...door, yaw: 0 }], ['living'], inside), false, 'the door is shut');
});

test('director: only in act 3, never in a hunt, one change every 40–60 s, only where nobody looks', () => {
  const d = new Director(() => 0);
  d.reset(0);
  const first = HORROR.changeTicks[0];
  // Act 2: nothing, and the clock waits for act 3.
  const two = stage({ act: 2, now: first });
  assert.equal(d.tick(two.s), undefined);
  const early = stage({ now: first });
  assert.equal(d.tick(early.s), undefined, 'the gap starts again at the flip');
  const hunt = stage({ now: 2 * first, hunting: true });
  assert.equal(d.tick(hunt.s), undefined, 'never during a hunt');
  // Everyone in the living room: the TV (living) is not an option; the hall's clothes are (nobody looks there).
  const eyes = [{ ...P.living, yaw: 0 }];
  // Not in the 10 s after a hunt either (players come out of hiding then).
  assert.equal(d.tick(stage({ now: 2 * first + 10 * HZ - 1, eyes, closed: ['bath'] }).s), undefined, 'not right after a hunt');
  const busy = stage({ now: 2 * first + 10 * HZ, eyes, closed: ['bath'] });
  const change = d.tick(busy.s)!;
  assert.ok(change, 'a change');
  assert.notEqual(change.room, 'living');
  assert.equal(busy.done.length, 1);
  assert.equal(d.tick(stage({ now: 2 * first + 10 * HZ + 1 }).s), undefined, 'one at a time: the next is 40–60 s later');
  // Every room watched: nothing to do, try again in a second.
  const all = (Object.keys(P) as (keyof typeof P)[]).map((room) => ({ ...P[room], yaw: 0 }));
  const later = 2 * first + 10 * HZ + HORROR.changeTicks[1] + 1;
  assert.equal(d.tick(stage({ now: later, eyes: all, closed: ['bath'] }).s), undefined);
  assert.ok(d.tick(stage({ now: later + HZ }).s), 'tries again a second later');
});

test('director: a stuck door (the barricade, the red door) is never opened; a door needs both sides unseen', () => {
  const d = new Director(() => 0);
  d.reset(0);
  const eyes = [{ ...P.kitchen, yaw: 0 }];
  const { s, done } = stage({ now: HORROR.changeTicks[1], eyes, closed: ['gaming', 'andrei', 'kitchen'], stuck: ['gaming'],
    tvOn: true, clothesInHall: true });
  d.tick(s);
  // Only the red door (andrei, act 3), the barricaded gaming door and the kitchen door (watched): nothing.
  assert.deepEqual(done, []);
});

test('Room: in act 3 the director changes the flat (a door, the clothes or the TV) where nobody is', () => {
  const room = new Room('HORR', undefined, { ejects: true, freeTalk: true });
  room.join('s0', 'HORR');
  room.pick('s0', 'alex');
  assert.equal(room.start().ok, true);
  const inside = room as unknown as { round: { act: number }; director: Director; sessions: Map<string, { pose: { x: number; z: number; yaw: number } }> };
  inside.round.act = 3;
  [...inside.sessions.values()][0].pose = { ...P.bath2, yaw: Math.PI };
  // His rhythm held in the calm (no hunt), so only the director acts on the flat.
  (inside as unknown as { sebi: { cycleLeft: number } }).sebi.cycleLeft = 1e6;
  // The forced act 3 has no flip behind it (the round would end long before 60 s): the first change is due now.
  (inside.director as unknown as { nextAt: number }).nextAt = 5;
  for (let i = 0; i < 2 * HZ && !inside.director.log.length; i++) room.tick();
  const [change] = inside.director.log;
  assert.ok(change, 'a change within 60 s');
  // A door change names the door; the rooms on its two sides must both be free of the player.
  const sides = change.kind === 'door' ? DOOR_ROOMS.get(change.id!) ?? [] : [change.room];
  assert.ok(!sides.includes('bath2'), JSON.stringify(change));
});

test('fake voice: act 3 only, from the empty room nearest a player (not his), at most once per 90 s', async () => {
  const { Sebi } = await import('../server/sebi.ts');
  const { ThermalRound } = await import('../server/thermal.ts');
  const { world } = await import('./places.ts');
  const round = new ThermalRound();
  const sebi = new Sebi(0, { random: () => 0 });
  const alex = { character: 'alex', connected: true, ...P.bath2, yaw: 0 } as Player;
  const w = world({ round, closed: [], dark: [], players: [alex] });
  const inner = sebi as unknown as { fake(w: unknown): void; act: number; pose: { x: number; z: number; yaw: number }; quietUntil: number };
  inner.pose = { ...P.living, yaw: 0 };
  inner.fake(w);
  assert.equal(sebi.snapshot().say, undefined, 'act 1: no');
  Object.assign(round, { act: 3, elapsed: 10 });
  inner.act = 3;
  inner.fake(w);
  const say = sebi.snapshot().say!;
  assert.ok(say?.from, 'a line said from elsewhere');
  const room = roomAt(say.from!);
  assert.notEqual(room, 'living', 'not his room');
  assert.notEqual(room, 'bath2', "not the player's room");
  const nearest = (Object.keys(P) as (keyof typeof P)[]).filter((r) => r !== 'living' && r !== 'bath2' && r !== 'andrei')
    .sort((a, b) => Math.hypot(P[a].x - alex.x, P[a].z - alex.z) - Math.hypot(P[b].x - alex.x, P[b].z - alex.z))[0];
  assert.equal(room, nearest, 'the empty room nearest the player');
  // Again 60 s later: no. 91 s later: yes.
  inner.quietUntil = 0;
  Object.assign(round, { elapsed: 10 + 60 * HZ });
  inner.fake(w);
  assert.equal(sebi.snapshot().say!.n, say.n);
  Object.assign(round, { elapsed: 10 + 91 * HZ });
  inner.fake(w);
  assert.ok(sebi.snapshot().say!.n > say.n);
  // His own next line comes from him again.
  (sebi as unknown as { say(id: string, now: number, gap: number, kind: string): boolean }).say('L01', 10 + 200 * HZ, 0, 'urgent');
  assert.equal(sebi.snapshot().say!.from, undefined);
});

test('director: a shut door in front of a player is not opened (its own leaf does not hide it, review M-029)', () => {
  const d = new Director(() => 0);
  d.reset(0);
  // In bath2's doorway, facing the shut gaming door 0.9 m away (the reviewer's probe).
  const { s, done } = stage({ now: HORROR.changeTicks[1], eyes: [{ x: 5.75, z: 10.5, yaw: 1.18 }], closed: ['gaming'], tvOn: true, clothesInHall: true });
  d.tick(s);
  assert.deepEqual(done, []);
});

test('Sebi on the ceiling: act 3, the calm ends with him up in a room with a player, facing its camera, X1, the zoom, then the hunt there', async () => {
  const { Sebi } = await import('../server/sebi.ts');
  const { ThermalRound } = await import('../server/thermal.ts');
  const { world } = await import('./places.ts');
  const { feeds } = await import('../shared/level/cameras.ts');
  const round = new ThermalRound();
  Object.assign(round, { act: 3 });
  const sebi = new Sebi(0, { random: () => 0 });
  const rada = { character: 'rada', connected: true, ...P.living, yaw: 0 } as Player;
  const w = world({ round, closed: [], dark: [], players: [rada] });
  const inner = sebi as unknown as { act: number; cycle: string; cycleLeft: number; state: string; pose: { x: number; z: number; yaw: number }; path: unknown[] };
  Object.assign(inner, { act: 3, cycle: 'calm', cycleLeft: 1, state: 'Hunt', path: [], pose: { ...P.hall, yaw: 0 } });
  const said: string[] = [];
  let zoomTicks = 0, up = 0, first: { room: string } | undefined, yawAtStart: number | undefined;
  for (let i = 0; i < 60 * HZ && sebi.ceilings < 2; i++) {
    round.tick();
    sebi.tick(w);
    const snap = sebi.snapshot();
    if (snap.say && !said.includes(snap.say.id)) said.push(snap.say.id);
    if (snap.ceiling) { up++; first ??= snap.ceiling; yawAtStart ??= snap.yaw; if (snap.ceiling.zoom) zoomTicks++; }
    else if (first) break;
  }
  assert.equal(sebi.ceilings, 1);
  assert.ok(first, 'he went up');
  assert.equal(first!.room, 'living', 'the room with a player in it');
  assert.ok(said.includes('X1'), said.join());
  assert.ok(zoomTicks >= 2 * HZ && zoomTicks <= 3.5 * HZ, 'the TV zoom lasts 2–3.5 s: ' + zoomTicks / HZ);
  // Turned from his back to the lens.
  const lens = feeds.find((f) => f.id === 'living')!;
  const s = sebi.snapshot();
  const facing = Math.atan2(-(lens.x - s.x), -(lens.z - s.z));
  const off = Math.abs(Math.atan2(Math.sin(s.yaw - facing), Math.cos(s.yaw - facing)));
  assert.ok(off < .05, 'facing the camera at the end: ' + off);
  assert.ok(Math.abs(Math.atan2(Math.sin(yawAtStart! - facing), Math.cos(yawAtStart! - facing))) > 3, 'back to it at the start');
  // Down: the hunt, from the living room.
  assert.equal(s.cycle?.phase, 'hunt');
  assert.equal(s.state, 'Hunt');
  assert.equal(s.heading, 'living');
});

test('horror talk: the talk budget is halved (40 s vs 20 s) and a pool takes its short lines first', async () => {
  const { Pool } = await import('../server/sebi.ts');
  const { TALK } = await import('../shared/constants.ts');
  const { LINE_SECONDS } = await import('../shared/voice-lines.ts');
  assert.equal(TALK.horrorGapTicks, 2 * TALK.gapTicks);
  const pool = new Pool(['X2', 'H1', 'H2', 'H4'], () => .99);
  const short = (id: string) => LINE_SECONDS[id] <= TALK.horrorShort;
  const first = [pool.draw(() => true, short), pool.draw(() => true, short)];
  assert.ok(first.every((id) => short(id!)), first.join());
  // Only long ones left in the bag: they are still said.
  assert.ok(pool.draw(() => true, short));
});

test('director: nothing changes in the room Sebi stands in, nor while he is on a ceiling', () => {
  const d = new Director(() => 0);
  d.reset(0);
  const now = HORROR.changeTicks[1] + 1;
  // Nobody looks anywhere; only the TV (living) and the hall's clothes are on offer.
  assert.equal(d.tick(stage({ now, hunting: true }).s), undefined, 'not while aloft (the Room passes it as hunting)');
  // The clothes are already out: the living-room TV is the one option, and he stands in the living room.
  assert.equal(d.tick(stage({ now: now + 10 * HZ, sebiRoom: 'living', clothesInHall: true }).s), undefined, 'not next to him');
  assert.equal(d.tick(stage({ now: now + 11 * HZ, sebiRoom: 'kitchen', clothesInHall: true }).s)?.kind, 'tv', 'once he is elsewhere');
});
