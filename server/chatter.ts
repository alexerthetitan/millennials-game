// M-085: what the four players say aloud. The server picks, so every screen plays the same line. Seldom, never over Sebi, and
// Sebi does not hear it. A line that cannot be said now is dropped, with one exception: at a chase, an ear pull and the like Sebi
// himself speaks first, every time, so those wait a few seconds for the end of his sentence (`until`), as long as it still goes on.
import { CHATTER, type Character } from '../shared/constants.ts';
import type { Point } from '../shared/level/apartment.ts';
import { earshot, nextTo, placeAt, type Place } from '../shared/level/earshot.ts';
import { sees } from '../shared/level/sight.ts';
import { PLAYER_LINES, type Moment } from '../shared/player-lines.ts';
import type { ChatLine } from '../shared/protocol.ts';

export interface Speaker extends Point {
  who: Character;
  yaw: number;
  connected: boolean;
  hidden: boolean;
  held?: 'slap' | 'ear' | 'lecture';
  /** M-140: they cry out as the hand has their ear. */
  atOnce?: boolean;
  /** Reading a page, or anything else they would not talk over. */
  busy: boolean;
}
export interface ChatStage {
  now: number;
  act: number;
  temperature: number;
  heating: boolean;
  closed: readonly string[];
  /** Everybody still in the round, with or without a phone that answers. */
  living: readonly Speaker[];
  /** Undefined: he is not on this floor. */
  sebi?: Point & { hunting: boolean; easy: boolean; chasing?: Character; heading?: string };
  /** He speaks, or is about to. */
  talking: boolean;
  /** Nobody says anything: the lift, a scare building up, his stare at 16 °C. */
  hush: boolean;
  /** M-129: the washing machine's film: nobody begins to say anything, only an ear pull still makes them cry out. */
  quiet?: boolean;
}
interface Due { moment: Moment; from: number; until: number; who?: Character; near?: Point; except?: Character; still?: 'ear' | 'chase' }
interface Said { id: string; n: number; tick: number; by: Character; until: number }
interface Pair { key: string; place: Place; since: number }
/** An exchange under way: its answer, and when it is due. */
interface Reply { pair: Pair; id: string; by: Character; at: number }

const IDS = Object.keys(PLAYER_LINES);
/** The exchanges of a pair, by first line; the third of each is the whispered one, for 16 °C and up. */
export const EXCHANGES = IDS.filter((id) => /^D\d+a/.test(id)).map((a) => {
  const b = IDS.find((id) => id.startsWith(a.slice(0, 3) + 'b'))!;
  return { a, b, pair: [PLAYER_LINES[a].who, PLAYER_LINES[b].who].sort().join(), whisper: Number(a.slice(1, 3)) % 3 === 0 };
});
/** These may come right after somebody else's line. */
const AT_ONCE: readonly Moment[] = ['scared', 'ear', 'T3'];

export class Chatter {
  private lines: Said[] = [];
  private n = 0;
  private due: Due[] = [];
  private used = new Map<string, number>();
  private last = new Map<Character, number>();
  private lastAny = -Infinity;
  private rested = new Map<string, number>();
  private pairs = new Map<string, Pair>();
  private talked = new Set<string>();
  private reply?: Reply;
  /** What each player was doing a tick ago. */
  private stood = new Map<Character, Point & { since: number; told: boolean }>();
  private saw = new Map<Character, number>();
  private ears = new Set<Character>();
  private chased?: Character;
  private headed?: string;
  /** Everything said this round (tests, sims). */
  readonly log: { id: string; by: Character; tick: number; cut?: true }[] = [];
  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }

  /** Something happened that somebody may have a word on. `after`, `wait`: ticks until it may be said, and for how long. */
  note(moment: Moment, now: number, { after = 0, wait = 0, ...who }: { after?: number; wait?: number } & Pick<Due, 'who' | 'near' | 'except' | 'still'> = {}) {
    this.due.push({ moment, from: now + after, until: now + after + wait, ...who });
  }

  /** Who is saying something. */
  get speakers() { return this.lines.map((line) => line.by); }
  /** M-140: the tick of the last cry over whatever Sebi was saying. */
  cried = -Infinity;
  /** M-095: whatever anybody was saying, or about to, is over. */
  hush() { this.lines = []; this.due = []; }

  view(): ChatLine[] | undefined {
    return this.lines.length ? this.lines.map(({ id, n, tick, by }) => ({ id, n, tick, by })) : undefined;
  }

  tick(stage: ChatStage) {
    const { now } = stage;
    // Cut off: Sebi speaks, whoever was speaking is out of the round, or has just hidden (M-074).
    this.lines = this.lines.filter((line) => {
      if (now >= line.until) return false;
      if (!stage.talking && !stage.hush && stage.living.some((p) => p.who === line.by && p.connected && !p.hidden)) return true;
      const entry = this.log.findLast((one) => one.id === line.id);
      if (entry) entry.cut = true;
      return false;
    });
    this.watch(stage);
    this.exchanges(stage);
    this.due = this.due.filter((due) => {
      if (now < due.from) return true;
      if (now > due.until || !this.goesOn(due, stage)) return false;
      const cry = due.moment === 'ear' && stage.living.some((p) => p.who === due.who && p.atOnce);
      if (stage.talking && !cry || stage.hush || stage.quiet && due.moment !== 'ear') return now < due.until;
      this.speak(due, stage);
      return false;
    });
  }

  private goesOn({ still, who }: Due, { living, sebi }: ChatStage) {
    if (still === 'ear') return living.some((p) => p.who === who && p.held === 'ear');
    return still !== 'chase' || !!sebi?.chasing;
  }

  /** The moments that are read off the round itself. */
  private watch(stage: ChatStage) {
    const { now, act, living, sebi } = stage;
    const danger = !!sebi && (sebi.hunting || act === 3);
    for (const p of living) {
      const before = this.stood.get(p.who);
      const moved = !before || Math.hypot(p.x - before.x, p.z - before.z) > .05;
      const stood = moved ? { x: p.x, z: p.z, since: now, told: false } : before;
      this.stood.set(p.who, stood);
      if (!stood.told && now - stood.since >= CHATTER.stillTicks && stage.temperature < CHATTER.coldBelow && !danger && this.free(p) && !p.held) {
        stood.told = true;
        this.note('cold', now, { who: p.who });
      }
      // He turns up right in front of them, not seen for a while.
      if (sebi && sees(p, sebi, stage.closed, [], CHATTER.sight)) {
        const gone = now - (this.saw.get(p.who) ?? -Infinity);
        this.saw.set(p.who, now);
        if (danger && gone > CHATTER.unseenTicks && !p.held && !p.hidden && Math.hypot(p.x - sebi.x, p.z - sebi.z) < CHATTER.close) this.note('scared', now, { who: p.who, wait: CHATTER.waitTicks });
        // In the hall, seen from a room by somebody he is not after.
        if (danger && placeAt(sebi) === 'hall' && placeAt(p) !== 'hall' && sebi.chasing !== p.who && !this.resting('T5', now) && !this.due.some((d) => d.moment === 'T5')) this.note('T5', now, { who: p.who });
      }
      if (p.held === 'ear' && !this.ears.has(p.who)) this.note('ear', now, { who: p.who, after: p.atOnce ? CHATTER.grabTicks : CHATTER.earTicks, wait: CHATTER.waitTicks, still: 'ear' });
      if (p.held === 'ear') this.ears.add(p.who); else if (!p.held) this.ears.delete(p.who);
    }
    if (sebi?.chasing && sebi.chasing !== this.chased) this.note('T3', now, { near: living.find((p) => p.who === sebi.chasing), except: sebi.chasing, wait: CHATTER.waitTicks, still: 'chase' });
    this.chased = sebi?.chasing;
    // The room he heads for in a hunt: its phones hear the chase music already (M-026).
    if (sebi?.heading && sebi.heading !== this.headed && placeAt(sebi) !== sebi.heading) {
      const there = living.find((p) => placeAt(p) === sebi.heading);
      if (there) this.note('T1', now, { near: there, wait: CHATTER.waitTicks });
    }
    this.headed = sebi?.heading;
  }

  /** Up and about, with a phone in the hand. */
  private free(p: Speaker) { return p.connected && !p.hidden && !p.busy; }
  private resting(moment: string, now: number) { return now < (this.rested.get(moment) ?? -Infinity); }
  private rests(moment: Moment, who: Character) { return moment === 'cold' || moment === 'scared' ? moment + who : moment; }

  private speak({ moment, who, near, except }: Due, stage: ChatStage) {
    const { now, living } = stage;
    const shared = moment[0] === 'T';
    // Nobody warns an empty flat.
    if (shared && living.length < 2) return;
    const able = living.filter((p) => (!who || p.who === who) && p.who !== except && this.free(p) && (!p.held || moment === 'ear' && p.held === 'ear')
      && (!near || earshot(p, near) && Math.hypot(p.x - near.x, p.z - near.z) <= CHATTER.near)
      && !this.resting(this.rests(moment, p.who), now) && this.may(p, moment, now, living));
    const by = able[Math.floor(this.random() * able.length)];
    if (!by) return;
    const all = IDS.filter((id) => PLAYER_LINES[id].who === by.who && PLAYER_LINES[id].moment === moment && this.count(id) < CHATTER.repeats);
    const least = Math.min(...all.map((id) => this.count(id))), fresh = all.filter((id) => this.count(id) === least);
    if (!fresh.length) return;
    // Whoever was speaking in that room breaks off.
    if (moment === 'ear' && by.atOnce) this.cried = now;
    if (moment === 'ear' && by.atOnce) this.lines = this.lines.filter((line) => {
      const other = living.find((q) => q.who === line.by);
      if (!other || placeAt(other) !== placeAt(by)) return true;
      const entry = this.log.findLast((one) => one.id === line.id);
      if (entry) entry.cut = true;
      return false;
    });
    this.say(fresh[Math.floor(this.random() * fresh.length)], now);
    this.rested.set(this.rests(moment, by.who), now + CHATTER.rest[moment]);
  }
  private spoken(who: Character) { return this.log.filter((line) => line.by === who).length; }
  private count(id: string) { return this.used.get(id) ?? 0; }

  /** The budget. */
  private may(p: Speaker, moment: Moment | 'talk', now: number, living: readonly Speaker[]) {
    if (this.spoken(p.who) >= CHATTER.most) return false;
    // M-140: a cry waits for nobody: not for what they said before it, nor for a friend's sentence.
    if (moment === 'ear' && p.atOnce) return true;
    if (now < (this.last.get(p.who) ?? -Infinity) + CHATTER.ownGap) return false;
    if (!(AT_ONCE as readonly string[]).includes(moment) && now < this.lastAny + CHATTER.anyGap) return false;
    return !this.lines.some((line) => { const other = living.find((q) => q.who === line.by); return other && placeAt(other) === placeAt(p); });
  }

  /** The gaps count from the end of a line. */
  private say(id: string, now: number) {
    const { who: by, seconds } = PLAYER_LINES[id], until = now + Math.ceil(seconds * CHATTER.hz);
    this.lines.push({ id, n: ++this.n, tick: now, by, until });
    this.used.set(id, this.count(id) + 1);
    this.last.set(by, until);
    this.lastAny = Math.max(this.lastAny, until);
    this.log.push({ id, by, tick: now });
  }

  /** Two alone in a room, for a while, and all is calm: one says something, the other answers. */
  private exchanges(stage: ChatStage) {
    const { now, living, sebi } = stage, rooms = new Map<Place, Speaker[]>();
    if (!stage.hush && !stage.quiet && (!sebi || sebi.easy)) for (const p of living) rooms.set(placeAt(p), [...rooms.get(placeAt(p)) ?? [], p]);
    const current = new Map<string, Pair>();
    for (const [place, people] of rooms) {
      if (people.length !== 2 || place === 'red' || place === 'landing' || !people.every((p) => this.free(p) && !p.held) || sebi && nextTo(placeAt(sebi), place)) continue;
      const key = people.map((p) => p.who).sort().join(), before = this.pairs.get(key);
      current.set(key, before?.place === place ? before : { key, place, since: now });
    }
    this.pairs = current;
    const { reply } = this;
    if (reply) {
      // The same two, there without a break since before the first line.
      if (current.get(reply.pair.key) !== reply.pair || stage.talking) this.reply = undefined;
      else if (now >= reply.at) { this.reply = undefined; this.say(reply.id, now); }
      return;
    }
    if (stage.talking) return;
    for (const pair of current.values()) {
      if (this.talked.has(pair.key) || now - pair.since < CHATTER.pairTicks) continue;
      if (!living.filter((p) => pair.key.split(',').includes(p.who)).every((p) => this.may(p, 'talk', now, living))) continue;
      const fit = EXCHANGES.filter((e) => e.pair === pair.key && e.whisper === (stage.act === 3)
        // Who turned the heating off: not while it is on.
        && !(e.a.startsWith('D10') && stage.heating));
      const talk = fit[Math.floor(this.random() * fit.length)];
      if (!talk) continue;
      this.talked.add(pair.key);
      this.say(talk.a, now);
      this.reply = { pair, id: talk.b, by: PLAYER_LINES[talk.b].who, at: now + Math.round((PLAYER_LINES[talk.a].seconds + CHATTER.answer) * CHATTER.hz) };
      return;
    }
  }

  /** The end of the round: one of them has the last word. The living first. */
  outro(won: boolean, able: readonly { who: Character; ghost: boolean }[]) {
    this.lines = [];
    const first = able.filter((p) => !p.ghost), list = first.length ? first : able;
    const by = list[Math.floor(this.random() * list.length)]?.who;
    return by && IDS.find((id) => PLAYER_LINES[id].who === by && PLAYER_LINES[id].moment === (won ? 'win' : 'loss'));
  }
}
