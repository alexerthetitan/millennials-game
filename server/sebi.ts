import { HZ, ROUND, SEBI, type Character } from '../shared/constants.ts';
import { doors, type Point } from '../shared/level/apartment.ts';
import { distanceTo, RADIUS } from '../shared/level/motion.ts';
import type { Intent, Player, SebiSnapshot, SebiState } from '../shared/protocol.ts';
import { route, sees } from './navigation.ts';
import { routines } from './routines.ts';
import type { ThermalRound } from './thermal.ts';

const control = { x: 5, z: 10 };

export class Sebi {
  private variant: number;
  private state: SebiState = 'Routine';
  private pose: Intent;
  private stop = 0;
  private remaining: number;
  private investigation = 0;
  private path: Point[] = [];
  private baited = false;
  private alerts = 0;
  private visits = 0;
  private seen: Character[] = [];

  constructor(variant = Math.floor(Math.random() * routines.length)) {
    this.variant = variant;
    const { x, z, yaw, seconds } = this.destination;
    this.pose = { x, z, yaw };
    this.remaining = seconds * HZ;
  }

  private get destination() { return routines[this.variant][this.stop]; }
  private get nextAlert() {
    const next = SEBI.firstAlert + this.alerts * SEBI.interval;
    return next <= ROUND.target ? next : null;
  }
  private get speed() {
    return this.state === 'GoToThermostat' ? SEBI.response * SEBI.speedFactor ** this.alerts : SEBI.walk;
  }

  private travel(state: SebiState, target: Point) {
    const path = route(this.pose, target);
    if (!path.length) return;
    this.state = state;
    this.path = path;
  }

  heatingStarted() {
    if (this.baited) return;
    this.baited = true;
    this.travel('GoToThermostat', control);
  }

  investigate(point: Point) {
    if (this.state === 'GoToThermostat') return;
    this.investigation = SEBI.investigateTicks;
    this.travel('Investigate', point);
  }

  private walk(closed: string[]) {
    let budget = this.speed / HZ;
    while (budget > 0 && this.path.length) {
      const next = this.path[0];
      const dx = next.x - this.pose.x, dz = next.z - this.pose.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-8) { this.path.shift(); continue; }
      for (const door of doors) {
        const index = closed.indexOf(door.id);
        if (index >= 0 && distanceTo(next, door.box) <= RADIUS + SEBI.grid) closed.splice(index, 1);
      }
      const step = Math.min(distance, budget);
      this.pose.x += dx * step / distance;
      this.pose.z += dz * step / distance;
      this.pose.yaw = Math.atan2(-dx, -dz);
      budget -= step;
      if (distance <= step) this.path.shift();
    }
  }

  tick(round: ThermalRound, closed: string[], dark: string[], players: Player[]) {
    if (round.phase !== 'playing') return;
    if (round.heating) this.heatingStarted();
    if (this.nextAlert !== null && round.temperature >= this.nextAlert) {
      this.alerts++;
      this.travel('GoToThermostat', control);
    }
    this.walk(closed);
    if (!this.path.length) {
      switch (this.state) {
        case 'GoToThermostat':
          if (round.heating) round.toggle();
          this.visits++;
          this.travel('Routine', this.destination);
          break;
        case 'Investigate':
          if (--this.investigation <= 0) this.travel('Routine', this.destination);
          break;
        case 'Routine':
          this.pose.yaw = this.destination.yaw;
          if (--this.remaining <= 0) {
            this.stop = (this.stop + 1) % routines[this.variant].length;
            this.remaining = this.destination.seconds * HZ;
            this.travel('Routine', this.destination);
          }
          break;
        // The interactions that enter these states belong to later cards.
        case 'Lecture': case 'Debate': case 'Distracted': case 'EjectPlayer': break;
      }
    }
    this.seen = players.filter((p) => p.connected && sees(this.pose, p, closed, dark)).map((p) => p.character);
  }

  snapshot(): SebiSnapshot {
    return { ...this.pose, state: this.state, variant: this.variant, activity: this.destination.activity,
      moving: this.path.length > 0, alerts: this.alerts, speed: this.speed, nextAlert: this.nextAlert,
      visits: this.visits, seen: [...this.seen] };
  }
}
