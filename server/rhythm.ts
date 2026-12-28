// M-180: what the story's chases have come to in this game (shared/rhythm.ts says which there are). The Room asks it whether a step still
// waits for its chase, whom it is for, and whether the quiet after the last one is over.
import type { Character } from '../shared/constants.ts';
import { RHYTHM, STORY, type StoryChase } from '../shared/rhythm.ts';

interface Had { who: Character; /** How many deaths there had been when it began: a death in it is this one of the list (deaths.ts). */ death: number; died?: true }

export class Rhythm {
  private readonly plays: readonly StoryChase[];
  private readonly had = new Map<StoryChase, Had>();
  /** Not to be had in this flat (a piece of furniture that is not there): passed over. */
  private readonly skipped = new Set<StoryChase>();
  private times = new Map<Character, number>();
  private last?: StoryChase;
  private ended = -Infinity;
  /** The step of the red door has come: he has switched the thermostat off. */
  off = false;
  /** Ticks he has waited for his room to be empty. */
  watched = 0;
  /** Who tried the locked red door, and when. */
  tried?: { who: Character; tick: number };
  constructor(plays: readonly StoryChase[] = RHYTHM.plays) { this.plays = plays; }

  /** Its step sets it off: it is played in this game and has not been. */
  waits(id: StoryChase) { return this.plays.includes(id) && !this.had.has(id) && !this.skipped.has(id); }
  skip(id: StoryChase) { this.skipped.add(id); }

  began(id: string, who: Character, death: number) {
    const chase = STORY.find((one) => one === id);
    if (!chase) return;
    this.had.set(chase, { who, death });
    this.times.set(who, (this.times.get(who) ?? 0) + 1);
    this.last = chase;
  }
  over(id: string, now: number, died: boolean) {
    const had = this.had.get(id as StoryChase);
    if (!had) return;
    this.ended = now;
    if (died) had.died = true;
  }
  /** Since when he is wanted at home, before the key is there. */
  called?: number;
  /** The minute after the last one is over. */
  quiet(now: number) { return now - this.ended >= RHYTHM.quietTicks; }

  /** On from before the `n`th death: whoever died in a chase from there on meets it again; one that was got through has been. */
  back(n: number) {
    for (const [id, { who, death, died }] of this.had) if (died && death >= n) { this.had.delete(id); this.times.set(who, this.times.get(who)! - 1); if (this.last === id) this.last = undefined; }
    this.ended = -Infinity;
    this.tried = this.called = undefined;
  }

  /** Never twice running: `doer`, unless they had the last one and somebody else can; then the first of `others` (the nearest first). */
  whom(doer: Character, others: readonly Character[]) {
    const had = this.last && this.had.get(this.last)?.who;
    return doer === had ? others.find((who) => who !== doer) ?? doer : doer;
  }
  /** Whoever had the fewest, and not the last one if it can be helped; among equals the first of `who`. */
  fewest(who: readonly Character[]): Character | undefined {
    const had = this.last && this.had.get(this.last)?.who, count = (c: Character) => (this.times.get(c) ?? 0) + (c === had ? .5 : 0);
    return [...who].sort((a, b) => count(a) - count(b))[0];
  }

  /** Before 16 °C: no warmer than this until the scene was there. */
  most(): number | undefined {
    const caps = STORY.flatMap((id) => { const heat = RHYTHM.heat[id]; return heat && this.waits(id) ? [heat.most] : []; });
    return caps.length ? Math.min(...caps) : undefined;
  }
}
