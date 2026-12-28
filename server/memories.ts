// M-161: what they chose early and what comes back of it after 16 °C. The game never says so: no text, no icon. This keeps what was chosen
// and which of it has come back; Sebi (sebi.ts) asks it on his visits, the Room tells it and asks it the rest.
import type { Character } from '../shared/constants.ts';
import { HZ } from '../shared/constants.ts';
import { CHASES, type ChaseScript, type ChaseView } from '../shared/chases.ts';

/** `spot`: BED / CURTAIN, where he looks first. `person`: the one the vote named, whom he goes for first. `blanket`: COVER IT, theirs lies over the
 *  one in the red room. `echo`: SING / LIGHTS OFF, their song or only a breath behind the red door. */
export type Memory = 'spot' | 'person' | 'blanket' | 'echo';
/** Each can be switched off alone. */
export const REMEMBERS: Readonly<Record<Memory, boolean>> = { spot: true, person: true, blanket: true, echo: true };
/** Nobody hunts them and nothing happens for so long, and somebody stands in the hall within so many metres of the red door. */
export const ECHO = { afterTicks: 4 * HZ, apartTicks: 20 * HZ, near: 6 } as const;

/** The chases whose choice is remembered. (`bill` and `bath` are act 1's, M-130: they tell it by themselves once they are in the game.) */
const ASKED = ['redDoor', 'bill', 'bath'];
const SPOTS: Readonly<Record<string, string>> = { bed: 'sebiBed', curtain: 'sebiCurtain' };

export interface Kept { words: [string, string][]; named?: Character; used: Memory[] }

export class Memories {
  private readonly on: Readonly<Record<Memory, boolean>>;
  private words = new Map<string, string>();
  private name?: Character;
  private used = new Set<Memory>();
  private quietSince?: number;
  /** What was heard behind the red door, and when. */
  echo?: { what: 'song' | 'breath'; tick: number };
  constructor(on = REMEMBERS) { this.on = on; }

  /** A chase is over: the way they took in it. (No answer in time counts as the way it then went.) */
  after(it: Pick<ChaseView, 'id' | 'chose'>) {
    if (it.chose === undefined || !ASKED.includes(it.id)) return;
    const script = (CHASES as Record<string, ChaseScript>)[it.id], part = Object.values(script.parts).find((p) => p.do === 'choose');
    if (part?.do === 'choose') this.chose(it.id, part.ways[it.chose].word);
  }
  chose(chase: string, word: string) { this.words.set(chase, word); }
  /** The vote named somebody. */
  named(who: Character) { this.name = who; }

  private waits(what: Memory) { return this.on[what] && !this.used.has(what); }
  get spot() { return this.waits('spot') ? SPOTS[this.words.get('redDoor') ?? ''] : undefined; }
  get person() { return this.waits('person') ? this.name : undefined; }
  /** It has come back: once each. */
  use(what: Memory) { this.used.add(what); }
  /** Theirs lies in the red room, as long as the story lasts. */
  get covered() { return this.on.blanket && this.words.get('bill') === 'blanket'; }

  /** Every tick; `quiet`: he is out, nobody is in the red room and somebody is near its door. True once: it is heard now. */
  listens(now: number, quiet: boolean) {
    const word = this.words.get('bath');
    if (!word || !this.waits('echo')) return false;
    if (!quiet) { this.quietSince = undefined; return false; }
    this.quietSince ??= now;
    if (now - this.quietSince < ECHO.afterTicks) return false;
    this.use('echo');
    this.echo = { what: word === 'sing' ? 'song' : 'breath', tick: now };
    return true;
  }

  /** For a checkpoint, and back to it. `fresh`: to the power cut, before any of it came back. */
  keep(): Kept { return { words: [...this.words], named: this.name, used: [...this.used] }; }
  back({ words, named, used }: Kept, fresh: boolean) {
    this.words = new Map(words);
    this.name = named;
    this.used = new Set(fresh ? [] : used);
    this.quietSince = undefined;
  }
}
