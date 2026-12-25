import { ACTS, HEAT, ROUND, type Act } from '../shared/constants.ts';

/** What moves the temperature this tick. */
export interface Heat {
  /** Open radiators that heat right now (M-026: the thermostat is on and on a wall; 0 otherwise). */
  radiators: number;
  /** Open windows. */
  windows: number;
  /** The thermostat is off its wall (behind the red door or being carried): no heating, slow loss. */
  away: boolean;
  /** M-115a, the ending: the part of a degree this tick adds, whatever the rest says. */
  own?: number;
}
const idle: Heat = { radiators: 0, windows: 0, away: false };

export class ThermalRound {
  phase: 'playing' | 'won' | 'lost' = 'playing';
  temperature: number = ROUND.start;
  /** At least one radiator heats this tick. */
  heating = false;
  /** Ticks the flat has been kept heated at 23 °C (the finale). */
  holdTicks = 0;
  elapsed = 0;
  act: Act = 1;
  flipTick?: number;
  private warm = 0;
  private cool = 0;
  /** M-030: ticks of one open radiator per degree (PACE: depends on how many play). M-089: `horrorTicks` from 16 °C on, whatever the difficulty. */
  degreeTicks: number;
  private readonly horrorTicks?: number;
  constructor(degreeTicks: number = HEAT.degreeTicks, horrorTicks?: number) { this.degreeTicks = degreeTicks; this.horrorTicks = horrorTicks; }

  /** Everyone is out (all ghosts): the run is lost before the clock. */
  fail() {
    if (this.phase !== 'playing') return;
    this.phase = 'lost';
    this.allOut = true;
  }
  allOut = false;
  /** M-032: ticks added to the clock (the climb). */
  extra = 0;
  /** M-032: the boiler key, a degree at once. False at the target (nothing to add). */
  boost() {
    if (this.phase !== 'playing' || this.temperature >= ROUND.target) return false;
    this.temperature = Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep);
    return true;
  }

  /** M-115a: a blow of his hammer costs a degree; the last one breaks the thermostat; it hangs at 23 °C. */
  chill() { this.temperature = Math.max(ROUND.start, this.temperature - ROUND.degreesPerStep); this.warm = 0; }
  smash() { if (this.phase === 'playing') { this.phase = 'lost'; this.broken = true; } }
  win() { if (this.phase === 'playing') this.phase = 'won'; }
  broken = false;

  tick({ radiators, windows, away, own }: Heat = idle) {
    if (this.phase !== 'playing') return;
    this.elapsed++;
    if (own !== undefined) {
      this.heating = own > 0;
      this.holdTicks = this.cool = 0;
      this.warm = this.temperature >= ROUND.target ? 0 : this.warm + own * this.degreeTicks;
      if (this.warm >= this.degreeTicks - 1e-6) { this.warm = 0; this.temperature = Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep); }
      if (this.elapsed >= ROUND.durationTicks + this.extra) this.phase = 'lost';
      return;
    }
    this.heating = radiators > 0 && !away;
    if (this.heating && this.temperature >= ROUND.target) {
      if (++this.holdTicks >= ROUND.holdTicks) this.phase = 'won';
    } else {
      if (this.holdTicks > 0) this.holdTicks--;
      if (this.heating) {
        // Each open radiator adds its share; the part of a degree already warmed is kept when the heat stops.
        this.warm += radiators;
        if (this.warm >= this.degreeTicks) {
          this.warm -= this.degreeTicks;
          this.temperature = Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep);
        }
      }
    }
    const floor = this.act === 3 ? ACTS.horror : ROUND.start;
    // Whole numbers (a common multiple of the two rates), so a degree is lost on the exact tick, never one late.
    const loss = windows * ROUND.awayTicks + (away ? ROUND.windowTicks : 0);
    if (loss > 0 && this.temperature > floor) {
      this.cool += loss;
      if (this.cool >= ROUND.windowTicks * ROUND.awayTicks) {
        this.cool -= ROUND.windowTicks * ROUND.awayTicks;
        this.temperature -= ROUND.degreesPerStep;
      }
    } else this.cool = 0;
    if (this.act < 2 && this.temperature >= ACTS.unease) this.act = 2;
    if (this.act < 3 && this.temperature >= ACTS.horror) {
      this.act = 3;
      this.flipTick = this.elapsed;
      this.degreeTicks = this.horrorTicks ?? this.degreeTicks;
    }
    if (this.elapsed >= ROUND.durationTicks + this.extra && this.phase === 'playing') this.phase = 'lost';
  }

  /** The part of the next degree already warmed (0..1), for the HUD bar. */
  get progress() { return this.warm / this.degreeTicks; }
}
