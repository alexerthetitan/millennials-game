// M-093: the door of Baia 2 gives in 5 s in a round of two (8 s with more); then Sebi runs off, 6 m at least, and catches nobody for
// 8 s, so nobody who just got out is put back in with the friend who helped; and no text says how to get out.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doorSide, shutOff } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { HZ, LOCKUP, SEBI, SNATCH } from '../shared/constants.ts';
import { roomAt } from '../shared/level/apartment.ts';
import { blocked, nearby } from '../shared/level/motion.ts';
import { currentGoal } from '../shared/goal.ts';
import { lockup } from '../shared/strings.ro.ts';
import { center, door, facing, skipErrand } from './places.ts';

type Any = any;
const side = doorSide('bath2'), corner = { x: 9.5, z: 3.8 };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function setup(characters = ['alex', 'rada'], seed = 11) {
  const room = new Room('DOOR'), inside = room as Any;
  characters.forEach((c, i) => { room.join('p' + i, 'DOOR'); room.pick('p' + i, c); });
  assert.ok(room.start().ok);
  inside.sebi = new Sebi(0, { random: seeded(seed) });
  const he = inside.sebi;
  Object.assign(inside.round, { act: 3, temperature: 16, flipTick: 1 });
  skipErrand(room);
  he.alerts = SEBI.alerts.filter((a) => a <= 16).length;
  const session = (c: string) => [...inside.sessions.values()].find((s: Any) => s.character === c);
  const place = (c: string, at: object) => { session(c).pose = { ...session(c).pose, ...at }; };
  const seat = (c: string) => room.snapshot().players.find((p) => p.character === c)!;
  const pushing = new Set<string>();
  let seq = 0;
  const run = (seconds: number, until: () => boolean = () => false, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) {
      each();
      for (const c of pushing) room.input('p' + characters.indexOf(c), { x: 0, z: 0, yaw: facing(session(c).pose, center(door('bath2'))), hold: true, seq: ++seq });
      room.tick();
    }
    return until();
  };
  const catchIt = (c: string) => {
    he.spared.clear();
    // M-123: once per game. What goes on in there with a second one is tested all the same.
    he.lockup.used = false;
    Object.assign(he, he.guard ? { path: [] } : { state: 'Hunt', path: [], cycle: 'calm', cycleLeft: 1e6, target: null });
    he.pose = { x: 6, z: 8.2, yaw: Math.PI };
    place(c, { x: 6, z: 8.9 });
    assert.ok(run(4, () => seat(c).held === 'ear'), c + ' is caught');
  };
  characters.forEach((c, i) => place(c, { x: corner.x, z: corner.z + i * .5 }));
  room.tick();
  Object.assign(he, { state: 'Hunt', stare: 0, path: [], cycle: 'calm', cycleLeft: 1e6 });
  catchIt('alex');
  assert.ok(run(20, () => seat('alex').locked === 'in'));
  run(1);
  place('alex', side.inside);
  const off = () => Math.hypot(he.pose.x - side.hall.x, he.pose.z - side.hall.z);
  return { room, inside, he, place, seat, run, pushing, catchIt, off };
}

test('a round of two: 5 s; three players: 8 s as ever', () => {
  for (const [who, want] of [[['alex', 'rada'], LOCKUP.forceTwoTicks], [['alex', 'rada', 'klax'], LOCKUP.forceTicks]] as const) {
    const t = setup([...who]);
    let ticks = 0;
    t.pushing.add('alex');
    assert.ok(t.run(12, () => t.seat('alex').locked === 'out', () => { ticks++; }));
    assert.ok(Math.abs(ticks - want) <= 2, `${ticks} ticks`);
  }
});

test('the door gives: he runs from it, no jump, 6 m at least, takes nobody for 8 s, wastes no light, and then comes back to look', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const t = setup(['alex', 'rada'], seed);
    t.he.pose = { ...side.hall };
    t.pushing.add('alex');
    // He stands right there, whatever he was about to do.
    assert.ok(t.run(12, () => t.seat('alex').locked === 'out', () => { if (t.he.state === 'Watch') { t.he.pose = { ...side.hall }; t.he.path = []; } }));
    t.pushing.clear();
    const gave = t.room.snapshot().tick;
    t.place('rada', { x: side.hall.x + .6, z: side.hall.z - .4 });
    let last = { ...t.he.pose }, there = 0, lit = 0;
    t.run(LOCKUP.awayTicks / HZ - .1, () => false, () => {
      const jump = Math.hypot(t.he.pose.x - last.x, t.he.pose.z - last.z);
      assert.ok(jump <= LOCKUP.flee / HZ + .05, `seed ${seed}: a jump of ${jump.toFixed(2)} m`);
      last = { ...t.he.pose };
      if (!there && t.off() >= LOCKUP.clear) there = t.room.snapshot().tick;
      if (there) assert.ok(t.off() >= LOCKUP.clear - .01, `seed ${seed}: ${t.off().toFixed(1)} m`);
      // Once he has stopped: both right in front of him, alex's light in his face.
      if (there && !t.he.path.length) {
        const front = { x: t.he.pose.x - Math.sin(t.he.pose.yaw) * .9, z: t.he.pose.z - Math.cos(t.he.pose.yaw) * .9 };
        if (!blocked(front, t.inside.closed) && roomAt(front) === roomAt(t.he.pose)) {
          lit++;
          for (const c of ['alex', 'rada']) t.place(c, { ...front, yaw: facing(front, t.he.pose) });
        }
      }
      for (const c of ['alex', 'rada']) assert.equal(t.seat(c).held, undefined);
    });
    assert.ok(there && there - gave < 4 * HZ, `seed ${seed}: away after ${(there - gave) / HZ} s`);
    assert.ok(lit > 2 * HZ, `seed ${seed}: in front of him for ${lit} ticks`);
    assert.equal(t.seat('alex').flare, true, 'the light is still there');
    t.place('alex', corner);
    t.place('rada', corner);
    assert.ok(t.run(12, () => t.off() < .3 || !t.seat('alex').locked, () => { t.he.spared.set('alex', 1e9).set('rada', 1e9); }), 'he comes to look');
  }
});

test('a phone that was off when the door gave and comes back in front of him: not taken either in the 8 s', () => {
  const t = setup();
  t.run(6);
  const rada = [...t.inside.sessions.values()].find((s: Any) => s.character === 'rada') as Any, socket = rada.socket;
  rada.socket = undefined;
  t.he.lockup.force = .99;
  t.pushing.add('alex');
  assert.ok(t.run(2, () => t.seat('alex').locked === 'out'));
  t.pushing.clear();
  t.run(3);
  rada.socket = socket;
  t.run(LOCKUP.awayTicks / HZ - 3.2, () => false, () => {
    t.place('rada', { x: t.he.pose.x - Math.sin(t.he.pose.yaw) * .9, z: t.he.pose.z - Math.cos(t.he.pose.yaw) * .9 });
    assert.deepEqual([t.he.target, t.seat('rada').held], [null, undefined]);
  });
});

test('the door gives while he is stunned: the light is not used up, and he runs once he comes to', () => {
  const t = setup();
  t.run(6);
  t.he.pose = { ...side.hall };
  t.he.stunned = 4 * HZ;
  t.he.lockup.force = .99;
  t.pushing.add('alex');
  assert.ok(t.run(2, () => t.seat('alex').locked === 'out'));
  t.pushing.clear();
  t.place('alex', { ...side.inside, yaw: facing(side.inside, side.hall) });
  t.run(3);
  assert.equal(t.seat('alex').flare, true, 'the light is still there');
  assert.ok(t.run(5, () => t.off() >= LOCKUP.clear), `${t.off().toFixed(1)} m`);
  assert.equal(t.seat('alex').flare, true);
});

test('the friend he has by the ear is let go when the door gives, and whoever got out is not put back in', () => {
  const t = setup();
  t.run(10);
  t.catchIt('rada');
  t.he.lockup.force = .99;
  t.pushing.add('alex');
  assert.ok(t.run(2, () => t.seat('alex').locked === 'out'));
  t.pushing.clear();
  t.run(.2);
  assert.deepEqual([t.seat('rada').held, t.he.target], [undefined, null]);
  t.run(LOCKUP.awayTicks / HZ - .5, () => false, () => assert.equal(t.seat('alex').locked, 'out'));
});

test('a friend brought in while the door still holds: what was pushed counts on', () => {
  const t = setup();
  t.run(6);
  t.he.lockup.force = .7;
  t.run(10);
  t.catchIt('rada');
  assert.ok(t.run(20, () => t.seat('rada').locked === 'in'));
  assert.ok(t.he.lockup.force >= .7);
  assert.equal(roomAt(t.seat('alex')), 'bath2');
});

test('the goal on the phone of who is locked in says where they are, not how to get out; the others keep theirs', () => {
  const t = setup(), state = t.room.snapshot();
  assert.equal(currentGoal(state, 'alex').text, lockup.inside);
  assert.notEqual(currentGoal(state, 'rada').text, lockup.inside);
  assert.notEqual(currentGoal(state).text, lockup.inside);
});

test('nobody is left in the corner behind the open leaf: from anywhere in there they walk straight out, two at once too', () => {
  const spots = [];
  for (let x = 5.3; x < 6.9; x += .15) for (let z = 10.5; z < 11.5; z += .15) if (roomAt({ x, z }) === 'bath2' && !blocked({ x, z }, ['bath2'])) spots.push({ x, z });
  assert.ok(spots.length > 15);
  assert.ok(shutOff('bath2', { x: 5.55, z: 11.3 }), 'the corner is still there: without the step they were stuck');
  const t = setup();
  t.he.tick = () => {};
  for (const [i, spot] of spots.entries()) {
    const both = i % 2 === 1;
    t.place('alex', spot);
    t.place('rada', both ? { x: 5.7, z: 11.3 } : corner);
    t.inside.closed = ['bath2'];
    t.run(.1);
    t.inside.closed = [];
    t.run(1);
    for (const c of both ? ['alex', 'rada'] : ['alex']) {
      const { x, z } = t.seat(c);
      assert.equal(blocked({ x, z }, []), false, `${c} from ${JSON.stringify(spot)}: in a wall at ${x}, ${z}`);
      assert.equal(roomAt({ x, z }) === 'bath2' && shutOff('bath2', { x, z }), false, `${c} from ${JSON.stringify(spot)} is stuck at ${x}, ${z}`);
    }
  }
});

test('forced, then the thumb straight at the hall: out within 3 s', () => {
  const t = setup();
  t.pushing.add('alex');
  assert.ok(t.run(12, () => t.seat('alex').locked === 'out'));
  t.pushing.clear();
  t.run(.5);
  let seq = 1e5;
  assert.ok(t.run(3, () => roomAt(t.seat('alex')) === 'hall', () => { t.room.input('p0', { x: 0, z: -1, yaw: 0, seq: ++seq }); }), JSON.stringify(t.seat('alex')));
});

test('put down in Baia 2, the door is in reach at once: one, or a friend brought in too; and nobody is in a wall or in the other', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const t = setup(['alex', 'rada'], seed);
    const check = (who: string[]) => {
      for (const c of who) {
        const { x, z } = t.seat(c);
        assert.equal(nearby({ x, z }).door, 'bath2', `seed ${seed}: ${c} at ${x}, ${z}`);
        assert.equal(blocked({ x, z }, ['bath2']), false);
      }
    };
    // As he leaves them, before any step: a second capture of the same one, once out.
    t.he.lockup.clear(0);
    t.he.guard = undefined;
    t.inside.closed = [];
    t.place('alex', corner);
    t.catchIt('alex');
    assert.ok(t.run(20, () => t.seat('alex').locked === 'in'));
    t.run(1);
    check(['alex']);
    t.run(6);
    t.catchIt('rada');
    assert.ok(t.run(20, () => t.seat('rada').locked === 'in'));
    t.run(1);
    check(['alex', 'rada']);
    const [a, b] = [t.seat('alex'), t.seat('rada')];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= .35);
  }
});

test('the snatch while somebody is locked in: the door stands open, and they walk straight out', () => {
  const t = setup();
  t.inside.stairs = true;
  t.place('rada', { x: 9.5, z: 3.8 });
  const rada = [...t.inside.sessions.values()].find((s: Any) => s.character === 'rada');
  rada.carrying = 'thermostat';
  assert.ok(t.inside.closed.includes('bath2'));
  t.inside.snatch('rada');
  // M-095: the film first.
  t.run(SNATCH.stillTicks / HZ + .5);
  assert.equal(t.inside.closed.includes('bath2'), false);
  assert.equal(t.seat('alex').locked, undefined);
  let seq = 1e5;
  assert.ok(t.run(3, () => roomAt(t.seat('alex')) === 'hall', () => { t.room.input('p0', { x: 0, z: -1, yaw: 0, seq: ++seq }); }), JSON.stringify(t.seat('alex')));
});
