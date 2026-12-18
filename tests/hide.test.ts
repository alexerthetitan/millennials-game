import assert from 'node:assert/strict';
import test from 'node:test';
import { sees } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { HIDE, HZ } from '../shared/constants.ts';
import { OUTLINE, outlineState, targetBounds } from '../shared/highlight.ts';
import { furniture, roomAt } from '../shared/level/apartment.ts';
import { blocked, canHide, distanceTo, hideSpots, targetInView } from '../shared/level/motion.ts';

type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; sebi: { pose: Pose } };

// Next to Andrei's bed (x 6.12–7.04), looking west and down at the mattress.
const byAndreiBed = { x: 7.3, z: 10.0, yaw: Math.PI / 2 };
const down = -.9;

function round() {
  const room = new Room('ABCD');
  room.join('a', 'ABCD'); room.pick('a', 'alex');
  room.join('b', 'ABCD'); room.pick('b', 'rada');
  room.start();
  const inside = room as unknown as Inside;
  const place = (character: string, pose: Partial<Pose>) => {
    for (const s of inside.sessions.values()) if (s.character === character) s.pose = { ...s.pose, ...pose };
  };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  return { room, inside, place, seat, sebi: () => room.snapshot().sebi! };
}

test('the three beds and two wardrobes are hiding spots, outlined yellow over the whole piece', () => {
  assert.deepEqual(hideSpots.map((s) => s.id).sort(),
    ['andreiBed', 'andreiWardrobe', 'doubleBed', 'maricaBed', 'maricaWardrobe']);
  const target = targetInView(byAndreiBed, byAndreiBed.yaw, down);
  assert.deepEqual(target && [target.kind, target.id], ['hide', 'andreiBed']);
  assert.equal(outlineState('hide', 'andreiBed', { heating: true, dark: ['andrei'] }), 'neutral');
  assert.equal(OUTLINE.neutral, '#ffd21f');
  const bed = furniture.find((p) => p.id === 'andreiBed')!;
  assert.deepEqual(targetBounds('hide', 'andreiBed'), { x: bed.box.x, z: bed.box.z, w: bed.box.w, d: bed.box.d, y: 0, h: bed.height });
  assert.equal(targetInView(byAndreiBed, -Math.PI / 2, down)?.id, 'andreiWardrobe', 'turned around, the wardrobe behind you instead');
  assert.equal(targetInView({ ...byAndreiBed, x: 7.04 + HIDE.reach + .1 }, byAndreiBed.yaw, down), undefined, 'not from across the room');
  // Every spot is reachable from somewhere a player can actually stand.
  for (const spot of hideSpots) {
    let reachable = false;
    for (let x = spot.box.x - 1; x <= spot.box.x + spot.box.w + 1 && !reachable; x += .1) {
      for (let z = spot.box.z - 1; z <= spot.box.z + spot.box.d + 1 && !reachable; z += .1) {
        const at = { x, z };
        if (blocked(at, []) || distanceTo(at, spot.box) > HIDE.reach) continue;
        for (let yaw = -Math.PI; yaw < Math.PI && !reachable; yaw += Math.PI / 16) {
          for (const pitch of [0, -.5, -.9]) if (targetInView(at, yaw, pitch)?.id === spot.id) reachable = true;
        }
      }
    }
    assert.ok(reachable, spot.id);
  }
});

test('USE hides you, you cannot move or use anything, and USE again brings you out where you were', () => {
  const { room, inside, place, seat } = round();
  place('alex', byAndreiBed);
  room.use('a', { kind: 'door', yaw: byAndreiBed.yaw, pitch: down });
  assert.equal(seat('alex').hidden, undefined, 'the request must name the right kind');
  room.use('a', { kind: 'hide', yaw: byAndreiBed.yaw, pitch: down });
  assert.equal(seat('alex').hidden, 'andreiBed');
  room.input('a', { x: 1, z: 0, yaw: 0, seq: 10 });
  room.tick();
  assert.deepEqual([seat('alex').x, seat('alex').z], [byAndreiBed.x, byAndreiBed.z]);
  room.interact('a', 'door');
  assert.deepEqual(room.snapshot().closed, [], 'no pranks from under the bed');
  room.use('a', { kind: 'hide', yaw: 0, pitch: 1 });
  assert.equal(seat('alex').hidden, undefined, 'coming out works whatever you look at');
  assert.deepEqual([seat('alex').x, seat('alex').z], [byAndreiBed.x, byAndreiBed.z]);
  room.input('a', { x: -1, z: 0, yaw: 0, seq: 11 });
  room.tick();
  assert.ok(seat('alex').x < byAndreiBed.x, 'walks again');
  // Out of reach and junk ids are refused; a new round starts everyone out of hiding.
  room.hide('a', 'maricaWardrobe');
  room.hide('a', 'couch');
  assert.equal(seat('alex').hidden, undefined);
  place('alex', byAndreiBed);
  room.hide('a', 'andreiBed');
  assert.equal(seat('alex').hidden, 'andreiBed');
  void inside;
});

test('a hidden player is never seen, even in his cone: 200 checks where he would have seen them', () => {
  const { room, inside, place, seat, sebi } = round();
  const spots = [
    { pose: byAndreiBed, spot: 'andreiBed' },
    { pose: { x: 3.4, z: 9.5, yaw: 0 }, spot: 'doubleBed' },
    { pose: { x: 10.7, z: 9.6, yaw: 0 }, spot: 'maricaBed' },
  ];
  let random = 11;
  const next = () => (random = (random * 16807) % 2147483647) / 2147483647;
  let checks = 0, tries = 0;
  for (const { pose, spot } of spots) {
    place('alex', pose);
    assert.ok(room.snapshot().players.length, spot);
    room.hide('a', null);
    room.hide('a', spot);
    assert.equal(seat('alex').hidden, spot, spot);
    const goal = checks + 200 / spots.length;
    while (checks < Math.min(200, Math.ceil(goal)) && tries++ < 200_000) {
      const angle = next() * Math.PI * 2, distance = .8 + next() * 3;
      const at = { x: pose.x + Math.sin(angle) * distance, z: pose.z + Math.cos(angle) * distance };
      if (blocked(at, []) || roomAt(at) !== roomAt(pose)) continue;
      const yaw = Math.atan2(-(pose.x - at.x), -(pose.z - at.z));
      if (!sees({ ...at, yaw }, pose, [], [])) continue;
      inside.sebi.pose = { ...at, yaw };
      room.tick();
      // A standing Sebi snaps to his stop's heading during the tick: only count checks where the pose he
      // actually looked from would have seen the same player standing there unhidden.
      const after = sebi();
      if (!sees({ x: after.x, z: after.z, yaw: after.yaw }, pose, room.snapshot().closed, room.snapshot().dark)) continue;
      assert.equal(after.seen.includes('alex'), false, `seen in ${spot} from ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
      assert.equal(sebi().target, null);
      checks++;
    }
  }
  assert.equal(checks, 200);
});

test('a player Sebi is chasing in his room escapes by hiding under his bed', () => {
  const { room, inside, place, seat, sebi } = round();
  place('alex', { x: 2.0, z: 8.75 });
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  assert.equal(sebi().target, 'alex');
  // Alex dives under the double bed before Sebi reaches them.
  place('alex', { x: 2.0, z: 8.75 });
  room.hide('a', 'doubleBed');
  assert.equal(seat('alex').hidden, 'doubleBed');
  for (let i = 0; i < 4 * HZ; i++) room.tick();
  assert.notEqual(sebi().state, 'EjectPlayer');
  assert.equal(sebi().ejections, 0);
  assert.equal(seat('alex').held, undefined);
  void inside;
});

test('you cannot hide while Sebi holds you by the ear or lectures you', () => {
  const { room, place, seat, sebi } = round();
  place('alex', { x: 2.0, z: 8.75 });
  for (let i = 0; i < 4 * HZ && seat('alex').held !== 'ear'; i++) room.tick();
  assert.equal(seat('alex').held, 'ear');
  room.hide('a', 'doubleBed');
  room.use('a', { kind: 'hide', yaw: Math.PI, pitch: down });
  assert.equal(seat('alex').hidden, undefined);
  assert.equal(sebi().state, 'EjectPlayer');
});

test('other players and the TV world never draw a hidden player', async () => {
  const source = await import('node:fs').then((fs) => fs.readFileSync('shared/world.ts', 'utf8'));
  assert.match(source, /group\.visible = !!player\?\.connected && id !== me && !player\.hidden/);
});

test('no hiding through a wall: the back-to-back wardrobes only from their own room', () => {
  // Found by the M-006 reviewer: both spots were within reach of the wardrobe on the other side of the wall.
  const inMarica = { x: 9.37, z: 8.46 }, inAndrei = { x: 8.47, z: 8.76 };
  assert.equal(roomAt(inMarica), 'marica');
  assert.equal(roomAt(inAndrei), 'andrei');
  for (const [at, other] of [[inMarica, 'andreiWardrobe'], [inAndrei, 'maricaWardrobe']] as const) {
    assert.equal(canHide(at, other), false, other);
    for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 32) {
      for (const pitch of [0, -.4, -.8]) assert.notEqual(targetInView(at, yaw, pitch)?.id, other, `${other} at yaw ${yaw.toFixed(2)}`);
    }
  }
  const { room, place, seat } = round();
  place('alex', inMarica);
  room.hide('a', 'andreiWardrobe');
  assert.equal(seat('alex').hidden, undefined);
});
