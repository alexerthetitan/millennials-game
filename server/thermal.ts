import { ROUND } from '../shared/constants.ts';

export class ThermalRound {
  phase: 'playing' | 'won' | 'lost' = 'playing';
  temperature: number = ROUND.start;
  heating = false;
  holdTicks = 0;
  elapsed = 0;
  private partial = 0;

  toggle() {
    if (this.phase !== 'playing') return;
    this.heating = !this.heating;
    this.partial = 0;
    this.holdTicks = 0;
  }

  tick() {
    if (this.phase !== 'playing') return;
    this.elapsed++;
    if (this.heating && this.temperature >= ROUND.target) {
      this.holdTicks++;
      if (this.holdTicks >= ROUND.holdTicks) this.phase = 'won';
    } else if (++this.partial >= (this.heating ? ROUND.riseTicks : ROUND.fallTicks)) {
      this.partial = 0;
      this.temperature = this.heating
        ? Math.min(ROUND.target, this.temperature + ROUND.degreesPerStep)
        : Math.max(ROUND.start, this.temperature - ROUND.degreesPerStep);
    }
    if (this.elapsed >= ROUND.durationTicks && this.phase === 'playing') this.phase = 'lost';
  }
}
