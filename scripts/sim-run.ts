// Pacing simulation (M-024): whole rounds through the real Room with three walking bots that play like a decent
// team, to see how long a run takes (design: the flip near minute 7, the win near minute 12, inside 10-14).
// The bots only use what a player has: joystick input, USE, hiding, holding breath, lecture answers.
//   heater  holds the thermostat, walks away when Sebi comes for it, comes back when he has gone
//   helper  closes windows, holds too when there is nothing else to do
//   lurer   opens a tap when Sebi heads for the heat, holds too in between
// From the flip: heater and helper go through the red door, find three differences (now and then a wrong one),
// hide and hold their breath when he looks in, carry the thermostat back and hang it; then all three heat again.
// Run: node scripts/sim-run.ts [rounds]     Prints one line per round and the spread.
import { Room } from '../server/room.ts';
import { route, sees } from '../server/navigation.ts';
import { ACTS, CHARACTERS, HZ, REDROOM, ROUND } from '../shared/constants.ts';
import { inRed, landmarks, roomAt, taps, windows, type Point } from '../shared/level/apartment.ts';
import { approach, blocked, doorsInReach, hideSpots, spotRoom } from '../shared/level/motion.ts';
import { clues, redPoints } from '../shared/level/red.ts';

const rounds = Number(process.argv[2]) || 20;
/** How often a bot picks Sebi's take in a midnight lecture, and how often it touches a wrong object. */
const SKILL = { take: .6, wrongClue: .2, searchTicks: 7 * HZ, reactTicks: 1.5 * HZ };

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

interface Bot {
  socket: string; role: 'heater' | 'helper' | 'lurer'; path: Point[]; goal?: Point; wait: number; seq: number;
  /** The red-room object it is looking for, and how long it still searches. */
  clue?: string; search: number; away: number;
}

function simulate(index: number) {
  const random = seeded(4000 + index);
  const real = Math.random;
  Math.random = seeded(100 + index);
  const room = new Room('TEST', () => 0);
  const bots: Bot[] = (['heater', 'helper', 'lurer'] as const).map((role, i) => {
    const socket = 'bot' + i;
    room.join(socket, 'TEST');
    room.pick(socket, CHARACTERS[i]);
    return { socket, role, path: [], wait: 0, seq: 0, search: 0, away: 0 };
  });
  room.navigate('select');
  room.navigate(1);
  const sessions = [...(room as unknown as { sessions: Map<string, { pose: Point & { yaw: number } }> }).sessions.values()];
  const stats = { ten: 0, flip: 0, ice: 0, broken: 0, hung: 0, end: 0, lectures: 0, midnight: 0, ghosts: 0, wrong: 0, windows: 0, lures: 0,
    result: 'clock' as string };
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

  for (let tick = 0; tick < ROUND.durationTicks + 10 * HZ && room.playing; tick++) {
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
      const sebiNear = inRed(sebi) === inRed(pose) ? far(sebi, pose) : 99;

      // Hidden: hold the breath while he looks, come out when he is away.
      if (me.hidden) {
        breath = !!sebi.check;
        if (!sebi.check && (sebiNear > 6 || inRed(sebi) !== inRed(pose) || roomAt(sebi) !== roomAt(pose) && sebiNear > 3.5) && --bot.away <= 0) room.hide(bot.socket, null);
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
      const busy = sebi.state === 'Distracted' || sebi.state === 'Lecture' || sebi.state === 'Stuck' || sebi.state === 'RedCheck';
      const threat = state.act === 3
        ? !busy && !inRed(sebi) && (roomAt(sebi) === roomAt(pose) && sebiNear < 7 || sebiNear < 6 && sees(sebi, pose, state.closed, state.dark, 6))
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
      // Jobs before holding.
      const open = bot.role === 'helper' ? windows.find((w) => state.windows.includes(w.room)) : undefined;
      if (open) {
        const at = approach(open.box, open.room);
        intent = walk(bot, pose, at);
        if (intent.there) room.use(bot.socket, { kind: 'window', yaw: face(pose, middle(open.box)) });
        send();
        return;
      }
      if (bot.role === 'lurer' && hunting && !state.water.length && tick > bot.wait) {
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
      // Hold the heat (a step apart so three fit).
      const spot = { x: landmarks.thermostat.x - i * .32, z: landmarks.thermostat.z };
      intent = walk(bot, pose, spot);
      if (far(pose, landmarks.thermostat) < ROUND.reach) { hold = true; intent.yaw = face(pose, { x: 4.77, z: 3.3 }); }
      send();
    });
    if (process.env.TRACE === String(index) && tick % (5 * HZ) === 0 && state.act === 3) {
      console.log(min(tick), state.temperature + '°', sebi.state, inRed(sebi) ? 'RED' : roomAt(sebi), red?.thermostat, '|', state.players.map((p, i) =>
        (inRed(p) ? 'RED' : roomAt(p)) + (p.hidden ? ':hid' : '') + (p.held ? ':' + p.held : '') + (p.ghost ? ':ghost' : '') + (p.carrying ? ':carry' : '')
        + (sessions[i] && (room as never as { sessions: Map<string, { input?: { hold?: boolean } }> }) && [...(room as never as { sessions: Map<string, { input?: { hold?: boolean } }> }).sessions.values()][i].input?.hold ? ':HOLD' : '')).join(' '));
    }
    const before = state.sebi!.lectures;
    room.tick();
    const after = room.snapshot();
    if (after.sebi && after.sebi.lectures > before) { stats.lectures++; if (after.act === 3) stats.midnight++; }
    if (after.phase === 'playing') stats.ghosts = after.players.filter((p) => p.ghost).length;
    stats.end = tick;
    stats.result = after.phase === 'playing' ? 'clock' : after.phase;
    if (after.phase !== 'playing') {
      stats.result += ' ' + after.temperature + '°';
      break;
    }
  }
  Math.random = real;
  return stats;
}

const min = (ticks: number) => ticks ? (ticks / HZ / 60).toFixed(1) : '  - ';
const results = [];
console.log('round  10°   flip   ice  broken  hung   end   result      lectures(midnight) ghosts wrong lures windows');
for (let i = 0; i < rounds; i++) {
  const r = simulate(i);
  results.push(r);
  console.log(String(i).padStart(4), ' ', min(r.ten).padStart(4), ' ', min(r.flip).padStart(4), ' ', min(r.ice).padStart(4), ' ', min(r.broken).padStart(4), ' ',
    min(r.hung).padStart(4), ' ', min(r.end).padStart(4), ' ', r.result.padEnd(10), ' ', (r.lectures + '(' + r.midnight + ')').padEnd(8),
    '         ', r.ghosts, '    ', r.wrong, '   ', r.lures, '   ', r.windows);
}
const wins = results.filter((r) => r.result.startsWith('won'));
const avg = (list: number[]) => list.length ? (list.reduce((a, b) => a + b, 0) / list.length / HZ / 60).toFixed(1) : '-';
const flips = results.filter((r) => r.flip).map((r) => r.flip);
console.log('\nwins ' + wins.length + '/' + rounds + ' · flip at minute ' + avg(flips) + ' (' + flips.length + ' rounds) · win at minute '
  + avg(wins.map((r) => r.end)) + ' · wins inside 10-14 min: ' + wins.filter((r) => r.end >= 10 * 60 * HZ && r.end <= 14 * 60 * HZ).length
  + ' · target flip ' + ACTS.horror + ' °C');
