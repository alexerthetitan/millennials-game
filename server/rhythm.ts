// M-180: what the story's chases have come to in this game (shared/rhythm.ts says which there are). The Room asks it whether a step still
// waits for its chase, and whether the quiet after the last one is over.
import type { Character } from '../shared/constants.ts';
import { RHYTHM, STORY, type StoryChase } from '../shared/rhythm.ts';

interface Had { who: Character; /** How many deaths there had been when it began: a death in it is this one of the list (deaths.ts). */ death: number; died?: true }

export class Rhythm {
  private readonly plays: readonly StoryChase[];
  private readonly had = new Map<StoryChase, Had>();
  /** Not to be had in this flat (a piece of furniture that is not there): passed over. */
  private readonly skipped = new Set<StoryChase>();
  private ended = -Infinity;
  /** The step of the red door has come: he has switched the thermostat off. */
  off = false;
  /** Ticks he has waited for his room to be empty. */
  watched = 0;
  constructor(plays: readonly StoryChase[] = RHYTHM.plays) { this.plays = plays; }

  /** Its step sets it off: it is played in this game and has not been. */
  waits(id: StoryChase) { return this.plays.includes(id) && !this.had.has(id) && !this.skipped.has(id); }
  /** It has been, whatever came of it. */
  played(id: StoryChase) { return this.had.has(id); }
  skip(id: StoryChase) { this.skipped.add(id); }

  began(id: string, who: Character, death: number) {
    const chase = STORY.find((one) => one === id);
    if (!chase) return;
    this.had.set(chase, { who, death });
  }
  over(id: string, now: number, died: boolean) {
    const had = this.had.get(id as StoryChase);
    if (!had) return;
    this.ended = now;
    if (died) had.died = true;
  }
  /** M-185: lost, but somebody is left, and the story cannot go on without what it was for: its step is open again. */
  again(id: StoryChase) { this.had.delete(id); }
  /** The minute after the last one is over. */
  quiet(now: number) { return now - this.ended >= RHYTHM.quietTicks; }

  /** On from before the `n`th death: whoever died in a chase from there on meets it again; one that was got through has been. */
  back(n: number) {
    for (const [id, { death, died }] of this.had) if (died && death >= n) this.had.delete(id);
    this.ended = -Infinity;
  }

  /** Before 16 °C: no warmer than this until the scene was there. */
  most(): number | undefined {
    const caps = STORY.flatMap((id) => { const heat = RHYTHM.heat[id]; return heat && this.waits(id) ? [heat.most] : []; });
    return caps.length ? Math.min(...caps) : undefined;
  }
}
