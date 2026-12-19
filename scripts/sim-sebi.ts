import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { ACTS, HZ, ROUND } from '../shared/constants.ts';
import { doors, roomAt, rooms, type RoomId } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import type { Player } from '../shared/protocol.ts';

const roundCount = 20;
const longestRoutineStop = 31 * HZ;
const longestStationaryTravel = 2 * HZ;
const expectedWatchTemperatures = [5, 10, 13, 16, 19, 22, 23];
const expectedThermostatVisits = expectedWatchTemperatures.length + 1;

function seconds(ticks: number) {
  return (ticks / HZ).toFixed(2);
}

function simulate(index: number) {
  const variant = index % 2 as 0 | 1;
  const seb = new Sebi(variant);
  const round = new ThermalRound();
  const closed: string[] = doors.map(({ id }) => id);
  const dark: string[] = [];
  const players: Player[] = [];
  const roomTicks = new Map<RoomId, number>(rooms.map(({ id }) => [id, 0]));
  const alertTemperatures: number[] = [];
  const events: string[] = [];

  // Start the bait at different points in Sebi's routine and vary the reheat delay.
  let nextHeatingAt = (30 + 9 * index) * HZ;
  let previous = seb.snapshot();
  let stationaryTicks = 0;
  let stationaryTravelTicks = 0;
  let maxStationaryTicks = 0;
  let stuck = 0;
  let stuckNow = false;
  let collisionTicks = 0;
  let shutoffs = 0;
  // Hold-to-heat (M-024): the scripted player holds USE while `on` and lets go when Sebi reaches the thermostat.
  let on = false;
  let flips = 0;
  let stareTicks = 0;

  for (let tick = 0; tick < ROUND.durationTicks && round.phase === 'playing'; tick++) {
    if (!on && tick >= nextHeatingAt) {
      on = true;
      seb.heatingStarted();
      events.push(`${seconds(tick)}s heater on at ${round.temperature} °C`);
    }

    round.tick({ holders: on ? 1 : 0, windows: 0, away: false });
    // The 16 °C flip, as the Room does it: every room dark, Sebi stares into his room's camera.
    if (round.flipTick === round.elapsed) {
      flips++;
      dark.splice(0, dark.length, ...rooms.map(({ id }) => id));
      seb.flip();
      events.push(`${seconds(round.elapsed)}s flip at ${round.temperature} °C`);
    }
    const visitsBefore = previous.visits;
    seb.tick({ round, closed, dark, players });
    const pose = seb.snapshot();
    if (pose.state === 'Stare') stareTicks++;
    const room = roomAt(pose);
    roomTicks.set(room, (roomTicks.get(room) ?? 0) + 1);

    if (on && pose.visits > visitsBefore) {
      on = false;
      shutoffs++;
      nextHeatingAt = round.elapsed + (1 + (index + shutoffs) % 3) * HZ;
      events.push(`${seconds(round.elapsed)}s heater off at ${round.temperature} °C, thermostat visits ${pose.visits}`);
    }
    if (pose.alerts > previous.alerts) {
      alertTemperatures.push(round.temperature);
      events.push(`${seconds(round.elapsed)}s watch alert ${pose.alerts} at ${round.temperature} °C, speed ${pose.speed.toFixed(2)} m/s`);
    }
    if (pose.state !== previous.state || pose.activity !== previous.activity) {
      events.push(`${seconds(round.elapsed)}s ${pose.state} / ${pose.activity} (${room})`);
    }

    const changedPose = Math.hypot(pose.x - previous.x, pose.z - previous.z) > 1e-6;
    stationaryTicks = changedPose ? 0 : stationaryTicks + 1;
    maxStationaryTicks = Math.max(maxStationaryTicks, stationaryTicks);
    const travelling = pose.moving || pose.state === 'GoToThermostat';
    stationaryTravelTicks = travelling && !changedPose ? stationaryTravelTicks + 1 : 0;
    const stuckAtThisTick = stationaryTravelTicks > longestStationaryTravel || stationaryTicks > longestRoutineStop;
    if (stuckAtThisTick && !stuckNow) {
      stuck++;
      events.push(`${seconds(round.elapsed)}s stationary ${seconds(stationaryTicks)}s in ${pose.state} at ${room} (${pose.x}, ${pose.z})`);
    }
    stuckNow = stuckAtThisTick;

    if (![pose.x, pose.z, pose.yaw].every(Number.isFinite) || blocked(pose, closed)) {
      if (collisionTicks === 0) events.push(`${seconds(round.elapsed)}s first collision at ${room} (${pose.x}, ${pose.z})`);
      collisionTicks++;
    }
    previous = pose;
  }

  return {
    round: index + 1, variant, outcome: round.phase, elapsed: round.elapsed, roomTicks,
    visits: previous.visits, alerts: previous.alerts, alertTemperatures, shutoffs,
    doorsOpened: doors.length - closed.length, stuck, maxStationaryTicks, collisionTicks, flips, stareTicks, events,
  };
}

const results = Array.from({ length: roundCount }, (_, index) => simulate(index));
console.table(results.map((result) => ({
  round: result.round, variant: result.variant, outcome: result.outcome,
  seconds: seconds(result.elapsed), visits: result.visits, alerts: result.alertTemperatures.join(', '),
  shutoffs: result.shutoffs, doorsOpened: result.doorsOpened, stuck: result.stuck,
  longestDwellSeconds: seconds(result.maxStationaryTicks), collisionTicks: result.collisionTicks,
  flips: result.flips, stareSeconds: seconds(result.stareTicks),
})));

console.log('Seconds per room, totals over ten rounds per variant');
console.table([0, 1].map((variant) => {
  const group = results.filter((result) => result.variant === variant);
  const times = Object.fromEntries(rooms.map(({ id }) => [
    id, seconds(group.reduce((sum, result) => sum + (result.roomTicks.get(id) ?? 0), 0)),
  ]));
  return { variant, ...times };
}));

for (const result of results) {
  console.log(`Round ${result.round} / variant ${result.variant}`);
  console.log(rooms.map(({ id }) => `${id}=${seconds(result.roomTicks.get(id) ?? 0)}s`).join(' '));
  for (const event of result.events) console.log(`  ${event}`);
}

const failures = results.filter((result) => {
  if (result.stuck > 0 || result.collisionTicks > 0) return true;
  // The stare shows in snapshots for stareTicks - 1 ticks (it counts down on the flip tick itself): 3.95 s of 4 s.
  if (result.flips !== 1 || Math.abs(result.stareTicks - ACTS.stareTicks) > 1) return true;
  return result.outcome !== 'won' || result.visits !== expectedThermostatVisits || result.shutoffs !== expectedThermostatVisits
    || result.alerts !== expectedWatchTemperatures.length
    || result.alertTemperatures.join() !== expectedWatchTemperatures.join();
});
console.log(`${results.length - failures.length}/${results.length} rounds matched expected outcomes, alert temperatures, visits and navigation checks.`);
if (failures.length) {
  console.error(`Unexpected results in rounds: ${failures.map((result) => result.round).join(', ')}`);
  process.exitCode = 1;
}
