// Pacing simulation (M-024, radiators since M-026): whole rounds through the real Room with three walking bots that
// play like a decent team, to see how long a run takes (design: the flip near minute 7, the win near minute 12,
// inside 10-14). The bots only use what a player has: joystick input, USE (tap and hold), hiding, holding breath,
// lecture answers.
//   all     open closed radiators (USE held 2.5 s on the valve), never while Sebi can see them; hide in his signs and
//           hunts when he is near
//   heater  switches the thermostat back on after Sebi, or holds 6 s to pull his tape off; it finds a moved
//           thermostat when the TV names the room, or after looking for 20 s
//   helper  closes windows; helps with the thermostat from act 2
//   lurer   opens a tap when Sebi heads for the thermostat
// From the flip: heater and helper go through the red door, find three differences (now and then a wrong one),
// hide and hold their breath when he looks in, carry the thermostat back and hang it; then all three heat again.
// M-032, the climb (every living bot, together): to the landing, up once the way is open; on floors 1-3 open the
// furniture of the room the TV names piece by piece until the floor's item shows; on the top floor walk the rooms and notice
// the anomaly only when near it and roughly facing it (and on some visits not at all); hide from Sebi as in act 3;
// pick the thermostat up where its carrier was caught. At home: hang it, and use the floors' items.
// M-042, the puzzles of floors 1-3: one bot fetches the item, the others wait on the landing; what one reads is said
// aloud after a few seconds of talking. Toys: slowly along the quiet path, now and then a careless crossing. Bunica:
// stand still when the TV warns, now and then too late. Padlock: everyone reads their own digits off the walls, then
// one types the code, now and then a wrong one.
// M-052, the last landing: the bot nearest to the lift presses its button (PRESS=0: nobody does), then they wait for the
// door of 23. LIFT=0: no screen has him, the door is open at once.
// Run: node scripts/sim-run.ts [rounds] [players 1-4, default 3]     Prints one line per round and the spread.
// M-030: with one bot it does every job (windows too); a fourth bot is a second helper.
import { FRIEND, FRIENDS_TURN } from '../shared/friendplace.ts';
import { pathToFileURL } from 'node:url';
import { offCameras, WAYS } from '../shared/haunt.ts';
import { Room } from '../server/room.ts';
import { readLayout } from '../server/layout.ts';
import { useLayout } from '../shared/level/layout.ts';
import type { Scare, Snapshot } from '../shared/protocol.ts';
import { KINDS } from '../server/scares.ts';
import { PLAYER_LINES } from '../shared/player-lines.ts';
import { doorSide, route, sees } from '../server/navigation.ts';
import { HAUNT, ACTS, CHARACTERS, EJECT, HZ, ITEMS, LAMP, LOCKUP, PACE, REDROOM, ROUND, WALK_SPEED, KEY } from '../shared/constants.ts';
import { heaters, inRed, landmarks, mountPoint, mounts, onStairs, RED, roomAt, rooms, stairPoints, taps, windows, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, canHide, distanceTo, doorsInReach, heaterInReach, hideSpots, mountStand, spotRoom, standSpot, targetsInView, throughWall, windowInReach } from '../shared/level/motion.ts';
import { containers, frontPoint, itemTargets, type Container, type ItemKind } from '../shared/level/items.ts';
import { LIFT_SCENE } from '../shared/adita/story.ts';
import { digitSpot, lights } from '../shared/level/digits.ts';
import { handlePlace, lampFoot, lampSpot } from '../shared/level/lamp.ts';
import { ANOMALIES, DIGIT_ROOMS, floorOf, HOME, PADLOCK, SEARCHED, TOP, GRANNY } from '../shared/level/stairs.ts';
import { ANVIL, FINALE } from '../shared/finale.ts';
import { clearLine } from '../shared/level/plush.ts';
import { climbTo as overStairs } from './climb.ts';
import { nooks, redPoints, type NookId } from '../shared/level/red.ts';
import { partOf, turnOf, type ChaseView } from '../shared/chases.ts';
import { ACT1_CHASES } from '../shared/chases-act1.ts';
import { chaseOf } from '../shared/moment.ts';
import { listening } from '../shared/door.ts';

import { KEY_LIES, RED_KEY, STORY } from '../shared/rhythm.ts';

const rounds = Number(process.argv[2]) || 20;
// FROM=<n>: start at round n (the same seeds as in one long series), to split a series over several processes.
const first = Number(process.env.FROM) || 0;
const players = Math.min(4, Math.max(1, Number(process.argv[3]) || 3));
// PACE=<seconds>: try another seconds-per-degree for this player count (tuning only; the game reads shared/constants.ts).
// M-145: VISIT=6: his visits after 16 °C begin after so many seconds, and nobody goes through the red door in the first minute: the bots are out of the flat before an ordinary one.
if (process.env.VISIT) for (const key of ['awayTicks', 'awaySoloTicks', 'leastTicks', 'leastSoloTicks'] as const) (HAUNT as unknown as Record<string, number[]>)[key] = [+process.env.VISIT * HZ, (+process.env.VISIT + 2) * HZ];
if (process.env.PACE) (PACE as unknown as number[])[players - 1] = Number(process.env.PACE);
/** How often a bot touches a wrong object, and how good it is at everything else. */
/** M-108: SEARCH=20: seconds at each clue of the red room; people take longer than a bot's 7. */
const SKILL = {
  /** M-115a: how long until it throws, how far off (radians, both sides together), how long until it takes it. */
  tapRate: +(process.env.TAPS ?? 4.5), /** M-115b: touches a second in the quiet, by mistake. */ fidget: +(process.env.FIDGET ?? .06), /** M-128: how often a press of a chase comes in time, and a choice at all. */ pressHit: +(process.env.CHASE ?? .85), /** Ticks a press in the struggle is off, spread as a person's (3.8: 85 of 100 within a quarter of a second). */ spread: +(process.env.SPREAD ?? 3.8), answers: .95, throwTicks: .7 * HZ, throwOff: .5, grabTicks: .4 * HZ,
  searchTicks: +(process.env.SEARCH ?? 7) * HZ, reactTicks: 1.5 * HZ, findTicks: 20 * HZ,
  /** How often the team catches the TV naming the thermostat's new room in its 2 s. */
  catchShown: .6,
  /** Act 3 hunts: the cameras lose him; a bot still hears/sees him this close. */
  hearRange: 4,
  /** M-032: how long a bot looks into a piece it opened; how near and how far off its facing (radians) the top
   *  floor's anomaly catches its eye; how long it looks around a room; how often one of them does not see that a
   *  thing is wrong. */
  lookTicks: 1.5 * HZ, noticeRange: 4, noticeAngle: .9, noticeTicks: .5 * HZ, aroundTicks: 3 * HZ, missAnomaly: .3,
  /** M-042: seconds of reading and talking before anybody moves (alone: reading only); how long the TV's warning takes to sink in, and how long when they miss it (the
   *  grace ends 1 s after it starts), and how often they do; looking at a digit and saying it; typing a code, and how often a digit is wrong. */
  talkTicks: 4 * HZ, readTicks: 2 * HZ, freezeTicks: [.3 * HZ, .8 * HZ], lateTicks: [1 * HZ, 1.6 * HZ], late: .15, unaware: .5,
  /** M-119: turning the dial of her TV (its whole way is 2, a second; M-208), how long until the eye knows that it got worse; from her laugh to the hand on the string, how often it is still on it when she stops. */
  turn: .4, earTicks: .45 * HZ, tugAfter: [.35 * HZ, .9 * HZ], greedy: .06, contractTicks: 7 * HZ, startleTicks: .5 * HZ,
  digitTicks: 2.5 * HZ, typeTicks: 3.5 * HZ, wrongCode: .15,
  /** M-109: how long it looks at what a colour of the lamp does before the next one. */
  lampTicks: 3 * HZ,
  /** M-053: at Sebi's warning they run for the nearest hiding place, after a moment (alone or not); some are too late, one in the bathroom
   *  hears nothing; some let their breath go. */
  hideAfter: [.8 * HZ, 2.5 * HZ], hideLate: .12, lateAfter: [4 * HZ, 7 * HZ], bathroom: .06, bathAfter: [10 * HZ, 16 * HZ], breathSlip: .08,
  /** M-055, locked in Baia 2: seconds until it tries the door; how close it lets him come before it stops banging (it hears him; the last push waits longer), and
   *  how often it never listens; how often a friend comes to the door, and after how long; out again: how long until it has seen him
   *  and turned the torch on him, how far off it aims (radians), and how often it only runs; how often it gropes about
   *  in the dark after it before it finds a hiding place, and how often it lets its breath go in there. */
  lockTalk: [3 * HZ, 10 * HZ], listens: 2, lastPush: 3.5, deaf: .25, helps: .5, helpAfter: [6 * HZ, 14 * HZ], turnAfter: [.5 * HZ, 2 * HZ], aimOff: .25, runs: .3,
  fleeLate: .5, fleeAfter: [1 * HZ, 3 * HZ], fleeLateAfter: [8 * HZ, 20 * HZ], fleeSlip: .15,
  /** M-044: reading a notebook page out loud (the phone shows nothing else meanwhile). */
  pageTicks: 8 * HZ } as const;
/** M-055: a player locked in: which bot, which time for them, when, when they got out, with the light or not, helped from the hall, and the end. */
interface Capture { who: number; n: number; at: number; out?: number; way: string; helped?: true; end?: 'free' | 'caught' | 'clock' | 'again' | 'round' }
/** M-044: PAGES=0: nobody looks for the notebook's pages. */
const SEEK = process.env.PAGES !== '0';
/** M-110: THINGS=0: nobody uses the wrench and the oil. */
const THINGS = process.env.THINGS !== '0';

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const middle = (b: { x: number; z: number; w: number; d: number }) => ({ x: b.x + b.w / 2, z: b.z + b.d / 2 });
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const face = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** Free floor within reach of a red-room object, as near the middle of the room as possible. */
const redMiddle = { x: 30 + landmarks.patrol.sebi.x, z: landmarks.patrol.sebi.z };
function standBy(clue: { x: number; z: number; reach: number }): Point {
  let best: Point = redMiddle, score = Infinity;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
    for (let d = .5; d <= clue.reach - .2; d += .2) {
      const at = { x: clue.x + Math.cos(angle) * d, z: clue.z + Math.sin(angle) * d };
      if (blocked(at, []) || !route(redMiddle, at).length) continue;
      const value = far(at, redMiddle);
      if (value < score) { best = at; score = value; }
    }
  }
  return best;
}

/** Where to stand to use a fixture: free floor reachable from the room's middle where `ok` holds, as near the
 *  fixture as possible (the plain approach point can be inside furniture). */
type Box = { x: number; z: number; w: number; d: number };
function standAt(box: Box, room: RoomId, ok: (at: Point) => boolean): Point {
  let best: Point = approach(box, room), score = Infinity;
  for (let x = box.x - 2.5; x <= box.x + box.w + 2.5; x += .05) {
    for (let z = box.z - 2.5; z <= box.z + box.d + 2.5; z += .05) {
      const at = { x, z }, d = distanceTo(at, box);
      if (d < .3 || d >= score || blocked(at, []) || !ok(at) || !route(landmarks.patrol[room], at).length) continue;
      best = at; score = d;
    }
  }
  return best;
}
/** The point of a fixture to look at: its nearest point (the middle of a long radiator can be out of view). */
const nearest = (box: Box, from: Point) => ({ x: Math.min(Math.max(from.x, box.x), box.x + box.w), z: Math.min(Math.max(from.z, box.z), box.z + box.d) });
/** M-032: where the top floor is looked around from: every room's patrol point (not Andrei's: the red door), and the
 *  hall's other arm, which the wall inside it hides from the first. */
const lookouts: { id: string; room: RoomId; at: Point }[] = [
  ...rooms.filter((r) => r.id !== RED.door).map((r) => ({ id: r.id, room: r.id, at: landmarks.patrol[r.id] })),
  { id: 'hallEast', room: 'hall', at: { x: 7.7, z: 6.5 } },
];
/** M-032: where to stand to open a piece, to take an item lying in or out of one, and to use the anomaly. Worked out
 *  when first needed (after the layout is applied). */
const stands = new Map<string, Point>();
function stand(key: string, at: Point, room: RoomId, ok: (from: Point) => boolean): Point {
  let found = stands.get(key);
  if (!found) stands.set(key, found = standAt({ x: at.x, z: at.z, w: 0, d: 0 }, room, (from) => roomAt(from) === room && ok(from)));
  return found;
}
const noItems = { open: [], things: [], tv: { living: false } };
const openStand = (c: Container) => stand('open:' + c.id, frontPoint(c), c.room,
  (from) => itemTargets(from, face(from, frontPoint(c)), { items: noItems }).some((t) => t.kind === 'open' && t.id === c.id));
const pickStand = (thing: Point) => stand(`pick:${thing.x.toFixed(2)},${thing.z.toFixed(2)}`, thing, roomAt(thing),
  (from) => far(from, thing) <= ITEMS.pickReach - .1 && !throughWall(from, { x: thing.x, z: thing.z, w: 0, d: 0 }));
const oddStand = (odd: typeof ANOMALIES[number]) => stand('odd:' + odd.id, odd, odd.room,
  (from) => targetsInView(from, face(from, odd), { act: 3, stairs: { floor: TOP, gate: false, odd: [odd.id] } })
    .some((t) => t.kind === 'anomaly'));
/** M-042: where a room's digit hangs, and where to read it from. */
type DigitPlace = { room: RoomId; spot: number };
const digitStands = new Map<string, Point>();
/** The first place in the room, coming from the landing, that sees it from the front, at most 2.1 m away: from there its light drives the cockroaches off (M-051). */
const digitStand = (place: DigitPlace) => {
  const { room } = place, at = digitSpot(place), n = at.normal, key = room + place.spot;
  let best = digitStands.get(key), score = Infinity;
  if (best) return best;
  for (let x = at.x - 2.1; x <= at.x + 2.1; x += .15) for (let z = at.z - 2.1; z <= at.z + 2.1; z += .15) {
    const from = { x, z }, d = far(from, at), front = (x - at.x) * n.x + (z - at.z) * n.z;
    if (d > 2.1 || front < d * .5 || blocked(from, []) 
      || [-.36, 0, .36].some((dx) => [-.36, 0, .36].some((dz) => roomAt({ x: x + dx, z: z + dz }) !== room)) || !lights({ ...from, yaw: face(from, at) }, place)) continue;
    const way = route(stairPoints.arrive[0], from);
    const length = way.reduce((sum, p, k) => sum + far(p, way[k - 1] ?? stairPoints.arrive[0]), 0);
    if (way.length && length < score) { best = from; score = length; }
  }
  digitStands.set(key, best ??= landmarks.patrol[room]);
  return best;
};
/** M-053: where to crawl into a hiding place from. */
const hideStands = new Map<string, Point>();
const hideStand = (id: string) => {
  let at = hideStands.get(id);
  if (!at) hideStands.set(id, at = standSpot(id, landmarks.patrol[spotRoom.get(id)!]));
  return at;
};
/** M-055: the same with room to spare: `standSpot` is right at the edge of the reach, and a bot that stops a few centimetres short stands there in the open. */
const closeStands = new Map(hideSpots.filter((s) => !s.id.startsWith('red')).map((s) => [s.id, standAt(s.box, spotRoom.get(s.id)!, (at) => canHide(at, s.id))]));
const windowStands = new Map(windows.map((w) => [w.room, standAt(w.box, w.room, (at) => windowInReach(at, [w.room])?.room === w.room)]));
const heaterStands = new Map(heaters.map((h) => [h.room, standAt(h.box, h.room as RoomId, (at) => heaterInReach(at)?.room === h.room)]));

/** M-180: before the nightstand with the key, and before the fridge. */
const KEY_STAND = standAt({ x: KEY_LIES.x - .14, z: KEY_LIES.z - .14, w: .28, d: .28 }, 'sebi', (at) => far(at, KEY_LIES) < 1 && !throughWall(at, { x: KEY_LIES.x, z: KEY_LIES.z, w: 0, d: 0 }));
const fridge = containers.find((c) => c.id === 'fridge')!, FRIDGE_STAND = standAt(fridge.box, 'kitchen', (at) => far(at, frontPoint(fridge)) < .9);
/** M-119: beside her TV, and at the arm of her chair. */
const AERIAL_STAND = { x: 9.75, z: 1.42 }, STRING_STAND = { x: 9.95, z: 3.72 };

interface Bot {
  was?: Point; stood?: number;
  socket: string; role: 'heater' | 'helper' | 'lurer'; path: Point[]; goal?: Point; wait: number; seq: number;
  /** The red-room object it is looking for, and how long it still searches. */
  clue?: string; search: number; away: number; /** M-201: when they come out after he has gone. */ out?: number;
  /** The radiator it is on its way to open. */
  radiator?: RoomId;
  /** M-032: the piece it is searching or the lookout it is looking around from, how long it still looks, and how
   *  long the anomaly has been in front of it. */
  piece?: string; lookout?: string; odd?: string; look: number; notice: number;
  /** The TV tick it stops at (`still`) once the warning has sunk in. */
  warned?: number; still: number;
  /** The room it looks for a digit of the padlock in. */
  digit?: RoomId;
  /** M-119: which way it turns the dial, since when, and the best picture on the way; from when it pulls in her laugh number `heard`, and until when. */
  aim?: { dial: number; way: number; best: number; at: number }; tug?: { heard: number; from: number; till: number };
  /** M-053: what it does about this visit of Sebi's: from when, where to, and whether its breath holds. */
  plan?: { from: number; spot?: string; lets: boolean };
  /** M-044: how long the page has been up. */
  read: number;
  /** M-115a: where it runs with the thermostat, and till when it wants to go there. */
  flee?: Point; fleeAt?: number;
}

const freshStats = () => ({ /** M-123: deaths, and the ticks from each checkpoint to the loss that was played again. */ deaths: 0, again: [] as { place: string; ticks: number }[], ten: 0, flip: 0, ice: 0, broken: 0, hung: 0, end: 0, lectures: 0, captures: [] as Capture[], ghosts: 0, wrong: 0, windows: 0, lures: 0,
  opened: 0, offs: 0, moves: 0, radiatorTicks: 0, polls: 0, stars: undefined as number | undefined, changes: '', scares: undefined as Room['scares'] | undefined, house: '', shades: undefined as Room['shades'] | undefined, chatter: undefined as Room['chatter'] | undefined, sebiLines: [] as string[], result: 'clock' as string,
  // M-032: the tick the climb first showed each floor (0 = the front door opens), when it ended (the door shuts),
  // whether the top floor sent them back, the last floor reached, and why a lost round was lost.
  pages: 0, slips: [0, 0, 0], /** M-119: her evening: adverts, looks, attacks at the end, throws. */ hers: { breaks: 0, glances: 0, ends: 0, grips: 0 }, floorAt: [] as number[], climbEnd: 0, slam: 0, all: 0, floor: -1, lost: '',
  // M-053: warnings and visits per floor, lectures that came of them.
  warned: [0, 0, 0], visits: [0, 0, 0], caught: 0, sweep: undefined as string | undefined,
  /** M-110: since when the wrench is on; oil poured, and how often he slipped on it. */
  wrench: 0, oil: 0, fell: 0, dazed: 0,
  /** M-145: the chases: which, the way through it, whether they got away. */
  chases: [] as { id: string; who: string; since: number; till: number; parts: string[]; won?: boolean }[],
  /** M-130: act 1's chases: which, the minute, how it ended. */
  act1: [] as string[] });
type Stats = ReturnType<typeof freshStats>;

/** M-030: the bots, attachable to any Room with a round running: `sockets[i]` plays CHARACTERS[i]. Each server tick:
 *  before() (they read the snapshot and send input and USE like phones), room.tick(), after() (stats; false once the
 *  round ended). logs/m030 uses it to play a round through the real server while the phone pages are joined. */
export function drive(room: Room, sockets: string[], index: number, going?: Stats) {
  const random = seeded(4000 + index);
  const bots: Bot[] = (['heater', 'helper', 'lurer', 'helper'] as const).slice(0, sockets.length).map((role, i) =>
    ({ socket: sockets[i], role, path: [], wait: 0, seq: 1e6, search: 0, away: 0, look: 0, notice: 0, still: 0, read: 0 }));
  /** M-128: the chased one presses in time or too late, chooses by chance, and holds. */
  const pressing = new Map<string, number>(), learnt = new Set<string>();
  function chased(it: ChaseView, socket: string, who: string, tick: number) {
    // (M-197, M-198: whose button it is.)
    if ((it.id === 'hammer' ? it.who : turnOf(it)) !== who || it.end) return;
    const part = partOf(it), plan = (key: string, make: () => number) => { if (!pressing.has(key)) pressing.set(key, make()); return pressing.get(key)!; };
    if (part.do === 'choose' && it.picked === undefined && tick >= plan('c' + it.at, () => random() < SKILL.answers ? it.at + HZ + Math.floor(random() * HZ) : Infinity)) room.chaseAct(socket, { part: it.part, at: tick, pick: learnt.has(it.id) || random() < .5 ? 0 : 1 });
    // At the hammer the first way is the right one: whoever has seen a hand under it does not put one there again.
    if (it.id === 'hammer' && it.picked === 1) learnt.add(it.id);
    if (part.do === 'hold' && !it.held) room.chaseAct(socket, { part: it.part, at: tick, hold: true });
    for (const mark of it.marks ?? []) if (mark.hit === undefined && tick >= plan('m' + mark.at, () => mark.at + (it.id === 'struggle' ? Math.round(Math.max(-14, Math.min(12, SKILL.spread * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())))) : random() < SKILL.pressHit ? 0 : -9))) room.chaseAct(socket, { part: it.part, at: tick });
  }
  const all = (room as unknown as { sessions: Map<string, { socket: string | null; pose: Point & { yaw: number } }> }).sessions;
  const sessions = sockets.map((socket) => [...all.values()].find((session) => session.socket === socket)!);
  const stats = going ?? freshStats();
  // M-032: what the team knows about the flight it is on (forgotten on every arrival).
  let visit = { since: -1, searched: new Set<string>(), visited: new Set<string>(), blindTo: new Map<string, boolean>(), at: 0, told: new Map<number, number>(), looked: new Set<RoomId>(), slipped: 0, wrong: false };
  let lastPoll = 0;
  // Where the thermostat hangs, since when, and whether the team saw where it went (the TV names it for 2 s).
  let statRoom = 'sebi', movedAt = -Infinity, statSeen = true, openBefore = 0, wasOn = true;
  // Where the TV last showed him (the cameras lose him in act 3 hunts).
  let lastSeen: Point = { x: 0, z: 0 };
  let cold = 0;
  let lectureSeen = '', asked = { key: '', at: 0 };

  function walk(bot: Bot, pose: Point, to: Point, run = false) {
    // M-128: put somewhere else (he had them, a chase), or no step nearer for a second: the old way no longer fits.
    if (bot.was && far(bot.was, pose) > .6) bot.goal = undefined;
    if (!bot.was || far(bot.was, pose) > .01) bot.stood = 0; else if (++bot.stood! > HZ) { bot.goal = undefined; bot.stood = 0; }
    bot.was = { x: pose.x, z: pose.z };
    if (!bot.goal || far(bot.goal, to) > .05 || !bot.path.length) {
      bot.goal = to;
      bot.path = route(pose, to);
      if (!bot.path.length) bot.path = [to];
    }
    while (bot.path.length > 1 && far(pose, bot.path[0]) < .25) bot.path.shift();
    const next = bot.path[0];
    const d = far(pose, next);
    if (d < .12) return { x: 0, z: 0, yaw: face(pose, to), there: far(pose, to) < .3 };
    const pace = run ? 1 : .6;
    return { x: (next.x - pose.x) / d * pace, z: (next.z - pose.z) / d * pace, yaw: face(pose, next), there: false };
  }

  /** M-102: on the stairs: straight at the next point, no route. */
  const march = (pose: Point, to: Point) => { const d = far(pose, to); return { x: d < .05 ? 0 : (to.x - pose.x) / d, z: d < .05 ? 0 : (to.z - pose.z) / d, yaw: face(pose, to), there: false }; };

  /** M-042: a walk on the climb: in Bunica's room it stops for the adverts (once it has learnt that). */
  function step(bot: Bot, pose: Point, to: Point, state: Snapshot, tick: number) {
    const puzzle = state.stairs!.puzzle;
    if (puzzle?.kind === 'adverts') {
      const inside = roomAt(pose) === 'living';
      // M-119: out of the dark, right behind them: a moment of nothing.
      if (inside && puzzle.tv === 'off' && puzzle.granny.act === 'chase' && state.tick - puzzle.granny.since < SKILL.startleTicks) return { x: 0, z: 0, yaw: face(pose, to), there: false };
      // M-049: she is up: out of there, all of them.
      if (inside && ['stand', 'chase', 'hold', 'throw'].includes(puzzle.granny.act)) return walk(bot, pose, { x: 7.95, z: 6 }, true);
      if (puzzle.tv === 'show') bot.warned = undefined;
      else if (bot.warned === undefined) {
        // Nobody is told the rule: in the first break of the evening half of them walk on.
        const [from, till] = puzzle.breaks === 1 && random() < SKILL.unaware ? [6 * HZ, 6 * HZ] : random() < SKILL.late ? SKILL.lateTicks : SKILL.freezeTicks;
        bot.warned = tick;
        bot.still = tick + from + random() * (till - from);
      }
      // Inside they freeze, in the hall they wait for the show.
      const next = bot.path[0];
      if (bot.warned !== undefined && (inside ? tick >= bot.still : next && roomAt(next) === 'living' && far(pose, next) < 1)) {
        return { x: 0, z: 0, yaw: face(pose, to), there: false };
      }
    }
    return walk(bot, pose, to);
  }

  /** M-109, the coloured lamp: one keeps the lamp and tries its colours; the others follow what comes out. Alone it does it all. */
  function lamplight(bot: Bot, i: number, puzzle: Extract<NonNullable<NonNullable<Snapshot['stairs']>['puzzle']>, { kind: 'lamp' }>, pose: Point & { yaw: number }, hands: number[], tick: number) {
    const lamp = lampSpot(), foot = lampFoot(), door = handlePlace(), { handle, colour, need } = puzzle, order = [...hands].sort((a, b) => a - b);
    const holder = handle.by && CHARACTERS.indexOf(handle.by), keeper = order.find((k) => k !== holder || order.length === 1)!;
    const stand = { x: door.x - .25, z: door.z + .5 };
    // Whoever has the handle waits at the door, and holds USE there in the red light.
    if (holder === i && (colour === 'red' || keeper !== i)) {
      const intent: ReturnType<typeof walk> & { hold?: boolean } = walk(bot, pose, stand);
      if (far(pose, stand) < .3) { intent.yaw = face(pose, door); intent.hold = colour === 'red' && ++bot.look > HZ; } else bot.look = 0;
      return intent;
    }
    if (keeper === i && (colour === 'plain' || colour !== need)) {
      const intent = walk(bot, pose, foot);
      if (far(pose, foot) < .35) {
        intent.yaw = face(pose, lamp);
        // It looks at what this colour does before it tries the next.
        if (++bot.look > (colour === 'plain' ? SKILL.reactTicks : SKILL.lampTicks)) { bot.look = 0; room.use(bot.socket, { kind: 'lamp', yaw: intent.yaw, id: 'lamp' }); }
      }
      return intent;
    }
    if (tick - puzzle.since < SKILL.reactTicks) return { x: 0, z: 0, yaw: pose.yaw };
    const goer = order.find((k) => k !== keeper) ?? keeper;
    if (colour === 'yellow' && need === 'yellow' && goer === i) return walk(bot, pose, stand);
    if (colour === 'blue' && !handle.by && goer === i) {
      const at = pickStand(handle), intent = walk(bot, pose, at);
      if (far(pose, handle) <= LAMP.handleReach && far(pose, at) < .35) { intent.yaw = face(pose, handle); room.use(bot.socket, { kind: 'handle', yaw: intent.yaw, id: 'handle' }); }
      return intent;
    }
    return walk(bot, pose, keeper === i ? foot : stairPoints.arrive[i]);
  }

  /** M-119, Bunica's evening: one at the dial, by what the picture does; one at the string, while she laughs; alone, both in turn. */
  function evening(bot: Bot, i: number, puzzle: Extract<NonNullable<NonNullable<Snapshot['stairs']>['puzzle']>, { kind: 'adverts' }>, state: Snapshot, pose: Point & { yaw: number }, hands: number[], tick: number) {
    const alone = hands.length === 1, open = puzzle.key.out !== undefined, show = puzzle.tv === 'show' && puzzle.granny.act === 'sit', mine = hands.indexOf(i);
    if (mine > 1) return step(bot, pose, stairPoints.arrive[i], state, tick);
    const holds = puzzle.aerial.by === CHARACTERS[i];
    if (mine === 1 || alone && (holds ? puzzle.signal < .97 : puzzle.signal < .5)) {
      bot.tug = undefined;
      const go = step(bot, pose, AERIAL_STAND, state, tick);
      if (far(pose, AERIAL_STAND) > .15 || !show) { if (!show) bot.aim = undefined; return go; }
      const aim = bot.aim ??= { dial: puzzle.aerial.angle, way: random() < .5 ? -1 : 1, best: 0, at: tick };
      if (holds && puzzle.signal < .93) {
        if (puzzle.signal > aim.best - .02) { aim.best = Math.max(aim.best, puzzle.signal); aim.at = tick; }
        // It got worse, or nothing changes: the other way (further each time, or it would never leave a dead place).
        else if (tick - aim.at > SKILL.earTicks) { aim.way *= -1; aim.best = puzzle.signal; aim.at = tick; }
        // The dial's end: back, whatever the picture is there (M-210: at an end the picture stands still, and it stood there for good).
        if (Math.abs(aim.dial) >= 1 && aim.way === Math.sign(aim.dial)) { aim.way *= -1; aim.best = 0; aim.at = tick; }
        aim.dial = Math.max(-1, Math.min(1, aim.dial + aim.way * SKILL.turn / HZ));
      } else aim.best = 0;
      return { x: 0, z: 0, yaw: face(pose, GRANNY.set), hold: true, on: 'aerial:' + GRANNY.aerial, dial: aim.dial };
    }
    bot.aim = undefined;
    if (open) {
      const cabinet = containers.find((c) => c.id === SEARCHED)!, at = stand('search', frontPoint(cabinet), cabinet.room, (from) => far(from, frontPoint(cabinet)) < .75), go: { x: number; z: number; yaw: number; hold?: boolean } = step(bot, pose, at, state, tick);
      if (far(pose, at) < .35) { go.yaw = face(pose, frontPoint(cabinet)); go.hold = show && ++bot.look > SKILL.lookTicks; } else bot.look = 0;
      return go;
    }
    const go: { x: number; z: number; yaw: number; hold?: boolean } = step(bot, pose, STRING_STAND, state, tick);
    if (far(pose, STRING_STAND) > .15 || !show) { bot.tug = undefined; return go; }
    const { laugh } = puzzle;
    if (laugh && state.tick - laugh.since < KEY.laughTicks / 2 && bot.tug?.heard !== laugh.n) {
      const from = tick + SKILL.tugAfter[0] + random() * (SKILL.tugAfter[1] - SKILL.tugAfter[0]);
      bot.tug = { heard: laugh.n, from, till: random() < SKILL.greedy ? from + 9 * HZ : from + KEY.pullTicks + .3 * HZ };
    }
    return { x: 0, z: 0, yaw: face(pose, GRANNY.string.arm), hold: !!bot.tug && tick >= bot.tug.from && tick < bot.tug.till };
  }

  /** M-032: what a living bot does on the climb when nothing is after it. */
  function climb(bot: Bot, i: number, state: Snapshot, pose: Point & { yaw: number }, watched: boolean, tick: number) {
    const stairs = state.stairs!, red = state.red!, view = state.items!;
    const able = (k: number) => { const p = state.players.find((x) => x.character === CHARACTERS[k])!; return !p.ghost && p.connected && !p.held; };
    let intent: { x: number; z: number; yaw: number; there?: boolean; hold?: boolean } = { x: 0, z: 0, yaw: pose.yaw };
    // The thermostat fell where its carrier was caught: the nearest one picks it up.
    if (red.thermostat === 'floor' && red.at) {
      const at = red.at;
      const nearestBot = bots.map((_, k) => k).filter(able).sort((a, b) => far(sessions[a].pose, at) - far(sessions[b].pose, at))[0];
      if (nearestBot === i) {
        intent = walk(bot, pose, at);
        if (far(pose, at) < .8) room.use(bot.socket, { kind: 'take', yaw: face(pose, at), id: 'thermostat' });
        return intent;
      }
    }
    if (stairs.lift && !stairs.lift.open) {
      const nearestBot = bots.map((_, k) => k).filter(able).sort((a, b) => far(sessions[a].pose, LIFT_SCENE) - far(sessions[b].pose, LIFT_SCENE))[0];
      if (stairs.lift.from !== undefined || nearestBot !== i || process.env.PRESS === '0') return intent;
      intent = walk(bot, pose, { x: LIFT_SCENE.x, z: LIFT_SCENE.z + 1 });
      intent.yaw = face(pose, LIFT_SCENE);
      if (tick - visit.at > SKILL.reactTicks) room.use(bot.socket, { kind: 'lift', yaw: intent.yaw, id: 'lift' });
      return intent;
    }
    const floor = floorOf(stairs.floor), puzzle = stairs.puzzle;
    const fetcher = bots.map((_, k) => k).filter(able)[0];
    // M-119: whoever opened the cabinet looks at what lies in it.
    if (puzzle?.kind === 'adverts' && stairs.done !== undefined && i === fetcher && roomAt(pose) === 'living' && (puzzle.granny.act !== 'chase' || state.tick - puzzle.granny.since < SKILL.startleTicks) && state.tick - stairs.done < SKILL.contractTicks) return intent;
    if (floor && stairs.done === undefined) {
      // They read the goal and tell each other what their phones say.
      if (tick - visit.at < (bots.filter((_, k) => able(k)).length > 1 ? SKILL.talkTicks : SKILL.readTicks)) return walk(bot, pose, stairPoints.arrive[i]);
      const hands = bots.map((_, k) => k).filter(able);
      if (puzzle?.kind === 'lamp' && !puzzle.open) return lamplight(bot, i, puzzle, pose, hands, tick);
      if (puzzle?.kind === 'lock' && !puzzle.open) {
        // Nobody knows which rooms: they share them out, and wait with the light on the cockroaches where there are some.
        const done = (r: RoomId) => visit.looked.has(r) || bots.some((b, k) => k !== i && able(k) && b.digit === r);
        if (bot.digit && visit.looked.has(bot.digit)) bot.digit = undefined;
        const goal = visit.told.size === 3 ? undefined : bot.digit ?? DIGIT_ROOMS.filter((r) => !done(r)).sort((a, b) => far(pose, landmarks.patrol[a]) - far(pose, landmarks.patrol[b]))[0];
        bot.digit = goal;
        if (goal) {
          const patch = puzzle.digits.find((d) => d.room === goal), place = patch ?? { room: goal, spot: 0 }, at = digitStand(place);
          intent = walk(bot, pose, at);
          if (far(pose, at) < .35) {
            intent.yaw = face(pose, digitSpot(place));
            // M-103: every wall of a room with none on it has to be looked at.
            if (!patch) { if (++bot.look >= 3 * HZ) { visit.looked.add(goal); bot.look = 0; } }
            else if (patch.digit === undefined) bot.look = 0;
            else if (++bot.look >= SKILL.digitTicks / 2) { visit.told.set(patch.place!, patch.digit); visit.looked.add(goal); bot.look = 0; }
          } else bot.look = 0;
          return intent;
        }
        const lock = containers.find((c) => c.id === PADLOCK)!, at = openStand(lock);
        const typer = hands.sort((a, b) => far(sessions[a].pose, at) - far(sessions[b].pose, at))[0];
        if (typer !== i) return walk(bot, pose, stairPoints.arrive[i]);
        intent = walk(bot, pose, at);
        if (far(pose, at) < .35) {
          intent.yaw = face(pose, frontPoint(lock));
          if (visit.told.size === 3 && (puzzle.wait ?? 0) <= state.tick && ++bot.look >= SKILL.typeTicks) {
            const code = [1, 2, 3].map((place) => visit.told.get(place)!);
            if (visit.wrong) code[1] = (code[1] + 1) % 10;
            visit.wrong = false; bot.look = 0;
            room.unlock(bot.socket, code.join(''));
          }
        } else bot.look = 0;
        return intent;
      }
      // One goes in, the others wait on the landing: not the one whose phone guides, if there is a choice.
      if (puzzle?.kind === 'adverts') return evening(bot, i, puzzle, state, pose, hands, tick);
      const goalRoom = 'bath';
      if (fetcher !== i) return step(bot, pose, stairPoints.arrive[i], state, tick);
      if (bot.piece && visit.searched.has(bot.piece)) bot.piece = undefined;
      if (!bot.piece) {
        const free = () => containers.filter((c) => c.room === goalRoom && !visit.searched.has(c.id));
        if (!free().length) visit.searched.clear();
        bot.piece = free().sort((a, b) => far(pose, openStand(a)) - far(pose, openStand(b)))[0]?.id;
        bot.look = SKILL.lookTicks;
      }
      const piece = containers.find((c) => c.id === bot.piece);
      if (piece) {
        const at = openStand(piece);
        intent = step(bot, pose, at, state, tick);
        if (far(pose, at) < .35) {
          intent.yaw = face(pose, frontPoint(piece));
          if (!view.open.includes(piece.id)) {
            // Not while he watches (opening furniture in his view is a prank).
            if (!watched) room.use(bot.socket, { kind: 'open', yaw: intent.yaw, id: piece.id });
          } else if (--bot.look <= 0) { visit.searched.add(piece.id); bot.piece = undefined; }
        }
        return intent;
      }
    }
    if (stairs.floor === TOP && stairs.odd?.length) {
      // In through the door; it slams behind the last one.
      if (stairs.hello === undefined) return walk(bot, pose, { x: 8, z: 9.2 - i * .5 });
      // The ids only tell the simulation what is there to be seen: the bot must be near a thing and facing it. Each of them has
      // things it does not see on one way around the flat; what a ghost lights nobody misses.
      const glow = stairs.glow?.id;
      const sees = (odd: typeof ANOMALIES[number]) => {
        const off = Math.abs(Math.atan2(Math.sin(face(pose, odd) - pose.yaw), Math.cos(face(pose, odd) - pose.yaw)));
        return roomAt(pose) === odd.room && far(pose, odd) <= (odd.id === glow ? 8 : SKILL.noticeRange) && off <= SKILL.noticeAngle && !throughWall(pose, { x: odd.x + odd.normal.x * .1, z: odd.z + odd.normal.z * .1, w: 0, d: 0 });
      };
      const left = ANOMALIES.filter((a) => stairs.odd!.includes(a.id)), mine = (id: string) => bots.some((b, k) => k !== i && able(k) && b.odd === id);
      for (const odd of left) if (!visit.blindTo.has(i + odd.id)) visit.blindTo.set(i + odd.id, random() < SKILL.missAnomaly);
      if (bot.odd && !left.some((a) => a.id === bot.odd)) bot.odd = undefined;
      if (!bot.odd) {
        const seen = left.find((a) => !mine(a.id) && sees(a) && (a.id === glow || !visit.blindTo.get(i + a.id)));
        bot.notice = seen ? bot.notice + 1 : 0;
        if (seen && bot.notice >= SKILL.noticeTicks) { bot.odd = seen.id; bot.notice = 0; }
      }
      const odd = left.find((a) => a.id === bot.odd);
      if (odd) {
        const at = oddStand(odd);
        intent = walk(bot, pose, at);
        if (far(pose, at) < .35) {
          intent.yaw = face(pose, odd);
          room.use(bot.socket, { kind: 'anomaly', yaw: intent.yaw, id: odd.id });
        }
        return intent;
      }
      const taken = new Set(bots.filter((b, k) => b !== bot && able(k)).map((b) => b.lookout));
      if (bot.lookout && visit.visited.has(bot.lookout)) bot.lookout = undefined;
      if (!bot.lookout) {
        const free = () => lookouts.filter((l) => !visit.visited.has(l.id) && !taken.has(l.id));
        // Everywhere once and still something wrong: around again.
        if (!lookouts.some((l) => !visit.visited.has(l.id))) { visit.visited.clear(); visit.blindTo.clear(); }
        bot.lookout = free().sort((a, b) => far(pose, a.at) - far(pose, b.at))[0]?.id;
        bot.look = SKILL.aroundTicks;
      }
      const lookout = lookouts.find((l) => l.id === bot.lookout);
      if (lookout) {
        intent = walk(bot, pose, lookout.at);
        if (far(pose, lookout.at) < .35) {
          // A look all around.
          intent.yaw = pose.yaw + Math.PI * 2 / SKILL.aroundTicks;
          if (--bot.look <= 0) visit.visited.add(lookout.id);
        }
      }
      return intent;
    }
    // Floor 23 is finished: one of them takes the thermostat off the wall.
    if (stairs.floor === TOP && red.thermostat === 'hidden' && !stairs.shut) {
      const at = landmarks.thermostat;
      if (fetcher !== i) return walk(bot, pose, stairPoints.arriveTop[i]);
      intent = walk(bot, pose, at);
      if (far(pose, at) < .4) { intent.yaw = face(pose, { x: 4.77, z: 3.3 }); room.use(bot.socket, { kind: 'take', yaw: intent.yaw, id: 'thermostat' }); }
      return intent;
    }
    // Everything this floor asks for is done: to the landing, and one of them up once everybody is there.
    // M-102: all of them walk, one after the other.
    if (stairs.gate) return march(pose, overStairs(pose, stairs.floor === TOP ? 'down' : 'up', true, stairPoints.arrive[i]));
    return step(bot, pose, stairPoints.arrive[i], state, tick);
  }

  /** M-044: the pieces of the flat somebody has looked into, and the one a bot is on its way to. */
  const rummaged = new Set<string>(), heading = new Map<Bot, string>();
  /** M-044: looks into the nearest piece nobody has opened yet, and takes a page that lies in it. */
  function rummage(bot: Bot, state: Snapshot, pose: Point, watched: boolean, him: Point) {
    const view = state.items!;
    const page = view.pages?.find((p) => view.open.includes(p.in) && roomAt(p) === roomAt(pose));
    if (page) {
      const at = pickStand(page), intent = walk(bot, pose, at);
      if (far(pose, at) < .35) { intent.yaw = face(pose, page); room.use(bot.socket, { kind: 'page', yaw: intent.yaw, id: String(page.id) }); }
      return intent;
    }
    const mine = heading.get(bot), taken = new Set([...heading].filter(([b]) => b !== bot).map(([, id]) => id));
    const piece = containers.find((c) => c.id === mine && !rummaged.has(c.id)) ?? containers
      .filter((c) => !rummaged.has(c.id) && !taken.has(c.id) && c.room !== RED.door && c.room !== roomAt(him))
      .sort((a, b) => far(pose, openStand(a)) - far(pose, openStand(b)))[0];
    if (!piece) return undefined;
    if (piece.id !== mine) { heading.set(bot, piece.id); bot.look = SKILL.lookTicks; }
    const at = openStand(piece), intent = walk(bot, pose, at);
    if (far(pose, at) < .35) {
      intent.yaw = face(pose, frontPoint(piece));
      if (!view.open.includes(piece.id)) { if (!watched) room.use(bot.socket, { kind: 'open', yaw: intent.yaw, id: piece.id }); }
      else if (--bot.look <= 0) rummaged.add(piece.id);
    }
    return intent;
  }

  /** M-110: picks up a wrench or an oil in sight, and takes the wrench to a radiator. */
  function fetch(bot: Bot, state: Snapshot, pose: Point & { yaw: number }, him: Point, bag: readonly ItemKind[]) {
    const view = state.items!;
    if (bag.includes('cheie') && !view.hot) {
      const heater = heaters.filter((h) => h.room !== roomAt(him) && h.room !== RED.door).sort((a, b) => far(heaterStands.get(a.room)!, pose) - far(heaterStands.get(b.room)!, pose))[0];
      const at = heaterStands.get(heater.room)!, intent = walk(bot, pose, at);
      if (far(pose, at) < .35) {
        intent.yaw = face(pose, nearest(heater.box, pose));
        room.use(bot.socket, { kind: 'place', yaw: intent.yaw, id: 'wrench:' + heater.room, slot: bag.indexOf('cheie'), item: 'cheie' });
      }
      return intent;
    }
    if (bag.length >= ITEMS.slots) return undefined;
    const thing = view.things.find((t) => (t.kind === 'cheie' || t.kind === 'ulei') && !t.thrown && roomAt(t) === roomAt(pose) && (!t.in || view.open.includes(t.in)));
    if (!thing) return undefined;
    const at = pickStand(thing), intent = walk(bot, pose, at);
    if (far(pose, at) < .35) { intent.yaw = face(pose, thing); room.use(bot.socket, { kind: 'pick', yaw: intent.yaw, id: String(thing.id) }); }
    return intent;
  }

  /** M-053: Sebi is on the stairs or on the floor: off to the nearest hiding place and stay there. Undefined: it goes on with what it does. */
  function hide(bot: Bot, state: Snapshot, pose: Point & { yaw: number }, him: Point, tick: number) {
    const sweep = state.sebi!.sweep;
    if (!sweep) { bot.plan = undefined; return undefined; }
    if (!bot.plan) {
      const dice = random(), [from, till] = dice < SKILL.bathroom ? SKILL.bathAfter : dice < SKILL.bathroom + SKILL.hideLate ? SKILL.lateAfter : SKILL.hideAfter;
      bot.plan = { from: tick + from + random() * (till - from), lets: random() < SKILL.breathSlip };
    }
    // The way up is free: up they go.
    if (tick < bot.plan.from || state.stairs!.gate) return undefined;
    const still = { x: 0, z: 0, yaw: pose.yaw };
    if (sweep === 'leave') return still;
    const puzzle = state.stairs!.puzzle, hers = puzzle?.kind === 'adverts' && (puzzle.tv !== 'show' || puzzle.granny.act !== 'sit') && roomAt(pose) !== 'living';
    const length = (to: Point) => route(pose, to).reduce((sum, p, k, way) => sum + (k ? far(p, way[k - 1]) : 0), 0);
    const spots = hideSpots.filter((s) => !s.id.startsWith('red') && spotRoom.get(s.id) !== RED.door && !(hers && spotRoom.get(s.id) === 'living')
      && !(sweep === 'here' && spotRoom.get(s.id) === roomAt(him)));
    // M-074: somebody else is in it by now, or it rests: another one.
    if (bot.plan.spot && room.placeShut(bot.plan.spot) && canHide(pose, bot.plan.spot)) bot.plan.spot = undefined;
    bot.plan.spot ??= spots.filter((s) => !room.placeShut(s.id)).sort((a, b) => length(hideStand(a.id)) - length(hideStand(b.id)))[0]?.id;
    if (!bot.plan.spot) return still;
    const go = step(bot, pose, hideStand(bot.plan.spot), state, tick);
    room.hide(bot.socket, bot.plan.spot);
    return go;
  }

  /** M-055: what each bot means to do about this capture. */
  interface Plan { at: number; push: number; deaf: boolean; runs: boolean; turn: number; off: number; lets: boolean; seen?: number; hide?: number; spot?: string; help?: { who: number; from: number } }
  const plans = new Map<number, Plan>();
  const span = ([from, till]: readonly [number, number] | readonly number[]) => from + random() * (till - from);
  const jail = doorSide(LOCKUP.room);
  function plan(i: number, state: Snapshot, tick: number): Plan {
    const since = state.lockup!.since, old = plans.get(i);
    if (old?.at === since) return old;
    const others = bots.map((_, k) => k).filter((k) => { const p = state.players.find((x) => x.character === CHARACTERS[k])!; return k !== i && !p.ghost && !p.locked && !p.held; });
    const nearest = others.sort((a, b) => far(sessions[a].pose, jail.hall) - far(sessions[b].pose, jail.hall))[0];
    const made: Plan = { at: since, push: tick + span(SKILL.lockTalk), deaf: random() < SKILL.deaf, runs: random() < SKILL.runs, turn: span(SKILL.turnAfter), off: (random() * 2 - 1) * SKILL.aimOff, lets: random() < SKILL.fleeSlip,
      help: nearest !== undefined && random() < SKILL.helps ? { who: nearest, from: tick + span(SKILL.helpAfter) } : undefined };
    plans.set(i, made);
    return made;
  }
  /** Locked in: push while he is not at the door. Out: the torch on him when he comes into view, then under cover until it is over. */
  function escape(bot: Bot, i: number, state: Snapshot, me: Snapshot['players'][number], pose: Point & { yaw: number }, tick: number): { x: number; z: number; yaw: number; hold?: boolean } {
    const sebi = state.sebi!, mine = plan(i, state, tick), near = far(sebi, pose), stay = { x: 0, z: 0, yaw: pose.yaw };
    if (me.locked === 'in') {
      const go: { x: number; z: number; yaw: number; hold?: boolean } = walk(bot, pose, jail.inside);
      if (far(pose, jail.inside) > .3) return go;
      // Through the door it hears his steps, not where he stands. The last push waits until they are further off.
      const near = far(sebi, jail.hall), clear = near > (state.lockup!.force > .85 ? SKILL.lastPush : SKILL.listens);
      return { x: 0, z: 0, yaw: jail.hall.yaw + Math.PI, hold: state.lockup!.shut && tick >= mine.push && (mine.deaf || clear) };
    }
    const seen = sebi.state !== 'Flee' && sees({ ...sebi, yaw: face(sebi, pose) }, pose, state.closed, [], 7);
    if (me.flare && seen && !mine.runs && near < LOCKUP.reach) {
      mine.seen ??= tick;
      if (tick - mine.seen >= mine.turn) return { ...stay, yaw: face(pose, sebi) + mine.off * Math.max(0, 1 - (tick - mine.seen - mine.turn) / HZ) };
      return stay;
    }
    mine.seen = undefined;
    mine.hide ??= tick + (random() < SKILL.fleeLate ? span(SKILL.fleeLateAfter) : span(SKILL.fleeAfter));
    if (tick < mine.hide && me.blind) return stay;
    const spots = hideSpots.filter((s) => !s.id.startsWith('red') && spotRoom.get(s.id) !== RED.door && spotRoom.get(s.id) !== LOCKUP.room && spotRoom.get(s.id) !== roomAt(sebi));
    // Pressed into the doorway there is no way from here: a step into the hall first.
    if (!mine.spot && !route(pose, jail.hall).length) return { x: jail.hall.x - pose.x, z: jail.hall.z - pose.z, yaw: face(pose, jail.hall) };
    const length = (to: Point) => route(pose, to).reduce((sum, p, k, way) => sum + (k ? far(p, way[k - 1]) : 0), 0) || 99;
    if (mine.spot && room.placeShut(mine.spot) && canHide(pose, mine.spot)) mine.spot = undefined;
    mine.spot ??= spots.filter((s) => !room.placeShut(s.id)).sort((a, b) => length(closeStands.get(a.id)!) - length(closeStands.get(b.id)!))[0]?.id;
    if (!mine.spot) return stay;
    for (const door of doorsInReach(pose)) if (state.closed.includes(door.id) && bot.path.length && far(middle(door.box), bot.path[0]) < 1.2 && door.id !== RED.door) room.use(bot.socket, { kind: 'door', yaw: face(pose, middle(door.box)), id: door.id });
    // In the dark after the light it feels its way.
    const go = walk(bot, pose, closeStands.get(mine.spot)!, !me.blind);
    room.hide(bot.socket, mine.spot);
    return go;
  }
  /** Somebody is locked in and this bot means to get them out. */
  function rescue(bot: Bot, i: number, state: Snapshot, pose: Point & { yaw: number }, tick: number) {
    if (!state.lockup?.shut) return undefined;
    const them = [...plans].find(([k, p]) => p.at === state.lockup!.since && p.help?.who === i && tick >= p.help.from && state.players[k].locked === 'in');
    if (!them || far(state.sebi!, jail.hall) < SKILL.lastPush && far(pose, state.sebi!) < 7) return undefined;
    const go: { x: number; z: number; yaw: number; hold?: boolean } = walk(bot, pose, jail.hall);
    if (far(pose, jail.hall) < .3) {
      Object.assign(go, { x: 0, z: 0, yaw: jail.hall.yaw, hold: true });
      const open = stats.captures.findLast((c) => c.who === them[0] && !c.end);
      if (open) open.helped = true;
    }
    return go;
  }

  /** M-115a: the floor it can run to, a point every 90 cm. */
  const dodges: Point[] = [];
  for (let x = .5; x < 13; x += .9) for (let z = .5; z < 12; z += .9) { const p = { x, z }; if (rooms.some((r) => r.id !== RED.door && r.areas.some((a) => distanceTo(p, a) <= 0)) && !blocked(p, []) && !inRed(p) && !onStairs(p) && far(route(landmarks.patrol.hall, p).at(-1) ?? { x: 99, z: 99 }, p) < .3) dodges.push(p); }

  /** M-180: to the fridge, and open it. */
  function chill(bot: Bot, pose: Point & { yaw: number }, state: Snapshot) {
    const go: ReturnType<typeof walk> & { hold?: boolean } = walk(bot, pose, FRIDGE_STAND, true);
    if (go.there && state.holds?.includes('open:fridge')) { go.yaw = face(pose, frontPoint(fridge)); go.hold = true; }
    else if (go.there && !state.items!.open.includes('fridge') && --bot.look <= 0) { bot.look = .5 * HZ; room.use(bot.socket, { kind: 'open', yaw: face(pose, frontPoint(fridge)), id: 'fridge' }); }
    return go;
  }

  /** M-115a: the ending as people play it: snatch it off the table, run, throw it before it burns, and put it back at 23 °C. */
  function finale(bot: Bot, i: number, state: Snapshot, me: Snapshot['players'][number], pose: Point & { yaw: number }, tick: number): { x: number; z: number; yaw: number; there?: boolean; hold?: boolean } {
    const f = state.finale!, red = state.red!, him = state.sebi!;
    const free = (k: number) => { const p = state.players.find((q) => q.character === CHARACTERS[k]); return !!p && p.connected && !p.ghost && !p.held && !p.locked && !p.hidden; };
    const others = bots.map((_, k) => k).filter((k) => k !== i && free(k));
    if (f.phase === 'rush') return walk(bot, pose, landmarks.patrol[(['kitchen', 'living', 'hall', 'living'] as const)[i]]);
    if (me.carrying === 'thermostat') {
      if (state.temperature >= ROUND.target) {
        const go = walk(bot, pose, landmarks.thermostat, true);
        if (go.there) room.use(bot.socket, { kind: 'hang', yaw: face(pose, mountPoint('sebi')), id: 'sebi' });
        return go;
      }
      // M-185: whoever has it takes it there (a friend may have opened the fridge already).
      if (red.burns && (f.alone || (me.hot ?? 0) < .8 && far(him, pose) > 1.5)) return chill(bot, pose, state);
      // Too hot, or he is close: to somebody in sight who is further from him.
      const near = far(him, pose);
      if ((me.hot ?? 0) > .55 || near < 2.2) {
        const to = others.map((k) => sessions[k].pose).filter((p) => far(p, pose) < FINALE.reach && far(p, him) > (near < 2.2 ? near + .5 : 1) && clearLine(pose, p, state.closed)).sort((a, b) => far(b, him) - far(a, him))[0];
        if (to && --bot.look <= 0) { bot.look = SKILL.throwTicks; room.use(bot.socket, { kind: 'throw', yaw: face(pose, to) + (random() - .5) * SKILL.throwOff }); }
      }
      // Away from him, by a way that does not lead past him.
      if (!bot.flee || tick >= bot.fleeAt! || far(pose, bot.flee) < .4) {
        // It looks ahead: he comes straight at it, or along its own way; how near does he get, and how far is he from it in the end?
        const mine = WALK_SPEED * (f.alone ? 1 : REDROOM.carrySlow), his = f.alone ? FINALE.soloChase : FINALE.chase;
        const chase = route(him, pose);
        // In a team: nowhere on the way may he be first, and the longer his own way there, the better.
        const long = (from: Point, way: Point[]) => way.reduce((sum, q, n) => sum + far(n ? way[n - 1] : from, q), 0);
        const quick = (p: Point) => {
          let gone = 0, last: Point = pose, gap = 9;
          for (const q of route(pose, p)) { gone += far(last, q); last = q; gap = Math.min(gap, far(q, him) - gone * his / mine); }
          return 4 * Math.min(0, gap - EJECT.grab - .3) + Math.min(9, long(him, route(him, p)) - .5 * gone) + .25 * dodges.filter((q) => far(p, q) < 2.2).length;
        };
        const ahead = (p: Point) => {
          const way = route(pose, p), trail = [...chase];
          let me: Point = pose, he: Point = him, gap = 9;
          for (let t = 0; t < 30 && way.length; t++) {
            let left = mine * .2;
            while (left > 0 && way.length) { const d = far(me, way[0]), go = Math.min(d, left); left -= go; if (go >= d) { me = way.shift()!; trail.push(me); } else me = { x: me.x + (way[0].x - me.x) * go / d, z: me.z + (way[0].z - me.z) * go / d }; }
            left = his * .2;
            if (roomAt(he) === roomAt(me)) { const d = far(he, me) || 1; he = { x: he.x + (me.x - he.x) * Math.min(1, left / d), z: he.z + (me.z - he.z) * Math.min(1, left / d) }; trail.length = 0; }
            else while (left > 0 && trail.length) { const d = far(he, trail[0]), go = Math.min(d, left); left -= go; if (go >= d) he = trail.shift()!; else he = { x: he.x + (trail[0].x - he.x) * go / d, z: he.z + (trail[0].z - he.z) * go / d }; }
            gap = Math.min(gap, far(me, he));
          }
          return 6 * Math.min(0, gap - EJECT.grab - .35) + Math.min(7, far(me, he) + (roomAt(he) === roomAt(me) ? 0 : 2)) + .2 * dodges.filter((q) => far(p, q) < 2.2).length;
        };
        const worth = f.alone ? ahead : quick;
        const scored = dodges.filter((p) => far(p, pose) > .8).map((p) => ({ p, w: worth(p) }));
        bot.flee = scored.sort((a, b) => b.w - a.w)[0].p;
        bot.fleeAt = tick + .4 * HZ;
      }
      return walk(bot, pose, bot.flee, true);
    }
    const lies = red.thermostat === 'table' ? ANVIL : red.thermostat === 'floor' ? red.at : undefined;
    if (lies) {
      const cool = [i, ...others].filter((k) => !((state.players.find((q) => q.character === CHARACTERS[k])!.hot ?? 0) > .5));
      const first = (cool.length ? cool : [i, ...others]).sort((a, b) => far(sessions[a].pose, lies) - far(sessions[b].pose, lies))[0];
      if (first === i) {
        const go = walk(bot, pose, red.thermostat === 'table' ? { x: ANVIL.x, z: ANVIL.z + .6 } : lies, true);
        if (far(pose, lies) < 1.1 && --bot.search <= -SKILL.grabTicks) { bot.search = 0; room.use(bot.socket, { kind: 'take', yaw: face(pose, lies), id: 'thermostat' }); }
        return go;
      }
    }
    // M-180: it burns: whoever is free opens the fridge.
    const idle = [i, ...others].filter((k) => state.players.find((q) => q.character === CHARACTERS[k])?.carrying !== 'thermostat');
    if (red.burns && idle.sort((a, b) => far(sessions[a].pose, FRIDGE_STAND) - far(sessions[b].pose, FRIDGE_STAND))[0] === i) return chill(bot, pose, state);
    // Near whoever has it, but not on his heels.
    const bearer = bots.findIndex((_, k) => state.players.find((q) => q.character === CHARACTERS[k])?.carrying === 'thermostat');
    if (bearer >= 0) {
      // Where it can be thrown to, away from him and from each other.
      const at = sessions[bearer].pose;
      if (!bot.flee || tick >= bot.fleeAt!) {
        const mates = others.filter((k) => k !== bearer).map((k) => sessions[k].pose);
        const spots = dodges.filter((p) => far(p, at) > 1.8 && far(p, at) < FINALE.reach - 1 && clearLine(at, p, state.closed));
        const worth = (p: Point) => Math.min(6, far(p, him)) - .35 * far(p, pose) + .3 * Math.min(3, ...mates.map((m) => far(m, p)));
        bot.flee = spots.length ? spots.sort((a, b) => worth(b) - worth(a))[0] : at;
        bot.fleeAt = tick + .8 * HZ;
      }
      return far(pose, bot.flee) < .3 ? { x: 0, z: 0, yaw: face(pose, at) } : walk(bot, pose, bot.flee, true);
    }
    return walk(bot, pose, landmarks.patrol[i % 2 ? 'living' : 'kitchen']);
  }

  function before(tick: number) {
    // A page that reloads rejoins its seat under a new socket: the bot follows the seat.
    bots.forEach((bot, i) => { bot.socket = sessions[i].socket ?? bot.socket; });
    const state = room.snapshot();
    // M-182: he waits where the story wants him: no camera shows him and nobody knows of it.
    if (state.sebi?.lurks) state.sebi = { ...state.sebi, state: 'Stairs', away: true, x: 99, z: 99 };
    const sebi = state.sebi!;
    const red = state.red;
    const hunting = sebi.state === 'GoToThermostat' || sebi.state === 'EjectPlayer';
    const iceBroken = (red?.hits ?? 0) >= REDROOM.blows;
    if (state.temperature >= 10 && !stats.ten) stats.ten = tick;
    if (state.act === 3 && !stats.flip) stats.flip = tick;
    if (red?.thermostat === 'ice' && !stats.ice) stats.ice = tick;
    if (iceBroken && !stats.broken) stats.broken = tick;
    if (red?.thermostat === 'hung' && !stats.hung) stats.hung = tick;
    stats.windows = Math.max(stats.windows, state.windows.length);
    const heat = state.heat!;
    const stat = heat.thermostat;
    const stairs = state.stairs;
    // M-032: away from home (the landing and the floors): no jobs, and the flat's radiators are put away.
    const climbing = !!stairs && stairs.floor < HOME;
    if (stairs && stairs.since !== visit.since) {
      visit = { since: stairs.since, searched: new Set(), visited: new Set(), blindTo: new Map(), at: tick, told: new Map(), looked: new Set(), slipped: 0, wrong: random() < SKILL.wrongCode };
      for (const bot of bots) { bot.piece = bot.lookout = bot.odd = bot.radiator = bot.warned = undefined; bot.notice = 0; bot.path = []; }
      lastSeen = stairPoints.below;
    }
    // The TV names the new room for 2 s: the team catches it or not (then someone has to go and look).
    if (stat.room !== statRoom && !stat.carried) { statRoom = stat.room; movedAt = tick; statSeen = random() < SKILL.catchShown; stats.moves++; }
    const statKnown = statSeen || tick - movedAt > SKILL.findTicks;
    if (wasOn && !stat.on) stats.offs++;
    wasOn = stat.on;
    if (!climbing) {
      if (heat.open.length > openBefore) stats.opened += heat.open.length - openBefore;
      openBefore = heat.open.length;
    }
    if (stat.on && !stat.tape && !stat.carried) stats.radiatorTicks += heat.open.length;

    // M-028: "Cine a fost?": each bot votes a second or two in, for another living player at random.
    if (state.vote && state.vote.id !== lastPoll) { lastPoll = state.vote.id; stats.polls++; }
    if (state.vote && state.vote.result === undefined && state.vote.left <= 3) {
      bots.forEach((bot, i) => {
        const c = CHARACTERS[i];
        if (state.vote!.voted.includes(c) || !state.vote!.voters.includes(c)) return;
        const others = state.vote!.candidates.filter((x) => x !== c);
        if (others.length) room.vote(bot.socket, others[Math.floor(random() * others.length)]);
      });
    }
    bots.forEach((bot, i) => {
      const me = state.players.find((p) => p.character === CHARACTERS[i])!;
      const pose = sessions[i].pose;
      let intent: { x: number; z: number; yaw: number; there?: boolean } = { x: 0, z: 0, yaw: pose.yaw }, hold = false, breath = false;
      const send = () => room.input(bot.socket, { ...intent, seq: ++bot.seq, hold, breath });
      // M-128, M-115a: in a chase, and at the hammer, whoever it is about chooses and presses; at a bar everybody taps, `tapRate` times a second, ghosts and whoever is locked up too.
      const chase = chaseOf(state.moment);
      if (chase) { chased(chase, bot.socket, CHARACTERS[i], state.tick); send(); return; }
      // M-115b: still while he listens; once in a while somebody's thumb goes on a second too long.
      if (state.moment?.kind === 'door' && listening(state.moment.door!, state.tick)) { if (random() < SKILL.fidget / HZ) room.tap(bot.socket); send(); return; }
      if (state.moment) { if (!state.moment.end && random() < SKILL.tapRate / HZ) room.tap(bot.socket); send(); return; }
      // M-129: the washing machine's film; the cockroaches on this one.
      if (state.vermin?.film?.who === CHARACTERS[i]) { send(); return; }
      if (state.vermin?.brush?.who === CHARACTERS[i]) { if (!state.vermin.brush.end && random() < SKILL.tapRate / HZ) room.tap(bot.socket); send(); return; }
      if (me.ghost) { send(); return; }
      // A lecture: answer after a second of thought.
      const lecture = room.lectureView(bot.socket);
      if (lecture) {
        const key = bot.socket + lecture.index + lecture.stage, now = room.snapshot().tick;
        if (asked.key !== key) asked = { key, at: now };
        if (lecture.stage === 'pick' && key !== lectureSeen && (lecture.seconds ?? 9) <= 6) {
          lectureSeen = key;
          const lectureState = (room as unknown as { sebi: { lecture: { flipped: boolean[]; index: number } } }).sebi.lecture;
          const sebiChoice = lectureState.flipped[lectureState.index] ? 1 : 0;
          const right = random() < .5;
          room.answer(bot.socket, right ? sebiChoice : 1 - sebiChoice);
        } else if (lecture.stage === 'verdict' && key !== lectureSeen) { lectureSeen = key; room.answer(bot.socket, 0); }
        send();
        return;
      }
      if (me.held) { send(); return; }
      if (stairs?.walk) {
        intent = march(pose, overStairs(pose, stairs.walk.way, stairs.walk.under.includes(me.character), stairPoints.arrive[i]));
        send();
        return;
      }
      // M-044: reading aloud, blind to everything else, until it is read or Sebi closes it.
      if (room.pageView(bot.socket)) {
        if (++bot.read >= SKILL.pageTicks) room.fold(bot.socket);
        send();
        return;
      }
      bot.read = 0;
      // What this player knows of him: the TV, except in an act 3 hunt, where only what is close is heard.
      const lost = state.act === 3 && offCameras(sebi);
      const him: Point = !lost || inRed(sebi) === inRed(pose) && far(sebi, pose) < SKILL.hearRange ? sebi : lastSeen;
      // M-032: still on the stairs (out of sight, or climbing the last flight): nobody to hide from yet.
      const below = sebi.state === 'Stairs' || !!sebi.lurks;
      const sebiNear = !below && inRed(him) === inRed(pose) ? far(him, pose) : 99;
      // His steps on the last flight, heard and seen on every screen: time to hide.
      // M-108: or the last seconds before he comes in by a door that leads through this room.
      const steps = below && (!sebi.away || !!sebi.way && sebi.cycle?.phase === 'signs' && sebi.cycle.left <= 4 && !onStairs(pose) && !inRed(pose) && WAYS[sebi.way].rooms.includes(roomAt(pose) as never));

      // Hidden: hold the breath while he looks, come out when he is away.
      if (me.hidden) {
        breath = !!sebi.check && !(me.locked ? plans.get(i)?.lets : bot.plan?.lets);
        if (me.locked) { send(); return; }
        if (state.finale) { room.hide(bot.socket, null); send(); return; }
        // M-201: nobody comes out the moment the door shuts: a breath or two first.
        if (!below) bot.out = undefined; else bot.out ??= tick + (1 + random() * 2.5) * HZ;
        if (!sebi.check && !steps && !(bot.out && tick < bot.out) && !(climbing && sebi.sweep) && (sebiNear > 6 || inRed(him) !== inRed(pose) || roomAt(him) !== roomAt(pose) && sebiNear > 3.5) && --bot.away <= 0) room.hide(bot.socket, null);
        send();
        return;
      }
      // M-055: locked in Baia 2, or out of it and not free yet; or off to let somebody out.
      if (me.locked) { intent = escape(bot, i, state, me, pose, tick); hold = !!(intent as { hold?: boolean }).hold; send(); return; }
      if (state.finale) {
        for (const door of doorsInReach(pose)) if (state.closed.includes(door.id) && door.id !== 'andrei' && bot.path.length && far(middle(door.box), bot.path[0]) < 1.2) room.use(bot.socket, { kind: 'door', yaw: face(pose, middle(door.box)), id: door.id });
        const go = finale(bot, i, state, me, pose, tick); intent = go; hold = !!go.hold;
        send();
        return;
      }
      const help = !me.carrying && !inRed(pose) && !onStairs(pose) && rescue(bot, i, state, pose, tick);
      if (help) { intent = help; hold = !!help.hold; send(); return; }
      const hideHere = () => {
        if (onStairs(pose)) return false;
        const here = inRed(pose) ? 'red' : roomAt(pose);
        const spots = hideSpots.filter((s) => spotRoom.get(s.id) === here);
        const spot = spots.filter((s) => !room.placeShut(s.id)).sort((a, b) => far(middle(a.box), pose) - far(middle(b.box), pose))[0];
        if (!spot) return false;
        const at = approach(spot.box, here as never);
        intent = walk(bot, pose, at, true);
        room.hide(bot.socket, spot.id);
        bot.away = 2 * HZ;
        return true;
      };

      // ── Inside the red room ──
      if (inRed(pose)) {
        // M-055: whoever carried it was caught in here: it lies where they stood.
        if (red?.thermostat === 'floor' && red.at && inRed(red.at) && !me.carrying) {
          intent = walk(bot, pose, red.at);
          if (far(pose, red.at) < .8) room.use(bot.socket, { kind: 'take', yaw: face(pose, red.at), id: 'thermostat' });
        } else if (me.carrying === 'thermostat' || iceBroken && red?.thermostat !== 'ice') {
          // Out: a tap on the door once the ice is broken.
          intent = walk(bot, pose, { x: redPoints.exit.x - .5, z: redPoints.exit.z });
          if (far(pose, redPoints.exit) < .9) room.use(bot.socket, { kind: 'exit', yaw: face(pose, redPoints.exit), id: 'red' });
        } else if (iceBroken) {
          intent = walk(bot, pose, redPoints.stand);
          if (far(pose, redPoints.stand) < .35) room.use(bot.socket, { kind: 'take', yaw: face(pose, redPoints.ice), id: 'thermostat' });
        } else {
          // M-117: one place after the other until the hammer turns up, then the ice.
          if (red!.hammer) bot.clue = undefined;
          else if (!bot.clue || red!.searched.includes(bot.clue as NookId)) {
            const left = nooks.filter((nook) => !red!.searched.includes(nook.id));
            bot.clue = (left.find((nook) => nook.id === red!.glint) ?? left[Math.floor(random() * left.length)])?.id;
            bot.search = SKILL.searchTicks;
          }
          const nook = nooks.find((n) => n.id === bot.clue);
          if (red!.hammer) {
            intent = walk(bot, pose, redPoints.stand);
            if (far(pose, redPoints.stand) < .35) room.use(bot.socket, { kind: 'ice', yaw: face(pose, redPoints.ice), id: 'ice' });
          } else if (nook && --bot.search <= 0) {
            const stand = standBy(nook);
            intent = walk(bot, pose, stand);
            if (far(pose, stand) < .3) {
              // Close by, but the place itself may still be out of reach: the last steps slowly.
              hold = far(pose, nook) < nook.reach - .05;
              const step = march(pose, nook), slow = hold ? 0 : .4;
              intent = { ...step, x: step.x * slow, z: step.z * slow, yaw: face(pose, nook) };
            }
          }
        }
        send();
        return;
      }

      // ── In the flat ──
      const thermostatHere = !red || red.thermostat === 'hung' || red.thermostat === 'wall';
      if (!climbing) {
        const kind = me.items?.find((k) =>
          // M-110: the oil between him and them, as he comes.
          k === 'ulei' && THINGS && hunting && roomAt(him) === roomAt(pose) && sebiNear > .9 && sebiNear < 2.6);
        if (kind === 'ulei') { stats.oil++; intent = { ...pose, x: 0, z: 0, yaw: face(pose, him) }; }
        if (kind) room.use(bot.socket, { kind: 'item', yaw: kind === 'ulei' ? face(pose, him) : pose.yaw, id: kind, slot: me.items!.indexOf(kind) });
      }
      // Flee: he is coming for the heat or for someone, and he is close.
      // In the hunt: he is in this room, or close and looking this way (the team watches him on the TV).
      const busy = sebi.state === 'Distracted' || sebi.state === 'Lecture' || sebi.state === 'RedCheck'
        || sebi.state === 'Tea';
      const phase = sebi.cycle?.phase ?? 'calm';
      // In sight of each other (a player sees him, not his view cone): him turned towards the player.
      const seen = sees({ ...him, yaw: face(him, pose) }, pose, state.closed, state.dark, 6);
      const threat = below ? false : state.act === 3 || phase === 'hunt' || phase === 'signs'
        ? !busy && !inRed(him) && (roomAt(him) === roomAt(pose) && sebiNear < 7 || sebiNear < 6 && seen)
        : hunting && sebiNear < 6;
      if (threat && (bot.wait = Math.max(bot.wait, 1)) && --bot.search <= -SKILL.reactTicks) {
        if (state.act === 1 || !hideHere()) intent = walk(bot, pose, landmarks.patrol[roomAt(pose) === 'living' ? 'gaming' : 'living'], state.act === 3);
        send();
        return;
      }
      if (!threat) bot.search = 0;
      // M-032: stay under cover until he is in and has had time to show where he went.
      if (climbing) {
        const go = hide(bot, state, pose, him, tick);
        if (go) { intent = go; bot.away = HZ; send(); return; }
      }
      if (steps && !climbing && !onStairs(pose) && hideHere()) { bot.away = 6 * HZ; send(); return; }
      // Doors in the way.
      for (const door of doorsInReach(pose)) {
        if (state.closed.includes(door.id) && bot.path.length && far(middle(door.box), bot.path[0]) < 1.2
          && !(state.act === 3 && door.id === 'andrei')) room.use(bot.socket, { kind: 'door', yaw: face(pose, middle(door.box)), id: door.id });
      }
      if (climbing) {
        const next: { x: number; z: number; yaw: number; hold?: boolean } = climb(bot, i, state, pose, roomAt(him) === roomAt(pose) || seen && sebiNear < 5, tick);
        intent = next;
        hold = !!next.hold;
        send();
        return;
      }
      if (me.carrying === 'thermostat') {
        intent = walk(bot, pose, landmarks.thermostat);
        if (intent.there) room.use(bot.socket, { kind: 'hang', yaw: face(pose, { x: 4.77, z: 3.3 }), id: 'sebi' });
        send();
        return;
      }
      // M-180: the red door is locked: its key lies in his room; whoever has it goes to the door, the others look about.
      if (red?.locked && red.thermostat === 'ice') {
        const key = red.key, able = bots.map((_, k) => k).filter((k) => { const p = state.players.find((q) => q.character === CHARACTERS[k]); return p && !p.ghost && !p.held && p.locked !== 'in'; });
        const goer = key?.by ? CHARACTERS.indexOf(key.by) : able.sort((a, b) => far(sessions[a].pose, KEY_LIES) - far(sessions[b].pose, KEY_LIES))[0];
        if (goer !== i || !key) intent = walk(bot, pose, landmarks.patrol[(['kitchen', 'living', 'bath2', 'gaming'] as const)[(i + Math.floor(tick / (20 * HZ))) % 4]]);
        else if (key && !key.by) {
          intent = walk(bot, pose, far(key, KEY_LIES) < .1 ? KEY_STAND : key);
          if (Math.hypot(key.x! - pose.x, key.z - pose.z) < 1) room.use(bot.socket, { kind: 'take', yaw: face(pose, { x: key.x!, z: key.z }), id: RED_KEY });
        } else {
          intent = walk(bot, pose, redPoints.hall);
          if (intent.there) room.use(bot.socket, { kind: 'red', yaw: face(pose, { x: 5.26, z: 6.19 }), id: 'andrei' });
        }
        send();
        return;
      }
      if (red && !thermostatHere) {
        // The thermostat is behind the red door: heater and helper go in once the ice has set.
        if (bot.role !== 'lurer' && (red.thermostat === 'ice' || red.thermostat === 'floor' && red.at && inRed(red.at))) {
          const early = !!process.env.VISIT && tick - stats.ice <= 60 * HZ;
          intent = walk(bot, pose, early && i ? landmarks.patrol[(['kitchen', 'living', 'bath2'] as const)[i % 3]] : redPoints.hall);
          // (VISIT: they look for the way in for a minute first, as people do, not all in one place, and he finds them in the flat.)
          if (intent.there && !early) room.use(bot.socket, { kind: 'red', yaw: face(pose, { x: 5.26, z: 6.19 }), id: 'andrei' });
        } else if (red.thermostat === 'floor' && red.at
          && (bot.role !== 'lurer' || bots.every((b, k) => b.role === 'lurer' || state.players[k].ghost))) {
          intent = walk(bot, pose, red.at);
          if (far(pose, red.at) < .8) room.use(bot.socket, { kind: 'take', yaw: face(pose, red.at), id: 'thermostat' });
        } else intent = walk(bot, pose, landmarks.patrol[bot.role === 'lurer' ? 'bath2' : 'kitchen']);
        send();
        return;
      }
      // Jobs: windows first (helper).
      const open = bot.role === 'helper' || bot.role === 'heater' && bots.length === 1 ? windows.find((w) => state.windows.includes(w.room)) : undefined;
      if (open) {
        const at = windowStands.get(open.room)!;
        intent = walk(bot, pose, at);
        // A plain tap (no id): whatever is the top target there, as on a phone that has not picked one.
        if (intent.there) room.use(bot.socket, { kind: 'window', yaw: face(pose, nearest(open.box, pose)) });
        send();
        return;
      }
      if (bot.role === 'lurer' && sebi.state === 'GoToThermostat' && !state.water.length && tick > bot.wait) {
        const tap = taps.find((t) => t.id === 'bath2Sink') ?? taps[0];
        const at = approach(tap.box, roomAt(middle(tap.box)));
        intent = walk(bot, pose, at);
        if (intent.there) {
          room.use(bot.socket, { kind: 'tap', yaw: face(pose, middle(tap.box)), id: tap.id });
          bot.wait = tick + 35 * HZ;
          stats.lures++;
        }
        send();
        return;
      }
      // M-191: what he set off. The first of them undoes the kitchen; the nearest free one goes for the thermostat, wherever he left it.
      if (state.quest === 'draught' || state.quest === 'kitchen') cold = tick + 10 * HZ;
      if (i === 0 && tick < cold) {
        const window = state.windows.includes('kitchen'), shut = !heat.open.includes('kitchen');
        const at = window ? windowStands.get('kitchen')! : shut ? heaterStands.get('kitchen')! : landmarks.patrol.kitchen;
        intent = walk(bot, pose, at);
        if (window && intent.there) room.use(bot.socket, { kind: 'window', yaw: face(pose, nearest(windows.find((w) => w.room === 'kitchen')!.box, pose)) });
        else if (shut && far(pose, at) < .35) { intent.yaw = face(pose, nearest(heaters.find((h) => h.room === 'kitchen')!.box, pose)); hold = roomAt(him) !== 'kitchen'; }
        send();
        return;
      }
      if ((stat.loose || stat.at) && !stat.by && !red && statKnown) {
        const stand = stat.at ?? mountStand(stat.room as RoomId);
        const able = bots.map((_, k) => k).filter((k) => { const p = state.players.find((q) => q.character === CHARACTERS[k]); return p && !p.ghost && !p.held && !p.locked; });
        if (able.sort((a, b) => far(sessions[a].pose, stand) - far(sessions[b].pose, stand))[0] === i) {
          intent = walk(bot, pose, stand);
          const at = stat.at ?? middle(mounts[stat.room as RoomId].box);
          if (far(pose, stand) < .35) {
            intent.yaw = face(pose, at);
            if (state.holds?.includes('take:thermostat')) hold = true;
            else room.use(bot.socket, { kind: 'take', yaw: intent.yaw, id: 'thermostat' });
          }
          send();
          return;
        }
      }
      // The thermostat: switched off (tap it on) or taped (hold 6 s), once the team knows where it hangs.
      const fixer = bot.role === 'heater' || bot.role === 'helper' && state.act >= 2;
      if (fixer && thermostatHere && !stat.on && !stat.carried && !stat.loose && !stat.at && !stat.by && statKnown && sebi.state !== 'Relocate'
        && (state.holds?.includes('thermostat:' + stat.room) || !(roomAt(him) === stat.room && sebiNear < 5))) {
        const stand = mountStand(stat.room);
        const mount = mounts[stat.room as RoomId];
        intent = walk(bot, pose, stand);
        if (far(pose, stand) < .35) {
          intent.yaw = face(pose, middle(mount.box));
          // (M-182: or it takes a hold because something begins there.)
          if (stat.tape || state.holds?.includes('thermostat:' + stat.room)) hold = true;
          else room.use(bot.socket, { kind: 'thermostat', yaw: intent.yaw, id: stat.room });
        }
        send();
        return;
      }
      // M-044: before the horror act one of them looks through the furniture while he is calm (alone: only when idle).
      const watched = roomAt(him) === roomAt(pose) || seen && sebiNear < 5;
      const seek = SEEK && state.act < 3 && phase === 'calm' && (!!state.items?.pages?.length || THINGS && !state.items?.hot && !state.players.some((p) => p.items?.includes('cheie')));
      // M-110: the wrench and the oil, once somebody sees them; the wrench goes on the nearest radiator he is not at.
      const fetched = THINGS && !watched ? fetch(bot, state, pose, him, me.items ?? []) : undefined;
      if (fetched) { intent = fetched; send(); return; }
      const looks = seek && bot.role === 'lurer' ? rummage(bot, state, pose, watched, him) : undefined;
      if (looks) { intent = looks; send(); return; }
      // Radiators: the nearest closed one nobody else is on, away from Sebi, never in his view.
      const taken = new Set(bots.filter((b) => b !== bot).map((b) => b.radiator));
      const closed = heaters.filter((h) => !heat.open.includes(h.room) && !(state.act === 3 && h.room === RED.door)
        && !(roomAt(him) === h.room && !inRed(him)) && !taken.has(h.room));
      if (bot.radiator && (heat.open.includes(bot.radiator) || !closed.some((h) => h.room === bot.radiator))) bot.radiator = undefined;
      if (!bot.radiator && closed.length) {
        bot.radiator = closed.sort((a, b) => far(heaterStands.get(a.room)!, pose) - far(heaterStands.get(b.room)!, pose))[0].room as RoomId;
      }
      if (bot.radiator) {
        const heater = heaters.find((h) => h.room === bot.radiator)!;
        const at = heaterStands.get(heater.room)!;
        intent = walk(bot, pose, at);
        if (far(pose, at) < .35) {
          intent.yaw = face(pose, nearest(heater.box, pose));
          // Not while he watches: turning a valve in his view is a prank (the ear).
          // Not with him in the room or close by in sight (turning a valve he watches is a prank: the ear).
          hold = !(roomAt(him) === roomAt(pose) || seen && sebiNear < 5);
        }
        send();
        return;
      }
      const idle = seek ? rummage(bot, state, pose, watched, him) : undefined;
      if (idle) { intent = idle; send(); return; }
      // Nothing to do: wait in a room away from him.
      const quiet = rooms.map((r) => r.id).filter((id) => id !== RED.door && id !== roomAt(him))
        .sort((a, b) => far(landmarks.patrol[b as RoomId], him) - far(landmarks.patrol[a as RoomId], him))[i % 2];
      intent = walk(bot, pose, landmarks.patrol[quiet as RoomId]);
      send();
    });
    if (state.moment?.kind === 'chase') {
      const it = state.moment;
      if (stats.chases.at(-1)?.since !== it.since) stats.chases.push({ id: it.id, who: it.who, since: it.since, till: 0, parts: [] });
      const seen = stats.chases.at(-1)!;
      seen.till = tick;
      if (seen.parts.at(-1) !== it.part) seen.parts.push(it.part);
      if (it.end) seen.won = it.end.won;
    }
    if (!(state.act === 3 && offCameras(sebi))) lastSeen = { x: sebi.x, z: sebi.z };
    if (process.env.TRACE2 === String(index) && tick % (10 * HZ) === 0) {
      console.log(min(tick), state.temperature + '°', sebi.state, roomAt(sebi), state.quest, JSON.stringify(state.heat), 'win', state.windows.join(','), '|',
        bots.map((b, k) => `${b.role}:${roomAt(sessions[k].pose)}:${b.radiator ?? '-'}${state.players[k].held ? ':' + state.players[k].held : ''}${state.players[k].hidden ? ':hid' : ''}`).join(' '));
    }
    if (process.env.TRACE === String(index) && tick % (5 * HZ) === 0 && state.act === 3) {
      console.log(min(tick), state.temperature + '°', sebi.state, inRed(sebi) ? 'RED' : roomAt(sebi), red?.thermostat, '|', state.players.map((p, i) =>
        (inRed(p) ? 'RED' : roomAt(p)) + (p.hidden ? ':hid' : '') + (p.held ? ':' + p.held : '') + (p.ghost ? ':ghost' : '') + (p.carrying ? ':carry' : '')
        + (sessions[i] && (room as never as { sessions: Map<string, { input?: { hold?: boolean } }> }) && [...(room as never as { sessions: Map<string, { input?: { hold?: boolean } }> }).sessions.values()][i].input?.hold ? ':HOLD' : '')).join(' '));
    }
    // M-042: TRACE3=<round>: the climb second by second.
    if (process.env.TRACE3 === String(index) && state.stairs && tick % HZ === 0) {
      console.log(tick, 'floor', state.stairs.floor, sebi.state, state.stairs.done !== undefined ? 'done' : (state.stairs.odd ?? []).join(), JSON.stringify({ ...state.stairs.puzzle, squares: undefined }), '|',
        bots.map((b, k) => `${(onStairs(sessions[k].pose) ? 'stairs' : roomAt(sessions[k].pose))}:${sessions[k].pose.x.toFixed(2)},${sessions[k].pose.z.toFixed(2)}${state.players[k].hidden ? ':hid' : ''}${state.players[k].held ? ':held' : ''}${state.players[k].ghost ? ':ghost' : ''} ${b.piece ?? ''}`).join(' | '));
    }
    return state;
  }
  function after(tick: number, state: Snapshot) {
    const before = state.sebi!.lectures;
    const after = room.snapshot();
    if (after.sebi && after.sebi.lectures > before) stats.lectures++;
    // M-055: every capture of the horror act and how it ended.
    after.players.forEach((p, i) => {
      const open = stats.captures.findLast((c) => c.who === i && !c.end), jail = (room as unknown as { sebi: { lockup: { since: number } } }).sebi?.lockup;
      if (p.locked === 'in' && (!open || open.out)) { if (open) open.end = 'again'; stats.captures.push({ who: i, n: stats.captures.filter((c) => c.who === i).length + 1, at: jail?.since ?? tick, way: '' }); return; }
      if (!open) return;
      if (p.locked === 'out' && !open.out) open.out = tick;
      if (p.blind && !open.way) open.way = 'light';
      if (p.ghost) open.end = open.out ? 'caught' : 'clock';
      else if (!p.locked) open.end = after.phase === 'playing' ? 'free' : 'round';
    });
    if (after.phase === 'playing') stats.ghosts = after.players.filter((p) => p.ghost).length;
    stats.end = tick;
    const tale = after.moment?.kind === 'chase' && after.moment.id in ACT1_CHASES ? after.moment : undefined;
    if (tale && !stats.act1.some((c) => c.startsWith(tale.id))) stats.act1.push(`${tale.id} ${(tick / HZ / 60).toFixed(1)}`);
    if (tale?.end && !stats.act1.at(-1)!.endsWith('!')) stats.act1[stats.act1.length - 1] += ' caught!';
    if (after.items?.hot) stats.wrench ||= tick;
    const dazed = after.items?.dazed;
    if (dazed && dazed.tick !== stats.dazed) { stats.dazed = dazed.tick; if (dazed.by === 'oil') stats.fell++; }
    const now = after.sebi?.sweep, on = (after.stairs?.floor ?? 0) - 1;
    if (now !== stats.sweep && on >= 0 && on < 3) { if (now === 'warn') stats.warned[on]++; if (now === 'here' && stats.sweep === 'warn') stats.visits[on]++; }
    if (now && after.sebi!.lectures > before) stats.caught++;
    stats.sweep = now;
    stats.pages = after.pages?.found ?? 0;
    const evening = after.stairs?.puzzle, last = state.stairs?.puzzle;
    if (evening?.kind === 'adverts' && last?.kind === 'adverts') {
      if (evening.tv !== last.tv && evening.tv === 'warn') stats.hers.breaks++;
      if (evening.tv !== last.tv && evening.tv === 'off') stats.hers.ends++;
      if (evening.glance && evening.glance.since !== last.glance?.since) stats.hers.glances++;
      if (evening.granny.grip && evening.granny.grip.who !== last.granny.grip?.who) stats.hers.grips++;
    }
    if (after.stairs) {
      stats.floor = after.stairs.floor;
      stats.floorAt[after.stairs.floor] ??= tick;
      if (after.stairs.floor === TOP && after.stairs.hello !== undefined) { stats.slam ||= tick; if (!after.stairs.odd?.length) stats.all ||= tick; }
      const slip = after.stairs.mistake;
      if (slip && slip.n !== visit.slipped) { visit.slipped = slip.n; stats.slips[after.stairs.floor - 1]++; }
    } else if (after.phase === 'playing' && stats.floorAt.length && !stats.climbEnd) stats.climbEnd = tick;
    // M-029: the horror act's changes of the flat (d door, c clothes, t TV).
    stats.changes = (room as unknown as { director: { log: { kind: string }[] } }).director.log.map((c) => c.kind[0]).join('');
    const npc = (room as unknown as { sebi?: { ceilings: number; fakes: number } }).sebi;
    stats.changes += ' ^' + (npc?.ceilings ?? 0) + ' ~' + (npc?.fakes ?? 0);
    stats.result = after.phase === 'playing' ? 'clock' : after.phase;
    if (after.phase !== 'playing') {
      // The snapshot of an ended round no longer says who is a ghost: ask the seats.
      if (after.phase === 'lost') stats.lost = sessions.every((s) => (s as { ghost?: boolean }).ghost) ? 'ghosts' : after.broken ? 'hammer' : 'gone';
      stats.result += ' ' + after.temperature + '°';
      stats.stars = after.recap?.stars;
      return false;
    }
    return true;
  }
  return { before, after, stats };
}

function simulate(index: number) {
  const real = Math.random;
  Math.random = seeded(100 + index);
  const room = new Room('TEST', () => 0);
  const sockets = Array.from({ length: players }, (_, i) => 'bot' + i);
  sockets.forEach((socket, i) => { room.join(socket, 'TEST'); room.pick(socket, CHARACTERS[i]); });
  room.navigate('select');
  room.navigate(1);
  if (process.env.LIFT !== '0') room.prepared('tv', true);
  // M-123/M-158: the game's own setting (`mercy` in server/room.ts), unless told otherwise: MERCY=0 is M-128's struggle, MERCY=1 Baia 2 every time.
  if (process.env.MERCY) room.mercy = process.env.MERCY === '1';
  let bots = drive(room, sockets, index);
  const story = room as unknown as { deaths: { safe?: { place: unknown } } };
  let place: unknown, since = 0;
  const said: string[] = [];
  let count = 0;
  for (let tick = 0; tick < 90 * 60 * HZ && room.playing; tick++) {
    const state = bots.before(tick);
    room.tick();
    const say = room.snapshot().sebi?.say;
    if (say && say.n !== count) { count = say.n; said.push(say.id); }
    const safe = story.deaths.safe;
    if (safe && safe !== place) { place = safe; since = tick; }
    if (!bots.after(tick, state)) {
      // On from the first death, as the TV offers it.
      const choice = room.snapshot().choices?.[0];
      if (!choice) break;
      bots.stats.deaths += room.snapshot().choices!.reduce((n, c) => n + c.who.length, 0);
      bots.stats.again.push({ place: String(safe?.place), ticks: tick - since });
      if (!room.again(choice.n).ok) break;
      bots = drive(room, sockets, index + 1000 * bots.stats.again.length, bots.stats);
      place = story.deaths.safe;
      since = tick;
    }
  }
  Math.random = real;
  bots.stats.scares = room.scares;
  bots.stats.shades = room.shades;
  bots.stats.house = Object.keys(room.house.view() ?? {}).join('+');
  bots.stats.chatter = room.chatter;
  bots.stats.sebiLines = said;
  return bots.stats;
}

const min = (ticks: number) => ticks ? (ticks / HZ / 60).toFixed(1) : '  - ';
// Imported (logs/m030): only drive() is wanted.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
function main() {
// M-030: the furniture where the real server has it (public/levels/apartment-layout.json, Xer's F2 layout);
// NOLAYOUT=1 for the plan's own places.
if (process.env.NOLAYOUT !== '1') useLayout(readLayout());
const results: ReturnType<typeof simulate>[] = [];
console.log('round  10°   flip   ice  broken  hung   end   result      lectures(captures) ghosts wrong lures windows opened offs moves radiators polls stars changes   | climb s: floor0 1 2 3 top home, last floor');
for (let i = 0; i < rounds; i++) {
  const r = simulate(first + i);
  results.push(r);
  console.log(String(first + i).padStart(4), ' ', min(r.ten).padStart(4), ' ', min(r.flip).padStart(4), ' ', min(r.ice).padStart(4), ' ', min(r.broken).padStart(4), ' ',
    min(r.hung).padStart(4), ' ', min(r.end).padStart(4), ' ', r.result.padEnd(10), ' ', (r.lectures + '(' + r.captures.length + ')').padEnd(8),
    '         ', r.ghosts, '    ', r.wrong, '   ', r.lures, '   ', r.windows, '     ', r.opened, '   ', r.offs, '   ', r.moves, '   ',
    (r.radiatorTicks / Math.max(1, r.end)).toFixed(1), '     ', r.polls, '   ', r.stars ?? '-', '  ', r.changes || '-', '  |', [0, 1, 2, 3, TOP, HOME].map((f) => floorSeconds(r, f)?.toFixed(0) ?? '-').join(' '),
    r.floor < 0 ? '-' : r.floor);
}
const wins = results.filter((r) => r.result.startsWith('won'));
const avg = (list: number[]) => list.length ? (list.reduce((a, b) => a + b, 0) / list.length / HZ / 60).toFixed(1) : '-';
const flips = results.filter((r) => r.flip).map((r) => r.flip);
console.log('\nplayers ' + players + ' · ' + PACE[players - 1] + ' s/degree · wins ' + wins.length + '/' + rounds + ' · flip at minute ' + avg(flips) + ' (' + flips.length + ' rounds) · win at minute '
  + avg(wins.map((r) => r.end)) + ' · target flip ' + ACTS.horror + ' °C · polls/round ' + (results.reduce((a, r) => a + r.polls, 0) / rounds).toFixed(1)
  + ' · stars ' + [1, 2, 3].map((n) => n + '★×' + wins.filter((r) => r.stars === n).length).join(' '));
// M-032: the climb and how rounds were lost.
const spread = (list: number[], digits = 0) => {
  if (!list.length) return '-';
  const sorted = [...list].sort((a, b) => a - b), n = sorted.length;
  const median = (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2;
  return `${median.toFixed(digits)} (${sorted[0].toFixed(digits)}–${sorted[n - 1].toFixed(digits)}, n ${n})`;
};
const minutes = wins.map((r) => r.end / HZ / 60);
console.log('act 1 chases: ' + (Object.keys(ACT1_CHASES)).map((id) => { const all = results.flatMap((r) => r.act1.filter((c) => c.startsWith(id))); return id + ' ' + all.length + ' (caught ' + all.filter((c) => c.endsWith('!')).length + ')'; }).join(' · ') + ' | ' + results.map((r) => r.act1.join(', ')).join(' / '));
console.log('win time, min: median ' + spread(minutes, 1) + ' · inside 13-16 min: ' + minutes.filter((m) => m >= 13 && m <= 16).length);
console.log('climb, front door to home, s: ' + spread(results.filter((r) => r.floorAt[HOME]).map((r) => (r.floorAt[HOME] - r.floorAt[0]) / HZ)));
console.log('per floor, s: ' + [0, 1, 2, 3, TOP, HOME].map((f) => (f === HOME ? 'home (to the door shut)' : f === TOP ? 'top' : 'floor ' + f)
  + ' ' + spread(results.flatMap((r) => floorSeconds(r, f) ?? []))).join(' · '));
const climbed = results.filter((r) => r.floorAt[TOP]);
console.log('floor 23, s: to the slam ' + spread(climbed.filter((r) => r.slam).map((r) => (r.slam - r.floorAt[TOP]) / HZ)) + ' · slam to the last find ' + spread(climbed.filter((r) => r.all).map((r) => (r.all - r.slam) / HZ))
  + ' · then down ' + spread(climbed.filter((r) => r.floorAt[HOME]).map((r) => (r.floorAt[HOME] - r.all) / HZ)));
// M-123.
const again = results.flatMap((r) => r.again), byPlace = [...new Set(again.map((a) => a.place))].sort();
console.log('returns per round ' + (again.length / rounds).toFixed(2) + ' (' + [0, 1, 2, 3].map((n) => n + (n > 2 ? '+' : '') + '×' + results.filter((r) => n > 2 ? r.again.length >= n : r.again.length === n).length).join(' ') + ') · deaths undone ' + results.reduce((a, r) => a + r.deaths, 0)
  + ' · played again, s: ' + spread(again.map((a) => a.ticks / HZ)) + ' · from ' + byPlace.map((p) => p + ' ' + again.filter((a) => a.place === p).length).join(', '));
console.log('puzzle mistakes per round, floors 1 2 3: ' + [0, 1, 2].map((f) => (results.reduce((a, r) => a + r.slips[f], 0) / rounds).toFixed(2)).join(' '));
const climbs = results.filter((r) => r.floorAt[1]);
console.log('Bunica per round: ' + (['breaks', 'glances', 'ends', 'grips'] as const).map((k) => k + ' ' + (climbs.reduce((a, r) => a + r.hers[k], 0) / Math.max(1, climbs.length)).toFixed(2)).join(' · '));
console.log('Sebi on floors 1 2 3, warnings per round: ' + [0, 1, 2].map((f) => (climbs.reduce((a, r) => a + r.warned[f], 0) / Math.max(1, climbs.length)).toFixed(2)).join(' ')
  + ' · visits ' + [0, 1, 2].map((f) => (climbs.reduce((a, r) => a + r.visits[f], 0) / Math.max(1, climbs.length)).toFixed(2)).join(' ')
  + ' · rounds with a warning on 0, 1, 2, 3 floors: ' + [0, 1, 2, 3].map((n) => climbs.filter((r) => r.warned.filter(Boolean).length === n).length).join(' ')
  + ' · caught in a visit: ' + results.reduce((a, r) => a + r.caught, 0));
const hot = results.filter((r) => r.wrench);
console.log('the wrench: in ' + hot.length + '/' + rounds + ' rounds, at minute ' + avg(hot.map((r) => r.wrench)) + ' · oil poured ' + results.reduce((a, r) => a + r.oil, 0) + ', slipped on ' + results.reduce((a, r) => a + r.fell, 0));
console.log('notebook pages per round: ' + (results.reduce((a, r) => a + r.pages, 0) / rounds).toFixed(2) + ', all six found in ' + results.filter((r) => r.pages === 6).length + '/' + rounds);
// M-055: a player's first capture, second and later, by how it ended.
const all = results.flatMap((r) => r.captures), kinds = ['free', 'caught', 'clock', 'again', 'round'] as const;
const tally = (list: Capture[]) => list.length + ': ' + kinds.map((k) => k + ' ' + list.filter((c) => (c.end ?? 'round') === k).length).join(', ');
const alone = all.filter((c) => c.n === 1 && !c.helped), judged = alone.filter((c) => c.end && c.end !== 'round');
console.log('captures per round ' + (all.length / rounds).toFixed(2) + ' · first, no help ' + tally(alone) + ' = ' + (100 * judged.filter((c) => c.end === 'free').length / Math.max(1, judged.length)).toFixed(0) + ' % free'
  + ' · first, helped ' + tally(all.filter((c) => c.n === 1 && c.helped)) + ' · later ' + tally(all.filter((c) => c.n > 1))
  + ' · by the light ' + all.filter((c) => c.way === 'light').length + ' · locked in for s ' + spread(all.filter((c) => c.out).map((c) => (c.out! - c.at) / HZ)));
// M-033 B: what the director did (its rules: tests/m033-scares.test.ts).
const scared = results.flatMap((r) => r.scares && r.flip ? [r.scares] : []), hits = scared.flatMap((s) => s.hits.filter((h) => KINDS.includes(h.id as Scare))), falses = scared.flatMap((s) => s.falses);
const kindsOf = (list: { id: string }[]) => KINDS.map((k) => k + ' ' + list.filter((h) => h.id === k).length).join(', ');
const sighted = results.flatMap((r) => r.shades && r.flip ? [r.shades.seen] : []), sightings = sighted.flat();
console.log("the house's own events (M-112): " + ['peek', 'eyes', 'crawl'].map((id) => id + ' ' + results.filter((r) => r.house?.includes(id)).length).join(', ') + ' of ' + results.length + ' rounds');
console.log('silhouettes in ' + sighted.length + ' rounds: ' + sightings.length + ' (per round ' + [0, 1, 2, 3, 4].map((n) => n + '×' + sighted.filter((s) => s.length === n).length).join(' ') + '), ' + sightings.filter((s) => !s.who).length + ' on the TV');
console.log('scares in ' + scared.length + ' rounds: ' + hits.length + ' (' + kindsOf(hits) + '; per round ' + [0, 1, 2, 3, 4].map((n) => n + '×' + scared.filter((s) => s.hits.filter((h) => KINDS.includes(h.id as Scare)).length === n).length).join(' ')
  + ') · false alarms ' + falses.length + ' (' + kindsOf(falses) + ') · Adiță ' + scared.filter((s) => s.hits.some((h) => h.id === 'adita')).length
  + ' · Marică\'s PC ' + scared.filter((s) => s.hits.some((h) => h.id === 'pc')).length
  + ' · shortest gap before one, s: ' + Math.min(...scared.flatMap((s) => s.clock.flatMap((c, i) => i && KINDS.includes(c.by as Scare) && s.clock[i - 1].by !== 'catch' ? [(c.tick - s.clock[i - 1].tick) / HZ] : []))).toFixed(0));
for (const id of ['struggle', 'race', 'redDoor', 'bookcase']) {
  const all = results.flatMap((r) => r.chases.filter((c) => c.id === id)), last = new Map<string, number>();
  for (const { parts } of all) last.set(parts.at(-1)!, (last.get(parts.at(-1)!) ?? 0) + 1);
  console.log('chase ' + id + ': ' + all.length + ' in ' + results.filter((r) => r.chases.some((c) => c.id === id)).length + ' of ' + results.length + ' rounds, lost ' + all.filter((c) => c.won === false).length + ', ends at ' + [...last].map(([part, n]) => part + ' ' + n).join(', '));
}
// M-180: every chase of the story, round by round: how often it came (again after a death counts too), the quiet before it, who had two running.
const story = results.map((r) => r.chases.filter((c) => !['struggle', 'hammer'].includes(c.id)));
for (const id of STORY) {
  const times = story.map((list) => list.filter((c) => c.id === id).length), of = (want: (n: number) => boolean) => times.filter(want).length;
  const quiet = story.flatMap((list) => list.flatMap((c, i) => c.id === id && i ? [(c.since - list[i - 1].till) / HZ] : []));
  const twice = story.reduce((n, list) => n + list.filter((c, i) => c.id === id && i && list[i - 1].who === c.who && list[i - 1].id !== id).length, 0);
  console.log('M-180 ' + id.padEnd(9) + ' began in ' + of(Boolean) + ' of ' + results.length + ' rounds (once ' + of((n) => n === 1) + ', more ' + of((n) => n > 1) + ') · s since the last chase ' + spread(quiet) + ' · same one twice running ' + twice);
}
// M-198: where a friend's button came up, and what came after it.
console.log('a friend was asked: ' + (story.flatMap((r, i) => r.flatMap((c) => { const at = c.id in FRIEND ? c.parts.findIndex((p) => FRIENDS_TURN.has(p)) : -1; return at < 0 ? [] : [`${first + i}:${c.id} ${c.parts.slice(at).join('>')}`]; })).join(' · ') || 'never'));
console.log('M-180 rounds: ' + results.map((r, i) => (first + i) + ':' + r.result.split(' ')[0] + '[' + story[i].map((c) => c.id + (c.won === false ? '!' : '')).join(' ') + ']').join(' '));
// M-085: what the players said (server/chatter.ts), and Sebi's share of new lines.
const logs = results.map((r) => r.chatter!.log), spoken = logs.flat();
const momentOf = (id: string) => /^D/.test(id) ? 'exchange' : PLAYER_LINES[id].moment;
const count = (list: string[]) => [...new Set(list)].sort().map((k) => k + ' ' + (list.filter((x) => x === k).length / rounds).toFixed(1)).join(', ');
console.log('player lines per round: ' + (spoken.length / rounds).toFixed(1) + ' (per player: ' + (spoken.length / rounds / players).toFixed(1) + ', most ' + Math.max(...logs.flatMap((log) => CHARACTERS.map((c) => log.filter((l) => l.by === c).length)))
  + ') · ' + count(spoken.map((l) => momentOf(l.id))) + ' · said twice in a round: ' + (logs.reduce((n, log) => n + log.length - new Set(log.map((l) => l.id)).size, 0) / rounds).toFixed(1)
  + ' · cut off by Sebi: ' + (spoken.filter((l) => l.cut).length / rounds).toFixed(1));
const his = results.flatMap((r) => r.sebiLines);
console.log("Sebi's lines per round: " + (his.length / rounds).toFixed(1) + ', of them new (M-085): ' + (his.filter((id) => /^N/.test(id)).length / rounds).toFixed(1) + ' · ' + count(his.filter((id) => /^N/.test(id))));
const losses = results.filter((r) => !r.result.startsWith('won'));
console.log('lost: ' + (losses.map((r) => (r.lost || 'other') + (r.floor < 0 ? ' (before the climb)' : r.climbEnd ? ' (after the climb)' : ' (floor ' + r.floor + ')')).join(', ') || 'none'));
}
/** M-032: seconds spent on a floor, when the round also left it. */
function floorSeconds(r: ReturnType<typeof simulate>, floor: number) {
  const from = r.floorAt[floor], to = floor === HOME ? r.climbEnd : r.floorAt[floor + 1];
  return from && to ? (to - from) / HZ : undefined;
}
