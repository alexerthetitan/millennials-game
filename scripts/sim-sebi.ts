import { Sebi } from '../server/sebi.ts';
import { ThermalRound } from '../server/thermal.ts';
import { HZ, ROUND } from '../shared/constants.ts';
import { doors, roomAt, rooms, type RoomId } from '../shared/level/apartment.ts';
import { blocked } from '../shared/level/motion.ts';
import type { Player } from '../shared/protocol.ts';

const roundsPerGroup = 10;
const longestRoutineStop = 31 * HZ;
const longestStationaryTravel = 2 * HZ;
const expectedWatchTemperatures = [8, 12, 16, 20];

function seconds(ticks: number) {
  return (ticks / HZ).toFixed(2);
}

function simulate(index: number) {
  const variant = index % 2 as 0 | 1;
  const active = index >= roundsPerGroup;
  const seb = new Sebi(variant);
  const round = new ThermalRound();
  const closed: string[] = doors.map(({ id }) => id);
  const dark: string[] = [];
  const players: Player[] = [];
  const roomTicks = new Map<RoomId, number>(rooms.map(({ id }) => [id, 0]));
  const alertTemperatures: number[] = [];
  const events: string[] = [];

  // Spread the active runs over the first three minutes of the routine.
  let nextHeatingAt = (100 + 8 * (index - roundsPerGroup)) * HZ;
  let previous = seb.snapshot();
  let stationaryTicks = 0;
  let stationaryTravelTicks = 0;
  let maxStationaryTicks = 0;
  let stuck = 0;
  let stuckNow = false;
  let collisionTicks = 0;
  let shutoffs = 0;

  for (let tick = 0; tick < ROUND.durationTicks && round.phase === 'playing'; tick++) {
    if (active && !round.heating && tick >= nextHeatingAt) {
      round.toggle();
      seb.heatingStarted();
      events.push(`${seconds(tick)}s heater on at ${round.temperature} °C`);
    }

    round.tick();
    const heating = round.heating;
    seb.tick(round, closed, dark, players);
    const pose = seb.snapshot();
    const room = roomAt(pose);
    roomTicks.set(room, (roomTicks.get(room) ?? 0) + 1);

    if (heating && !round.heating) {
      shutoffs++;
      nextHeatingAt = round.elapsed + HZ;
      events.push(`${seconds(round.elapsed)}s heater off at ${round.temperature} °C, thermostat visits ${pose.visits}`);
    }
    if (pose.alerts > previous.alerts) {
      alertTemperatures.push(round.temperature);
      events.push(`${seconds(round.elapsed)}s watch alert ${pose.alerts} at ${round.temperature} °C`);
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
    round: index + 1, active, variant, outcome: round.phase, elapsed: round.elapsed, roomTicks,
    visits: previous.visits, alerts: previous.alerts, alertTemperatures, shutoffs,
    doorsOpened: doors.length - closed.length, stuck, maxStationaryTicks, collisionTicks, events,
  };
}

const results = Array.from({ length: 2 * roundsPerGroup }, (_, index) => simulate(index));
console.table(results.map((result) => ({
  round: result.round, variant: result.variant, pattern: result.active ? 'reheat' : 'idle', outcome: result.outcome,
  seconds: seconds(result.elapsed), visits: result.visits, alerts: result.alertTemperatures.join(', '),
  shutoffs: result.shutoffs, doorsOpened: result.doorsOpened, stuck: result.stuck,
  longestDwellSeconds: seconds(result.maxStationaryTicks), collisionTicks: result.collisionTicks,
})));

console.log('Seconds per room, totals over five rounds per row');
console.table(['idle', 'reheat'].flatMap((pattern) => [0, 1].map((variant) => {
  const group = results.filter((result) => result.active === (pattern === 'reheat') && result.variant === variant);
  const times = Object.fromEntries(rooms.map(({ id }) => [
    id, seconds(group.reduce((sum, result) => sum + (result.roomTicks.get(id) ?? 0), 0)),
  ]));
  return { pattern, variant, ...times };
})));

for (const result of results) {
  console.log(`Round ${result.round} / variant ${result.variant} / ${result.active ? 'reheat' : 'idle'}`);
  console.log(rooms.map(({ id }) => `${id}=${seconds(result.roomTicks.get(id) ?? 0)}s`).join(' '));
  for (const event of result.events) console.log(`  ${event}`);
}

const failures = results.filter((result) => {
  if (result.stuck > 0 || result.collisionTicks > 0) return true;
  if (!result.active) return result.outcome !== 'lost' || result.visits !== 0 || result.alerts !== 0;
  return result.outcome !== 'won' || result.visits !== 5 || result.shutoffs !== 5
    || result.alerts !== expectedWatchTemperatures.length
    || result.alertTemperatures.join() !== expectedWatchTemperatures.join();
});
console.log(`${results.length - failures.length}/${results.length} rounds matched expected outcomes, alert temperatures, visits and navigation checks.`);
if (failures.length) {
  console.error(`Unexpected results in rounds: ${failures.map((result) => result.round).join(', ')}`);
  process.exitCode = 1;
}
