// Sebi simulation (M-024 step 2, "Sebi per phase"): 20 seeded rounds through all three acts with a scripted heater,
// a scripted window closer and some running noises. Reports stuck events, ticks per room, checks per act, windows
// opened, wall / closed-door violations, and that every hiding-spot check ends.
// Step 3 adds scripted lures (gameplay v2 §6b): every ~40 s in acts 1-2 a bot throws clothes, opens a tap or switches
// a light on (rotating). Reports lures taken per kind, how each Distracted stretch ended (fixed / dropped), lures he
// followed in act 3 (allowed: clothes and water still work in the hunt, design §7) and the longest Distracted stretch.
// Step 4 adds two bots (alex, rada) that get caught on purpose now and then: every ~35 s one walks up and talks to
// him ("Ia-l la vorbă") or, in act 3, just stands where he will see them; they follow the ear walk like the Room
// places a captive, answer each pick after 0-9 s (right 70 % of the time; a late midnight pick is a timeout), and
// sometimes drop their phone mid-walk or mid-lecture (back 10 s later). Ghosts leave the World. Reports catches per
// outcome, catches that never end, the longest grab-to-kitchen walk, ear walks over 25 s, a chase target that is a
// ghost or offline for over 3 s, and the captive inside a wall.
// Step 6 adds the red door (design §7): after the flip Sebi carries the thermostat into the ice; a scripted bot
// goes through the red door, uses a difference every 8-20 s (a wrong object 20 % of the time, which makes a noise),
// hides under the copy of the bed when he comes (holds the breath 85 % of the time), takes the thermostat at three
// cracks, walks it back at 70 % speed (caught: it falls there and the bot walks back for it) and hangs it. Reports
// red checks (timed ones against "due": 40 s after his last one, 6 s sooner per crack, min 10 s, counted from when he
// is free again; on time = started within 3 s of due), alarm checks (after a wrong USE) and their delay, and the
// longest stretch he is away from the hunt on red-door business (Carry + RedCheck).
// Run: node scripts/sim-sebi.ts   (exit code 1 when a round breaks one of the rules)
import { type HeatControls, type Lure, type Noise, Sebi, type World } from '../server/sebi.ts';
import type { Stat } from '../server/room.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, CHECK, CYCLE, HEAT, HZ, LOCKUP, REDROOM, ROUND, WALK_SPEED, type Character } from '../shared/constants.ts';
import type { Player } from '../shared/protocol.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';
import { doors, heaters, inRed, landmarks, radiators, RED, roomAt, rooms, taps, type Point, type RoomId } from '../shared/level/apartment.ts';
import { drawClues, redPoints, type ThermostatPlace } from '../shared/level/red.ts';
import { doorSide, radiatorStand, route } from '../server/navigation.ts';
import { approach, blocked, pieceRoom } from '../shared/level/motion.ts';
import { readLayout } from '../server/layout.ts';
import { useLayout } from '../shared/level/layout.ts';
// M-030: the furniture where the real server has it (Xer's F2 layout); NOLAYOUT=1 for the plan's own places.
if (process.env.NOLAYOUT !== '1') useLayout(readLayout());

const roundCount = 20;
/** No movement this long outside a lecture, the gas bill, a check or the stare is a stuck event. */
const stuckTicks = 45 * HZ;
/** Walking (a path) but not moving this long is a stuck event too. */
const stuckTravel = 2 * HZ;
/** A check (coming + warn + hold) longer than this never ended. */
const longestCheck = 30 * HZ;

function seconds(ticks: number) { return (ticks / HZ).toFixed(1); }

/** mulberry32 */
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

/** A light lure as the Room builds it: stand by the switch on the room side; seen through the room middle or door. */
function lightLure(id: RoomId, since: number): Lure {
  const room = rooms.find((r) => r.id === id)!;
  const middle = landmarks.patrol[id];
  const door = doors.find((d) => d.id === id)?.box;
  const k = .45 / (Math.hypot(middle.x - room.switch.x, middle.z - room.switch.z) || 1);
  return { kind: 'light', id, since, x: room.switch.x + (middle.x - room.switch.x) * k, z: room.switch.z + (middle.z - room.switch.z) * k,
    look: [middle, ...(door ? [{ x: door.x + door.w / 2, z: door.z + door.d / 2 }] : [])] };
}
const lureEvery = 40 * HZ;
/** Step 4 bots: a catch on purpose about this often; an ear walk longer than this is reported. */
const catchEvery = 35 * HZ;
const longEarWalk = 25 * HZ;
/** A chase target that is a ghost or offline for longer than this is reported. */
const badTarget = 3 * HZ;
/** Where an idle bot waits (the gaming room, far from his routine). */
const parked = { x: 3.6, z: 10.3 };
interface Bot { player: Player; ghost: boolean; back?: number; answerAt?: number; answerKey?: string; drop?: 'walk' | 'lecture';
  /** Step 6: the red-room bot's hiding spot, whether it fails to hold its breath, and its walk (path, speed). */
  hidden?: string; slips?: boolean; path?: Point[] }
/** Step 6: a timed red check counts as on time when it starts within this long of due. */
const redSlack = 3 * HZ;
/** Walk a bot one tick along `bot.path` at `speed` m/s. True once there. */
function stepBot(bot: Bot, speed: number) {
  let budget = speed / HZ;
  while (budget > 0 && bot.path?.length) {
    const next = bot.path[0];
    const d = Math.hypot(next.x - bot.player.x, next.z - bot.player.z);
    if (d <= budget) { bot.player.x = next.x; bot.player.z = next.z; bot.path.shift(); budget -= d; continue; }
    bot.player.x += (next.x - bot.player.x) * budget / d;
    bot.player.z += (next.z - bot.player.z) * budget / d;
    budget = 0;
  }
  return !bot.path?.length;
}
const kinds = ['clothes', 'water', 'light'] as const;

function simulate(index: number) {
  const random = seeded(1000 + index);
  const script = seeded(9000 + index);
  const variant = index % 2;
  const seb = new Sebi(variant, { random });
  const round = new ThermalRound();
  const closed: string[] = doors.map(({ id }) => id);
  const dark: string[] = [];
  const windows: string[] = [];
  const burned: string[] = [];
  const roomTicks = new Map<RoomId, number>(rooms.map(({ id }) => [id, 0]));
  const checks = { 1: 0, 2: 0, 3: 0 } as Record<1 | 2 | 3, number>;
  const events: string[] = [];
  let windowsOpened = 0;
  let stuck = 0, stuckNow = false, still = 0, stillTravel = 0, maxStill = 0;
  let violations = 0;
  let unfinishedChecks = 0, longestCheckTicks = 0, checkTicks = 0;
  let routineInHunt = 0, hallSpeed = 0, roomSpeed = 0;
  // M-026 step 4: his rhythm. Phase lengths (signs/hunt/release ticks, phases that started and ended inside the
  // round), catches per phase (a catch in the tea is a failure), and hunts that never started.
  const phaseRuns: Record<string, number[]> = { calm: [], signs: [], hunt: [], release: [] };
  let phaseTicks = 0, phaseName = 'calm', teaCatches = 0, huntCatches = 0, calmCatches = 0, badPhase = 0;
  let ceilingsSeen = 0;
  // A talk the player asked for is not a catch.
  let talkedAt = -1, huntCaught = false, huntsStarted = 0;
  const linesSaid: { id: string; at: number; act: number }[] = [];
  const lectureCount = new Map<string, number>();
  let caughtLectures = 0, capBreaks = 0;
  let noisesHeard = 0;
  const windowOpenAt = new Map<string, number>();
  const lures: Lure[] = [];
  const taken: Record<string, number> = { clothes: 0, water: 0, light: 0, radiator: 0 }, placed = { clothes: 0, water: 0, light: 0 };
  let fixed = 0, dropped = 0, act3Pulls = 0, distractedRun = 0, longestDistracted = 0, piles = 0;
  let nextLure = (15 + 3 * index) * HZ, lureTurn = index % 3;
  let fixedThisTick = false;
  const bots: Bot[] = (['alex', 'rada'] as Character[]).map((character, i) => ({ ghost: false,
    player: { character, connected: true, x: parked.x + i * .5, z: parked.z, yaw: 0 } }));
  const outcomes = { sitcom: 0, free: 0, chance: 0, ghost: 0 };
  // M-055: what a bot locked in Baia 2 does: pushes the door from this tick on (or not at all), then stands in the hall with its torch on him until `slip`, and off.
  const locked = new Map<Character, { push: number; slip?: number }>();
  let lockIns = 0, escapes = 0;
  let grabs = 0, released = 0, walkTicks = 0, longestWalk = 0, longWalks = 0, drops = 0, captiveWalls = 0;
  let badTargetTicks = 0, worstTarget = 0, badTargets = 0, ghostTarget = 0, nextCatch = (25 + 2 * index) * HZ;
  let wasHolding = false, cutByFlip = 0;
  // Step 5: a ghost knocks on a radiator every 10-25 s from the flip on (own random stream, so the rest is unchanged).
  const knocker = seeded(5000 + index);
  let nextKnock = Infinity, knocks = 0, followed = 0, reached = 0, pendingKnock: { room: string; until: number } | undefined;
  const ignoredIn: Record<string, number> = {};
  // Step 6: the red door. `job`: what the red bot does next; its own random stream keeps the rest unchanged.
  const redScript = seeded(7000 + index);
  const red = { thermostat: 'wall' as ThermostatPlace, cracks: 0, alarm: false, at: undefined as Point | undefined,
    // As the Room: the rip takes it off whatever wall it hung on (M-026 step 7).
    rip: () => { red.thermostat = 'sebi'; Object.assign(heat.stat, { room: 'sebi', carried: false, tape: 0, last: heat.stat.room }); }, place: () => { red.thermostat = 'ice'; } };
  const found: string[] = [], drawn = drawClues([], seeded(9000 + index));
  let redBot: Bot | undefined, job: 'enter' | 'clue' | 'carry' | 'fetch' | 'done' = 'enter', jobAt = Infinity;
  let redOut: number | undefined, redCracksOut = 0, alarmAt: number | undefined;
  const redChecks: { at: number; due?: number; kind: 'timed' | 'alarm'; late?: number; cracksRose?: boolean; gap?: number; cracksOut?: number }[] = [];
  let awayRun = 0, longestAway = 0, wrongUses = 0, slipsFound = 0, carrierCaught = 0, hungAt: number | undefined, iceAt: number | undefined;
  /** The next timed check's due tick (by the code's rule: cracks counted when he left the red room), slid forward
   *  while he is busy; `cracksRose`: a crack happened inside the current gap. */
  let due: number | undefined, cracksRose = false;

  // M-026: a scripted player opens a closed radiator every 8-20 s (never in the room Sebi stands in), switches the
  // thermostat back on 6-14 s after he switched it off, and pulls his tape off. A scripted player closes each window
  // 6-14 s after Sebi opened it.
  const heat = { open: [] as RoomId[], stat: { room: 'sebi' as RoomId, on: true, tape: 0, carried: false } as Stat,
    closes: 0, offs: 0, moves: 0, rooms: new Set<RoomId>(), openedAt: new Map<RoomId, number>(), opened: 0 };
  let nextValve = (20 + 7 * index) * HZ, onAt = Infinity, badMoves = 0;
  const controls: HeatControls = {
    get open() { return heat.open; }, get thermostat() { return heat.stat; },
    get mounted() { return !heat.stat.carried && (red.thermostat === 'wall' && round.act < 3 || red.thermostat === 'hung'); },
    close: (room) => { heat.open = heat.open.filter((r) => r !== room); heat.closes++; },
    off: () => { heat.stat.on = false; heat.offs++; onAt = round.elapsed + (6 + Math.floor(script() * 9)) * HZ; },
    lift: () => { heat.stat.last = heat.stat.room; heat.stat.carried = true; },
    mount: (room, tape) => {
      // M-026 step 7 checks: a new room each time (not where it hung, nor before that), never behind the red door in act 3.
      if (room === heat.stat.room || room === heat.stat.last || round.act === 3 && room === RED.door) {
        badMoves++;
        events.push(`${seconds(round.elapsed)}s BAD MOVE to ${room} (was ${heat.stat.room}, before ${heat.stat.last})`);
      }
      events.push(`${seconds(round.elapsed)}s thermostat taped in ${room}`);
      Object.assign(heat.stat, { room, carried: false, on: false, tape: tape ? HEAT.untapeTicks : 0 });
      heat.moves++; heat.rooms.add(room); onAt = round.elapsed + (10 + Math.floor(script() * 10)) * HZ; },
  };
  let previous = seb.snapshot();

  for (let tick = 0; tick < ROUND.durationTicks && round.phase === 'playing'; tick++) {
    if (tick >= nextValve) {
      const shut = heaters.map((h) => h.room).filter((r) => !heat.open.includes(r) && r !== roomAt(previous) && !(round.act === 3 && r === RED.door));
      const room = shut[Math.floor(script() * shut.length)];
      if (room) { heat.open.push(room); heat.openedAt.set(room, round.elapsed); heat.opened++; }
      nextValve = tick + (8 + Math.floor(script() * 13)) * HZ;
    }
    if (tick >= onAt && controls.mounted) { heat.stat.tape = 0; heat.stat.on = true; onAt = Infinity; }
    for (const [room, at] of windowOpenAt) {
      if (tick >= at) {
        windows.splice(windows.indexOf(room), 1);
        windowOpenAt.delete(room);
        events.push(`${seconds(tick)}s window ${room} closed by the scripted player`);
      }
    }
    const heating = controls.mounted && heat.stat.on && !heat.stat.tape ? heat.open.length : 0;
    round.tick({ radiators: heating, windows: windows.length, away: round.act === 3 && red.thermostat !== 'hung' });
    if (round.flipTick === round.elapsed) {
      // The flip ends a lecture or an ear walk on the spot (by design): no release, the captive is just free.
      if (seb.lecture || seb.captive() && !seb.captive()!.keeps) { cutByFlip++; events.push(`${seconds(round.elapsed)}s the flip cuts a catch`); }
      dark.splice(0, dark.length, ...rooms.map(({ id }) => id));
      // As the Room does: Andrei's door turns red and stays shut.
      if (!closed.includes(RED.door)) closed.push(RED.door);
      // ...and lures left in his room are gone.
      for (let i = lures.length - 1; i >= 0; i--) if (roomAt(lures[i]) === RED.door) lures.splice(i, 1);
      // ...and its radiator goes cold, as in the Room.
      heat.open = heat.open.filter((r) => r !== RED.door);
      // ...and a thermostat taped in there, or in his hands, goes back on Sebi's wall.
      if (heat.stat.carried || heat.stat.room === RED.door) Object.assign(heat.stat, { room: 'sebi', carried: false, tape: 0 });
      // As the Room does: if he stood in there, the free hall spot farthest from the players.
      const hall = [[0, 0], [0, 1.5], [0, -1.5], [.9, .75], [.9, -.75], [0, 2.3], [0, -2.3], [.9, 2.3], [.9, -2.3]]
        .map(([dx, dz]) => ({ x: redPoints.hall.x + dx, z: redPoints.hall.z + dz }))
        .filter((at) => !blocked(at, closed) && roomAt(at) === roomAt(redPoints.hall));
      seb.flip([...hall, landmarks.patrol.hall], bots.filter((b) => b.player.connected).map((b) => b.player));
      events.push(`${seconds(round.elapsed)}s flip at ${round.temperature} °C`);
    }
    // A running player somewhere near Sebi every ~12 s from act 2 on (3-8 m away, on a patrol point).
    const noises: Noise[] = [];
    if (round.act >= 2 && script() < 1 / (12 * HZ)) {
      // Step 6: nobody runs inside Andrei's sealed room after the flip.
      const points = (Object.values(landmarks.patrol) as Point[]).filter((p) => round.act < 3 || roomAt(p) !== RED.door);
      const near = points.filter((p) => { const d = Math.hypot(p.x - previous.x, p.z - previous.z); return d > 1 && d < 8; });
      const at = near[Math.floor(script() * near.length)];
      if (at) { noises.push({ kind: 'run', x: at.x, z: at.z }); noisesHeard++; }
    }
    let knockedNow: string | undefined;
    if (round.act === 3 && nextKnock === Infinity) nextKnock = tick + (10 + Math.floor(knocker() * 16)) * HZ;
    if (tick >= nextKnock) {
      // Step 6: the Room refuses a knock in Andrei's room after the flip (it is behind the red door).
      const open = radiators.filter((r) => r !== RED.door);
      const room = open[Math.floor(knocker() * open.length)];
      const heater = heaters.find((h) => h.room === room)!;
      noises.push({ kind: 'knock', loud: true, ...radiatorStand(heater.room) });
      knocks++;
      knockedNow = room;
      nextKnock = tick + (10 + Math.floor(knocker() * 16)) * HZ;
    }
    // Scripted lures, acts 1-2 only (they stay where they are after the flip, as in the Room).
    if (round.act < 3 && tick >= nextLure) {
      const kind = kinds[lureTurn++ % 3];
      const since = round.elapsed;
      if (kind === 'clothes') {
        const points = (Object.values(landmarks.patrol) as Point[]).filter((p) => roomAt(p) !== roomAt(previous));
        const at = points[Math.floor(script() * points.length)];
        lures.push({ kind, id: String(++piles), x: at.x, z: at.z, since });
        if (lures.filter((l) => l.kind === 'clothes').length > 3) lures.splice(lures.findIndex((l) => l.kind === 'clothes'), 1);
      } else if (kind === 'water') {
        const free = taps.filter((t) => !lures.some((l) => l.kind === 'water' && l.id === t.id));
        const tap = free[Math.floor(script() * free.length)];
        if (tap) lures.push({ kind, id: tap.id, since, ...approach(tap.box, pieceRoom(tap.box)) });
      } else {
        const ids = (Object.keys(landmarks.patrol) as RoomId[]).filter((id) => !lures.some((l) => l.kind === 'light' && l.id === id));
        const id = ids[Math.floor(script() * ids.length)];
        dark.splice(0, dark.length, ...dark.filter((d) => d !== id));
        lures.push(lightLure(id, since));
      }
      placed[kind]++;
      nextLure = tick + lureEvery + Math.floor((script() - .5) * 10 * HZ);
    }
    // A baited light he switched off on his own habit is no lure any more.
    for (let i = lures.length - 1; i >= 0; i--) if (lures[i].kind === 'light' && dark.includes(lures[i].id)) lures.splice(i, 1);
    const windowsBefore = windows.length;
    fixedThisTick = false;
    const fix = (lure: Lure) => {
      if (lure.kind === 'radiator') controls.close(lure.id as RoomId);
      else lures.splice(lures.findIndex((l) => l.kind === lure.kind && l.id === lure.id), 1);
      if (lure.kind === 'light' && !dark.includes(lure.id)) dark.push(lure.id);
      fixedThisTick = true;
      events.push(`${seconds(round.elapsed)}s fixed ${lure.kind} ${lure.id}`);
    };
    // Step 4 bots: reconnect, answer, and now and then get caught on purpose.
    for (const bot of bots) if (bot.back !== undefined && tick >= bot.back) { bot.player.connected = true; bot.back = undefined; }
    const lecture = seb.lecture;
    const lectured = lecture && bots.find((b) => b.player.character === lecture.character);
    if (lecture && lectured?.player.connected) {
      const view = lecture.view();
      const key = `${lecture.character}:${view.index}:${view.stage}`;
      if ((view.stage === 'pick' || view.stage === 'verdict') && lectured.answerKey !== key) {
        lectured.answerKey = key;
        lectured.answerAt = tick + Math.floor(script() * 9 * HZ);
      }
      if (lectured.answerAt !== undefined && tick >= lectured.answerAt && lectured.answerKey === key) {
        lectured.answerAt = undefined;
        const take = sebiTakes.find((t) => t.take === view.take)!;
        const right = view.answers.indexOf(take.answerSebi);
        lecture.answer(view.stage === 'verdict' ? 0 : script() < .7 ? right : 1 - right);
      }
      if (lectured.drop === 'lecture' && view.stage === 'pick') {
        lectured.drop = undefined;
        lectured.player.connected = false;
        lectured.back = tick + 10 * HZ;
        drops++;
        events.push(`${seconds(round.elapsed)}s ${lectured.player.character} drops the phone mid-lecture`);
      }
    }
    if (tick >= nextCatch && seb.approachable && !seb.lockup.active) {
      const bot = bots.find((b) => !b.ghost && b !== redBot && b.player.connected && b !== bots[(tick / catchEvery | 0) % 2 ? 0 : 1]) ?? bots.find((b) => !b.ghost && b !== redBot && b.player.connected);
      if (bot) {
        const s = seb.snapshot();
        const options = [.9, -.9].map((d) => ({ x: s.x - Math.sin(s.yaw) * d, z: s.z - Math.cos(s.yaw) * d }));
        const at = options.find((o) => !blocked(o, closed) && roomAt(o) === roomAt(s));
        if (at) {
          Object.assign(bot.player, at);
          const asked = round.act < 3 || script() < .5;
          if (asked && seb.talk(bot.player)) talkedAt = round.elapsed;
          const roll = script();
          bot.drop = roll < .12 ? 'walk' : roll < .24 ? 'lecture' : undefined;
          events.push(`${seconds(round.elapsed)}s ${bot.player.character} ${asked ? 'talks to him' : 'stands in front of him'} (act ${round.act})`);
        }
      }
      nextCatch = tick + catchEvery + Math.floor((script() - .5) * 10 * HZ);
    }
    // Step 6: the red-room bot (the last living bot; another takes over if it turns ghost).
    if (redBot?.ghost) { redBot = undefined; job = red.thermostat === 'carried' ? 'fetch' : job; }
    if (red.thermostat === 'ice' && iceAt === undefined) { iceAt = tick; events.push(`${seconds(tick)}s thermostat in the ice`); }
    if (!redBot && iceAt !== undefined && job !== 'done') {
      redBot = [...bots].reverse().find((b) => !b.ghost);
      if (redBot) { jobAt = tick + 3 * HZ; redBot.path = undefined; }
    }
    const busyBot = redBot && (seb.captive()?.character === redBot.player.character || seb.lecture?.character === redBot.player.character || !!seb.lockup.state(redBot.player.character));
    if (redBot && !busyBot && redBot.player.connected) {
      const bot = redBot;
      const coming = seb.snapshot().state === 'RedCheck';
      // He is coming: under the copy of the bed (not when carrying, a carrier cannot hide).
      if (coming && inRed(bot.player) && !bot.hidden && job === 'clue') {
        bot.hidden = 'redBed'; bot.slips = redScript() < .15;
        events.push(`${seconds(tick)}s ${bot.player.character} hides under the red bed${bot.slips ? ' (will not hold the breath)' : ''}`);
      }
      if (!coming && bot.hidden) { bot.hidden = undefined; jobAt = tick + Math.floor((2 + redScript() * 4) * HZ); }
      if (job === 'enter' && tick >= jobAt && red.thermostat === 'ice') {
        Object.assign(bot.player, redPoints.stand);
        job = 'clue'; jobAt = tick + Math.floor((8 + redScript() * 12) * HZ);
        events.push(`${seconds(tick)}s ${bot.player.character} goes through the red door`);
      } else if (job === 'clue' && !bot.hidden && tick >= jobAt) {
        if (!inRed(bot.player)) { job = 'enter'; jobAt = tick + 5 * HZ; }
        else if (found.length >= REDROOM.need) {
          // Take it, tap the door, walk it to Sebi's wall at 70 %.
          red.thermostat = 'carried';
          Object.assign(bot.player, redPoints.hall);
          bot.path = [...route(bot.player, landmarks.thermostat), landmarks.thermostat];
          job = 'carry';
          events.push(`${seconds(tick)}s ${bot.player.character} takes the thermostat out`);
        } else if (redScript() < .2) {
          wrongUses++; red.alarm = true; alarmAt = tick;
          noises.push({ kind: 'clue', loud: true, ...redPoints.hall });
          events.push(`${seconds(tick)}s ${bot.player.character} uses an ordinary object (noise)`);
          jobAt = tick + Math.floor((8 + redScript() * 12) * HZ);
        } else {
          const next = drawn.find((id) => !found.includes(id))!;
          found.push(next); red.cracks = found.length; cracksRose = true;
          events.push(`${seconds(tick)}s crack ${found.length} (${next})`);
          jobAt = tick + Math.floor((8 + redScript() * 12) * HZ);
        }
      } else if (job === 'carry') {
        if (stepBot(bot, WALK_SPEED * REDROOM.carrySlow)) {
          red.thermostat = 'hung'; hungAt = tick; job = 'done'; redBot = undefined;
          Object.assign(heat.stat, { room: 'sebi', on: true, tape: 0, carried: false });
          events.push(`${seconds(tick)}s thermostat hung back on Sebi's wall`);
        }
      } else if (job === 'fetch') {
        if (red.thermostat === 'floor' && red.at) {
          if (!bot.path) bot.path = [...route(bot.player, red.at), red.at];
          if (stepBot(bot, WALK_SPEED)) {
            red.thermostat = 'carried'; red.at = undefined; job = 'carry';
            bot.path = [...route(bot.player, landmarks.thermostat), landmarks.thermostat];
            events.push(`${seconds(tick)}s ${bot.player.character} picks the thermostat up from the floor`);
          }
        }
      }
    }
    const redHidden = (b: Bot) => b === redBot && !!b.hidden;
    // M-026: open radiators are lures as in the Room (seen while fresh, noticed anyway after HEAT.noticeTicks).
    const warm: Lure[] = heat.open.filter((r) => !(round.act === 3 && r === RED.door)).map((room) => {
      const h = heaters.find((x) => x.room === room)!, since = heat.openedAt.get(room) ?? 0;
      return { kind: 'radiator', id: room, since, ...radiatorStand(room),
        look: round.elapsed - since < HEAT.noticeTicks ? [{ x: h.box.x + h.box.w / 2 + h.normal.x * .3, z: h.box.z + h.box.d / 2 + h.normal.z * .3 }] : undefined };
    });
    const world: World = { round, closed, dark, windows, burned, noises, lures: [...lures, ...warm].sort((a, b) => a.since - b.since), fix,
      players: bots.filter((b) => !b.ghost && !redHidden(b)).map((b) => b.player),
      found: (spot) => {
        const bot = spot === 'red' && redBot?.hidden && redBot.slips ? redBot : undefined;
        if (!bot) return [];
        bot.hidden = undefined; slipsFound++;
        return [bot.player];
      },
      hiding: (character) => bots.find((b) => b.player.character === character)?.hidden,
      red: { thermostat: red.thermostat, cracks: red.cracks, alarm: red.alarm, rip: red.rip, place: red.place }, heat: controls,
      lockIn: (who) => {
        const inside = bots.filter((b) => !b.ghost && !inRed(b.player) && (b.player.character === who || roomAt(b.player) === LOCKUP.room));
        for (const b of inside) {
          Object.assign(b.player, doorSide(LOCKUP.room).inside); b.path = undefined;
          locked.set(b.player.character, { push: script() < .2 ? Infinity : tick + Math.floor((2 + script() * 10) * HZ) });
        }
        if (!closed.includes(LOCKUP.room)) closed.push(LOCKUP.room);
        lockIns++;
        events.push(`${seconds(round.elapsed)}s ${inside.map((b) => b.player.character).join(' and ')} locked in`);
        return inside.map((b) => b.player.character);
      } };
    for (const b of bots) {
      const who = b.player.character, plan = locked.get(who), state = seb.lockup.state(who);
      if (!plan) continue;
      if (!state) { locked.delete(who); if (!b.ghost && b !== redBot) Object.assign(b.player, parked); continue; }
      if (state === 'in' && seb.lockup.shut && tick >= plan.push && seb.lockup.push('in', round.elapsed)) {
        closed.splice(closed.indexOf(LOCKUP.room), 1); escapes++;
        events.push(`${seconds(round.elapsed)}s ${who} breaks out`);
      } else if (state === 'out' && !seb.captive()) {
        if (plan.slip === undefined) { plan.slip = tick + Math.floor((1 + script() * 5) * HZ); Object.assign(b.player, doorSide(LOCKUP.room).hall); }
        if (tick === plan.slip) Object.assign(b.player, parked);
        b.player.yaw = Math.atan2(-(previous.x - b.player.x), -(previous.z - b.player.z));
      }
    }
    const stateBefore = seb.snapshot().state;
    // The waypoints ahead of him, to check the path he actually walks this tick (a step can turn a corner).
    // (walk() shifts the same array; a new route replaces it, and then only the straight step is known.)
    const pathBefore = (seb as unknown as { path: Point[] }).path, lengthBefore = pathBefore.length;
    const ahead = pathBefore.slice(0, 8).map((q) => ({ x: q.x, z: q.z }));
    seb.tick(world);
    const pathAfter = (seb as unknown as { path: Point[] }).path;
    const walked = pathAfter === pathBefore ? ahead.slice(0, lengthBefore - pathAfter.length) : [];
    // Step 6 metrics. A red check starts when he turns to RedCheck from the hunt.
    const now = seb.snapshot();
    if (now.state === 'RedCheck') red.alarm = false;
    const free = now.state === 'Hunt' || now.state === 'Investigate';
    if (due !== undefined && tick >= due && !free) due = tick + 1;
    if (now.state === 'RedCheck' && stateBefore !== 'RedCheck' && !inRed(now)) {
      if (alarmAt !== undefined) { redChecks.push({ at: tick, kind: 'alarm', late: tick - alarmAt }); alarmAt = undefined; }
      else {
        redChecks.push({ at: tick, kind: 'timed', due, cracksRose, gap: redOut === undefined ? undefined : tick - redOut, cracksOut: redCracksOut });
      }
      events.push(`${seconds(tick)}s RED CHECK (${redChecks.at(-1)!.kind}, ${red.cracks} cracks)`);
    }
    // He leaves the red room (Carry or RedCheck ends on the hall spot).
    if ((stateBefore === 'RedCheck' || stateBefore === 'Carry') && now.state !== stateBefore && !inRed(now)) {
      redOut = tick; redCracksOut = red.cracks; cracksRose = false;
      due = tick + Math.max(10 * HZ, REDROOM.checkTicks - REDROOM.checkStep * red.cracks);
    }
    if (red.thermostat !== 'ice') due = undefined;
    // Due counts from when he is free again: a check that is due while he lectures someone waits for him.
    const awayNow = now.state === 'Carry' || now.state === 'RedCheck';
    awayRun = awayNow ? awayRun + 1 : 0;
    longestAway = Math.max(longestAway, awayRun);
    // The carrier caught: the thermostat falls there (as the Room does).
    const cap = seb.captive();
    if (cap && redBot && cap.character === redBot.player.character && red.thermostat === 'carried') {
      red.thermostat = 'floor'; red.at = { x: redBot.player.x, z: redBot.player.z }; job = 'fetch'; redBot.path = undefined; carrierCaught++;
      events.push(`${seconds(tick)}s the carrier is caught: the thermostat falls at ${red.at.x.toFixed(1)}, ${red.at.z.toFixed(1)}`);
    }
    if (knockedNow) {
      const after = seb.snapshot();
      events.push(`${seconds(round.elapsed)}s ghost knock in ${knockedNow} (he was ${stateBefore} in ${roomAt(after)}, now ${after.state})`);
      if (after.state === 'Investigate') { followed++; pendingKnock = { room: knockedNow, until: tick + 30 * HZ }; }
      else ignoredIn[stateBefore + (stateBefore === 'Check' ? '/' + (after.check?.phase ?? 'done') : '')] = (ignoredIn[stateBefore] ?? 0) + 1;
    }
    if (pendingKnock) {
      const at = seb.snapshot();
      if (roomAt(at) === pendingKnock.room && at.state === 'Investigate') {
        reached++; events.push(`${seconds(round.elapsed)}s reached the knocked ${pendingKnock.room}`); pendingKnock = undefined;
      } else if (tick > pendingKnock.until || at.state !== 'Investigate') {
        events.push(`${seconds(round.elapsed)}s left the knock walk for ${at.state} in ${roomAt(at)}`); pendingKnock = undefined;
      }
    }
    // As the Room does: the released player gets the outcome; the captive is placed where he says.
    const outs = seb.takeReleased();
    // M-026 step 5: one lecture he chose per player per act; the second catch is a sweater (the sim only counts it).
    const wrapped = seb.takeSweatered();
    if (wrapped) events.push(`${seconds(round.elapsed)}s ${wrapped} gets the cap sweater`);
    for (const out of outs) {
      if (!out.asked && out.outcome === 'sitcom') {
        const key = out.character + '@' + round.act;
        lectureCount.set(key, (lectureCount.get(key) ?? 0) + 1);
        caughtLectures++;
        if (lectureCount.get(key)! > 1) { capBreaks++; events.push(`${seconds(round.elapsed)}s SECOND LECTURE for ${key}`); }
      }
      if (out.outcome !== 'chance') released++;
      outcomes[out.outcome]++;
      const bot = bots.find((b) => b.player.character === out.character)!;
      if (out.outcome === 'ghost') bot.ghost = true;
      if (bot.ghost || round.act < 3) Object.assign(bot.player, parked);
      events.push(`${seconds(round.elapsed)}s ${out.character} released: ${out.outcome}`);
      if (bot === redBot) { bot.path = undefined; if (job === 'clue') { job = 'enter'; jobAt = tick + 5 * HZ; } }
    }
    const captive = seb.captive();
    const held = captive && bots.find((b) => b.player.character === captive.character);
    if (captive && held) {
      Object.assign(held.player, { x: captive.x, z: captive.z });
      if (blocked(captive, closed)) captiveWalls++;
    }
    // (M-061: a slap that ends in the sweater is no ear.)
    const holding = !!captive && !captive.keeps && seb.snapshot().state === 'EjectPlayer';
    if (holding && !wasHolding) {
      grabs++;
      walkTicks = 0;
      if (held?.drop === 'walk') {
        held.drop = undefined;
        held.player.connected = false;
        held.back = tick + 10 * HZ;
        drops++;
        events.push(`${seconds(round.elapsed)}s ${held.player.character} drops the phone mid-walk`);
      }
    }
    if (holding) {
      walkTicks++;
      longestWalk = Math.max(longestWalk, walkTicks);
      if (walkTicks === longEarWalk + 1) { longWalks++; events.push(`${seconds(round.elapsed)}s EAR WALK over 25 s`); }
    }
    wasHolding = holding;
    // A chase (not a captive he already holds) after a ghost or an offline player.
    const target = seb.snapshot().target;
    const chased = target && !captive ? bots.find((b) => b.player.character === target) : undefined;
    if (chased?.ghost) ghostTarget++;
    badTargetTicks = chased && (chased.ghost || !chased.player.connected) ? badTargetTicks + 1 : 0;
    worstTarget = Math.max(worstTarget, badTargetTicks);
    if (badTargetTicks === badTarget + 1) badTargets++;
    const pose = seb.snapshot();
    if (windows.length > windowsBefore) {
      windowsOpened++;
      const room = windows[windows.length - 1];
      windowOpenAt.set(room, round.elapsed + (6 + Math.floor(script() * 9)) * HZ);
      events.push(`${seconds(round.elapsed)}s window ${room} opened at ${round.temperature} °C`);
    }
    const room = roomAt(pose);
    if (pose.state === 'Distracted' && (previous.state !== 'Distracted' || previous.lure?.id !== pose.lure?.id)) {
      taken[pose.lure!.kind]++;
      if (round.act === 3) act3Pulls++;
      events.push(`${seconds(round.elapsed)}s lure ${pose.lure!.kind} ${pose.lure!.id} taken (${room})`);
    }
    if (previous.state === 'Distracted' && (pose.state !== 'Distracted' || previous.lure?.id !== pose.lure?.id)) {
      if (fixedThisTick) fixed++; else { dropped++; events.push(`${seconds(round.elapsed)}s lure ${previous.lure?.kind} dropped for ${pose.state}`); }
    }
    distractedRun = pose.state === 'Distracted' ? distractedRun + 1 : 0;
    longestDistracted = Math.max(longestDistracted, distractedRun);
    roomTicks.set(room, (roomTicks.get(room) ?? 0) + 1);

    // Checks: one counted when a new spot starts; it must end (no check left, or another spot) in time.
    if (pose.check && (!previous.check || previous.check.spot !== pose.check.spot)) {
      checks[round.act]++;
      checkTicks = 0;
    }
    if (pose.check) {
      checkTicks++;
      longestCheckTicks = Math.max(longestCheckTicks, checkTicks);
      if (checkTicks === longestCheck) { unfinishedChecks++; events.push(`${seconds(round.elapsed)}s check of ${pose.check.spot} never ends`); }
    }
    if (pose.state !== previous.state) events.push(`${seconds(round.elapsed)}s ${pose.state} / ${pose.activity} (${room})`);
    // M-026 step 8: what he says (the talk budget, the pools).
    if (pose.say && pose.say.n !== previous.say?.n) {
      linesSaid.push({ id: pose.say.id, at: round.elapsed, act: round.act });
      events.push(`${seconds(round.elapsed)}s says ${pose.say.id}${pose.say.soft ? ' (soft)' : ''}`);
    }
    const phaseNow = pose.cycle?.phase ?? 'calm';
    if (phaseNow !== phaseName) {
      // The stare of the flip resets the calm; a phase cut by the flip is not measured.
      // Signs cut short by a lecture go straight to the tea (by design): only signs that became a hunt are measured.
      if (!(round.flipTick !== undefined && round.elapsed - round.flipTick < phaseTicks)
        && !(phaseName === 'signs' && phaseNow !== 'hunt')
        // A catch ends a hunt early (the lecture leads to the tea): only hunts without one are measured.
        && !(phaseName === 'hunt' && huntCaught)) phaseRuns[phaseName].push(phaseTicks);
      huntCaught = false;
      events.push(`${seconds(round.elapsed)}s cycle ${phaseName} → ${phaseNow} after ${seconds(phaseTicks)} s`);
      const order = { calm: 'signs', signs: 'hunt', hunt: 'release', release: 'calm' } as Record<string, string>;
      // M-029: a ceiling moment replaces the signs (calm → hunt) once or twice in act 3.
      const fromCeiling = phaseName === 'calm' && phaseNow === 'hunt' && seb.ceilings > ceilingsSeen;
      ceilingsSeen = seb.ceilings;
      if (order[phaseName] !== phaseNow && !fromCeiling && !(phaseName === 'signs' && phaseNow === 'release') && !(phaseNow === 'calm' && round.flipTick !== undefined && round.elapsed - round.flipTick <= 2)
        // M-055: a capture ends the hunt, and the light starts one of its own.
        && !(seb.lockup.active || pose.state === 'LockUp' || round.elapsed - seb.lockup.over <= 2)) badPhase++;
      if (phaseNow === 'hunt') huntsStarted++;
      phaseName = phaseNow;
      phaseTicks = 0;
    }
    phaseTicks++;
    if (pose.state === 'EjectPlayer' && previous.state !== 'EjectPlayer' && round.elapsed - talkedAt > 1) {
      const was = pose.cycle?.phase ?? 'calm';
      if (was === 'release') { teaCatches++; events.push(`${seconds(round.elapsed)}s CATCH IN THE TEA`); }
      else if (was === 'hunt') { huntCatches++; huntCaught = true; } else calmCatches++;
    }
    if (round.act === 3 && round.flipTick !== undefined && round.elapsed > round.flipTick + ACTS.stareTicks
      && pose.state === 'Routine') routineInHunt++;
    if (round.act === 3 && pose.moving && pose.state === 'Hunt') {
      if (room === 'hall') hallSpeed = Math.max(hallSpeed, pose.speed); else roomSpeed = Math.max(roomSpeed, pose.speed);
    }

    const moved = Math.hypot(pose.x - previous.x, pose.z - previous.z) > 1e-6;
    const excused = pose.state === 'Lecture' || pose.state === 'Check' || pose.state === 'Stare' || pose.left !== undefined;
    still = moved || excused ? 0 : still + 1;
    maxStill = Math.max(maxStill, still);
    stillTravel = pose.moving && !moved ? stillTravel + 1 : 0;
    const stuckHere = still > stuckTicks || stillTravel > stuckTravel;
    if (stuckHere && !stuckNow) {
      stuck++;
      events.push(`${seconds(round.elapsed)}s STUCK in ${pose.state} at ${room} (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)})`);
    }
    stuckNow = stuckHere;

    // Through a wall or a closed door: the pose, and the midpoint of this tick's step, must be free floor.
    const line = [previous, ...walked, pose];
    const mids = line.slice(1).map((q, i) => ({ x: (q.x + line[i].x) / 2, z: (q.z + line[i].z) / 2 }));
    // Step 6: through the red door is a teleport (hall ↔ 30 m east): no midpoint there.
    // So is the flip putting him out of Andrei's room into the hall.
    const teleport = Math.hypot(pose.x - previous.x, pose.z - previous.z) > 5 || round.flipTick === round.elapsed;
    if (![pose.x, pose.z, pose.yaw].every(Number.isFinite) || blocked(pose, closed) || (!teleport && [...walked, ...mids].some((q) => blocked(q, closed)))) {
      if (!violations) events.push(`${seconds(round.elapsed)}s WALL at ${room} (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)})`);
      violations++;
    }
    previous = pose;
  }
  // A catch still open when the round ends is not a catch that never ended; any other grab must have a release.
  const openCatch = (seb.lecture || seb.captive() ? 1 : 0) + seb.lockup.inside.length + seb.lockup.out.length;
  // A round won in the middle of a check is fine; a check still open on a lost round is not.
  // Step 6: a round can now be lost on time (both bots ghosts, the thermostat stuck in the ice); a check that started
  // less than `longestCheck` before that end is still running, not stuck (a stuck one was counted above).
  if (previous.check && round.phase !== 'won' && round.phase !== 'lost') unfinishedChecks++;

  return {
    round: index + 1, variant, outcome: round.phase, seconds: seconds(round.elapsed), act: round.act,
    stuck, maxStillSeconds: seconds(maxStill), violations, windowsOpened,
    checks1: checks[1], checks2: checks[2], checks3: checks[3], unfinishedChecks,
    longestCheckSeconds: seconds(longestCheckTicks), routineInHunt, noises: noisesHeard,
    hunts: huntsStarted, badMoves, linesSaid, lost: `${seb.lostLines}/${seb.lostLines + seb.lostMissed}`, caughtLectures, capBreaks, sweaters: seb.sweaters, teaCatches, huntCatches, calmCatches, badPhase,
    phaseRuns,
    hallSpeed: +hallSpeed.toFixed(2), roomSpeed: +roomSpeed.toFixed(2), visits: previous.visits,
    radiatorsOpened: heat.opened, radiatorsClosed: heat.closes, heatOffs: heat.offs, thermostatMoves: heat.moves, flipAt: round.flipTick === undefined ? '-' : seconds(round.flipTick),
    lures: `${placed.clothes}/${placed.water}/${placed.light}`, taken: `${taken.clothes}/${taken.water}/${taken.light}`,
    // A round won while he fixes a lure is fine (step 4's catches shift the timing; it happens now).
    // A lure still being fixed when the clock runs out is fine (M-026: radiators make that common); one held longer
    // than a fix can take is stuck.
    fixed, dropped, open: previous.state === 'Distracted' && round.phase !== 'won' && distractedRun > 20 * HZ ? 1 : 0, act3Pulls, longestDistracted: seconds(longestDistracted),
    grabs, catches: `${outcomes.sitcom}/${outcomes.free}/${outcomes.ghost}`,
    unended: grabs - released - openCatch - cutByFlip, cutByFlip, longestWalk: seconds(longestWalk), longWalks, drops, captiveWalls,
    worstTarget: seconds(worstTarget), badTargets, ghostTarget, ghosts: bots.filter((b) => b.ghost).length,
    knocks, followed, reached, ignoredIn,
    iceAt: iceAt === undefined ? '-' : seconds(iceAt), hungAt: hungAt === undefined ? '-' : seconds(hungAt), cracks: found.length,
    wrongUses, slipsFound, carrierCaught, redChecks, longestAway: seconds(longestAway), redCracksOut,
    // M-029: the ceiling moments and the fake voice lines of the round.
    ceilings: seb.ceilings, fakes: seb.fakes,
    lockIns, escapes, outcomes, takenClothes: taken.clothes, takenWater: taken.water, takenLight: taken.light, roomTicks, events,
  };
}

/** Act 1 with nobody heating: one full loop of each routine, the stops he reaches and the windows he opens. */
function loop(variant: number) {
  const seb = new Sebi(variant, { random: seeded(variant) });
  const round = new ThermalRound();
  const windows: string[] = [];
  const world: World = { round, closed: doors.map(({ id }) => id), dark: [], windows, burned: [], noises: [], lures: [], fix: () => {}, players: [], found: () => [], hiding: () => undefined,
    red: { thermostat: 'wall', cracks: 0, alarm: false, rip: () => {}, place: () => {} } };
  const stops: string[] = [];
  const opened: string[] = [];
  for (let tick = 0; tick < 240 * HZ; tick++) {
    round.tick({ radiators: 0, windows: windows.length, away: false });
    const before = windows.length;
    seb.tick(world);
    if (windows.length > before) { opened.push(windows[windows.length - 1]); windows.length = 0; }
    const pose = seb.snapshot();
    if (!pose.moving && stops[stops.length - 1] !== pose.activity) stops.push(pose.activity);
  }
  return { variant, stops: stops.join(' > '), windowsOpened: opened.join(), lightsOff: world.dark.join() };
}
console.log('Act 1 loop, nobody heating (240 s)');
console.table([0, 1].map(loop));

const results = Array.from({ length: roundCount }, (_, index) => simulate(index));
console.table(results.map(({ roomTicks: _r, events: _e, takenClothes: _c, takenWater: _w, takenLight: _l, outcomes: _o, lockIns: _li, escapes: _es,
  grabs: _g, catches: _k, unended: _u, longestWalk: _lw, longWalks: _ls, drops: _d, captiveWalls: _cw, worstTarget: _wt,
  badTargets: _bt, ghostTarget: _gt, ghosts: _gh, cutByFlip: _cf, knocks: _kn, followed: _fo, reached: _re, ignoredIn: _ig,
  iceAt: _ia, hungAt: _ha, cracks: _cr, wrongUses: _wu, slipsFound: _sf, carrierCaught: _cc, redChecks: _rc, longestAway: _la, redCracksOut: _ro, phaseRuns: _pr, hunts: _hu, teaCatches: _tc, huntCatches: _hc, calmCatches: _cc2, badPhase: _bp, caughtLectures: _cl, capBreaks: _cb, badMoves: _bm, linesSaid: _ls2, lost: _lo, sweaters: _sw, ...row }) => row));
console.log('Step 4 catches (catches = sitcom/free/ghost)');
console.table(results.map(({ round, act, grabs, catches, cutByFlip, unended, longestWalk, longWalks, drops, captiveWalls, worstTarget, badTargets, ghostTarget, ghosts }) =>
  ({ round, act, grabs, catches, cutByFlip, unended, longestWalk, longWalks, drops, captiveWalls, worstTarget, badTargets, ghostTarget, ghosts })));
const outcomeTotal = (key: 'sitcom' | 'free' | 'ghost') => results.reduce((sum, r) => sum + r.outcomes[key], 0);
console.log(`Catches: ${results.reduce((s, r) => s + r.grabs, 0)} grabs; sitcom ${outcomeTotal('sitcom')}, free ${outcomeTotal('free')}, `
  + `ghost ${outcomeTotal('ghost')}; locked in ${results.reduce((s, r) => s + r.lockIns, 0)} times, broken out ${results.reduce((s, r) => s + r.escapes, 0)}; never ended ${results.reduce((s, r) => s + r.unended, 0)}; `
  + `longest grab-to-kitchen ${Math.max(...results.map((r) => +r.longestWalk))} s; ear walks > 25 s ${results.reduce((s, r) => s + r.longWalks, 0)}; `
  + `phone drops ${results.reduce((s, r) => s + r.drops, 0)}; longest chase of a ghost/offline target ${Math.max(...results.map((r) => +r.worstTarget))} s`);
const ignored: Record<string, number> = {};
for (const r of results) for (const [k, v] of Object.entries(r.ignoredIn)) ignored[k] = (ignored[k] ?? 0) + v;
console.log(`Ghost knocks (act 3, every 10-25 s): ${results.reduce((s, r) => s + r.knocks, 0)} knocks, followed `
  + `${results.reduce((s, r) => s + r.followed, 0)} (reached the room while investigating ${results.reduce((s, r) => s + r.reached, 0)}); `
  + `not followed, by his state at the knock: ${JSON.stringify(ignored)}`);
console.log('Step 6 red door (timed checks: gap from his last red exit to the start, vs due = 40 s - 6 s per crack, min 10 s)');
const late = (c: { at: number; due?: number }) => c.due === undefined ? 0 : c.at - c.due;
console.table(results.map(({ round, outcome, iceAt, hungAt, cracks, wrongUses, slipsFound, carrierCaught, redChecks, longestAway }) => ({
  round, outcome, iceAt, hungAt, cracks, wrongUses, slipsFound, carrierCaught, longestAway,
  timed: redChecks.filter((c) => c.kind === 'timed').length, alarm: redChecks.filter((c) => c.kind === 'alarm').length,
  'timed late s': redChecks.filter((c) => c.kind === 'timed' && c.due !== undefined).map((c) => seconds(late(c))).join(' '),
  'alarm delay s': redChecks.filter((c) => c.kind === 'alarm').map((c) => seconds(c.late!)).join(' ') })));
const timed = results.flatMap((r) => r.redChecks.filter((c) => c.kind === 'timed' && c.due !== undefined));
const alarms = results.flatMap((r) => r.redChecks.filter((c) => c.kind === 'alarm'));
const earlyOrOnTime = timed.filter((c) => Math.abs(late(c)) <= redSlack).length;
console.log(`Red checks: timed ${timed.length} (${earlyOrOnTime} within ${redSlack / HZ} s of due; latest ${seconds(Math.max(0, ...timed.map(late)))} s late, `
  + `earliest ${seconds(Math.min(0, ...timed.map(late)))} s), alarm ${alarms.length} (longest delay ${seconds(Math.max(0, ...alarms.map((c) => c.late!)))} s), `
  + `${timed.filter((c) => c.cracksRose).length} timed checks had a crack inside their gap (the code keeps the gap set when he left); `
  + `wrong uses ${results.reduce((s, r) => s + r.wrongUses, 0)}; longest away from the hunt (Carry + RedCheck) `
  + `${Math.max(...results.map((r) => +r.longestAway))} s; thermostat hung in ${results.filter((r) => r.hungAt !== '-').length}/${results.length} rounds`);
const gaps: Record<string, string[]> = {};
for (const c of timed) if (c.gap !== undefined) (gaps[`${c.cracksOut} cracks`] ??= []).push(seconds(c.gap));
console.log(`Timed check gaps (s, from his last red exit; includes time he was busy) by cracks when he left: `
  + Object.entries(gaps).map(([k, v]) => `${k}: min ${Math.min(...v.map(Number))} max ${Math.max(...v.map(Number))} (n ${v.length})`).join('; '));
console.log('Ticks per room (all rounds)');
console.table(Object.fromEntries(rooms.map(({ id }) => [id, results.reduce((sum, r) => sum + (r.roomTicks.get(id) ?? 0), 0)])));
const sum = (key: 'checks1' | 'checks2' | 'checks3' | 'windowsOpened' | 'stuck' | 'violations' | 'unfinishedChecks') =>
  results.reduce((total, r) => total + r[key], 0);
console.log(`Totals: stuck ${sum('stuck')}, wall/door violations ${sum('violations')}, windows opened ${sum('windowsOpened')}, `
  + `checks act1/2/3 ${sum('checks1')}/${sum('checks2')}/${sum('checks3')}, unfinished checks ${sum('unfinishedChecks')}, `
  + `check hold ${CHECK.holdTicks / HZ}s`);
const total = (key: 'takenClothes' | 'takenWater' | 'takenLight' | 'fixed' | 'dropped' | 'open' | 'act3Pulls') =>
  results.reduce((sum, r) => sum + r[key], 0);
console.log(`Lures (placed/taken columns are clothes/water/light): taken clothes ${total('takenClothes')}, water ${total('takenWater')}, `
  + `light ${total('takenLight')}; stretches fixed ${total('fixed')}, dropped ${total('dropped')}, still open ${total('open')}; `
  + `followed in act 3 (piles/taps left from act 2) ${total('act3Pulls')}; longest Distracted ${Math.max(...results.map((r) => +r.longestDistracted))} s`);
// M-026 step 4: the rhythm.
const runs = (key: string) => results.flatMap((r) => r.phaseRuns[key]).map((t) => t / HZ);
const span = (list: number[]) => list.length ? `${Math.min(...list).toFixed(1)}–${Math.max(...list).toFixed(1)} s (n ${list.length})` : '-';
console.table(results.map(({ round, hunts, huntCatches, calmCatches, teaCatches, badPhase, caughtLectures, capBreaks, sweaters }) =>
  ({ round, hunts, huntCatches, calmCatches, teaCatches, badPhase, caughtLectures, capBreaks, sweaters })));
const lecturesPerRound = results.map((r) => r.caughtLectures);
{
  // Voice: lines a minute, repeats of one line within 4 min, and the v2 pools heard.
  const all = results.flatMap((r) => r.linesSaid.map((l) => ({ ...l, round: r.round })));
  const minutes = results.reduce((a, r) => a + +r.seconds / 60, 0);
  let repeats = 0;
  for (const r of results) {
    const lastAt = new Map<string, number>();
    for (const l of r.linesSaid) {
      if ((l.at - (lastAt.get(l.id) ?? -Infinity)) < 240 * HZ && !/^(L16|L17_|L22|L09|T2)/.test(l.id)) repeats++;
      lastAt.set(l.id, l.at);
    }
  }
  const pools = ['R', 'T', 'H', 'C', 'P', 'E', 'D', 'X'].map((k) => `${k} ${all.filter((l) => l.id[0] === k && /^[A-Z]\d$/.test(l.id)).length}`);
  const lost = results.map((r) => r.lost.split('/').map(Number)).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
  console.log(`Hunts with no catch that ended with a "lost you" line: ${lost[0]}/${lost[1]}`);
  console.log(`M-029: ceiling moments per round ${results.map((r) => r.ceilings).join(' ')}; fake voice lines per round ${results.map((r) => r.fakes).join(' ')}`);
  console.log(`Voice: ${(all.length / minutes).toFixed(1)} lines a minute (act 3 ${(all.filter((l) => l.act === 3).length / Math.max(1, results.reduce((a, r) => a + (r.flipAt === '-' ? 0 : (+r.seconds - +r.flipAt) / 60), 0))).toFixed(1)}), non-urgent repeats within 4 min ${repeats}; v2 pools heard: ${pools.join(', ')}`);
  const count = (re: RegExp) => all.filter((l) => re.test(l.id)).length;
  const moves = results.reduce((a, r) => a + r.thermostatMoves, 0), closes = results.reduce((a, r) => a + r.radiatorsClosed, 0);
  console.log(`Voice coverage: lift T1/T3 ${count(/^T[13]$/)} for ${moves} moves, radiator R ${count(/^R\d$/)} for ${closes} closes, `
    + `check L15/L20 ${count(/^L(15|20)$/)}, X4 ${count(/^X4$/)}, X5 ${count(/^X5$/)}, lecture openers L11-13/L19 ${count(/^L1[1-3]$|^L19$/)}`);
  if (repeats) process.exitCode = 1;
}
console.log(`Thermostat moves (acts 2–3): ${results.map((r) => r.thermostatMoves).join(' ')} per round; bad moves ${results.reduce((a, r) => a + r.badMoves, 0)}`);
console.log(`Lecture cap: lectures he chose per round ${Math.min(...lecturesPerRound)}–${Math.max(...lecturesPerRound)} (mean ${(lecturesPerRound.reduce((a, b) => a + b, 0) / results.length).toFixed(1)}), second lectures ${results.reduce((a, r) => a + r.capBreaks, 0)}, sweaters instead ${results.reduce((a, r) => a + r.sweaters, 0)}`);
console.log(`Cycle: calm ${span(runs('calm'))}, signs ${span(runs('signs'))}, hunt ${span(runs('hunt'))}, tea ${span(runs('release'))}`);
// The hunt can run over its time by a chase and a lecture (up to ~1 min); signs and tea never.
// Signs wait for him to be free (a chase can be on). The tea ends on time (+ a tick).
const badSigns = runs('signs').filter((s) => s < CYCLE.signsHorror[0] - .1 || s > CYCLE.signs[1] + 20);
const badTea = runs('release').filter((s) => s < CYCLE.release[0] - .1 || s > CYCLE.release[1] + .1);
const badHunt = runs('hunt').filter((s) => s < CYCLE.hunt[0] - .1);
console.log(`Out of range: signs ${badSigns.length}, tea ${badTea.length}, short hunts ${badHunt.length}`);
if (process.argv.includes('--events')) {
  for (const r of results) { console.log(`Round ${r.round} / variant ${r.variant}`); for (const e of r.events) console.log(`  ${e}`); }
}
const failures = results.filter((r) => r.stuck || r.violations || r.unfinishedChecks || r.routineInHunt || r.capBreaks || r.badMoves
  || r.teaCatches || r.badPhase || !r.hunts
  || r.checks1 || r.act !== 3 || (r.hallSpeed && r.roomSpeed && r.hallSpeed <= r.roomSpeed) || r.open
  || r.unended || r.longWalks || r.badTargets || r.ghostTarget || r.captiveWalls);
console.log(`${results.length - failures.length}/${results.length} rounds passed (never stuck, no wall, every check ends, `
  + `no act 1 checks, reaches act 3, hunts faster in the hall, every lure ends, every catch ends, no ear walk over 25 s, `
  + `no chase of a ghost or an offline player over 3 s, captive never in a wall).`);
if (badSigns.length || badTea.length || badHunt.length) { console.error('Cycle phases out of range'); process.exitCode = 1; }
if (failures.length) {
  console.error(`Failed rounds: ${failures.map((r) => r.round + ' (' + (['stuck', 'violations', 'unfinishedChecks', 'routineInHunt', 'capBreaks', 'badMoves', 'teaCatches', 'badPhase', 'open', 'unended', 'longWalks', 'badTargets', 'ghostTarget', 'captiveWalls', 'checks1'] as const).filter((k) => r[k]).join(' ') + (r.hunts ? '' : ' no hunt') + ' act ' + r.act + ')').join(', ')}`);
  process.exitCode = 1;
}
