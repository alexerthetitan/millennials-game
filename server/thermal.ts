import { ACTS, ROUND, type Act } from '../shared/constants.ts';

/** What moves the temperature this tick. */
export interface Heat {
  /** Players holding USE on the thermostat. */
  holders: number;
  /** Open windows. */
  windows: number;
  /** The thermostat is off its wall (behind the red door or being carried): no heating, slow loss. */
  away: boolean;
}
const idle: Heat = { holders: 0, windows: 0, away: false };

export class ThermalRound {
  phase: 'playing' | 'won' | 'lost' = 'playing';
  temperature: number = ROUND.start;
  heating = false;
  holdTicks = 0;
  elapsed = 0;
  act: Act = 1;
  flipTick?: number;
  private warm = 0;
  private cool = 0;

  /** Everyone is out (all ghosts): the run is lost before the clock. */
  fail() {
    if (this.phase !== 'playing') return;
    this.phase = 'lost';
    this.allOut = true;
  }
  allOut = false;

  tick({ holders, windows, away }: Heat = idle) {
    if (this.phase !== 'playing') return;
    this.elapsed++;
    this.heating = holders > 0 && !away;
    if (this.heating && this.temperature >= ROUND.target) {
      if (++this.holdTicks >= ROUND.holdTicks) this.phase = 'won';
    } else {
      if (this.holdTicks > 0) this.holdTicks--;
      if (this.heating) {
        this.warm += 1 + (Math.min(holders, 4) - 1) * ROUND.extraHolder;
        if (this.warm >= ROUND.riseTicks) {
          this.warm -= ROUND.riseTicks;
          this.temperature = Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep);
        }
      }
      // Letting go keeps the part of a degree already warmed: at 20 s a degree, losing it made short holds worthless.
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
    }
    if (this.elapsed >= ROUND.durationTicks && this.phase === 'playing') this.phase = 'lost';
  }
}
