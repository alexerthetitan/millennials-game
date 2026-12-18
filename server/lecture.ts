import { HZ, LECTURE, type Character } from '../shared/constants.ts';
import { sebiTakes, type SebiTake } from '../shared/data/sebi-questions.ts';
import type { LectureView } from '../shared/protocol.ts';

type Stage = LectureView['stage'];

/**
 * One lecture = LECTURE.topics hot takes. Per take the player picks what Sebi would say.
 * Right → short "exact" beat, next take. Wrong → his full take, then De acord / Nu.
 * Agree → next take. Disagree → he grumbles in made-up words (extra time), then next take.
 * Time is the cost: the player stays frozen until the last take is done.
 */
export class Lecture {
  readonly character: Character;
  private readonly takes: SebiTake[];
  private readonly flipped: boolean[];
  private index = 0;
  private stage: Stage = 'coming';
  private ticks = 0;
  private wrong = 0;
  private disagreed = 0;
  private total = 0;

  constructor(character: Character, random: () => number = Math.random, takes: readonly SebiTake[] = sebiTakes) {
    this.character = character;
    const pool = [...takes];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.takes = pool.slice(0, Math.min(LECTURE.topics, pool.length));
    this.flipped = this.takes.map(() => random() < .5);
  }

  get done() { return this.stage === 'done'; }
  get started() { return this.stage !== 'coming'; }
  get stats() { return { wrong: this.wrong, disagreed: this.disagreed }; }

  /** Sebi has reached the player: the first take appears. */
  begin() {
    if (this.stage === 'coming') this.enter('pick');
  }

  private enter(stage: Stage) {
    this.stage = stage;
    this.ticks = 0;
  }

  private next() {
    this.index++;
    this.enter(this.index >= this.takes.length ? 'done' : 'pick');
  }

  /** `choice` is the button index the phone showed: answers 0/1 in `pick`, De acord 0 / Nu 1 in `verdict`. */
  answer(choice: unknown) {
    if (choice !== 0 && choice !== 1) return;
    if (this.stage === 'pick') {
      const sebi = (choice === 1) === this.flipped[this.index];
      if (sebi) this.enter('right');
      else { this.wrong++; this.enter('full'); }
    } else if (this.stage === 'verdict') {
      if (choice === 0) this.next();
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
    else this.next();
  }

  view(): LectureView {
    const take = this.takes[Math.min(this.index, this.takes.length - 1)];
    const answers: [string, string] = this.flipped[this.index]
      ? [take.answerOther, take.answerSebi] : [take.answerSebi, take.answerOther];
    const limit = this.stage === 'pick' ? LECTURE.pickTicks : this.stage === 'full' ? LECTURE.fullTicks
      : this.stage === 'grumble' ? LECTURE.grumbleTicks : this.stage === 'verdict' ? LECTURE.verdictTicks : 0;
    return {
      stage: this.stage, index: this.index, total: this.takes.length, topic: take.topic, take: take.take,
      answers, fullTake: this.stage === 'full' || this.stage === 'verdict' ? take.fullTake : undefined,
      seconds: limit ? Math.max(0, Math.ceil((limit - this.ticks) / HZ)) : undefined,
    };
  }
}
