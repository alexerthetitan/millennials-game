import { LOCKUP, type Character } from '../shared/constants.ts';
import type { LockupView } from '../shared/protocol.ts';

/** One player's record of the round. `locks`: how often he locked them in; `light`: their one light has gone (used, or not needed);
 *  `aim`: ticks it has been on him; `dark`: their torch is dead until this tick, for `deadTicks`. */
interface Cell { locks: number; state?: 'in' | 'out'; light?: true; aim: number; dark?: number }

/** M-055: Baia 2, locked: who is in there, who is out and not free yet, and how far its door gives. Sebi (server/sebi.ts) says
 *  when it shuts and opens; the Room counts what the players push. */
export class Lockup {
  private cells = new Map<Character, Cell>();
  /** Locked: only he opens it, or force. */
  shut = false;
  since = 0;
  /** He is back in at this tick. */
  until = 0;
  force = 0;
  bang?: number;
  /** M-093: it gave way at this tick, and he has not run from it yet. */
  gave?: number;
  cut?: number;
  /** The last one got away, or out of the game, at this tick. */
  over = -Infinity;
  private pushed = 0;

  private cell(who: Character) {
    let cell = this.cells.get(who);
    if (!cell) this.cells.set(who, cell = { locks: 0, aim: 0 });
    return cell;
  }
  private list(state: 'in' | 'out') { return [...this.cells].filter(([, cell]) => cell.state === state).map(([who]) => who); }
  get inside() { return this.list('in'); }
  get out() { return this.list('out'); }
  get active() { return [...this.cells.values()].some((cell) => cell.state); }
  state(who: Character) { return this.cells.get(who)?.state; }
  locks(who: Character) { return this.cells.get(who)?.locks ?? 0; }

  /** Caught now, they become a ghost: not free yet, or locked in too often already. */
  doomed(who: Character) { return this.state(who) === 'out' || this.locks(who) >= LOCKUP.most; }

  /** M-104: he can have them so many times, the last one included (doomed() above). Alone one is forgiven (`chance`: not yet). */
  lives(who: Character, solo: boolean, chance: boolean) {
    const spare = chance ? 1 : 0, left = Math.max(1, LOCKUP.most + 1 - this.locks(who)) + spare;
    return { now: this.state(who) ? 1 + spare : left, left, of: LOCKUP.most + 1 + (solo ? 1 : 0) };
  }

  /** He shuts the door on `inside`. `who` he brought (undefined: the same ones once more, the door as they left it). Whoever was
   *  still out is free: he has somebody else now. Returns them. */
  close(inside: readonly Character[], who: Character | undefined, now: number, limit: number) {
    // M-093: brought to a door that still holds somebody: what they pushed so far counts on.
    const held = this.inside.some((c) => inside.includes(c));
    const free = this.out.filter((c) => !inside.includes(c));
    this.release(free, now);
    // Slipped out past him while he put somebody else in.
    for (const c of this.inside) if (!inside.includes(c)) this.cell(c).state = 'out';
    for (const c of inside) Object.assign(this.cell(c), { state: 'in', aim: 0 });
    if (who) this.cell(who).locks++;
    if (who && !held) this.force = this.pushed = 0;
    this.shut = true;
    this.since = now;
    this.until = now + limit;
    return free;
  }

  /** Alive and in there while it is shut (back on their phone, too): locked in, whatever they were before. */
  join(who: Character) { if (this.shut) this.cell(who).state = 'in'; }

  /** A tick of pushing, from inside or from the hall. True when the door gives. */
  push(from: 'in' | 'hall', now: number, two = false) {
    if (!this.shut) return false;
    this.force = Math.min(1, this.force + 1 / (from === 'hall' ? LOCKUP.outsideTicks : two ? LOCKUP.forceTwoTicks : LOCKUP.forceTicks));
    if (this.pushed++ % LOCKUP.bangTicks === 0) this.bang = now;
    if (this.force < 1 - 1e-9) return false;
    this.bang = this.gave = now;
    this.open();
    return true;
  }

  /** The door is open: they are out, and not free yet. */
  open() {
    this.shut = false;
    this.force = this.pushed = 0;
    for (const cell of this.cells.values()) if (cell.state === 'in') cell.state = 'out';
  }

  /** Their torch is charged: he runs from it. */
  charged(who: Character) { const cell = this.cells.get(who); return cell?.state === 'out' && !cell.light; }
  /** Held on him for another tick (or not). True when it was long enough: the light is gone, the torch is dead. */
  shine(who: Character, on: boolean, now: number) {
    const cell = this.cell(who);
    cell.aim = on ? cell.aim + 1 : 0;
    if (cell.aim < LOCKUP.litTicks) return false;
    Object.assign(cell, { aim: 0, light: true, dark: now + LOCKUP.dieTicks + LOCKUP.deadTicks });
    return true;
  }
  /** He is in somebody's light right now: he does not reach out. */
  dazzled(who: Character) { return (this.cells.get(who)?.aim ?? 0) > 0; }
  blind(who: Character, now: number) { const dark = this.cells.get(who)?.dark ?? 0; return dark > now && now >= dark - LOCKUP.deadTicks; }

  /** Free, or a ghost. */
  release(who: readonly Character[], now: number) {
    if (!who.length) return;
    for (const c of who) {
      const cell = this.cell(c);
      if (cell.state === 'out') cell.light = true;
      cell.state = cell.dark = undefined;
      cell.aim = 0;
    }
    if (!this.active) this.over = now;
  }

  /** Whatever was going on is over (the flip, another floor): the door is a door again. */
  clear(now: number) {
    this.release([...this.inside, ...this.out], now);
    this.shut = false;
    this.force = this.pushed = 0;
    this.bang = this.cut = this.gave = undefined;
  }

  view(): LockupView | undefined {
    if (!this.active) return;
    return { ...(this.shut ? { shut: true as const } : {}), since: this.since, force: Math.round(this.force * 100) / 100,
      ...(this.bang !== undefined ? { bang: this.bang } : {}), ...(this.cut !== undefined ? { cut: this.cut } : {}) };
  }
}
