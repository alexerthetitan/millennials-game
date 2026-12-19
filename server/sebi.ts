import { ACTS, EJECT, HZ, LECTURE, SEBI, type Character } from '../shared/constants.ts';
import { Lecture } from './lecture.ts';
import { doors, landmarks, roomAt, type Point } from '../shared/level/apartment.ts';
import { feeds } from '../shared/level/cameras.ts';
import { distanceTo, RADIUS } from '../shared/level/motion.ts';
import type { Intent, Player, SebiSnapshot, SebiState } from '../shared/protocol.ts';
import { route, sees } from './navigation.ts';
import { routines } from './routines.ts';
import type { ThermalRound } from './thermal.ts';

const control = landmarks.thermostat;

/** What Sebi reads and changes each tick: the round, doors and lights (he opens doors on his way), and the players
 *  he could see (hidden ones are left out). */
export interface World {
  round: ThermalRound;
  closed: string[];
  dark: string[];
  players: Player[];
}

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
  // Ear eject: the chased or held player, how long he lost sight, and the steps the captive follows.
  private target: Character | null = null;
  private holding = false;
  private lost = 0;
  private reroute = 0;
  private trail: Point[] = [];
  private resumeThermostat = false;
  private ejections = 0;
  private lectures = 0;
  /** Ticks left of the stare into the camera after the flip. */
  private stare = 0;
  /** The lecture in progress, if any. Its target is `this.target`. */
  lecture?: Lecture;

  private readonly ejects: boolean;

  /** `ejects: false` only for flow tests that walk a scripted player into his room. */
  constructor(variant = Math.floor(Math.random() * routines.length), { ejects = true } = {}) {
    this.variant = variant;
    this.ejects = ejects;
    const { x, z, yaw, seconds } = this.destination;
    this.pose = { x, z, yaw };
    this.remaining = seconds * HZ;
  }

  private get destination() { return routines[this.variant][this.stop]; }
  private get nextAlert() {
    return SEBI.alerts[this.alerts] ?? null;
  }
  private get speed() {
    if (this.state === 'EjectPlayer') return this.holding ? SEBI.walk : EJECT.chase;
    return this.state === 'GoToThermostat' ? SEBI.response * SEBI.speedFactor ** this.alerts : SEBI.walk;
  }
  /** While he deals with a player, alerts and the heating wait until he is done. */
  private get busy() { return this.state === 'EjectPlayer' || this.state === 'Lecture' || this.state === 'Stare'; }

  private resume() {
    const thermostat = this.resumeThermostat;
    this.resumeThermostat = false;
    this.target = null;
    this.holding = false;
    this.trail = [];
    this.lecture = undefined;
    if (thermostat) this.travel('GoToThermostat', control);
    else this.travel('Routine', this.destination);
    if (this.state === 'EjectPlayer' || this.state === 'Lecture') this.state = 'Routine';
  }

  /** Sebi saw `player` use something outside his room: he walks over and lectures them. */
  prank(player: Player) {
    if (this.busy || !this.seen.includes(player.character) || roomAt(player) === 'sebi') return false;
    this.resumeThermostat = this.state === 'GoToThermostat';
    this.state = 'Lecture';
    this.target = player.character;
    this.lecture = new Lecture(player.character);
    this.path = route(this.pose, player);
    return true;
  }

  /** The player Sebi is lecturing or holding by the ear cannot move or use anything. */
  frozen(): Character | undefined {
    if (this.state === 'Lecture' || (this.state === 'EjectPlayer' && this.holding)) return this.target ?? undefined;
  }

  private lecturing(players: Player[]) {
    const lecture = this.lecture!;
    const player = players.find((p) => p.character === this.target);
    // A dropped phone does not end it (locking the screen is no escape); the one-minute cap does.
    if (!lecture.started) {
      const distance = player ? Math.hypot(player.x - this.pose.x, player.z - this.pose.z) : 0;
      if (distance > LECTURE.reach && this.path.length) return;
      this.path = [];
      if (player) this.pose.yaw = Math.atan2(-(player.x - this.pose.x), -(player.z - this.pose.z));
      lecture.begin();
      return;
    }
    lecture.tick();
    if (lecture.done) {
      this.lectures++;
      this.resume();
    }
  }

  private startEject(player: Player) {
    this.resumeThermostat = this.state === 'GoToThermostat';
    this.state = 'EjectPlayer';
    this.target = player.character;
    this.holding = false;
    this.lost = 0;
    this.reroute = 0;
    this.path = route(this.pose, player);
  }

  /** Chase until close enough to grab, or give up when the player escapes his room or his sight. */
  private chase(players: Player[], closed: string[], dark: string[]) {
    const player = players.find((p) => p.character === this.target);
    if (!player?.connected || roomAt(player) !== 'sebi') { this.resume(); return; }
    this.lost = sees(this.pose, player, closed, dark) ? 0 : this.lost + 1;
    if (this.lost > EJECT.lostTicks) { this.resume(); return; }
    if (Math.hypot(player.x - this.pose.x, player.z - this.pose.z) <= EJECT.grab) {
      this.holding = true;
      this.trail = [{ x: player.x, z: player.z }];
      this.path = route(this.pose, landmarks.ejectDrop);
      return;
    }
    if (--this.reroute <= 0) {
      this.reroute = EJECT.rerouteTicks;
      this.path = route(this.pose, player);
    }
  }

  /** The held player trails his footsteps, so they never stand inside a wall. */
  captive(): (Point & { character: Character }) | undefined {
    if (!this.holding || !this.target) return;
    const lag = Math.round(EJECT.trail / (SEBI.walk / HZ));
    const at = this.trail[Math.max(0, this.trail.length - 1 - lag)];
    return { character: this.target, x: at.x, z: at.z };
  }

  private travel(state: SebiState, target: Point) {
    const path = route(this.pose, target);
    if (!path.length) return;
    this.state = state;
    this.path = path;
  }

  /** The 16 °C flip: whatever he was doing stops (a lecture or an ear walk ends there), and he turns to the
   *  camera of the room he is in and stares into the lens. */
  flip() {
    this.resumeThermostat = false;
    this.target = null;
    this.holding = false;
    this.trail = [];
    this.lecture = undefined;
    this.path = [];
    this.state = 'Stare';
    // One more: this tick's own countdown runs right after the flip.
    this.stare = ACTS.stareTicks + 1;
    const lens = feeds.find((feed) => feed.id === roomAt(this.pose));
    if (lens) this.pose.yaw = Math.atan2(-(lens.x - this.pose.x), -(lens.z - this.pose.z));
  }

  heatingStarted() {
    if (this.baited || this.busy) return;
    this.baited = true;
    this.travel('GoToThermostat', control);
  }

  investigate(point: Point) {
    if (this.state === 'GoToThermostat' || this.busy) return;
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

  tick({ round, closed, dark, players }: World) {
    if (round.phase !== 'playing') return;
    if (this.state === 'Stare' && --this.stare <= 0) {
      this.state = 'Routine';
      this.travel('Routine', this.destination);
    }
    if (!this.busy) {
      if (round.heating) this.heatingStarted();
      if (this.nextAlert !== null && round.temperature >= this.nextAlert) {
        // Alerts missed while he was busy count as one: a single trip to the thermostat.
        while (this.nextAlert !== null && round.temperature >= this.nextAlert) this.alerts++;
        this.travel('GoToThermostat', control);
      }
    }
    if (this.state === 'EjectPlayer' && !this.holding) this.chase(players, closed, dark);
    if (this.state === 'Lecture') this.lecturing(players);
    this.walk(closed);
    if (this.holding) this.trail.push({ x: this.pose.x, z: this.pose.z });
    if (!this.path.length) {
      switch (this.state) {
        case 'EjectPlayer':
          if (this.holding) {
            this.ejections++;
            this.resume();
          }
          break;
        case 'GoToThermostat':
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
        case 'Debate': case 'Distracted': case 'Stare': break;
        case 'Lecture': break;
      }
    }
    this.seen = players.filter((p) => p.connected && sees(this.pose, p, closed, dark)).map((p) => p.character);
    if (this.ejects && !this.busy) {
      const intruder = players.find((p) => this.seen.includes(p.character) && roomAt(p) === 'sebi');
      if (intruder) this.startEject(intruder);
    }
  }

  snapshot(): SebiSnapshot {
    return { ...this.pose, state: this.state, variant: this.variant, activity: this.destination.activity,
      moving: this.path.length > 0, alerts: this.alerts, speed: this.speed, nextAlert: this.nextAlert,
      visits: this.visits, seen: [...this.seen], ejections: this.ejections, lectures: this.lectures, target: this.target };
  }
}
