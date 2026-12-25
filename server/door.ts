// M-115b: the door at the end on the server (shared/door.ts): the bar, the blows by their script, and whom he hears in the quiet. The Room
// says what it means.
import { CHASE } from '../shared/chases.ts';
import { HZ, type Character } from '../shared/constants.ts';
import { DOOR, DOOR_REST, SCRIPTS, type DoorStep, type DoorView } from '../shared/door.ts';
import { MOMENT, type MomentView } from '../shared/moment.ts';

export class Door {
  readonly kind = 'door';
  bar: number = DOOR.start;
  end?: MomentView['end'];
  readonly since: number;
  readonly who: Character[];
  private readonly his: number;
  private readonly blows: DoorView['blows'] = [];
  private readonly quiet: DoorView['quiet'] = [];
  private heard?: DoorView['heard'];
  private readonly steps: DoorStep[];
  /** The step that comes, and its tick. */
  private step = 0;
  private due = 0;
  private readonly hands = new Map<Character, { left: number; at: number }>();
  /** `lost`: how often they have lost it before. */
  constructor(who: Character[], since: number, lost = 0) {
    this.who = who;
    this.since = since;
    this.his = 1 - DOOR.easier * Math.min(DOOR.steps, lost);
    this.steps = [...SCRIPTS[lost % SCRIPTS.length]];
    this.due = since + this.lead();
  }
  private lead() { const it = this.steps[this.step]; return !it ? DOOR_REST : 'blow' in it ? it.after : 0; }
  private get listens() { const it = this.quiet.at(-1); return it && it.to === undefined ? it : undefined; }

  /** `at`: the tick their picture showed, as for a press of a chase. `moved`: no tap, the phone or the mouse. */
  tap(who: Character, now: number, at = now, moved = false) {
    if (this.end) return;
    const seen = Number.isFinite(at) ? Math.max(now - CHASE.late, Math.min(now, at)) : now, quiet = this.listens;
    if (quiet) { if (seen >= quiet.from + DOOR.graceTicks) this.hear(who, now); return; }
    if (moved) return;
    // Sent while it was still quiet in their picture, and he has just struck: neither heard nor counted.
    const last = this.quiet.at(-1);
    if (last && seen >= last.from && seen < last.to!) return;
    let hand = this.hands.get(who);
    if (!hand) this.hands.set(who, hand = { left: MOMENT.burst, at: now });
    hand.left = Math.min(MOMENT.burst, hand.left + (now - hand.at) * MOMENT.most / HZ);
    hand.at = now;
    if (hand.left < 1) return;
    hand.left--;
    const holding = [...this.hands.values()].filter((h) => now - h.at <= MOMENT.idleTicks).length;
    this.bar = Math.min(1, this.bar + DOOR.tap / holding);
  }
  private hear(who: Character, now: number) {
    this.heard = { who, tick: now };
    this.listens!.to = now;
    this.bar -= DOOR.heardCosts * this.his;
    // Before the blow the quiet would have ended with: being heard is never a way to be done sooner and cheaper.
    this.step++;
    const next = this.steps[this.step];
    this.steps.splice(this.step, 0, { blow: DOOR.heard, after: DOOR.heardTicks });
    if (next && 'blow' in next) this.steps[this.step + 1] = { blow: next.blow, after: DOOR.heardNext };
    this.due = now + DOOR.heardTicks;
  }

  /** Every tick; true once: it has just been decided. */
  tick(now: number) {
    if (this.end) return false;
    if (!this.listens) this.bar -= DOOR.pull * this.his / HZ;
    while (now >= this.due) {
      const it = this.steps[this.step];
      if (!it) return this.decide(true, now);
      if ('blow' in it) {
        this.blows.push({ tick: now, hard: it.blow });
        this.bar -= DOOR.blow * it.blow * this.his;
      } else if (!this.listens) {
        this.quiet.push({ from: now });
        this.due = now + it.quiet;
        break;
      } else this.listens.to = now;
      this.step++;
      this.due = now + this.lead();
    }
    if (this.bar > 0) return false;
    // He comes through.
    const last = this.blows.at(-1);
    if (last && now - last.tick < HZ / 2) last.hard = Math.max(last.hard, DOOR.through); else this.blows.push({ tick: now, hard: DOOR.through });
    return this.decide(false, now);
  }
  private decide(won: boolean, now: number) {
    this.bar = Math.max(0, this.bar);
    if (this.listens) this.listens.to = now;
    this.end = { tick: now, won };
    return true;
  }
  over(now: number) { return !!this.end && now >= this.end.tick + (this.end.won ? DOOR.wonTicks : DOOR.lostTicks); }

  view(): MomentView {
    return { kind: this.kind, since: this.since, bar: Math.round(this.bar * 100) / 100, ...(this.end ? { end: this.end } : {}),
      door: { who: [...this.who], blows: this.blows.map((it) => ({ ...it })), quiet: this.quiet.map((it) => ({ ...it })), ...(this.heard ? { heard: this.heard } : {}) } };
  }
}
