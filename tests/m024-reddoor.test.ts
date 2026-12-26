// M-024 step 6, "The red door" (gameplay v2 §7): at 16 °C Sebi stares, rips the thermostat off his wall (L23),
// carries it through Andrei's door (red from the flip, shut, his room emptied) and sets it in the ice. Behind the red
// door is a copy of Sebi's room 30 m east: five real differences crack the ice (three break it), an ordinary object
// makes a noise that brings him at once, and he looks in every 40 s (6 s sooner per crack, 10 s at least). Hide and
// hold your breath during his look. Out: hold USE 3 s on the door before the ice is broken (a creak), a tap after.
// The thermostat is carried at 70 % (no hiding), falls where its carrier is caught or drops their phone, and is hung
// back on Sebi's wall; until then nothing heats and the flat cools 1 °C / 20 s, never under 16 °C. From the flip
// nothing enters Andrei's real room. A ghost's ping lights an unfound difference for 6 s (20 s rest).
import assert from 'node:assert/strict';
import test from 'node:test';
import { doorSide } from '../server/navigation.ts';
import { Room } from '../server/room.ts';
import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, GHOST, HZ, REDROOM, SEBI, WALK_SPEED } from '../shared/constants.ts';
import { doors, inRed, landmarks, RED, roomAt, type Point } from '../shared/level/apartment.ts';
import { clues, drawClues, RED_DRAW, redPoints } from '../shared/level/red.ts';
import { blocked, canHide, distanceTo, hideSpots, RADIUS, targetsInView, type Scene } from '../shared/level/motion.ts';
import type { RedState, SebiState, UseKind } from '../shared/protocol.ts';
import { calm, facing, sebiAnswer } from './places.ts';

type Pose = { x: number; z: number; yaw: number };
type Session = { character: string | null; pose: Pose; ghost?: boolean; hidden?: string; carrying?: string; exiting?: number };
type Inner = { pose: Pose; state: string; redAt: number; startCheck(room: string, world: unknown): boolean; hunt(): void; huntRoom: string };
type Inside = {
  sessions: Map<string, Session>; round: ThermalRound; sebi: Sebi; closed: string[];
  red: RedState & { alarm: boolean }; clothes: { id: number; x: number; z: number; since: number }[]; bait: Map<string, number>;
  noises: { kind: string }[];
};
/** The five these tests know: pinned after the start (M-043 draws another five every round). */
const FIVE = ['scrolls', 'bonsai', 'tv', 'sign', 'clock'];
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** The far bathroom: out of his way while the tests look at something else. */
const parked = { x: 5.6, z: 2.2 };
const doorLeaf = doors.find((d) => d.id === RED.door)!.box;
const doorMiddle = { x: doorLeaf.x + doorLeaf.w / 2, z: doorLeaf.z + doorLeaf.d / 2 };

function setup(characters = ['alex', 'rada']) {
  // M-032 put the stairwell between the red door and the wall: its own tests are in m032-stairs.test.ts.
  const room = new Room('REDD', Date.now, { stairs: false });
  const tokens = characters.map((character, i) => {
    const joined = room.join('p' + i, 'REDD');
    room.pick('p' + i, character);
    return joined.ok ? joined.token : '';
  });
  assert.equal(room.start().ok, true);
  const inside = room as unknown as Inside;
  inside.red.drawn = [...FIVE];
  inside.sebi = new Sebi(0, { random: seeded(7) });
  const socket = (character: string) => 'p' + characters.indexOf(character);
  const session = (character: string) => [...inside.sessions.values()].find((s) => s.character === character)!;
  const place = (character: string, at: Partial<Pose>) => { const s = session(character); s.pose = { ...s.pose, ...at }; };
  const seat = (character: string) => room.snapshot().players.find((p) => p.character === character)!;
  const sebi = () => room.snapshot().sebi!;
  const inner = () => inside.sebi as unknown as Inner;
  const red = () => room.snapshot().red;
  /** Per-character input sent every tick (breath, hold); everyone answers lectures Sebi's way (3/3, survives). */
  const held: Record<string, { hold?: boolean; breath?: boolean } | undefined> = {};
  let seq = 0;
  const run = (seconds: number, until: () => boolean = () => false, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * HZ && !until(); i++) {
      for (const character of characters) {
        const view = room.lectureView(socket(character));
        if (view?.stage === 'pick') room.answer(socket(character), sebiAnswer(view));
        else if (view?.stage === 'verdict') room.answer(socket(character), 0);
        const h = held[character];
        if (h) room.input(socket(character), { x: 0, z: 0, yaw: session(character).pose.yaw, seq: ++seq, ...h });
      }
      each();
      room.tick();
    }
    return until();
  };
  const scene = (character: string): Scene => ({ act: inside.round.act, red: inside.red, carrying: session(character).carrying });
  /** Stand `character` where USE picks `kind:id` first (searching the floor around the target), then use it. */
  const aim = (character: string, kind: UseKind, id: string, target: Point) => {
    for (let r = .3; r <= 1.4; r += .1) {
      for (let a = 0; a < 32; a++) {
        const at = { x: target.x + Math.sin(a * Math.PI / 16) * r, z: target.z + Math.cos(a * Math.PI / 16) * r };
        if (blocked(at, inside.closed) || inRed(at) !== inRed(target) && kind !== 'red') continue;
        const yaw = facing(at, target);
        const first = targetsInView(at, yaw, scene(character))[0];
        if (first?.kind === kind && first.id === id) { place(character, { ...at, yaw }); return yaw; }
      }
    }
    throw new Error(`nowhere to use ${kind}:${id} from`);
  };
  const use = (character: string, kind: UseKind, id: string, target: Point) => {
    const yaw = aim(character, kind, id, target);
    room.use(socket(character), { kind, yaw, id });
  };
  /** Walk up to hiding spot `id` (any free floor it can be reached from) and crawl in. */
  const hideIn = (character: string, id: string) => {
    const box = hideSpots.find((spot) => spot.id === id)!.box;
    for (let x = box.x - .8; x <= box.x + box.w + .8; x += .05) {
      for (let z = box.z - .8; z <= box.z + box.d + .8; z += .05) {
        if (blocked({ x, z }, inside.closed) || !canHide({ x, z }, id)) continue;
        place(character, { x, z });
        room.hide(socket(character), id);
        return;
      }
    }
    throw new Error(`no floor to hide in ${id} from`);
  };
  for (const c of characters) place(c, parked);
  return { room, inside, tokens, socket, session, place, seat, sebi, inner, red, held, run, aim, use, hideIn };
}
type Setup = ReturnType<typeof setup>;

/** 16 °C: the flip (alerts up to 16 °C already done, so he does not walk off to the dial afterwards). */
function flip(t: Setup) {
  Object.assign(t.inside.round, { act: 3, temperature: ACTS.horror, flipTick: t.inside.round.elapsed + 1 });
  (t.inside.sebi as unknown as { alerts: number }).alerts = SEBI.alerts.filter((a) => a <= ACTS.horror).length;
  t.room.tick();
  // M-123: the minute at home before it is over (tests/m123-home.test.ts).
  (t.inside.round as unknown as { flipTick: number }).flipTick -= REDROOM.homeTicks;
}
/** Flip and let him finish the errand: the thermostat in the ice, Sebi back in the hall hunting. */
function toIce(t: Setup) {
  flip(t);
  assert.ok(t.run(60, () => t.red()?.thermostat === 'ice' && !inRed(t.sebi())), 'the errand ends');
}
const clue = (id: string) => clues.find((c) => c.id === id)!;
const enter = (t: Setup, character: string) => {
  t.use(character, 'red', RED.door, doorMiddle);
  assert.ok(inRed(t.session(character).pose), `${character} is in the red room`);
};
const crack = (t: Setup, character: string, ids = ['scrolls', 'bonsai', 'clock']) => {
  for (const id of ids) t.use(character, 'clue', id, clue(id));
};

test('the whole way: flip, stare 4 s, the errand (L23), red door, 3 differences, take, tap out, hang, heat again', () => {
  const t = setup(['alex']);
  flip(t);
  assert.equal(t.sebi().state, 'Stare');
  assert.ok(t.room.snapshot().closed.includes(RED.door), 'the red door is shut from the flip');
  const places: string[] = [];
  const states: SebiState[] = [];
  const lines: string[] = [];
  let wasInRed = false;
  t.run(60, () => t.red()?.thermostat === 'ice' && !inRed(t.sebi()), () => {
    const s = t.sebi();
    if (places.at(-1) !== t.red()!.thermostat) places.push(t.red()!.thermostat);
    if (states.at(-1) !== s.state) states.push(s.state);
    if (s.say && lines.at(-1) !== s.say.id) lines.push(s.say.id);
    wasInRed ||= inRed(s);
    assert.equal(blocked(s, t.room.snapshot().closed), false, 'never inside a wall or a shut door');
  });
  assert.deepEqual(places, ['wall', 'sebi', 'ice']);
  assert.deepEqual(states.slice(0, 2), ['Stare', 'Carry']);
  assert.ok(lines.includes('L23'), 'he says L23 when he rips it off');
  assert.ok(wasInRed, 'he carried it into the red room');
  assert.equal(t.room.snapshot().temperature, ACTS.horror);
  // In through the red door.
  enter(t, 'alex');
  assert.equal(roomAt(t.session('alex').pose), RED.door, 'roomAt names the room behind the red door');
  assert.equal(t.red()!.opened, true);
  crack(t, 'alex');
  assert.deepEqual(t.red()!.found, ['scrolls', 'bonsai', 'clock']);
  t.use('alex', 'take', 'thermostat', redPoints.ice);
  assert.equal(t.seat('alex').carrying, 'thermostat');
  assert.equal(t.red()!.thermostat, 'carried');
  t.use('alex', 'exit', 'red', redPoints.exit);
  assert.equal(roomAt(t.session('alex').pose), 'hall', 'a tap is enough once the ice is broken');
  t.use('alex', 'hang', 'sebi', landmarks.thermostat);
  assert.equal(t.red()!.thermostat, 'hung');
  assert.equal(t.seat('alex').carrying, undefined);
  // M-026: hung back on its wall, on (and untaped): the open radiators heat again.
  (t.room as unknown as { open: string[] }).open = ['living'];
  t.run(.2);
  assert.equal(t.room.snapshot().heat!.thermostat.on, true);
  assert.equal(t.room.snapshot().heating, true, 'the radiators heat again');
});

test('nothing interrupts the errand: a player in his face, a ghost knock, a loud noise', () => {
  const t = setup(['alex', 'rada', 'klax']);
  t.session('klax').ghost = true;
  flip(t);
  t.run(ACTS.stareTicks / HZ + .2, () => t.sebi().state === 'Carry');
  assert.equal(t.sebi().state, 'Carry');
  let caught = false;
  t.run(60, () => t.red()?.thermostat === 'ice' && !inRed(t.sebi()), () => {
    const s = t.sebi();
    if (!inRed(s) && !blocked({ x: s.x - Math.sin(s.yaw), z: s.z - Math.cos(s.yaw) }, t.room.snapshot().closed)) {
      t.place('rada', { x: s.x - Math.sin(s.yaw), z: s.z - Math.cos(s.yaw) });
    }
    t.room.ghost(t.socket('klax'), { kind: 'knock', room: 'gaming' });
    caught ||= s.state === 'EjectPlayer' || s.target !== null;
    if (t.red()!.thermostat !== 'ice') assert.equal(s.state, 'Carry');
  });
  assert.equal(caught, false, 'nobody is chased during the errand');
});

test('the flip empties Andrei\'s room and doorway (also a hidden player) and removes the lures left there', () => {
  const t = setup(['alex', 'rada', 'klax']);
  t.place('alex', { x: 4.5, z: 6.2 });
  assert.equal(roomAt(t.session('alex').pose), RED.door, 'alex stands in Andrei\'s room');
  t.hideIn('rada', 'andreiBed');
  assert.equal(t.seat('rada').hidden, 'andreiBed');
  t.place('klax', { x: doorMiddle.x + .1, z: doorMiddle.z });
  t.inside.clothes.push({ id: 99, x: 3.5, z: 6.5, since: 0 });
  t.inside.bait.set(RED.door, 0);
  flip(t);
  for (const c of ['alex', 'rada', 'klax']) {
    const s = t.session(c);
    assert.equal(roomAt(s.pose), 'hall', `${c} is put out in the hall`);
    assert.equal(s.hidden, undefined, c);
    assert.ok(distanceTo(s.pose, doorLeaf) >= RADIUS, `${c} is clear of the shut door`);
    assert.equal(blocked(s.pose, t.room.snapshot().closed), false, c);
  }
  assert.equal(t.room.snapshot().clothes.length, 0, 'the pile in his room is gone');
  assert.equal(t.inside.bait.has(RED.door), false, 'his light is no lure');
});

// Known bug at the time of writing (report M-024 step 6): everyone evacuated at the flip is put on the same spot.
test('the flip puts the evacuated players on one spot, inside each other', () => {
  const t = setup(['alex', 'rada']);
  t.place('alex', { x: 4.5, z: 6.2 });
  t.place('rada', { x: 3.5, z: 6.5 });
  flip(t);
  const [a, b] = [t.session('alex').pose, t.session('rada').pose];
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 2 * RADIUS, `alex ${a.x},${a.z} and rada ${b.x},${b.z} overlap`);
});

test('from the flip nothing enters Andrei\'s real room: knocks refused, the door is the red door, he never checks it', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').ghost = true;
  toIce(t);
  t.room.ghost(t.socket('rada'), { kind: 'knock', room: RED.door });
  assert.equal(t.room.snapshot().knock, undefined, 'a knock in Andrei\'s room is refused');
  assert.equal(t.seat('rada').knockIn, 0, 'and costs nothing');
  t.room.ghost(t.socket('rada'), { kind: 'knock', room: 'gaming' });
  assert.equal(t.room.snapshot().knock?.room, 'gaming', 'other rooms still work');
  // From the hall the door is the red door: USE goes through, it never opens.
  const yaw = t.aim('alex', 'red', RED.door, doorMiddle);
  t.room.interact(t.socket('alex'), 'door', RED.door);
  assert.ok(t.room.snapshot().closed.includes(RED.door), 'a door USE does not open it');
  assert.equal(targetsInView(t.session('alex').pose, yaw, { act: 3, red: t.inside.red })[0]?.kind, 'red');
  const world = { round: t.inside.round, closed: [], dark: [], windows: [], burned: [], noises: [], lures: [], fix: () => {},
    players: [], found: () => [], hiding: () => undefined, red: { thermostat: 'ice', cracks: 0, alarm: false, rip() {}, place() {} } };
  assert.equal(t.inner().startCheck(RED.door, world), false, 'no check of his hiding spots');
  const picked = new Set<string>();
  for (let i = 0; i < 300; i++) { t.inner().hunt(); picked.add(t.inner().huntRoom); }
  assert.equal(picked.has(RED.door), false, 'the hunt never goes there');
});

test('the red room is unreachable before the flip', () => {
  const t = setup(['alex']);
  Object.assign(t.inside.round, { act: 2, temperature: 12 });
  const yaw = t.aim('alex', 'door', RED.door, doorMiddle);
  const before = { ...t.session('alex').pose };
  t.room.use(t.socket('alex'), { kind: 'red', yaw, id: RED.door });
  t.room.interact(t.socket('alex'), 'red', RED.door);
  assert.deepEqual(t.session('alex').pose, before, 'no teleport');
  assert.equal(t.room.snapshot().red, undefined, 'no red state on the screens before act 3');
});

test('the flat cools 1 °C / 20 s while the thermostat is away, never under 16; not once it hangs again', () => {
  const t = setup(['alex']);
  toIce(t);
  // M-029: the horror act's director held off for this test (it only changes what this test does not look at).
  (t.inside as unknown as { director: { nextAt: number } }).director.nextAt = Infinity;
  t.inside.round.temperature = 18;
  t.run(20);
  assert.equal(t.room.snapshot().temperature, 17);
  t.run(20);
  assert.equal(t.room.snapshot().temperature, 16);
  t.run(60);
  assert.equal(t.room.snapshot().temperature, 16, 'never under 16');
  t.held.alex = { hold: true };
  t.place('alex', parked);
  t.run(1);
  assert.equal(t.room.snapshot().heating, false, 'nothing heats while it is away');
  t.inside.red.thermostat = 'hung';
  t.inside.round.temperature = 18;
  t.held.alex = undefined;
  t.run(40);
  assert.equal(t.room.snapshot().temperature, 18, 'no loss once it hangs on the wall');
});

test('a wrong USE (an ordinary object) makes a noise: RedCheck within a few seconds; a found difference is no target', () => {
  {
    // A difference already found is done: it is no USE target any more, and a forged request for it is ignored.
    const t = setup(['alex']);
    toIce(t);
    enter(t, 'alex');
    t.use('alex', 'clue', 'tv', clue('tv'));
    assert.deepEqual(t.red()!.found, ['tv']);
    assert.throws(() => t.use('alex', 'clue', 'tv', clue('tv')), /nowhere to use/);
    (t.room as unknown as { redUse(player: unknown, kind: string, id: string): void }).redUse(t.session('alex'), 'clue', 'tv');
    assert.equal((t.room as unknown as { red: { alarm: boolean } }).red.alarm, false, 'no alarm for a found difference');
  }
  for (const wrong of ['pagoda', 'frame', 'plant']) {
    const t = setup(['alex']);
    toIce(t);
    enter(t, 'alex');
    t.use('alex', 'clue', wrong, clue(wrong));
    assert.equal(t.red()!.found.length, 0);
    const from = t.inside.round.elapsed;
    assert.ok(t.run(10, () => t.sebi().state === 'RedCheck'), `${wrong}: he comes`);
    assert.ok(t.inside.round.elapsed - from <= 1, `${wrong}: at once from the hunt (${(t.inside.round.elapsed - from) / HZ} s)`);
  }
});

test('his looks into the red room: 40 s after the errand, then 34 / 28 / 22 s with 1 / 2 / 3 cracks', () => {
  // Rada hides in the red room for good and holds her breath; Alex is a ghost, so Sebi has nobody to chase.
  const t = setup(['alex', 'rada']);
  t.session('alex').ghost = true;
  toIce(t);
  enter(t, 'rada');
  t.hideIn('rada', 'redBed');
  assert.equal(t.seat('rada').hidden, 'redBed');
  t.held.rada = { breath: true };
  calm(t.inside.sebi);
  let out = t.inside.round.elapsed;
  assert.equal(t.inner().redAt - out, REDROOM.checkTicks, 'the first look is due 40 s after the errand');
  for (const cracks of [0, 1, 2, 3]) {
    t.inside.red.found = FIVE.slice(0, cracks);
    // He looks in when due, or as soon as he is free of a room check.
    const due = t.inner().redAt;
    assert.ok(t.run(60, () => t.sebi().state === 'RedCheck'), `look with ${cracks} cracks`);
    const late = t.inside.round.elapsed - due;
    assert.ok(late >= 0 && late <= 10 * HZ, `on time (${late / HZ} s after due)`);
    assert.ok(t.run(30, () => t.sebi().state !== 'RedCheck'), 'his look ends');
    assert.equal(t.seat('rada').hidden, 'redBed', 'holding the breath: not found');
    out = t.inside.round.elapsed;
    const gap = Math.max(10 * HZ, REDROOM.checkTicks - REDROOM.checkStep * cracks);
    assert.equal(t.inner().redAt - out, gap, `${cracks} cracks: next look in ${gap / HZ} s`);
  }
});

test('hiding inside: breath held = safe (bed and curtain); let go = by the ear to Baia 2', () => {
  for (const spot of ['redBed', 'redCurtain']) {
    for (const breath of [true, false]) {
      const t = setup(['alex']);
      toIce(t);
      enter(t, 'alex');
      t.use('alex', 'clue', 'plant', clue('plant'));
      t.hideIn('alex', spot);
      assert.equal(t.seat('alex').hidden, spot, `${spot} reachable`);
      t.held.alex = { breath };
      assert.ok(t.run(30, () => t.sebi().check?.phase === 'hold'), 'his look');
      assert.equal(t.sebi().check?.spot, 'red');
      t.run(30, () => t.sebi().state !== 'RedCheck');
      if (breath) {
        assert.equal(t.seat('alex').hidden, spot, `${spot}: still hidden`);
        assert.notEqual(t.sebi().state, 'EjectPlayer');
      } else {
        assert.equal(t.sebi().state, 'EjectPlayer', `${spot}: found`);
        assert.ok(t.run(40, () => t.seat('alex').locked === 'in'), 'to Baia 2');
        assert.equal(roomAt(t.seat('alex')), 'bath2');
      }
    }
  }
});

test('out of the red room: before the ice breaks a tap does nothing, hold 3 s (a creak he hears); after, a tap', () => {
  const t = setup(['alex']);
  toIce(t);
  enter(t, 'alex');
  t.use('alex', 'exit', 'red', redPoints.exit);
  assert.ok(inRed(t.session('alex').pose), 'a tap does nothing');
  t.aim('alex', 'exit', 'red', redPoints.exit);
  t.held.alex = { hold: true };
  t.run(REDROOM.exitTicks / HZ - .2);
  assert.ok(inRed(t.session('alex').pose), 'not yet');
  assert.ok(t.seat('alex').exiting! > .9 && t.seat('alex').exiting! < 1, `the ring fills (${t.seat('alex').exiting})`);
  t.held.alex = undefined;
  t.run(.2);
  assert.equal(t.seat('alex').exiting, undefined, 'letting go starts over');
  t.held.alex = { hold: true };
  t.run(REDROOM.exitTicks / HZ + .2, () => !inRed(t.session('alex').pose));
  t.held.alex = undefined;
  assert.equal(roomAt(t.session('alex').pose), 'hall', 'out after 3 s');
  // After the ice is broken a tap is enough (and silent).
  const u = setup(['alex']);
  toIce(u);
  enter(u, 'alex');
  crack(u, 'alex');
  u.use('alex', 'exit', 'red', redPoints.exit);
  assert.equal(roomAt(u.session('alex').pose), 'hall');
});

// Known bug at the time of writing (report M-024 step 6): every spot leave() tries is under 1.6 m from the hall spot,
// so with Sebi standing on it (where he comes and goes) it falls back to that very spot, on him.
test('leaving while Sebi stands at the red door puts the player beside it, not on him', () => {
  const t = setup(['alex']);
  toIce(t);
  enter(t, 'alex');
  crack(t, 'alex');
  t.inner().pose = { ...t.inner().pose, ...redPoints.hall };
  t.use('alex', 'exit', 'red', redPoints.exit);
  const me = t.session('alex').pose, s = t.sebi();
  assert.equal(roomAt(me), 'hall');
  assert.ok(Math.hypot(me.x - s.x, me.z - s.z) >= 2 * RADIUS + .5, `apart from him (${Math.hypot(me.x - s.x, me.z - s.z).toFixed(2)} m)`);
  assert.equal(blocked(me, t.room.snapshot().closed), false);
});

test('the carrier walks at 70 % and cannot hide', () => {
  const t = setup(['alex']);
  toIce(t);
  enter(t, 'alex');
  crack(t, 'alex');
  t.use('alex', 'take', 'thermostat', redPoints.ice);
  t.use('alex', 'exit', 'red', redPoints.exit);
  t.place('alex', { x: 2.5, z: 6.2, yaw: 0 });
  const from = { ...t.session('alex').pose };
  let seq = 1000;
  t.run(.5, () => false, () => t.room.input(t.socket('alex'), { x: 1, z: 0, yaw: 0, seq: ++seq }));
  const moved = Math.hypot(t.session('alex').pose.x - from.x, t.session('alex').pose.z - from.z);
  assert.ok(Math.abs(moved - WALK_SPEED * REDROOM.carrySlow * .5) < .05, `moved ${moved.toFixed(2)} m in .5 s`);
  t.hideIn('alex', 'builtInWardrobe');
  assert.equal(t.seat('alex').hidden, undefined);
});

test('the thermostat is never lost: caught in the flat or in the red room, a dropped phone, two takes in one tick', () => {
  // Caught in the flat: it goes along as far as the door of Baia 2 (M-055); the other player takes it.
  const t = setup(['alex', 'rada']);
  toIce(t);
  enter(t, 'alex');
  crack(t, 'alex');
  t.use('alex', 'take', 'thermostat', redPoints.ice);
  t.use('alex', 'exit', 'red', redPoints.exit);
  // A carrier cannot start a lecture on purpose: stand where he sees them, and wait.
  assert.ok(t.run(30, () => t.red()!.thermostat === 'floor', () => {
    const s = t.sebi();
    const at = { x: s.x - Math.sin(s.yaw) * .9, z: s.z - Math.cos(s.yaw) * .9 };
    if (t.sebi().state !== 'EjectPlayer' && !inRed(s) && !blocked(at, t.room.snapshot().closed) && roomAt(at) === roomAt(s)) t.place('alex', at);
  }), 'caught');
  const { hall } = doorSide('bath2');
  assert.ok(Math.hypot(t.red()!.at!.x - hall.x, t.red()!.at!.z - hall.z) < .6, 'in the hall, at the door he locks');
  assert.equal(t.seat('alex').carrying, undefined);
  t.use('rada', 'take', 'thermostat', t.red()!.at!);
  assert.equal(t.seat('rada').carrying, 'thermostat');
  // Phone drops: it falls where the carrier stood.
  t.room.disconnect(t.socket('rada'));
  assert.equal(t.red()!.thermostat, 'floor');
  assert.equal(t.seat('rada').carrying, undefined);

  // Caught in the red room (seen during his look, not hiding): it falls in the red room and can be taken there.
  const u = setup(['alex', 'rada']);
  toIce(u);
  enter(u, 'alex');
  crack(u, 'alex');
  // (He only looks in while the thermostat is in the ice: take it while he is already coming in.)
  u.inside.red.alarm = true;
  assert.ok(u.run(30, () => u.sebi().state === 'RedCheck' && inRed(u.sebi())), 'he comes in');
  u.use('alex', 'take', 'thermostat', redPoints.ice);
  assert.equal(u.seat('alex').carrying, 'thermostat');
  assert.ok(u.run(30, () => u.red()!.thermostat === 'floor'), 'he catches the carrier');
  assert.equal(u.red()!.thermostat, 'floor');
  assert.ok(inRed(u.red()!.at!), 'on the red room floor');
  enter(u, 'rada');
  u.use('rada', 'take', 'thermostat', u.red()!.at!);
  assert.equal(u.seat('rada').carrying, 'thermostat');

  // Two players take in the same tick: one carries it.
  const v = setup(['alex', 'rada']);
  toIce(v);
  enter(v, 'alex');
  crack(v, 'alex');
  // M-029: the door lets in one living player at a time; the take race is still checked with rada put inside.
  v.use('rada', 'red', RED.door, doorMiddle);
  assert.equal(inRed(v.session('rada').pose), false, 'the red door does not open while alex is inside');
  v.session('rada').pose = { ...redPoints.entry, yaw: Math.PI / 2 };
  const ya = v.aim('alex', 'take', 'thermostat', redPoints.ice);
  const yr = v.aim('rada', 'take', 'thermostat', redPoints.ice);
  v.room.use(v.socket('alex'), { kind: 'take', yaw: ya, id: 'thermostat' });
  v.room.use(v.socket('rada'), { kind: 'take', yaw: yr, id: 'thermostat' });
  const carriers = ['alex', 'rada'].filter((c) => v.seat(c).carrying === 'thermostat');
  assert.equal(carriers.length, 1);
});

test('a ghost\'s "show a clue": only with the thermostat in the ice and a difference unfound; 6 s; 20 s rest', () => {
  const t = setup(['alex', 'rada']);
  t.session('rada').ghost = true;
  flip(t);
  t.room.ghost(t.socket('rada'), { kind: 'ping' });
  assert.equal(t.red()!.ping, undefined, 'during the errand: nothing to show');
  assert.equal(t.seat('rada').pingIn, 0, 'nothing spent');
  t.run(60, () => t.red()?.thermostat === 'ice' && !inRed(t.sebi()));
  t.room.ghost(t.socket('rada'), { kind: 'ping' });
  const ping = t.red()!.ping!;
  assert.ok(ping && FIVE.includes(ping.id), 'a real difference lights up');
  assert.equal(ping.until - t.inside.round.elapsed, GHOST.pingTicks);
  t.room.tick();
  assert.equal(t.seat('rada').pingIn, GHOST.cooldownTicks / HZ);
  t.room.ghost(t.socket('alex'), { kind: 'ping' });
  t.run(6.1);
  assert.equal(t.red()!.ping, undefined, 'gone after 6 s');
  t.room.ghost(t.socket('rada'), { kind: 'ping' });
  assert.equal(t.red()!.ping, undefined, 'still resting');
  t.run(14);
  const real = FIVE;
  t.inside.red.found = real.slice(0, REDROOM.need - 1);
  t.room.ghost(t.socket('rada'), { kind: 'ping' });
  assert.ok(real.slice(REDROOM.need - 1).includes(t.red()!.ping!.id), 'one of those still unfound');
  t.run(21);
  t.inside.red.found = real.slice(0, REDROOM.need);
  t.room.ghost(t.socket('rada'), { kind: 'ping' });
  assert.equal(t.red()!.ping, undefined, 'the ice is broken: nothing left to show');
});

test('a rematch resets the red door, the ice, the carrier and the ring', () => {
  const t = setup(['alex']);
  toIce(t);
  enter(t, 'alex');
  crack(t, 'alex');
  t.use('alex', 'take', 'thermostat', redPoints.ice);
  t.inside.round.fail();
  t.room.tick();
  assert.equal(t.room.snapshot().phase, 'lost');
  assert.equal(t.room.navigate('replay').ok, true);
  const { drawn, ...rest } = t.inside.red;
  assert.equal(drawn.length, RED_DRAW.wrong);
  assert.deepEqual(rest, { thermostat: 'wall', found: [], opened: false, alarm: false, wrong: 0 });
  assert.equal(t.session('alex').carrying, undefined);
  assert.equal(t.session('alex').exiting, undefined);
  assert.equal(t.room.snapshot().red, undefined);
  assert.equal(t.room.snapshot().closed.includes(RED.door), false);
  assert.equal(inRed(t.session('alex').pose), false);
});

// Known bug at the time of writing (report M-024 step 6): Room.tick() runs leaving() after Sebi's tick and clears the
// noises right after, so the creak of a forced red door never reaches him.
test('the creak of the forced red door is heard (he turns toward it)', () => {
  const t = setup(['alex']);
  toIce(t);
  // He hunts in the hall, a few metres from the red door, when the door creaks.
  t.inner().pose = { ...t.inner().pose, x: 5.4, z: 9.0 };
  enter(t, 'alex');
  t.aim('alex', 'exit', 'red', redPoints.exit);
  t.held.alex = { hold: true };
  t.run(REDROOM.exitTicks / HZ + .2, () => !inRed(t.session('alex').pose), () => { t.inner().pose = { ...t.inner().pose, x: 5.4, z: 9.0 }; });
  t.held.alex = undefined;
  assert.equal(inRed(t.session('alex').pose), false);
  t.place('alex', parked);
  t.run(.2);
  assert.equal(t.sebi().state, 'Investigate', `he heard the creak (${t.sebi().state})`);
});

test('M-029: one at a time in the red room; a player whose phone dropped inside does not lock it', () => {
  const t = setup();
  toIce(t);
  (t.inside as unknown as { director: { nextAt: number } }).director.nextAt = Infinity;
  enter(t, 'alex');
  assert.equal(t.red()?.inside, 'alex');
  // Rada at the door: refused.
  t.use('rada', 'red', RED.door, doorMiddle);
  assert.ok(!inRed(t.session('rada').pose), 'rada waits outside');
  // Alex's phone drops: the door is free again.
  t.room.disconnect(t.socket('alex'));
  t.room.tick();
  assert.equal(t.red()?.inside, undefined);
  enter(t, 'rada');
});

test('M-043: 200 draws, five of the ten each time, at most three as in the round before, and all ten come up', () => {
  assert.equal(clues.length, 10);
  const ids = clues.map((c) => c.id), random = seeded(43), count = new Map<string, number>();
  let last: string[] = [], most = 0;
  for (let round = 0; round < 200; round++) {
    const drawn = drawClues(last, random);
    assert.equal(new Set(drawn).size, 5);
    assert.ok(drawn.every((id) => ids.includes(id)));
    const repeats = drawn.filter((id) => last.includes(id)).length;
    assert.ok(repeats <= 3, `round ${round}: ${repeats} repeats`);
    most = Math.max(most, repeats);
    for (const id of drawn) count.set(id, (count.get(id) ?? 0) + 1);
    last = drawn;
  }
  assert.equal(most, 3);
  for (const id of ids) assert.ok(count.get(id)! >= 70 && count.get(id)! <= 130, `${id}: ${count.get(id)} of 200`);
  // A random that is stuck still ends.
  for (const stuck of [0, .999]) assert.equal(drawClues(drawClues([], () => stuck), () => stuck).length, 5);
});

test('M-043: the room remembers its last draw over "Joacă din nou", and a refresh keeps the round\'s draw', () => {
  const t = setup(['alex']);
  let last = t.inside.red.drawn;
  for (let round = 0; round < 30; round++) {
    t.inside.round.fail();
    t.room.tick();
    assert.equal(t.room.navigate('replay').ok, true);
    const drawn = t.inside.red.drawn;
    assert.equal(new Set(drawn).size, 5);
    assert.ok(drawn.filter((id) => last.includes(id)).length <= 3);
    last = [...drawn];
  }
  t.inside.sebi = new Sebi(0, { random: seeded(7) });
  t.place('alex', parked);
  toIce(t);
  assert.deepEqual(t.red()!.drawn, last, 'the screens get the draw');
  t.room.disconnect('p0');
  t.run(1);
  const back = t.room.join('p0', 'REDD', t.tokens[0]);
  assert.ok(back.ok && back.character === 'alex');
  assert.deepEqual(t.red()!.drawn, last, 'the same five after a refresh');
});

test('M-043: each of the ten can be used; drawn it cracks the ice, not drawn it is a wrong touch, whatever it was last round', () => {
  for (const { id } of clues) {
    const t = setup(['alex']);
    t.inside.red.drawn = clues.map((c) => c.id).filter((other) => other !== id).slice(0, 5);
    toIce(t);
    enter(t, 'alex');
    t.use('alex', 'clue', id, clue(id));
    assert.deepEqual([t.red()!.found, t.red()!.wrong], [[], 1], `${id}: ordinary this round`);
    assert.ok(t.run(10, () => t.sebi().state === 'RedCheck'), `${id}: he comes`);
    const u = setup(['alex']);
    u.inside.red.drawn = [id, ...clues.map((c) => c.id).filter((other) => other !== id).slice(0, 4)];
    toIce(u);
    enter(u, 'alex');
    u.use('alex', 'clue', id, clue(id));
    assert.deepEqual([u.red()!.found, u.red()!.wrong], [[id], 0], `${id}: wrong in this room`);
  }
});

test('M-043: the blanket and the window leave the two hiding spots alone', () => {
  const near = (id: string) => hideSpots.find((spot) => spot.id === id)!.box;
  for (const id of ['redBed', 'redCurtain']) {
    const b = near(id);
    let floor = 0, first = 0;
    for (let x = b.x - .9; x <= b.x + b.w + .9; x += .1) {
      for (let z = b.z - .9; z <= b.z + b.d + .9; z += .1) {
        if (blocked({ x, z }, []) || !canHide({ x, z }, id)) continue;
        floor++;
        const middle = { x: b.x + b.w / 2, z: b.z + b.d / 2 };
        const top = [0, .3, -.3, .6, -.6].some((turn) => targetsInView({ x, z }, facing({ x, z }, middle) + turn, { act: 3,
          red: { thermostat: 'ice', found: [] } })[0]?.kind === 'hide');
        if (top) first++;
      }
    }
    assert.ok(first / floor > .9, `${id}: HIDE from ${first} of ${floor} places`);
  }
});
