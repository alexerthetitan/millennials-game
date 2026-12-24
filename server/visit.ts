// M-096: Proprietara at the front door. Somebody at Andrei's laptop writes to her, once a round: she knocks as soon as Sebi has
// nothing better to do, he opens, they talk for half a minute, and he is after nobody. Then the laptop is done for.
import { VISIT } from '../shared/constants.ts';
import { DOOR_TALK, talkTicks } from '../shared/granny/door.ts';
import type { VisitView } from '../shared/protocol.ts';

/** What she needs of him (server/sebi.ts). */
export interface Host {
  /** Would he go to the door now? */
  readonly idle: boolean;
  /** He goes. False: something came up. */
  answer(): boolean;
  /** He is on his way there, or there. */
  readonly answering: boolean;
  readonly atFront: boolean;
  tell(id: string): void;
  /** The door is shut again: back to his evening. */
  dismiss(): void;
}

export class Visit {
  view?: VisitView;
  /** Written to her already. */
  sent = false;
  /** The laptop. */
  broken = false;
  private at = 0;
  private over = false;
  private heard = false;
  private stood = 0;
  private said = 0;

  send(now: number) {
    if (this.sent) return;
    this.sent = true;
    this.at = now;
  }

  tick(now: number, act: number, host: Host) {
    if (!this.sent || this.over) return;
    if (act === 3) { this.cut(now); return; }
    const view = this.view, t = view ? now - view.since : 0;
    if (!view) {
      if (now >= this.at + VISIT.wayTicks && host.idle) this.view = { phase: 'knock', since: now };
    } else if (view.phase === 'knock') {
      if (t >= VISIT.hearTicks && !host.answering && host.answer()) this.heard = true;
      // Something came up before he set off (his signs, an alert): she tries again when he is free.
      if (t >= VISIT.hearTicks && !this.heard) { this.view = undefined; this.at = now; return; }
      this.stood = host.atFront ? this.stood + 1 : 0;
      if (this.stood >= VISIT.openTicks) this.view = { phase: 'talk', since: now };
      // Shut in on his way: nobody opens, she goes home.
      else if (t >= VISIT.patienceTicks) { if (host.answering) host.dismiss(); this.end(); }
    } else if (view.phase === 'talk') {
      const line = DOOR_TALK[this.said];
      if (line && t >= talkTicks(this.said)) {
        this.said++;
        if (line.by === 'sebi') host.tell(line.id);
        else this.view = { ...view, line: { id: line.id, tick: now } };
      } else if (!line && t >= talkTicks(DOOR_TALK.length)) { this.view = { phase: 'bye', since: now }; host.dismiss(); }
    } else if (t >= VISIT.byeTicks) this.end();
  }

  /** 16 °C: the lamp flickers, the door slams, she is gone. Who had not come yet never does. */
  private cut(now: number) {
    if (this.view?.phase === 'talk') { this.broken = true; this.view = { phase: 'slam', since: now }; }
    else if (this.view?.phase === 'slam' && now - this.view.since < VISIT.slamTicks) return;
    else { this.broken ||= !!this.view; this.view = undefined; this.over = true; }
  }
  private end() { this.view = undefined; this.over = this.broken = true; }
}
