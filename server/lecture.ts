import { HZ, LECTURE, type Character } from '../shared/constants.ts';
import { sebiTakes, type SebiTake } from '../shared/data/sebi-questions.ts';
import type { LectureView } from '../shared/protocol.ts';

type Stage = LectureView['stage'];
/** How a lecture ended. `sitcom`: before 16 °C, nothing but lost time. After 16 °C the answers decide. */
export type Outcome = 'sitcom' | 'survive' | 'escape' | 'chance' | 'ghost';

/** The 20 hot takes, shuffled once per run: no take comes up twice until all of them have been used. */
export class TakeDeck {
  private pile: SebiTake[] = [];
  private readonly random: () => number;
  private readonly takes: readonly SebiTake[];
  /** M-046: the last round's takes: under all the others in this round's first pile. */
  private stale: readonly SebiTake[];
  /** Every take drawn so far. */
  readonly used = new Set<SebiTake>();

  constructor(random: () => number = Math.random, takes: readonly SebiTake[] = sebiTakes, stale: Iterable<SebiTake> = []) {
    this.random = random;
    this.takes = takes;
    this.stale = [...stale];
  }

  draw(count: number) {
    const hand: SebiTake[] = [];
    while (hand.length < Math.min(count, this.takes.length)) {
      if (!this.pile.length) {
        // A fresh shuffle, without the takes already in this hand.
        this.pile = this.takes.filter((take) => !hand.includes(take));
        for (let i = this.pile.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [this.pile[i], this.pile[j]] = [this.pile[j], this.pile[i]];
        }
        // Drawn from the end.
        if (this.stale.length) this.pile = [...this.pile.filter((take) => this.stale.includes(take)), ...this.pile.filter((take) => !this.stale.includes(take))];
        this.stale = [];
      }
      const take = this.pile.pop()!;
      this.used.add(take);
      hand.push(take);
    }
    return hand;
  }
}

/**
 * One lecture = LECTURE.topics hot takes, always in the kitchen. Per take the player picks what Sebi would say.
 *
 * Sitcom (before 16 °C): right → short "exact" beat, next take. Wrong → his full take, then De acord / Nu.
 * Agree → next take. Disagree → he grumbles in made-up words (extra time), then next take. Time is the only cost.
 *
 * Midnight (from 16 °C): three quick picks against a short clock, a beat after each, then the result:
 * 3/3 the player survives and Sebi stays stuck talking to them for a while (a distraction for the team),
 * 2/3 they escape, 0–1/3 they are a ghost for the rest of the run
 * (M-034: with `chance`, a solo player's second chance, Sebi lets them go instead).
 */
export class Lecture {
  private static made = 0;
  /** Tells one lecture from the next (the group vote's key, M-028). */
  readonly serial = ++Lecture.made;
  readonly character: Character;
  readonly midnight: boolean;
  private readonly chance: boolean;
  private readonly takes: SebiTake[];
  private readonly flipped: boolean[];
  private index = 0;
  private stage: Stage = 'coming';
  private ticks = 0;
  private wrong = 0;
  private disagreed = 0;
  private total = 0;

  constructor(character: Character, { midnight = false, chance = false, random = Math.random, deck = new TakeDeck(random) }:
    { midnight?: boolean; chance?: boolean; random?: () => number; deck?: TakeDeck } = {}) {
    this.character = character;
    this.midnight = midnight;
    this.chance = chance;
    this.takes = deck.draw(LECTURE.topics);
    this.flipped = this.takes.map(() => random() < .5);
  }

  get done() { return this.stage === 'done'; }
  /** A midnight take was just answered wrong (for Sebi's line). */
  get missed() { return this.stage === 'miss'; }
  get started() { return this.stage !== 'coming'; }
  get stats() { return { wrong: this.wrong, disagreed: this.disagreed }; }
  get score() { return this.takes.length - this.wrong; }
  get outcome(): Outcome {
    if (!this.midnight) return 'sitcom';
    return this.wrong === 0 ? 'survive' : this.wrong === 1 ? 'escape' : this.chance ? 'chance' : 'ghost';
  }
  /** The team's free window after a perfect midnight lecture: Sebi keeps talking to the player. */
  get stuck() { return this.stage === 'stuck'; }

  /** Sebi and the player are in the kitchen: the first take appears, and can be answered. Its clock stands still for
   *  the first `wait` ticks (M-057: he is still speaking). */
  begin(wait = 0) {
    if (this.stage !== 'coming') return;
    this.enter('pick');
    this.ticks = -wait;
  }

  private enter(stage: Stage) {
    this.stage = stage;
    this.ticks = 0;
  }

  private next() {
    this.index++;
    if (this.index < this.takes.length) this.enter('pick');
    else this.enter(this.midnight ? 'result' : 'done');
  }

  /** `choice` is the button index the phone showed: answers 0/1 in `pick`, De acord 0 / Nu 1 in `verdict`. */
  answer(choice: unknown) {
    if (choice !== 0 && choice !== 1) return;
    if (this.stage === 'pick') {
      const sebi = (choice === 1) === this.flipped[this.index];
      if (!sebi) this.wrong++;
      this.enter(sebi ? 'right' : this.midnight ? 'miss' : 'full');
    } else if (this.stage === 'verdict') {
      if (choice === 0) this.next();
      else { this.disagreed++; this.enter('grumble'); }
    }
  }

  tick() {
    this.ticks++;
    const night = LECTURE.midnight;
    if (!this.midnight && this.started && ++this.total >= LECTURE.maxTicks) { this.enter('done'); return; }
    const limit = { coming: Infinity, pick: this.midnight ? night.pickTicks : LECTURE.pickTicks,
      right: this.midnight ? night.beatTicks : LECTURE.rightTicks, miss: night.beatTicks, full: LECTURE.fullTicks,
      verdict: LECTURE.verdictTicks, grumble: LECTURE.grumbleTicks, result: night.resultTicks, stuck: night.stuckTicks,
      done: Infinity }[this.stage];
    if (this.ticks < limit) return;
    // A player who does not answer in time gets the wrong-answer path, or agrees by default.
    if (this.stage === 'pick') { this.wrong++; this.enter(this.midnight ? 'miss' : 'full'); }
    else if (this.stage === 'full') this.enter('verdict');
    else if (this.stage === 'result') this.enter(this.outcome === 'survive' ? 'stuck' : 'done');
    else if (this.stage === 'stuck') this.enter('done');
    else this.next();
  }

  view(): LectureView {
    const take = this.takes[Math.min(this.index, this.takes.length - 1)];
    const answers: [string, string] = this.flipped[Math.min(this.index, this.takes.length - 1)]
      ? [take.answerOther, take.answerSebi] : [take.answerSebi, take.answerOther];
    const night = LECTURE.midnight;
    const limit = this.stage === 'pick' ? this.midnight ? night.pickTicks : LECTURE.pickTicks
      : this.stage === 'full' ? LECTURE.fullTicks : this.stage === 'grumble' ? LECTURE.grumbleTicks
      : this.stage === 'verdict' ? LECTURE.verdictTicks : this.stage === 'stuck' ? night.stuckTicks : 0;
    return {
      stage: this.stage, index: Math.min(this.index, this.takes.length - 1), total: this.takes.length,
      topic: take.topic, take: take.take, answers, midnight: this.midnight,
      fullTake: this.stage === 'full' || this.stage === 'verdict' ? take.fullTake : undefined,
      seconds: limit ? Math.max(0, Math.ceil((limit - Math.max(0, this.ticks)) / HZ)) : undefined,
      ...(this.midnight ? { score: this.right(),
        outcome: this.stage === 'result' || this.stage === 'stuck' ? this.outcome : undefined } : {}),
    };
  }

  /** Right answers so far. */
  private right() {
    const answered = this.stage === 'pick' || this.stage === 'coming' ? this.index : Math.min(this.takes.length, this.index + 1);
    return answered - this.wrong;
  }
}
