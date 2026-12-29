import { HZ, LECTURE, type Character } from '../shared/constants.ts';
import { sebiTakes, type SebiTake } from '../shared/data/sebi-questions.ts';
import type { LectureView } from '../shared/protocol.ts';

type Stage = LectureView['stage'];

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
 * One lecture = LECTURE.topics hot takes, always in the kitchen, before 16 °C only (from then on: server/lockup.ts). Per take the
 * player picks what Sebi would say. Right → short "exact" beat, next take. Wrong → his full take, then De acord / Nu.
 * Agree → that was it. Disagree → he grumbles in made-up words (extra time) first. Time is the only cost, and what the others gain
 * (M-089: right answers keep him busy).
 */
export class Lecture {
  private static made = 0;
  /** Tells one lecture from the next (the group vote's key, M-028). */
  readonly serial = ++Lecture.made;
  readonly character: Character;
  private readonly takes: SebiTake[];
  private readonly flipped: boolean[];
  private index = 0;
  private stage: Stage = 'coming';
  private ticks = 0;
  private wrong = 0;
  private disagreed = 0;
  private total = 0;

  constructor(character: Character, { random = Math.random, deck = new TakeDeck(random) }: { random?: () => number; deck?: TakeDeck } = {}) {
    this.character = character;
    this.takes = deck.draw(LECTURE.topics);
    this.flipped = this.takes.map(() => random() < .5);
  }

  get done() { return this.stage === 'done'; }
  get started() { return this.stage !== 'coming'; }
  get stats() { return { wrong: this.wrong, disagreed: this.disagreed }; }

  /** Sebi and the player are in the kitchen: the first take appears, and can be answered. */
  begin() { if (this.stage === 'coming') this.enter('pick'); }

  private enter(stage: Stage) {
    this.stage = stage;
    this.ticks = 0;
  }

  private next() {
    this.index++;
    if (this.index < this.takes.length) this.enter('pick');
    else this.enter('done');
  }

  /** `choice` is the button index the phone showed: answers 0/1 in `pick`, De acord 0 / Nu 1 in `verdict`. */
  answer(choice: unknown) {
    if (choice !== 0 && choice !== 1) return;
    if (this.stage === 'pick') {
      const sebi = (choice === 1) === this.flipped[this.index];
      if (!sebi) this.wrong++;
      this.enter(sebi ? 'right' : 'full');
    } else if (this.stage === 'verdict') {
      if (choice === 0) this.enter('done');
      else { this.disagreed++; this.enter('grumble'); }
    }
  }

  tick() {
    this.ticks++;
    if (this.started && ++this.total >= LECTURE.maxTicks) { this.enter('done'); return; }
    const limit = { coming: Infinity, pick: LECTURE.pickTicks, right: LECTURE.rightTicks, full: LECTURE.fullTicks,
      verdict: LECTURE.verdictTicks, grumble: LECTURE.grumbleTicks, done: Infinity }[this.stage];
    if (this.ticks < limit) return;
    // A player who does not answer in time gets the wrong-answer path, or agrees by default.
    if (this.stage === 'pick') { this.wrong++; this.enter('full'); }
    else if (this.stage === 'full') this.enter('verdict');
    else if (this.stage === 'right') this.next();
    else this.enter('done');
  }

  view(): LectureView {
    const take = this.takes[Math.min(this.index, this.takes.length - 1)];
    const answers: [string, string] = this.flipped[Math.min(this.index, this.takes.length - 1)]
      ? [take.answerOther, take.answerSebi] : [take.answerSebi, take.answerOther];
    const limit = this.stage === 'pick' ? LECTURE.pickTicks
      : this.stage === 'full' ? LECTURE.fullTicks : this.stage === 'grumble' ? LECTURE.grumbleTicks
      : this.stage === 'verdict' ? LECTURE.verdictTicks : 0;
    // M-196: never more than the lecture has left.
    const left = limit && Math.min(limit - this.ticks, LECTURE.maxTicks - this.total);
    return {
      stage: this.stage, index: Math.min(this.index, this.takes.length - 1), total: this.takes.length,
      topic: take.topic, take: take.take, answers,
      fullTake: this.stage === 'full' || this.stage === 'verdict' ? take.fullTake : undefined,
      seconds: left !== undefined && limit ? Math.max(0, Math.ceil(left / HZ)) : undefined,
    };
  }
}
