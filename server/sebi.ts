import { DREAD, VISIT, HAUNT, CHARACTERS, ACTS, CATCH_SLAP, CHASE_SPAN, CHECK, CYCLE, EJECT, HABIT, HEAR, HEAT, HUNT, HZ, ITEMS, LECTURE, LOCKUP, LURE, PARTING, REDROOM, SEBI, SEBI_TV, SHUT, SLIP_FAR, STAIRS, STRIKE, STRIKE_OUT, SWEEP, TALK, VOTE, HORROR, type Level, type Levels, BARE, type Act, type Character } from '../shared/constants.ts';
import { isPossessed, LINE_SECONDS, lineSeconds } from '../shared/voice-lines.ts';
import { Lecture, TakeDeck } from './lecture.ts';
import { Lockup } from './lockup.ts';
import { takeEar } from './grab.ts';
import { places, type Fling } from './flung.ts';
import { FLING } from '../shared/players/fling.ts';
import { GRAB, hips } from '../shared/level/ear.ts';
import { FINALE, SMITH } from '../shared/finale.ts';
import { clearLine } from '../shared/level/plush.ts';
import { Dread } from './dread.ts';
import { Visits, type Why } from './visits.ts';
import type { Memories } from './memories.ts';
import { WAYS, type Way } from '../shared/haunt.ts';
import { watched } from './horror.ts';
import { fromHinge } from '../shared/level/swing.ts';
import { frontDoor, DOOR_ROOMS, doors, inRed, landmarks, onStairs, RED, roomAt, rooms, stairPoints, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
import { redPoints, type ThermostatPlace } from '../shared/level/red.ts';
import { feeds } from '../shared/level/cameras.ts';
import { checkSpot, gapSpot } from '../shared/level/hiding.ts';
import { STRUGGLE } from '../shared/chases.ts';
import { blocked, covers, distanceTo, freeAlong, freeNear, hideSpots, mountStand, RADIUS, spotRoom, standSpot } from '../shared/level/motion.ts';
import type { GrabView, Intent, Player, SebiSnapshot, SebiState, Strike } from '../shared/protocol.ts';
import { CATCH_CLIP_TICKS } from '../shared/level/slap.ts';
import { doorSide, reachableNear, route, sees } from './navigation.ts';
import { routines } from './routines.ts';
import type { ThermalRound } from './thermal.ts';
import type { Stat } from './room.ts';
import type { CyclePhase, LureKind } from '../shared/protocol.ts';

/** M-026: what he can do to the heating. Closing a radiator, switching the thermostat off, lifting it off its wall to
 *  carry it, and hanging it (taped) in another room. */
export interface HeatControls {
  open: readonly RoomId[];
  thermostat: Readonly<Stat>;
  /** It hangs on a wall right now. */
  mounted: boolean;
  close(room: RoomId): void;
  off(): void;
  lift(): void;
  mount(room: RoomId, tape: boolean): void;
  /** M-027: the players jammed it (a coin and gum in the switch): he cannot switch it off. M-054: `fiddle`: he tries. */
  jammed?: boolean;
  fiddle?(): void;
}

/** A sound Sebi can walk toward. `loud` ones (a radiator knock, a creak) carry through the whole flat. */
export interface Noise extends Point {
  kind: 'run' | 'knock' | 'creak' | 'slam' | 'clank' | 'drop' | 'puzzle' | 'smash' | 'sax';
  loud?: boolean;
  /** M-027: heard within this many metres in any act (a slammed door, a wrong part, a dropped item). */
  range?: number;
}

/** Something a player set up to pull him away: he walks to `x, z` and fixes it. `since`: the tick it appeared.
 *  A light only counts once he sees `look` (the lit room through its door) from where he is. */
export interface Lure extends Point { kind: LureKind; id: string; since: number; look?: Point[] }
const LURE_LINE = { clothes: 'L05', light: 'L08', water: 'W01', zara: 'I1', tv: 'I10', film: 'I10' } as const;
/** M-026: what he says closing a radiator, in escalation order (1st mild, then annoyed, then a threat), per round. */
export const RADIATOR_LINES = ['R5', 'R1', 'R3', 'R2', 'R4', 'N11', 'N10', 'N12'] as const;
/** M-026: the warning when a hunt is coming (signs), and the tea line of the release. */
export const WARNINGS = ['H1', 'H2', 'H3', 'H4'] as const;
/** M-026 step 8 pools: he sees you in a hunt (after your name line of the act), he lost you (a hunt with no catch),
 *  idle muttering alone (acts 1–2), and the horror act's own lines (X1 is M-029's ceiling moment). */
export const CHASE_LINES = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'N4', 'N5', 'N6'] as const;
export const LOST_LINES = ['P2', 'P1', 'P3', 'N8', 'N7', 'N9'] as const;
export const IDLE_LINES = ['D1', 'D2', 'D3', 'D4', 'D6', 'N19', 'N20'] as const;
/** M-054: the idle line about 14 °C, said around then only. */
export const FOURTEEN = { line: 'D5', from: 13.5, to: 14.5 } as const;
/** M-054: he slips on the oil, puts the sweater on somebody (below 16 °C), and leaves a floor of the climb. */
export const SLIP_LINES = ['U1', 'U2', 'N15', 'N16'] as const;
export const SWEATER_LINES = ['S1', 'S2', 'S3'] as const;
/** M-182: on his way to where a scene begins: metres a second, and how near to it is there. */
const POST = { walk: 2.2, near: .6 } as const;
/** M-089: on the easy level, to whom he sees use something. */
export const TEASE_LINES = ['L09', 'P2', 'D1', 'L18'] as const;
export const LEAVE_LINES = ['M3', 'M4'] as const;
export const HORROR_IDLE = ['X2', 'X3', 'N21', 'N22', 'N23', 'N24'] as const;
/** M-085: he has somebody. L16 first, and only over a hiding place; N2 only after a chase; N3 only when he really goes to the
 *  kitchen with them (before 16 °C). */
export const CATCH_LINES = ['L16', 'N1', 'N2', 'N3'] as const;
/** M-029 step 2: what the fake voice says from a room he is not in (lines that do not give away where he is). */
export const FAKE_LINES = ['H1', 'H2', 'H3', 'X2', 'X3'] as const;

/** A pool of wordings for one event (voice note): drawn at random, none again until the pool is used up, never the
 *  same twice running. An `ordered` pool escalates on its first pass (mild, annoyed, threat: the manifest's
 *  escalation_order), then draws at random like the others. */
/** How a line meets the talk budget (see Sebi.say). */
type Kind = 'talk' | 'news' | 'urgent';

export class Pool {
  private bag: string[] = [];
  private last?: string;
  private next = 0;
  private mixed = false;
  private ids: readonly string[];
  private readonly random: () => number;
  private readonly ordered: boolean;
  constructor(ids: readonly string[], random: () => number, ordered = false) {
    this.ids = ids;
    this.random = random;
    this.ordered = ordered;
  }
  /** The next line, among those `ok` allows (the 4-minute rule); undefined when none may be said now. Nothing is
   *  used up unless it is returned. */
  draw(ok: (id: string) => boolean = () => true, prefer?: (id: string) => boolean) {
    // M-085: the new lines (N…) take a place of their own in every round, after the first line; at the end of the list a round
    // would hardly ever get to them. The old ones keep their order.
    if (this.ordered && !this.mixed) {
      this.mixed = true;
      const ids = this.ids.filter((id) => !/^N\d/.test(id));
      for (const id of this.ids) if (/^N\d/.test(id)) ids.splice(1 + Math.floor(this.random() * ids.length), 0, id);
      this.ids = ids;
    }
    if (this.ordered && this.next < this.ids.length) {
      const id = this.ids[this.next];
      if (!ok(id)) return undefined;
      this.next++;
      return (this.last = id);
    }
    if (!this.bag.length) this.bag = [...this.ids];
    const all = this.bag.filter((id) => ok(id) && (id !== this.last || this.ids.length === 1));
    if (!all.length) return undefined;
    const liked = prefer ? all.filter(prefer) : [];
    const fresh = liked.length ? liked : all;
    const id = fresh[Math.floor(this.random() * fresh.length)];
    this.bag.splice(this.bag.indexOf(id), 1);
    return (this.last = id);
  }
}
export const TEA = ['E1', 'E2'] as const;
/** M-028: the vote's result. V3 when every vote went to the one called, else V1/V2. */
export const BLAME_LINES = ['V1', 'V2'] as const;
export const UNANIMOUS_LINE = 'V3';
/** M-026 step 7: when he takes the thermostat off the wall, and when he tapes it somewhere else. */
export const MOVE_LINES = ['T1', 'T3', 'N13', 'N14'] as const;
export const TAPE_LINE = 'T2';
/** M-054: shut in behind boards (B1 comes with the first bang), and the thermostat that does not switch off. */
export const SHUT_LINES = ['B2', 'B3', 'N18', 'N17'] as const;
export const JAM_LINES = ['J1', 'J2'] as const;

/** What Sebi reads and changes each tick: the round, doors, lights and windows (he opens doors on his way, turns
 *  lights off and opens windows as habits), the sounds of this tick, and the players he could see (hidden ones are
 *  left out). */
export interface World {
  round: ThermalRound;
  closed: string[];
  dark: string[];
  /** Rooms whose window is open. */
  windows: string[];
  /** Hiding spots he has checked once: he looks there first from then on. */
  burned: string[];
  noises: Noise[];
  lures: Lure[];
  /** M-027: doors barricaded shut: he cannot open them (he waits at one, or hunts elsewhere; M-054: from inside he bangs on
   *  it). `chained`: the one held by a chain, not by boards. */
  locked?: string[];
  chained?: string;
  /** He has dealt with the lure: the clothes are picked up, the light or the water is off. */
  fix(lure: Lure): void;
  players: Player[];
  /** M-073: he has this one: up from their seat, to where they stand now (undefined: they were standing). */
  rise?(who: Character): Point | undefined;
  /** The check of `spot` is over: everyone in it who did not hold their breath comes out, and is returned. */
  found(spot: string): Player[];
  /** The hiding spot a player is in, if any (he saw them slip into it). */
  hiding(character: Character): string | undefined;
  /** Where the living are, the hidden ones too. M-053, the floors: rooms he stays out of; nothing brings him closer now. */
  about?: readonly Point[];
  barred?: readonly RoomId[];
  still?: boolean;
  /** M-162: a scare or a strange moment was just now, or is about to come. */
  tense?: boolean;
  /** The round started with one player. */
  solo?: boolean;
  /** Which of the players are saying something. */
  chat?: readonly Character[];
  /** M-055: Baia 2 shuts with `who` in it (undefined: with whoever is in there), boards and chain off. Returns everybody inside. */
  lockIn?(who?: Character): Character[];
  /** M-128: he has `who`, and Baia 2 is used up: they fight for it on every screen, and struggled() says how it went. False: not now, he holds on
   *  to them. Left out by older tests: it is over at once. */
  struggle?(who: Character): boolean | Point;
  /** M-123, until Xer has said yes to that struggle: whoever he catches once Baia 2 is used up goes in there again. */
  mercy?: boolean;
  unbar?(room: RoomId): void;
  /** The red door: where the thermostat is, how cracked the ice is, and his two moves in it (he rips the thermostat
   *  off his wall, he sets it in the ice). */
  /** M-160: somebody is behind the red door for the thermostat: he is gone, and nothing is heard of him. */
  hush?: boolean;
  /** `occupied`: someone living, or the dropped thermostat, is in the red room. */
  red: { thermostat: ThermostatPlace; occupied?: boolean; rip(): void; place(): void };
  /** M-115a, the ending, from 20 °C on: where the thermostat lies or lands, who has it, and what he does with it. */
  finale?: { since: number; at?: Point; holder?: Character; alone: boolean; /** M-197: the holder is in a hiding place. */ hidden?: boolean; /** He has caught up with them: the finale's scene. False: none now. */ reach?(who: Character): boolean; seize(): void; lay(): void; blow(): void; open(): void };
  /** M-026: the radiators and the thermostat. Left out by older tests: the thermostat then hangs in his room. */
  heat?: HeatControls;
}

interface Check { spot: string; ticks: number; queue: string[]; /** M-089: he saw them get in: part of the same outing. */ follow?: boolean }
/** M-053: his visits to a floor. `left`: ticks of searching; `over`: he only has to walk out; `going`: ticks on the flight. */
interface Sweep { solo: boolean; n: number; left: number; rooms: RoomId[]; last: string; checks: number; over: boolean; going: number; said: boolean; /** M-193: the first time he comes from below too. */ low?: boolean }
/** M-108: his visits at home (a Sweep each, from outside the flat until he is out again). `sign`: he is on his way, and it is heard until
 *  `until`; `red`: he comes to look into the red room; `held`: ticks he has waited in the pipes; `way`, `at`: how he came in, and when. */
interface Haunt { when: Visits; sign?: { way: Way; red: boolean; since: number; until: number; held: number; said: boolean; /** M-193: the first time he comes from below too. */ low?: boolean }; way: Way; at: number;
  /** Somebody was behind the red door a tick ago; what is heard of him from outside, and when it is next. */
  inside: boolean; far?: SebiSnapshot['far']; farAt: number;
  /** He heard something, and turns to it; how long each player's torch has been in his face. */
  heed?: Point & { left: number }; glare: Map<Character, number> }
/** M-055, from the moment he puts somebody into Baia 2 until everybody is free. `put`: through the door with them. `leave`: his
 *  line before it, then off. `watch`: from door to door. `collect`: their time is up. `flee`, then `hunt` until `end`.
 *  `since`: this stage began; `way`: the captive's steps in; `at`, `stand`: the door he goes to, ticks left at it; `trip`: the
 *  next ones; `used`: trips he has made; `heard`: the latest blow on the door he knows of; `deaf`: he has just been to look. */
interface Guard { stage: 'put' | 'leave' | 'watch' | 'collect' | 'flee' | 'hunt'; since: number; end: number; way: Point[]; at: RoomId; stand: number;
  trip: RoomId[]; used: Set<string>; heard: number; deaf: boolean; looked: number; quarry?: Character;
  /** M-093: the door gave: he keeps away from it until this tick. */ calm: number }
/** How a catch ended. `sitcom`: before 16 °C. `free`: away from Baia 2. */
export type Outcome = 'sitcom' | 'free' | 'ghost';
export interface Released { character: Character; outcome: Outcome; asked: boolean; perfect: boolean }

/** Does the straight walk from `a` to `b` come within his radius of `box` (a door leaf)? */
function crosses(a: Point, b: Point, box: Rect) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .05));
  for (let i = 0; i <= n; i++) if (distanceTo({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }, box) < RADIUS + .02) return true;
  return false;
}

/** Into his fall he lies still, before he gets up. */
const RISES = 2 * HZ;
export class Sebi {
  private variant: number;
  private state: SebiState = 'Routine';
  private pose: Intent;
  private stop = 0;
  private remaining: number;
  /** He has reached the current routine stop (its habit has been done). */
  private arrived = true;
  private investigation = 0;
  private path: Point[] = [];
  private alerts = 0;
  private visits = 0;
  private seen: Character[] = [];
  // Ear eject: the chased or held player, how long he lost sight, and the steps the captive follows.
  private target: Character | null = null;
  private holding = false;
  private lost = 0;
  private reroute = 0;
  private chased = 0;
  private lastSeen?: Point;
  private deck: TakeDeck;
  private trail: Point[] = [];
  /** Ticks he still stands pulling the grabbed player to him. */
  private pull = 0;
  private resumeThermostat = false;
  /** Until which tick each player he let go is safe from the hunt. */
  private spared = new Map<Character, number>();
  /** M-128: somebody tore loose from his shoulder: until when he takes nobody up again (in the ending he goes after them all the same, for
   *  the thermostat). */
  private torn = new Map<Character, number>();
  private ejections = 0;
  /** M-182: so often he hunts them through the flat before 16 °C, and so often he comes by on a floor. */
  private readonly roams: number;
  private roamed = 0;
  private lectures = 0;
  /** M-061: the slap a catch starts with: where they stand and look, `wrap`: it ends in the sweater, not at the ear; `line`: what
   *  he says after it; `flip`: 16 °C came during it. */
  private slap?: { player: Player; tick: number; wrap: boolean; line?: string; flip?: { spots: Point[]; tick: number };
    /** M-067: from 16 °C on: how long, whether it is for good, and the tick's world, for a scare that takes its place. */
    ticks: number; doomed?: boolean; world?: World };
  /** The same for the screens: until the clips have ended. */
  private smack?: { victim: Character; tick: number; strike?: Strike };
  /** M-067: on his back, on the oil. */
  private slip?: SebiSnapshot['slip'];
  /** M-061: a screen has no clips for it: he catches as he did before. */
  slapless = false;
  /** Ticks left of the stare into the camera after the flip. */
  private stare = 0;
  private act: Act = 1;
  /** This routine stop's arrival habits (window, hiding-spot check) are done. */
  private habitDone = false;
  /** The hiding spot he is walking to or checking, and the ones after it. */
  private check?: Check;
  private checks = 0;
  /** Act 3: ticks he still stands in the room he walked to. */
  private pause = 0;
  private huntRoom?: RoomId;
  /** The lure he is walking to or fixing, how long he has been at it, and when each kind may pull him again. */
  private lure?: Lure;
  private fixing = 0;
  private lureAt: Partial<Record<Lure['kind'], number>> = {};
  /** No lure pulls him before this tick (a short breath after each one). */
  private lureFree = 0;
  /** Radiators he closed this round (M-026): picks the next line of the radiator pool. */
  closes = 0;
  /** M-026, his rhythm: the phase and the ticks left in it (a phase that is up waits until he is free to change). */
  private cycle: CyclePhase = 'calm';
  private cycleLeft = 0;
  /** At the kettle (his tea line said). */
  private brewing = false;
  /** M-027: ticks left standing stunned (the fuse, the window trap). */
  private stunned = 0;
  /** M-027: someone was in his drawer for his clothes: his next check is his own room. */
  private ownRoomNext = false;
  /** M-027: doors barricaded shut this tick. */
  private locked: string[] = [];
  /** M-054: shut in: the room, what he was on his way to do (he goes on with it when the door gives), at the door already,
   *  ticks to the next bang, the latest one, and how many so far. */
  private pen?: RoomId;
  private held?: { state: SebiState; end: Point };
  private blocked = false;
  private bang = { left: 0, tick: 0, n: 0 };
  private cycles = 0;
  /** Where the players are (connected, not hidden): a hunt heads for their rooms. */
  private prey: Point[] = [];
  /** M-161: what they chose early; who is in the flat and not hidden; the one the vote named, while he is here for them. */
  private readonly memories?: Memories;
  private around: readonly Player[] = [];
  private after?: Character;
  /** Which leg of a red-door trip he is on (carrying the thermostat there, or one of his checks), and when the next
   *  check is due. */
  private errand = 0;
  /** M-123: until then he is only heard, somewhere else. */
  private quietTill = 0;
  private redAt = Infinity;
  /** His latest line (manifest id) and how many he has said, so every screen plays each one once. */
  private line?: { id: string; n: number; tick: number; off?: number; horror?: boolean; soft?: boolean; from?: Point };
  private lines = 0;
  private quietUntil = 0;
  private spoke = new Map<string, number>();
  /** The lecture in progress, if any. Its target is `this.target`. */
  lecture?: Lecture;

  private readonly ejects: boolean;
  /** M-108. */
  private readonly comesBy: boolean;
  private haunt?: Haunt;
  get visiting() { return !!this.haunt; }
  get gone() { return !!this.haunt && this.state === 'Stairs'; }
  /** M-089: how he is before 16 °C. */
  private readonly levels: Levels;
  private get level(): Level { return this.levels[this.act < 2 ? 1 : 2]; }
  private readonly random: () => number;

  /** `ejects: false` only for flow tests that walk a scripted player into his room. `random`: seeded in sims. `visits`: M-108, from 16 °C on he is away and comes by (the real round); without it he walks about as at home after the climb. */
  constructor(variant = Math.floor(Math.random() * routines.length),
    { ejects = true, random = Math.random, freeTalk = false, stale, levels = BARE, visits = false, jailed = false, memories, roams = Infinity }: { roams?: number; ejects?: boolean; random?: () => number; freeTalk?: boolean; stale?: TakeDeck['used']; levels?: Levels; visits?: boolean; /** M-123: Baia 2 has been used in this game. */ jailed?: boolean; /** M-161 */ memories?: Memories } = {}) {
    this.memories = memories;
    this.roams = roams;
    this.comesBy = visits;
    this.levels = levels;
    this.lockup = new Lockup(jailed);
    this.variant = variant;
    this.ejects = ejects;
    this.freeTalk = freeTalk;
    this.random = random;
    this.deck = new TakeDeck(random, undefined, stale);
    const { x, z, yaw, seconds } = this.destination;
    this.pose = { x, z, yaw };
    this.remaining = seconds * HZ;
    this.cycleLeft = this.span(this.level.calm);
  }

  /** M-046: the takes of this round's lectures: last in the next round's. */
  get takesUsed() { return this.deck.used; }

  /** A random length in [min, max] seconds, in ticks. */
  private span([min, max]: readonly [number, number]) { return Math.round((min + (max - min) * this.random()) * HZ); }

  private get huntSpan() { return this.act === 3 ? CYCLE.hunt : this.level.hunt; }
  /** The ticks he went after somebody before 16 °C (M-089: Level.chases). */
  private outings: number[] = [];
  /** M-089: may he go after anybody now? Before 16 °C not in the quiet start, nor once he has done it often enough. */
  get keen() {
    if (this.act === 3) return true;
    this.outings = this.outings.filter((at) => at > this.lastTick - CHASE_SPAN);
    return this.lastTick >= this.level.quietTicks && this.outings.length < this.level.chases;
  }

  /** A new furniture layout (M-025 step 0): step out of a piece that now stands where he does, and plan the walk he
   *  is on again around the moved pieces. */
  relayout(closed: string[]) {
    Object.assign(this.pose, freeNear(this.pose, closed));
    if (this.jig) this.jig = { ...this.jig, x: this.pose.x, z: this.pose.z };
    const end = this.path.at(-1);
    if (end) {
      const again = route(this.pose, end);
      if (again.length) this.path = again;
    }
  }

  private get destination() { return routines[this.variant][this.stop]; }
  private get nextAlert() {
    return this.level.alerts[this.alerts] ?? null;
  }
  private get speed() {
    if (this.post) return POST.walk;
    if (this.ends && !(this.state === 'EjectPlayer' && this.holding)) return this.pace;
    if (this.state === 'EjectPlayer') return this.holding ? SEBI.walk : EJECT.chase;
    if (this.state === 'GoToThermostat') return SEBI.response * Math.min(SEBI.speedFactor ** this.alerts, SEBI.responseCap);
    if (this.cycle === 'hunt' && this.state === 'Hunt') return CYCLE.huntWalk * (roomAt(this.pose) === 'hall' ? HUNT.hallBoost : 1);
    if (this.state === 'Flee') return LOCKUP.flee;
    if (this.act === 2 && this.state === 'Distracted' && this.lure?.kind === 'radiator') return SEBI.walk * DREAD.hurry;
    if (this.act < 3 || this.state === 'Watch') return SEBI.walk;
    // Act 3: quicker than a sneaking player everywhere, and fast in the hall (rooms stay survivable).
    return HUNT.walk * (roomAt(this.pose) === 'hall' ? HUNT.hallBoost : 1);
  }
  /** While he deals with a player, alerts and the heating wait until he is done. */
  private get busy() {
    return this.ends || !!this.flung || this.state === 'EjectPlayer' || this.state === 'Lecture' || this.state === 'Stare' || this.state === 'Carry'
      || this.state === 'Relocate' || this.state === 'Ceiling' || this.state === 'Stairs' || this.state === 'Visitor'
      || this.state === 'LockUp' || this.state === 'Flee' || this.state === 'Locked' && (this.held?.state === 'Carry' || this.held?.state === 'Relocate');
  }
  /** Reading the gas bill at the kitchen table: the announced safe window, nothing pulls him away. */
  private get reading() { return this.state === 'Routine' && this.arrived && this.destination.activity === 'bill'; }

  /** Say a line, unless he is still mid-sentence or said this one less than `gap` seconds ago. M-026 step 8, the talk
   *  budget: at most one line per 20 s (40 s in the horror act), and never the same line within 4 minutes. Three kinds:
   *  - `talk` (the default): waits for the end of his sentence, the budget and the 4-minute rule; it uses the budget.
   *  - `news` (the thermostat moved, he lost you, the act 3 whispers): waits for his sentence and the 4-minute rule,
   *    not the budget, and does not use it up.
   *  - `urgent` (a catch, the cap, the hunt warning, the tape): said over whatever he is saying, outside the budget;
   *    it does not use the budget up either (else the lines after a chase would never fit).
   *  `soft`: played quieter. Returns whether he said it. */
  private say(id: string, now: number, gap = 0, kind: Kind = 'talk', soft = false) {
    const last = this.spoke.get(id) ?? -Infinity;
    if (now < last + gap * HZ) return false;
    if (kind !== 'urgent' && now < this.quietUntil) return false;
    if (!this.freeTalk && kind !== 'urgent' && now < last + TALK.repeatTicks) return false;
    if (!this.freeTalk && kind === 'talk' && now < this.talkedAt + this.budget) return false;
    const horror = isPossessed(id, this.act === 3);
    // M-118: in act 2 he breaks some jokes off, where he can look at the door then (not to Proprietara, nor in a hunt).
    const cut = this.dreading ? this.dread.breaks(id, this.act, now) : undefined;
    this.line = { id, n: ++this.lines, tick: now, ...(cut === undefined ? {} : { cut }), ...(horror ? { horror } : {}), ...(soft ? { soft: true } : {}) };
    this.lineAt = now;
    // Quiet until the take that is heard has ended.
    const seconds = cut ?? lineSeconds(id, horror);
    if (seconds) this.quietUntil = now + Math.ceil((seconds + .4) * HZ);
    this.spoke.set(id, now);
    if (kind === 'talk') this.talkedAt = now;
    return true;
  }
  private readonly dread = new Dread();
  private looks = false;
  /** M-118: he stands and looks towards the red door: in act 2, in the calm, with nothing else to do. */
  private get dreading() {
    return this.act === 2 && !this.freeTalk && this.cycle === 'calm' && this.state === 'Routine' && !this.guard && !this.sweep && !this.pen;
  }
  private get budget() { return this.act === 3 ? TALK.horrorGapTicks : TALK.gapTicks; }
  /** Say the next line of a pool, if he may talk now; drawn only then, so a held-back line does not use up its place
   *  in the escalation. The 4-minute rule holds for pool lines of every kind (a pool has another wording ready). */
  private sayFrom(pool: Pool, now: number, kind: Kind = 'talk', soft = false) {
    // News he is mid-sentence for waits for the sentence to end (a few seconds at most), instead of being lost.
    if (kind === 'news' && now < this.quietUntil) { this.queued = { pool, until: now + (this.act === 3 ? TALK.horrorQueueTicks : TALK.queueTicks) }; return false; }
    if (kind !== 'urgent' && now < this.quietUntil) return false;
    if (kind === 'talk' && !this.freeTalk && now < this.talkedAt + this.budget) return false;
    // M-029 step 5: in the horror act a pool's short lines come first (its talk budget is already halved, M-026).
    // By the normal takes: hardly any possessed one is short (M-057).
    const short = this.act === 3 ? (line: string) => (LINE_SECONDS[line] ?? 0) <= TALK.horrorShort : undefined;
    const id = pool.draw((line) => this.freeTalk || now >= (this.spoke.get(line) ?? -Infinity) + TALK.repeatTicks, short);
    return id !== undefined && this.say(id, now, 0, kind, soft);
  }
  private talkedAt = -Infinity;
  /** When he last said anything (M-029 step 5). */
  private lineAt = -Infinity;
  /** `line`: this one, whatever he has said lately (the tape line); else the pool's next. */
  private queued?: { pool?: Pool; line?: string; until: number };
  /** A queued news line, said as soon as his sentence ends. */
  private sayQueued(now: number) {
    const queued = this.queued;
    if (!queued || now < this.quietUntil) return;
    this.queued = undefined;
    if (now > queued.until) return;
    if (queued.line) this.say(queued.line, now, 0, 'urgent');
    else if (queued.pool) this.sayFrom(queued.pool, now, 'news');
  }
  /** The thermostat is taped to its new wall. Urgent: a short carry would lose the line under the lift line, and it is
   *  the news. In the horror act the lift line is twice as long, its end the point of it: this one waits (M-057). */
  private taped(now: number) {
    if (this.act === 3 && now < this.quietUntil && MOVE_LINES.some((id) => id === this.line?.id)) { this.queued = { line: TAPE_LINE, until: now + TALK.horrorQueueTicks }; return; }
    // A lift line that never got its turn comes too late now.
    if (this.queued?.pool === this.pools.move) this.queued = undefined;
    this.say(TAPE_LINE, now, 0, 'urgent');
  }
  /** Tests that predate the talk budget (M-026 step 8): only each line's own gap and the quiet window, no idle talk. */
  private readonly freeTalk: boolean;
  private pools = {
    warning: new Pool(WARNINGS, () => this.random(), true),
    chase: new Pool(CHASE_LINES, () => this.random(), true),
    lost: new Pool(LOST_LINES, () => this.random(), true),
    tea: new Pool(TEA, () => this.random()),
    idle: new Pool(IDLE_LINES, () => this.random()),
    horror: new Pool(HORROR_IDLE, () => this.random()),
    move: new Pool(MOVE_LINES, () => this.random(), true),
    radiator: new Pool(RADIATOR_LINES, () => this.random(), true),
    blame: new Pool(BLAME_LINES, () => this.random()),
    unanimous: new Pool([UNANIMOUS_LINE], () => this.random()),
    fake: new Pool(FAKE_LINES, () => this.random()),
    shut: new Pool(SHUT_LINES, () => this.random(), true),
    slip: new Pool(SLIP_LINES, () => this.random(), true),
    sweater: new Pool(SWEATER_LINES, () => this.random(), true),
    tease: new Pool(TEASE_LINES, () => this.random()),
    leave: new Pool(LEAVE_LINES, () => this.random()),
    jam: new Pool(JAM_LINES, () => this.random(), true),
  };
  /** M-029 step 4: the ceiling moments so far, the one under way (its room, the camera's heading, ticks up there). */
  ceilings = 0;
  private ceiling?: { room: RoomId; facing: number; ticks: number; up: boolean; walk: number };
  /** M-029 step 2: when the fake voice last spoke, and how many times (sims). */
  private fakedAt = -Infinity;
  fakes = 0;
  /** Name lines (L17_<name>) once per player per act. */
  private named = new Map<Character, Act>();
  /** A catch happened in this hunt (a hunt without one ends with a "lost you" line). */
  private huntCaught = false;
  /** Sims: hunts that ended with no catch, with and without the "lost you" line (the budget can hold it back). */
  lostLines = 0;
  lostMissed = 0;
  private idleAt = 0;
  /** M-085: he is speaking, or has something to say as soon as he is done. */
  get talking() { return this.lastTick < this.quietUntil || !!this.queued && this.lastTick <= this.queued.until; }
  /** Whom he runs after, with nobody by the ear yet. */
  get chasing() { return this.state === 'EjectPlayer' && !this.holding ? this.target ?? undefined : undefined; }
  get staring() { return this.state === 'Stare'; }
  /** Out of the budget right now (mid-sentence, or a line less than 20 s / 40 s ago). */
  private hushed(now: number) {
    return now < this.quietUntil || now < this.talkedAt + (this.act === 3 ? TALK.horrorGapTicks : TALK.gapTicks);
  }

  /** M-026 step 8: him living there. In the calm, with nobody near: muttering (acts 1–2) or the horror lines (act 3).
   *  Act 3: someone lingering at the red door hears X5. */
  private mutter(world: World) {
    const now = world.round.elapsed, act = world.round.act;
    if (this.sweep || this.guard || this.freeTalk || this.pen || this.cycle !== 'calm' || this.busy || this.reading || this.state === 'Signs' || now < this.idleAt) return;
    const players = world.players.filter((p) => p.connected);
    // X5 is news: it waits only for his sentence (and the 4-minute rule), not the budget.
    if (act === 3 && now >= this.quietUntil) {
      const door = doors.find((d) => d.id === RED.door)!.box;
      const at = { x: door.x + door.w / 2, z: door.z + door.d / 2 };
      if (players.some((p) => !inRed(p) && Math.hypot(p.x - at.x, p.z - at.z) <= TALK.redDoorRange) && this.say('X5', now, 0, 'news')) {
        this.idleAt = now + TALK.idleTicks;
        return;
      }
    }
    if (this.hushed(now)) return;
    const near = players.some((p) => this.seen.includes(p.character) || !inRed(p) && Math.hypot(p.x - this.pose.x, p.z - this.pose.z) < TALK.idleRange);
    if (near) return;
    const at = world.round.temperature;
    if (act < 3 && at >= FOURTEEN.from && at <= FOURTEEN.to && this.say(FOURTEEN.line, now)) { this.idleAt = now + TALK.idleTicks; return; }
    if (this.sayFrom(act === 3 ? this.pools.horror : this.pools.idle, now)) this.idleAt = now + TALK.idleTicks;
  }

  /** M-029 step 4 (§8): off to a room (one with a player in it if he can), to a spot in front of its camera. */
  private climb(world: World) {
    const flat = rooms.map((room) => room.id).filter((id) => id !== RED.door && !this.cutOff(id));
    const warm = [...new Set(world.players.filter((p) => p.connected && !inRed(p)).map((p) => roomAt(p)))].filter((id) => flat.includes(id));
    const options = (warm.length ? warm : flat).filter((id) => feeds.some((f) => f.id === id));
    const room = options[Math.floor(this.random() * options.length)];
    const lens = feeds.find((f) => f.id === room);
    if (!room || !lens) return false;
    // Along the camera's aim, ceilingFrom metres out: he fills the feed when he turns.
    const ax = lens.tx - lens.x, az = lens.tz - lens.z, length = Math.hypot(ax, az) || 1;
    let spot: Point = freeNear({ x: lens.x + ax / length * HORROR.ceilingFrom, z: lens.z + az / length * HORROR.ceilingFrom }, world.closed);
    if (roomAt(spot) !== room) spot = landmarks.patrol[room as keyof typeof landmarks.patrol];
    this.check = this.lure = undefined;
    this.ceiling = { room, facing: Math.atan2(-(lens.x - spot.x), -(lens.z - spot.z)), ticks: 0, up: false, walk: 0 };
    this.ceilings++;
    this.travel('Ceiling', spot);
    return true;
  }

  /** On the way up: a walk that takes too long (a door barricaded on the way) is given up, and the hunt starts from
   *  where he is. */
  private toCeiling() {
    const c = this.ceiling;
    if (this.state !== 'Ceiling' || !c || c.up || !this.path.length || ++c.walk <= HORROR.walkTicks) return;
    this.ceiling = undefined;
    this.huntFrom(roomAt(this.pose));
  }

  /** The hunt from a room: after the ceiling, or a walk to it given up. */
  private huntFrom(room: RoomId) {
    this.cycle = 'hunt';
    this.cycleLeft = this.span(this.huntSpan);
    this.huntCaught = false;
    this.huntRoom = room;
    this.state = 'Hunt';
    this.pause = HZ;
    const middle = landmarks.patrol[room as keyof typeof landmarks.patrol];
    this.path = middle ? route(this.pose, middle) : [];
  }

  /** Up there: climb, turn the face to the camera slowly, stare (X1, the TV zooms), then the hunt from this room. */
  private onCeiling(world: World) {
    const c = this.ceiling!;
    const now = world.round.elapsed;
    if (!c.up) { c.up = true; this.pose.yaw = c.facing + Math.PI; }
    c.ticks++;
    const turnFrom = HORROR.climbTicks, stareFrom = turnFrom + HORROR.turnTicks, end = stareFrom + HORROR.stareTicks;
    if (c.ticks > turnFrom && c.ticks <= stareFrom) {
      const t = (c.ticks - turnFrom) / HORROR.turnTicks;
      // Slowly: ease in and out from his back to the lens.
      this.pose.yaw = c.facing + Math.PI * (1 - (t * t * (3 - 2 * t)));
    }
    // X1 over anything he says; a second time within 4 minutes he stares in silence (the anti-repetition rule).
    if (c.ticks === stareFrom + 1 && now >= (this.spoke.get('X1') ?? -Infinity) + TALK.repeatTicks) this.say('X1', now, 0, 'urgent');
    if (c.ticks < end) return;
    // Down, and the hunt starts here.
    this.ceiling = undefined;
    this.huntFrom(c.room);
  }

  /** M-029 step 2, the fake voice (horror act): now and then one of his lines comes from a room he is not in, the one
   *  nearest a player with nobody in it (so it is heard, and looks like a lure). The TV still shows where he is. At
   *  most once per 90 s; only when he is quiet and free (not in a hunt's chase, a lecture or the red room). */
  private fake(world: World) {
    const now = world.round.elapsed;
    // M-053: not on the floors either: his hunt lines are the warning there.
    if (world.round.act !== 3 || this.sweep || this.guard || this.pen || this.freeTalk || now < this.fakedAt + HORROR.fakeTicks || now < this.quietUntil) return;
    // Never right on top of another line of his: it must sound like a second voice, not his next sentence.
    if (now < this.lineAt + TALK.fakeGapTicks) return;
    if (this.busy || this.reading || inRed(this.pose) || this.random() * HORROR.fakeMeanTicks >= 1) return;
    const players = world.players.filter((p) => p.connected && !inRed(p));
    if (!players.length) return;
    const mine = roomAt(this.pose);
    const taken = new Set(players.map((p) => roomAt(p)));
    const patrol = landmarks.patrol as Record<string, Point>;
    let best: { room: RoomId; d: number } | undefined;
    for (const { id } of rooms) {
      if (id === mine || id === RED.door || taken.has(id) || !patrol[id]) continue;
      const d = Math.min(...players.map((p) => Math.hypot(p.x - patrol[id].x, p.z - patrol[id].z)));
      if (!best || d < best.d) best = { room: id, d };
    }
    if (!best || !this.sayFrom(this.pools.fake, now, 'news')) return;
    this.line = { ...this.line!, from: { ...patrol[best.room] } };
    this.fakedAt = now;
    this.fakes++;
  }

  /** The round is won: his last word, back in his normal voice, over anything he was saying. */
  concede(now: number) {
    this.grip = this.slap = this.smack = this.slip = this.flung = undefined;
    this.line = { id: 'L24', n: ++this.lines, tick: now };
  }

  /** Back to what the act asks for: the routine in acts 1–2, the hunt in act 3. */
  private carryOn(world: World) {
    this.check = undefined;
    if (this.ends) { this.state = 'Carry'; this.path = []; this.going = ''; return; }
    if (this.guard && !inRed(this.pose)) { this.backToGuard(); return; }
    if (this.visit && !inRed(this.pose)) { this.nextRoom(); return; }
    // Still inside the red room (a chase there came to nothing): walk out first.
    if (inRed(this.pose)) {
      this.state = 'RedCheck';
      this.errand = 2;
      this.path = route(this.pose, redPoints.entry);
      return;
    }
    if (this.cycle === 'release') this.travel('Tea', landmarks.lecture.sebi);
    else if (world.round.act === 3 || this.cycle === 'hunt') this.hunt();
    else this.travel('Routine', this.destination);
  }

  /** Free to change phase: walking his routine or the flat, not dealing with anyone, not on an errand. */
  private free(world: World) {
    return !this.busy && !this.reading && !inRed(this.pose)
      && (this.state === 'Routine' || this.state === 'Hunt' || this.state === 'Investigate' || this.state === 'Tea')
      && !(world.round.act === 3 && world.red.thermostat === 'wall');
  }

  /** The rhythm (fun pass B). Runs every tick before his state machine. */
  private rhythm(world: World) {
    // M-054: behind a barricaded door his time stands still. M-096: at the front door too: the next hunt only waits.
    if (this.state === 'Locked' || this.state === 'Visitor') return;
    if (this.guard) { this.guarding(world); return; }
    if (this.sweep) { this.sweeping(); return; }
    const now = world.round.elapsed, act = world.round.act;
    if (this.cycleLeft > 0) this.cycleLeft--;
    // M-089: enough of them for now: a hunt ends, and the next one waits.
    if (this.cycle === 'hunt' && !this.keen && !this.check?.follow) this.cycleLeft = 0;
    if (this.cycleLeft > 0) return;
    if (this.cycle === 'calm') {
      if (!this.free(world) || this.state === 'Tea' || !this.keen || act < 3 && this.roamed >= this.roams) return;
      this.roamed++;
      // M-029 step 4: in act 3, once or twice, the calm ends with him on a ceiling instead of the usual signs.
      if (act === 3 && this.ceilings < HORROR.ceilings && (this.ceilings === 0 || this.random() < .5) && this.climb(world)) return;
      // Signs: he stops, the lights around him flicker, a warning line; time to hide.
      this.cycle = 'signs';
      this.cycleLeft = this.span(act === 3 ? CYCLE.signsHorror : CYCLE.signs);
      this.check = this.lure = undefined;
      this.state = 'Signs';
      this.path = [];
      // Act 3: shorter signs, and quieter.
      this.sayFrom(this.pools.warning, now, 'urgent', act === 3);
      this.huntCaught = false;
    } else if (this.cycle === 'signs') {
      if (this.state !== 'Signs') { if (!this.free(world)) return; }
      this.cycle = 'hunt';
      this.cycleLeft = this.span(this.huntSpan);
      this.hunt();
      this.pause = 0;
    } else if (this.cycle === 'hunt') {
      // A chase or a lecture in progress finishes first; the lecture itself sends him to the tea.
      if (this.busy || this.state === 'RedCheck') return;
      // The end of a hunt is news like its start: outside the budget, but never over a sentence.
      // (Queued while he finishes a sentence counts too: it plays a moment later.)
      if (!this.huntCaught && (this.sayFrom(this.pools.lost, now, 'news') || this.queued?.pool === this.pools.lost)) this.lostLines++;
      else if (!this.huntCaught) this.lostMissed++;
      this.release(world);
    } else {
      this.cycle = 'calm';
      this.cycleLeft = this.span(act === 3 ? CYCLE.calm : this.levels[act].calm);
      this.cycles++;
      if (this.state === 'Tea') this.carryOn(world);
    }
  }

  /** The release: off to the kitchen for tea; nobody is caught until it is drunk. */
  private release(world: World) {
    this.cycle = 'release';
    this.cycleLeft = this.span(CYCLE.release);
    this.check = this.lure = undefined;
    if (!this.busy) this.travel('Tea', landmarks.lecture.sebi);
    void world;
  }

  private resume(world: World, stay = false) {
    // M-053: whatever came of it, he has had enough of this floor.
    if (this.sweep) this.sweep.over = true;
    this.haunt?.when.chased(world.round.elapsed);
    const thermostat = this.resumeThermostat;
    this.resumeThermostat = false;
    // (A lecture they asked for earns no peace, nor does running away.)
    if (this.target) this.spare([this.target], world.round.elapsed + (world.round.act === 3 || this.asked || !this.lecture ? HUNT.spareTicks : this.level.peaceTicks));
    this.target = null;
    this.holding = false;
    this.trail = [];
    this.lecture = undefined;
    this.state = 'Routine';
    if (stay) return;
    if (thermostat && world.round.act < 3 && this.cycle !== 'release') this.travel('GoToThermostat', this.dial(world));
    else this.carryOn(world);
  }

  /** Sebi saw `player` use something in front of him: he comes for their ear. */
  prank(player: Player) {
    // M-026: the tea is a safe window, pranks included.
    if (this.busy || this.reading || this.watching || this.cycle === 'release' || this.state === 'Leave' || !this.seen.includes(player.character) || this.barred.includes(roomAt(player))
      || (this.spared.get(player.character) ?? 0) > this.lastTick || this.leaving(player.character)) return false;
    if (this.act < 3 && !this.level.strict) { this.sayFrom(this.pools.tease, this.lastTick, 'news'); return false; }
    if (!this.keen) return false;
    this.startChase(player);
    return true;
  }

  /** "Ia-l la vorbă": a player walked up to him and asked for it. He takes the ear on the spot. */
  talk(player: Player) {
    if (!this.approachable || this.cut(player) || this.act === 3 && this.lockup.used || Math.hypot(player.x - this.pose.x, player.z - this.pose.z) > LECTURE.talk) return false;
    if (this.weary(player.character)) return false;
    this.askedAt.set(player.character, this.lastTick);
    this.startChase(player, true);
    this.grab(player);
    this.asked = true;
    // M-053: he was with somebody: no "where are you" on his way out.
    if (this.sweep) this.huntCaught = true;
    return true;
  }
  /** M-089: when each player last got him talking; again only after LECTURE.askTicks. */
  private askedAt = new Map<Character, number>();
  weary(character: Character) { return this.act < 3 && this.lastTick - (this.askedAt.get(character) ?? -Infinity) < LECTURE.askTicks; }
  /** M-027: the fuse, or the window trap (`slip`): he stands still for `ticks`. Not while he holds or lectures someone,
   *  carries the thermostat or stares. */
  /** M-027: put him back on free floor (a barricade's leaf shut where he stood). */
  place(at: Point) {
    this.slip = undefined;
    if (this.jig) this.jig = { ...this.jig, x: at.x, z: at.z };
    this.pose.x = at.x;
    this.pose.z = at.z;
  }

  /** M-067: on his back: turned to where there is the most floor behind him and in front, at best the way he goes anyway. */
  private fall() {
    let best = -Infinity, yaw = this.pose.yaw, far = 0;
    for (let i = 0; i < 12; i++) {
      const off = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 6, to = this.pose.yaw + off, front = freeAlong(this.pose, to, 1, this.shutDoors);
      const score = front + freeAlong(this.pose, to + Math.PI, .8, this.shutDoors) / .8 - Math.abs(off) * .1;
      if (score > best) { best = score; yaw = to; far = Math.min(SLIP_FAR, front); }
    }
    this.pose.yaw = yaw;
    this.slip = { tick: this.lastTick, x: this.pose.x, z: this.pose.z, yaw, far: Math.round(far * 100) / 100 };
  }
  /** Getting up takes him a step on; the picture has him there already. */
  private sliding(now: number) {
    if (!this.slip) return;
    const t = now - this.slip.tick, { x, z, yaw, far } = this.slip;
    if (t >= ITEMS.slipTicks + STRIKE_OUT) { this.slip = undefined; return; }
    if (this.stunned <= 0) return;
    const k = Math.min(1, t / (ITEMS.slipTicks - 5)) * far;
    Object.assign(this.pose, { x: x - Math.sin(yaw) * k, z: z - Math.cos(yaw) * k, yaw });
  }
  private shutDoors: string[] = [];

  stun(ticks: number, why: 'fuse' | 'slip' = 'fuse') {
    // M-110: on the oil he falls in a chase too, and has lost them.
    const chasing = why === 'slip' && this.state === 'EjectPlayer' && !this.holding && !this.slap;
    if (this.stunned > 0 || this.busy && !chasing && !this.loose) return false;
    if (this.loose) this.blowAt += ticks; else if (chasing) { this.shake(ticks + HUNT.spareTicks); this.seen = []; }
    this.stunned = ticks;
    if (why === 'slip') { this.fall(); this.sayFrom(this.pools.slip, this.lastTick, 'urgent'); }
    else this.say('F1', this.lastTick, 0, 'urgent');
    return true;
  }

  // ── M-054: the finds of the floors ─────────────────────────────────────────────────────────────────────────────
  /** Glitter or spray: he stops for `ticks`, on his way to somebody's ear too (not with it in his hand), and lets them be.
   *  `line` comes `after` ticks later. */
  halt(ticks: number, line: string, after = 0) {
    const chasing = this.state === 'EjectPlayer' && !this.holding;
    if (this.stunned > 0 || this.busy && !chasing && !this.loose) return false;
    if (this.loose) this.blowAt += ticks; else if (chasing) this.shake(ticks + HUNT.spareTicks);
    this.stunned = ticks;
    this.seen = [];
    if (after) {
      this.quietUntil = this.lastTick + after;
      this.queued = { line, until: this.lastTick + ticks };
    } else this.say(line, this.lastTick, 0, 'urgent');
    return true;
  }
  /** M-126: the saxophone: he dances to it where he stands. Never out of a hunt, a check, a scene or anything that is after somebody:
   *  it saves nobody. */
  dance(ticks: number, take: 1 | 2) {
    if (this.stunned > 0 || this.busy || this.reading || this.guard || this.sweep || this.haunt || this.pen || this.grip || this.shaken || this.slip || this.cycle !== 'calm'
      || ['Check', 'RedCheck', 'Leave', 'Tea'].includes(this.state) || inRed(this.pose) || onStairs(this.pose)) return false;
    this.stunned = ticks;
    this.seen = [];
    this.jig = { tick: this.lastTick, x: this.pose.x, z: this.pose.z, yaw: this.pose.yaw, take, ticks };
    return true;
  }
  /** The tune has broken off. */
  undance() { if (this.jig && this.stunned > 0) this.stunned = 0; this.jig = undefined; }
  private jig?: NonNullable<SebiSnapshot['dance']>;
  /** The rolling pin, by whoever he has by the ear: he lets go and stands there, dizzy. */
  hit(who: Character | null) {
    if (!who || this.state !== 'EjectPlayer' || !this.holding || this.slap || this.grip || this.target !== who) return false;
    this.shake(ITEMS.hitSpareTicks);
    this.stunned = ITEMS.hitTicks;
    this.seen = [];
    return true;
  }
  /** Whoever he was after is free, for `ticks` at least. He goes on with something else once he can move again (tick()). */
  private shake(ticks: number) {
    if (this.target) this.spared.set(this.target, Math.max(this.lastTick + ticks, this.spared.get(this.target) ?? 0));
    this.target = null;
    this.holding = this.called = false;
    this.trail = [];
    this.path = [];
    this.pull = 0;
    this.ear = undefined;
    this.state = 'Investigate';
    this.shaken = true;
  }
  private shaken = false;
  /** Somebody turned the boiler up: he says so, unless he is in the middle of something. */
  boiler() { if (!this.busy && !this.reading && this.stunned <= 0 && this.state !== 'Check') this.say('I9', this.lastTick, 0, 'news'); }

  /** M-027: a player hands him a tea: he sits down with it on the spot (the release, ITEMS.teaTicks). */
  offerTea(now: number) {
    if (this.busy || this.reading || this.guard || this.stunned > 0 || this.cycle === 'release' || this.state === 'RedCheck' || this.state === 'Leave' || inRed(this.pose)) return false;
    // M-053: on a floor he drinks it and goes.
    if (this.sweep) this.sweep.over = this.huntCaught = true;
    this.cycle = 'release';
    this.cycleLeft = ITEMS.teaTicks;
    this.check = this.lure = undefined;
    this.state = 'Tea';
    this.path = [];
    this.brewing = true;
    this.say('I4', now, 0, 'news');
    return true;
  }

  /** Can a player start a lecture with him right now? */
  // ── M-096: Proprietara at the front door (server/visit.ts) ────────────────────────
  private door = { x: frontDoor.x + frontDoor.w / 2 + VISIT.hisSide, z: frontDoor.z - VISIT.hisStep };
  private dismissed = false;
  /** Nobody to deal with, nothing in his hands, no hunt on or announced. */
  get idle() {
    return this.act < 3 && this.cycle === 'calm' && !this.busy && !this.reading && this.stunned <= 0 && !this.shaken && !this.guard && !this.sweep && !this.pen
      && (this.state === 'Routine' || this.state === 'Investigate') && !this.cut(this.door);
  }
  answer() {
    if (!this.idle) return false;
    this.check = this.lure = this.queued = undefined;
    this.dismissed = false;
    this.travel('Visitor', this.door);
    return true;
  }
  get answering() { return this.state === 'Visitor'; }
  get atFront() { return this.state === 'Visitor' && !this.path.length; }
  tell(id: string) { this.say(id, this.lastTick, 0, 'urgent'); }
  /** His last word to her stays the last one for a while. */
  dismiss() { this.dismissed = true; this.idleAt = this.lastTick + TALK.idleTicks; }

  get approachable() { return !this.busy && !this.reading && this.stunned <= 0; }

  /** The player Sebi is lecturing or holding by the ear cannot move or use anything. */
  /** M-029: a hunt, or a chase of a player (the director waits). */
  /** M-029: on a ceiling (the TV zooms one feed), and the room he stands in, for the director. */
  get aloft() { return this.state === 'Ceiling'; }
  get at(): Point { return this.pose; }
  get room() { return roomAt(this.pose); }
  /** M-033 B: calm, or letting go: nobody is after anybody. */
  get easy() { return (this.cycle === 'calm' || this.cycle === 'release') && !this.hunting && !this.aloft && !this.about; }
  /** M-033 B: for so many ticks he stays where he stands, unless something draws him off. */
  get stays() { return this.path.length ? 0 : this.state === 'Hunt' ? Math.max(0, this.pause) : this.state === 'Tea' ? 60 * HZ : 0; }
  /** Where his way ends. */
  get bound(): Point { return this.path.at(-1) ?? this.pose; }
  /** The spot he stands at, checking. */
  get spot() { return this.state === 'Check' ? this.check?.spot : undefined; }
  get hunting() { return this.cycle === 'hunt' || this.state === 'EjectPlayer' || !!this.guard; }

  frozen(): Character | undefined {
    if (this.flung && !this.flung.freed) return this.flung.who;
    if (this.state === 'Lecture' || this.state === 'LockUp' || (this.state === 'EjectPlayer' && this.holding)) return this.target ?? undefined;
  }

  /** In the kitchen: the takes, then a sweater. */
  private lecturing(world: World) {
    const lecture = this.lecture!;
    lecture.tick();
    const now = world.round.elapsed;
    if (!lecture.done) return;
    if (!this.asked) this.nag(now, 'news');
    this.lectures++;
    if (!this.asked) this.lectured.set(lecture.character, world.round.act);
    this.released.push({ character: lecture.character, outcome: 'sitcom', asked: this.asked, perfect: lecture.stats.wrong === 0 });
    // M-026: a catch in a hunt (or a lecture that started in the signs) ends the hunt: the release follows the lecture (he is in the kitchen, the kettle is
    // right there). A catch in the calm (a prank he saw, his room) sends him back to what he was doing.
    if (this.cycle === 'hunt' || this.cycle === 'signs') {
      this.cycle = 'release';
      this.cycleLeft = this.span(CYCLE.release);
    }
    this.resume(world);
  }
  /** Whose catch ended this tick, and how (the Room applies it: sweater, ghost, nothing). */
  /** `asked`: the player started this lecture themselves ("Ia-l la vorbă"). */
  /** `perfect`: no wrong answer (M-028 stars). */
  private released: Released[] = [];
  private asked = false;
  /** M-026: the act in which each player last had a lecture they did not ask for; the second catch of an act is a
   *  sweater instead. */
  private lectured = new Map<Character, Act>();
  private sweatered: Character | null = null;
  /** Sweaters put on instead of a lecture this round (sims and tests). */
  sweaters = 0;
  /** The round clock at his last tick (prank() comes from the Room, between ticks). */
  private lastTick = 0;
  /** M-158: true once: a visit is over, he has just turned to go. */
  takeParted() { const parted = this.parted; this.parted = false; return parted; }
  private parted = false;
  takeReleased() {
    const list = this.released;
    this.released = [];
    return list;
  }

  /** He goes for a player's ear: seen in his room, seen pranking, seen at all in the horror act, found hiding. */
  /** `same`: no new outing (they asked for it, or he saw them crawl in at the end of the last one). */
  private startChase(player: Player, same = false) {
    if (!same && this.act < 3) this.outings.push(this.lastTick);
    this.resumeThermostat = this.state === 'GoToThermostat' || this.state === 'Locked' && this.held?.state === 'GoToThermostat';
    this.held = undefined;
    this.check = this.lure = undefined;
    this.state = 'EjectPlayer';
    this.target = player.character;
    this.holding = false;
    this.lost = 0;
    this.reroute = 0;
    this.chased = 0;
    this.lastSeen = { x: player.x, z: player.z };
    this.asked = false;
    this.called = false;
    this.path = route(this.pose, player);
  }
  /** M-028: he chases a player the vote named: he knows where they are (no sight needed), unless they hide. */
  private called = false;

  /** M-028: the vote named `player`: he says the result and comes for them. Not while he is busy with someone, on an
   *  errand, in his tea, stunned, or sparing them. */
  call(player: Player, unanimous: boolean) {
    const now = this.lastTick;
    // M-126: the saxophone does not save whom they voted for.
    this.undance();
    if (!this.ejects || this.busy || this.reading || this.guard || this.cycle === 'release' || this.stunned > 0 || this.state === 'RedCheck' || this.state === 'Leave' || inRed(this.pose) || this.cut(player) || this.barred.includes(roomAt(player))
      || (this.spared.get(player.character) ?? 0) > now || !this.keen) return false;
    this.check = this.lure = undefined;
    this.startChase(player);
    this.called = true;
    // The result's line only when he does come for them. V3 when unanimous (V1/V2 if V3 was said in the last 4
    // minutes); a line queued behind his sentence is not replaced by the fallback (review M-028).
    if (!this.sayFrom(unanimous ? this.pools.unanimous : this.pools.blame, now, 'news') && unanimous && !this.queued) {
      this.sayFrom(this.pools.blame, now, 'news');
    }
    return true;
  }

  /** The ear is his: from here the player trails him to the kitchen (player spot first, then his own, so the two
   *  end up face to face). */
  /** He has them (M-026 lecture cap): the ear and the lecture, or, for someone he already lectured this act, a sweater
   *  on the spot (slowed 20 s) and he leaves them be for as long. */
  private catch(player: Player, world: World, hiding = false) {
    // M-115a: the thermostat in one hand, the ear in the other.
    world.finale?.seize();
    const up = world.rise?.(player.character);
    if (up) player = { ...player, ...up };
    if (this.cycle === 'hunt' || this.sweep) this.huntCaught = true;
    this.caught.push(player.character);
    const wrap = this.lectured.get(player.character) === world.round.act;
    // Before a sweater only the old one: its own line follows at once, and nobody is taken to the kitchen.
    const line = !hiding ? undefined : wrap && world.round.act < 3 ? 'L16' : this.catchLine(world, true);
    if (CATCH_SLAP.on && !this.slapless && world.round.act < 3 && !this.sweep) {
      const now = world.round.elapsed;
      this.slap = { player, tick: now, wrap, line, ticks: CATCH_SLAP.ticks };
      this.smack = { victim: player.character, tick: now };
      this.holding = true;
      this.path = [];
      this.pose.yaw = Math.atan2(-(player.x - this.pose.x), -(player.z - this.pose.z));
      return;
    }
    // M-067: from 16 °C on his attack, then the same as ever.
    if (CATCH_SLAP.on && !this.slapless && world.round.act === 3) {
      const now = world.round.elapsed, doomed = this.lockup.used && !world.mercy;
      this.pose.yaw = Math.atan2(-(player.x - this.pose.x), -(player.z - this.pose.z));
      this.slap = { player, tick: now, wrap: false, line, ticks: STRIKE.ticks, doomed, world };
      this.smack = { victim: player.character, tick: now, strike: !doomed && this.pullable(player, world.closed) || { kind: 'scratch' } };
      this.holding = true;
      this.path = [];
      return;
    }
    if (line) this.say(line, world.round.elapsed, 0, 'urgent');
    this.keep(player, world, wrap);
  }
  /** M-067: the arm pull, when there is floor for it the way he goes with them; undefined: something else. */
  private pullable(player: Player, closed: string[]): Strike | undefined {
    if (this.random() >= STRIKE.share) return undefined;
    const way = (inRed(this.pose) ? route(this.pose, redPoints.entry) : this.wayBack()).find((p) => Math.hypot(p.x - this.pose.x, p.z - this.pose.z) > .4);
    if (!way) return undefined;
    const x = way.x - this.pose.x, z = way.z - this.pose.z, yaw = Math.atan2(-x, -z), from = Math.atan2(-(this.pose.x - player.x), -(this.pose.z - player.z));
    if (Math.abs(Math.atan2(Math.sin(yaw - from), Math.cos(yaw - from))) > STRIKE.turn) return undefined;
    // His clip starts .3 m past the middle, theirs .7 m before it.
    const at = { x: this.pose.x + Math.sin(yaw) * .3, z: this.pose.z + Math.cos(yaw) * .3 };
    if (freeAlong(at, yaw, STRIKE.free, closed) < STRIKE.free || freeAlong(at, yaw + Math.PI, .75, closed) < .75) return undefined;
    return { kind: 'pull', ...at, yaw };
  }
  /** M-067: one of M-033's scares shows this catch: no attack over it, he has them in the same tick (the blood on their glass goes
   *  by what they are held by). */
  spareStrike() {
    if (!this.slap?.world || !this.smack?.strike) return;
    this.smack = undefined;
    this.slapped(this.slap.world);
  }
  /** M-085: what he says when he has somebody: `hiding`, out of a hiding place (there is always a line), or after a chase
   *  (none while he is still speaking, nor within 4 minutes of the same one). */
  private catchLine(world: World, hiding: boolean): string | undefined {
    const now = world.round.elapsed;
    if (!hiding && now < this.quietUntil) return undefined;
    // Not a Pool: which ones fit changes from catch to catch, and a line that never fits again must not keep the others waiting.
    const fit = CATCH_LINES.filter((line) => (hiding ? line !== 'N2' : line !== 'L16') && (line !== 'N3' || world.round.act < 3));
    if (fit.every((line) => this.usedCatch.has(line))) for (const line of fit) this.usedCatch.delete(line);
    const open = fit.filter((line) => !this.usedCatch.has(line) && (this.freeTalk || now >= (this.spoke.get(line) ?? -Infinity) + TALK.repeatTicks));
    const id = open.includes('L16') ? 'L16' : open[Math.floor(this.random() * open.length)] ?? (hiding ? 'L16' : undefined);
    if (id) this.usedCatch.add(id);
    return id;
  }
  private usedCatch = new Set<string>();
  /** M-128: somebody he has for good, unless they tear loose: until it began, and once it is over. */
  private grip?: { player: Player; loose?: boolean; /** M-182: ticks he has been pulling them to where there is room for it. */ pulled?: number; to?: Point };
  /** They fight for it: not his, and not free. */
  get gripping() { return !!this.grip; }
  get pulled() { return this.grip?.pulled ?? 0; }
  /** M-199: he has pulled them as far as there is a way. */
  get pullEnds() { return !!this.grip?.pulled && !this.path.length; }
  private fight(world: World) {
    const { player, loose } = this.grip!, who = player.character;
    if (loose === undefined) {
      const to = world.struggle!(who), grip = this.grip!;
      if (typeof to !== 'object') return;
      // M-182: not in here: he pulls them along, at a walk, and they fight once they are there.
      // (On the way another place may turn out nearer.)
      if (!grip.to || Math.hypot(grip.to.x - to.x, grip.to.z - to.z) > .01) { this.path = route(this.pose, to); grip.to = { x: to.x, z: to.z }; }
      grip.pulled = (grip.pulled ?? 0) + 1;
      this.walk(world.closed, true);
      const dx = this.pose.x - player.x, dz = this.pose.z - player.z, far = Math.hypot(dx, dz), step = Math.max(0, far - .5) / (far || 1);
      grip.player = { ...player, x: player.x + dx * step, z: player.z + dz * step, yaw: Math.atan2(-dx, -dz) };
      return;
    }
    this.grip = undefined;
    if (!loose) { this.holding = false; this.lose([who]); this.resume(world); return; }
    // Torn out of his hand he goes down, as on the oil, and lets them be for a while.
    this.lockup.release([who], this.lastTick);
    this.shake(0);
    // All of them, whoever is hidden just now too.
    for (const c of CHARACTERS) { const until = this.lastTick + (c === who ? STRUGGLE.spareTicks : STRUGGLE.othersTicks); this.torn.set(c, until); this.spare([c], until); }
    this.holding = false;
    this.seen = [];
    this.stunned = ITEMS.slipTicks;
    this.fall();
  }
  /** The game stands still for a tick: so does his time away from Baia 2. */
  still() { if (this.lockup.shut) this.lockup.until++; }
  /** M-130: behind a door that is chained; and whom he leaves in peace for now. */
  get trapped() { return !!this.pen || this.state === 'Locked'; }
  spares(who: Character) { return (this.spared.get(who) ?? 0) > this.lastTick; }
  /** M-130: a scene of act 1 has him: where he stands this tick, and what he may say now, one of `lines`. */
  play(now: number, at: Intent, lines?: readonly string[]) {
    this.lastTick = now;
    this.post = undefined;
    Object.assign(this.pose, at);
    const open = lines?.filter((line) => this.freeTalk || now >= (this.spoke.get(line) ?? -Infinity) + TALK.repeatTicks);
    if (open?.length) this.say(open[Math.floor(this.random() * open.length)], now, 0, 'urgent');
  }
  /** It is over: they got away and he has had enough of them, the radiators and the taps for a while; or he has them, as any catch. */
  played(player: Player, away: boolean) {
    if (!away) { this.startChase(player, true); this.called = true; return; }
    const rest = this.lastTick + this.level.restTicks;
    for (const kind of ['radiator', 'water'] as const) this.lureAt[kind] = Math.max(this.lureAt[kind] ?? 0, rest);
    this.resumeThermostat = this.state === 'GoToThermostat';
    this.check = this.lure = undefined;
    this.target = player.character;
    this.shake(this.level.peaceTicks);
  }
  struggled(loose: boolean) { if (this.grip) this.grip.loose = loose; }
  /** Where the scene has them both. */
  stand(his: Point & { yaw: number }, theirs: Point & { yaw: number }) {
    this.post = undefined;
    Object.assign(this.pose, his);
    if (this.grip) this.grip.player = { ...this.grip.player, ...theirs };
  }
  /** M-180: a chase of the story can have him: he has nobody in his hands and is no part of another scene. Out of the flat after 16 °C he comes in for it. */
  get seizable() {
    return this.ejects && !this.flung && (!this.busy || this.gone || !!this.sweep && this.state === 'Stairs') && !this.guard && !this.slap && !this.grip && !this.held && !this.nabbed && !this.lockup.shut && this.stunned <= 0 && !this.aloft
      && (this.sweep === undefined || !!this.haunt || !!this.post || this.state === 'Stairs');
  }
  // ── M-201: he tears somebody out of their hiding place (server/flung.ts).
  private flung?: Fling & { player: Player; freed?: true; last?: Point };
  /** He is there, wherever he was: nobody has seen him come. */
  tears(it: Fling, player: Player, now: number) {
    this.seize(now);
    this.shaken = this.warned = false;
    this.state = 'Investigate';
    this.arrived = false;
    this.path = [];
    this.target = null;
    this.flung = { ...it, player };
    this.smack = { victim: it.who, tick: now, strike: it.strike };
    this.pulls(now);
  }
  private pulls(now: number) {
    const { strike, view, player } = this.flung!, { his, theirs } = places(strike, (now - view.tick) / HZ);
    this.pose = { ...his, yaw: strike.yaw };
    Object.assign(player, blocked(theirs, this.shutDoors) ? {} : theirs, { yaw: strike.yaw });
  }
  /** Every tick of it: the pull, then he stands there, then he is after them. No catch: nothing of it counts. */
  private flings(world: World) {
    const it = this.flung!, now = world.round.elapsed;
    if (now < it.view.until) { this.pulls(now); return true; }
    it.freed = true;
    const player = world.players.find((p) => p.character === it.who);
    // He looks after them for as long as he sees them.
    const seen = !!player?.connected && !this.cut(player) && !world.barred?.includes(roomAt(player)) && sees(this.pose, player, world.closed, world.dark, 14, Math.PI);
    if (seen) it.last = { x: player.x, z: player.z };
    if (it.last) { const turn = Math.atan2(-(it.last.x - this.pose.x), -(it.last.z - this.pose.z)) - this.pose.yaw; this.pose.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * .2; }
    if (now < it.view.until + FLING.stands) return true;
    this.flung = undefined;
    // After them if he still sees them; else to where he saw them last: whoever has hidden by then has got away.
    if (seen) this.startChase(player, true);
    else if (it.last) {
      // (Time enough on this visit to walk there and look round.)
      if (this.sweep) this.sweep.left = Math.max(this.sweep.left, FLING.looks);
      this.investigation = SEBI.investigateTicks;
      this.travel('Investigate', it.last);
    } else this.carryOn(world);
    return false;
  }

  // ── M-182: he is where a scene begins before it begins.
  private post?: { at: Point & { yaw: number }; until: number; /** M-193: everybody may see him there. */ open?: true };
  /** He goes to `at` on his feet and waits there, for as long as he is asked to every tick; nothing else draws him off. `from`: he is put
   *  there first (the Room: nobody sees it). True: there he stands. */
  comesTo(at: Point & { yaw: number }, from?: Point) {
    const fit = this.ends ? this.afoot && !this.grip && !this.held && !this.nabbed && !(this.state === 'EjectPlayer' && this.holding) : this.seizable;
    if (!fit) { this.post = undefined; return false; }
    const { haunt } = this;
    if (this.state === 'Stairs' && !this.offstage) return false;
    if (this.offstage) {
      if (!from) return false;
      if (haunt) Object.assign(haunt, { at: this.lastTick, sign: undefined, heed: undefined });
      Object.assign(this.sweep!, { over: false, left: 0, rooms: [] });
      this.warned = false;
    }
    this.sets(at, from);
    return !this.path.length && Math.hypot(this.pose.x - at.x, this.pose.z - at.z) < POST.near;
  }
  /** M-193: after a scene he stays in this flat: there he goes and there he stands, asked every tick, and hunts nobody meanwhile. */
  keepsTo(at: Point & { yaw: number }, from?: Point) {
    this.check = this.lure = this.slip = undefined;
    this.target = null;
    this.warned = false;
    if (this.sweep) Object.assign(this.sweep, { over: false, left: 0, rooms: [], going: 0 });
    this.sets(at, from);
    this.post!.open = true;
    return !this.path.length && Math.hypot(this.pose.x - at.x, this.pose.z - at.z) < POST.near;
  }
  private sets(at: Point & { yaw: number }, from?: Point) {
    const { post } = this;
    this.post = { at, until: this.lastTick + HZ / 2 };
    if (from) this.pose = { x: from.x, z: from.z, yaw: at.yaw };
    // (M-188: and again if he has got nowhere.)
    if (from || !post || Math.hypot(post.at.x - at.x, post.at.z - at.z) > .05 || !this.path.length && !(this.lastTick % HZ) && Math.hypot(this.pose.x - at.x, this.pose.z - at.z) >= POST.near) {
      this.check = this.lure = undefined;
      this.investigation = 0;
      this.resumeThermostat = this.shaken = false;
      if (!this.ends) { this.cycle = 'calm'; this.state = 'Investigate'; this.arrived = false; }
      this.path = Math.hypot(this.pose.x - at.x, this.pose.z - at.z) < .1 ? [] : route(this.pose, at);
    }
  }
  /** M-191: what he says as he does something to the heating on an errand of the story. */
  mutters(what: 'window' | 'radiator' | 'move', now: number) {
    if (what === 'window') this.say('L04', now, 0, 'news'); else this.sayFrom(what === 'move' ? this.pools.move : this.pools.radiator, now, 'news');
  }
  /** M-182: he is on his way to where a scene begins, or stands there. */
  get waits() { return !!this.post; }
  /** M-182: out of the flat: he is nowhere anybody could see him (M-188: nor on the flight, coming or going). */
  get offstage() { return !!this.sweep && (this.state === 'Stairs' && (!!this.haunt || !this.warned && !this.sweep.going) || !!this.haunt?.sign); }
  /** Every tick of it. False: he is his own man again. */
  private posted(world: World) {
    const { post } = this;
    if (!post) return false;
    if (this.lastTick > post.until) {
      this.post = undefined;
      // (Behind a door that does not open nobody has seen him: he was never there.)
      if (this.sweep && !this.ends) { if (this.cut(this.pose)) { this.goDown(); this.sweep.going = 0; } else this.leaveFloor(); } else this.carryOn(world);
      return false;
    }
    this.walk(world.closed, world.round.act === 3);
    if (!this.path.length) { const turn = post.at.yaw - this.pose.yaw; this.pose.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * .2; }
    return true;
  }
  /** It has him: whatever he was at is over. */
  seize(now: number) {
    const { haunt } = this;
    this.post = undefined;
    this.shake(0);
    this.check = this.lure = undefined;
    this.cycle = 'calm';
    if (!haunt) { if (this.sweep) { Object.assign(this.sweep, { over: false, left: 0, rooms: [] }); this.warned = false; } return; }
    if (this.gone || haunt.sign) Object.assign(haunt, { at: now, sign: undefined, heed: undefined });
    Object.assign(this.sweep!, { over: false, left: 0, rooms: [] });
  }
  /** After 16 °C: his next visit begins now, with its signs. */
  comes() { if (this.haunt && this.gone && !this.haunt.sign) this.haunt.when.now(this.lastTick); }
  /** When he last came in after 16 °C (-Infinity: not yet). */
  get cameIn() { return this.haunt?.at ?? -Infinity; }
  /** Over: out of the flat by the front door, on his feet. */
  goes() { if (!this.flung && this.state !== 'Stairs' && this.sweep && !this.sweep.over && !this.gone && !this.guard && !this.nabbed) { this.shaken = false; this.leaveFloor(); } }
  /** M-185: a scene of somebody else's begins in the hall while he is after them there: behind its cut he is down the stairs. */
  withdraws() { if (!this.sweep || this.guard || this.nabbed) return; this.seize(this.lastTick); this.target = null; this.sweep.over = true; this.goDown(); }
  /** M-165, the ending: he is on his feet and after whoever has the thermostat, with nobody in his hands. */
  get afoot() { return this.loose && this.stunned <= 0 && this.floored < this.lastTick && this.lastTick >= this.grace; }
  /** Over something in his way, on his back (`tick`: the round's clock, his own stands still meanwhile). */
  tumble(tick: number, yaw: number) { this.pose.yaw = yaw; this.slip = { tick, x: this.pose.x, z: this.pose.z, yaw, far: 0 }; }
  /** It is over and they got away: on with what he does, and he lets them be until then (the round's clock: his own stood still). */
  leaveBe(who: Character, until: number) {
    this.slip = undefined;
    this.shake(0);
    this.spare([who], until);
  }
  /** A scene left him on the floor: he lies there still, his head the way it lay, and gets up (`RISES` ticks of his fall are over). */
  rises(now: number, at: Point & { yaw: number }) {
    const { yaw } = at;
    Object.assign(this.pose, at);
    this.slip = { tick: now - RISES, x: this.pose.x, z: this.pose.z, yaw, far: 0 };
    this.stunned = Math.max(1, ITEMS.slipTicks - RISES);
  }
  /** The scene waits for a phone: so does his fall. */
  lies() { if (this.slip) this.slip.tick++; }
  /** He has them, `hiding`: out of a hiding place. The rest is an ordinary catch, at his next tick. */
  nab(who: Character, hiding: boolean) { this.slip = undefined; this.nabbed = { who, hiding }; }
  private nabbed?: { who: Character; hiding: boolean };
  private nabs(world: World) {
    const { who, hiding } = this.nabbed!, player = world.players.find((p) => p.character === who);
    this.nabbed = undefined;
    // Gone meanwhile: a new way from where he stands now.
    if (!player) { this.shake(0); return false; }
    this.shaken = false;
    this.startChase(player, true);
    this.catch(player, world, hiding);
    return true;
  }
  /** What becomes of whom he has. */
  private keep(player: Player, world: World, wrap: boolean) {
    // M-055: from 16 °C on, Baia 2; once that is used up, the end.
    if (world.round.act === 3) {
      if (this.lockup.used && !world.mercy && world.struggle) { this.grip = { player }; this.holding = true; this.path = []; this.fight(world); return; }
      if (this.lockup.used && !world.mercy) { this.holding = false; this.lose([player.character]); this.resume(world); return; }
      this.grab(player);
      return;
    }
    if (!wrap) this.grab(player); else this.wrap(player, world);
  }
  /** A line about the sweater, unless there was one lately (M-089). */
  private nag(now: number, kind: Kind) {
    if (!this.freeTalk && now < this.nagged + HABIT.sweaterLineTicks) return false;
    if (!this.sayFrom(this.pools.sweater, now, kind) && this.queued?.pool !== this.pools.sweater) return false;
    this.nagged = now;
    return true;
  }
  private nagged = -Infinity;
  /** The cap's sweater, on the spot. */
  private wrap(player: Player, world: World) {
    const now = world.round.elapsed;
    if (!this.nag(now, 'urgent')) { const line = this.catchLine(world, false); if (line) this.say(line, now, 0, 'urgent'); }
    this.sweatered = player.character;
    this.sweaters++;
    this.resume(world);
    // (In a hunt, resume() → carryOn() goes on hunting the others.)
    this.spared.set(player.character, now + Math.max(HABIT.capSweaterTicks, this.level.peaceTicks));
  }
  /** M-061: the slap is over: now the ear or the sweater, and what he had to say. The flip, if it came meanwhile, is next, as with
   *  anybody he had by the ear. */
  private slapped(world: World) {
    const { player, wrap, line, flip, doomed } = this.slap!;
    // M-140: with the ear in his hand they cry out first.
    const ear = !wrap && !flip && !doomed && world.round.act < 3 && this.reach(player, world);
    this.slap = undefined;
    // M-085: after a chase too, but nothing just before the sweater's line, nor to whom he keeps for good.
    const said = ear ? undefined : line ?? (wrap || flip || doomed ? undefined : this.catchLine(world, false));
    if (said && !flip) this.say(said, world.round.elapsed, 0, 'urgent');
    if (world.round.act === 3 && !flip) this.keep(player, world, false);
    else if (wrap) this.wrap(player, world);
    else if (!flip) this.grab(player);
    if (!flip) return;
    this.flip(flip.spots, world.players);
    // The stare ends when the screens' does.
    this.stare = Math.max(1, this.stare - (world.round.elapsed - flip.tick));
  }
  /** M-140: he goes for the ear (server/grab.ts), pulls at it a moment and walks off. `says`: then he has a line to say. On the whole TV page
   *  once a round. */
  private ear?: { view: GrabView; from: Point & { yaw: number }; says: boolean; line?: string };
  private filmed = false;
  private reach(player: Player, world: World) {
    const now = world.round.elapsed, taken = takeEar(player.character, this.pose, player, world.closed, now, !this.filmed);
    if (!taken) return false;
    this.filmed ||= !!taken.view.film;
    this.ear = { view: taken.view, from: { ...this.pose }, says: true, line: this.slap?.line };
    return true;
  }
  /** Is he still at it? */
  private pulling(world: World, now: number) {
    const { ear } = this;
    if (!ear) return false;
    const { view, from } = ear;
    if (!this.holding || this.target !== view.who || this.state !== 'EjectPlayer') { this.ear = undefined; return false; }
    if (now <= view.hand) {
      const u = Math.min(1, (now - view.since) / (view.hand - view.since)), k = u * u * (3 - 2 * u), turn = Math.atan2(Math.sin(view.yaw - from.yaw), Math.cos(view.yaw - from.yaw));
      this.pose = { x: from.x + (view.x - from.x) * k, z: from.z + (view.z - from.z) * k, yaw: from.yaw + turn * k };
      // From where he stands now they follow him, and he goes his way.
      if (now === view.hand) this.grab(this.trail[0]);
    }
    if (ear.says && now >= view.hand + GRAB.says && !world.chat?.includes(view.who)) {
      ear.says = false;
      const line = ear.line ?? this.catchLine(world, false);
      if (line) this.say(line, now, 0, 'urgent');
    }
    // (A little longer for his line: theirs may last.)
    if (!ear.says && now >= view.until || now >= view.until + 6 * HZ) this.ear = undefined;
    return now < view.until;
  }
  /** They cry out over whatever he was saying (server/chatter.ts). */
  cryOut() {
    if (this.line && this.lastTick < this.quietUntil) this.line = { ...this.line, off: this.lastTick };
    this.quietUntil = Math.min(this.quietUntil, this.lastTick);
    this.queued = undefined;
  }
  /** Where the two of them are on their way to: no door shuts there. */
  get reaching(): Point[] {
    if (!this.ear || this.lastTick >= this.ear.view.until) return [];
    const { view, from } = this.ear, to = hips(view.who, view, view.yaw, 1), start = this.trail[0] ?? to;
    return [0, .25, .5, .75, 1].flatMap((k) => [{ x: from.x + (view.x - from.x) * k, z: from.z + (view.z - from.z) * k }, { x: start.x + (to.x - start.x) * k, z: start.z + (to.z - start.z) * k }]);
  }
  /** Whom he is slapping. */
  get slapping() { return this.slap?.player.character ?? (this.flung && !this.flung.freed ? this.flung.who : undefined); }
  /** M-067: whom he is about to keep for good. */
  get dooming() { return this.slap?.doomed ? this.slap.player.character : this.grip?.player.character; }

  /** M-028: everyone he caught since the last call (the ear or the cap's sweater; not a lecture someone asked for). */
  private caught: Character[] = [];
  takeCaught() {
    const list = this.caught;
    this.caught = [];
    return list;
  }
  /** Who got the cap's sweater this tick (the Room slows them). */
  takeSweatered() {
    const who = this.sweatered;
    this.sweatered = null;
    return who;
  }

  private grab(player: Point) {
    this.holding = true;
    this.led = 0;
    // He pulls them to him first (two steps a tick, a yank), standing still until they are an arm (EJECT.trail)
    // away; from there they follow his footsteps. Never a jump onto his path.
    const step = SEBI.walk / HZ, lag = Math.round(EJECT.trail / step);
    // Along free floor (around the bed they crawled out from), in points a step apart.
    const corners = [{ x: player.x, z: player.z }, ...route(player, this.pose)];
    this.trail = [corners[0]];
    for (let i = 1; i < corners.length; i++) {
      const from = corners[i - 1], to = corners[i];
      const pieces = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step);
      for (let k = 1; k <= pieces; k++) this.trail.push({ x: from.x + (to.x - from.x) * k / pieces, z: from.z + (to.z - from.z) * k / pieces });
    }
    this.pull = Math.max(0, this.trail.length - 1 - lag);
    // Caught in the red room: out through its door first (see the arrival of 'EjectPlayer').
    this.path = inRed(this.pose) ? route(this.pose, redPoints.entry)
      : this.wayBack();
  }
  /** With somebody by the ear: to the kitchen, from 16 °C on to Baia 2. */
  private wayBack() {
    return this.act === 3 ? route(this.pose, doorSide(LOCKUP.room).hall) : [...route(this.pose, landmarks.lecture.player), landmarks.lecture.sebi];
  }
  /** Ticks of this walk so far. */
  private led = 0;

  // ── M-055: Baia 2 ──────────────────────────────────────────────────────────────────────────────────────────────
  readonly lockup: Lockup;
  private guard?: Guard;
  /** M-108: where he last saw whom he hunts after the light. */
  private quarryAt?: Point;
  /** He goes from door to door, or puts somebody in: nothing else is on his mind. */
  private get watching() { return !!this.guard && this.guard.stage !== 'hunt'; }
  /** The sweep, while it is what he is here for. */
  private get visit() { return this.guard ? undefined : this.sweep; }

  private lose(who: readonly Character[]) {
    for (const character of who) this.released.push({ character, outcome: 'ghost', asked: false, perfect: false });
    this.lockup.release(who, this.lastTick);
  }
  private letGo(who: readonly Character[]) {
    for (const character of who) this.released.push({ character, outcome: 'free', asked: false, perfect: true });
    this.spare(who, this.lastTick + LOCKUP.spareTicks);
    this.lockup.release(who, this.lastTick);
  }

  private stage(stage: Guard['stage']) {
    const now = this.lastTick;
    this.guard ??= { stage, since: now, end: Infinity, way: [], at: LOCKUP.room, stand: 0, trip: [], used: new Set(), heard: now, deaf: false, looked: 0, calm: 0 };
    this.guard.stage = stage;
    this.guard.since = now;
    return this.guard;
  }

  /** At Baia 2 with somebody by the ear: in with them. */
  private putIn(world: World) {
    const held = this.captive();
    this.ejections++;
    this.holding = false;
    this.cycle = 'calm';
    this.check = this.lure = undefined;
    this.state = 'LockUp';
    this.path = [];
    this.lockup.shut = false;
    const guard = this.stage('put'), { hall, inside } = doorSide(LOCKUP.room);
    this.pose.yaw = hall.yaw;
    const from = held ?? hall;
    guard.way = [{ x: from.x, z: from.z }, { x: inside.x, z: hall.z + (inside.z - hall.z) * .4 }, inside, freeNear(landmarks.patrol[LOCKUP.room], world.closed)];
  }

  /** The door shuts on whoever is in there. */
  private lockIn(world: World) {
    const now = world.round.elapsed, who = this.target ?? undefined;
    const inside = world.lockIn?.(who) ?? [...new Set([...who ? [who] : [], ...world.players.filter((p) => !inRed(p) && roomAt(p) === LOCKUP.room).map((p) => p.character)])];
    if (!world.closed.includes(LOCKUP.room)) world.closed.push(LOCKUP.room);
    this.letGo(this.lockup.close(inside, who, now, world.solo ? LOCKUP.limitSoloTicks : LOCKUP.limitTicks));
    this.target = null;
    this.resumeThermostat = false;
    this.trail = [];
    this.state = 'LockUp';
    this.path = [];
    this.stage('leave');
    this.say('G1', now, TALK.repeatTicks / HZ, 'urgent');
  }

  /** The walk there takes too long: dark, the door slams, and they are inside. */
  private cutShort(world: World) {
    this.lockup.cut = world.round.elapsed;
    this.ejections++;
    this.holding = false;
    this.pull = 0;
    this.cycle = 'calm';
    this.check = this.lure = undefined;
    this.pose = { ...doorSide(LOCKUP.room).hall };
    this.lockIn(world);
  }

  /** Whatever took him off it is over: on with it. */
  private backToGuard() {
    const guard = this.guard!;
    this.lure = undefined;
    if (guard.stage === 'hunt') this.hunt();
    else { this.stage('watch'); this.stopAt(guard.at); }
  }

  private stopAt(room: RoomId, ticks = this.span(LOCKUP.stop)) {
    const guard = this.guard!;
    guard.at = room;
    guard.stand = ticks;
    this.travel('Watch', doorSide(room).hall);
  }

  /** One to three other doors, never the same way twice, and back at Baia 2 in time. */
  private trip(world: World): RoomId[] {
    const guard = this.guard!, home = doorSide(LOCKUP.room).hall, speed = SEBI.walk / HZ;
    const others = rooms.map((room) => room.id).filter((id) => id !== 'hall' && id !== LOCKUP.room && !world.barred?.includes(id));
    const known = new Map<string, number>();
    const steps = (a: Point, b: Point) => {
      const key = [a.x, a.z, b.x, b.z].join();
      let ticks = known.get(key);
      if (ticks === undefined) known.set(key, ticks = route(a, b).length * SEBI.grid / speed + LOCKUP.stop[1] * HZ);
      return ticks;
    };
    let spare: RoomId[] = [];
    for (let i = 0; i < 80; i++) {
      const left = [...others], list: RoomId[] = [], count = 1 + Math.floor(this.random() * 3);
      while (list.length < count) list.push(left.splice(Math.floor(this.random() * left.length), 1)[0]);
      let at: Point = home, ticks = -LOCKUP.stop[1] * HZ;
      for (const p of [...list.map((id) => doorSide(id).hall), home]) { ticks += steps(at, p); at = p; }
      // Not to the door next to it first: his steps go away.
      const first = doorSide(list[0]).hall;
      if (ticks > LOCKUP.passTicks - HZ / 2 || Math.hypot(first.x - home.x, first.z - home.z) < 2) continue;
      if (guard.used.has(list.join())) { spare = list; continue; }
      guard.used.add(list.join());
      return list;
    }
    return spare.length ? spare : ['kitchen'];
  }

  /** Ear to the door, then on to the next one. */
  private atDoor(world: World) {
    const guard = this.guard!, now = world.round.elapsed, here = guard.at === LOCKUP.room;
    if (now < guard.calm) return;
    this.pose.yaw = doorSide(guard.at).hall.yaw;
    if (here && !this.lockup.shut) {
      // It stands open. He looks in; what he sees he goes after, and with nobody there he gives up.
      if (++guard.looked < LOCKUP.lookTicks) return;
      // Whoever he leaves alone for longer than that look (free once already) does not keep him standing there.
      const spared = (p: Player) => this.spared.get(p.character) ?? 0;
      const player = world.players.find((p) => p.connected && this.lockup.state(p.character) === 'out' && !this.cut(p) && this.sight(p, world)
        && !this.lockup.dazzled(p.character) && spared(p) <= now + LOCKUP.lookTicks);
      if (player && spared(player) <= now) this.startChase(player); else if (!player) this.endGuard(world);
      return;
    }
    if (here) this.say('G2', now, 0, 'news');
    if (--guard.stand > 0 || here && now < this.quietUntil && this.line?.id === 'G2') return;
    let next = guard.trip.shift();
    if (!next && here) { guard.trip = this.trip(world); next = guard.trip.shift(); }
    this.stopAt(next ?? LOCKUP.room);
  }

  /** Every tick while somebody is in there, or not free yet. */
  private guarding(world: World) {
    const guard = this.guard!, now = world.round.elapsed, jail = this.lockup, { hall } = doorSide(LOCKUP.room);
    // From the red room only once he is back in the hall: nothing leads from there to here.
    if (jail.gave !== undefined && !inRed(this.pose)) this.burst(world);
    const since = now - guard.since;
    if (guard.stage === 'put') {
      if (!this.path.length && world.locked?.includes(LOCKUP.room)) {
        // Boards or a chain on it: they go first.
        if (since >= LOCKUP.breakTicks) { world.unbar?.(LOCKUP.room); guard.since = now; }
        return;
      }
      const at = world.closed.indexOf(LOCKUP.room);
      if (at >= 0) world.closed.splice(at, 1);
      if (since >= LOCKUP.putTicks) this.lockIn(world);
    } else if (guard.stage === 'leave') {
      if (since < HZ * .6 || now < this.quietUntil && this.line?.id === 'G1') return;
      this.stage('watch');
      guard.at = LOCKUP.room;
      guard.trip = this.trip(world);
      guard.heard = jail.bang ?? now;
      this.stopAt(guard.trip.shift()!);
    } else if (guard.stage === 'watch') {
      if (now < guard.calm) {
        if (this.state === 'Flee' && !this.path.length || this.state === 'Hunt' || this.state === 'Routine') { this.state = 'Watch'; this.path = []; }
        return;
      }
      if (guard.calm) { guard.calm = 0; if (jail.active) { this.stopAt(LOCKUP.room); return; } }
      if (!jail.active) { if (!this.busy) this.endGuard(world); return; }
      const away = Math.hypot(this.pose.x - hall.x, this.pose.z - hall.z);
      if (away > LOCKUP.hear) guard.deaf = false;
      if (this.state === 'Hunt' || this.state === 'Routine') this.backToGuard();
      if (this.state !== 'Watch') return;
      if (guard.at !== LOCKUP.room || this.path.length) guard.looked = 0;
      if (!jail.shut) return;
      if (jail.until - now <= LOCKUP.passTicks && jail.until - now <= route(this.pose, hall).length * SEBI.grid / SEBI.walk * HZ + HZ / 4) {
        this.stage('collect');
        this.travel('LockUp', hall);
        return;
      }
      if (jail.bang !== undefined && jail.bang > guard.heard) {
        guard.heard = jail.bang;
        if (guard.deaf || away > LOCKUP.hear) return;
        guard.deaf = true;
        guard.trip = [];
        this.stopAt(LOCKUP.room, LOCKUP.standTicks);
      }
    } else if (guard.stage === 'collect') {
      // It gave before he had it open.
      if (!jail.shut && jail.out.length && !jail.inside.length) { this.backToGuard(); return; }
      if (this.path.length || now < jail.until) { guard.since = now; return; }
      this.pose.yaw = hall.yaw;
      if (world.locked?.includes(LOCKUP.room)) { if (since >= LOCKUP.breakTicks) { world.unbar?.(LOCKUP.room); guard.since = now; } return; }
      const at = world.closed.indexOf(LOCKUP.room);
      if (at >= 0) world.closed.splice(at, 1);
      jail.shut = false;
      if (since < LOCKUP.collectTicks) return;
      this.lose(jail.inside);
      this.endGuard(world);
    } else if (guard.stage === 'flee') {
      if (since < LOCKUP.fleeTicks) return;
      this.stage('hunt');
      guard.end = now + this.span(LOCKUP.hunt);
      this.cycle = 'hunt';
      this.cycleLeft = guard.end - now;
      this.huntCaught = false;
      this.hunt();
      this.pause = 0;
      this.say('G4', now, 0, 'news');
    } else {
      if (this.cycleLeft > 0) this.cycleLeft--;
      if (this.busy || this.state === 'RedCheck') return;
      if (now >= guard.end || !jail.out.length) this.endGuard(world);
    }
  }

  /** Everybody is free, or gone: the calm after it, or off this floor. */
  private endGuard(world: World) {
    const hunted = this.guard?.stage === 'hunt' && !this.huntCaught;
    this.guard = undefined;
    const free = [...this.lockup.inside, ...this.lockup.out];
    this.letGo(free);
    this.lockup.clear(world.round.elapsed);
    this.check = this.lure = undefined;
    this.cycle = 'calm';
    this.cycleLeft = this.span(LOCKUP.calm);
    // M-053: he goes out the way they run: not the same one again on it.
    if (this.sweep) { this.haunt?.when.chased(world.round.elapsed); this.spare(free, world.round.elapsed + SWEEP.spareTicks);
      if (inRed(this.pose)) { this.sweep.over = true; this.carryOn(world); } else this.leaveFloor();
      return;
    }
    if (hunted) this.sayFrom(this.pools.lost, world.round.elapsed, 'news');
    this.carryOn(world);
  }

  /** M-055: somebody just out of Baia 2 has their torch on him. It takes half a second, once a round. */
  private lit(world: World) {
    const now = world.round.elapsed;
    // M-093: nor while he keeps away from the door that gave: their one light is not for that.
    if (!this.guard || this.state === 'Flee' || this.lockup.gave !== undefined || now < this.guard.calm || inRed(this.pose)) return;
    for (const player of world.players) {
      if (!this.lockup.charged(player.character)) continue;
      const on = player.connected && player.character !== this.frozen() && sees(player, this.pose, world.closed, [], LOCKUP.reach, LOCKUP.angle);
      if (this.lockup.shine(player.character, on, now)) { this.flee(player, world); return; }
    }
  }

  /** Arm over his face, to the room farthest from them and not past them. Whoever he had by the ear is let go. */
  private flee(from: Player, world: World) {
    this.runFrom(from, world);
    this.stage('flee').quarry = from.character;
    this.quarryAt = { x: from.x, z: from.z };
    this.say('G3', world.round.elapsed, TALK.repeatTicks / HZ, 'urgent');
  }
  /** M-093: the door flew open: he runs from it (stunned: once he comes to), unless he is well away from it, and lets everybody be until he comes to look. */
  private burst(world: World) {
    const { hall } = doorSide(LOCKUP.room), guard = this.guard!, now = world.round.elapsed;
    this.lockup.gave = undefined;
    guard.calm = now + LOCKUP.awayTicks;
    guard.heard = now;
    guard.trip = [];
    if (this.state !== 'Flee') {
      this.runFrom(hall, world, LOCKUP.clear);
      if (Math.hypot(this.pose.x - hall.x, this.pose.z - hall.z) >= LOCKUP.clear) { this.state = 'Watch'; this.path = []; }
    }
    this.stage('watch');
  }
  /** `clear`: the room he ends in is at least this far off. */
  private runFrom(from: Point, world: World, clear = 0) {
    if (this.target) this.spare([this.target], world.round.elapsed + LOCKUP.fleeTicks);
    this.target = null;
    this.holding = this.called = false;
    this.trail = [];
    this.pull = this.stunned = 0;
    this.shaken = false;
    this.held = this.check = this.lure = undefined;
    this.cycle = 'calm';
    const away = (p: Point) => Math.hypot(p.x - from.x, p.z - from.z);
    const all = rooms.map((room) => room.id).filter((id) => id !== RED.door && !this.cutOff(id) && !world.barred?.includes(id) && !(this.lockup.shut && id === LOCKUP.room));
    const others = all.filter((id) => id !== roomAt(from));
    const ways = (others.length ? others : all)
      .map((id) => ({ far: away(landmarks.patrol[id]), path: route(this.pose, landmarks.patrol[id]) }))
      .map((way) => ({ ...way, near: Math.min(Infinity, ...way.path.map(away)) }))
      .sort((a, b) => b.far - a.far);
    const start = away(this.pose);
    this.state = 'Flee';
    this.path = (ways.find((way) => way.far >= clear && way.near >= Math.min(1, start - .15)) ?? ways.sort((a, b) => b.near - a.near)[0])?.path ?? [];
  }

  /** Chase until close enough to grab. He gives up when the player stays out of sight, or after EJECT.maxTicks:
   *  then he looks where he saw them last (and, from act 2, into the hiding spot they slipped into). */
  private chase(world: World) {
    const player = world.players.find((p) => p.character === this.target);
    // M-054: nor through a barricaded door.
    const barred = !!player && (!!world.barred?.includes(roomAt(player)) || this.cut(player));
    const visible = !!player?.connected && !barred && (this.called || this.sight(player, world));
    if (player && visible) this.lastSeen = { x: player.x, z: player.z };
    this.lost = visible ? 0 : this.lost + 1;
    if (!player?.connected || barred || this.lost > EJECT.lostTicks || ++this.chased > (this.called ? VOTE.callTicks : EJECT.maxTicks[world.round.act])) {
      // He knows the hiding spot only if he watched them crawl in (he saw them a tick ago).
      // A player the vote named who hides is not looked for (he only knew where they stood, review M-028).
      const spot = !this.called && this.target && this.lost <= 1 && world.hiding(this.target);
      const seenAt = this.lastSeen && !this.cut(this.lastSeen) ? this.lastSeen : undefined;
      if (this.watching) { this.resume(world); return; }
      if (this.visit && !inRed(this.pose)) {
        // M-053: a last look where he saw them, then he goes.
        this.resume(world, true);
        if (spot) this.walkToSpot({ spot, ticks: 0, queue: [] });
        else if (seenAt && !world.barred?.includes(roomAt(seenAt))) { this.investigation = SEBI.investigateTicks; this.travel('Investigate', seenAt); }
        else this.leaveFloor();
        return;
      }
      this.resume(world);
      if (this.state === 'GoToThermostat') return;
      if (spot && world.round.act > 1) this.walkToSpot({ spot, ticks: 0, queue: [], follow: true });
      else if (seenAt && world.round.act > 1) {
        this.investigation = SEBI.investigateTicks;
        this.travel('Investigate', seenAt);
      }
      return;
    }
    if (Math.hypot(player.x - this.pose.x, player.z - this.pose.z) <= EJECT.grab) {
      if (this.lockup.dazzled(player.character)) return; this.catch(player, world); return; }
    if (--this.reroute <= 0) {
      this.reroute = EJECT.rerouteTicks;
      this.path = route(this.pose, player);
    }
  }

  /** The held player trails his footsteps, so they never stand inside a wall; in the lecture they stand in
   *  front of him, and into Baia 2 he pushes them. */
  /** `keeps`: what they carry does not fall (the sweater never took it from them). */
  captive(): (Point & { character: Character; yaw?: number; keeps?: boolean }) | undefined {
    if (this.flung && !this.flung.freed) { const { character, x, z, yaw } = this.flung.player; return { character, x, z, yaw, keeps: true }; }
    if (!this.target) return;
    // M-061: they stand as he caught them; only the picture turns.
    if (this.grip) { const { character, x, z, yaw } = this.grip.player; return { character, x, z, yaw }; }
    if (this.slap) { const { character, x, z, yaw } = this.slap.player; return { character, x, z, yaw, keeps: this.slap.wrap }; }
    if (this.state === 'Lecture') return { character: this.target, ...landmarks.lecture.player };
    const guard = this.guard;
    if (this.state === 'LockUp' && guard?.stage === 'put') {
      const t = this.locked.includes(LOCKUP.room) ? 0 : Math.min(1, (this.lastTick - guard.since) / LOCKUP.putTicks) * (guard.way.length - 1), i = Math.min(guard.way.length - 2, Math.floor(t));
      const [a, b] = [guard.way[i], guard.way[i + 1]];
      return { character: this.target, x: a.x + (b.x - a.x) * (t - i), z: a.z + (b.z - a.z) * (t - i) };
    }
    if (!this.holding) return;
    const lag = Math.round(EJECT.trail / (SEBI.walk / HZ));
    const at = this.trail[Math.max(0, this.trail.length - 1 - lag - this.pull)];
    return { character: this.target, x: at.x, z: at.z };
  }

  private travel(state: SebiState, target: Point) {
    const path = route(this.pose, target);
    if (state === 'Tea') this.brewing = false;
    this.state = state;
    this.path = path;
    if (state === 'Routine') this.arrived = false;
  }

  /** The 16 °C flip: whatever he was doing stops (a lecture or an ear walk ends there), and he turns to the
   *  camera of the room he is in and stares into the lens. After it he hunts. */
  /** `spots`: free hall floor to put him on if he stood in Andrei's room; `players`: where they stand now (he takes
   *  the spot farthest from them, never on top of someone the flip just put out in the hall). */
  flip(spots: Point[] = [redPoints.hall], players: Point[] = []) {
    this.undance();
    // M-061: a slap is finished first, except at the door that shuts for good now.
    if (this.slap && [this.pose, this.slap.player].every((p) => roomAt(p) !== RED.door && distanceTo(p, doors.find((door) => door.id === RED.door)!.box) >= RADIUS)) {
      this.slap.flip = { spots, tick: this.lastTick + 1 };
      // The hunt is over at once: the cameras lose him in one from now on.
      this.cycle = 'calm';
      return;
    }
    this.grip = this.slap = this.smack = this.slip = this.nabbed = this.flung = undefined;
    this.resumeThermostat = false;
    this.held = this.guard = this.sweep = this.haunt = undefined;
    this.lockup.clear(this.lastTick);
    this.target = null;
    this.holding = false;
    this.trail = [];
    this.lecture = undefined;
    this.check = this.lure = undefined;
    this.path = [];
    this.state = 'Stare';
    // One more: this tick's own countdown runs right after the flip.
    this.stare = ACTS.stareTicks + 1;
    // M-089: the peace of the easier levels ends here.
    for (const [who, until] of this.spared) this.spared.set(who, Math.min(until, this.lastTick + HABIT.capSweaterTicks));
    if (this.lureAt.radiator !== undefined) this.lureAt.radiator = Math.min(this.lureAt.radiator, this.lastTick + HEAT.restTicks);
    // The horror act starts calm (after his errand), on the act 3 clock.
    this.cycle = 'calm';
    this.cycleLeft = this.span(CYCLE.calm);
    // A thermostat he was carrying is hung back on his wall by the Room (M-026 step 7).
    this.moving = undefined;
    // Andrei's door shuts for good: if he stood in that room or its doorway, he is out in the hall, like the players.
    const leaf = doors.find((door) => door.id === RED.door)!.box;
    if (roomAt(this.pose) === RED.door || distanceTo(this.pose, leaf) < RADIUS) {
      const room = (at: Point) => Math.min(Infinity, ...players.map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
      const spot = [...spots].sort((a, b) => room(b) - room(a))[0] ?? redPoints.hall;
      this.pose = { ...this.pose, x: spot.x, z: spot.z };
    }
    const lens = feeds.find((feed) => feed.id === roomAt(this.pose));
    if (lens) this.pose.yaw = Math.atan2(-(lens.x - this.pose.x), -(lens.z - this.pose.z));
  }

  /** M-032: the group went up a floor. Whatever he was doing ends; he is a floor below and gets here in `ticks`,
   *  hunting. */
  follow(ticks: number = STAIRS.followTicks) {
    this.undance();
    this.sweep = this.haunt = this.held = this.pen = this.guard = this.grip = this.slap = this.smack = this.slip = this.flung = undefined;
    this.lockup.clear(this.lastTick);
    this.warned = this.blocked = this.shaken = false;
    this.resumeThermostat = this.holding = this.brewing = this.called = false;
    this.target = null;
    this.lecture = this.check = this.lure = this.moving = this.ceiling = this.queued = undefined;
    this.trail = [];
    this.path = [];
    this.seen = [];
    this.pull = this.stunned = this.stare = 0;
    this.redAt = Infinity;
    this.cycle = 'calm';
    this.state = 'Stairs';
    this.coming = ticks;
    this.pose = { ...stairPoints.below, yaw: Math.PI / 2 };
  }
  private coming = 0;
  /** He is on the last flight: heard, seen, and not to be put off any more. */
  private warned = false;

  // ── M-053: the sweep ───────────────────────────────────────────────────────────────────────────────────────────
  private sweep?: Sweep;
  private barred: readonly RoomId[] = [];
  /** The group is on floor 1, 2 or 3: he comes by now and then, for as long as they are there. */
  /** `rest`: no sign of him for so many ticks from now. */
  patrol(floor: number, solo: boolean, rest = 0, /** M-193: he is on the stairs below, not up on 23. */ low = false) {
    this.follow(Math.max((solo ? SWEEP.firstSoloTicks : SWEEP.firstTicks)[floor - 1], rest + SWEEP.warnTicks));
    this.sweep = { solo, n: 0, left: 0, rooms: [], last: '', checks: 0, over: false, going: 0, said: false, low };
    this.pose = { ...stairPoints[low ? 'below' : 'above'], yaw: Math.PI / 2 };
  }
  private get warnTicks() { return this.sweep ? SWEEP.warnTicks : STAIRS.stepsTicks; }
  /** Since the warning, and until his steps are gone again. */
  get about() { return !!this.sweep && !this.post && (this.state !== 'Stairs' || this.warned || this.sweep.going > 0); }

  /** The hunt warning he said longest ago: this one always comes, whatever he has said lately. */
  private warn(now: number) {
    const id = [...WARNINGS].sort((a, b) => (this.spoke.get(a) ?? -Infinity) - (this.spoke.get(b) ?? -Infinity))[0];
    // M-054: on a floor he has a line of his own, now and then.
    if (this.sweep && now >= (this.spoke.get('M1') ?? -Infinity) + TALK.repeatTicks) this.say('M1', now, 0, 'urgent');
    else this.say(id, now, 0, 'urgent');
  }

  /** At the door: which rooms he looks into, nearest first. One of them has somebody in it, or is next to one that has. */
  private enter(world: World) {
    const sweep = this.sweep!;
    sweep.n++;
    sweep.left = SWEEP.searchTicks;
    sweep.checks = 0;
    sweep.over = false;
    const flat = rooms.map((room) => room.id).filter((id) => id !== RED.door && !this.cutOff(id) && !world.barred?.includes(id));
    const pick = (from: readonly RoomId[]) => from[Math.floor(this.random() * from.length)];
    const warm = [...new Set((world.about ?? []).map((p) => onStairs(p) ? 'hall' as RoomId : roomAt(p)))];
    const next = flat.filter((id) => [...DOOR_ROOMS.values()].some((sides) => sides.includes(id) && sides.some((side) => side !== id && warm.includes(side))));
    const count = this.random() < SWEEP.third ? 3 : 2;
    let list: RoomId[] = [];
    for (let i = 0; i < 40; i++) {
      const there = flat.filter((id) => warm.includes(id));
      const from = there.length && (!next.length || this.random() < .6) ? there : next.length ? next : flat;
      list = [pick(from)];
      while (list.length < count) list.push(pick(flat.filter((id) => !list.includes(id))));
      if ([...list].sort().join() !== sweep.last) break;
    }
    sweep.last = [...list].sort().join();
    const far = new Map(list.map((id) => [id, route(this.pose, landmarks.patrol[id]).length]));
    sweep.rooms = list.sort((a, b) => far.get(a)! - far.get(b)!);
    this.cycle = 'hunt';
    this.huntCaught = false;
    this.nextRoom();
  }

  /** The next room on his list, or out. */
  private nextRoom() {
    const sweep = this.sweep!;
    this.check = this.lure = undefined;
    let room: RoomId | undefined;
    if (this.act === 3 && !sweep.over && sweep.left > 0 && this.remembers(sweep)) return;
    if (!sweep.over && sweep.left > 0) do room = sweep.rooms.shift(); while (room && (this.barred.includes(room) || this.cutOff(room)));
    if (!room) { this.leaveFloor(); return; }
    this.huntRoom = room;
    this.pause = SWEEP.lookTicks;
    this.travel('Hunt', landmarks.patrol[room]);
  }

  /** M-161: straight to where they hid from him in act 2, then to the room of the one they named, at home or, if he never came there, on the first floor he searches: once each. True: he is on his way to the hiding place. */
  private remembers(sweep: Sweep) {
    const { spot, person } = this.memories ?? {}, open = (room: RoomId) => !this.barred.includes(room) && !this.cutOff(room);
    if (spot && this.haunt && open('sebi')) {
      this.memories!.use('spot');
      if (covers(spot, this.shutDoors)) { this.huntRoom = 'sebi'; this.walkToSpot({ spot, ticks: 0, queue: [] }); return true; }
      // (The curtain is torn down: into the room all the same.)
      sweep.rooms = ['sebi', ...sweep.rooms.filter((id) => id !== 'sebi')];
      return false;
    }
    // Whoever is hidden is not among `around`: he does not know where they are.
    const them = person && this.around.find((p) => p.character === person && p.connected && !inRed(p) && !onStairs(p));
    if (!them || !open(roomAt(them))) return false;
    this.memories!.use('person');
    this.after = person;
    sweep.rooms = [roomAt(them), ...sweep.rooms.filter((id) => id !== roomAt(them))];
    return false;
  }

  /** Every tick of a visit: the time he has, and the tea that ends one. */
  private sweeping() {
    const sweep = this.sweep!;
    if (this.state === 'Tea') { if (--this.cycleLeft <= 0) this.leaveFloor(); return; }
    if (this.busy || this.state === 'Leave' || this.state === 'RedCheck') return;
    if (sweep.left > 0) sweep.left--;
    // Standing at a hiding place he finishes his look.
    if (sweep.left <= 0 && !sweep.over && !(this.state === 'Check' && !this.path.length)) this.leaveFloor();
  }

  /** Back to the stairs. Whoever stands in his way is caught, nobody else (the calm's rule). */
  private leaveFloor() {
    const sweep = this.sweep!;
    sweep.over = true;
    this.parted = true;
    this.check = this.lure = undefined;
    this.cycle = 'calm';
    this.huntRoom = this.after = undefined;
    // Now and then he says that he found nobody, never twice running.
    const pool = this.haunt ? this.pools.lost : this.pools.leave;
    sweep.said = !sweep.said && !this.huntCaught && (this.sayFrom(pool, this.lastTick, 'news') || this.queued?.pool === pool);
    this.travel('Leave', stairPoints.top);
  }

  /** Down the flight, out of hearing, and the quiet begins. */
  private goDown() {
    this.state = 'Stairs';
    this.warned = false;
    this.seen = [];
    if (this.haunt) { this.outOfFlat(this.haunt); return; }
    this.sweep!.going = SWEEP.goneTicks;
    this.coming = (this.sweep!.solo ? SWEEP.quietSoloTicks : SWEEP.quietTicks) + SWEEP.warnTicks;
    this.pose = { ...stairPoints.top, yaw: -Math.PI / 2 };
  }

  // ── M-108: the visits at home ───────────────────────────────────────────────────────────────────────────────────
  /** The thermostat is in the ice: out through the front door, and from now on he only comes by. */
  private beginHaunt(world: World) {
    const now = world.round.elapsed;
    this.haunt = { when: new Visits(() => this.random(), !!world.solo), way: 'front', at: -Infinity, inside: false, farAt: Infinity, glare: new Map() };
    this.sweep = { solo: !!world.solo, n: 0, left: 0, rooms: [], last: '', checks: 0, over: true, going: 0, said: true };
    this.redAt = now + REDROOM.checkTicks;
    // They stand about at the red door he comes out of: he goes past them.
    this.spare(CHARACTERS, now + HAUNT.pastTicks);
    this.leaveFloor();
  }

  private outOfFlat(haunt: Haunt) {
    const now = this.lastTick;
    this.cycle = 'calm';
    this.cycleLeft = 0;
    this.pose = { ...stairPoints.below, yaw: Math.PI / 2 };
    haunt.sign = haunt.heed = undefined;
    haunt.glare.clear();
    haunt.farAt = now + haunt.when.span(HAUNT.awayTicks) / 2;
    haunt.when.left(now);
  }

  /** M-108: something that brings him sooner, while he is out: a step of the quest (the Room), a noise he hears. */
  stir(why: Why, at?: Point) { if (this.haunt && this.state === 'Stairs' && !this.haunt.sign) this.haunt.when.stir(why, this.lastTick, at && !inRed(at) ? roomAt(at) : undefined); }

  /** Every tick at home: whoever has just gone behind the red door is left alone there for a while. */
  private watchRed(world: World, haunt: Haunt) {
    const occupied = !!world.red.occupied;
    if (occupied && !haunt.inside) this.redAt = Math.max(this.redAt, world.round.elapsed + HAUNT.redTicks);
    haunt.inside = occupied;
  }

  /** Out of the flat: he listens, and at the right moment the sign begins; when it ends he is in. */
  private waiting(world: World, haunt: Haunt) {
    const now = world.round.elapsed, { sign, when } = haunt;
    if (world.hush) { this.vanished(haunt); return; }
    if (sign) { this.signing(world, haunt, sign); return; }
    for (const noise of world.noises) if (noise.loud || (noise.range ?? 0) >= HAUNT.loud) this.stir('noise', noise);
    const water = world.lures.find((l) => l.kind === 'water' && now - l.since >= HAUNT.waterTicks);
    if (water) this.stir('noise', water);
    if (!when.ready(now)) {
      // Whoever lingers at the red door hears him behind it.
      const at = WAYS.red.at;
      if (world.players.some((p) => p.connected && !inRed(p) && Math.hypot(p.x - at.x, p.z - at.z) <= TALK.redDoorRange) && this.say('X5', now, 0, 'news')) this.line = { ...this.line!, from: { ...at } };
      if (now < haunt.farAt) return;
      haunt.farAt = Infinity;
      haunt.far = { kind: world.red.occupied || this.random() < .5 ? 'steps' : 'cough', tick: now };
      return;
    }
    const inBath = (world.about ?? world.players).some((p) => !inRed(p) && !onStairs(p) && roomAt(p) === 'bath');
    const red = now >= this.redAt - HAUNT.signTicks[0] && this.random() < HAUNT.redOdds;
    const open = (['front', 'red', 'pipes'] as const).filter((way) => way === 'front' || (way === 'red' ? !world.red.occupied : !inBath && !this.locked.includes('bath')));
    const until = now + when.span(HAUNT.signTicks);
    haunt.sign = { way: when.way(open), red, since: now, until, held: 0, said: false };
    this.warned = true;
    this.cycle = 'signs';
    this.cycleLeft = until - now;
  }

  private vanished(haunt: Haunt) {
    haunt.sign = haunt.far = undefined;
    haunt.farAt = Math.max(haunt.farAt, this.lastTick + 10 * HZ);
    this.warned = false;
    this.cycle = 'calm';
    this.cycleLeft = 0;
  }

  private signing(world: World, haunt: Haunt, sign: NonNullable<Haunt['sign']>) {
    const now = world.round.elapsed, { at, rooms: list } = WAYS[sign.way];
    // His voice comes from where he will.
    if (!sign.said && now >= sign.since + HAUNT.lineTicks) {
      sign.said = true;
      if (this.sayFrom(this.pools.warning, now, 'urgent', true)) this.line = { ...this.line!, from: { ...at } };
    }
    this.cycleLeft = Math.max(1, sign.until - now);
    if (now < sign.until) return;
    if (sign.way === 'pipes') {
      // Nobody sees him come out of the wall: while somebody is there or looks he waits a little, then it is the front door after all, with its
      // own sign.
      const inBath = (world.about ?? world.players).some((p) => !inRed(p) && !onStairs(p) && roomAt(p) === 'bath');
      if (inBath || this.locked.includes('bath') || watched('bath', world.players.filter((p) => p.connected && !inRed(p)), world.closed, at)) {
        if (!this.locked.includes('bath') && ++sign.held < HAUNT.holdTicks) return;
        Object.assign(sign, { way: 'front', until: now + haunt.when.span(HAUNT.signTicks), since: now });
        this.cycleLeft = sign.until - now;
        return;
      }
    }
    const sweep = this.sweep!, from = sign.way === 'front' ? stairPoints.top : sign.way === 'red' ? doorSide(RED.door).inside : freeNear(at, world.closed);
    const out = landmarks.patrol.hall;
    this.pose = { x: from.x, z: from.z, yaw: Math.atan2(-(out.x - from.x), -(out.z - from.z)) };
    Object.assign(haunt, { way: sign.way, at: now, sign: undefined });
    Object.assign(sweep, { n: sweep.n + 1, left: HAUNT.searchTicks, rooms: [...list], checks: 0, over: false });
    this.cycle = 'hunt';
    this.cycleLeft = HAUNT.searchTicks;
    this.huntCaught = false;
    // First a look behind the red door, then the rooms. M-117: whoever is in there is left alone with what lies in the bed.
    if (world.red.occupied || sign.way === 'red' || !sign.red || this.memories?.spot) { this.nextRoom(); return; }
    this.errand = 0;
    this.travel('RedCheck', redPoints.hall);
  }

  /** He heard `at`, or a torch is in his face: he stops, turns his head, and goes there. */
  private heed(at: Point) {
    const haunt = this.haunt;
    if (!haunt || this.guard || this.state === 'Investigate') { this.investigate(at); return; }
    if (this.state !== 'Hunt' && !(this.state === 'Check' && this.path.length)) return;
    haunt.heed = { x: at.x, z: at.z, left: haunt.heed?.left ?? HAUNT.heedTicks };
  }
  /** Is he standing there, listening? */
  private heeding() {
    const heed = this.haunt?.heed;
    if (!heed) return false;
    if (this.state !== 'Hunt' && this.state !== 'Check' || this.visit?.over !== false) { this.haunt!.heed = undefined; return false; }
    const turn = Math.atan2(-(heed.x - this.pose.x), -(heed.z - this.pose.z)) - this.pose.yaw;
    this.pose.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * .2;
    if (--heed.left > 0) return true;
    this.haunt!.heed = undefined;
    this.investigate(heed);
    return false;
  }
  private glared(world: World, haunt: Haunt) {
    for (const p of world.players) {
      const on = p.connected && sees(p, this.pose, world.closed, [], HAUNT.glareReach, HAUNT.glareAngle) && sees(this.pose, p, world.closed, [], HAUNT.glareReach, Math.PI / 2);
      const ticks = on ? (haunt.glare.get(p.character) ?? 0) + 1 : 0;
      haunt.glare.set(p.character, ticks);
      if (ticks >= HAUNT.glareTicks && (this.spared.get(p.character) ?? 0) <= this.lastTick) { haunt.glare.set(p.character, 0); this.heed(p); }
    }
  }
  /** Which leaf stands open for him. */
  private get leaf(): SebiSnapshot['door'] {
    const { haunt } = this;
    if (!haunt) return undefined;
    const { sign } = haunt, near = (way: Way) => Math.hypot(this.pose.x - WAYS[way].at.x, this.pose.z - WAYS[way].at.z);
    if (sign) return sign.way !== 'pipes' && this.lastTick >= sign.until - HAUNT.leafTicks ? sign.way : undefined;
    if (this.state === 'Leave') return near('front') < 1.5 ? 'front' : undefined;
    if (this.state === 'Stairs' || haunt.way === 'pipes' || this.lastTick > haunt.at + 4 * HZ) return undefined;
    return haunt.way === 'front' && onStairs(this.pose) || near(haunt.way) < 1.2 ? haunt.way : undefined;
  }

  /** M-095: he tore the thermostat away and is up the stairs with it. Whatever he was at is over; he comes back when the group goes up
   *  a floor. */
  snatch(now: number) {
    // M-055: the thermostat matters more than whoever is in Baia 2: its door is only a door again.
    this.letGo([...this.lockup.inside, ...this.lockup.out]);
    this.lockup.clear(now);
    this.follow(Infinity);
    this.line = undefined;
  }
  // ── M-115a: the ending ─────────────────────────────────────────────────────────────────────────────────────────
  /** From 20 °C to the end he is after the thermostat, and after nobody else. */
  private ends = false;
  private pace: number = FINALE.fetch;
  /** What he is on his way to; the next blow; nobody is caught before `grace`; ticks at a barred door. */
  private going = '';
  private blowAt = 0;
  private grace = 0;
  /** Pushed over: on the floor up to this tick. */
  private floored = -1;
  /** M-197: when he last saw whoever has it; the rooms he looks for them in. */
  private eyed = -Infinity;
  private sought?: { n: number; rest: number };
  /** M-180: until `grace` is over he drags himself out of their sight. */
  private away = false;
  private refuge: Point = landmarks.patrol.living;
  private barring = 0;
  /** Nobody in his hands: oil, glitter and the rest work on him. */
  private get loose() { return this.ends && !this.holding && !this.slap && !this.grip && !this.guard; }

  /** He is back, out of their sight, and on his way to the thermostat on his wall. */
  finish(players: readonly Point[]) {
    const now = this.lastTick, dial = mountStand('sebi');
    this.snatch(now);
    const unseen = (at: Point) => !players.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 1.5 || clearLine(p, at, this.shutDoors));
    const spots = rooms.map((room) => room.id).filter((id) => id !== RED.door).map((id) => landmarks.patrol[id])
      .sort((a, b) => Math.hypot(a.x - dial.x, a.z - dial.z) - Math.hypot(b.x - dial.x, b.z - dial.z));
    const gap = (at: Point) => Math.min(Infinity, ...players.map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
    const at = spots.find(unseen) ?? [...spots].sort((a, b) => gap(b) - gap(a))[0];
    this.pose = { ...this.pose, x: at.x, z: at.z };
    this.ends = true;
    this.cycle = 'calm';
    this.state = 'Carry';
    this.path = [];
    this.going = '';
    this.fixing = this.stunned = this.grace = this.blowAt = 0;
    this.floored = -1;
  }
  /** Somebody took it from his table. */
  /** M-115a: somebody has a hand on it: the hammer stays up; `kept`: he won, and it comes down. */
  /** At the hammer with one of them: no blow but the one he keeps it with. (Whatever had stunned him, that brings him round.) */
  wrestle(now: number, kept = false) { this.stunned = 0; this.blowAt = now + (kept ? FINALE.strikeTicks : HZ); }
  /** Every tick he lies there. */
  /** `now`: after a scene of its own, in which his own clock stood still. */
  robbed(now = this.lastTick, rest: number = FINALE.graceTicks) { this.away = rest > FINALE.graceTicks; this.grace = now + rest; this.floored = now + 2; this.going = ''; }

  private face(to: Point) { this.pose.yaw = Math.atan2(-(to.x - this.pose.x), -(to.z - this.pose.z)); }
  private head(state: SebiState, to: Point, pace: number, key: string) {
    this.pace = pace;
    // Who or what moves is looked for again and again.
    if (this.going === key && this.state === state && --this.reroute > 0) return;
    this.going = key;
    this.reroute = EJECT.rerouteTicks;
    // Behind an open door leaf there is room for them and none on his grid: as near as he can get.
    this.travel(state, reachableNear(to, this.pose));
  }
  /** When the next blow falls, however long something held him up. */
  get nextBlow() { return this.blowAt; }

  private ending(world: World, it: NonNullable<World['finale']>) {
    const now = world.round.elapsed, jail = this.lockup;
    this.sayQueued(now);
    this.seen = [];
    if (this.guard) {
      // Somebody broke out while he brought the next one: that one still goes in.
      jail.gave = undefined;
      this.guarding(world);
      if (this.guard?.stage === 'put') return;
      // Whoever is in there is in there: he has something to do.
      this.guard = undefined;
      this.carryOn(world);
    }
    if (this.state === 'EjectPlayer' && this.holding) {
      if (++this.led > LOCKUP.walkTicks) { this.cutShort(world); return; }
      if (this.pull > 0) { this.pull = Math.max(0, this.pull - 2); return; }
      this.walk(world.closed, true);
      if (!this.blocked) this.trail.push({ x: this.pose.x, z: this.pose.z });
      if (!this.path.length) this.putIn(world);
      return;
    }
    // The door of Baia 2 gives, or its time is up and nobody comes for them: they are free.
    if (jail.active && (!jail.shut || now >= jail.until)) {
      if (jail.shut) it.open();
      this.letGo([...jail.inside, ...jail.out]);
      jail.clear(now);
    }
    const place = world.red.thermostat, mine = place === 'sebi' || place === 'table' || place === 'hung';
    if (this.state === 'Distracted') {
      if (mine || !world.lures.some((l) => l.kind === this.lure?.kind && l.id === this.lure.id)) { this.lure = undefined; this.lureFree = now + LURE.gapTicks; this.carryOn(world); }
      else { this.pace = FINALE.chase; this.walk(world.closed, true); if (!this.path.length) this.fixLure(world); this.unbar(world); return; }
    }
    if (!mine && now >= this.lureFree && now >= this.grace) {
      // Only what was set up for him since it began, and nothing that has stood there all round.
      const lure = world.lures.find((l) => l.kind !== 'radiator' && l.kind !== 'light' && l.kind !== 'film' && l.since >= it.since && now - l.since >= LURE.delayTicks
        && Math.hypot(l.x - this.pose.x, l.z - this.pose.z) <= FINALE.lure && !this.cut(l));
      if (lure) { this.lure = lure; this.fixing = 0; this.target = null; this.travel('Distracted', lure); return; }
    }
    // Hurt or out of breath: away from whoever has it.
    if (this.away && now < this.grace && (place === 'carried' || place === 'floor' || place === 'air')) {
      this.target = null;
      this.holding = false;
      const near = world.players.find((p) => p.character === it.holder) ?? it.at ?? this.pose;
      if (this.going !== 'away') this.refuge = (['living', 'gaming', 'sebi'] as const).map((id) => landmarks.patrol[id]).sort((a, b) => Math.hypot(b.x - near.x, b.z - near.z) - Math.hypot(a.x - near.x, a.z - near.z))[0];
      this.head('Hunt', this.refuge, FINALE.carry, 'away');
      this.walk(world.closed, true);
      this.unbar(world);
      return;
    }
    if (place === 'hung') {
      this.head('Carry', this.dial(world), FINALE.fetch, place);
      this.walk(world.closed, true);
      if (!this.path.length && ++this.fixing >= REDROOM.ripTicks) { this.fixing = 0; world.red.rip(); this.say('L23', now, 0, 'urgent'); }
    } else if (place === 'sebi') {
      this.target = null;
      this.head('Carry', SMITH, FINALE.carry, place);
      this.walk(world.closed, true);
      if (!this.path.length) { it.lay(); this.state = 'Smash'; this.blowAt = now + FINALE.firstTicks; }
    } else if (place === 'table') {
      this.state = 'Smash';
      this.path = [];
      this.pose.yaw = SMITH.yaw;
      if (now >= this.blowAt) { it.blow(); this.blowAt = now + (it.alone ? FINALE.soloBlowTicks : FINALE.blowTicks); }
    } else if (it.holder) {
      const player = world.players.find((p) => p.character === it.holder);
      if (!player) return;
      // M-197: gone into a hiding place with it. He saw that: he has them out of there. Else he looks for them in one room after the other.
      if (!it.hidden) { this.eyed = Math.hypot(player.x - this.pose.x, player.z - this.pose.z) < 5 && !this.cut(player) ? now : this.eyed; this.sought = undefined; }
      else if (now - this.eyed <= HZ / 3) this.eyed = now;
      else {
        if (now < this.grace) return;
        this.target = null; this.holding = false; this.eyed = -Infinity;
        const at = (['kitchen', 'living', 'gaming', 'andrei', 'hall'] as const).map((id) => landmarks.patrol[id]), was = this.sought ??= { n: Math.floor(now / HZ) % at.length, rest: 0 };
        this.head('Hunt', at[was.n % at.length], FINALE.carry, 'seeks' + was.n);
        this.walk(world.closed, true);
        if (!this.path.length && ++was.rest > 2 * HZ) { was.n++; was.rest = 0; }
        this.unbar(world);
        return;
      }
      if (this.going !== it.holder && now > this.floored) this.sayFrom(this.pools.chase, now);
      this.target = it.holder;
      this.holding = false;
      this.trail = [];
      this.head('EjectPlayer', player, it.alone ? FINALE.soloChase : FINALE.chase, it.holder);
      if (now < this.grace) { this.face(player); return; }
      if (Math.hypot(player.x - this.pose.x, player.z - this.pose.z) <= (it.hidden ? 1.6 : EJECT.grab) && !this.cut(player)) {
        // M-197: whoever is there plays it with them.
        if (it.reach?.(player.character)) { this.target = null; return; }
        // M-128: so soon after a struggle he takes nobody up: he only wants what they carry.
        if ((this.torn.get(player.character) ?? 0) > now) { this.target = null; it.seize(); return; }
        this.led = 0; this.catch(player, world); return;
      }
      this.walk(world.closed, true);
    } else if (it.at) {
      this.target = null;
      this.head('Hunt', it.at, FINALE.chase, place);
      if (now < this.grace) { this.face(it.at); return; }
      this.walk(world.closed, true);
      if (place === 'floor' && Math.hypot(it.at.x - this.pose.x, it.at.z - this.pose.z) <= EJECT.grab && !this.cut(it.at)) it.seize();
    }
    this.unbar(world);
  }

  /** Boards or a chain in his way: he bangs on them until they give. */
  private unbar(world: World) {
    if (!this.blocked) { this.barring = 0; return; }
    if (this.barring++ % HZ === 0) this.bang.tick = world.round.elapsed;
    if (this.barring < FINALE.barTicks) return;
    this.barring = 0;
    const door = doors.filter((d) => this.locked.includes(d.id)).sort((a, b) => distanceTo(this.pose, a.box) - distanceTo(this.pose, b.box))[0];
    if (door) world.unbar?.(door.id as RoomId);
  }

  /** Nobody is caught before tick `until`. */
  spare(who: readonly Character[], until: number) { for (const c of who) this.spared.set(c, Math.max(until, this.spared.get(c) ?? 0)); }
  /** M-039: ticks until he reaches the landing (Infinity: he is not on his way up). */
  get due() { return this.state === 'Stairs' ? this.coming : Infinity; }
  /** M-053: he is out of the flat and nothing announces him: only now can he be hurried or put off. */
  private get outside() { return this.state === 'Stairs' && !this.spent && !this.warned && !this.sweep?.going && this.coming > this.warnTicks; }

  /** M-196: he has been on this floor as often as he comes. */
  private get spent() { return this.state === 'Stairs' && !this.haunt && !!this.sweep && !this.sweep.going && !this.warned && this.sweep.n >= this.roams; }

  /** M-042: a mistake in a floor's puzzle: his warning comes `ticks` sooner, and is never shorter. False when that changes
   *  nothing. */
  hurry(ticks: number) {
    if (!this.outside) return false;
    this.coming = Math.max(this.warnTicks, this.coming - ticks);
    return true;
  }

  /** M-051: a ghost's knock on the way up: he is `ticks` later. False when he is not on his way, or already on the last
   *  flight. */
  delay(ticks: number) {
    if (!this.outside || !Number.isFinite(this.coming)) return false;
    this.coming += ticks;
    return true;
  }

  /** M-032: the front door shut at home: a walk that would end on the landing is over (he looks through the flat; a
   *  player he is after was brought in: he plans the way to them again). */
  shutIn() {
    const end = this.path.at(-1);
    if (!end || !onStairs(end)) return;
    this.path = [];
    this.reroute = 0;
    if (this.target) return;
    this.lure = this.check = undefined;
    this.hunt();
  }

  /** On the stairs: out of sight, then up the last flight, then a hunt on this floor. */
  private climbStairs(world: World) {
    if (this.haunt) { this.waiting(world, this.haunt); return; }
    const sweep = this.sweep, { below, top, above, foot } = stairPoints;
    if (sweep?.going) {
      this.pose.x = top.x + (below.x - top.x) * (1 - --sweep.going / SWEEP.goneTicks);
      return;
    }
    if (sweep && !this.warned) {
      if (world.still || sweep.n >= this.roams) return;
      if (this.coming > SWEEP.warnTicks) this.coming--;
      if (this.coming > SWEEP.warnTicks) return;
      this.warned = true;
      this.warn(world.round.elapsed);
      // He was up on 23 with it: the first time he comes down to them.
      this.pose = { ...sweep.n || sweep.low ? below : above, yaw: Math.PI / 2 };
      return;
    }
    this.coming--;
    const [far, near] = sweep && !sweep.n && !sweep.low ? [above, foot] : [below, top];
    const t = Math.max(0, this.coming) / (sweep ? SWEEP.flightTicks : STAIRS.stepsTicks);
    if (t < 1) this.pose.x = near.x + (far.x - near.x) * t;
    if (this.coming > 0) return;
    if (sweep) { this.enter(world); return; }
    this.cycle = 'hunt';
    this.cycleLeft = this.span(this.huntSpan);
    this.huntCaught = false;
    this.hunt();
    this.pause = 0;
  }

  /** M-026 step 7: off the wall and to another room (never where it hung, nor where it hung before that; never behind
   *  the red door), where he tapes it. Nothing distracts him on the way. */
  private relocate(world: World) {
    const stat = world.heat!.thermostat;
    const options = rooms.map((room) => room.id)
      .filter((id) => id !== stat.room && id !== stat.last && !(world.round.act === 3 && id === RED.door) && !this.cutOff(id));
    this.moving = options[Math.floor(this.random() * options.length)] ?? 'kitchen';
    world.heat!.lift();
    this.sayFrom(this.pools.move, world.round.elapsed, 'news');
    this.moves++;
    this.travel('Relocate', mountStand(this.moving));
  }
  private moving?: RoomId;
  /** Times he moved the thermostat this round. */
  moves = 0;

  /** Where he stands to reach the thermostat: on whatever wall it hangs now (M-026). */
  private dial(world: World) {
    this.dialAt = mountStand(world.heat?.thermostat.room ?? 'sebi');
    return this.dialAt;
  }
  private dialAt = mountStand('sebi');

  /** Off to the thermostat now, as at an alert (not while he deals with a player or reads the bill). */
  summon(world?: World) {
    if (this.busy || this.reading || this.state === 'GoToThermostat') return false;
    this.check = undefined;
    this.travel('GoToThermostat', world ? this.dial(world) : this.dialAt);
    return true;
  }

  investigate(point: Point) {
    // Standing at a hiding spot he finishes his look (a few seconds): no noise saves whoever is inside.
    if (this.state === 'GoToThermostat' || this.busy || this.reading || this.state === 'Check' && !this.path.length) return;
    this.check = undefined;
    this.investigation = SEBI.investigateTicks;
    this.travel('Investigate', point);
  }

  /** Does he see this player? In the horror act every room is dark but the players carry torches. */
  private sight(player: Point, { closed, dark, round }: World) {
    return sees(this.pose, player, closed, dark, round.act === 3 ? HUNT.sight : undefined);
  }

  /** After the stare: he rips the thermostat off his wall, carries it through the red door, sets it in the ice
   *  and comes back out. Nothing distracts him on this errand. */
  private carry(world: World) {
    const now = world.round.elapsed;
    if (this.errand === 0) {
      if (++this.fixing < REDROOM.ripTicks) return;
      world.red.rip();
      this.say('L23', now);
      this.path = route(this.pose, redPoints.hall);
    } else if (this.errand === 1) {
      this.pose = { ...this.pose, ...redPoints.entry };
      this.path = route(this.pose, redPoints.stand);
    } else if (this.errand === 2) {
      world.red.place();
      this.path = route(this.pose, redPoints.entry);
    } else {
      this.pose = { ...this.pose, ...redPoints.hall };
      this.redAt = now + REDROOM.checkTicks;
      if (this.comesBy) this.beginHaunt(world); else this.hunt();
      return;
    }
    this.errand++;
  }

  /** His look into the red room: in through the door, to the ice, a look around (everyone hidden in there holds
   *  their breath), and out again. Anyone he sees on the way is caught like anywhere else. */
  private redCheck(world: World) {
    const now = world.round.elapsed;
    if (this.errand === 0) {
      // M-117: somebody has gone in before him.
      if (world.red.occupied) { this.redAt = now + REDROOM.checkTicks; this.hunt(); return; }
      this.pose = { ...this.pose, ...redPoints.entry };
      this.path = route(this.pose, redPoints.stand);
      this.errand = 1;
    } else if (this.errand === 1) {
      this.check ??= { spot: 'red', ticks: 0, queue: [] };
      // He turns slowly while he looks, so the whole room passes through his sight.
      this.pose.yaw += Math.PI * 2 / (CHECK.warnTicks + CHECK.holdTicks);
      if (this.check.ticks === 0) this.say('L21', now, 20);
      if (++this.check.ticks < CHECK.warnTicks + CHECK.holdTicks) return;
      this.check = undefined;
      this.path = route(this.pose, redPoints.entry);
      this.errand = 2;
    } else {
      this.pose = { ...this.pose, ...redPoints.hall };
      this.redAt = now + REDROOM.checkTicks;
      this.hunt();
    }
  }

  /** A lure pulls him off his routine (not off an alert, a check in progress or a player he is dealing with). */
  private tempt(world: World) {
    // M-054: shut in, what is in there with him still works.
    if (this.state !== 'Routine' && this.state !== 'Hunt' && this.state !== 'Investigate' && this.state !== 'Watch'
      && !(this.state === 'Locked' && !this.busy && this.held?.state !== 'GoToThermostat')) return;
    const now = world.round.elapsed;
    // A light is seen from across a room; an open radiator only from where he could see a player (M-026).
    const lure = world.lures.find((l) => now >= this.lureFree && now - l.since >= LURE.delayTicks && now >= (this.lureAt[l.kind] ?? 0)
      // M-108: on a visit only on his way: the door tells which rooms he goes to.
      && (!this.haunt || roomAt(l) === 'hall' || WAYS[this.haunt.way].rooms.includes(roomAt(l)))
      && !this.cut(l)
      && (!l.look || l.look.some((point) => sees(this.pose, point, world.closed, l.kind === 'radiator' ? world.dark : [],
        l.kind === 'radiator' ? undefined : LURE.lightSight))));
    if (!lure) return;
    this.lure = lure;
    this.lureAt[lure.kind] = now + this.lureRest(lure.kind);
    this.fixing = 0;
    if (lure.kind === 'film') this.told.clear();
    this.check = undefined;
    this.travel('Distracted', lure);
  }

  /** At the lure: his line, a few seconds of fixing, then it is gone and he goes back to what he was doing. */
  private fixLure(world: World) {
    const lure = this.lure!;
    const radiator = lure.kind === 'radiator';
    if (this.fixing === 0) {
      // Closing a radiator is the round's own news (R escalates: mild, annoyed, threat): outside the budget.
      if (lure.kind === 'radiator') this.sayFrom(this.pools.radiator, world.round.elapsed, 'news');
      else this.say(LURE_LINE[lure.kind], world.round.elapsed);
    }
    // M-121: from 16 °C on his own TV is a 'tv' as the others.
    if (lure.kind === 'film' || lure.kind === 'tv' && lure.id === 'sebi') this.pose.yaw = landmarks.anime.yaw;
    if (++this.fixing < this.fixTicks(lure.kind, world.round.act)) return;
    world.fix(lure);
    if (radiator) this.closes++;
    if (radiator && this.act === 2) this.dread.look(world.round.elapsed + 1, DREAD.lookTicks);
    // M-027: his clothes folded: he knows someone was in his drawer.
    if (lure.kind === 'clothes') { this.say('I3', world.round.elapsed, 0, 'news'); this.ownRoomNext = true; }
    this.lureAt[lure.kind] = world.round.elapsed + this.lureRest(lure.kind);
    this.lureFree = world.round.elapsed + LURE.gapTicks;
    this.lure = undefined;
    this.carryOn(world);
  }

  /** M-092: he is on his way to his own TV, or in front of it; `told`: until when he leaves each player he then saw in his room the
   *  time to walk out, whatever becomes of the film. */
  private get viewing() { return this.state === 'Distracted' && this.lure?.kind === 'film'; }
  private readonly told = new Map<Character, number>();
  private leaving(character: Character) { return (this.told.get(character) ?? 0) > this.lastTick; }
  private lureRest(kind: LureKind) { return kind === 'radiator' ? this.radiatorRest : kind === 'film' ? SEBI_TV.restTicks : LURE.cooldownTicks; }
  private get radiatorRest() { return this.act === 3 ? HEAT.restTicks : this.level.restTicks; }

  /** How long he spends on a lure (M-027: folding his clothes, reading the magazine). */
  private fixTicks(kind: LureKind, act: number) {
    if (kind === 'radiator') return HEAT.closeTicks;
    if (kind === 'clothes') return act === 3 ? ITEMS.foldHorrorTicks : ITEMS.foldTicks;
    if (kind === 'zara') return act === 3 ? ITEMS.zaraHorrorTicks : ITEMS.zaraTicks;
    if (kind === 'tv') return ITEMS.tvFixTicks;
    if (kind === 'film') return SEBI_TV.watchTicks;
    return LURE.fixTicks;
  }

  /** M-027, M-054: a barricaded door between him and `room`: its own, or the one of the room he is shut in (every room has
   *  exactly one door, onto the hall). */
  private cutOff(room: RoomId) {
    const here = inRed(this.pose) || onStairs(this.pose) ? 'hall' : roomAt(this.pose);
    return room !== here && (this.locked.includes(room) || this.locked.includes(here));
  }
  cut(at: Point) { return !!this.locked.length && this.cutOff(inRed(at) || onStairs(at) ? 'hall' : roomAt(at)); }

  // ── M-054: shut in ─────────────────────────────────────────────────────────────────────────────────────────────
  /** Every tick: is he behind boards or a chain? Then he drops what he was doing and goes to the door; what he can finish in
   *  there (a lecture in the kitchen, a player he is after, a lure, the thermostat) comes first. Once it gives he goes on. */
  private imprisoned(world: World) {
    // M-182: behind the door a scene begins with: he waits there without a sound.
    if (this.post) { this.pen = undefined; return; }
    const here = inRed(this.pose) || onStairs(this.pose) ? 'hall' : roomAt(this.pose);
    this.pen = this.locked.includes(here) ? here : undefined;
    if (this.state === 'Locked') { if (!this.pen) this.freed(world); return; }
    if (!this.pen || this.holding || this.state === 'Lecture' || this.state === 'Stare' || this.state === 'EjectPlayer') return;
    const idle = this.state === 'Routine' || this.state === 'Hunt' || this.state === 'Investigate' || this.state === 'Signs' || this.state === 'Tea';
    if (!idle && !this.path.some((p) => roomAt(p) !== here)) return;
    // He was about to look for them: whoever is in there with him has had the warning.
    if (this.cycle === 'signs') { this.cycle = 'hunt'; this.cycleLeft = this.span(this.huntSpan); }
    this.held = { state: this.state, end: this.path.at(-1) ?? { x: this.pose.x, z: this.pose.z } };
    this.state = 'Locked';
    this.bang = { ...this.bang, left: 0, n: 0 };
    this.path = route(this.pose, landmarks.patrol.hall);
  }

  /** The door gave: on with what he was on his way to. On a floor he has had enough. */
  private freed(world: World) {
    const held = this.held;
    this.held = undefined;
    this.blocked = false;
    if (this.visit) { this.leaveFloor(); return; }
    if (held?.state === 'GoToThermostat') { this.travel('GoToThermostat', this.dial(world)); return; }
    if (held && ['Carry', 'Relocate', 'RedCheck', 'Ceiling', 'Distracted', 'Check'].includes(held.state)) {
      this.state = held.state;
      this.path = route(this.pose, held.end);
      return;
    }
    this.lure = undefined;
    this.carryOn(world);
  }

  /** At the shut door, from inside: a bang every 3 to 5 s, and what he thinks of the boards. */
  private banging(world: World) {
    if (!this.pen || !this.blocked || this.state !== 'Locked' && !this.holding || --this.bang.left > 0) return;
    const now = world.round.elapsed;
    this.bang = { left: this.span(SHUT.bang), tick: now, n: this.bang.n + 1 };
    if (world.chained === this.pen || this.holding) return;
    if (this.bang.n === 1) this.say('B1', now, 0, 'urgent');
    else if (this.bang.n % 2) this.sayFrom(this.pools.shut, now, 'news');
  }

  /** Walk toward the loudest thing he can hear: running from act 2 on (further in act 3), loud noises always. */
  private listen(world: World) {
    const act = world.round.act;
    const range = act === 3 ? HEAR.horror : act === 2 ? HEAR.unease : 0;
    let best: Noise | undefined, nearest = Infinity;
    for (const noise of world.noises) {
      const distance = Math.hypot(noise.x - this.pose.x, noise.z - this.pose.z);
      if (!noise.loud && distance > Math.max(range, noise.range ?? 0)) continue;
      if (this.cut(noise) || world.barred?.includes(roomAt(noise))) continue;
      if (distance < nearest) { best = noise; nearest = distance; }
    }
    if (best) this.heed(best);
  }

  /** Walk to the hiding spots of `room` and check them: the ones he burned first, then the nearest. One spot in
   *  act 2, every spot of the room in act 3. False when the room has none. */
  private startCheck(room: RoomId, world: World) {
    // M-027: after his clothes were taken from his drawer, he looks in his own room first.
    if (this.ownRoomNext && !this.sweep) { this.ownRoomNext = false; room = 'sebi'; }
    if (this.cutOff(room)) return false;
    // The red room has its own look (RedCheck); roomAt() there names the sealed room behind the door.
    if (inRed(this.pose) || world.round.act === 3 && room === RED.door) return false;
    const near = (id: string) => {
      const spot = standSpot(id, this.pose);
      return Math.hypot(spot.x - this.pose.x, spot.z - this.pose.z);
    };
    const spots = hideSpots.filter((spot) => spotRoom.get(spot.id) === room && !spot.id.startsWith('red') && covers(spot.id, world.closed)).map((spot) => spot.id)
      .sort((a, b) => Number(world.burned.includes(b)) - Number(world.burned.includes(a)) || near(a) - near(b));
    if (!spots.length) return false;
    // M-053: a sweep has time for one here, any of them (else the second one of a room would always be safe).
    if (this.visit) {
      if (this.visit.checks >= SWEEP.spots) return false;
      this.walkToSpot({ spot: spots[Math.floor(this.random() * spots.length)], ticks: 0, queue: [] });
      return true;
    }
    const [first, ...rest] = world.round.act === 3 ? spots : spots.slice(0, 1);
    this.walkToSpot({ spot: first, ticks: 0, queue: rest });
    return true;
  }

  private walkToSpot(check: Check) {
    this.check = check;
    this.state = 'Check';
    const at = checkSpot(check.spot, this.pose);
    this.path = route(this.pose, at);
    // A moved piece (F2) can cut the floor before the gap off: then from the free side, as at every other place.
    if (!this.path.length && Math.hypot(at.x - this.pose.x, at.z - this.pose.z) > .2) this.path = route(this.pose, standSpot(check.spot, this.pose));
  }

  /** Standing at the spot: a second of warning, then everyone inside must hold their breath to the end. */
  private checking(world: World) {
    const check = this.check!;
    const box = hideSpots.find((spot) => spot.id === check.spot)!.box, look = gapSpot(check.spot) ?? { x: box.x + box.w / 2, z: box.z + box.d / 2 };
    this.pose.yaw = Math.atan2(-(look.x - this.pose.x), -(look.z - this.pose.z));
    if (check.ticks === 0) {
      // Act 3: over a spot someone holds their breath in, he whispers instead.
      const someone = world.round.act === 3 && world.players.some((p) => p.connected && world.hiding(p.character) === check.spot);
      if (!someone || !this.say('X4', world.round.elapsed, 0, 'news')) this.say(world.round.act === 3 ? 'L20' : 'L15', world.round.elapsed);
    }
    if (++check.ticks < CHECK.warnTicks + CHECK.holdTicks) return;
    this.checks++;
    if (this.sweep) this.sweep.checks++;
    if (!world.burned.includes(check.spot)) world.burned.push(check.spot);
    // M-089: before 16 °C nobody is pulled out while he has had enough.
    const found = this.keen || check.follow ? world.found(check.spot) : [];
    if (found.length) {
      this.startChase(found[0], check.follow);
      this.catch(found[0], world, true);
      return;
    }
    const next = check.queue.shift();
    if (next) this.walkToSpot({ spot: next, ticks: 0, queue: check.queue });
    else this.carryOn(world);
  }

  /** Act 3 has no routine: he walks from room to room, stops, looks, checks a hiding spot, moves on. */
  private hunt() {
    if (this.visit) { this.nextRoom(); return; }
    // M-161, M-182: in the story's one hunt after 16 °C he looks where they hid from him before.
    const spot = this.act === 3 && this.cycle === 'hunt' && this.roams < Infinity && !this.haunt && !this.cutOff('sebi') ? this.memories?.spot : undefined;
    if (spot) { this.memories!.use('spot'); if (covers(spot, this.shutDoors)) { this.huntRoom = 'sebi'; this.walkToSpot({ spot, ticks: 0, queue: [] }); return; } }
    // Andrei's room is behind the red door in act 3: not part of the flat any more.
    const here = roomAt(this.pose);
    const flat = rooms.map((room) => room.id).filter((id) => (id !== RED.door || this.act < 3) && !this.cutOff(id) && !this.barred.includes(id) && !(this.lockup.shut && id === LOCKUP.room));
    const options = flat.filter((id) => id !== here);
    // M-026: a hunt heads for a room where a player is (he knows the flat's noises), his own included; otherwise any
    // other room.
    const warm = this.cycle === 'hunt' ? [...new Set(this.prey.map((p) => roomAt(p)))].filter((id) => flat.includes(id)) : [];
    const from = warm.length ? warm : options;
    this.huntRoom = from[Math.floor(this.random() * from.length)] ?? 'hall';
    // M-123: away from all of them.
    if (this.lastTick < this.quietTill) {
      const near = (id: RoomId) => Math.min(Infinity, ...this.prey.map((p) => Math.hypot(p.x - landmarks.patrol[id].x, p.z - landmarks.patrol[id].z)));
      this.huntRoom = flat.reduce((a, b) => near(b) > near(a) ? b : a, this.huntRoom);
    }
    this.pause = this.cycle === 'hunt' ? HZ : HUNT.pauseTicks;
    this.state = 'Hunt';
    // M-032: nobody in the flat, someone on the landing: he looks there.
    const stairs = this.cycle === 'hunt' && !warm.length && this.prey.some((p) => onStairs(p));
    if (stairs) this.huntRoom = 'hall';
    this.path = route(this.pose, stairs ? stairPoints.middle : landmarks.patrol[this.huntRoom]);
  }

  /** The routine moves on. Act 2: he skips steps and turns up in his room early. */
  private advance(world: World) {
    const list = routines[this.variant];
    const stop = this.destination;
    // Habit: he turns the light off when he leaves ("Nu suntem la Hidroelectrica!").
    if (stop.lightsOff && !world.dark.includes(stop.lightsOff)) world.dark.push(stop.lightsOff);
    let next = (this.stop + 1) % list.length;
    if (world.round.act === 2) {
      if (this.stop !== 0 && this.random() < HABIT.early) next = 0;
      else if (this.random() < HABIT.skip) next = (next + 1) % list.length;
    }
    this.stop = next;
    this.habitDone = false;
    // The gas bill is always the full safe window.
    this.remaining = this.destination.seconds * HZ
      * (world.round.act === 2 && this.destination.activity !== 'bill' ? HABIT.dwell : 1);
    this.travel('Routine', this.destination);
  }

  /** M-162: he has said PARTING.line. Once a game: the room carries it over a checkpoint. */
  hinted = false;
  /** While he says it: to whom, until when, and how he stood before. */
  private aside?: { to: Character; until: number; back: number };
  /** Act 1, in the calm or at his tea: to the first player near him in plain sight he stops, turns and says it, once. No such moment
   *  before 10 °C: never. True while he stands turned to them. */
  private parting(world: World, now: number) {
    const calm = this.act === 1 && (this.cycle === 'calm' || this.cycle === 'release') && (this.state === 'Routine' || this.state === 'Distracted' || this.state === 'Tea') && !this.sweep && !this.guard && !this.pen, near = (p: Player) => Math.hypot(p.x - this.pose.x, p.z - this.pose.z);
    if (!this.aside && calm && !this.hinted && !this.freeTalk && now >= PARTING.fromTicks && !this.reading && !world.still && !world.tense && !world.chat?.length
      && !(this.cycle === 'calm' && this.keen && this.cycleLeft < PARTING.beforeTicks)) {
      // (Who is in his room gets told off, and soon caught.)
      const to = world.players.filter((p) => p.connected && roomAt(p) !== 'sebi' && near(p) < PARTING.near && sees(this.pose, p, world.closed, [], PARTING.near, Math.PI)).sort((a, b) => near(a) - near(b))[0];
      if (to && this.say(PARTING.line, now)) { this.hinted = true; this.aside = { to: to.character, until: this.quietUntil, back: this.pose.yaw }; }
    }
    const { aside } = this;
    if (!aside) return false;
    if (!calm || now >= aside.until || this.line?.id !== PARTING.line) {
      if (calm) this.pose.yaw = aside.back;
      this.aside = undefined;
      return false;
    }
    const to = world.players.find((p) => p.connected && p.character === aside.to);
    if (to) { const turn = Math.atan2(-(to.x - this.pose.x), -(to.z - this.pose.z)) - this.pose.yaw; this.pose.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * .2; }
    return true;
  }

  /** A door that swings towards him opens while he is still out of its leaf's reach: is it that close on his way? */
  private ahead(door: typeof doors[number]) {
    const { distance, angle } = fromHinge(door.id, this.pose);
    if (angle <= 0 || distance > SEBI.doorAhead + door.box.w + door.box.d) return false;
    let from: Point = this.pose, walked = 0;
    for (const next of this.path) {
      if (crosses(from, next, door.box)) return walked + distanceTo(from, door.box) <= SEBI.doorAhead;
      walked += Math.hypot(next.x - from.x, next.z - from.z);
      if (walked > SEBI.doorAhead) return false;
      from = next;
    }
    return false;
  }

  private walk(closed: string[], sealed: boolean, speed = this.speed) {
    let budget = speed / HZ;
    this.blocked = false;
    while (budget > 0 && this.path.length) {
      const next = this.path[0];
      const dx = next.x - this.pose.x, dz = next.z - this.pose.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-8) { this.path.shift(); continue; }
      // M-027: a barricaded door does not open: he stops at it until the boards give. Only when his path leads through
      // it: walking past it (the bath2 doorway is next to the gaming room's) he goes on (review M-027).
      if (this.locked.length) {
        const inside = (p: Point, id: string) => !onStairs(p) && !inRed(p) && roomAt(p) === id;
        if (doors.some((door) => this.locked.includes(door.id) && this.path.some((p) => inside(p, door.id) !== inside(this.pose, door.id))
          && (crosses(this.pose, next, door.box) || distanceTo(next, door.box) <= RADIUS + SEBI.grid))) { this.blocked = true; break; }
      }
      for (const door of doors) {
        const index = closed.indexOf(door.id);
        if (this.locked.includes(door.id) || this.lockup.shut && door.id === LOCKUP.room) continue;
        // He opens a door his next stretch of path runs through (not only one next to a waypoint: long straight
        // stretches skipped over a doorway and walked him into the leaf).
        if (index >= 0 && !(sealed && door.id === RED.door)
          && (this.state !== 'Watch' && distanceTo(next, door.box) <= RADIUS + SEBI.grid || crosses(this.pose, next, door.box) || this.ahead(door))) closed.splice(index, 1);
      }
      const step = Math.min(distance, budget);
      this.pose.x += dx * step / distance;
      this.pose.z += dz * step / distance;
      this.pose.yaw = Math.atan2(-dx, -dz);
      budget -= step;
      if (distance <= step) this.path.shift();
    }
  }

  tick(world: World) {
    const { round, closed, players } = world;
    if (round.phase !== 'playing') return;
    const now = round.elapsed;
    this.act = round.act;
    this.lastTick = round.elapsed;
    this.shutDoors = closed;
    this.locked = world.locked ?? [];
    this.barred = world.barred ?? [];
    // M-061: both stand still.
    if (this.smack && now - this.smack.tick >= (this.smack.strike ? (this.flung ? FLING.out : STRIKE.ticks) + STRIKE_OUT : CATCH_CLIP_TICKS)) this.smack = undefined;
    if (this.slap) {
      if (now - this.slap.tick < this.slap.ticks) return;
      this.slapped(world);
    }
    if (this.grip) { this.fight(world); return; }
    if (this.nabbed && this.nabs(world)) return;
    if (this.flung && this.flings(world)) return;
    // M-055: out of the light, he hunts whoever held it.
    const quarry = this.guard?.stage === 'hunt' && world.players.find((p) => p.connected && p.character === this.guard!.quarry);
    if (quarry && this.seen.includes(quarry.character)) this.quarryAt = { x: quarry.x, z: quarry.z };
    // M-108: at home only where he saw them last.
    this.prey = quarry && this.haunt ? this.quarryAt ? [this.quarryAt] : [] : quarry ? [{ x: quarry.x, z: quarry.z }] : world.players.filter((p) => p.connected).map((p) => ({ x: p.x, z: p.z }));
    if (this.haunt) this.watchRed(world, this.haunt);
    this.around = world.players;
    if (this.state === 'Stairs') { this.climbStairs(world); return; }
    if (round.act === 3) this.lit(world);
    // M-027: stunned (the fuse, the window trap): he stands where he is; the world goes on around him.
    this.sliding(now);
    if (this.stunned <= 0) this.jig = undefined;
    if (this.stunned > 0) {
      // M-067: the fall took him a little on: his way from there, or back to where he was busy.
      if (!--this.stunned && this.slip && Math.hypot(this.pose.x - this.slip.x, this.pose.z - this.slip.z) > SEBI.grid) {
        const way = route(this.pose, this.path.at(-1) ?? this.slip);
        // The first grid point may be a hair behind him.
        this.path = way.filter((p, i) => i > 1 || i === way.length - 1 || Math.hypot(p.x - this.pose.x, p.z - this.pose.z) > SEBI.grid);
      }
      this.sayQueued(now);
      return;
    }
    if (this.posted(world)) { this.sayQueued(now); return; }
    if (this.shaken) { this.shaken = false; this.resume(world); }
    if (this.ends && world.finale) { this.ending(world, world.finale); return; }
    if (this.state === 'Stare' && --this.stare <= 0) {
      this.stare = 0;
      // M-123: right after the flip he leaves them alone in the dark for a while; later stares just end in the hunt.
      if (world.red.thermostat === 'wall' && round.act === 3) {
        while (this.nextAlert !== null && round.temperature >= this.nextAlert) this.alerts++;
        this.quietTill = (round.flipTick ?? now) + REDROOM.quietTicks;
        this.spare(world.players.map((p) => p.character), this.quietTill);
        this.hunt();
      } else if (this.cycle === 'release' && !this.sweep) this.travel('Tea', landmarks.lecture.sebi);
      else this.hunt();
    }
    // Then he takes the thermostat behind the red door.
    if (round.act === 3 && world.red.thermostat === 'wall' && now >= (round.flipTick ?? 0) + REDROOM.homeTicks && !this.guard
      && (this.state === 'Hunt' || this.state === 'Investigate')) {
      this.errand = this.fixing = 0;
      this.check = this.lure = undefined;
      this.cycle = 'calm';
      this.cycleLeft = this.span(CYCLE.calm);
      this.travel('Carry', this.dial(world));
    }
    this.sayQueued(now);
    this.mutter(world);
    this.fake(world);
    // The clock runs through a stare too; every change of phase waits until he is free.
    this.rhythm(world);
    this.imprisoned(world);
    // A check of the red room is due (sooner with every crack, at once after a wrong USE in there).
    // A timed look waits until he is free; a wrong USE pulls him from a lure or a walk to the heat as well. Never
    // from a look into a hiding spot he is standing at, a lecture or an ear walk.
    const free = this.state === 'Hunt' || this.state === 'Investigate' || this.state === 'Check' && this.path.length > 0;
    if (round.act === 3 && world.red.thermostat === 'ice' && !world.red.occupied && !inRed(this.pose) && !this.visit?.over
      && now >= this.redAt && free && !this.haunt) {
      this.errand = 0;
      this.check = this.lure = undefined;
      this.travel('RedCheck', redPoints.hall);
    }
    // On a floor nothing draws him off.
    if (!this.watching && !this.busy && !this.reading && !inRed(this.pose) && this.state !== 'RedCheck' && now >= this.quietTill) {
      const mounted = world.red.thermostat === 'wall' || world.red.thermostat === 'hung';
      // Alerts wait for the calm (a hunt or the tea first): they count as one trip when he gets to them.
      // M-092: they wait for the end of his film too (not on his way to it: a barricade there would hold him for long).
      // M-123, the minute at home: he fetches it at its end, an alert does not send him there before.
      if (round.act === 3 && world.red.thermostat === 'wall') while (this.nextAlert !== null && round.temperature >= this.nextAlert) this.alerts++;
      if (mounted && !(this.viewing && !this.path.length) && this.cycle === 'calm' && this.state !== 'Signs' && !this.guard && this.nextAlert !== null && round.temperature >= this.nextAlert && !this.cut(this.dial(world))) {
        // Alerts missed while he was busy count as one: a single trip to the thermostat.
        while (this.nextAlert !== null && round.temperature >= this.nextAlert) this.alerts++;
        if (round.act < 3) this.say(this.alerts <= 1 ? 'L01' : round.temperature >= FOURTEEN.from && round.temperature <= FOURTEEN.to ? 'L02' : 'L03', now, 8);
        else this.say('L18', now, 40);
        this.check = undefined;
        this.travel('GoToThermostat', this.dial(world));
      }
      // On his way to a lure, or fixing it, he does not turn for footsteps (they would restart the fix forever).
      if (this.state !== 'Distracted' && this.state !== 'Leave' && this.state !== 'Locked' && !this.visit?.over && (this.cycle === 'calm' || this.cycle === 'hunt') && this.state !== 'Signs') this.listen(world);
      if (world.hush && this.haunt && this.visit?.over === false && !this.target) this.leaveFloor();
      if (this.haunt && this.visit?.over === false) this.glared(world, this.haunt);
      // M-108: what they set up for him works on a visit too.
      if (this.cycle === 'calm' && !this.sweep || this.haunt && this.visit?.over === false) this.tempt(world);
    }
    // The lure he was walking to is gone (someone turned the water off): never mind.
    if (this.state === 'Distracted' && !world.lures.some((l) => l.kind === this.lure?.kind && l.id === this.lure.id)) {
      this.lureFree = now + LURE.gapTicks;
      if (this.viewing) this.lureAt.film = now + SEBI_TV.restTicks;
      this.lure = undefined;
      this.carryOn(world);
    }
    if (this.state === 'EjectPlayer' && !this.holding) this.chase(world);
    if (this.slap) return;
    if (this.state === 'Lecture') this.lecturing(world);
    if (round.act === 3 && this.state === 'EjectPlayer' && this.holding && !this.blocked && ++this.led > LOCKUP.walkTicks) this.cutShort(world);
    this.looks = this.dread.tick(this.pose, this.dreading, now, this.dreading && !this.reading);
    const aside = this.parting(world, now);
    // The bill's time runs on.
    if ((this.looks || aside) && this.arrived) this.remaining--;
    const pulling = this.pulling(world, now), still = this.heeding() || this.looks || aside || pulling;
    // (Not before he goes: the clips have them at his hand already.)
    if (this.holding && this.pull > 0 && !pulling) this.pull = Math.max(0, this.pull - 2);
    else if (!still) {
      this.walk(closed, round.act === 3);
      if (this.holding && !this.blocked) this.trail.push({ x: this.pose.x, z: this.pose.z });
    }
    this.banging(world);
    this.toCeiling();
    if (!this.path.length && !still) {
      switch (this.state) {
        case 'EjectPlayer':
          if (this.holding && this.target && inRed(this.pose)) {
            // Out of the red room with the ear in hand, then on to the kitchen.
            this.pose = { ...this.pose, ...redPoints.hall };
            this.trail = [{ ...redPoints.hall }];
            this.path = this.wayBack();
          } else if (this.holding && this.target && round.act === 3) {
            this.putIn(world);
          } else if (this.holding && this.target) {
            // In the kitchen, face to face: the lecture starts.
            this.ejections++;
            this.holding = false;
            this.trail = [];
            this.state = 'Lecture';
            this.pose.yaw = landmarks.lecture.sebi.yaw;
            this.lecture = new Lecture(this.target, { random: this.random, deck: this.deck });
            this.say(['L11', 'L12', 'L13'][Math.floor(this.random() * 3)], now);
            this.lecture.begin();
          }
          break;
        case 'GoToThermostat':
          this.visits++;
          // M-026: he switches the heating off. Every open radiator goes cold until someone switches it back on.
          // M-027: jammed (tape, a coin, gum): he fiddles with it and gives up.
          // M-054: that is when its time starts.
          if (world.heat?.mounted && world.heat.jammed) { world.heat.fiddle?.(); this.sayFrom(this.pools.jam, now, 'news'); this.carryOn(world); break; }
          if (world.heat?.mounted) {
            world.heat.off();
            // From act 2 on he takes it with him and tapes it to another room's wall (step 7).
            // Not while he is shut in with it (M-054).
            // M-089: before 16 °C from the level's own degree on on, by the alert he came for.
            if (round.act >= 2 && !this.pen && (round.act === 3 || this.alerts === 0 || Math.max(this.level.alerts[this.alerts - 1], round.temperature) >= this.level.moves) && (round.act === 3 || this.roams === Infinity)) { this.relocate(world); break; }
          }
          // From act 2 on he does not just leave: he looks under his own bed first.
          if (round.act === 1 || !this.startCheck('sebi', world)) this.carryOn(world);
          break;
        case 'Investigate':
          if (--this.investigation > 0) break;
          if (round.act === 1 || this.visit?.over || !this.startCheck(roomAt(this.pose), world)) this.carryOn(world);
          break;
        case 'Check':
          this.checking(world);
          break;
        case 'Hunt':
          // M-053: a look all round the room.
          if (this.visit) {
            if (this.pause === SWEEP.lookTicks) { if (this.haunt) this.say('L14', now, HUNT.mutterSeconds); else this.say('M2', now, 0, 'news'); }
            this.pose.yaw += Math.PI * 2 / SWEEP.lookTicks;
          } else if (this.pause === HUNT.pauseTicks) this.say('L14', now, HUNT.mutterSeconds);
          if (--this.pause > 0) break;
          this.quarryAt = undefined;
          if (round.act === 1 || now < this.quietTill || !this.huntRoom || !this.startCheck(this.huntRoom, world)) this.hunt();
          break;
        case 'Routine': {
          const stop = this.destination;
          if (round.act === 3) { this.hunt(); break; }
          this.arrived = true;
          if (!this.habitDone) {
            this.habitDone = true;
            // Habit: he airs the flat out. The temperature drops until someone closes the window.
            if (stop.window && !world.windows.includes(stop.window)) {
              world.windows.push(stop.window);
              this.say('L04', now);
            }
            if (stop.activity === 'bill') this.say('L06', now);
            if (stop.activity === 'clothes') this.say('L10', now, 60);
            // Act 2: he checks one hiding spot in the room he walks into, then comes back to this stop.
            if (round.act === 2 && !this.dread.due(now) && this.startCheck(roomAt(this.pose), world)) break;
          }
          this.pose.yaw = stop.yaw;
          if (--this.remaining <= 0) this.advance(world);
          break;
        }
        // The interactions that enter these states belong to later cards.
        case 'Distracted':
          this.fixLure(world);
          break;
        case 'Carry':
          this.carry(world);
          break;
        case 'RedCheck':
          this.redCheck(world);
          break;
        case 'Signs':
          // He stands and looks around, slowly.
          this.pose.yaw += .045;
          break;
        case 'Tea':
          if (!this.brewing) {
            this.pose.yaw = landmarks.lecture.sebi.yaw;
            // Tried every tick at the kettle until it fits the talk budget (a lecture or a "lost you" just before
            // used to cost the tea its line for good).
            this.brewing = this.sayFrom(this.pools.tea, now);
          }
          break;
        case 'Relocate':
          world.heat?.mount(this.moving!, true);
          this.taped(now);
          this.moving = undefined;
          this.carryOn(world);
          break;
        case 'Visitor':
          this.pose.yaw = Math.PI;
          if (this.dismissed) this.carryOn(world);
          break;
        case 'Ceiling':
          this.onCeiling(world);
          break;
        case 'Watch':
          this.atDoor(world);
          break;
        case 'Leave':
          this.goDown();
          break;
        case 'Debate': case 'Stare': case 'Locked': case 'LockUp': case 'Flee': break;
        case 'Lecture': break;
      }
    }
    this.seen = this.reading ? []
      : players.filter((p) => p.connected && this.sight(p, world)).map((p) => p.character);
    if (this.busy || this.reading || this.cycle === 'release') return;
    const hunting = this.cycle === 'hunt';
    if (round.act === 3 || hunting) {
      // The hunt: whoever he sees gets the lecture. Act 3 outside a hunt: only whoever he walks into.
      // M-055: after the light it is that one player he is after, the others only when he walks into them.
      // M-053: whoever is in Bunica's room while she is up is hers, seen through the door or not.
      // M-093: nobody at all while he keeps away from the door that gave, not even a phone that has just come back.
      const able = this.keen && now >= (this.guard?.calm ?? 0) ? players.filter((p) => this.seen.includes(p.character) && !world.barred?.includes(roomAt(p)) && (this.spared.get(p.character) ?? 0) <= now
        && (hunting && (!this.guard || p.character === this.guard.quarry) || Math.hypot(p.x - this.pose.x, p.z - this.pose.z) <= CYCLE.closeCatch)) : [];
      // M-161: of several, first the one they named.
      const named = round.act === 3 ? this.after ?? this.memories?.person : undefined, prey = able.find((p) => p.character === named) ?? able[0];
      if (prey) {
        if (prey.character === named) { this.memories?.use('person'); this.after = undefined; }
        // Your name once per act; after that one of the chase lines.
        if (this.named.get(prey.character) !== round.act) {
          this.named.set(prey.character, round.act);
          this.say(`L17_${prey.character}`, now, 0, 'urgent');
        } else this.sayFrom(this.pools.chase, now, 'urgent');
        this.startChase(prey);
      }
    } else if (this.ejects) {
      const inHere = (p: Player) => this.seen.includes(p.character) && roomAt(p) === 'sebi';
      // M-092: come for his film, he first leaves them the time to walk out.
      if (this.viewing && this.room === 'sebi') for (const p of players) if (inHere(p) && !this.told.has(p.character)) this.told.set(p.character, now + SEBI_TV.graceTicks);
      const intruder = players.find((p) => inHere(p) && !this.leaving(p.character)
        && (this.spared.get(p.character) ?? 0) <= now);
      if (intruder) {
        this.say('L07', now, 15);
        // On his way there, not yet in his room, he only says it.
        if (this.keen && !(this.viewing && this.room !== 'sebi')) this.startChase(intruder);
      } else if (players.some((p) => inHere(p) && this.leaving(p.character))) this.say('L07', now, 15);
    }
  }

  snapshot(): SebiSnapshot {
    const check = this.check && {
      spot: this.check.spot,
      phase: this.path.length ? 'coming' as const : this.check.ticks < CHECK.warnTicks ? 'warn' as const : 'hold' as const,
    };
    const sweep = this.sweep, stairs = this.state === 'Stairs';
    const haunt = this.haunt, here = haunt ? !stairs : sweep ? this.about : this.coming <= STAIRS.stepsTicks;
    const way = haunt && this.about ? haunt.sign?.way ?? haunt.way : undefined, door = this.leaf;
    return { ...this.pose, ...(stairs && !here ? { away: true } : {}), ...(this.spent ? { spent: true as const } : {}), ...(this.post && !this.post.open && this.act === 3 ? { lurks: true as const } : {}),
      ...(way ? { way } : {}), ...(door ? { door } : {}), ...(haunt?.far && this.lastTick - haunt.far.tick < 3 * HZ ? { far: haunt.far } : {}),
      // (M-182: nobody is told that he waits for a scene.)
      ...(sweep && !this.post && (here || way) ? { sweep: stairs && !sweep.going ? 'warn' as const : stairs || this.state === 'Leave' ? 'leave' as const : 'here' as const } : {}),
      ...(sweep && here && stairs && !haunt ? { steps: Math.round((sweep.going ? .7 * sweep.going / SWEEP.goneTicks : 1 - .7 * this.coming / SWEEP.warnTicks) * 100) / 100 } : {}), state: this.state, variant: this.variant, activity: this.destination.activity,
      ...(this.pen && this.locked.includes(this.pen) ? { shut: this.pen } : {}), ...(this.bang.tick ? { bang: this.bang.tick } : {}),
      moving: this.path.length > 0 && !this.blocked && !haunt?.heed && !this.looks && !this.aside && this.stunned <= 0 || stairs && here, alerts: this.alerts, speed: this.speed, nextAlert: this.nextAlert,
      visits: this.visits, seen: [...this.seen], ejections: this.ejections, lectures: this.lectures, target: this.target,
      ...(this.ear && this.lastTick < Math.max(this.ear.view.until, this.ear.view.film?.until ?? 0) ? { grab: this.ear.view } : {}), ...(this.flung ? { flung: this.flung.view } : {}),
      ...(this.smack ? { slap: { ...this.smack } } : {}), ...(this.slip ? { slip: this.slip } : {}), ...(this.jig && this.stunned > 0 ? { dance: this.jig } : {}), ...(check ? { check } : {}), ...(this.line ? { say: this.line } : {}),
      ...(this.lure && this.state === 'Distracted' ? { lure: { kind: this.lure.kind, id: this.lure.id } } : {}),
      ...(this.reading ? { left: Math.ceil(this.remaining / HZ) } : {}),
      cycle: { phase: this.cycle, left: Math.ceil(this.cycleLeft / HZ) },
      ...(this.state === 'Ceiling' && this.ceiling?.up ? { ceiling: { room: this.ceiling.room,
        zoom: this.ceiling.ticks > HORROR.climbTicks + HORROR.turnTicks * .75 } } : {}),
      // The room a hunt heads for, and searches on arrival (acts 2–3 check its hiding spots).
      ...(this.cycle === 'hunt' && (this.state === 'Hunt' || this.state === 'Check') && this.huntRoom ? { heading: this.huntRoom } : {}) };
  }
}
