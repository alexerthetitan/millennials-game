import assert from 'node:assert/strict';
import test from 'node:test';
import { sees } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { HIDE, HZ } from '../shared/constants.ts';
import { OUTLINE, outlineState } from '../shared/highlight.ts';
import { roomAt, rooms, walls, type Point } from '../shared/level/apartment.ts';
import { blocked, canHide, distanceTo, hideSpots, targetInView } from '../shared/level/motion.ts';
import { besideSebiBed, byAndreiBed, down, facing, piece } from './places.ts';

// Step 6 added the red room's two spots (redBed, redCurtain); they live 30 m east and are tested in m024-reddoor.
const flatSpots = hideSpots.filter((spot) => !spot.id.startsWith('red'));

type Pose = { x: number; z: number; yaw: number };
type Inside = { sessions: Map<string, { character: string | null; pose: Pose }>; sebi: { pose: Pose } };

// Next to Andrei's bed, looking south and down at the mattress (tests/places.ts).
const andreiBed = piece('andreiBed').box;
// In the west hall in front of the built-in wardrobe, facing it (east).
const byHallWardrobe = { x: 5.95, z: 9.5, yaw: -Math.PI / 2 };
const inside = (at: Point) => rooms.some((r) => r.areas.some((a) => at.x >= a.x && at.x < a.x + a.w && at.z >= a.z && at.z < a.z + a.d));

function round() {
  const room = new Room('ABCD');
  // (M-182: without the story he looks for them on his own.)
  room.story = [];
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

test('the three beds, three wardrobes and two curtains are hiding spots, outlined yellow', () => {
  assert.deepEqual(flatSpots.map((s) => s.id).sort(),
    ['andreiBed', 'bathCurtain', 'builtInWardrobe', 'gamingBed', 'gamingWardrobe', 'livingWardrobe', 'sebiBed', 'sebiCurtain']);
  assert.equal(roomAt(byAndreiBed), 'andrei');
  assert.equal(blocked(byAndreiBed, []), false);
  const target = targetInView(byAndreiBed, byAndreiBed.yaw);
  assert.deepEqual(target && [target.kind, target.id], ['hide', 'andreiBed']);
  assert.equal(outlineState('hide', 'andreiBed', { heating: true, dark: ['andrei'] }), 'neutral');
  assert.equal(OUTLINE.neutral, '#ffd21f');
  assert.equal(targetInView(byAndreiBed, 0), undefined, 'turned around, nothing to hide in (his open wardrobe is a shelf)');
  // No bed and wardrobe share a reach on plan v3: the wardrobe case is the hall's built-in one.
  assert.equal(roomAt(byHallWardrobe), 'hall');
  assert.equal(blocked(byHallWardrobe, []), false);
  const wardrobe = targetInView(byHallWardrobe, byHallWardrobe.yaw);
  assert.deepEqual(wardrobe && [wardrobe.kind, wardrobe.id], ['hide', 'builtInWardrobe']);
  assert.notEqual(targetInView(byHallWardrobe, -byHallWardrobe.yaw)?.id, 'builtInWardrobe', 'turned around, not the wardrobe');
  const far = { ...byAndreiBed, z: andreiBed.z - HIDE.reach - .1 };
  assert.equal(roomAt(far), 'andrei');
  assert.equal(targetInView(far, byAndreiBed.yaw), undefined, 'not from across the room');
  // Every spot is reachable from somewhere a player can actually stand.
  for (const spot of flatSpots) {
    let reachable = false;
    for (let x = spot.box.x - 1; x <= spot.box.x + spot.box.w + 1 && !reachable; x += .1) {
      for (let z = spot.box.z - 1; z <= spot.box.z + spot.box.d + 1 && !reachable; z += .1) {
        const at = { x, z };
        if (blocked(at, []) || distanceTo(at, spot.box) > HIDE.reach) continue;
        for (let yaw = -Math.PI; yaw < Math.PI && !reachable; yaw += Math.PI / 16) {
          if (targetInView(at, yaw)?.id === spot.id) reachable = true;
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
  assert.equal(canHide(byAndreiBed, 'gamingWardrobe'), false);
  room.hide('a', 'gamingWardrobe');
  room.hide('a', 'couch');
  room.hide('a', 'livingSofa');
  assert.equal(seat('alex').hidden, undefined);
  // M-074: the bed rests for a while first.
  for (let i = 0; i < HIDE.restTicks; i++) room.tick();
  place('alex', byAndreiBed);
  room.hide('a', 'andreiBed');
  assert.equal(seat('alex').hidden, 'andreiBed');
  void inside;
});

test('a hidden player is never seen, even in his cone: 200 checks where he would have seen them', () => {
  const { room, inside, place, seat, sebi } = round();
  const spots = [
    { pose: byAndreiBed, spot: 'andreiBed' },
    { pose: { x: 4.0, z: 1.5, yaw: 0 }, spot: 'sebiBed' },
    { pose: { x: 3.0, z: 10.9, yaw: 0 }, spot: 'gamingBed' },
  ];
  for (const { pose, spot } of spots) assert.ok(canHide(pose, spot) && !blocked(pose, []), spot);
  let random = 11;
  const next = () => (random = (random * 16807) % 2147483647) / 2147483647;
  let checks = 0, tries = 0;
  for (const { pose, spot } of spots) {
    room.hide('a', null); // out of the last spot first: coming out moves them to that spot's exit (M-021)
    place('alex', pose);
    assert.ok(room.snapshot().players.length, spot);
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

test('the chase-by-the-bed poses: in his cone, out of grab range, within reach of his bed', () => {
  const { sebi, player } = besideSebiBed;
  assert.equal(roomAt(sebi), 'sebi');
  assert.equal(roomAt(player), 'sebi');
  assert.equal(blocked(player, []), false);
  assert.equal(sees(sebi, player, [], []), true);
  assert.ok(Math.hypot(player.x - sebi.x, player.z - sebi.z) > .7 + .3, 'not grabbed on the first tick');
  assert.equal(canHide(player, 'sebiBed'), true);
});

test('a player Sebi is chasing in his room escapes by hiding under his bed', () => {
  const { room, inside, place, seat, sebi } = round();
  inside.sebi.pose = { ...besideSebiBed.sebi };
  place('alex', besideSebiBed.player);
  room.tick();
  assert.equal(sebi().state, 'EjectPlayer');
  assert.equal(sebi().target, 'alex');
  // Alex dives under Sebi's bed before Sebi reaches them.
  place('alex', besideSebiBed.player);
  room.hide('a', 'sebiBed');
  assert.equal(seat('alex').hidden, 'sebiBed');
  for (let i = 0; i < 4 * HZ; i++) room.tick();
  assert.notEqual(sebi().state, 'EjectPlayer');
  assert.equal(sebi().ejections, 0);
  assert.equal(seat('alex').held, undefined);
  void inside;
});

test('you cannot hide while Sebi holds you by the ear or lectures you', () => {
  const { room, inside, place, seat, sebi } = round();
  inside.sebi.pose = { ...besideSebiBed.sebi };
  place('alex', besideSebiBed.player);
  for (let i = 0; i < 4 * HZ && seat('alex').held !== 'ear'; i++) room.tick();
  assert.equal(seat('alex').held, 'ear');
  const held = seat('alex');
  assert.equal(canHide(held, 'sebiBed'), true, 'the bed is in reach: only the ear stops it');
  room.hide('a', 'sebiBed');
  room.use('a', { kind: 'hide', yaw: facing(held, { x: held.x, z: piece('sebiBed').box.z + 1 }), pitch: down });
  assert.equal(seat('alex').hidden, undefined);
  assert.equal(sebi().state, 'EjectPlayer');
});

test('other players and the TV world never draw a hidden player or a ghost', async () => {
  const source = await import('node:fs').then((fs) => fs.readFileSync('shared/world.ts', 'utf8'));
  // M-024 step 4: a ghost is out of the picture too.
  // M-131: but for the shot along the curtain, where the scene shows them behind it.
  assert.match(source, /group\.visible = !!player && id !== me && \(!player\.hidden \|\| !!duo && seenHiding\(duo\)\) && !player\.ghost && !away\.includes\(id\) && \(player\.connected \|\| state\.phase === 'playing'\)/);
});

test('no hiding through a wall: the hall wardrobe from Bath 2 and Andrei\'s bed from the gaming room', () => {
  // Found by the M-006 reviewer on plan v2. On plan v3 two spots sit within reach of another room across a wall.
  const inBath2 = { x: 6.0, z: 10.55 }, inGaming = { x: 4.45, z: 8.9 };
  assert.equal(roomAt(inBath2), 'bath2');
  assert.equal(roomAt(inGaming), 'gaming');
  for (const [at, other] of [[inBath2, 'builtInWardrobe'], [inGaming, 'andreiBed']] as const) {
    assert.equal(blocked(at, []), false);
    assert.ok(distanceTo(at, piece(other).box) <= HIDE.reach, `${other} is within reach across the wall`);
    assert.equal(canHide(at, other), false, other);
    for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 32) {
      assert.notEqual(targetInView(at, yaw)?.id, other, `${other} at yaw ${yaw.toFixed(2)}`);
    }
  }
  // Every standable point of another room within reach of a spot is refused too.
  for (const spot of flatSpots) {
    const own = roomAt({ x: spot.box.x + spot.box.w / 2, z: spot.box.z + spot.box.d / 2 });
    for (let x = spot.box.x - HIDE.reach; x <= spot.box.x + spot.box.w + HIDE.reach; x += .05) {
      for (let z = spot.box.z - HIDE.reach; z <= spot.box.z + spot.box.d + HIDE.reach; z += .05) {
        const at = { x, z };
        if (!inside(at) || roomAt(at) === own || blocked(at, [])) continue;
        assert.equal(canHide(at, spot.id), false, `${spot.id} from ${roomAt(at)} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
  }
  const { room, place, seat } = round();
  place('alex', inBath2);
  room.hide('a', 'builtInWardrobe');
  assert.equal(seat('alex').hidden, undefined);
});

// Plan v3: the hall's dividing wall runs right beside the built-in wardrobe; both sides are the room 'hall',
// so canHide also refuses when a wall stands between the player and the spot.
test('no hiding through a wall inside one room: the built-in wardrobe from the entrance hall', () => {
  // The hall's dividing wall (x 6.64-7.25 since step 7, 0.6 m thick) runs right beside the built-in wardrobe; both
  // sides are room 'hall'. The thick wall now keeps the whole entrance hall out of HIDE.reach on its own; the probe
  // still walks the entrance-hall floor next to it (reach plus the wall) and every point must be refused.
  const wardrobe = piece('builtInWardrobe').box;
  const divider = walls.find((w) => w.x > wardrobe.x + wardrobe.w - .01 && w.x < wardrobe.x + wardrobe.w + .2 && w.d > 3)!;
  assert.ok(divider, 'the dividing wall');
  let probed = 0;
  assert.ok(divider.w > .5, `the dividing wall is the thick one: ${divider.w.toFixed(2)} m`);
  for (let x = divider.x + divider.w + .18; x < divider.x + divider.w + HIDE.reach; x += .03) {
    for (let z = wardrobe.z - HIDE.reach; z <= wardrobe.z + wardrobe.d + HIDE.reach; z += .03) {
      const at = { x, z };
      if (roomAt(at) !== 'hall' || blocked(at, []) || distanceTo(at, wardrobe) > HIDE.reach + divider.w) continue;
      probed++;
      assert.equal(canHide(at, 'builtInWardrobe'), false, `(${x.toFixed(2)}, ${z.toFixed(2)})`);
    }
  }
  assert.ok(probed > 10, `entrance-hall points within reach of the wardrobe: ${probed}`);
});
