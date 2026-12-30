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
  /** M-123: no warmer than this for now. */
  most?: number;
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
  /** M-030: ticks of one open radiator per degree in each act (PACE: depends on how many play). */
  private readonly pace: readonly [number, number, number];
  constructor(pace: number | readonly [number, number, number] = HEAT.degreeTicks) { this.pace = typeof pace === 'number' ? [pace, pace, pace] : pace; }
  get degreeTicks() { return this.pace[this.act - 1]; }

  /** Everyone is out (all ghosts): lost. M-123: nothing else loses it, no clock. */
  fail() {
    if (this.phase !== 'playing') return;
    this.phase = 'lost';
    this.allOut = true;
  }
  allOut = false;

  /** M-115a: a blow of his hammer costs a degree; the last one breaks the thermostat; it hangs at 23 °C. */
  chill() { this.temperature = Math.max(ROUND.start, this.temperature - ROUND.degreesPerStep); this.warm = 0; }
  /** M-185: just under this degree again: a moment of warmth and it is back. */
  slip() { this.temperature = Math.max(ROUND.start, this.temperature - ROUND.degreesPerStep); this.warm = this.degreeTicks * .9; }
  smash() { if (this.phase === 'playing') { this.phase = 'lost'; this.broken = true; } }
  win() { if (this.phase === 'playing') this.phase = 'won'; }
  broken = false;

  tick({ radiators, windows, away, own, most = ROUND.target }: Heat = idle) {
    if (this.phase !== 'playing') return;
    this.elapsed++;
    if (own !== undefined) {
      this.heating = own > 0;
      this.holdTicks = this.cool = 0;
      this.warm = this.temperature >= ROUND.target ? 0 : this.warm + own * this.degreeTicks;
      if (this.warm >= this.degreeTicks - 1e-6) { this.warm = 0; this.temperature = Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep); }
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
        if (this.temperature >= most) this.warm = Math.min(this.warm, this.degreeTicks - radiators);
        if (this.warm >= this.degreeTicks) {
          this.warm -= this.degreeTicks;
          this.temperature = Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep);
        }
      }
    }
    // Whole numbers (a common multiple of the two rates), so a degree is lost on the exact tick, never one late.
    const loss = windows * ROUND.awayTicks + (away ? ROUND.windowTicks : 0);
    if (loss > 0 && this.act < 3 && this.temperature > ROUND.start) {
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
    }
  }

  /** M-209: what they have finished has made it as warm as that; never colder. */
  earn(to: number) { if (this.phase === 'playing' && this.temperature < to) { this.temperature = Math.min(ROUND.target, to); this.warm = 0; } }

  /** M-123: on from a death, after 16 °C. The ticks go on. */
  resume(temperature: number) {
    Object.assign(this, { phase: 'playing', act: 3, temperature, heating: false, allOut: false, broken: false, holdTicks: 0, warm: 0, cool: 0 });
  }

  /** The part of the next degree already warmed (0..1), for the HUD bar. */
  get progress() { return this.warm / this.degreeTicks; }
}
