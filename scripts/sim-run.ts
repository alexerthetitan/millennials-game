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
// Run: node scripts/sim-run.ts [rounds] [players 1-4, default 3]     Prints one line per round and the spread.
// M-030: with one bot it does every job (windows too); a fourth bot is a second helper.
import { pathToFileURL } from 'node:url';
import { Room } from '../server/room.ts';
import { readLayout } from '../server/layout.ts';
import { useLayout } from '../shared/level/layout.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { route, sees } from '../server/navigation.ts';
import { ACTS, CHARACTERS, HZ, PACE, REDROOM, ROUND } from '../shared/constants.ts';
import { heaters, inRed, landmarks, mounts, RED, roomAt, rooms, taps, windows, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, distanceTo, doorsInReach, heaterInReach, hideSpots, mountStand, spotRoom, windowInReach } from '../shared/level/motion.ts';
import { clues, redPoints } from '../shared/level/red.ts';

const rounds = Number(process.argv[2]) || 20;
const players = Math.min(4, Math.max(1, Number(process.argv[3]) || 3));
// PACE=<seconds>: try another seconds-per-degree for this player count (tuning only; the game reads shared/constants.ts).
if (process.env.PACE) (PACE as unknown as number[])[players - 1] = Number(process.env.PACE);
/** How often a bot picks Sebi's take in a midnight lecture, and how often it touches a wrong object. */
const SKILL = { take: .6, wrongClue: .2, searchTicks: 7 * HZ, reactTicks: 1.5 * HZ, findTicks: 20 * HZ,
  /** How often the team catches the TV naming the thermostat's new room in its 2 s. */
  catchShown: .6,
  /** Act 3 hunts: the cameras lose him; a bot still hears/sees him this close. */
  hearRange: 4 };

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
const windowStands = new Map(windows.map((w) => [w.room, standAt(w.box, w.room, (at) => windowInReach(at, [w.room])?.room === w.room)]));
const heaterStands = new Map(heaters.map((h) => [h.room, standAt(h.box, h.room as RoomId, (at) => heaterInReach(at)?.room === h.room)]));

interface Bot {
  socket: string; role: 'heater' | 'helper' | 'lurer'; path: Point[]; goal?: Point; wait: number; seq: number;
  /** The red-room object it is looking for, and how long it still searches. */
  clue?: string; search: number; away: number;
  /** The radiator it is on its way to open. */
  radiator?: RoomId;
}

/** M-030: the bots, attachable to any Room with a round running: `sockets[i]` plays CHARACTERS[i]. Each server tick:
 *  before() (they read the snapshot and send input and USE like phones), room.tick(), after() (stats; false once the
 *  round ended). logs/m030 uses it to play a round through the real server while the phone pages are joined. */
export function drive(room: Room, sockets: string[], index: number) {
  const random = seeded(4000 + index);
  const bots: Bot[] = (['heater', 'helper', 'lurer', 'helper'] as const).slice(0, sockets.length).map((role, i) =>
    ({ socket: sockets[i], role, path: [], wait: 0, seq: 1e6, search: 0, away: 0 }));
  const all = (room as unknown as { sessions: Map<string, { socket: string | null; pose: Point & { yaw: number } }> }).sessions;
  const sessions = sockets.map((socket) => [...all.values()].find((session) => session.socket === socket)!);
  const stats = { ten: 0, flip: 0, ice: 0, broken: 0, hung: 0, end: 0, lectures: 0, midnight: 0, ghosts: 0, wrong: 0, windows: 0, lures: 0,
    opened: 0, offs: 0, moves: 0, radiatorTicks: 0, polls: 0, stars: undefined as number | undefined, changes: '', result: 'clock' as string };
  let lastPoll = 0;
  // Where the thermostat hangs, since when, and whether the team saw where it went (the TV names it for 2 s).
  let statRoom = 'sebi', movedAt = -Infinity, statSeen = true, openBefore = 0, wasOn = true;
  // Where the TV last showed him (the cameras lose him in act 3 hunts).
  let lastSeen: Point = { x: 0, z: 0 };
  let lectureSeen = '';

  function walk(bot: Bot, pose: Point, to: Point, run = false) {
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

  function before(tick: number) {
    // A page that reloads rejoins its seat under a new socket: the bot follows the seat.
    bots.forEach((bot, i) => { bot.socket = sessions[i].socket ?? bot.socket; });
    const state = room.snapshot();
    const sebi = state.sebi!;
    const red = state.red;
    const hunting = sebi.state === 'GoToThermostat' || sebi.state === 'EjectPlayer';
    const iceBroken = (red?.found.length ?? 0) >= REDROOM.need;
    if (state.temperature >= 10 && !stats.ten) stats.ten = tick;
    if (state.act === 3 && !stats.flip) stats.flip = tick;
    if (red?.thermostat === 'ice' && !stats.ice) stats.ice = tick;
    if (iceBroken && !stats.broken) stats.broken = tick;
    if (red?.thermostat === 'hung' && !stats.hung) stats.hung = tick;
    stats.windows = Math.max(stats.windows, state.windows.length);
    const heat = state.heat!;
    const stat = heat.thermostat;
    // The TV names the new room for 2 s: the team catches it or not (then someone has to go and look).
    if (stat.room !== statRoom && !stat.carried) { statRoom = stat.room; movedAt = tick; statSeen = random() < SKILL.catchShown; stats.moves++; }
    const statKnown = statSeen || tick - movedAt > SKILL.findTicks;
    if (wasOn && !stat.on) stats.offs++;
    wasOn = stat.on;
    if (heat.open.length > openBefore) stats.opened += heat.open.length - openBefore;
    openBefore = heat.open.length;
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
      if (me.ghost) { send(); return; }
      // A lecture: answer after a second of thought.
      const lecture = room.lectureView(bot.socket);
      if (lecture) {
        const key = bot.socket + lecture.index + lecture.stage;
        if (lecture.stage === 'pick' && key !== lectureSeen && (lecture.seconds ?? 9) <= 6) {
          lectureSeen = key;
          const lectureState = (room as unknown as { sebi: { lecture: { flipped: boolean[]; index: number } } }).sebi.lecture;
          const sebiChoice = lectureState.flipped[lectureState.index] ? 1 : 0;
          const right = random() < (lecture.midnight ? SKILL.take : .5);
          room.answer(bot.socket, right ? sebiChoice : 1 - sebiChoice);
        } else if (lecture.stage === 'verdict' && key !== lectureSeen) { lectureSeen = key; room.answer(bot.socket, 0); }
        send();
        return;
      }
      if (me.held) { send(); return; }
      // What this player knows of him: the TV, except in an act 3 hunt, where only what is close is heard.
      const lost = state.act === 3 && sebi.cycle?.phase === 'hunt';
      const him: Point = !lost || inRed(sebi) === inRed(pose) && far(sebi, pose) < SKILL.hearRange ? sebi : lastSeen;
      const sebiNear = inRed(him) === inRed(pose) ? far(him, pose) : 99;

      // Hidden: hold the breath while he looks, come out when he is away.
      if (me.hidden) {
        breath = !!sebi.check;
        if (!sebi.check && (sebiNear > 6 || inRed(him) !== inRed(pose) || roomAt(him) !== roomAt(pose) && sebiNear > 3.5) && --bot.away <= 0) room.hide(bot.socket, null);
        send();
        return;
      }
      const hideHere = () => {
        const here = inRed(pose) ? 'red' : roomAt(pose);
        const spots = hideSpots.filter((s) => inRed(pose) ? s.id.startsWith('red') : !s.id.startsWith('red') && spotRoom.get(s.id) === here);
        const spot = spots.sort((a, b) => far(middle(a.box), pose) - far(middle(b.box), pose))[0];
        if (!spot) return false;
        const at = inRed(pose) ? { x: middle(spot.box).x, z: middle(spot.box).z + (spot.id === 'redBed' ? 1.3 : 0) } : approach(spot.box, here as never);
        intent = walk(bot, pose, at, true);
        room.hide(bot.socket, spot.id);
        bot.away = 2 * HZ;
        return true;
      };

      // ── Inside the red room ──
      if (inRed(pose)) {
        if (sebi.state === 'RedCheck' || sebi.check?.spot === 'red') { hideHere(); send(); return; }
        if (me.carrying === 'thermostat' || iceBroken && red?.thermostat !== 'ice') {
          // Out: a tap on the door once the ice is broken.
          intent = walk(bot, pose, { x: redPoints.exit.x - .5, z: redPoints.exit.z });
          if (far(pose, redPoints.exit) < .9) room.use(bot.socket, { kind: 'exit', yaw: face(pose, redPoints.exit), id: 'red' });
        } else if (iceBroken) {
          intent = walk(bot, pose, redPoints.stand);
          if (far(pose, redPoints.stand) < .35) room.use(bot.socket, { kind: 'take', yaw: face(pose, redPoints.ice), id: 'thermostat' });
        } else {
          if (!bot.clue || red!.found.includes(bot.clue)) {
            const wrong = random() < SKILL.wrongClue;
            const left = clues.filter((c) => c.real !== wrong && !red!.found.includes(c.id));
            bot.clue = left[Math.floor(random() * left.length)]?.id;
            bot.search = SKILL.searchTicks;
          }
          const clue = clues.find((c) => c.id === bot.clue);
          if (clue && --bot.search <= 0) {
            const stand = standBy(clue);
            intent = walk(bot, pose, stand);
            if (far(pose, stand) < .3) {
              room.use(bot.socket, { kind: 'clue', yaw: face(pose, clue), id: clue.id });
              if (!clue.real) stats.wrong++;
              bot.clue = undefined;
            }
          }
        }
        send();
        return;
      }

      // ── In the flat ──
      const thermostatHere = !red || red.thermostat === 'hung' || red.thermostat === 'wall';
      // Flee: he is coming for the heat or for someone, and he is close.
      // In the hunt: he is in this room, or close and looking this way (the team watches him on the TV).
      const busy = sebi.state === 'Distracted' || sebi.state === 'Lecture' || sebi.state === 'Stuck' || sebi.state === 'RedCheck'
        || sebi.state === 'Tea';
      const phase = sebi.cycle?.phase ?? 'calm';
      // In sight of each other (a player sees him, not his view cone): him turned towards the player.
      const seen = sees({ ...him, yaw: face(him, pose) }, pose, state.closed, state.dark, 6);
      const threat = state.act === 3 || phase === 'hunt' || phase === 'signs'
        ? !busy && !inRed(him) && (roomAt(him) === roomAt(pose) && sebiNear < 7 || sebiNear < 6 && seen)
        : hunting && sebiNear < 6;
      if (threat && (bot.wait = Math.max(bot.wait, 1)) && --bot.search <= -SKILL.reactTicks) {
        if (state.act === 1 || !hideHere()) intent = walk(bot, pose, landmarks.patrol[roomAt(pose) === 'living' ? 'gaming' : 'living'], state.act === 3);
        send();
        return;
      }
      if (!threat) bot.search = 0;
      // Doors in the way.
      for (const door of doorsInReach(pose)) {
        if (state.closed.includes(door.id) && bot.path.length && far(middle(door.box), bot.path[0]) < 1.2
          && !(state.act === 3 && door.id === 'andrei')) room.use(bot.socket, { kind: 'door', yaw: face(pose, middle(door.box)), id: door.id });
      }
      if (me.carrying === 'thermostat') {
        intent = walk(bot, pose, landmarks.thermostat);
        if (intent.there) room.use(bot.socket, { kind: 'hang', yaw: face(pose, { x: 4.77, z: 3.3 }), id: 'sebi' });
        send();
        return;
      }
      if (red && !thermostatHere) {
        // The thermostat is behind the red door: heater and helper go in once the ice has set.
        if (bot.role !== 'lurer' && red.thermostat === 'ice') {
          intent = walk(bot, pose, redPoints.hall);
          if (intent.there) room.use(bot.socket, { kind: 'red', yaw: face(pose, { x: 5.26, z: 6.19 }), id: 'andrei' });
        } else if (red.thermostat === 'floor' && red.at && bot.role !== 'lurer') {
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
      // The thermostat: switched off (tap it on) or taped (hold 6 s), once the team knows where it hangs.
      const fixer = bot.role === 'heater' || bot.role === 'helper' && state.act >= 2;
      if (fixer && thermostatHere && !stat.on && !stat.carried && statKnown && sebi.state !== 'Relocate'
        && !(roomAt(him) === stat.room && sebiNear < 5)) {
        const stand = mountStand(stat.room);
        const mount = mounts[stat.room as RoomId];
        intent = walk(bot, pose, stand);
        if (far(pose, stand) < .35) {
          intent.yaw = face(pose, middle(mount.box));
          if (stat.tape) hold = true;
          else room.use(bot.socket, { kind: 'thermostat', yaw: intent.yaw, id: stat.room });
        }
        send();
        return;
      }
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
      // Nothing to do: wait in a room away from him.
      const quiet = rooms.map((r) => r.id).filter((id) => id !== RED.door && id !== roomAt(him))
        .sort((a, b) => far(landmarks.patrol[b as RoomId], him) - far(landmarks.patrol[a as RoomId], him))[i % 2];
      intent = walk(bot, pose, landmarks.patrol[quiet as RoomId]);
      send();
    });
    if (!(state.act === 3 && sebi.cycle?.phase === 'hunt')) lastSeen = { x: sebi.x, z: sebi.z };
    if (process.env.TRACE2 === String(index) && tick % (10 * HZ) === 0) {
      console.log(min(tick), state.temperature + '°', sebi.state, roomAt(sebi), JSON.stringify(state.heat), 'win', state.windows.join(','), '|',
        bots.map((b, k) => `${b.role}:${roomAt(sessions[k].pose)}:${b.radiator ?? '-'}${state.players[k].held ? ':' + state.players[k].held : ''}${state.players[k].hidden ? ':hid' : ''}`).join(' '));
    }
    if (process.env.TRACE === String(index) && tick % (5 * HZ) === 0 && state.act === 3) {
      console.log(min(tick), state.temperature + '°', sebi.state, inRed(sebi) ? 'RED' : roomAt(sebi), red?.thermostat, '|', state.players.map((p, i) =>
        (inRed(p) ? 'RED' : roomAt(p)) + (p.hidden ? ':hid' : '') + (p.held ? ':' + p.held : '') + (p.ghost ? ':ghost' : '') + (p.carrying ? ':carry' : '')
        + (sessions[i] && (room as never as { sessions: Map<string, { input?: { hold?: boolean } }> }) && [...(room as never as { sessions: Map<string, { input?: { hold?: boolean } }> }).sessions.values()][i].input?.hold ? ':HOLD' : '')).join(' '));
    }
    return state;
  }
  function after(tick: number, state: Snapshot) {
    const before = state.sebi!.lectures;
    const after = room.snapshot();
    if (after.sebi && after.sebi.lectures > before) { stats.lectures++; if (after.act === 3) stats.midnight++; }
    if (after.phase === 'playing') stats.ghosts = after.players.filter((p) => p.ghost).length;
    stats.end = tick;
    // M-029: the horror act's changes of the flat (d door, c clothes, t TV).
    stats.changes = (room as unknown as { director: { log: { kind: string }[] } }).director.log.map((c) => c.kind[0]).join('');
    const npc = (room as unknown as { sebi?: { ceilings: number; fakes: number } }).sebi;
    stats.changes += ' ^' + (npc?.ceilings ?? 0) + ' ~' + (npc?.fakes ?? 0);
    stats.result = after.phase === 'playing' ? 'clock' : after.phase;
    if (after.phase !== 'playing') {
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
  const bots = drive(room, sockets, index);
  for (let tick = 0; tick < ROUND.durationTicks + 10 * HZ && room.playing; tick++) {
    const state = bots.before(tick);
    room.tick();
    if (!bots.after(tick, state)) break;
  }
  Math.random = real;
  return bots.stats;
}

const min = (ticks: number) => ticks ? (ticks / HZ / 60).toFixed(1) : '  - ';
// Imported (logs/m030): only drive() is wanted.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
function main() {
// M-030: the furniture where the real server has it (public/levels/apartment-layout.json, Xer's F2 layout);
// NOLAYOUT=1 for the plan's own places.
if (process.env.NOLAYOUT !== '1') useLayout(readLayout());
const results = [];
console.log('round  10°   flip   ice  broken  hung   end   result      lectures(midnight) ghosts wrong lures windows opened offs moves radiators polls stars changes');
for (let i = 0; i < rounds; i++) {
  const r = simulate(i);
  results.push(r);
  console.log(String(i).padStart(4), ' ', min(r.ten).padStart(4), ' ', min(r.flip).padStart(4), ' ', min(r.ice).padStart(4), ' ', min(r.broken).padStart(4), ' ',
    min(r.hung).padStart(4), ' ', min(r.end).padStart(4), ' ', r.result.padEnd(10), ' ', (r.lectures + '(' + r.midnight + ')').padEnd(8),
    '         ', r.ghosts, '    ', r.wrong, '   ', r.lures, '   ', r.windows, '     ', r.opened, '   ', r.offs, '   ', r.moves, '   ',
    (r.radiatorTicks / Math.max(1, r.end)).toFixed(1), '     ', r.polls, '   ', r.stars ?? '-', '  ', r.changes || '-');
}
const wins = results.filter((r) => r.result.startsWith('won'));
const avg = (list: number[]) => list.length ? (list.reduce((a, b) => a + b, 0) / list.length / HZ / 60).toFixed(1) : '-';
const flips = results.filter((r) => r.flip).map((r) => r.flip);
console.log('\nplayers ' + players + ' · ' + PACE[players - 1] + ' s/degree · wins ' + wins.length + '/' + rounds + ' · flip at minute ' + avg(flips) + ' (' + flips.length + ' rounds) · win at minute '
  + avg(wins.map((r) => r.end)) + ' · wins inside 10-14 min: ' + wins.filter((r) => r.end >= 10 * 60 * HZ && r.end <= 14 * 60 * HZ).length
  + ' · target flip ' + ACTS.horror + ' °C · polls/round ' + (results.reduce((a, r) => a + r.polls, 0) / rounds).toFixed(1)
  + ' · stars ' + [1, 2, 3].map((n) => n + '★×' + wins.filter((r) => r.stars === n).length).join(' '));
}
