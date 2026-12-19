// Sebi simulation (M-024 step 2, "Sebi per phase"): 20 seeded rounds through all three acts with a scripted heater,
// a scripted window closer and some running noises. Reports stuck events, ticks per room, checks per act, windows
// opened, wall / closed-door violations, and that every hiding-spot check ends.
// Step 3 adds scripted lures (gameplay v2 §6b): every ~40 s in acts 1-2 a bot throws clothes, opens a tap or switches
// a light on (rotating). Reports lures taken per kind, how each Distracted stretch ended (fixed / dropped), lures he
// followed in act 3 (allowed: clothes and water still work in the hunt, design §7) and the longest Distracted stretch.
// Run: node scripts/sim-sebi.ts   (exit code 1 when a round breaks one of the rules)
import { type Lure, type Noise, Sebi, type World } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, CHECK, HZ, ROUND } from '../shared/constants.ts';
import { doors, landmarks, roomAt, rooms, taps, type Point, type RoomId } from '../shared/level/apartment.ts';
import { approach, blocked, pieceRoom } from '../shared/level/motion.ts';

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
  let noisesHeard = 0;
  const windowOpenAt = new Map<string, number>();
  const lures: Lure[] = [];
  const taken = { clothes: 0, water: 0, light: 0 }, placed = { clothes: 0, water: 0, light: 0 };
  let fixed = 0, dropped = 0, act3Pulls = 0, distractedRun = 0, longestDistracted = 0, piles = 0;
  let nextLure = (15 + 3 * index) * HZ, lureTurn = index % 3;
  let fixedThisTick = false;

  // Scripted heater: holds from a varied start, lets go when Sebi reaches the dial in acts 1-2; in act 3 it holds
  // in bursts. A scripted player closes each window 6-14 s after Sebi opened it.
  let on = false;
  let heatAt = (20 + 7 * index) * HZ;
  let offAt = Infinity;
  let previous = seb.snapshot();

  for (let tick = 0; tick < ROUND.durationTicks && round.phase === 'playing'; tick++) {
    if (!on && tick >= heatAt) {
      on = true;
      seb.heatingStarted(round.elapsed);
      if (round.act === 3) offAt = tick + (8 + Math.floor(script() * 10)) * HZ;
    }
    if (on && round.act === 3 && tick >= offAt) {
      on = false;
      heatAt = tick + (2 + Math.floor(script() * 4)) * HZ;
      offAt = Infinity;
    }
    for (const [room, at] of windowOpenAt) {
      if (tick >= at) {
        windows.splice(windows.indexOf(room), 1);
        windowOpenAt.delete(room);
        events.push(`${seconds(tick)}s window ${room} closed by the scripted player`);
      }
    }
    round.tick({ holders: on ? 1 : 0, windows: windows.length, away: false });
    if (round.flipTick === round.elapsed) {
      dark.splice(0, dark.length, ...rooms.map(({ id }) => id));
      seb.flip();
      events.push(`${seconds(round.elapsed)}s flip at ${round.temperature} °C`);
    }
    // A running player somewhere near Sebi every ~12 s from act 2 on (3-8 m away, on a patrol point).
    const noises: Noise[] = [];
    if (round.act >= 2 && script() < 1 / (12 * HZ)) {
      const points = Object.values(landmarks.patrol) as Point[];
      const near = points.filter((p) => { const d = Math.hypot(p.x - previous.x, p.z - previous.z); return d > 1 && d < 8; });
      const at = near[Math.floor(script() * near.length)];
      if (at) { noises.push({ kind: 'run', x: at.x, z: at.z }); noisesHeard++; }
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
      lures.splice(lures.findIndex((l) => l.kind === lure.kind && l.id === lure.id), 1);
      if (lure.kind === 'light' && !dark.includes(lure.id)) dark.push(lure.id);
      fixedThisTick = true;
      events.push(`${seconds(round.elapsed)}s fixed ${lure.kind} ${lure.id}`);
    };
    const world: World = { round, closed, dark, windows, burned, noises, lures: [...lures].sort((a, b) => a.since - b.since), fix,
      players: [], found: () => [] };
    seb.tick(world);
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

    if (on && round.act < 3 && pose.visits > previous.visits) {
      on = false;
      heatAt = round.elapsed + (1 + index % 3) * HZ;
    }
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
    const mid = { x: (pose.x + previous.x) / 2, z: (pose.z + previous.z) / 2 };
    if (![pose.x, pose.z, pose.yaw].every(Number.isFinite) || blocked(pose, closed) || blocked(mid, closed)) {
      if (!violations) events.push(`${seconds(round.elapsed)}s WALL at ${room} (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)})`);
      violations++;
    }
    previous = pose;
  }
  // A round won in the middle of a check is fine; a check still open on a lost round is not.
  if (previous.check && round.phase !== 'won') unfinishedChecks++;

  return {
    round: index + 1, variant, outcome: round.phase, seconds: seconds(round.elapsed), act: round.act,
    stuck, maxStillSeconds: seconds(maxStill), violations, windowsOpened,
    checks1: checks[1], checks2: checks[2], checks3: checks[3], unfinishedChecks,
    longestCheckSeconds: seconds(longestCheckTicks), routineInHunt, noises: noisesHeard,
    hallSpeed: +hallSpeed.toFixed(2), roomSpeed: +roomSpeed.toFixed(2), visits: previous.visits,
    lures: `${placed.clothes}/${placed.water}/${placed.light}`, taken: `${taken.clothes}/${taken.water}/${taken.light}`,
    fixed, dropped, open: previous.state === 'Distracted' ? 1 : 0, act3Pulls, longestDistracted: seconds(longestDistracted),
    takenClothes: taken.clothes, takenWater: taken.water, takenLight: taken.light, roomTicks, events,
  };
}

/** Act 1 with nobody heating: one full loop of each routine, the stops he reaches and the windows he opens. */
function loop(variant: number) {
  const seb = new Sebi(variant, { random: seeded(variant) });
  const round = new ThermalRound();
  const windows: string[] = [];
  const world: World = { round, closed: doors.map(({ id }) => id), dark: [], windows, burned: [], noises: [], lures: [], fix: () => {}, players: [], found: () => [] };
  const stops: string[] = [];
  const opened: string[] = [];
  for (let tick = 0; tick < 240 * HZ; tick++) {
    round.tick({ holders: 0, windows: windows.length, away: false });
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
console.table(results.map(({ roomTicks: _r, events: _e, takenClothes: _c, takenWater: _w, takenLight: _l, ...row }) => row));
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
if (process.argv.includes('--events')) {
  for (const r of results) { console.log(`Round ${r.round} / variant ${r.variant}`); for (const e of r.events) console.log(`  ${e}`); }
}
const failures = results.filter((r) => r.stuck || r.violations || r.unfinishedChecks || r.routineInHunt
  || r.checks1 || r.act !== 3 || (r.hallSpeed && r.roomSpeed && r.hallSpeed <= r.roomSpeed) || r.open);
console.log(`${results.length - failures.length}/${results.length} rounds passed (never stuck, no wall, every check ends, `
  + `no act 1 checks, reaches act 3, hunts faster in the hall, every lure ends).`);
if (failures.length) {
  console.error(`Failed rounds: ${failures.map((r) => r.round).join(', ')}`);
  process.exitCode = 1;
}
