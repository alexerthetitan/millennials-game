import { HZ, VOTE, type Character } from '../shared/constants.ts';
import type { VoteView } from '../shared/protocol.ts';

export type Reason = VoteView['reason'];

interface Poll {
  id: number;
  reason: Reason;
  room?: string;
  /** Who really did it (the last player to open that radiator, or to switch the TV on), when known. */
  culprit?: Character;
  candidates: Character[];
  voters: Character[];
  votes: Map<Character, Character>;
  until: number;
  result?: Character;
  unanimous?: boolean;
  shownUntil?: number;
}

/** What a closed poll decided: who is called, with how many votes, and whether they really did it. */
export interface Verdict { id: number; character: Character; votes: number; unanimous: boolean; guilty?: boolean }

/**
 * M-028 step 1: "Cine a dat drumul la căldură?". Sebi found a radiator open (or the living-room TV on): every phone
 * gets VOTE.ticks to name a living player; the most votes are called to the kitchen, ties drawn at random among the
 * tied (nobody voting ties everyone). A player cannot vote for themselves. Ghosts vote too. One poll at a time.
 */
export class Ballot {
  private poll?: Poll;
  private ids = 0;
  private readonly random: () => number;
  /** Recap tallies: votes each player cast for whoever was then called; times each player was called. */
  readonly snitched = new Map<Character, number>();
  readonly called = new Map<Character, number>();
  /** The poll whose result had the most votes (the recap's moment), the first of them on a tie. */
  top?: Verdict;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** M-089: how many have been held this round. */
  get held() { return this.ids; }

  /** A poll is up (voting or showing its result). */
  get busy() { return !!this.poll; }
  /** Nobody is called: the lift before floor 23 comes first (M-052). */
  drop() { this.poll = undefined; }

  start(now: number, reason: Reason, candidates: Character[], voters: Character[], { room, culprit }: { room?: string; culprit?: Character } = {}) {
    if (this.poll || candidates.length < 2) return false;
    this.poll = { id: ++this.ids, reason, room, culprit, candidates: [...candidates], voters: [...voters], votes: new Map(), until: now + VOTE.ticks };
    return true;
  }

  vote(voter: Character, choice: unknown) {
    const poll = this.poll;
    if (!poll || poll.result !== undefined || !poll.voters.includes(voter) || voter === choice) return false;
    if (!poll.candidates.includes(choice as Character)) return false;
    poll.votes.set(voter, choice as Character);
    return true;
  }

  /** They are voting right now. */
  get open() { return !!this.poll && this.poll.result === undefined; }

  /** Closes the poll when its time is up or everyone has voted; returns the verdict once, on that tick. */
  tick(now: number): Verdict | undefined {
    const poll = this.poll;
    if (!poll) return;
    if (poll.result !== undefined) {
      if (now >= poll.shownUntil!) this.poll = undefined;
      return;
    }
    if (now < poll.until && poll.votes.size < poll.voters.length) return;
    const counts = this.counts(poll);
    const most = Math.max(...poll.candidates.map((c) => counts[c] ?? 0));
    const tied = poll.candidates.filter((c) => (counts[c] ?? 0) === most);
    const character = tied[Math.floor(this.random() * tied.length)];
    const unanimous = poll.votes.size >= 2 && [...poll.votes.values()].every((c) => c === character);
    poll.result = character;
    poll.unanimous = unanimous;
    poll.shownUntil = now + VOTE.showTicks;
    const verdict: Verdict = { id: poll.id, character, votes: most, unanimous,
      ...(poll.culprit ? { guilty: poll.culprit === character } : {}) };
    if (!this.top || verdict.votes > this.top.votes) this.top = verdict;
    return verdict;
  }

  /** The one called really went to the kitchen (Sebi came for them): the votes for them count for the recap. */
  credit() {
    const poll = this.poll;
    if (!poll?.result) return;
    for (const [voter, choice] of poll.votes) if (choice === poll.result) this.snitched.set(voter, (this.snitched.get(voter) ?? 0) + 1);
    this.called.set(poll.result, (this.called.get(poll.result) ?? 0) + 1);
  }

  private counts(poll: Poll) {
    const counts: Partial<Record<Character, number>> = {};
    for (const choice of poll.votes.values()) counts[choice] = (counts[choice] ?? 0) + 1;
    return counts;
  }

  view(now: number): VoteView | undefined {
    const poll = this.poll;
    if (!poll) return;
    return {
      id: poll.id, reason: poll.reason, ...(poll.room ? { room: poll.room } : {}), candidates: poll.candidates,
      voters: poll.voters, voted: [...poll.votes.keys()], counts: this.counts(poll),
      left: poll.result !== undefined ? 0 : Math.max(0, Math.ceil((poll.until - now) / HZ)),
      ...(poll.result !== undefined ? { result: poll.result, unanimous: poll.unanimous,
        ...(poll.culprit ? { guilty: poll.culprit === poll.result } : {}) } : {}),
    };
  }
}

/** M-028 step 2: the group lecture vote. The others vote on the take the lectured player is answering; a new take
 *  (a new `key`) starts a new count. */
export class Advice {
  private key = '';
  private votes = new Map<Character, 0 | 1>();

  sync(key: string) {
    if (key === this.key) return;
    this.key = key;
    this.votes.clear();
  }

  add(key: string, voter: Character, choice: unknown) {
    if (key !== this.key || (choice !== 0 && choice !== 1)) return false;
    this.votes.set(voter, choice);
    return true;
  }

  get split(): [number, number] {
    let a = 0, b = 0;
    for (const choice of this.votes.values()) if (choice === 0) a++; else b++;
    return [a, b];
  }

  get voted() { return [...this.votes.keys()]; }
}
