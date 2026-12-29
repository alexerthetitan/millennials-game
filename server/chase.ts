// M-128: a chase on the server (shared/chases.ts): which part it is in, what the chased player did, and how close he is. The Room says
// what it means that they got away or were caught.
import type { Character } from '../shared/constants.ts';
import { asked, lostIn, SLOW, stretch } from '../shared/slowmo.ts';
import { FRIENDS_TURN } from '../shared/friendplace.ts';
import { CHASE, CHASES, DANGER, dangerOf, STRUGGLE, turnOf, type ChaseAct, type ChaseId, type ChaseScript, type ChaseView, type Danger, type Part, type Stand } from '../shared/chases.ts';

/** What a ring takes from the picture until its press, and after one that is in time. */
const OWN = lostIn([{ at: CHASE.lead, slow: true }], 0, CHASE.lead), BACK = lostIn([{ at: CHASE.lead, said: CHASE.lead, slow: true }], CHASE.lead, CHASE.lead + SLOW.out);

export class Chase {
  readonly kind = 'chase';
  end?: ChaseView['end'];
  closer = 0;
  private part: string;
  private at: number;
  private picked?: { way: 0 | 1; tick: number };
  private marks: NonNullable<ChaseView['marks']> = [];
  private before: NonNullable<ChaseView['marks']> = [];
  private asks: NonNullable<ChaseView['asks']> = [];
  private held = false;
  private slack = 0;
  private lost = 0;
  private gone = 0;
  /** This very tick: it stands still for their phone. */
  private waits = false;
  /** Their phone is gone for good: it plays on as if they held. */
  private alone = false;
  readonly id: ChaseId;
  readonly who: Character;
  private since: number;
  /** The tick the part before this one began. */
  private began = 0;
  stand?: Stand;
  readonly cast?: readonly Character[];
  /** M-197: this part instead of that one, for this time. */
  private readonly bends: Readonly<Record<string, string>>;
  /** M-198: who could help just now; asked once, when he would have them. */
  private readonly helper?: () => Character | undefined;
  private friend?: { who: Character; from: string };
  /** M-200: nobody plays the friend: the button is pressed for them, right on time. */
  private readonly unplayed: (who: Character) => boolean;
  private readonly nth: number;
  private readonly script: ChaseScript;
  private readonly danger: Danger;
  private readonly eased: number;
  private readonly times: number;
  /** `nth`: how many of this one there were before in the game: another list of presses. `returns`: how often they came back from a death
   *  (M-123): then one miss more is forgiven, and a press may be a little further off each time. `times`: how often this one happened to them before: harder. */
  constructor(id: ChaseId, who: Character, now: number, { stand, cast, bends = {}, nth = 0, returns = 0, times = 0, helper, unplayed = () => false, script = CHASES[id], danger = DANGER[id] }: { stand?: Stand; cast?: readonly Character[]; bends?: Readonly<Record<string, string>>; nth?: number; returns?: number; times?: number; helper?: () => Character | undefined; unplayed?: (who: Character) => boolean; script?: ChaseScript; danger?: Danger } = {}) {
    this.bends = bends; this.id = id; this.who = who; this.since = now; this.stand = stand; this.cast = cast; this.nth = nth; this.script = script; this.eased = Math.min(returns, CHASE.eased); this.times = times; this.helper = helper; this.unplayed = unplayed;
    this.danger = dangerOf(id, { eased: this.eased, times }, danger);
    this.at = now;
    // M-199: torn loose often enough.
    const first = id === 'struggle' && times >= STRUGGLE.escapes && script.parts.last ? 'last' : bends[script.first] ?? script.first;
    this.part = first;
    this.enter(first, now);
  }

  private chose?: 0 | 1;
  /** M-198: whose button it is. */
  private get helping() { return !!this.friend && FRIENDS_TURN.has(this.part); }
  private get it(): Part { return this.script.parts[this.part]; }
  /** Ticks the picture has fallen behind since this part began. */
  private late(now: number) { return lostIn([...this.before, ...asked(this.asks), ...this.marks], this.at, now); }
  /** M-130: a part whose ticks are the film's: every ring comes as much later as the picture has fallen behind by then. */
  private retime(now: number) {
    const it = this.it;
    if (it.do !== 'press' || !it.film) return;
    const said = this.marks.filter((mark) => mark.hit !== undefined);
    let lag = lostIn([...this.before, ...said], this.at, Math.max(now, ...said.map((mark) => mark.said! + SLOW.out)));
    it.marks[this.nth % it.marks.length].forEach((t, i) => {
      const mark = this.marks[i];
      if (mark.hit !== undefined) return;
      // (Never a ring that is on the picture already.)
      if (now === this.at || mark.at - CHASE.lead > now) mark.at = Math.round(this.at + t + lag + OWN);
      lag += OWN + BACK;
    });
  }
  private enter(part: string, now: number) {
    this.lost = Math.round((this.lost + this.behind(now)) * 1000) / 1000;
    this.answer(now);
    // (The last one may still be on its way back to full speed.)
    this.asks = this.asks.filter(({ to }) => to! > now - SLOW.out);
    this.part = part;
    this.began = this.at;
    this.at = now;
    if (this.picked) this.chose = this.picked.way;
    this.picked = undefined;
    this.slack = 0;
    const it = this.it;
    // (A ring nobody came to any more is none.)
    this.before = this.marks.filter((mark) => mark.hit !== undefined);
    // M-164: a choice in slow motion: the picture goes on slowly from its first moment to the answer.
    if (it.do === 'choose' && it.slow) this.asks.push({ from: now });
    this.marks = it.do === 'press' ? it.marks[this.nth % it.marks.length].map((t) => ({ at: now + t, ...it.slow ? { slow: true as const } : {} })) : [];
    this.retime(now);
  }

  /** Ticks the picture of this part is behind by now. */
  private behind(now: number) { return lostIn([...this.before, ...this.marks, ...asked(this.asks), ...stretch(this.script.parts[this.part], this.at)], this.at, now); }

  /** They hold, or it is too late: the picture is back at full speed. */
  private answer(now: number) { const last = this.asks.at(-1); if (last && last.to === undefined) last.to = now; }

  /** M-197: whose turn it is: the next button is theirs. */
  get turn(): Character { return turnOf({ id: this.id, who: this.who, friend: this.friend?.who, part: this.part, cast: this.cast, marks: this.marks }, this.it); }
  /** Their phone is gone. */
  letGo() { this.held = false; }
  /** Something the chased player did, by the tick their picture showed. */
  act(what: ChaseAct, now: number, who: Character = this.turn) {
    if (!what || this.end || who !== this.turn) return;
    if (typeof what.hold === 'boolean') { this.held = what.hold; if (this.held) this.answer(now); return; }
    if (what.part !== this.part || !Number.isFinite(what.at)) return;
    const at = Math.max(now - CHASE.late, Math.min(now, what.at)), it = this.it;
    if (it.do === 'choose') {
      // M-190: nobody chooses between words they have not seen yet.
      if (what.at < this.at) return;
      if (!this.picked && (what.pick === 0 || what.pick === 1) && at <= this.at + it.ticks) this.pick(what.pick, now, it.ways[what.pick].costs ?? 0);
      return;
    }
    // The first press after a ring appeared decides it, too early or too late as well, and never the next one; without a ring it is nothing.
    // A ring gone by, not yet decided because a press for it may still be on its way, does not take the press that fits the next one.
    const open = this.marks.filter((m) => m.hit === undefined), fits = (m?: { at: number }) => !!m && Math.abs(at - m.at) <= this.danger.window;
    if (open[1] && !fits(open[0]) && at > open[0].at && fits(open[1])) this.decide(open.shift()!, false, now);
    const mark = open[0];
    if (mark && at >= mark.at - CHASE.lead) this.decide(mark, Math.abs(at - mark.at) <= this.danger.window, now);
  }
  private decide(mark: { at: number; hit?: boolean; said?: number }, hit: boolean, now: number) {
    const it = this.it;
    // (M-197: one that cannot go wrong.)
    if (it.do === 'press' && it.free) hit = true;
    mark.hit = hit;
    const costs = it.do === 'press' ? it.kills ? this.danger.steps : it.costs : undefined;
    // (Where a miss `costs` more, the picture stays slow until the ring would have closed: only then it happens, below.)
    mark.said = !hit && it.do === 'press' && it.costs ? Math.max(now, mark.at) : now;
    if (!hit && !this.helping) this.closer += costs ?? this.danger.miss;
    this.retime(now);
  }
  private pick(way: 0 | 1, now: number, costs: number) {
    this.picked = { way, tick: now };
    this.answer(now);
    this.closer += costs;
  }

  /** Every tick; `there`: their phone is. `open`: it is only silent, its page is still there: a finger that lay on HOLD may lie there yet (M-190).
   *  True once: the scene is over. */
  tick(now: number, there: boolean, open = false) {
    // (One mark after the other: the next may be a player's again.)
    for (let mark; this.unplayed(this.turn); this.decide(mark, true, now)) {
      there = true;
      mark = this.marks.find((m) => m.hit === undefined);
      if (!mark || now < mark.at) break;
    }
    this.waits = !there && this.gone < CHASE.waits;
    this.alone = !there && !this.waits;
    // (Back again: a second more before an open hand counts; they have to find the button first.)
    if (there) { if (this.gone) this.slack = -CHASE.back; this.gone = 0; }
    if (this.waits) {
      // (M-188: once: what they press again while their phone still draws the flat counts.)
      if (!this.gone++ && !open) this.held = false;
      this.at++;
      this.began++;
      this.since++;
      if (this.picked) this.picked.tick++;
      for (const mark of [...this.before, ...this.marks]) { mark.at++; if (mark.said !== undefined) mark.said++; }
      for (const ask of this.asks) { ask.from++; if (ask.to !== undefined) ask.to++; }
      return false;
    }
    const it = this.it, last = !!this.end, late = 'film' in it && it.film ? this.late(now) : 0, t = now - this.at - late, whole = it.do === 'hold' && it.whole ? this.behind(now) : 0, ticks = it.ticks + Math.ceil(whole);
    if (it.do === 'choose') {
      if (!this.picked) {
        if (!there) this.pick((it.ways[0].costs ?? 0) <= (it.ways[1].costs ?? 0) ? 0 : 1, now, 0);
        else if (t > it.ticks + CHASE.late) this.pick(it.silent, now, Math.max(this.danger.silent, it.ways[it.silent].costs ?? 0));
      }
    } else if (it.do === 'press') {
      for (const mark of this.marks) if (mark.hit === undefined) {
        if (!there) { if (now >= mark.at) this.decide(mark, true, now); }
        else if (now > mark.at + this.danger.window + (it.film ? CHASE.lateFilm : CHASE.late)) this.decide(mark, false, now);
      }
    } else if (it.do === 'hold') {
      if (!there || t >= (it.till ?? ticks)) this.answer(now);
      else {
        const last = this.asks.at(-1);
        // (Let go or missed: at full speed first, for as long as it took to get there.)
        if (it.slow && !this.held && (!it.film || t >= it.from - CHASE.lead) && (!last || last.to !== undefined && now >= last.to + 2 * SLOW.out)) this.asks.push({ from: now });
        // (A `whole` one goes by the picture, as its ring does.)
        if (t - whole >= it.from) this.slack = this.held ? 0 : this.slack + 1;
        if (this.slack >= CHASE.slack) { this.slack = 0; this.closer += this.danger.miss; this.answer(now); if (it.missed && this.closer < this.danger.steps) return this.go(it.missed, now); }
      }
    }
    // What is in the air already lands first.
    const air = (mark: { at: number; hit?: boolean }) => it.do === 'press' && !!it.lands && now - late < mark.at - (late ? lostIn([...this.before, ...this.marks], this.at, mark.at) : 0) + (mark.hit && it.clears || it.lands);
    if (this.closer >= this.danger.steps && this.marks.some((mark) => mark.hit === false && air(mark))) return false;
    // (Pressed far too early where it `costs` more: it still happens when the ring would have closed, or he would be on them too soon.)
    if (it.do === 'press' && it.costs && this.marks.some((mark) => mark.hit === false && now < mark.at)) return false;
    if (this.closer >= this.danger.steps && !last && !this.helping) {
      // A choice still parts ways first: they see what they chose.
      if (!this.picked || now >= this.picked.tick + CHASE.cut) this.has(this.part, now);
      return false;
    }
    if (it.do === 'choose') {
      if (this.picked && now >= this.picked.tick + CHASE.cut) return this.go(it.ways[this.picked.way].to, now);
      return false;
    }
    // (Pressed early, the picture is at full speed sooner, and the throw comes later in the film.)
    if (t < (it.do === 'watch' && it.after?.[this.stand?.chose ?? ''] || ticks) || this.marks.some((mark) => mark.hit === undefined || late && air(mark))) return false;
    if (this.helping) {
      if (this.marks.some((mark) => !mark.hit)) { this.has(this.friend!.from, now); return false; }
      this.closer = this.danger.steps - 1;
    }
    // (Once he has them too: a catch may have more than one shot, and ends in `away`.)
    return this.go(it.do === 'press' && it.missed && this.marks.some((mark) => !mark.hit) ? it.missed : it.next, now);
  }
  /** He has them, unless a friend can still do something about it. */
  private has(part: string, now: number) {
    const saves = this.friend ? undefined : this.script.rescue?.[part], who = saves && this.helper?.();
    if (saves && who) { this.friend = { who, from: part }; this.held = false; this.gone = 0; this.enter(saves, now); return; }
    this.enter(this.script.caughtIn?.[part] ?? this.script.caught, now);
    this.end = { tick: now, won: false };
  }
  private go(to: string, now: number) {
    to = this.bends[to] ?? to;
    if (to === 'away') { this.end ??= { tick: now, won: true }; return true; }
    const last = this.part === 'last' && to === this.script.caught;
    this.enter(to, now);
    if (last) this.end = { tick: now, won: false };
    return false;
  }
  get dead() { return !!this.end && !this.end.won && this.danger.kills; }

  view(): ChaseView {
    return { kind: 'chase', id: this.id, who: this.who, since: this.since, part: this.part, at: this.at, closer: this.closer, ...(this.stand ? { stand: this.stand } : {}), ...(this.cast ? { cast: this.cast } : {}), ...(this.friend ? { friend: this.friend.who } : {}),
      ...(this.picked ? { picked: this.picked.way } : {}), ...(this.chose === undefined ? {} : { chose: this.chose }), ...(this.marks.length ? { marks: this.marks.map((mark) => ({ ...mark })) } : {}),
      ...(this.before.length ? { before: this.before.map((mark) => ({ ...mark })), began: this.began } : {}),
      ...(this.asks.length ? { asks: this.asks.map((ask) => ({ ...ask })) } : {}),
      ...(this.lost ? { lost: this.lost } : {}), ...(this.eased ? { eased: this.eased } : {}), ...(this.times ? { times: this.times } : {}), ...(this.held || this.alone ? { held: true as const } : {}), ...(this.waits ? { waits: true as const } : {}), ...(this.end ? { end: this.end } : {}) };
  }
}
