import { Sebi, type HeatControls, type Lure, type Noise, type World } from './sebi.ts';
import { Taps } from './taps.ts';
import { ThermalRound } from './thermal.ts';
import { doorSide, radiatorStand, seatVisitors, shutOff, tvStand, wayOut, route } from './navigation.ts';
import { Items } from './items.ts';
import { Lockup } from './lockup.ts';
import { Bed } from './bed.ts';
import { Friends } from './friends.ts';
import type { Friend } from '../shared/friends.ts';
import { HAUNTED, Haunted } from './haunted.ts';
import { Finale } from './finale.ts';
import { ANVIL, FINALE, GRIP, STUMBLE, flying } from '../shared/finale.ts';
import { Hammer } from './hammer.ts';
import { APART, Moments } from './moments.ts';
import { Act1, BILL_ROOMS, linesAt, wet } from './act1.ts';
import { Staging, type Stage } from './staging.ts';
import { onFilm } from '../shared/slowmo.ts';
import { aroundStand, groundOf, groundOfFilm, groundOfStage, Clearing, LEAVES, type Ground } from './leaving.ts';
import { Chase } from './chase.ts';
import { Act2, setsOff } from './act2.ts';
import { Rhythm } from './rhythm.ts';
import { sees } from '../shared/level/sight.ts';
import { KEY_LIES, RED_KEY, RHYTHM, type StoryChase } from '../shared/rhythm.ts';
import { ACT2 } from '../shared/act2/chases.ts';
import { BALCONY, taps } from '../shared/level/apartment.ts';
import { act2, onCoffeeTable, SCENES, SWEPT, type StagedChase } from '../shared/act2/stage.ts';
import { COMES_TO, comesIn, FRIEND } from '../shared/friendplace.ts';
import { act4, PLACES as FLIGHT } from '../shared/act4/stage.ts';
import { PLACES as BANISTER, railChase } from '../shared/rail/stage.ts';
import { ACT3 } from '../shared/act3/chases.ts';
import { act5, CLUTCH, inHall, PLACES } from '../shared/act5/stage.ts';
import { DOOR as ROACH_DOOR } from '../shared/roachman/chases.ts';
import { ENDS as ROACH_ENDS, FELL as ROACH_FELL, leaves, PLACE as ROACH_PLACE, roachChase, STARTS as ROACH_STARTS } from '../shared/roachman/stage.ts';
import { atFridge, PLACES as FRIDGE_PLACES, TIPS_FROM } from '../shared/act5/fridge/stage.ts';
import { passEnds } from '../shared/last/chases.ts';
import { AFTER } from '../shared/last/scene.ts';
import { Door } from './door.ts';
import { within } from '../shared/level/clearance.ts';
import { freed, REACH, shoulderAt, shouldering } from '../shared/level/shoulder.ts';
import { ACT1 } from '../shared/chases-act1.ts';
import { Leaving } from '../shared/act1/left.ts';
import { CHASE, STRUGGLE, type ChaseAct, type ChaseId, type ChaseView, type Stand } from '../shared/chases.ts';
import { INJURY, type Death } from '../shared/players/injury.ts';
import { atDoor, DOOR_ID, doorRows, doorYaw } from '../shared/door.ts';
import { catcher } from '../shared/level/throw.ts';
import { clearLine } from '../shared/level/plush.ts';
import { WAYS, offCameras } from '../shared/haunt.ts';
import { Visit } from './visit.ts';
import { ECHO, Memories, type Kept } from './memories.ts';
import { LAMP_DOOR, lampFoot } from '../shared/level/lamp.ts';
import { Lamp, Lock, puzzleOf, type Puzzle, type Slip } from './puzzles.ts';
import { Adverts, type Parlour } from './granny.ts';
import { Deaths, type Mark, type Place } from './deaths.ts';
import { Notebook } from './notebook.ts';
import { Advice, Ballot, type Reason } from './vote.ts';
import { Director, watched } from './horror.ts';
import { Drunk } from './adita.ts';
import { Scares, type Force, type ScareStage } from './scares.ts';
import { inWay, fling, wayOut as pullWay } from './flung.ts';
import { FLING } from '../shared/players/fling.ts';
import { Shades } from './shades.ts';
import { House } from './house.ts';
import { LEAF, packAt } from '../shared/level/house.ts';
import { backWay, Vermin, type VerminWorld } from './vermin.ts';
import { backAt, BRUSH, VERMIN, washerStand } from '../shared/vermin.ts';
import { Chatter } from './chatter.ts';
import { Plushes } from './plush.ts';
import { hitAt, talkPoint, LIFT, LIFT_CLEAR, offWay, placeOn, standStill, type LiftView } from '../shared/adita/story.ts';
import { FRONT_AT, LIE, second } from '../shared/reddoor/scene.ts';
import { castOf, snatching } from '../shared/snatch/story.ts';
import { carolOn, downstairs, isBelow } from '../shared/santas/story.ts';
import { feast, feastStep, type Feast } from '../shared/santas/after.ts';
import { lineSeconds } from '../shared/voice-lines.ts';
import { createFilmClock, FILM_AGAIN_MS } from '../shared/film.ts';
import { OPENING_ALONE_MS, OPENING_SPARE_MS, OPENING_WAIT_MS, openingPlan } from '../shared/opening.ts';
import { EarlySteps, type Early } from '../shared/quest.ts';
import { feeds, onCamera } from '../shared/level/cameras.ts';
import { actTicks, type ActKind } from '../shared/players/acts.ts';
import { barred, busy, CLIP_TICKS, HIT_TICKS, maySlap, slapSide } from '../shared/level/slap.ts';
import { MODES, modeById, type Mode } from '../shared/modes.ts';
import { digitSpot } from '../shared/level/digits.ts';
import { canSit, crushed, maySit, PC_SEAT, PCS, SEAT, seatById, standUp, takenSeats, TOPPLES, type Seat } from '../shared/level/seats.ts';
import { AERIAL_ID, allTargets, atAerial, canChain, containerById, containers, frontPoint, FRIDGE, FRIDGE_DOOR, fusePoint, placeOf, scatter, type ItemKind } from '../shared/level/items.ts';
import { ACTS, FIRST_KNOCK, PARTING, CHARACTERS, CHATTER, CHECK, paceFor, BARE, type Level, type Levels, GHOST, HABIT, HEAT, HIDE, HZ, ITEMS, KEY, LOADING_MS, LOCKUP, LURE, NOTEBOOK, PUZZLE, REDROOM, RESERVE_MS, ROUND, RUN, SANTAS, SEARCH, SLAP, SNATCH, SWEEP, LAMP, LAST, STAIRS, STARS, WALK_SPEED, type Character, WALK } from '../shared/constants.ts';
import { CASE_DOWN, CHAIR_DOWN, CURTAIN_TORN, FALLEN, SHOVED, TABLE_SHOVED, frontDoor, CLOTHES_FROM, DOOR_ROOMS, doors, FRIDGE_DOWN, FRIDGE_LIES, FRONT_OPEN, furniture, heaters, holeOf, inRed, LANDING, landmarks, mountPoint, NO_DOORS, onStairs, RED, RED_BROKEN, roomAt, rooms, spawns, stairPoints, WELL, type Point, type RoomId } from '../shared/level/apartment.ts';
import { inSweep, openLeaves, SWING_MS } from '../shared/level/swing.ts';
import { caseStands, approach, blocked, canHide, covers, freeAlong, freeNear, distanceTo, doorsInReach, exitSpot, fixturesInReach, move, nearby, pieceRoom, pastBalcony, RADIUS, stepAside, targetsInView, throughWall,
  windowInReach, spotRoom as hideRoom, mountStand, besideCase, onCase, type Scene, type Target } from '../shared/level/motion.ts';
import { holders, placeShut } from '../shared/level/places.ts';
import { nooks, redPoints, type NookId } from '../shared/level/red.ts';
import type { RedVisit } from '../shared/possessed.ts';
import { ANOMALIES, atHome, FELLED, lanes, nearSide, type WalkView, floorOf, GRANNY, HOME, PADLOCK, SEARCHED, SLEEPER, SOFA, TOP, type Anomaly, type Floor } from '../shared/level/stairs.ts';
import type { AditaView, AdviceView, GhostAction, Intent, JoinResult, LectureView, MistakeView, PageView, PcView, Player, RecapView, RedState, Result, SebiState, SlapView, Snapshot, StairsView, UseKind, UseRequest } from '../shared/protocol.ts';

/** The thermostat (M-026): on its wall in `room` unless Sebi carries it; `tape` ticks of held USE still needed to
 *  pull his tape off (0: none); `shown`: tick until which the TV shows where he put it; `last`: the room it came from. */
/** M-191: `loose`: without tape, to be taken down; `by`, `at`: in whose hands, or where on the floor (before 16 °C; after it `red` says so). */
export interface Stat { room: RoomId; on: boolean; tape: number; carried: boolean; shown?: number; last?: RoomId; loose?: true; by?: Character; at?: Point }
const freshStat = (): Stat => ({ room: 'sebi', on: true, tape: 0, carried: false });

/** M-032: the climb. `entered`: someone has walked into this floor's flat; `home`: our flat as it was left. */
/** M-039: `adita`: the drunk on this climb's landings. */
interface Climb { floor: number; since: number; entered: boolean;
  /** M-051, floor 0: Sebi has the thermostat since then. */
  taken?: StairsView['taken'];
  /** This floor's flat was entered (floor 23: its door slammed); its hiding place was opened; the ticks of USE left on floor 2's. */
  hello?: number; done?: number; /** M-196: since when his note is on the screens. */ said?: number; search: number; searchedAt?: number;
  /** Floor 23: the first one is in; what is still wrong, the last find, what a ghost lights. */
  inside?: number; odd: Anomaly['id'][]; find?: StairsView['find']; glow?: { id: Anomaly['id']; until?: number };
  adita: Drunk;
  /** M-193: since when he lies on the half-landing below. */
  fell?: number;
  /** M-052, the last landing: Adiță in its lift (undefined: no screen had him when they came), and whether the door of 23 was
   *  opened (see openTop()). */
  lift?: LiftView; opened?: boolean;
  /** M-102: they are between two floors: who has not turned on the half-landing yet; since when somebody is up; who is brought up. */
  walk?: { way: WalkView['way']; since: number; turned: boolean; /** Ticks nobody has been on the steps. */ off?: number; /** M-166: he came up behind the first of them. */ fled?: true; /** M-193: he is on his way after them. */ comes?: true; under: Set<Session>; first?: number; fetched: Map<Session, number>;
    /** M-185: whose scene on the steps is still to come and who has stood about too long: they walk into it by themselves. */
    leads?: { who: Session; since: number }; adita?: AditaView; lift?: LiftView };
  /** M-042: this floor's puzzle, its last mistake, how many of them brought Sebi closer. */
  puzzle?: Puzzle; mistake?: MistakeView; hurried: number;
  /** M-056, floor 1: the plush animals. */
  plush?: Plushes;
  /** M-167, floor 3: the tall man of cockroaches was there. */
  tall?: true;
  home?: Home }

/** Our own flat, while they are on another floor or in a checkpoint (M-123). */
interface Home { closed: string[]; windows: string[]; open: RoomId[]; openedAt: [RoomId, number][]; openedBy: [RoomId, Character][]; items: Items; clothes: { id: number; x: number; z: number; since: number }[] }
const copyOf = (home: Home): Home => ({ closed: [...home.closed], windows: [...home.windows], open: [...home.open], openedAt: [...home.openedAt], openedBy: [...home.openedBy],
  items: home.items.copy(), clothes: home.clothes.map((pile) => ({ ...pile })) });
interface Flat extends Home { stat: Stat; burned: string[]; remembered: Kept; /** M-128: how often he had each of them on his shoulder. */ shouldered: [Character, number][]; /** M-192: how often the saxophone had been played. */ sax: number }

/** M-044: a page that waits does not open over these: he is looking for somebody. */
const ALERT = new Set<SebiState>(['Stare', 'Investigate', 'Check', 'Hunt', 'Signs', 'EjectPlayer', 'Stairs', 'LockUp', 'Watch', 'Flee']);

interface Session {
  socket: string | null;
  character: Character | null;
  pose: Intent;
  input?: Intent & { seq?: number; hold?: boolean; /** M-091: what the phone shows as held (`kind:id`). */ on?: string; breath?: boolean; /** M-056: how far up or down the phone looks. */ pitch?: number; /** M-210: how far down their finger has the string, 0 to 1. */ pull?: number; /** M-208: her TV's dial in their hand. */ dial?: number };
  ack?: number;
  lastInput?: number;
  /** M-190: their phone lies hidden or upright: it sends, but nobody plays on it. */
  away?: boolean;
  /** M-042: metres walked in this tick. */
  moved?: number;
  /** Metres of it towards the front door. */
  outward?: number;
  /** Set while a dropped player waits in the lobby or level select. */
  droppedAt?: number;
  /** M-123: the tick their phone left this round, so a pause does not count (-Infinity: they left it on purpose). */
  gone?: number;
  /** M-030 step 11: pressed READY on the loading screen. */
  ready?: boolean;
  loaded?: boolean;
  shown?: number;
  /** The bed or wardrobe this player is hiding in. */
  hidden?: string;
  /** Let their breath go while Sebi was checking their hiding spot. */
  slipped?: boolean;
  /** Ticks of the current check's hold phase they have been through. */
  checked?: number;
  /** Tick until which Sebi's sweater slows them. */
  sweaterUntil?: number;
  /** How many of them they have had this round (M-089). */
  sweaters?: number;
  /** The item that was of no use here a moment ago. */
  failed?: { kind: ItemKind; tick: number };
  carrying?: 'clothes' | 'thermostat';
  device?: 'phone' | 'desktop';
  /** Ticks of USE held on the red room's door so far. */
  exiting?: number;
  /** M-026: ticks of USE held on a closed radiator's valve or on the thermostat's tape, and on which one. */
  valve?: { on: string; ticks: number };
  /** Caught for good: out for the rest of the run (a ghost). */
  ghost?: boolean;
  /** M-027: the inventory (at most ITEMS.slots). */
  items?: ItemKind[];
  /** Ticks at which the ghost's knock and ping are ready again. */
  knockAt?: number;
  pingAt?: number;
  /** M-051: the arrival tick of the floor this ghost has helped on. */
  helpedAt?: number;
  /** M-044: the page on this phone. Not `open` yet: Sebi is after them, it opens once he lets go. */
  page?: PageView & { open?: boolean; wait?: number };
  /** One more, taken before the first could open. */
  nextPage?: Session['page'];
  /** M-058: ticks of the last slap they gave, and got. */
  slapAt?: number;
  slappedAt?: number;
  /** M-067: what their hands did last. */
  act?: Player['act'];
  /** M-073: where they sit, and where they stood before. `let`: the stick has been let go of since. `pc`: they use the PC. */
  seat?: Seat & { from: Point; let?: boolean; pc?: boolean };
}

/** How long a door's swing pushes people aside (the screens' SWING_MS). */
/** M-112: the one on the ceiling has just fled down the stairs: so much later the real Sebi comes up them. */
const FLED_TICKS = 15 * HZ;
/** M-130: ticks after a film in the dark until he has found the switch. */
const FINDS = 1.2 * HZ;
/** M-166: metres up the flight from floor 1 when he comes from below. */
const FLIGHT_FROM = .9, /** M-198: so far from its foot somebody has set out. */ ON_STEPS = .35;
/** M-193: where he stays after the bookcase: behind the gaming room's door, where its film leaves him. `out`: before that door, in the hall. `door`: inside the
 *  front door, on his way after them. */
const KEPT = { room: 'gaming' as RoomId, at: { x: 4.55, z: 9.95, yaw: Math.atan2(-(5.25 - 4.55), -(9.7 - 9.95)) }, out: { x: 5.95, z: 9.2 }, door: { x: 7.8, z: 9.75, yaw: Math.PI } } as const;
/** M-185: so long at most somebody is walked to where a scene on the stairs begins. */
const LEAD_TICKS = 8 * HZ;
const SWING_TICKS = Math.ceil(SWING_MS / 1000 * HZ);

/** M-130: the story's first three, in order. */
const FIRST = ['bill', 'slipper', 'bath'] as const;
/** M-188: these are played behind the shut door of their room. */
const SHUTS: readonly StoryChase[] = ['bath', 'fridge'];
/** M-197: after a throw he is out of breath for so long. */
const LAST_REST = 13 * HZ;

export class Room {
  readonly code: string;
  private sessions = new Map<string, Session>();
  private phase: Snapshot['phase'] = 'lobby';
  /** M-030 step 11: the mode this room plays (set by the TV's mode screen in the real server). */
  private mode: Mode | undefined = MODES[0];
  /** The real server's flow: mode screen first, then a loading screen with READY. Off: tests start at once. */
  private readonly flow: boolean;
  private cleared = false;
  /** M-009: no full-screen static in this room (kept from round to round). */
  calm = false;
  /** M-115a: the ending, once the thermostat hangs at home again. */
  private finale?: Finale;
  private moment?: Hammer | Chase | Door;
  /** M-130. */
  private act1 = new Act1();
  private staging?: Staging;
  /** The switch he finds after a film in the dark, and when. */
  private finds?: { id: string; at: number };
  /** What its chases left lying about: for the whole game, whichever checkpoint it goes on from. */
  private litter = new Leaving();
  /** M-161: a blanket that lies over them in the red room does not lie at the radiator too. */
  private get lying() { const { blanket, ...rest } = this.litter.left; return this.round.act === 3 && this.memories.covered || !blanket ? rest : { ...rest, blanket }; }
  /** M-128: which chases there were this game, and whose the last one was. */
  private readonly chased = new Map<ChaseId, number>();
  /** M-128: how often he had each of them on his shoulder: it gets harder (STRUGGLE.times). */
  private shouldered = new Map<Character, number>();
  /** M-129: the animals before 16 °C. */
  private vermin = new Vermin();
  /** M-131. */
  private act2 = new Act2();
  /** M-161: what they chose early, and what has come back of it. */
  private memories = new Memories();
  /** M-180: which of the story's chases have been. `story`: those this game plays (a test of something else: none). */
  private rhythm = new Rhythm([]);
  story: readonly StoryChase[] = RHYTHM.plays;
  private participants = new Set<Character>();
  /** M-034: the round started with one player. It belongs to the round, not to a phone: a refresh changes nothing. */
  private solo = false;
  /** An ordinary catch after 16 °C ends in Baia 2 every time, not only the first, and never in the struggle on his shoulder (M-128). For tests and bots: the game has it off. */
  mercy = false;
  private sebi?: Sebi;
  private round = new ThermalRound();
  /** M-089, M-123: how hard Sebi and the heat are before 16 °C, act by act. */
  private readonly levels: Levels;
  private get level(): Level { return this.levels[this.round.act < 2 ? 1 : 2]; }
  private closed: string[] = [];
  /** Which of FALLEN have come down in this game: they stay in `closed`, whichever checkpoint it goes on from. */
  private fallen: string[] = [];
  /** The doors as the last tick left them (undefined: they were just set, nobody saw them move), those still
   *  swinging, and the one slammed last. */
  private shutBefore?: string[];
  private swinging: { id: string; left: number; /** Where each one steps to. */ to: Map<Session, Point> }[] = [];
  private slam?: string;
  /** M-100: whether the fridge stood open at the last tick. */
  private fridgeWas = false;
  /** Who is about to open it, once the kitchen door is shut (`shut`: the tick it went). */
  private fridge?: { by: Session; items: Items; since: number; shut?: number };
  private dark: string[] = [];
  /** Rooms whose window is open. */
  private windows: string[] = [];
  /** Hiding spots Sebi has checked once (he looks there first from then on). */
  private burned: string[] = [];
  /** Lures: Sebi's clothes on the floor, water left running (furniture id → tick), lights a player switched on
   *  (room → tick). */
  private clothes: { id: number; x: number; z: number; since: number }[] = [];
  private piles = 0;
  private water = new Taps(() => this.round.elapsed);
  private bait = new Map<string, number>();
  /** Sounds of this tick that Sebi may walk toward. */
  private noises: Noise[] = [];
  /** M-085: what the players say aloud, how many of the round's scares they have heard of, and the round's last word. */
  chatter = new Chatter();
  private startled = 0;
  private outro?: string;
  private knock?: { room: string; tick: number };
  /** M-118: when something first knocked behind the later red door. */
  private firstKnock?: number;
  /** The red door, from the flip on. */
  private red: Omit<RedState, keyof RedVisit | 'inside'> = { thermostat: 'wall', opened: false };
  /** M-117: somebody's visit to the red room, and where the hammer was in the last one. */
  private bed?: Bed;
  /** M-200: whoever nobody plays, before 16 °C. */
  private friends = new Friends();
  private lastPlace?: NookId;
  /** Ticks of flips not yet sent to the screens as a `sting`. */
  private stings: number[] = [];
  /** M-026: rooms whose radiator is open, and the thermostat (where it hangs, on or off, its tape in ticks). */
  private open: RoomId[] = [];
  /** M-104: the path before 16 °C. */
  private early = new EarlySteps();
  /** Ticks the heat has waited for somebody to go into the kitchen or the bathroom. */
  private waited = 0;
  /** When each open radiator was opened (Sebi notices a fresh one only by seeing it). */
  private openedAt = new Map<RoomId, number>();
  private stat: Stat = freshStat();
  /** M-027: furniture, items, build spots. */
  private items = new Items();
  /** M-044: the story, over all of this room's rounds. */
  private notebook = new Notebook();
  // ── M-028: the votes, and what the end of the round needs (stars, the recap's titles).
  private ballot = new Ballot();
  private advice = new Advice();
  /** M-029: the horror act's changes of the flat. */
  private director = new Director();
  /** M-032: from the thermostat leaving the red room until it hangs at home. */
  private climb?: Climb;
  /** M-127: the film of the Santas, once per game. */
  private santas?: StairsView['santas'];
  /** M-192: Sebi over them, until he has run up the stairs. */
  private feast?: Feast;
  /** Their saxophone is given. */
  private horn = false;
  private readonly stairs: boolean;
  /** M-039: the round's hits, the screens that have Adiță ready. */
  scares = new Scares();
  /** M-033 B: tests and the dev switch (server/index.ts). */
  force(scare?: Force) { this.scares.force = scare; }
  /** M-033 B: the black silhouette. */
  shades = new Shades();
  /** M-112. */
  house = new House();
  /** When the last scare or strange moment was: everything that wants to show one asks here. */
  moments = new Moments();
  private aware = new Set<string>();
  /** Who last opened each radiator, and who switched the living TV on (the vote's truth). */
  private openedBy = new Map<RoomId, Character>();
  private tvBy?: Character;
  /** Catches per player (the ear or the cap's sweater), ghosts in the order they fell, every lecture's result. */
  private catches = new Map<Character, number>();
  /** M-074: the hiding places with somebody in them, and until which tick each emptied one rests. */
  private full = new Set<string>();
  private rests: Record<string, number> = {};
  private ghosts: Character[] = [];
  /** M-159: how each of them died last in this game. A checkpoint does not take it back: they come to the party bandaged. */
  private lastDeath: Partial<Record<Character, Death>> = {};
  /** Who has just lost their struggle: Sebi says they are gone a moment later. */
  private torn?: Character;
  /** M-058: the slaps that are playing. */
  private slaps: SlapView[] = [];
  /** M-123: how often they went on from a death (stars). */
  private returns = 0;
  private deaths = new Deaths<Flat>();
  /** M-115c: Sebi went over the kitchen's chair: it lies there for the rest of the game, whatever is taken back. */
  private chairDown = false;

  private readonly now: () => number;
  private readonly ejects: boolean;

  /** `stairs: false`: tests of the older acts bring the thermostat straight home. */
  /** Tests only: Sebi talks without the M-026 talk budget. */
  private readonly freeTalk: boolean;
  /** M-076: the opening scene is still to come in this room (only the real server; once per room). While the phase is `intro`:
   *  who is in it, when it ends at the latest, since when the TV plays it, and which TV that is. */
  private opens: boolean;
  private opening?: { alone: number; cast: Character[]; until: number; since?: number; by?: string; done?: boolean };
  constructor(code: string, now: () => number = Date.now, { ejects = true, freeTalk = false, flow = false, stairs = true, opening = false, levels = BARE } = {}) {
    this.levels = levels;
    this.opens = flow && opening;
    this.stairs = stairs;
    this.code = code;
    this.flow = flow;
    if (flow) { this.phase = 'mode'; this.mode = undefined; }
    this.now = now;
    this.ejects = ejects;
    this.freeTalk = freeTalk;
  }

  /** Lobby and level select time out dropped players; a round and its result never do. */
  private get waiting() { return this.phase === 'lobby' || this.phase === 'select' || this.loading; }
  /** The seats wait for their players: the loading screen, and the opening scene after it. */
  private get loading() { return this.phase === 'loading' || this.phase === 'intro'; }

  /** M-114: the winning or losing film of the round that has just ended. */
  private film?: ReturnType<typeof createFilmClock>;
  private films = 0;
  /** How often the time of the scene that is on has been said again. */
  private repeats = 0;
  /** M-114: TV pages that are here (server/bind.ts). */
  screens = 0;
  private setPhase(next: Snapshot['phase']) {
    this.film = undefined;
    this.repeats = 0;
    const was = this.waiting;
    this.phase = next;
    // M-203: if this round is lost, the phones build the next try's flat behind the losing screen, and say when they have it.
    if (next === 'playing') for (const session of this.sessions.values()) session.loaded = false;
    if (this.waiting && !was) {
      for (const session of this.sessions.values()) {
        if (session.character && session.socket === null) session.droppedAt ??= this.now();
      }
    }
    if (!this.waiting) for (const session of this.sessions.values()) session.droppedAt = undefined;
  }

  /** What is left of a dropped player's time, in ms: until their character is free (lobby, level select), or until the
   *  others start without them (loading, M-046: the seat stays). */
  private left(droppedAt: number) {
    return (this.loading ? LOADING_MS : RESERVE_MS) - (this.now() - droppedAt);
  }

  /** Frees characters whose time ran out. True when the TV needs a fresh snapshot. */
  sweep() {
    if (!this.waiting) return this.sayAgain();
    let changed = false;
    for (const [token, session] of this.sessions) {
      if (session.droppedAt === undefined) continue;
      const left = this.left(session.droppedAt);
      if (left <= 0 && !this.loading) {
        this.sessions.delete(token);
        changed = true;
        continue;
      }
      const seconds = Math.max(0, Math.ceil(left / 1000));
      if (seconds !== session.shown) changed = true;
      session.shown = seconds;
    }
    // Loading: the READY still missing may be one nobody waits for any longer.
    return this.launch() || this.curtain() || this.sayAgain() || changed;
  }

  private sayAgain() {
    const at = this.film?.view().film?.at ?? this.openingView().opening?.at;
    if (at === undefined || !(at >= FILM_AGAIN_MS[this.repeats])) return false;
    this.repeats++;
    return true;
  }

  private find(socket: string) {
    return [...this.sessions.entries()].find(([, session]) => session.socket === socket);
  }

  join(socket: string, code: string, token?: string | null): JoinResult {
    if (this.phase === 'mode') return { ok: false, error: 'noRoom' };
    if (code !== this.code) return { ok: false, error: 'wrongCode' };
    const existing = this.find(socket);
    if (existing) return { ok: true, token: existing[0], character: existing[1].character };
    const saved = token && this.sessions.get(token);
    if (token && saved) {
      // A refresh can reconnect before the old transport times out. (M-190: or it is a second tab: what the first one held is let go.)
      if (saved.socket !== null) this.handsOff(saved);
      saved.socket = socket;
      saved.away = undefined;
      saved.droppedAt = saved.shown = saved.gone = undefined;
      if (this.playing && saved.character) this.participants.add(saved.character);
      // M-046: a round that started without this phone is no solo round any more. (The heating's pace stays.)
      if (this.playing && this.participants.size > 1) this.solo = false;
      saved.input = undefined;
      saved.ack = undefined;
      // Loading: the page may have reloaded and lost its download; it says READY again once it has the flat.
      saved.ready = saved.loaded = false;
      return { ok: true, token, character: saved.character };
    }
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    const fresh = crypto.randomUUID();
    this.sessions.set(fresh, { socket, character: null, pose: { ...spawns[0] } });
    return { ok: true, token: fresh, character: null };
  }

  /** M-190: the page that has this seat now. */
  holder(token?: string | null) { return token ? this.sessions.get(token)?.socket ?? undefined : undefined; }
  /** M-205: this token has a seat here, whether its page is open or not. */
  knows(token?: unknown) { return typeof token === 'string' && this.sessions.has(token); }
  /** The page they played on is gone: nothing is held any more. */
  private handsOff(session: Session) {
    // (M-188: once, now: what they press when they are back counts.)
    if (this.moment?.kind === 'chase' && this.moment.turn === session.character) this.moment.letGo();
    if (session.character) this.adverts?.letGo(session.character);
    // M-206: nor has the next page heard of a scare that was coming for this one: it is still to come.
    if (!this.playing || !session.character) return;
    this.scares.gone(session.character, this.round.elapsed);
    if (this.tearing?.who === session.character) { this.tearing = undefined; this.untold(); }
  }

  /** M-023: what this player plays on (shown in the TV lobby). */
  device(socket: string, kind: unknown) {
    const session = this.find(socket)?.[1];
    if (!session || kind !== 'phone' && kind !== 'desktop' || session.device === kind) return false;
    session.device = kind;
    return true;
  }

  pick(socket: string, name: string): Result {
    const session = this.find(socket)?.[1];
    const character = CHARACTERS.find((key) => key === name);
    if (this.phase !== 'lobby') return { ok: false, error: 'started' };
    if (!session || !character || session.character) return { ok: false, error: 'invalid' };
    if ([...this.sessions.values()].some((s) => s.character === character)) {
      return { ok: false, error: 'taken' };
    }
    if (this.mode && [...this.sessions.values()].filter((s) => s.character).length >= this.mode.max) return { ok: false, error: 'full' };
    session.character = character;
    session.pose = { ...spawns[CHARACTERS.indexOf(character)] };
    return { ok: true };
  }

  /** `silent`: ms the phone had already said nothing when its connection was given up. */
  disconnect(socket: string, silent = 0) {
    const match = this.find(socket);
    if (!match) return;
    match[1].input = undefined;
    if (match[1].character) {
      match[1].socket = null;
      this.handsOff(match[1]);
      if (this.playing) this.rise(match[1]);
      // A carrier whose phone drops lets the thermostat fall where they stood: anyone can pick it up.
      // (M-165: not in the middle of chase 12, which waits for them; its end sees to it.)
      const held = this.moment?.kind === 'chase' && this.moment.id === 'ankle' && this.moment.who === match[1].character;
      if (this.playing && match[1].carrying === 'thermostat' && !held) {
        this.lay(match[1].pose);
        match[1].carrying = undefined;
      }
      // Their bag too (review M-027): a build part must not vanish with a phone that dropped.
      if (this.playing) this.spill(match[1]);
      // M-117: nor in the red room: the others could not go in.
      if (this.playing && !match[1].ghost && inRed(match[1].pose)) this.leave(match[1], false);
      // M-049: nobody stands in Bunica's room without a phone: back in the hall, whatever she does meanwhile.
      if (this.playing && this.climb?.puzzle instanceof Adverts && !match[1].ghost && roomAt(match[1].pose) === 'living'
        && !(match[1].hidden && this.sebi?.about) && this.sebi?.frozen() !== match[1].character) this.putOut(match[1]);
      if (this.waiting) match[1].droppedAt = this.now() - silent;
      match[1].gone = this.round.elapsed - Math.round(silent / 1000 * HZ);
    } else this.sessions.delete(match[0]);
  }

  /** M-030 step 4: a player leaves on purpose (the phone menu). Lobby and level select: the character is free at
   *  once. A round or its result: like a dropped phone (the seat waits for a rejoin). */
  quit(socket: string) {
    const match = this.find(socket);
    if (!match) return;
    if (this.waiting || !match[1].character) { this.sessions.delete(match[0]); return; }
    this.disconnect(socket);
    match[1].gone = -Infinity;
  }

  restore() { this.cleared = true; }

  navigate(target: unknown): Result {
    const result = this.phase === 'won' || this.phase === 'lost';
    if (this.phase === 'mode') return { ok: false, error: 'invalid' };
    // Loading: the TV can only go back to the lobby (a phone that never finishes must not hold the room).
    if (this.loading) {
      if (target !== 'lobby') return { ok: false, error: 'invalid' };
      this.setPhase('lobby');
      return { ok: true };
    }
    if (target === 'select' && this.phase !== 'select') {
      if (this.phase === 'lobby' && !this.enough()) return { ok: false, error: 'needPlayer' };
      this.setPhase('select');
    } else if (target === 'lobby' && (result || this.phase === 'select')) {
      this.setPhase('lobby');
    } else if (target === 1 && (this.phase === 'select' || this.phase === 'lobby')) {
      return this.load();
    } else if (target === 'replay' && result) {
      // Again through the loading screen: each phone loads the flat anew there, not over the round's HUD.
      return this.load();
    } else return { ok: false, error: 'invalid' };
    return { ok: true };
  }

  /** Enough connected players for the mode (at least one). */
  private enough() {
    const connected = this.players().filter((p) => p.connected).length;
    return connected >= Math.max(1, this.mode?.min ?? 1);
  }

  /** M-030 step 11: the TV's mode screen picked `id`: the room is made with it (the lobby, its code and QR). */
  chooseMode(id: unknown): Result {
    const mode = modeById(id);
    if (!mode) return { ok: false, error: 'invalid' };
    if (this.phase !== 'mode') return this.mode?.id === mode.id ? { ok: true } : { ok: false, error: 'started' };
    this.mode = mode;
    this.setPhase('lobby');
    return { ok: true };
  }

  /** M-190: which loading screen this is: a READY from an earlier one does not count. */
  private loads = 0;
  /** After START: the loading screen (the real server), or the round at once (tests). */
  private load(): Result {
    if (!this.enough()) return { ok: false, error: 'needPlayer' };
    if (!this.flow) return this.start();
    for (const session of this.sessions.values()) session.ready = session.loaded = false;
    this.loads++;
    this.setPhase('loading');
    return { ok: true };
  }

  /** A phone has the flat; the TV then asks its player to press READY. True when it is news. */
  loaded(socket: string, load?: unknown) {
    const session = this.find(socket)?.[1];
    if (typeof load === 'number' && (load !== this.loads || this.phase === 'lost')) return false;
    if (this.phase !== 'loading' && this.phase !== 'lost' || !session?.character || session.loaded) return false;
    session.loaded = true;
    return true;
  }

  /** A phone loaded the round and pressed READY. True when every screen needs a fresh snapshot. */
  ready(socket: string, load?: unknown) {
    const session = this.find(socket)?.[1];
    if (typeof load === 'number' && (load !== this.loads || !session?.loaded)) return false;
    if (this.phase !== 'loading' || !session?.character || session.ready) return false;
    session.ready = true;
    this.launch();
    return true;
  }

  /** Loading: the round starts once every connected player is READY. A player who dropped holds the start for
   *  LOADING_MS; then it starts without them, and their token brings them back into it as who they were (M-046). With
   *  nobody connected there is no round to start: after RESERVE_MS back to the lobby, where sweep() frees the seats.
   *  True when the phase changed. */
  private launch(without = false) {
    if (this.phase !== 'loading') return false;
    const seated = [...this.sessions.values()].filter((s) => s.character);
    if (!seated.length) { this.setPhase('lobby'); return true; }
    if (seated.every((s) => s.socket === null)) {
      if (seated.some((s) => this.now() - (s.droppedAt ?? this.now()) < RESERVE_MS)) return false;
      this.setPhase('lobby');
      return true;
    }
    if (without ? !seated.some((s) => s.socket !== null && s.ready) : !seated.every((s) => s.socket !== null ? s.ready : s.droppedAt !== undefined && this.left(s.droppedAt) <= 0)) return false;
    return this.opens ? this.curtainUp() : this.start().ok;
  }

  /** M-190: the TV begins without the phones that are not READY. Their seats stay: they come into the round as soon as they can. */
  without() { return this.launch(true); }

  // --- M-076: the opening scene, between the loading screen and the round. The TV plays it, the room keeps the time.
  private cast() { return this.players().map((p) => p.character); }
  private curtainUp() {
    const cast = this.cast();
    this.opening = { cast, alone: this.now() + OPENING_ALONE_MS, until: this.now() + Math.max(OPENING_WAIT_MS, openingPlan(cast).seconds * 1000 + OPENING_SPARE_MS) };
    this.setPhase('intro');
    return true;
  }
  /** A TV began to play it, came to its end (or cannot play it), or somebody skipped it there. True when it is news. */
  opened(tv: string, step: unknown) {
    const opening = this.phase === 'intro' ? this.opening : undefined;
    if (!opening) return false;
    if (step === 'started' && opening.since === undefined) { this.opens = false; opening.since = this.now(); opening.by = tv; opening.until = this.now() + openingPlan(opening.cast).seconds * 1000 + OPENING_SPARE_MS; return true; }
    // A second TV that cannot play it does not end it for the one that does.
    if (step === 'skip' || step === 'over' && (opening.by ?? tv) === tv) return this.curtainDown();
    if (step === 'over') opening.done = true;
    return false;
  }
  /** That TV's page is gone: another that has nothing to play ends it, now if it has said so already (a page loaded again before its old connection dropped). */
  unopened(tv: string) {
    this.film?.gone(tv);
    if (this.opening?.by !== tv) return;
    this.opening.by = undefined;
    if (this.phase === 'intro' && this.opening.done) this.curtainDown();
  }
  /** The room's own limit, and a room everybody left. */
  private curtain() {
    if (this.phase !== 'intro') return false;
    if (!this.cast().length) { this.setPhase('lobby'); return true; }
    const opening = this.opening!;
    // M-114: no TV has begun it: the players' pages show it all the same.
    if (opening.since === undefined && !this.screens && this.now() >= opening.alone) {
      this.opens = false;
      opening.since = this.now();
      opening.until = this.now() + openingPlan(opening.cast).seconds * 1000;
      return true;
    }
    return this.now() >= opening.until && this.curtainDown();
  }
  /** On to the round. With nobody connected back to the loading screen, which waits for them as launch() says. */
  private curtainDown() {
    this.opens = false;
    if (this.start().ok) return true;
    for (const session of this.sessions.values()) session.ready = session.loaded = false;
    this.loads++;
    this.setPhase('loading');
    return true;
  }
  /** For the snapshot: who is in it (from the loading screen on, for the TV to prepare it) and how long it has played, ms. */
  private openingView() {
    if (['lobby', 'select', 'loading'].includes(this.phase) && this.opens) return { opening: { cast: this.cast() } };
    if (this.phase !== 'intro' || !this.opening) return {};
    const { cast, since } = this.opening;
    return { opening: { cast, ...(since === undefined ? {} : { at: this.now() - since }) } };
  }

  start(): Result {
    if (this.phase === 'playing') return { ok: false, error: 'started' };
    if (!this.players().some((p) => p.connected)) return { ok: false, error: 'needPlayer' };
    this.closed = [];
    this.fallen = [];
    this.shutBefore = this.slam = this.fridge = this.finds = undefined;
    this.dark = [];
    this.windows = [];
    this.clothes = [];
    this.water.clear();
    this.bait.clear();
    this.burned = [];
    this.noises = [];
    this.knock = this.firstKnock = undefined;
    // M-043: another five wrong objects than last round (at most three of them again).
    this.finale = undefined;
    this.moment = undefined;
    this.act1 = new Act1();
    this.litter = new Leaving();
    this.staging = undefined;
    // M-206: a round left while the game walked somebody to a scene: its clock runs anew, so nothing else would let go of them.
    this.cue = this.clearing = this.passing = this.torn = undefined;
    this.chased.clear();
    this.shouldered.clear();
    this.act2 = new Act2();
    this.memories = new Memories();
    this.rhythm = new Rhythm(this.ejects ? this.story : []);
    if (!caseStands()) this.rhythm.skip('bookcase');
    this.red = { thermostat: 'wall', opened: false };
    this.bed = undefined;
    this.stings = [];
    this.open = [];
    this.openedAt.clear();
    this.stat = freshStat();
    this.errand = undefined;
    this.shutAt = 0;
    this.shuts.clear();
    this.billSince = undefined;
    this.early = new EarlySteps();
    this.waited = 0;
    this.ballot = new Ballot();
    this.advice = new Advice();
    this.director.reset(0);
    this.openedBy.clear();
    this.tvBy = undefined;
    this.catches.clear();
    this.ghosts = [];
    this.lastDeath = {};
    this.returns = 0;
    this.deaths = new Deaths();
    this.chairDown = false;
    this.slaps = [];
    this.climb = this.santas = this.feast = undefined;
    this.horn = false;
    this.freshPlaces();
    this.scares = new Scares(this.scares);
    this.tearing = undefined; this.toldHits = 0;
    this.chatter = new Chatter();
    this.startled = 0;
    this.outro = undefined;
    this.shades = new Shades(this.shades);
    this.house = new House();
    this.moments = new Moments();
    this.vermin = new Vermin();
    for (const session of this.sessions.values()) {
      this.clean(session);
      // A spawn a moved piece of furniture now covers (M-025 layout) gives way to the nearest free floor.
      if (session.character) session.pose = { ...spawns[CHARACTERS.indexOf(session.character)] };
      if (session.character) Object.assign(session.pose, freeNear(session.pose, []));
    }
    this.participants = new Set(this.players().filter((p) => p.connected).map((p) => p.character));
    this.solo = this.participants.size === 1;
    // M-030: the heating's pace follows how many start the round (a later drop does not speed it up).
    const count = this.participants.size;
    this.round = new ThermalRound(paceFor(count, this.levels));
    this.friends = new Friends(this.players().map((p) => p.character));
    this.items = new Items(scatter(count, undefined, this.friends.has('sofa') ? ['livingSofa'] : []));
    this.saxPlays = 0;
    this.saxSpared = this.danced = false;
    this.haunted = new Haunted();
    this.visit = new Visit();
    this.notebook.begin();
    this.items.hide(Array.from({ length: NOTEBOOK.home }, (_, i) => 'home:' + i));
    this.sebi = new Sebi(undefined, { ejects: this.ejects, freeTalk: this.freeTalk, stale: this.sebi?.takesUsed, levels: this.levels, visits: true, memories: this.memories, ...this.roams });
    this.setPhase('playing');
    return { ok: true };
  }
  /** Nothing in their hands, on their screen or on their mind. */
  private clean(session: Session) {
    session.input = undefined;
    session.ack = undefined;
    session.hidden = session.slipped = session.checked = session.sweaterUntil = session.sweaters = session.carrying = session.ghost = session.knockAt = session.pingAt = session.helpedAt = session.exiting = undefined;
    session.valve = session.failed = session.page = session.nextPage = session.slapAt = session.slappedAt = session.act = session.seat = undefined;
    session.items = [];
  }

  // ── M-123: deaths that last, and on from one of them (deaths.ts) ───────────────────────────────────────────────
  /** What this place in the story is, to come back to. */
  private mark(place: Place): Mark<Flat> {
    const c = this.climb, { closed, windows, open, items, clothes } = this;
    const home = c?.home && c.floor < HOME ? c.home : { closed, windows, open, items, clothes, openedAt: [...this.openedAt], openedBy: [...this.openedBy] };
    return { place, temperature: this.round.temperature, flat: { ...copyOf(home), stat: { ...this.stat }, burned: [...this.burned], remembered: this.memories.keep(), shouldered: [...this.shouldered], sax: this.saxPlays },
      bags: new Map([...this.sessions.values()].filter((s) => s.character && !s.ghost).map((s) => [s.character!, [...s.items ?? []]])) };
  }

  private choices() {
    return this.deaths.choices([...this.sessions.values()].filter((s) => s.character && s.socket && this.participants.has(s.character)).map((s) => s.character!));
  }

  /** The TV chose whose death has not happened: on from the last checkpoint before it. */
  again(n: unknown): Result {
    if (this.phase !== 'lost' || !this.choices().some((choice) => choice.n === n)) return { ok: false, error: 'invalid' };
    // Whoever comes back from before a chase's death meets it again; one that was got through they have had.
    this.rhythm.back(n as number);
    if (this.rhythm.waits('bookcase')) this.fallen = this.fallen.filter((id) => id !== CASE_DOWN);
    const { mark, dead } = this.deaths.back(n as number), { place, flat } = mark, now = this.round.elapsed, searched = mark.searched && !(place === 1 && this.rhythm.waits('bookcase'));
    this.returns++;
    // M-209: dead on a floor that was finished already: its degree is kept, though its door is shut again.
    this.round.resume(this.climb?.floor === place ? Math.max(mark.temperature, this.round.temperature) : mark.temperature);
    const { stat, burned, remembered, shouldered, sax, ...home } = flat, kept = copyOf(home);
    this.memories.back(remembered, place === 'dark');
    // (Before the climb's own list: the flat they come home to is this one.)
    // M-160: back before the red door broke: it is whole.
    if (place === 'dark') this.fallen = this.fallen.filter((id) => id !== RED_BROKEN);
    kept.closed = [...kept.closed.filter((id) => !FALLEN.includes(id)), ...this.fallen];
    Object.assign(this, { closed: kept.closed, windows: kept.windows, open: kept.open, items: kept.items, clothes: kept.clothes, stat: { ...stat }, burned: [...burned] });
    this.closed = [...this.closed.filter((id) => id !== CHAIR_DOWN), ...this.chairDown ? [CHAIR_DOWN] : []];
    this.swept();
    this.openedAt = new Map(kept.openedAt.map(([room]) => [room, now]));
    this.openedBy = new Map(kept.openedBy);
    // M-199: whoever goes on from here can tear loose once at least: else the next catch is the end each time they come back.
    this.shouldered = new Map(shouldered.map(([who, n]) => [who, Math.min(n, STRUGGLE.escapes - 1)]));
    this.items.tune = undefined;
    this.danced = false;
    // M-192: as whole as it was then.
    this.saxPlays = sax;
    // A page that has been found since is not found again.
    this.items.pages = this.items.pages.filter((page) => this.notebook.lies(page.key));
    this.fridgeLies();
    this.shutBefore = this.slam = this.fridge = this.bed = this.climb = this.finale = this.moment = this.back = this.staging = this.knock = this.lastPhase = this.tvBy = this.outro = undefined;
    this.swinging = [];
    this.noises = [];
    this.stings = [];
    this.slaps = [];
    this.dark = rooms.map((room) => room.id);
    this.water.clear();
    this.bait.clear();
    this.ballot.drop();
    this.advice = new Advice();
    this.chatter.hush();
    this.director.reset(now);
    this.freshPlaces();
    // Not taken back: what they have been shown (M-112: each of it comes once in the story).
    this.scares = new Scares(this.scares).after(this.scares);
    this.tearing = undefined; this.toldHits = this.scares.hits.length;
    this.shades = new Shades(this.shades).after(this.shades);
    this.house = new House(this.house);
    this.vermin = new Vermin(this.vermin);
    this.moments = new Moments();
    this.haunted = this.haunted.again(place === 'dark');
    this.visit = Object.assign(new Visit(), { sent: this.visit.sent, over: true });
    // A TV that cannot show his slaps said so once, for the whole game.
    const slapless = this.sebi?.slapless, hinted = this.sebi?.hinted;
    this.sebi = new Sebi(undefined, { ejects: this.ejects, freeTalk: this.freeTalk, stale: this.sebi?.takesUsed, levels: this.levels, visits: true, memories: this.memories, jailed: this.lockup?.used, ...this.roams });
    if (slapless) this.sebi.slapless = true;
    if (hinted) this.sebi.hinted = true;
    this.red = place === 'dark' ? { thermostat: 'wall', opened: false }
      : { ...this.red, thermostat: place === 'home' ? 'hung' : 'hidden', at: undefined, end: undefined, broken: undefined, caught: undefined };
    this.ghosts = [...dead];
    for (const s of this.sessions.values()) {
      if (!s.character) continue;
      this.clean(s);
      // Whoever came back while the TV asked plays on.
      if (s.socket) this.participants.add(s.character);
      s.items = [...mark.bags.get(s.character) ?? []];
      if (dead.includes(s.character)) s.ghost = true;
      s.pose = place === 'dark' ? { ...spawns[CHARACTERS.indexOf(s.character)] } : { ...stairPoints.arrive[0], yaw: 0 };
      if (place === 'dark') Object.assign(s.pose, freeNear(s.pose, this.fallen));
    }
    if (this.participants.size > 1) this.solo = false;
    this.setPhase('playing');
    if (place === 'dark') {
      this.round.flipTick = now;
      this.flip();
    } else if (place === 'home') {
      this.bringIn();
      this.beginEnding();
    } else {
      // What was in the lift is not in it twice.
      this.climb = { floor: 0, since: now, entered: false, adita: new Drunk(), hurried: 0, search: 0, odd: [], ...(place === 'stairs' ? {} : { home: kept, opened: place >= TOP }) };
      this.climb.adita.move('floor', now);
      if (place === 'stairs') {
        this.bringIn();
        this.sebi.snatch(now);
      } else this.arrive(place);
      // Long since: nobody is shown again where the way was, and what lay there is in their bags already.
      if (mark.searched && place === TOP) { this.climb.odd = []; this.climb.hello = now; if (!this.closed.includes(FRONT_OPEN)) this.closed.push(FRONT_OPEN); }
      // M-185: the lamp of floor 1 is solved with it; but whoever died of the bookcase stands before its door again, the handle in hand.
      if (this.lantern) { if (searched) this.lantern.open = true; else if (mark.searched) { this.lantern.take((this.living().find((s) => s.socket) ?? this.living()[0])!.character!, now); this.lantern.colour = 'red'; } }
      if (searched) { this.climb.done = this.climb.said = now - 60 * HZ; this.items.things = []; this.closed = this.closed.filter((id) => id !== LAMP_DOOR); }
      const bearer = (place === HOME || place === TOP && mark.searched) && (this.living().find((s) => s.socket) ?? this.living()[0]);
      if (bearer) { bearer.carrying = 'thermostat'; this.red.thermostat = 'carried'; }
    }
    // What the dead had, and who is away, is there for the others; and so it is the next time.
    for (const s of this.sessions.values()) if (s.ghost || !s.socket) this.spill(s);
    this.deaths.reach({ ...this.mark(place), ...(searched ? { searched: true as const } : {}) });
    this.sebi.spare(CHARACTERS, now + SNATCH.truceTicks);
    return { ok: true };
  }

  input(socket: string, intent: Intent & { seq?: number; hold?: boolean; on?: string; breath?: boolean; pitch?: number; dial?: number; pull?: number; away?: boolean }) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || !player?.character || !intent) return;
    const { x, z, yaw, seq, hold, on, breath, pitch, dial, pull, away } = intent;
    if (seq !== undefined && (!Number.isSafeInteger(seq) || seq <= (player.input?.seq ?? -1))) return;
    if (![x, z, yaw].every(Number.isFinite)) return;
    const length = Math.max(1, Math.hypot(x, z));
    player.input = { seq, x: x / length, z: z / length, yaw: yaw % (Math.PI * 2), hold: hold === true,
      on: typeof on === 'string' && on.length < 64 ? on : undefined, breath: breath === true, pitch: typeof pitch === 'number' && Math.abs(pitch) < 1.6 ? pitch : undefined, dial: typeof dial === 'number' && Math.abs(dial) <= 1 ? dial : undefined, pull: typeof pull === 'number' && pull >= 0 && pull <= 1 ? pull : undefined };
    player.lastInput = this.round.elapsed;
    player.away = away === true;
  }

  /** M-115a: a tap of the moment, from anybody in the round: a ghost and whoever is locked up too. */
  tap(socket: string, at?: number, moved = false) {
    const who = this.find(socket)?.[1].character;
    if (this.phase !== 'playing' || !who || !this.participants.has(who)) return;
    if (!moved && this.vermin.tap(who, this.round.elapsed)) return;
    // M-115b: at the door it matters when it was, and a phone that moved counts.
    if (this.moment?.kind === 'door') this.moment.tap(who, this.round.elapsed, at, moved);
  }
  /** M-128: a choice, a press, a finger down or up: from the player it is about only. M-115a: at the hammer too. */
  chaseAct(socket: string, what: ChaseAct) {
    const who = this.find(socket)?.[1].character;
    if (this.phase !== 'playing' || !who) return;
    // (M-197: the chase knows whose turn it is.)
    if (this.moment?.kind === 'chase') this.moment.act(what, this.round.elapsed, who);
    else if (this.moment?.kind === 'hammer' && who === this.moment.who) this.moment.act(what, this.round.elapsed);
  }

  use(socket: string, request: UseRequest) {
    const player = this.find(socket)?.[1];
    // M-205: a slot of the bag, or none: any other key would name something else of the list.
    if (request?.slot != null && !(Number.isInteger(request.slot) && request.slot >= 0 && request.slot < ITEMS.slots)) return;
    if (!player?.character || player.ghost || !request || !Number.isFinite(request.yaw) || this.stopped || this.climb?.walk || this.moment || this.vermin.holds(player.character) || this.adverts?.has(player.character) || this.inBlack(player)) return;
    // M-115a: they catch it sitting down, and get up to throw it.
    if (player.seat && request.kind === 'throw') this.rise(player);
    if (player.seat && !this.seated(player, request)) return;
    if (request.kind !== 'sit') this.friends.forget(player.character);
    if (request.kind === 'slap') { this.slap(player, request); return; }
    // Hidden players can only come out, whatever they aim at.
    if (player.hidden) { if (request.kind === 'hide') this.hide(socket, null); return; }
    if (request.kind === 'throw') { this.toss(player, request.yaw); return; }
    if (request.kind === 'sit') { this.sit(player, request); return; }
    // The phone outlined one object from its predicted pose; honour it while it is still a valid choice here,
    // so the server never acts on a different object than the one the player saw lit up.
    // M-027: the picked item is used where the player stands, or dropped (a long press on its slot): no target.
    if (request.kind === 'item' || request.kind === 'discard') {
      // Throwing his clothes or a lure, or the TV going on, in front of him is a prank like a switch (review M-027).
      // The fuse stuns him and the tea is for him: those are not.
      const kind = player.items?.[request.slot ?? -1];
      // M-054: nor are the rolling pin, the glitter and the spray, nor the oil (M-110).
      if (request.kind === 'item' && !(kind && ['siguranta', 'ceai', 'facalet', 'sclipici', 'spray', 'ulei', 'saxofon'].includes(kind))) this.pranked(player, () => this.useItem(player, request));
      else this.useItem(player, request);
      return;
    }
    const selected = request.kind === 'place' ? player.items?.[request.slot ?? -1] : undefined;
    const options = allTargets(player.pose, request.yaw, { ...this.scene(player), selected });
    // An id that is no longer valid means the player saw a different object lit: do nothing rather than guess.
    const target = request.id === undefined ? options[0]
      : options.find((o) => o.id === request.id && o.kind === request.kind);
    if (target?.kind === 'adita') { if (request.kind === 'adita') this.climb?.adita.use(this.round.elapsed); }
    else if (target?.kind === 'lift') { if (request.kind === 'lift') { this.press(); this.did(player, 'use'); } }
    else if (target?.kind === 'page') { if (request.kind === 'page') this.takePage(player, target.id); }
    else if (target?.kind === 'talk') { if (request.kind === 'talk') this.talk(player); }
    // A tap on the way out only works with the thermostat in hand; before that the door is held (see leaving()): out without it
    // the ice is whole again (M-196).
    else if (target?.kind === 'exit') { if (request.kind === 'exit' && (!this.bed || player.carrying === 'thermostat')) this.leave(player, false); }
    else if (target?.kind === 'hide') { if (request.kind === 'hide') this.hide(socket, target.id); }
    else if (target && (target.kind === 'open' || target.kind === 'pick' || target.kind === 'place')) {
      if (target.kind === request.kind && this.sebi?.frozen() !== player.character) {
        this.pranked(player, () => this.furnish(player, target.kind as 'open' | 'pick' | 'place', target.id, request.slot, request.item));
      }
    }
    else if (target && target.kind === request.kind) this.interact(socket, target.kind, target.id, true);
  }

  /** M-058: for fun. Nothing of the round knows about it: no noise, no prank, no push. */
  private slap(player: Session, request: UseRequest) {
    const now = this.round.elapsed, by = player.character!, other = [...this.sessions.values()].find((s) => s.character && s.character === request.id);
    if (!other || this.phase !== 'playing' || player.slapAt !== undefined && now - player.slapAt < SLAP.restTicks) return;
    const at = { ...player.pose, yaw: request.yaw }, to = other.character!;
    // USE comes first for everything else in reach, with a full bag too.
    if (!maySlap(this.snapshot(), by, at, to) || allTargets(at, at.yaw, { ...this.scene(player), full: false }).length) return;
    player.slapAt = other.slappedAt = now;
    // M-126: nobody plays on with a hand in the face, or while giving one.
    const plays = this.items.tune?.by;
    if (plays && (plays === by || plays === to)) this.hushSax();
    this.slaps.push({ by, to, side: slapSide(at, other.pose), tick: now });
  }

  /** M-058, last in a tick: over with its clips, or as soon as something real happens to one of the two. */
  private slapping() {
    if (!this.slaps.length) return;
    // The flip, a vote, a scare: it is over before they are seen.
    if (busy(this.snapshot(), SLAP.horror)) { this.slaps = []; return; }
    const now = this.round.elapsed, players = this.players(), who = (c: Character) => players.find((p) => p.character === c);
    this.slaps = this.slaps.filter((slap) => {
      const by = who(slap.by), to = who(slap.to);
      if (!by || !to || now - slap.tick >= CLIP_TICKS || [by, to].some((p) => barred({ ...p, valve: undefined, exiting: undefined, connected: true }))) return false;
      if (slap.hit === undefined && now - slap.tick >= HIT_TICKS) slap.hit = Math.hypot(by.x - to.x, by.z - to.z) <= SLAP.miss;
      return true;
    });
  }

  // ── M-073: sitting ─────────────────────────────────────────────────────────────────────────────────────────────
  /** M-125: Marică's PC in this round. */
  private haunted = new Haunted();
  private visit = new Visit();
  /** On a free seat in front of them (the phone offers it when there is nothing else to do). Not a hiding place: he sees, hears
   *  and catches them as ever. */
  private sit(player: Session, request: UseRequest) {
    const seat = seatById(request.id), sitting = takenSeats([...[...this.sessions.values()].map((s) => ({ seat: s.seat?.id })), ...this.befriended ? this.friends.seats : []], this.closed);
    if (this.phase !== 'playing' || !seat || player.valve || player.exiting || this.sebi?.frozen() === player.character
      || !maySit(this.climb?.floor, player.carrying) || !canSit(player.pose, seat) || sitting.includes(seat.id)) return;
    // M-200: a friend gets up from it first.
    if (this.befriended && this.friends.yields(seat.id, { who: player.character!, x: player.pose.x, z: player.pose.z }, this.closed, this.bodies)) return;
    player.seat = { ...seat, from: { x: player.pose.x, z: player.pose.z } };
    player.pose = { x: seat.x, z: seat.z, yaw: player.pose.yaw };
    player.act = undefined;
    // A leaf that was pushing them aside lets go.
    for (const swing of this.swinging) swing.to.delete(player);
  }

  /** Up again, on free floor beside the seat. */
  private rise(player: Session) {
    const seat = player.seat;
    if (!seat) return;
    const others = [...this.sessions.values()].filter((s) => s !== player && s.character && !s.hidden && !s.ghost).map((s): Point => s.pose);
    if (this.sebi) others.push(this.sebi.snapshot());
    if (this.befriended) others.push(...this.friends.standing);
    player.pose = { ...standUp(seat, seat.from, others, this.closed), yaw: player.pose.yaw };
    player.seat = undefined;
  }

  /** M-200: they are in the flat until the flip. */
  private get befriended() { return this.phase === 'playing' && this.round.act < 3; }
  /** Everybody who stands on the floor, Sebi too. */
  private get bodies(): Point[] {
    return [...[...this.sessions.values()].filter((s) => s.character && !s.ghost && !s.hidden && !s.seat).map((s): Point => s.pose), ...this.sebi ? [this.sebi.snapshot()] : []];
  }
  /** In the flat; and in a chase the one who helps in it, where the scene has them. */
  private get company(): Friend[] {
    const it = this.moment?.kind === 'chase' && this.phase === 'playing' ? this.moment.view() : undefined, who = it?.friend ?? (it && comesIn(it)), at = it && (it.friend ? FRIEND[it.id] : COMES_TO);
    const flat = this.befriended ? this.friends.view() : [];
    return who && at && this.friends.is(who) ? [...flat.filter((f) => f.character !== who), { character: who, ...at }] : flat;
  }
  private accompany() {
    if (!this.befriended) return;
    const there = [...this.sessions.values()].filter((s) => s.character && !s.ghost);
    const next = this.friends.tick({ now: this.round.elapsed, at: (who) => there.find((s) => s.character === who && s.socket && !s.hidden)?.pose, busy: there.some((s) => roomAt(s.pose) === 'gaming'), taken: there.some((s) => s.seat?.id === PC_SEAT), dead: this.smashed.includes('marica'), closed: this.closed, bodies: this.bodies });
    const player = next && there.find((s) => s.character === next);
    if (player && !player.seat && !player.hidden && !this.moment) this.sit(player, { kind: 'sit', id: PC_SEAT, yaw: player.pose.yaw });
  }

  private lastPhase?: string;
  /** USE from a seat. True: they are up, and it goes on as for anybody. */
  private seated(player: Session, request: UseRequest) {
    if (request.kind === 'item' || request.kind === 'discard') { this.rise(player); return true; }
    const seat = player.seat!;
    if (request.kind === 'stand') { this.offPc(player); this.rise(player); }
    else if (request.kind === 'pc' && request.id !== 'on') this.offPc(player);
    else if (request.kind === 'pc') seat.pc = !!PCS[seat.id] && !this.smashed.includes(PCS[seat.id]!) && !this.watched(player);
    else if (request.kind === 'hint' && seat.pc && PCS[seat.id] === 'andrei') this.visit.send(this.round.elapsed);
    // M-125: before 16 °C the glass goes with the win, and it is off.
    else if (request.kind === 'hint' && seat.pc && this.haunted.won(this.round.act === 3 || !this.scares.on)) seat.pc = false;
    return false;
  }
  private offPc(player: Session) { if (player.seat) player.seat.pc = false; }
  private get smashed() { return [...(this.haunted.cracked || this.haunted.over && !this.haunted.missed ? ['marica' as const] : []), ...(this.visit.sent ? ['andrei' as const] : [])]; }
  /** M-073: no eyes for a screen: he is after them, or in the room. */
  private watched(player: Session) {
    const sebi = this.sebi?.snapshot();
    return !!sebi && (sebi.target === player.character || roomAt(sebi) === player.seat?.room);
  }
  /** M-073: he has them: on their feet before anything else (server/sebi.ts catch()). */
  private riseFor(who: Character): Point | undefined {
    const player = [...this.sessions.values()].find((s) => s.character === who);
    if (!player?.seat) return undefined;
    this.rise(player);
    return { x: player.pose.x, z: player.pose.z };
  }

  /** For every screen while somebody uses it: their phone, and the monitor in the room. */
  private pcView(): PcView | undefined {
    const user = this.at('marica');
    return user && { by: user.character!, more: false };
  }
  private laptopView(): PcView | undefined {
    const user = this.at('andrei');
    return user && { by: user.character!, more: !this.visit.sent, desk: 'andrei' };
  }
  private at(desk: 'marica' | 'andrei') { return [...this.sessions.values()].find((s) => s.seat?.pc && PCS[s.seat.id] === desk); }

  /** Crawl under a bed or into a wardrobe within reach, or come out with `null`. */
  hide(socket: string, spot: string | null) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || this.stopped || this.vermin.holds(player?.character) || !player?.character || player.ghost || this.sebi?.frozen() === player.character || this.adverts?.has(player.character)) return;
    if (spot === null) {
      if (!player.hidden) return;
      // Coming out while he is looking at this very spot: he hears it. They stay put and are found when his look ends.
      const check = this.sebi?.snapshot().check;
      if (check && check.phase !== 'coming' && check.spot === player.hidden) { player.slipped = true; return; }
      // M-201: he is there.
      if (this.tearing?.who === player.character || this.scares.leaves(player.character, this.stage())) return;
      if (this.round.act === 3) this.scares.hid++;
      // Come out on free floor in camera: never inside someone who walked up to the bed meanwhile, or a closed door.
      this.comeOut(player);
      return;
    }
    // On the climb the thermostat's carrier may hide too (a solo player always carries it); M-197: and in the ending.
    if (player.hidden || player.carrying && !((this.climb || this.finale) && player.carrying === 'thermostat') || !canHide(player.pose, spot)) return;
    this.resting();
    if (this.placeShut(spot) || this.adverts?.trapped && roomAt(player.pose) === 'living') return;
    player.hidden = spot;
    this.resting();
  }

  private comeOut(player: Session) {
    const others = [...this.sessions.values()].filter((s) => s !== player && s.character && !s.hidden && !s.ghost).map((s) => s.pose);
    if (this.sebi) others.push(this.sebi.snapshot());
    player.pose = { ...exitSpot(player.hidden!, player.pose, others, this.closed), yaw: player.pose.yaw };
    player.hidden = undefined;
  }

  /** M-074: why nobody can go into `spot` now. */
  placeShut(spot: string) {
    return !covers(spot, this.closed) ? { torn: true as const } : placeShut(spot, this.hiders(), this.rests, this.round.elapsed);
  }
  private hiders() { return [...this.sessions.values()].map((s) => ({ character: s.character, hidden: s.hidden, ghost: s.ghost, connected: !!s.socket })); }
  /** A place that has just emptied rests, however its player left: out by themselves, found, a ghost, gone. Every tick, and around
   *  every way in: two messages can come between two ticks. */
  private resting() {
    const now = this.round.elapsed, players = this.hiders(), full = new Set(players.flatMap((p) => p.hidden && holders(players, p.hidden).length ? [p.hidden] : []));
    for (const spot of this.full) if (!full.has(spot)) this.rests[spot] = now + HIDE.restTicks;
    for (const spot in this.rests) if (this.rests[spot] <= now) delete this.rests[spot];
    this.full = full;
  }
  /** A new round, a new floor: every place is free. */
  private freshPlaces() { this.full = new Set(); this.rests = {}; }

  /** `id`: which door, when several are in reach (the USE target); defaults to the nearest. */
  /** `aimed`: use() already checked that this target is in front of the player. */
  interact(socket: string, kind: Exclude<UseKind, 'hide' | 'talk' | 'exit' | 'adita' | 'page' | 'lift' | 'slap' | 'throw'>, id?: string, aimed = false) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || this.stopped || !player?.character || player.hidden || player.seat || player.ghost) return;
    if (this.sebi?.frozen() === player.character || this.adverts?.has(player.character)) return;
    // M-126: a hand on something else: the tune is over.
    if (this.items.tune?.by === player.character) this.hushSax();
    this.pranked(player, () => this.apply(player, kind, id, aimed));
  }

  /** M-067: for the picture only. */
  private did(player: Session, what: ActKind, won = false) {
    player.act = { do: what, tick: this.round.elapsed, ...(won ? { won: true as const } : {}) };
    if (won) this.worked(player);
  }

  /** M-085: it worked, or it did not: they may have a word on it. */
  private worked(player: Session, moment: 'works' | 'zara' | 'fails' = 'works') {
    if (player.character) this.chatter.note(moment, this.round.elapsed, { who: player.character, after: HZ, wait: moment === 'fails' ? 0 : CHATTER.waitTicks });
  }

  /** Runs what the player did; Sebi notices a prank only if something actually changed in front of him. */
  private pranked(player: Session, act: () => void) {
    const before = this.signature(), { film } = this.vermin;
    act();
    // M-129: what the washing machine's rat has begun with is no prank.
    if (this.signature() !== before && this.vermin.film === film) {
      const me = this.players().find((p) => p.character === player.character);
      if (me) this.sebi?.prank(me);
    }
  }

  private signature() {
    // M-027: furniture opened or shut, the living TV, a lure thrown or the wrench going on count too.
    const items = [[...this.items.open].join(), this.items.tvSince, this.items.sebiTv?.since, this.items.things.filter((t) => t.thrownAt !== undefined).length,
      this.items.hot?.room];
    return [this.closed, this.dark, this.windows, [...this.water.keys()], this.piles, this.bed?.hits, this.bed?.hammer, this.red.thermostat, this.open,
      this.stat.on, ...items].join('|');
  }

  /** M-196: his note of a finished floor has its time to be read when no scene is on: one cut short by it begins again after it. */
  private reads() {
    const c = this.climb, now = this.round.elapsed;
    if (!c || c.done === undefined) return;
    if (this.moment) { if (c.said !== undefined && now < c.said + SEARCH.noteTicks + SEARCH.goOnTicks) c.said = undefined; }
    else c.said ??= now;
  }
  /** M-196: the heat waits at a step of the story, or until he has fetched the thermostat. */
  private get capped() {
    const { act, temperature, progress } = this.round, most = act === 3 ? this.red.thermostat === 'wall' ? REDROOM.homeMost : undefined : this.rhythm.most();
    return most !== undefined && temperature + progress >= most - .01;
  }

  /** The thermostat hangs on a wall right now (not in Sebi's hands, not away behind the red door). */
  private get mounted() {
    // 'wall' until Sebi rips it off after the flip, 'hung' once a player has brought it back from the red room (or a test
    // skipped the errand).
    return !this.stat.carried && !this.stat.by && !this.stat.at && (this.red.thermostat === 'wall' || this.red.thermostat === 'hung');
  }

  /** Open radiators that heat this tick: the thermostat must be on, on its wall and free of tape. */
  private get heaters() {
    // M-110: the one with the wrench on it heats ITEMS.wrench times as much.
    const more = this.items.hot && this.open.includes(this.items.hot.room) ? ITEMS.wrench - 1 : 0;
    return this.mounted && this.stat.on && !this.stat.tape ? this.open.length + more : 0;
  }

  // ── M-044: the notebook ────────────────────────────────────────────────────────────────────────────────────────
  private takePage(player: Session, id: string) {
    if (this.phase !== 'playing' || this.sebi?.frozen() === player.character) return;
    const page = this.items.takePage(Number(id));
    if (!page) return;
    const taken = this.notebook.take(player.character!, page, this.round.elapsed, page.key);
    this.sebi?.stir('quest', page);
    if (player.page) player.nextPage = taken;
    else player.page = taken;
    this.reading();
  }

  /** Sebi puts an open page away when he is after its reader, has them, or comes to check where they hide. One taken
   *  while he is after them waits until they are safe: he is calm and after nobody, they are home with their hands
   *  free, for `calmTicks` in a row (it must not cover an escape or the head start after a lecture). */
  private reading() {
    const sebi = this.sebi?.snapshot(), held = this.sebi?.frozen();
    for (const player of this.sessions.values()) {
      if (!player.page) continue;
      const spot = player.hidden && sebi?.check?.spot;
      const busy = held === player.character || !!this.adverts?.has(player.character) || sebi?.target === player.character || !!this.lockup?.state(player.character!)
        || !!spot && spot === player.hidden;
      if (player.page.open) {
        if (busy) this.away(player);
        continue;
      }
      if (busy) player.page.wait = NOTEBOOK.calmTicks;
      else if (player.page.wait) {
        const safe = !sebi?.target && !held && !sebi?.check && sebi?.cycle?.phase === 'calm' && (!ALERT.has(sebi.state) || sebi.away && !sebi.sweep) && !this.climb && !player.valve && !player.exiting;
        player.page.wait = safe ? player.page.wait - 1 : NOTEBOOK.calmTicks;
      }
      if (!player.page.wait) player.page.open = true;
    }
  }

  /** The open page goes; one that still waits is next, a moment later. */
  private away(player: Session) {
    player.page = player.nextPage && { ...player.nextPage, wait: NOTEBOOK.calmTicks };
    player.nextPage = undefined;
  }

  /** The reader's tap. */
  fold(socket: string) {
    const player = this.find(socket)?.[1];
    if (player?.page?.open) this.away(player);
  }

  /** Private to the finder's phone: the page it shows, or null. */
  pageView(socket: string): PageView | null {
    const page = this.find(socket)?.[1].page;
    return this.phase === 'playing' && page?.open ? { n: page.n, total: page.total, text: page.text } : null;
  }

  /** The pages every player's "?" menu has. */
  pagesView(socket: string): string[] {
    return this.find(socket)?.[1].character ? this.notebook.readable(this.phase === 'playing') : [];
  }

  private visitView(): RedVisit {
    const view: RedVisit = this.bed?.view() ?? { hits: 0, knocks: 0, searched: [] };
    return view.bed && this.memories.covered ? { ...view, bed: { ...view.bed, blanket: true } } : view;
  }
  /** M-161: once, while he is out and nothing happens, for whoever is near the red door: something behind it. */
  private echoing() {
    const { round: { act, elapsed }, sebi } = this, door = WAYS.red.at;
    if (act !== 3 || !sebi || this.climb || this.finale) return;
    const him = sebi.snapshot(), quiet = !!him.away && !him.way && this.red.thermostat === 'ice' && !this.redOccupied() && !this.moment && this.moments.free(elapsed, ECHO.apartTicks)
      && this.living().some((s) => !!s.socket && !inRed(s.pose) && !onStairs(s.pose) && roomAt(s.pose) === 'hall' && Math.hypot(s.pose.x - door.x, s.pose.z - door.z) <= ECHO.near);
    if (this.memories.listens(elapsed, quiet)) this.moments.note(elapsed, 'echo');
  }

  /** The state the USE targets depend on. */
  private scene(player?: Session): Scene {
    return { windows: this.windows, carrying: player?.carrying, me: player?.character ?? undefined, act: this.round.act, red: { ...this.red, ...this.visitView(), ...(this.finale?.burns ? { burns: true as const } : {}), ...(this.sealed ? { locked: true as const } : {}) },
      sebi: this.sebi?.approachable && !this.finale && !(player?.character && this.sebi.weary(player.character)) ? this.sebi.snapshot() : undefined, heat: { open: this.open, thermostat: this.stat },
      items: this.items.view(this.round.elapsed), full: (player?.items?.length ?? 0) >= ITEMS.slots, closed: this.closed, ...(this.vermin.film ? { busy: VERMIN.washer } : {}), ...(this.lockup?.shut ? { lockup: { shut: true as const } } : {}),
      stairs: this.climb && { floor: this.climb.floor, gate: this.gate, santas: this.santas, walk: this.walkView(), ...(this.climb.floor === TOP ? { odd: this.climb.odd } : {}), ...(this.closed.includes(FRONT_OPEN) ? {} : { shut: true as const }), done: this.climb.done, puzzle: this.climb.puzzle?.view(),
        adita: this.climb.adita.view(this.round.elapsed), ...(this.climb.floor === TOP ? { lift: this.climb.lift } : {}) } };
  }

  /** "Ia-l la vorbă": the player asks for a lecture, to keep Sebi busy in the kitchen. */
  private talk(player: Session) {
    if (this.phase !== 'playing' || player.hidden || player.carrying) return;
    const me = this.players().find((p) => p.character === player.character);
    if (me) this.sebi?.talk(me);
  }

  /** M-055: who is locked in Baia 2 (Sebi keeps it). */
  private get lockup(): Lockup | undefined { return this.sebi?.lockup; }

  /** Its door shuts for good, `who` and everybody in the doorway inside it. Whoever is put down in there has the door within reach
   *  (M-093): all of that floor is under the leaf's swing, so it shuts past them. */
  private lockIn(who?: Character): Character[] {
    const id = LOCKUP.room, leaf = doors.find((door) => door.id === id)!.box, side = doorSide(id);
    this.items.unlock(id);
    const shut = [...this.closed.filter((other) => other !== id), id];
    const inside = [...this.sessions.values()].filter((s) => s.character && !s.ghost && !s.hidden && !inRed(s.pose) && !onStairs(s.pose)
      && (s.character === who || roomAt(s.pose) === id || distanceTo(s.pose, leaf) < RADIUS + .02));
    const taken: Point[] = [], brought = this.sebi?.frozen();
    for (const s of inside) {
      if (s.character === who && s.carrying === 'thermostat') this.letFall(s, freeNear(side.hall, shut));
      const free = (at: Point) => roomAt(at) === id && !blocked(at, shut) && taken.every((o) => Math.hypot(o.x - at.x, o.z - at.z) >= 2 * RADIUS);
      const byDoor = (at: Point) => distanceTo(at, leaf) < LOCKUP.setDown;
      if (!free(s.pose) || s.character === brought && !byDoor(s.pose)) {
        let best: Point | undefined, near = Infinity;
        const box = rooms.find((room) => room.id === id)!.areas[0];
        for (let x = box.x; x < box.x + box.w; x += .1) for (let z = box.z; z < box.z + box.d; z += .1) {
          const at = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }, d = Math.hypot(at.x - s.pose.x, at.z - s.pose.z) + (byDoor(at) ? 0 : 100);
          if (d < near && free(at)) { best = at; near = d; }
        }
        s.pose = { ...best ?? freeNear(landmarks.patrol[id], shut), yaw: s.pose.yaw };
      }
      taken.push(s.pose);
    }
    // Shut even if it was before: it slams.
    if (this.closed.includes(id)) this.closed.splice(this.closed.indexOf(id), 1);
    if (!this.slamDoor(id)) { this.closed.push(id); this.slam = id; }
    // Too small a room for its leaf to swing them aside: they would end out of the door's reach.
    this.shutBefore = [...this.closed];
    return inside.filter((s) => s.socket || s.character === who).map((s) => s.character!);
  }

  /** The thermostat out of somebody's hands. */
  private letFall(player: Session, at: Point = player.pose) {
    if (player.carrying === 'thermostat') {
      this.lay(at);
    }
    player.carrying = undefined;
  }

  /** USE held on the door of Baia 2 while somebody is locked in there, from inside or from the hall. */
  private forces(player: Session, door: string) {
    return door === LOCKUP.room && !!this.lockup?.shut && !inRed(player.pose) && !onStairs(player.pose) && [door, 'hall'].includes(roomAt(player.pose));
  }

  private apply(player: Session, kind: Exclude<UseKind, 'hide' | 'talk' | 'exit' | 'adita' | 'page' | 'lift' | 'slap' | 'throw'>, id?: string, aimed = false) {
    const { light } = nearby(player.pose);
    const reach = doorsInReach(player.pose);
    const door = (reach.find((d) => d.id === id) ?? reach[0])?.id;
    // M-182: a hold just now: valves() does it.
    if (id && this.heldNow.includes(kind + ':' + id)) return;
    // M-026: a tap switches the heating back on (once Sebi's tape is off: that is a hold, see valves()). A radiator's
    // valve is a hold too.
    if (kind === 'thermostat') {
      if (this.mounted && !this.stat.tape && !this.stat.on && (!id || id === this.stat.room)) { this.stat.on = true; this.did(player, 'use'); this.chatter.note('T4', this.round.elapsed, { near: player.pose, except: player.character!, after: HZ, wait: HZ }); }
      return;
    }
    // The keypad is the phone's own; the code comes through unlock().
    // The cabinet of floor 2 is a hold; the shut front door only says that it is locked.
    if (kind === 'radiator' || kind === 'lock' || kind === 'search' || kind === 'rummage' || kind === 'aerial' || kind === 'string' || kind === 'front' || kind === 'fit') return;
    // M-109: the lamp's next colour, the handle in the hand.
    if (kind === 'lamp' || kind === 'handle') {
      const { lantern } = this, now = this.round.elapsed;
      if (!lantern || player.carrying || !aimed && !targetsInView(player.pose, player.input?.yaw ?? player.pose.yaw, this.scene(player)).some((o) => o.kind === kind)) return;
      if (kind === 'lamp' ? lantern.press(now) : lantern.take(player.character!, now)) this.did(player, kind === 'lamp' ? 'use' : 'floor');
      return;
    }
    if (kind === 'up' || kind === 'down' || kind === 'anomaly' || kind === 'entrance') {
      if (!aimed && !targetsInView(player.pose, player.input?.yaw ?? player.pose.yaw, this.scene(player)).some((o) => o.kind === kind && (!id || o.id === id))) return;
      // M-102: the stairs are walked: USE on them only says what is missing.
      if (kind === 'anomaly' && id) this.breaks(player, id);
      if (kind === 'entrance') this.carol(player);
      return;
    }
    if (kind === 'red' || kind === 'ice' || kind === 'take' || kind === 'hang') {
      const target = aimed ? id : targetsInView(player.pose, player.input?.yaw ?? player.pose.yaw, this.scene(player))
        .find((option) => option.kind === kind && (!id || option.id === id))?.id;
      if (target === RED_KEY) { if (this.red.key && !this.red.key.by) { this.red.key = { by: player.character! }; this.did(player, 'floor'); } return; }
      if (target === 'thermostat' && kind === 'take' && this.round.act < 3) this.takesDown(player);
      else if (kind === 'hang' && this.round.act < 3) this.putsBack(player);
      else if (target) this.redUse(player, kind);
      return;
    }
    if (kind === 'window') {
      const open = windowInReach(player.pose, this.windows);
      if (open) this.windows = this.windows.filter((room) => room !== open.room);
      return;
    }
    // M-092, M-121: a TV of the flat, by hand and no other way: his own he goes and watches, the living room's he switches off (lures()).
    if (kind === 'tv') {
      if (!aimed && !targetsInView(player.pose, player.input?.yaw ?? player.pose.yaw, this.scene(player)).some((o) => o.kind === 'tv' && o.id === id)) return;
      if (id === 'living') {
        const on = this.items.tvSince === undefined;
        this.items.switchTv(this.round.elapsed);
        this.tvBy = on ? player.character ?? undefined : undefined;
      } else this.items.switchSebiTv(this.round.elapsed);
      this.did(player, 'use');
      return;
    }
    // The power is cut from the flip on: switches do nothing in the horror act.
    if (kind === 'light' && light && this.round.act < 3) {
      const on = this.dark.includes(light);
      this.did(player, 'use');
      this.dark = on ? this.dark.filter((id) => id !== light) : [...this.dark, light];
      // Switched by hand while the fuse lights the flat: that choice stands when the fuse runs out.
      if (this.items.fuse && !this.items.fuse.lit.includes(light)) this.items.fuse.lit.push(light);
      // A light a player switched on is a lure once Sebi sees it.
      if (on) this.bait.set(light, this.round.elapsed);
      else this.bait.delete(light);
    }
    const fixtures = fixturesInReach(player.pose);
    if (kind === 'clothes' && fixtures.some((piece) => piece.id === CLOTHES_FROM)) player.carrying = 'clothes';
    if (kind === 'drop' && player.carrying === 'clothes') {
      player.carrying = undefined;
      this.did(player, 'put');
      this.clothes.push({ id: ++this.piles, x: player.pose.x, z: player.pose.z, since: this.round.elapsed });
      if (this.clothes.length > LURE.piles) this.clothes.shift();
    }
    const tap = kind === 'tap' && fixtures.find((piece) => piece.id !== CLOTHES_FROM && (!id || piece.id === id));
    if (tap) {
      if (this.water.has(tap.id)) this.water.delete(tap.id);
      else this.water.set(tap.id, this.round.elapsed);
    }
    // M-054: a tap from the other side takes the bicycle chain off; the door stays shut.
    // M-103: not with the second of two quick taps, which would throw the chain away as it goes on.
    if (kind === 'door' && door && this.items.chain?.door === door && !this.chainedIn(player, door)) {
      if (this.items.chain.until - this.round.elapsed <= ITEMS.chainTicks - ITEMS.chainFresh) this.items.chain = undefined;
      return;
    }
    if (kind !== 'door' || !door || (this.round.act === 3 && door === RED.door) || this.locked.includes(door) || this.bolted.includes(door)) return;
    // M-051: once open, floor 1's bathroom stays open.
    if (this.lantern && door === LAMP_DOOR) return;
    if (this.closed.includes(door)) {
      this.closed = this.closed.filter((id) => id !== door);
      return;
    }
    if (this.inTheWay(door)) return;
    this.closed.push(door);
  }

  /** Nobody shuts a door on a body in its opening, nor on somebody who has nowhere to step out of the leaf's way. `moved`: these
   *  step out of the opening first. */
  private inTheWay(id: string, moved: readonly Session[] = []) {
    const box = doors.find((door) => door.id === id)!.box;
    // A ghost is no body: it does not hold a door open.
    return [...this.sessions.values()].some((s) => s.character && !s.ghost && this.holdsOpen(id, s, moved.includes(s)))
      || !!this.sebi && (distanceTo(this.sebi.snapshot(), box) < RADIUS || this.sebi.reaching.some((at) => distanceTo(at, box) < RADIUS));
  }

  private holdsOpen(id: string, s: Session, moved = false) {
    return !moved && distanceTo(s.pose, doors.find((door) => door.id === id)!.box) < RADIUS || !s.hidden && !s.seat && inSweep(id, s.pose, RADIUS) && !stepAside(id, s.pose, [...this.closed, id]);
  }

  /** Shut a door at once and hard, whoever does it (both screens swing it fast; it is heard like a slammed piece of
   *  furniture). Whoever stands in its way steps aside as at any door. False when it is shut already or
   *  somebody is in the way (inTheWay). */
  slamDoor(id: string): boolean {
    const box = doors.find((door) => door.id === id)?.box;
    if (!box || this.closed.includes(id) || this.inTheWay(id)) return false;
    this.closed.push(id);
    this.slam = id;
    this.noises.push({ kind: 'slam', range: ITEMS.slamRange, x: box.x + box.w / 2, z: box.z + box.d / 2 });
    return true;
  }

  /** M-100, every tick: the kitchen's door and the fridge are never open together. Whoever opens the door (a player, Sebi, the
   *  horror director) shuts the fridge with it; whoever opens the fridge shuts the door first. */
  private fridgeAndDoor() {
    const now = this.round.elapsed, shut = this.closed.includes(FRIDGE_DOOR), job = this.fridge;
    if (!shut && this.items.open.has(FRIDGE)) this.items.shutAway(FRIDGE);
    if (!job) return;
    const { by } = job, box = containerById(FRIDGE)?.box;
    // Gone, caught or walked off, another floor, or somebody opened the door again: nothing more happens.
    if (!box || job.items !== this.items || !by.character || !by.socket || by.ghost || by.hidden || this.sebi?.frozen() === by.character
      || distanceTo(by.pose, box) > ITEMS.reach + .4 || this.items.open.has(FRIDGE) || job.shut !== undefined && !shut) { this.fridge = undefined; return; }
    if (!shut) {
      if (now - job.since < ITEMS.fridge.reach) return;
      // Whoever opens the fridge steps in from the threshold, and a player whose phone is gone does not hold the door open.
      const opening = doors.find((d) => d.id === FRIDGE_DOOR)!.box;
      const moved = [...this.sessions.values()].filter((s) => s.character && !s.ghost && !s.hidden && !s.seat && (s === by || !s.socket) && distanceTo(s.pose, opening) < RADIUS);
      if (!this.inTheWay(FRIDGE_DOOR, moved)) {
        this.closed.push(FRIDGE_DOOR);
        job.shut = now;
        for (const s of moved) Object.assign(s.pose, freeNear(s === by ? { x: opening.x + opening.w + RADIUS + .02, z: s.pose.z } : s.pose, this.closed));
        return;
      }
      if (now - job.since < ITEMS.fridge.wait) return;
      this.worked(by, 'fails');
      this.fridge = undefined;
      return;
    }
    // Somebody else may have shut it meanwhile.
    job.shut ??= now;
    if (now - job.shut < ITEMS.fridge.after) return;
    this.fridge = undefined;
    this.pranked(by, () => { this.items.toggle(FRIDGE, now, false); this.did(by, 'open'); });
  }

  /** Every tick, whoever moved a door (a player, Sebi, the horror director, a barricade): the players in the way of its
   *  leaf step out of its reach while it swings. */
  private swing() {
    const before = this.shutBefore;
    this.shutBefore = [...this.closed];
    if (!before) { this.swinging = []; this.fridgeWas = this.items.open.has(FRIDGE); return; }
    for (const { id } of doors) {
      if (before.includes(id) === this.closed.includes(id)) continue;
      this.swinging = [...this.swinging.filter((s) => s.id !== id), { id, left: SWING_TICKS, to: new Map() }];
      if (this.slam && (this.slam !== id || !this.closed.includes(id))) this.slam = undefined;
    }
    // M-100: the fridge's leaf comes out over the floor before it: they step out of its reach too.
    const fridge = this.items.open.has(FRIDGE);
    if (fridge !== this.fridgeWas) this.swinging = [...this.swinging.filter((s) => s.id !== FRIDGE), { id: FRIDGE, left: SWING_TICKS, to: new Map() }];
    this.fridgeWas = fridge;
    const held = this.sebi?.frozen();
    for (const swing of this.swinging) {
      for (const s of this.sessions.values()) {
        if (!s.character || s.ghost || s.hidden || s.seat || s.character === held || this.clearing?.has(s.character) || this.adverts?.has(s.character)) continue;
        // In its way, or in the place it comes to rest. Who has started to step finishes (half way may be too near a wall).
        // M-093: nor is anybody left in the corner behind an open leaf.
        const rest = openLeaves.get(swing.id), opened = !!rest && !this.closed.includes(swing.id), corner = opened && swing.left === SWING_TICKS && shutOff(swing.id, s.pose);
        if (!corner && !swing.to.has(s) && !inSweep(swing.id, s.pose, RADIUS) && (!rest || !opened || distanceTo(s.pose, rest) >= RADIUS)) continue;
        const others = [...this.sessions.values()].filter((o) => o !== s && o.character && !o.ghost && !o.hidden).map((o) => o.pose);
        let to = swing.to.get(s) ?? stepAside(swing.id, s.pose, this.closed, others) ?? stepAside(swing.id, s.pose, this.closed);
        if (opened && !swing.to.has(s) && (corner || !to || shutOff(swing.id, to))) to = wayOut(swing.id, s.pose, this.closed, others) ?? wayOut(swing.id, s.pose, this.closed) ?? to;
        if (!to) continue;
        swing.to.set(s, to);
        const k = 1 / swing.left;
        // Straight there (stepAside and wayOut looked for walls and furniture on the way): the open leaf they stand in would hold them.
        s.pose = { x: s.pose.x + (to.x - s.pose.x) * k, z: s.pose.z + (to.z - s.pose.z) * k, yaw: s.pose.yaw };
      }
      swing.left--;
    }
    this.swinging = this.swinging.filter((s) => s.left > 0);
  }

  get playing() { return this.phase === 'playing'; }

  /** M-029 step 1: the horror act's director changes the flat where nobody is looking. */
  private changes() {
    // On floor 23 only what is wrong there is wrong (M-051).
    if (!this.sebi || !this.ejects || this.atLift || this.climb?.floor === TOP) return;
    const now = this.round.elapsed;
    this.director.tick({
      now, act: this.round.act, hunting: this.sebi.hunting || this.sebi.aloft || this.sebi.about || now < this.sebi.lockup.over + LOCKUP.quietTicks || this.scares.quiet(now), sebiRoom: this.sebi.room,
      eyes: [...this.sessions.values()].filter((s) => s.character && s.socket && !s.ghost && !s.hidden).map((s) => s.pose),
      closed: this.closed, stuck: [...this.locked, ...this.bolted],
      tvOn: this.items.tvSince !== undefined || this.closed.includes(GRANNY.set.id),
      // A pile of its own never pushes a player's pile out (the cap): only with room to spare (review M-029).
      clothesInHall: this.clothes.length >= LURE.piles || this.clothes.some((pile) => roomAt(pile) === 'hall'),
      pile: freeNear(landmarks.patrol.hall, this.closed), tvAt: tvStand(),
      open: (door) => { this.closed = this.closed.filter((id) => id !== door); },
      clothes: () => {
        const at = freeNear(landmarks.patrol.hall, this.closed);
        this.clothes.push({ id: ++this.piles, x: at.x, z: at.z, since: now });
        if (this.clothes.length > LURE.piles) this.clothes.shift();
      },
      tv: () => { this.items.tvSince = now; this.tvBy = undefined; },
    });
  }

  /** M-033 B: what the scare director goes by (server/scares.ts). */
  private stage(): ScareStage {
    const sebi = this.sebi!, now = this.round.elapsed, floor = this.climb?.floor ?? 0, living = this.living(), frozen = sebi.frozen();
    return {
      now, act: this.round.act, flipTick: this.round.flipTick, sebi: sebi.at, out: sebi.gone, off: sebi.offstage, clear: (who, spot) => this.clear(who, spot), stays: sebi.stays, bound: sebi.bound, staring: sebi.aloft, check: sebi.spot, closed: this.closed,
      ...(this.ejects ? { story: { eyes: this.house.eyes, red: this.red.opened } } : {}), spaced: this.moments.by === 'scare' || this.moments.by === 'flip' || this.moments.free(now),
      calm: !this.finale && sebi.easy && (floor === 0 || floor > TOP) && !this.lockup?.active && now >= sebi.lockup.over + LOCKUP.quietTicks,
      late: floor === 2 && this.climb!.done !== undefined || floor > 2 && floor <= TOP, last: floor === 3 && this.climb!.done === undefined,
      phones: living.map((s) => ({ who: s.character!, x: s.pose.x, z: s.pose.z, yaw: s.pose.yaw, hidden: s.hidden, held: s.character === frozen || !!this.adverts?.has(s.character),
        busy: !!this.adverts?.has(s.character) || !!s.seat?.pc || !!s.input?.hold || !!s.input?.breath || !!s.valve || !!s.page?.open || s.character === frozen || !!this.lockup?.state(s.character!) || onStairs(s.pose) || inRed(s.pose) })),
      away: [...this.sessions.values()].filter((s) => s.character && !s.socket && !s.ghost && this.participants.has(s.character)).map((s) => s.pose),
      open: (room) => {
        const leaf = doors.find((door) => door.id === room), sides = DOOR_ROOMS.get(room) ?? [];
        if (!leaf || room === RED.door || !this.closed.includes(room) || [...this.locked, ...this.bolted].includes(room)) return false;
        const eyes = living.filter((s) => !s.hidden).map((s) => s.pose), at = { x: leaf.box.x + leaf.box.w / 2, z: leaf.box.z + leaf.box.d / 2 };
        if (sides.some((side) => watched(side, eyes, this.closed, at, room))) return false;
        this.closed = this.closed.filter((id) => id !== room);
        return true;
      },
    };
  }
  /** M-201: whom he tears out of where they hide, and when: a moment after the hit on their own page. */
  private tearing?: { who: Character; spot: string; at: number };
  private toldHits = 0;
  private wasOff = false;
  /** He can: nobody sees him come (the TV cuts to its film as he is there), and nothing else is on. */
  private clear(who: Character, spot: string) {
    const sebi = this.sebi!, me = this.living().find((s) => s.character === who), on = pullWay(spot, this.closed);
    return !!me && me.hidden === spot && !!on && sebi.offstage && sebi.seizable && !this.locked.includes(roomAt(on)) && !this.redInside() && !this.moment && !this.cue && !this.finale && !(this.adverts && (this.adverts.tv !== 'show' || roomAt(on) === 'living')) && !this.vermin.holds(who)
      // (A friend who looks on has the film of it, `onlookers`; only not one who stands where the two of them go.)
      && !this.living().some((s) => s !== me && !s.hidden && inWay(s.pose, on));
  }
  /** Who would see him appear there: their phones cut to the TV's film as he does. One with their back to it, some way off, turns round and he is there. */
  private onlookers(who: Character, spot: string) {
    const on = pullWay(spot, this.closed)!;
    return this.living().filter((s) => s.character !== who && (s.hidden ? roomAt(s.pose) === roomAt(on) : Math.hypot(s.pose.x - on.x, s.pose.z - on.z) < 2.5 || sees(s.pose, on, this.closed, [], 14, Math.PI * .42))).map((s) => s.character!);
  }
  /** The hit was for nothing: it does not count. */
  private untold() {
    this.scares.takeBack();
    this.toldHits = this.scares.hits.length;
    this.startled = Math.min(this.startled, this.toldHits);
  }
  private tears() {
    const now = this.round.elapsed, torn = this.tearing, hits = this.scares.hits;
    for (const { id, who } of hits.slice(this.toldHits)) {
      const spot = id === 'hiding' && [...this.sessions.values()].find((s) => s.character === who)?.hidden;
      if (spot && !this.scares.force) this.tearing = { who: who!, spot, at: now + FLING.after };
    }
    this.toldHits = hits.length;
    if (!torn || now < torn.at) return;
    this.tearing = undefined;
    const player = this.living().find((s) => s.character === torn.who), it = this.clear(torn.who, torn.spot) && fling(torn.who, torn.spot, this.closed, now, this.onlookers(torn.who, torn.spot));
    if (!player || !it) {
      this.untold();
      return;
    }
    player.hidden = player.slipped = player.checked = undefined;
    this.resting();
    this.sebi!.tears(it, this.players().find((p) => p.character === torn.who)!, now);
  }
  /** M-112: the house's own events, and from floor 23 on the eyes in the doorways: they go out one by one as it gets warm. */
  private housed() {
    if (this.phase !== 'playing') return {};
    const last = this.stairs && (this.climb ? this.climb.floor === HOME : !!this.finale || this.red.thermostat === 'hung'), pack = last ? packAt(this.round.temperature, ROUND.target) : 0, view = this.house.view();
    return view || pack ? { house: { ...view, ...(pack ? { pack } : {}) } } : {};
  }
  /** M-129: what the animals go by. */
  private critters(): VerminWorld {
    const { sebi } = this, frozen = sebi?.frozen();
    const free = this.ejects && this.scares.on && !this.climb && !this.finale && !this.moment && !this.house.on(this.round.elapsed) && !this.shades.on && !!sebi && !sebi.chasing && !frozen && !sebi.lecture && !this.lockup?.active && !this.ballot.busy && !this.visit.view;
    const front = this.items.open.has(VERMIN.washer) ? frontPoint(containerById(VERMIN.washer)!) : undefined;
    return { free, ...(front ? { washer: this.living().find((s) => !s.hidden && !s.carrying && !s.seat && Math.hypot(s.pose.x - front.x, s.pose.z - front.z) < 1.1)?.character ?? undefined } : {}), now: this.round.elapsed, temperature: this.round.temperature, act: this.round.act, moments: this.moments,
      // (The first knock behind the red door holds only the animals: noted as a moment it would put off M-131's red door.)
      calm: this.round.elapsed - (this.firstKnock ?? -Infinity) >= APART && free && !!sebi?.easy,
      players: this.living().filter((s) => !s.hidden && s.character !== frozen).map((s) => ({ who: s.character!, x: s.pose.x, z: s.pose.z, yaw: s.pose.yaw, hall: roomAt(s.pose) === 'hall' })) };
  }
  /** M-033 B: what a phone (by its socket) or the TV is told, once. */
  takeOmens() {
    return this.scares.take().map(({ to, omen }) => ({ omen, to: to && [...this.sessions.values()].find((s) => s.character === to)?.socket }))
      // M-211: a hit lands on every screen in the same moment: his face on the TV (a catch: only heard, the TV has the catch itself), the hit on the friends' phones.
      .flatMap((o) => o.omen.step !== 'hit' ? [o] : [o, ...(o.omen.scare === 'tv' ? [] : [{ to: undefined, omen: o.omen.scare === 'caught' ? { ...o.omen, step: 'near' as const } : { ...o.omen, room: o.omen.room ?? hideRoom.get(o.omen.spot!) } }]),
        ...[...this.sessions.values()].filter((s) => s.character && s.socket && s.socket !== o.to).map((s) => ({ to: s.socket!, omen: { ...o.omen, step: 'near' as const } }))])
      .filter((o) => o.to !== null && (o.to || o.omen.scare === 'tv' || o.omen.step === 'near' || o.omen.step === 'hit' && o.omen.room));
  }
  /** The same for the silhouette; a phone that is not there is not told. */
  takeShades() {
    return this.shades.take().flatMap(({ to, shade }) => {
      const socket = to && [...this.sessions.values()].find((s) => s.character === to)?.socket;
      return to && !socket ? [] : [{ shade, to: socket || undefined }];
    });
  }

  /** M-027: doors nobody opens right now (a barricade holding). */
  private get locked(): string[] {
    // M-109: nor the bathroom of floor 1, before it has its handle.
    return [...this.items.shut(this.round.elapsed), ...this.noHandle ? [LAMP_DOOR] : [], ...this.shutIn ? [KEPT.room] : []];
  }

  /** M-109: floor 1's bathroom is shut from the moment its flat is there: on the way up, before there is a lamp, a trick of the dark opened it. */
  private get noHandle() { return !!this.climb && floorOf(this.climb.floor)?.id === 'unicorn' && !this.lantern?.open; }
  private get lantern() { const puzzle = this.climb?.puzzle; return puzzle instanceof Lamp ? puzzle : undefined; }
  /** The room the handle was in: another one next time. */
  private handleRoom?: RoomId;

  /** M-049: the door Bunica holds shut, M-055: and the one he has locked. Not for Sebi: he opens them. */
  private get bolted(): string[] {
    const puzzle = this.climb?.puzzle;
    return [...puzzle instanceof Adverts && puzzle.bolted ? ['living'] : [], ...this.lockup?.shut ? [LOCKUP.room] : []];
  }

  /** A new furniture layout was applied (M-025 step 0): nobody may be left inside a piece that now stands there. */
  relayout() {
    // What lies in the furniture moves with it (M-027).
    this.items.arrange();
    this.swept();
    for (const session of this.sessions.values()) {
      if (!session.character || session.hidden) continue;
      this.rise(session);
      Object.assign(session.pose, freeNear(session.pose, this.closed));
    }
    this.sebi?.relayout(this.closed);
  }

  tick() {
    if (this.phase !== 'playing') return;
    // M-095: nothing moves but the time.
    if (this.snatched) {
      const lying = snatching(this.climb?.taken, this.round.elapsed);
      this.round.elapsed++;
      for (const s of this.sessions.values()) if (s.input) s.ack = s.input.seq;
      if (lying && !this.snatched) {
        for (const s of this.sessions.values()) if (s.character && this.climb!.taken!.cast.includes(s.character) && !s.ghost) this.did(s, 'rise');
        this.deaths.reach(this.mark('stairs'));
      }
      return;
    }
    this.reads();
    // M-128: so it does during a chase: no heat lost, nobody walks, no scare.
    if (this.moment?.kind === 'chase') {
      this.round.elapsed++;
      for (const s of this.sessions.values()) if (s.input) s.ack = s.input.seq;
      this.sebi?.still();
      this.chasing(this.moment);
      return;
    }
    if (this.finds && this.round.elapsed >= this.finds.at) { const { id } = this.finds; this.finds = undefined; if (this.round.act === 1) this.dark = this.dark.filter((it) => it !== id); }
    // M-125: the same, for as long as the PC is on by itself.
    if (this.haunted.view) {
      this.round.elapsed++;
      for (const s of this.sessions.values()) if (s.input) s.ack = s.input.seq;
      this.haunting();
      this.moments.note(this.round.elapsed, 'pc');
      return;
    }
    // M-115b: and while they hold the door.
    if (this.moment?.kind === 'door') {
      // Every phone is gone: the door waits for them.
      if (![...this.sessions.values()].some((s) => s.character && s.socket)) return;
      this.round.elapsed++;
      for (const s of this.sessions.values()) if (s.input) s.ack = s.input.seq;
      this.holding(this.moment);
      // Held: the win in this very tick, no picture of the flat in between.
      if (this.round.phase !== 'playing') this.settled();
      return;
    }
    seatVisitors(this.closed);
    // M-145: what is dropped on the fallen bookcase lies on it.
    if (this.closed.includes(CASE_DOWN)) for (const thing of this.items.things) if (!thing.in && !thing.place && roomAt(thing) === 'gaming') thing.y = .02 + onCase(thing, this.closed);
    const held = { character: this.sebi?.frozen() };
    // From the flip until the thermostat hangs on Sebi's wall again nothing heats, and the flat slowly cools.
    const away = this.round.act === 3 && this.red.thermostat !== 'hung' && this.red.thermostat !== 'wall';
    this.valves(held.character);
    this.round.tick({ radiators: this.heaters, windows: this.windows.length, away, ...(this.round.act === 3 ? this.red.thermostat === 'wall' ? { most: REDROOM.homeMost } : {} : { most: this.rhythm.most() }), own: this.burning || this.keptIn ? 0 : this.finale?.warmth(this.red.thermostat === 'carried' && !this.moment && ![...this.sessions.values()].some((s) => s.carrying === 'thermostat' && s.hidden), !this.rhythm.quiet(this.round.elapsed)) });
    if (this.round.flipTick === this.round.elapsed) this.flip();
    if (this.settled()) return;
    const rooted = !!this.climb && standStill(this.climb.lift, this.round.elapsed);
    this.clears();
    const { way } = this;
    for (const player of this.sessions.values()) {
      player.moved = player.outward = 0;
      if (!player.input || !player.socket || this.round.elapsed - (player.lastInput ?? 0) > HZ / 4) continue;
      const { x, z, yaw } = player.input;
      player.ack = player.input.seq;
      // A held, lectured or hidden player's input is acknowledged but does not move them.
      if (player.character === held?.character || player.hidden) continue;
      if (this.adverts?.has(player.character)) { player.input = undefined; continue; }
      // M-073: a push of the stick gets up, once it has been let go of.
      if (player.seat) {
        // M-125: at Marică's PC the stick is the game's.
        const plays = player.seat.pc && PCS[player.seat.id] === 'marica', push = Math.hypot(x, z) > SEAT.push;
        if (plays) player.seat.let = undefined;
        if (push && player.seat.let && !this.moment) { this.offPc(player); this.rise(player); }
        else {
          if (!push && !plays) player.seat.let = true;
          player.pose = { ...player.pose, yaw };
          continue;
        }
      }
      if (player.ghost) {
        // A ghost drifts through doors, shut or open, at a walk, and makes no sound.
        const drift = WALK_SPEED / HZ * GHOST.speed;
        player.pose = { ...move(player.pose, x * drift, z * drift, this.closed.includes(FRONT_OPEN) ? [NO_DOORS, FRONT_OPEN] : [NO_DOORS]), yaw };
        continue;
      }
      // M-052: he stands there with his head down: nobody walks, until the light is back.
      if (this.moment) continue;
      // M-129: they are at the cockroaches.
      if (this.vermin.brush?.who === player.character) {
        const { way, twice } = this.vermin, t = (this.round.elapsed - this.vermin.brush.since) / HZ, back = backAt(t, twice) - backAt(t - 1 / HZ, twice);
        player.pose = { ...back > 0 ? move(player.pose, way.x * back, way.z * back, this.closed) : player.pose, yaw };
        continue;
      }
      // Or bent over the washing machine: a step to it, and one back after the rat.
      if (this.vermin.film?.who === player.character) {
        const goal = washerStand((this.round.elapsed - this.vermin.film.since) / HZ), dx = goal.x - player.pose.x, dz = goal.z - player.pose.z, k = Math.min(1, .045 / (Math.hypot(dx, dz) || 1));
        player.pose = { ...move(player.pose, dx * k, dz * k, this.closed), yaw };
        continue;
      }
      // M-184: they run out of its room.
      if (this.clearing?.has(player.character!)) continue;
      // M-182: the few steps to where a scene begins.
      if (this.led(player)) {
        const to = this.cue!.leads!.to, far = (p: Point) => Math.hypot(p.x - player.pose.x, p.z - player.pose.z), next = far(to) < .5 ? to : route(player.pose, to).find((p) => far(p) > .25) ?? to, k = Math.min(1, WALK_SPEED / HZ / (far(next) || 1));
        player.pose = { ...move(player.pose, (next.x - player.pose.x) * k, (next.z - player.pose.z) * k, this.closed), yaw };
        continue;
      }
      if (rooted || this.inBlack(player)) { player.pose = { ...player.pose, yaw }; continue; }
      const step = WALK_SPEED / HZ * ((player.sweaterUntil ?? 0) > this.round.elapsed ? HABIT.sweaterSlow : 1)
        * (player.carrying === 'thermostat' && !this.finale?.alone ? REDROOM.carrySlow : 1);
      const from = player.pose;
      // M-102: he is being brought up, behind a dark screen.
      if (this.climb?.walk?.fetched.has(player) || this.climb?.walk?.leads?.who === player) { player.pose = { ...from, yaw }; continue; }
      player.pose = { ...move(from, x * step, z * step, lanes(this.closed, way, player.character)), yaw };
      if (this.pair && !this.adverts!.past(from, player.pose, this.pair)) player.pose = { ...from, yaw };
      player.moved = Math.hypot(player.pose.x - from.x, player.pose.z - from.z);
      player.outward = player.pose.z - from.z;
      // M-072: a step away from the nail: no more blows are heard either.
      if (player.act?.do === 'hammer' && player.moved > .01) player.act = undefined;
      // Running (the joystick pushed far) is heard: Sebi walks toward it from act 2 on.
      if (Math.hypot(x, z) > RUN.threshold && Math.hypot(player.pose.x - from.x, player.pose.z - from.z) > step / 4) {
        this.noises.push({ kind: 'run', x: player.pose.x, z: player.pose.z });
      }
    }
    // A light that went off is no bait any more.
    for (const room of this.bait.keys()) if (this.dark.includes(room)) this.bait.delete(room);
    const windows = this.windows;
    this.itemsTick();
    this.accompany();
    this.climbing();
    this.ending();
    this.visiting();
    const locked = this.locked;
    // M-055: back on their phone in there.
    if (this.lockup?.shut) for (const s of this.living()) if (roomAt(s.pose) === LOCKUP.room && !inRed(s.pose)) this.lockup.join(s.character!);
    // M-096.
    if (this.sebi && !this.finale) this.visit.tick(this.round.elapsed, this.round.act, this.sebi);
    if (this.visit.sent) for (const s of this.sessions.values()) if (s.seat?.pc && PCS[s.seat.id] === 'andrei') s.seat.pc = false;
    // M-052: he does not come up before the door of 23 is open.
    if (!this.atLift && (!this.climb?.walk || this.climb.walk.comes)) this.sebi?.tick({ round: this.round, closed: this.closed, locked, dark: this.dark, windows, burned: this.burned, noises: this.noises,
      ...this.search(), solo: this.solo, chat: this.chatter.speakers, tense: this.scares.brewing || !this.moments.free(this.round.elapsed, PARTING.apartTicks), mercy: this.mercy, lockIn: (who) => this.lockIn(who), struggle: (who) => this.struggle(who), rise: (who) => this.riseFor(who), unbar: (room) => this.items.unlock(room), lures: this.lures(), fix: (lure) => this.fix(lure),
      // (M-197: whoever hides with the thermostat he still has to look for.)
      players: this.players().filter((p) => (!p.hidden || !!this.finale && this.finale.phase !== 'rush' && p.carrying === 'thermostat') && !p.ghost && p.held !== 'granny'), chained: this.items.chain?.door, found: (spot) => this.found(spot),
      hiding: (character) => [...this.sessions.values()].find((s) => s.character === character)?.hidden,
      hush: this.round.act === 3 && !this.climb && (!!this.redInside() || this.told) || !!this.fits,
      red: { thermostat: this.red.thermostat, occupied: this.redOccupied(),
        rip: () => {
          this.red.thermostat = 'sebi';
          // M-026: wherever it hung (or was being moved to), off the wall it comes; it goes back up on his wall.
          this.stat = { ...this.stat, room: 'sebi', carried: false, tape: 0, last: this.stat.room };
        }, place: () => { this.red.thermostat = 'ice'; } },
      heat: this.heatControls(), finale: this.finaleWorld() });
    if (this.inPieces()) return;
    this.fridgeAndDoor();
    this.swing();
    this.noises = [];
    this.changes();
    // After the reset: the creak of a forced red door is heard on his next tick.
    this.leaving(held.character);
    this.breath();
    this.resting();
    this.waited = this.coldIn ? this.waited + 1 : 0;
    this.early.tick({ act: this.round.act, open: this.open.length, thermostat: this.stat, stopped: this.rhythm.off && this.rhythm.waits('redDoor') });
    const released = this.sebi?.takeReleased() ?? [];
    for (const character of this.sebi?.takeCaught() ?? []) {
      this.catches.set(character, (this.catches.get(character) ?? 0) + 1);
      // M-067: his face there, or he himself: not his attack over it.
      // (M-128: nor over the one that leads to the struggle.)
      if (this.round.act === 3 && this.sebi?.dooming === character) this.scares.taken(this.round.elapsed);
      else if (this.round.act === 3 && this.scares.caught(character, released.some((r) => r.character === character && r.outcome === 'ghost'), this.stage())) {
        this.sebi?.spareStrike();
        released.push(...this.sebi?.takeReleased() ?? []);
      }
    }
    // (M-201: and as the door shuts behind him: who hid only as he went is still in there.)
    const off = !!this.sebi?.offstage, shut = off && !this.wasOff;
    this.wasOff = off;
    if ((this.sebi?.takeParted() || shut) && this.round.act === 3) this.parted();
    if (this.sebi && this.ejects) {
      const stage = this.stage();
      // M-112: the house's own event first; one thing at a time, and a minute between two.
      const { now } = stage;
      for (const last of [this.scares.clock.at(-1), this.scares.falses.at(-1)]) if (last) this.moments.note(last.tick, 'by' in last && last.by === 'flip' ? 'flip' : 'scare');
      if (this.shades.on) this.moments.note(now, 'shade');
      this.house.tick({ now, act: stage.act, temperature: this.round.temperature, flipTick: stage.flipTick, dark: this.dark, closed: this.closed, eyes: stage.phones.filter((p) => !inRed(p)).map((p) => ({ ...p, pitch: [...this.sessions.values()].find((s) => s.character === p.who)?.input?.pitch })),
        home: this.climb?.floor === HOME || this.stairs && this.red.thermostat === 'hung',
        // Its moment is fixed: no minute's wait after what floor 23 did.
        // M-180: not in the story any more: he would hang there seconds after he was under them on the stairs.
        back: false,
        calm: stage.calm && (!this.climb || this.climb.floor === HOME) && (this.house.on(now) || !this.shades.on && !this.scares.quiet(now) && (this.moments.free(now) || this.moments.by === 'flip')), turned: !this.moments.free(now), out: !!stage.out, sebi: stage.sebi });
      if (this.house.went === now) this.moments.note(now, 'house');
      if (this.house.view()?.crawl?.out === now) this.sebi.delay(FLED_TICKS);
      const quiet = { ...stage, calm: stage.calm && !this.house.on(now) };
      this.shades.tick({ ...quiet, spaced: this.moments.free(now) }, this.scares);
      this.scares.tick(this.shades.on ? { ...quiet, calm: false } : quiet);
      this.tears();
      this.haunting(quiet);
    }
    for (const last of [this.scares.clock.at(-1), this.scares.falses.at(-1)]) if (last) this.moments.note(last.tick, 'scare');
    this.errands();
    if (!this.finale) { this.votes(); this.steps(); this.fitting(); this.keeping(); this.echoing(); }
    // M-131's red door and the running rat both wait in the hall from 13 °C: the large scene goes first. The first knock comes last, it holds the animals.
    this.vermin.tick(this.critters());
    const late = this.vermin.late(this.critters());
    if (late) this.sebi?.spare([late], this.round.elapsed + VERMIN.filmTicks + VERMIN.spareTicks);
    if (!this.finale) this.knocking();
    this.reading();
    // M-073: his signs put the PC off too, once: they are in the room behind it.
    const phase = this.sebi?.snapshot().cycle?.phase, warned = phase === 'signs' && this.lastPhase !== 'signs';
    this.lastPhase = phase;
    for (const player of this.sessions.values()) if (player.seat?.pc && (warned || this.watched(player))) player.seat.pc = false;
    for (const { character, outcome, asked } of released) {
      this.act1.breathe(this.round.elapsed);
      const player = [...this.sessions.values()].find((s) => s.character === character);
      // Before 16 °C a lecture costs time and leaves a sweater on you, unless the player asked for it ("Ia-l la vorbă", §8b).
      if (outcome === 'sitcom' && !asked && player) this.dress(player, HABIT.sweaterTicks);
      if (outcome === 'ghost' && player) this.lose(player);
    }
    // M-026: a second catch in the act: the sweater, 20 s, no lecture.
    const capped = this.sebi?.takeSweatered();
    const wrapped = capped && [...this.sessions.values()].find((s) => s.character === capped);
    if (wrapped) { this.dress(wrapped, HABIT.capSweaterTicks); this.act1.breathe(this.round.elapsed); }
    // Everyone is out: the run is lost.
    // Only who plays this round counts: a seat that dropped in the lobby is not a survivor.
    const alive = [...this.sessions.values()].filter((s) => s.character && this.participants.has(s.character) && !s.ghost);
    // M-123: nor is a phone that has gone, once a ghost is the only one left to play.
    if (alive.every((s) => !s.socket && this.round.elapsed - (s.gone ?? Infinity) >= RESERVE_MS / 1000 * HZ) && (!alive.length || [...this.sessions.values()].some((s) => s.ghost && s.socket))) {
      this.round.fail();
      this.phase = this.round.phase;
      for (const player of this.sessions.values()) this.rise(player);
    }
    const captive = this.sebi?.captive();
    const session = captive && [...this.sessions.values()].find((s) => s.character === captive.character);
    if (session && captive) {
      const sebi = this.sebi!.snapshot();
      // Caught with the thermostat: it falls where they stood, for anyone to pick up; out here it goes with them as far as the
      // door of Baia 2 (M-055, lockIn()).
      if (!captive.keeps && (session.carrying !== 'thermostat' || inRed(session.pose) || !['EjectPlayer', 'LockUp'].includes(sebi.state))) this.letFall(session);
      session.pose = { x: captive.x, z: captive.z, yaw: captive.yaw ?? Math.atan2(-(sebi.x - captive.x), -(sebi.z - captive.z)) };
    }
    // Last of all: everybody stands where the screens will show them.
    this.stalk();
    this.slapping();
    this.comedy();
    this.chat();
    if (this.phase === 'lost') this.lastWord();
  }

  /** M-125: Marică's PC comes on by itself, once: apart from everything else that happens, and before the thermostat is torn away. */
  private haunting(stage?: ScareStage) {
    const now = this.round.elapsed, living = this.living(), was = this.haunted.view;
    this.haunted.tick(now, {
      ready: this.round.act === 3 && this.scares.on, ending: !!this.climb, soon: !!this.red.opened, apart: this.moments.free(now, HAUNTED.apartTicks), hunted: !!this.sebi?.hunting,
      busy: !stage?.calm || this.scares.quiet(now) || this.shades.on || this.house.on(now) || this.ballot.busy || living.some((s) => !!s.page?.open || !!s.valve || s.carrying === 'thermostat')
        // M-139: nor over a moment, over the one in the bed getting up, or in the black after it.
        || !!this.moment || !!this.bed?.view().bed?.up || living.some((s) => this.inBlack(s)),
      sitter: living.find((s) => s.seat?.id === PC_SEAT)?.character ?? undefined, // Some may be looking for the thermostat already: they see it too, it is not about them.
      living: living.filter((s) => !inRed(s.pose)).map((s) => ({ character: s.character!, x: s.pose.x, z: s.pose.z })),
    });
    if (was || !this.haunted.view) return;
    this.hushSax();
    this.scares.record('pc', now);
    this.moments.note(now, 'pc');
    for (const s of living) this.offPc(s);
  }

  /** Sebi's sweater slows them, as often as the act lets him (M-089). */
  private dress(player: Session, ticks: number) {
    if ((player.sweaters ?? 0) >= this.level.sweaters) return;
    player.sweaters = (player.sweaters ?? 0) + 1;
    player.sweaterUntil = this.round.elapsed + ticks;
  }

  /** M-085: the players' own voices. Nothing in the round goes by what they say. */
  private chat() {
    const now = this.round.elapsed, sebi = this.sebi, act = this.round.act, frozen = sebi?.frozen();
    if (!sebi || this.phase !== 'playing') return;
    const he = sebi.snapshot();
    // A scare on somebody's own screen: after its sound.
    for (const { who, id } of this.scares.hits.slice(this.startled)) {
      // (M-201: nor a word after he tore them out.)
      if (who && id !== 'caught' && id !== 'hiding') this.chatter.note('scared', now, { who, after: 2 * HZ, wait: 2 * HZ });
    }
    this.startled = this.scares.hits.length;
    this.chatter.tick({
      now, act, temperature: this.round.temperature, heating: this.round.heating, closed: this.closed,
      living: [...this.sessions.values()].filter((s) => s.character && !s.ghost && this.participants.has(s.character)).map((s) => ({
        who: s.character!, x: s.pose.x, z: s.pose.z, yaw: s.pose.yaw, connected: !!s.socket, hidden: !!s.hidden, busy: !!s.page?.open,
        ...(s.character === frozen ? { held: sebi.lecture ? 'lecture' as const : sebi.slapping ? 'slap' as const : 'ear' as const } : {}), ...(he.grab?.who === s.character ? { atOnce: true } : {}) })),
      // (M-201: nor a word from a friend who saw it, for as long as he stands there.)
      ...(he.away || he.flung ? {} : { sebi: { x: he.x, z: he.z, hunting: sebi.hunting, easy: sebi.easy, chasing: sebi.chasing, heading: he.heading } }),
      talking: sebi.talking || !!this.climb?.adita.view(now)?.line,
      quiet: this.vermin.silent(now),
      // M-141: they talk on while a scare builds: a sudden silence would announce it.
      hush: !!he.flung || this.atLift || sebi.staring || sebi.aloft || !!this.climb && standStill(this.climb.lift, now),
    });
    if (this.chatter.cried === now) sebi.cryOut();
  }
  private lastWord() {
    if (this.phase === 'won' || this.phase === 'lost') this.film = createFilmClock(this.phase, this.now, ++this.films);
    this.outro = this.chatter.outro(this.phase === 'won', [...this.sessions.values()].filter((s) => s.character && s.socket && this.participants.has(s.character))
      .map((s) => ({ who: s.character!, ghost: !!s.ghost })));
  }

  /** M-056: the plush animals' tick. */
  private stalk() {
    const c = this.climb, sebi = this.sebi;
    if (!c?.plush) return;
    c.plush.tick({ now: this.round.elapsed, closed: this.closed, swinging: this.swinging.map((s) => s.id).filter((id) => id !== FRIDGE),
      players: [...this.sessions.values()].filter((s) => s.character && !s.ghost && this.participants.has(s.character))
        .map((s) => ({ character: s.character!, x: s.pose.x, z: s.pose.z, yaw: s.pose.yaw, pitch: s.input?.pitch, looks: !!s.socket && !s.hidden, hidden: !!s.hidden })),
      red: this.lantern?.colour === 'red' && !this.lantern.open, lamp: lampFoot(), done: c.done,
      hunted: !!sebi?.about, warned: sebi?.snapshot().sweep === 'warn', leaving: this.gate, solo: this.living().length < 2,
      things: [...this.items.things.filter((thing) => !thing.in), ...this.lantern && !this.lantern.handle.by ? [this.lantern.handle] : []] });
  }

  /** Caught for good. */
  private lose(player: Session, how?: ChaseId) {
    this.lastDeath[player.character!] = how && how in INJURY ? how as Death : this.torn === player.character ? 'struggle' : 'bath2';
    this.torn = undefined;
    this.letFall(player);
    this.rise(player);
    player.ghost = true;
    player.hidden = undefined;
    this.ghosts.push(player.character!);
    this.deaths.fell([player.character!]);
    // A ghost holds nothing: what they carried falls where they were caught, for the others (review M-027).
    this.spill(player);
  }

  // ── M-115a: the ending ─────────────────────────────────────────────────────────────────────────────────────────
  /** It hangs at home again: the door shuts, he is gone, the light is back and the flat heats by itself. */
  private beginEnding() {
    this.shutFront();
    const now = this.round.elapsed;
    this.sebi?.snatch(now);
    this.finale = new Finale(now);
    this.moment = undefined;
    this.red.end = 'low';
    this.ballot = new Ballot();
    // Her visit is over; what it broke stays broken.
    this.visit = Object.assign(new Visit(), { sent: this.visit.sent, over: true });
    this.dark = [];
    // The notebook's last page, by his bed, in the only light they get.
    if (this.notebook.lies('end') && !this.items.pages.some((page) => page.key === 'end')) this.items.lay('end', 'sebiNightstand', true);
    this.deaths.reach(this.mark('home'));
  }

  /** Whom it can be thrown to, and who can still take it from him: on their phone, not hidden, not in his hands or his prison. */
  private hands() {
    const held = this.sebi?.frozen();
    return this.living().filter((s) => s.socket && !s.hidden && s.character !== held && this.lockup?.state(s.character!) !== 'in' && !inRed(s.pose));
  }

  /** Every tick of it, before Sebi's. */
  private ending() {
    const f = this.finale, now = this.round.elapsed;
    if (!f) return;
    if (f.phase === 'rush') {
      if (this.round.temperature < FINALE.rushTo) return;
      f.phase = 'chase';
      f.since = now;
      this.dark = rooms.map((room) => room.id);
      this.bait.clear();
      this.sebi?.finish(this.living().filter((s) => !inRed(s.pose)).map((s) => s.pose));
      this.deaths.reach(this.mark('home'));
      return;
    }
    this.wrestling(f);
    if (this.lastInHis && this.round.temperature >= ROUND.target) this.round.slip();
    // (In the air it is in nobody's hand: as it was, or the goal would change for the throw.)
    if (!f.air) f.stays = this.keptIn;
    const ready = this.round.temperature >= ROUND.target;
    this.red.end = ready ? 'ready' : 'low';
    if (f.air) {
      let to = f.air.who && this.hands().find((s) => s.character === f.air!.who) || undefined;
      // (Gone behind a wall or a shut door meanwhile: it drops where it is.)
      const { x, z } = flying(f.air, now);
      if (to && !clearLine({ x, z }, to.pose, this.closed)) { to = undefined; f.air = { from: f.air.from, to: { x, z }, tick: f.air.tick, ticks: now - f.air.tick }; }
      if (to) f.air.to = { x: to.pose.x, z: to.pose.z };
      if (now >= f.air.tick + f.air.ticks) {
        const { to: at } = f.air;
        f.air = undefined;
        if (to) {
          // His clothes fall out of their arms.
          if (to.carrying === 'clothes') this.clothes.push({ id: ++this.piles, x: to.pose.x, z: to.pose.z, since: now });
          to.carrying = 'thermostat'; this.red.thermostat = 'carried'; }
        else { this.red.thermostat = 'floor'; this.red.at = freeNear(at, this.closed); }
      }
    }
    f.alone = this.living().length < 2;
    const holder = [...this.sessions.values()].find((s) => s.carrying === 'thermostat');
    // While they choose the hammer hangs over it.
    f.next = this.red.thermostat !== 'table' ? undefined : this.moment && !this.moment.end ? now + HZ / 2 : this.sebi?.nextBlow;
    // M-180: at 21 °C it burns, and gets no warmer until something cold is on it.
    const cold = this.rhythm.waits('fridge') && !this.fallen.includes(FRIDGE_DOWN);
    f.burns = cold && this.round.temperature >= TIPS_FROM;
    if (this.fridgeBegins(f)) return;
    // With nobody to throw it to it does not burn.
    if (this.ankleBegins(holder)) return;
    // (Nor while they hold the fridge open with it.)
    if (!this.moment && this.cue?.id !== 'fridge' && f.heat(holder?.hidden ? undefined : holder?.character ?? undefined, this.hands().length > 1)) this.letFall(holder!, freeNear(holder!.pose, this.closed));
  }

  // ── M-128: a chase ─────────────────────────────────────────────────────────
  private mayChase(player: Session, id?: ChaseId) { return !(this.moment || this.stopped || this.climb?.walk && id !== 'stairs' && id !== 'rail' || this.ballot.open || this.sebi?.lecture || player.ghost); }
  /** Begins one, unless something else has the screens. False: not now, ask again. `place`: where in the story they come back to if somebody dies. */
  private chase(id: ChaseId, player: Session, stand?: Stand, place?: Place, times = 0, cast?: readonly Character[], bends?: Readonly<Record<string, string>>) {
    if (!player.character || !this.mayChase(player, id)) return false;
    const nth = this.chased.get(id) ?? 0;
    this.chased.set(id, nth + 1);
    this.rise(player);
    this.back = undefined;
    this.drawing = 0;
    this.hushSax();
    this.moment = new Chase(id, player.character, this.round.elapsed, { stand, cast, bends, nth, returns: this.returns, times, helper: () => this.helper(player) ?? this.friends.help(), unplayed: (who) => this.friends.is(who) });
    this.rhythm.began(id, player.character, this.deaths.count);
    // M-123: whoever dies in it comes back together. A struggle is one catch of one player: the last checkpoint.
    if (place !== undefined) this.deaths.big(this.mark(place));
    this.cue = undefined;
    return true;
  }
  // ── M-184: a scene is played by two. Whoever else is in its room runs out of it as he comes (server/leaving.ts), or in its first moment; who cannot stays, and is not drawn.
  private clearing?: Clearing;
  /** `shuts`: its door falls shut for it: whoever stands in that has to go too, from the hall's side as well. */
  private others(room: RoomId, who?: Character, shuts = false) {
    return [...this.sessions.values()].filter((s) => s.character && s.character !== who && !s.ghost && this.participants.has(s.character) && !this.lockup?.state(s.character) && !this.adverts?.has(s.character) && !this.vermin.holds(s.character)
      && this.sebi?.frozen() !== s.character && !inRed(s.pose) && !onStairs(s.pose) && (roomAt(s.pose) === room || shuts && this.holdsOpen(room, s) || this.clearing?.has(s.character)));
  }
  private send(clearing: Clearing, them: readonly Session[], ground: Ground, he?: Parameters<Clearing['send']>[3], opens?: string) {
    if (clearing.send(them.map((s) => ({ who: s.character!, pose: s.pose })), ground, this.closed, he, opens)) this.closed = this.closed.filter((id) => id !== opens);
    for (const s of them) if (clearing.has(s.character!)) { this.rise(s); s.act = s.valve = undefined; }
  }
  /** Every tick before one, with everybody still free to walk. */
  private clears() {
    if (this.moment) return;
    const { cue, sebi } = this, now = this.round.elapsed;
    if (!cue || !sebi || now - cue.seen > 2) {
      this.clearing = undefined;
      // M-188: its step does not count just now (it has got colder, say): nobody is led to it. The step itself stays open.
      if (cue) cue.met = cue.leads = undefined;
      return;
    }
    // M-188: one with something to hold is for whoever holds it: until then, and once they let go, nobody has to leave.
    if (cue.holds?.length && !this.atHold(cue)) { cue.clears = false; this.clearing = undefined; return; }
    const he = sebi.snapshot(), path = cue.there ? [] : route(he, cue.him), left = path.reduce((sum, q, i) => sum + Math.hypot(q.x - (path[i - 1] ?? he).x, q.z - (path[i - 1] ?? he).z), 0);
    cue.clears ||= !!cue.leads || !sebi.offstage && !cue.there && left < LEAVES.near || this.atHold(cue);
    if (!cue.clears) return;
    const { ground } = cue, clearing = this.clearing ??= new Clearing(), them = this.others(ground.room, cue.who, SHUTS.includes(cue.id)).filter((s) => !s.hidden && !clearing.has(s.character!));
    // (Its own door they open, unless it is chained; the kitchen's shuts the fridge.)
    if (them.length) this.send(clearing, them, ground, { from: { x: he.x, z: he.z }, path, speed: he.speed }, cue.id === 'fridge' || this.items.chain?.door === ground.room ? undefined : ground.room);
    this.walks(clearing.tick(now));
  }
  private walks(poses: ReturnType<Clearing['tick']>) {
    for (const s of this.sessions.values()) { const pose = s.character && poses.get(s.character); if (pose && !s.ghost) s.pose = { ...pose }; }
  }
  /** The scene begins: whoever is still in there. `out`: hidden where it is played. */
  private gather(ground: Ground, out: (s: Session) => boolean = () => false) {
    const it = this.moment;
    if (it?.kind !== 'chase') return;
    const there = this.others(ground.room, it.who);
    for (const s of there) if (s.hidden && out(s)) this.comeOut(s);
    this.clearing = new Clearing();
    this.send(this.clearing, there.filter((s) => !s.hidden), ground);
  }
  /** Every tick of it, by the picture's time. */
  private standBy(it: Chase) {
    const now = this.round.elapsed;
    if (this.clearing) this.walks(this.clearing.tick(onFilm({ tick: now, phase: 'playing', moment: it.view() }, now).tick));
  }
  /** M-198: who can do something for the one he is after: whoever is nearest and has a phone in the hand (shared/friend.ts). */
  private helper(player: Session) {
    const now = this.round.elapsed, far = (s: Session) => Math.hypot(s.pose.x - player.pose.x, s.pose.z - player.pose.z);
    return [...this.sessions.values()].filter((s) => s !== player && s.character && !s.ghost && !s.away && s.socket && s.input && now - (s.lastInput ?? 0) <= CHASE.silent && this.participants.has(s.character) && !this.lockup?.state(s.character) && !this.vermin.holds(s.character) && !this.adverts?.has(s.character))
      .sort((a, b) => far(a) - far(b))[0]?.character ?? undefined;
  }
  /** They stand where the scene has them: put there as the picture cuts to them. */
  private helps(it: Chase) {
    const { friend } = it.view(), at = FRIEND[it.id], s = friend && [...this.sessions.values()].find((one) => one.character === friend);
    if (!s || !at) return;
    if (s.hidden) this.comeOut(s);
    this.rise(s); s.act = s.valve = undefined; s.pose = { ...s.pose, ...at };
    this.climb?.walk?.under.delete(s);
  }
  /** The scene is over: if somebody stands where the friend was put, the friend stands beside them, as near as there is room. */
  private helped(it: Chase) {
    const { friend } = it.view(), at = FRIEND[it.id], s = friend && [...this.sessions.values()].find((one) => one.character === friend);
    if (!s || !at) return;
    const others = this.living().filter((o) => o !== s && o.character !== it.who), free = (p: Point) => others.every((o) => Math.hypot(o.pose.x - p.x, o.pose.z - p.z) >= 2 * RADIUS);
    if (free(at)) return;
    if (this.climb) { s.pose = { ...s.pose, ...this.stops(s, at) }; return; }
    for (const far of [.7, 1.1, 1.5]) for (let k = 0; k < 8; k++) {
      const p = { x: at.x + far * Math.sin(k * Math.PI / 4), z: at.z + far * Math.cos(k * Math.PI / 4) }, there = freeNear(p, this.closed);
      if (Math.hypot(there.x - p.x, there.z - p.z) < .05 && roomAt(there) === roomAt(at) && free(there)) { s.pose = { ...s.pose, x: there.x, z: there.z }; return; }
    }
  }
  /** Every tick of it. */
  private drawing = 0;
  private back?: { his: Session['pose']; theirs: Session['pose'] };
  private chasing(it: Chase) {
    const now = this.round.elapsed, player = [...this.sessions.values()].find((s) => s.character === it.who), acts = it.turn === it.who ? player : [...this.sessions.values()].find((s) => s.character === it.turn);
    // A page that was loaded anew is there once it sends again, and has had a second to draw the flat.
    // M-190: a phone that has said nothing for a moment (the line stands still, a call) or lies hidden or upright is not there either.
    const gone = !acts?.socket || !acts.input, silent = !gone && now - (acts.lastInput ?? 0) > CHASE.silent;
    if (acts && (gone || acts.away)) this.drawing = HZ; else if (silent) this.drawing = Math.max(this.drawing, CHASE.silent); else if (this.drawing) this.drawing--;
    // (M-160: nobody has anything to do in the red door's scene: it waits for no phone.)
    const over = !player || it.tick(now, it.id === 'burst' || !this.drawing, !gone);
    if (player) this.direct(it, player);
    this.standBy(it);
    this.helps(it);
    if (!over) { this.act2Plays(it, player!); this.flightPlays(it, player!); this.roachPlays(it); this.fridgePlays(it); this.burstPlays(it); return; }
    this.moment = this.clearing = undefined;
    this.helped(it);
    this.drawing = 0;
    this.moments.note(now, 'chase');
    this.memories.after(it.view());
    this.rhythm.over(it.id, now, !!player && !!it.dead);
    if (this.back && player) { player.pose = { ...this.back.theirs }; this.sebi?.stand(this.back.his, this.back.theirs); }
    else if (it.id === 'struggle' && player && !it.dead && it.stand) {
      // They have run off, as the picture showed.
      const { sebi, victim } = freed(it.stand, this.closed);
      player.pose = victim;
      this.sebi?.stand(sebi, victim);
    }
    this.back = undefined;
    if (it.id === 'struggle') { this.torn = player && it.dead ? it.who : undefined; this.sebi?.struggled(!player || !it.dead); }
    else if (act2(it)) this.act2Ends(it, player);
    else if (act4(it)) this.flightEnds(it, player);
    else if (railChase(it)) this.railEnds(it, player);
    else if (act5(it)) this.ankleEnds(it, player);
    else if (roachChase(it)) this.roachEnds(it, player);
    else if (atFridge(it)) this.fridgeEnds(it, player);
    else if (it.id === 'burst') this.snatch(it.who, it.cast);
    else if (player && it.dead) this.lose(player, it.id);
    else if (player && this.staging) this.sebi?.played(this.players().find((p) => p.character === it.who)!, !!it.end?.won);
    if (this.staging) {
      // (Whoever left the room in the middle of it does not leave its tap running.)
      for (const turn of this.staging.stage.turns ?? []) if (turn.what === 'water') this.water.delete(turn.id);
      const { finds } = this.staging.stage;
      // (Not in the picture after the film: the room is still dark on the cameras for a moment.)
      if (finds && it.end && !it.end.won) this.finds = { id: finds, at: now + FINDS };
      this.sebi?.relayout(this.closed);
      // A leaf that was pushing them aside before it looks anew from where they stand now.
      if (player) for (const swing of this.swinging) swing.to.delete(player);
    }
    this.staging = undefined;
    // M-180: a minute in which he hunts nobody, and after 16 °C he goes. (In the ending he is after the thermostat all along.)
    if (it.id !== 'struggle' && it.id !== 'burst' && !this.finale) { this.sebi?.spare(CHARACTERS, now + RHYTHM.quietTicks); if (this.round.act === 3 && (!this.climb || it.id === 'bookcase')) { if (this.keeps) this.keeping(); else this.sebi?.goes(); } }
    // (A struggle has no entry of its own: whoever is in the red room keeps theirs.)
    if (it.id !== 'struggle') this.deaths.over();
    // M-197: the next throw follows on this one, in the same tick.
    if (it.id === 'pass') this.passOver(it);
  }
  /** M-130: a chase with a place of its own: both are put on their marks, behind the cut to its picture. */
  private staged(id: ChaseId, player: Session, stage: Stage) {
    const { x, z } = stage.marks[stage.start.you];
    if (!this.chase(id, player, { x, z, yaw: 0, room: stage.room, side: 1, far: 0 })) return false;
    this.staging = new Staging(stage, this.closed);
    this.reeled = undefined;
    this.direct(this.moment as Chase, player);
    this.gather(groundOfStage(id, stage, this.closed));
    return true;
  }
  /** Every tick of it: where they are now, and what he says. */
  private reeled?: { part: string; t: number };
  private direct(it: Chase, player: Session) {
    if (!this.staging) return;
    // (By the picture's time: in slow motion their ways, the leaves and what he says are slow too.)
    const now = this.round.elapsed, film = onFilm({ tick: now, phase: 'playing', moment: it.view() }, now), view = film.state.moment as ChaseView, t = film.tick - view.at, { opens } = this.staging.stage;
    const was = this.reeled?.part === view.part ? this.reeled.t : -Infinity, comes = (at: number) => t >= at - 1e-6 && was < at - 1e-6;
    this.reeled = { part: view.part, t };
    if (opens && view.part === opens.part && t >= opens.at && this.closed.includes(opens.door)) {
      this.staging.closed = this.closed = this.closed.filter((id) => id !== opens.door);
      // The scene has them on marks clear of its leaf: nobody is pushed aside by it afterwards.
      this.shutBefore = this.shutBefore?.filter((id) => id !== opens.door);
    }
    for (const turn of this.staging.stage.turns ?? []) if (view.part === turn.part && comes(turn.at) && !view.waits) {
      if (turn.what === 'water') { if (turn.on) this.water.set(turn.id, now); else this.water.delete(turn.id); }
      else if (turn.what === 'door') { this.staging.closed = this.closed = turn.on ? this.closed.filter((id) => id !== turn.id) : [...new Set([...this.closed, turn.id])]; if (turn.on) this.shutBefore = this.shutBefore?.filter((id) => id !== turn.id); }
      else this.dark = turn.on ? this.dark.filter((id) => id !== turn.id) : [...new Set([...this.dark, turn.id])];
    }
    this.staging.tick(view, film.tick);
    const { poses: { sebi, you }, eye, chose } = this.staging;
    if (it.stand && (it.stand.eye !== eye || it.stand.chose !== chose)) it.stand = { ...it.stand, eye, ...(chose ? { chose } : {}) };
    player.pose = { ...you };
    this.litter.tick(view, film.tick, sebi, you, this.closed);
    this.sebi?.play(now, sebi, linesAt(view, comes, !wet(roomAt(you), [...this.water.keys()])));
  }
  /** Where the next of them would begin, while the heat waits for it and nobody is in there. */
  private get coldIn() {
    const id = this.nextStep, room = id === 'bill' ? 'living' : id === 'slipper' ? 'kitchen' : id === 'bath' ? 'bath' : id === 'race' ? 'hall' : undefined;
    if (!room || this.round.act > 2) return undefined;
    if (id === 'bill') return this.round.temperature >= RHYTHM.heat.bill!.most - .01 && this.rhythm.quiet(this.round.elapsed) && !this.living().some((s) => this.open.includes(roomAt(s.pose)) && BILL_ROOMS.has(roomAt(s.pose))) ? room : undefined;
    return this.errand?.set && !this.stat.by && !this.stat.at && !this.living().some((s) => id === 'race' ? setsOff(id, s.pose) : roomAt(s.pose) === room) ? room : undefined;
  }
  /** M-130, M-180: the story's first three (somebody at an open radiator; in the kitchen; in the bathroom), while he is about his own business. */
  private comedy() {
    const { act, temperature, elapsed: now } = this.round, { sebi, rhythm } = this;
    // (What waited for one of these three waits no more: the taps are taps again.)
    if (act > 2 && this.cue && FIRST.some((one) => one === this.cue!.id)) this.cue = undefined;
    if (act > 2 || this.phase !== 'playing' || !sebi || !this.ejects || this.climb) return;
    if (this.visit.view) this.moments.note(now, 'visit');
    const id = this.nextStep;
    if (!id || id === 'race' || this.visit.view || sebi.trapped) return;
    // M-191: the kitchen's and the bathroom's once he has been there, and then nothing else holds them up.
    const set = id === 'bill' ? undefined : this.errandFor(id);
    if (id === 'bill' ? temperature < RHYTHM.heat.bill!.from || !rhythm.quiet(now) || this.scares.brewing : !set) return;
    // (On his way to one already he is not asked again.)
    if (id === 'bill' && this.chore) return;
    if (this.cue?.id !== id && !sebi.waits && (!sebi.easy || !sebi.approachable)) return;
    const chain = this.items.chain?.door, living = this.living();
    const able = living.filter((s) => s.socket && !s.hidden && !s.page?.open && (id === 'bill' ? !sebi.spares(s.character!) && !s.carrying : s.carrying !== 'clothes')
      // It is for whoever has it in their hands.
      && (id !== 'bath' || (this.stat.by ? this.stat.by === s.character : !this.stat.at || roomAt(this.stat.at) === 'bath')));
    // (He has let the kitchen cool, or nobody has heated since.)
    const warm = Math.max(temperature, RHYTHM.heat[id]!.from);
    const it = this.cue?.id === id && this.cue.stage && able.some((s) => s.character === this.cue!.who && roomAt(s.pose) === this.cue!.stage!.room) ? { stage: this.cue.stage, who: this.cue.who }
      : this.act1.next({ now, act, temperature: warm, living: living.length, open: this.open, closed: this.closed, barred: chain ? [chain] : [], players: able.map((s) => ({ who: s.character!, at: s.pose })) }, [id]);
    if (!it) {
      this.cueKept(id);
      return;
    }
    const { stage } = it, { room, marks, start } = stage, you = marks[start.you], him = marks[start.sebi];
    // M-191: he comes in behind them while they undo what he did; it begins with the last of it.
    if (id === 'slipper' && !this.undone) { this.cueKept(id); if (!this.cue) this.comes({ ...him, yaw: Math.atan2(him.x - you.x, him.z - you.z) }); return; }
    // The bathroom's door falls shut behind them, once, as soon as nobody stands in it: he waits before it.
    if (id === 'bath' && this.cue?.id !== id && !this.closed.includes(room) && !this.inTheWay(room)) { this.closed = [...this.closed, room]; this.shutBefore?.push(room); }
    const holds = id === 'bath' && !this.stat.by ? ['take:thermostat'] : undefined;
    const player = this.cued(id, able.filter((s) => roomAt(s.pose) === room).sort((a, b) => +(b.character === it.who) - +(a.character === it.who)), { ...him, yaw: Math.atan2(him.x - you.x, him.z - you.z) }, you, holds, stage);
    if (!player || !this.mayChase(player)) return;
    // He comes in: the door is open. In the bathroom's own he stays outside: it is shut, unless somebody stands in it (behind the cut: it swings at nobody).
    if (id !== 'bath') this.closed = this.closed.filter((id) => id !== room);
    else if (!this.closed.includes(room)) { if (this.inTheWay(room, [player])) this.shut(room); else this.closed = [...this.closed, room]; this.shutBefore?.push(room); }
    if (this.staged(id, player, stage)) this.cue = undefined;
  }
  // ── M-191: what he does to the heating before 16 °C. Each of the three scenes of the kitchen, the bathroom and the hall begins where he has just
  // been: he does it on his feet, they come to undo it, and there he is. In between, chores: a radiator now and then.
  private errand?: { id: 'slipper' | 'bath' | 'race'; stop: number; ticks: number; /** All done: it waits for them. */ set?: true };
  private chore?: { room: RoomId; ticks: number };
  /** Since when he has tried to come with the bill. */
  private billSince?: number;
  /** When he last shut a radiator, and when which. */
  private shutAt = 0;
  private readonly shuts = new Map<RoomId, number>();
  private shutsOff(room: RoomId) {
    if (!this.open.includes(room)) return;
    this.open = this.open.filter((r) => r !== room);
    this.openedAt.delete(room);
    this.shutAt = this.round.elapsed;
    this.shuts.set(room, this.round.elapsed);
  }
  /** The scene of the story that comes next before 14 °C. */
  private get nextStep() { return ([...FIRST, 'race'] as const).find((id) => this.rhythm.waits(id) && !(id === 'bill' && this.round.act > 1)); }
  private errandFor(id: StoryChase) { return this.errand?.id === id && this.errand.set; }
  /** The kitchen is as it was before him. */
  private get undone() { return !this.windows.includes('kitchen') && this.open.includes('kitchen'); }
  private get atHome() { return this.mounted && this.stat.room === 'sebi'; }
  /** The one goal before 16 °C: what he has just done, then after a while where; or what is in their hands. */
  private get earlyGoal(): Early {
    if (this.stat.by) return 'back';
    if (this.stat.at) return 'floor';
    const cold = this.coldIn;
    if (cold && this.waited >= RHYTHM.coldTicks) return cold;
    return this.errand?.set && this.rhythm.waits(this.errand.id) ? ({ slipper: 'draught', bath: 'gone', race: 'again' } as const)[this.errand.id] : this.early.step;
  }
  private errandStops(id: 'slipper' | 'bath' | 'race'): { at: Point & { yaw: number }; does: () => void }[] {
    const now = this.round.elapsed, sebi = this.sebi!, facing = (at: Point, to: Point) => ({ x: at.x, z: at.z, yaw: Math.atan2(at.x - to.x, at.z - to.z) });
    const radiator = (room: RoomId) => { const { box: b } = heaters.find((h) => h.room === room)!; return facing(radiatorStand(room), { x: b.x + b.w / 2, z: b.z + b.d / 2 }); };
    const shuts = (room: RoomId) => ({ at: radiator(room), does: () => { if (this.open.includes(room)) sebi.mutters('radiator', now); this.shutsOff(room); } });
    const wall = (room: RoomId) => facing(mountStand(room), mountPoint(room));
    const lifts = { at: wall('sebi'), does: () => { this.stat = { ...this.stat, on: false, tape: 0, carried: true, last: 'sebi' }; sebi.mutters('move', now); } };
    const hangs = (room: RoomId) => ({ at: wall(room), does: () => { this.stat = { room, on: false, tape: 0, carried: false, last: 'sebi', loose: true, shown: now + HEAT.shownTicks }; } });
    if (id === 'slipper') return [
      { at: { ...landmarks.airKitchen }, does: () => { if (!this.windows.includes('kitchen')) this.windows = [...this.windows, 'kitchen']; sebi.mutters('window', now); } },
      shuts('kitchen')];
    if (id === 'race') return [shuts('living'), lifts, hangs('hall')];
    const off = shuts('bath');
    return [lifts, { at: off.at, does: () => {
      off.does();
      for (const tap of taps) if (pieceRoom(tap.box) === 'bath') this.water.delete(tap.id);
      if (!this.dark.includes('bath')) this.dark = [...this.dark, 'bath'];
    } }, hangs('bath')];
  }
  /** Every tick before 16 °C, before the scenes ask for him. */
  private errands() {
    const { round, sebi, rhythm } = this, now = round.elapsed;
    if (!this.told || !sebi || this.phase !== 'playing' || round.act > 2 || this.climb) { this.errand = this.chore = undefined; return; }
    // Whoever brings it home is left alone on the way: caught, they would only start over.
    if (this.stat.by) sebi.spare([this.stat.by], now + 3 * HZ);
    if (this.moment || this.visit.view || sebi.trapped) return;
    const step = this.nextStep, id = step === 'bill' ? undefined : step;
    if (this.errand && this.errand.id !== id) this.errand = undefined;
    // It hangs in his room again and the scene has not been: once more.
    if (this.errand?.set && id !== 'slipper' && this.atHome) this.errand = undefined;
    if (id && !this.errand && round.temperature >= RHYTHM.heat[id]!.from - .01 && rhythm.quiet(now) && (id === 'slipper' || this.atHome)) { this.errand = { id, stop: 0, ticks: 0 }; this.chore = undefined; }
    const { errand } = this;
    if (!errand) { this.chores(now); return; }
    if (errand.set) {
      // Somebody is at it: the scene has him now.
      const room = errand.id === 'slipper' ? 'kitchen' : 'bath';
      if (errand.id === 'race' || this.cue || this.living().some((s) => roomAt(s.pose) === room)) return;
      const near = errand.id === 'slipper' ? [doorSide('kitchen').hall, landmarks.patrol.hall] : [landmarks.ejectDrop, doorSide('living').hall];
      const at = freeNear(near[Math.floor(now / RHYTHM.errand.paceTicks) % 2], this.closed), he = sebi.snapshot();
      this.comes({ x: at.x, z: at.z, yaw: Math.hypot(at.x - he.x, at.z - he.z) > .3 ? Math.atan2(he.x - at.x, he.z - at.z) : he.yaw });
      return;
    }
    const stops = this.errandStops(errand.id), { at, does } = stops[errand.stop];
    if (!this.comes(at)) { errand.ticks = 0; return; }
    if (++errand.ticks < RHYTHM.errand.doTicks) return;
    does();
    errand.ticks = 0;
    if (++errand.stop >= stops.length) errand.set = true;
  }
  /** Now and then he goes and shuts a radiator, a different one each time, so that they have to go round the flat. */
  private chores(now: number) {
    const { chores: C } = RHYTHM, { sebi } = this, living = this.living();
    const at = (room: RoomId) => living.some((s) => Math.hypot(s.pose.x - radiatorStand(room).x, s.pose.z - radiatorStand(room).z) < C.near);
    // With everything on nobody has anything to do, and whoever keeps out of his way is never there for the bill: after a while he makes them some work.
    if (this.nextStep !== 'bill') this.billSince = undefined; else if (this.cue?.id === 'bill') this.billSince ??= now;
    const missed = this.cue?.id === 'bill' && !this.cue.leads && !this.cue.there && now - Math.max(this.shutAt, this.billSince ?? now) >= C.missedTicks;
    if (missed) this.cue = undefined;
    if (this.chore && (this.cue || !this.open.includes(this.chore.room) || at(this.chore.room) || this.open.length <= C.leaves)) this.chore = undefined;
    if (!this.chore) {
      if (this.open.length <= C.leaves || !missed && (this.cue || now - this.shutAt < C.everyTicks * (living.length === 1 ? C.alone : 1) || !sebi!.easy || !sebi!.approachable)) return;
      const room = this.open.filter((r) => !at(r)).sort((a, b) => (this.shuts.get(a) ?? 0) - (this.shuts.get(b) ?? 0))[0];
      if (!room) return;
      this.chore = { room, ticks: 0 };
    }
    const { room } = this.chore, stand = radiatorStand(room), { box: b } = heaters.find((h) => h.room === room)!;
    if (!this.comes({ x: stand.x, z: stand.z, yaw: Math.atan2(stand.x - b.x - b.w / 2, stand.z - b.z - b.d / 2) })) return;
    if (++this.chore.ticks < HEAT.closeTicks) return;
    this.chore = undefined;
    sebi!.mutters('radiator', now);
    this.shutsOff(room);
  }
  /** Off the wall where he hung it, or off the floor, into their hands. */
  private takesDown(player: Session) {
    const { stat } = this;
    if (player.carrying || !stat.loose && !stat.at) return;
    player.carrying = 'thermostat';
    this.did(player, stat.at ? 'floor' : 'use');
    this.stat = { room: stat.room, on: false, tape: 0, carried: false, by: player.character! };
  }
  /** Back on its own wall, and on. */
  private putsBack(player: Session) {
    if (player.carrying !== 'thermostat') return;
    player.carrying = undefined;
    this.stat = freshStat();
    this.worked(player);
  }
  // ── M-182: a scene begins where people are. Its step brings him: he sets off as somebody is about to do it, a hold keeps them there meanwhile, and
  // the picture cuts only once both are in place. Not done, or walked off: nothing is lost, it stays open.
  private cue?: { id: StoryChase; who: Character; him: Point; /** What it is played on; whoever else is in there goes (`clears`). */ ground: Ground; clears?: boolean; since: number; seen: number; holds?: readonly string[]; done?: true; there?: boolean; met?: number; stage?: Stage; /** They walk to the scene's mark, since when. */ leads?: { to: Point; /** Since they last got nearer. */ since: number; least: number }; /** They could not get there once. */ stuck?: true };
  /** The story sets its scenes off itself, and he roams the flat only seldom. */
  private get told() { return this.ejects && this.story.length > 0; }
  private get roams() { return this.told ? { roams: RHYTHM.roams } : {}; }
  /** Nobody is where it begins just now: he goes on there for a while (M-191: he used to turn back at once, and with somebody who went in and out
   *  before him he walked up and down the hall for good). */
  private cueKept(id: StoryChase) {
    if (this.cue?.id !== id) return;
    if (this.round.elapsed - this.cue.seen > RHYTHM.cue.awaitTicks) this.cue = undefined;
    else this.cue.there = this.comes({ yaw: this.sebi!.snapshot().yaw, ...this.cue.him });
  }
  /** Every tick of the step of `id`: `able` could do it, whoever is most at it first; whoever was first has it until they walk off. The one it
   *  begins for, once he is at `him`, they are near `you` and what they have to hold is done. */
  private cued(id: StoryChase, able: readonly Session[], him: Point & { yaw: number }, you: Point, holds?: readonly string[], stage?: Stage, room = roomAt(you)): Session | undefined {
    const now = this.round.elapsed, { cue: C } = RHYTHM;
    let cue = this.cue?.id === id ? this.cue : undefined, doer = cue && able.find((s) => s.character === cue!.who);
    const film = (who: Character) => stage ? groundOfStage(id, stage, this.closed) : id === 'fridge' || id === 'ankle' ? groundOfFilm(id, who) : groundOf(id as StagedChase, who);
    // M-188: whoever holds it first has it, not whoever was in there first.
    const holder = cue && !cue.done && holds?.length && !this.atHold(cue) ? able.find((s) => s.valve && holds.includes(s.valve.on)) : undefined;
    if (cue && holder && holder !== doer) {
      doer = holder;
      Object.assign(cue, { who: holder.character!, ground: film(holder.character!), clears: false, met: undefined, leads: undefined, stuck: undefined });
      this.clearing = undefined;
    }
    if (!doer && cue && now - cue.seen <= C.keepTicks) { cue.there = this.comes(him); return undefined; }
    if (!doer) { doer = able[0]; cue = this.cue = doer && { id, who: doer.character!, him, ground: film(doer.character!), since: now, seen: now, ...(stage ? { stage } : {}) }; }
    if (!doer || !cue) return undefined;
    cue.seen = now;
    cue.holds = cue.done ? undefined : holds;
    cue.there = this.comes(him);
    if (!cue.there || cue.holds?.length || doer.valve || doer.exiting || roomAt(doer.pose) !== room) { cue.met = cue.leads = undefined; return undefined; }
    cue.met ??= now;
    const waited = now - cue.met, far = Math.hypot(doer.pose.x - you.x, doer.pose.z - you.z);
    if (waited < 0) return undefined;
    // M-185: with the thermostat ready they are on their way through the hall to his room: they stop for nothing, so there it begins at once.
    if (!cue.leads && id !== 'ankle' && !(this.errand?.set && this.errand.id === id) && far > C.near * (waited > C.nearTicks ? 2 : 1) && waited <= 2 * C.nearTicks) return undefined;
    // The last steps to where the scene has them they walk by themselves: no jump at the cut.
    // (M-188: out of their seat first.)
    if (!cue.leads) { const sat = !!doer.seat; this.rise(doer); cue.leads = { to: { x: you.x, z: you.z }, since: now, least: far }; if (sat) return undefined; }
    const { leads } = cue;
    if (far < leads.least - .02) { leads.least = far; leads.since = now; }
    const late = now - leads.since > C.leadTicks;
    // (Whoever else is in there has had the word to go, and has gone.)
    const waits = this.clearing?.size || !cue.clears && this.others(cue.ground.room, cue.who, SHUTS.includes(id)).some((s) => !s.hidden);
    if (far < .15) return !waits || late ? doer : undefined;
    if (!late) return undefined;
    // Something is in their way: they have their legs back for a moment, and only if it does not work again either is it a cut.
    // (M-185's last scene: they would walk on into his room with it. A cut at once.)
    if (cue.stuck || id === 'ankle') return doer;
    cue.stuck = true; cue.leads = undefined; cue.met = now + C.leadTicks;
    return undefined;
  }
  /** Whoever it is for is holding what it asks for. */
  private atHold(cue: { who: Character; holds?: readonly string[] }) { const on = this.living().find((s) => s.character === cue.who)?.valve?.on; return !!on && !!cue.holds?.includes(on); }
  /** He goes to `him`. After 16 °C, where no camera shows him, he may be there or in the next room at once if nobody sees it; else on his feet, all of the way. */
  private comes(him: Point & { yaw: number }) {
    const sebi = this.sebi!, he = sebi.snapshot();
    if (this.round.act < 3) return sebi.comesTo(him);
    // M-188: nor where a ghost's camera has him in its picture.
    const filmed = [...this.sessions.values()].some((s) => s.ghost && s.socket) ? (at: Point) => feeds.some((f) => onCamera(f.id, at, 1.3, 1)) : () => false;
    const away = (at: Point) => !this.living().some((s) => s.socket && !inRed(s.pose) && (Math.hypot(s.pose.x - at.x, s.pose.z - at.z) < 1 || sees(s.pose, at, this.closed, [], 14, Math.PI / 3))), unseen = (at: Point) => away(at) && !filmed(at);
    if (!sebi.offstage && (!this.finale || he.lurks || !offCameras(he) || Math.hypot(he.x - him.x, he.z - him.z) < 1.5 || !unseen(he) || !unseen(him))) return sebi.comesTo(him);
    if (away(him) && filmed(him)) {
      // Out of their pictures and in on his feet; behind a door that does not open only in there. Nowhere: then there all the same.
      const room = roomAt(him), shut = this.locked.includes(room) || room === LAMP_DOOR && !!this.lantern && !this.lantern.open, far = (p: Point) => Math.hypot(p.x - him.x, p.z - him.z);
      const spots = rooms.filter((r) => r.id !== RED.door && (!shut || r.id === room)).flatMap((r) => r.areas.flatMap((a) => Array.from({ length: Math.ceil(a.w / .4) * Math.ceil(a.d / .4) }, (_, i) => ({ x: a.x + .2 + i % Math.ceil(a.w / .4) * .4, z: a.z + .2 + Math.floor(i / Math.ceil(a.w / .4)) * .4 })).filter((p) => roomAt(p) === r.id)));
      return sebi.comesTo(him, spots.sort((a, b) => far(a) - far(b)).find((p) => !onStairs(p) && !blocked(p, this.closed) && unseen(p) && route(p, him).length) ?? him);
    }
    const from = unseen(him) ? him : Object.values(landmarks.patrol).filter((at) => roomAt(at) !== RED.door && unseen(at) && route(at, him).length)
      .sort((a, b) => Math.hypot(a.x - him.x, a.z - him.z) - Math.hypot(b.x - him.x, b.z - him.z))[0];
    return from ? sebi.comesTo(him, from) : false;
  }
  private led(s: Session) { return !!this.cue?.leads && this.cue.who === s.character && !this.moment; }
  /** What is a hold now although it is a tap elsewhere. */
  private get heldNow() { return this.cue?.holds ?? []; }
  /** A tick more of such a hold, of `need`: slower, and never quite full, until he is there. */
  private fills(ticks: number, need: number, on: string) {
    const { cue } = this, { slows, pace } = RHYTHM.cue, full = ticks / need;
    if ((on === 'fit' && this.caseFirst ? cue?.id === 'bookcase' && cue.there : !cue || cue.there) || full < slows) return ticks + 1;
    return Math.min(ticks + pace, need * .95);
  }
  // ── M-169: chase 11, the kitchen and the fridge (shared/act5/fridge) ───────────────────────────────────────
  /** No warmer than this for now, whoever holds it. */
  private get burning() { return !!this.finale?.burns && this.round.temperature >= TIPS_FROM; }
  /** The last scene begins as they bring it through the hall: while it is in his room it does not get to 23 °C, or they would be at the wall already. */
  private get keptIn() { return this.lastInHis && this.round.temperature + this.round.progress >= ROUND.target - .1 - 1e-6; }
  /** It is in his room and that scene is still to come. */
  private get lastInHis() {
    if (!this.finale || !this.rhythm.waits('ankle')) return false;
    const at = [...this.sessions.values()].find((s) => s.carrying === 'thermostat')?.pose ?? this.red.at;
    return !!at && roomAt(at) === 'sebi';
  }
  /** In the ending, once it burns: whoever has it in their hands opens the fridge. Not while it is under his hammer. */
  private fridgeBegins(f: Finale) {
    if (!f.burns || this.red.thermostat === 'table' || !this.sebi?.afoot || this.sebi.frozen()) { this.cueKept('fridge'); return false; }
    const at = FRIDGE_PLACES.you;
    const able = this.living().filter((s) => s.socket && !s.hidden && s.carrying === 'thermostat' && roomAt(s.pose) === 'kitchen');
    if (!able.length) { this.cueKept('fridge'); return false; }
    this.items.unlock(FRIDGE_DOOR);
    const doer = this.cued('fridge', able, FRIDGE_PLACES.him, at, this.items.open.has(FRIDGE) ? undefined : ['open:' + FRIDGE]);
    if (!doer || !this.toFridge(doer)) return false;
    this.cue = undefined;
    return true;
  }
  // ── M-197: the finale, thermostat in hand (shared/last) ─────────────────────
  /** Who has had it in this run of throws; `whole`: it goes on to the kitchen. */
  private passing?: { had: Character[]; whole: boolean };
  /** Whom it can be thrown to, nearest first. */
  private able(player: Session) {
    const far = (s: Session) => Math.hypot(s.pose.x - player.pose.x, s.pose.z - player.pose.z);
    return this.hands().filter((s) => s !== player && !s.away && !this.lockup?.state(s.character!) && !this.vermin.holds(s.character!) && !this.adverts?.has(s.character!)).sort((a, b) => far(a) - far(b));
  }
  /** He has caught up with whoever has it: a scene, and whoever is there has a part in it. False: not now. */
  private reached(who: Character) {
    const player = this.living().find((s) => s.character === who), f = this.finale;
    if (!player || !f || player.carrying !== 'thermostat' || !this.sebi || !this.mayChase(player)) return false;
    const friends = this.able(player);
    this.passing = { had: [who], whole: f.burns };
    return this.passes(player, friends.length > 1 ? 'run' : friends.length ? 'duo' : 'slip', friends.slice(0, 2));
  }
  /** One throw: from `player`, beginning with `part`. */
  private passes(player: Session, part: string, others: readonly Session[]) {
    if (!this.chase('pass', player, undefined, undefined, 0, [player, ...others].map((s) => s.character!), { run: part })) { this.passing = undefined; return false; }
    this.cue = undefined;
    // (All of them in the hall, clear of each other: that is where it is played.)
    [player, ...others].forEach((s, n) => { this.rise(s); this.readied(s); const [x, z] = AFTER.left.cast[n]; s.pose = { ...s.pose, ...freeNear({ x, z }, this.closed) }; });
    this.sebi!.stand({ ...freeNear({ x: AFTER.left.sebi[0], z: AFTER.left.sebi[1] }, this.closed), yaw: Math.PI / 2 }, player.pose);
    return true;
  }
  private passOver(it: Chase) {
    const { passing, sebi, red } = this, now = this.round.elapsed, view = it.view(), ends = passEnds(view), of = (n: number) => [...this.sessions.values()].find((s) => s.character === it.cast?.[n] && !s.ghost), from = of(0);
    this.passing = undefined;
    if (!this.finale || !sebi) return;
    const stands = AFTER[view.part], at = ([x, z]: readonly [number, number]) => freeNear({ x, z }, this.closed);
    // (It fell from a hand whose phone was gone for a moment: in the picture it did not.)
    const mine = from?.carrying === 'thermostat' || red.thermostat === 'floor' || red.thermostat === 'carried';
    const to = typeof ends === 'number' ? of(ends) : undefined, goes = !!to?.socket && mine;
    if (mine) {
      for (const s of this.sessions.values()) if (s.carrying === 'thermostat') s.carrying = undefined;
      red.at = undefined;
      if (goes) { to.carrying = 'thermostat'; red.thermostat = 'carried'; }
      else if (ends === 'sebi') red.thermostat = 'sebi';
      else { red.thermostat = 'floor'; red.at = at(stands?.cast[view.part === 'left' || view.part === 'right1' ? 1 : view.part.startsWith('slip') ? 0 : 2] ?? [6.5, 5.7]); }
    }
    if (goes && passing?.whole) {
      const had = [...new Set([...passing.had, to.character!])], rest = this.able(to).filter((s) => !had.includes(s.character!));
      if (/^(slip|last)/.test(view.part)) { if (this.toFridge(to, from !== to && from?.socket ? from : this.able(to)[0])) return; }
      else {
        this.passing = { had, whole: true };
        const giver = from?.socket ? from : undefined, first = /^(left|right)$/.test(view.part), far = first ? of(view.part === 'left' ? 2 : 1) : undefined, begun = of(1);
        if (giver && first && far && rest.includes(far)) { if (this.passes(to, view.part === 'left' ? 'mid' : 'mid2', [giver, far])) return; }
        // The last of them: in the kitchen's door; of three, the first one, who is there by now.
        else if (giver && view.part.startsWith('across') && begun) {
          const there = this.able(to), last = rest[0] ?? there.find((s) => s === begun), stays = last !== begun && there.includes(begun) ? [begun] : [];
          if (last && this.passes(to, view.part === 'across' ? 'end' : 'end2', [giver, last, ...stays])) return;
          // (M-206: nobody for the kitchen's door, the first one's phone is gone: the two who are left.)
          if (!last && this.passes(to, 'duo', [giver])) return;
        } else if (giver && !rest.length && view.part.startsWith('right')) { if (this.passes(to, 'pair', [giver])) return; }
        // (Somebody's phone is gone: it begins anew with those who have not had it.)
        else {
          const others = rest.length || !giver ? rest.slice(0, 2) : [giver];
          if (this.passes(to, others.length > 1 ? 'run' : others.length ? 'duo' : 'slip', others)) return;
        }
      }
    }
    // Play goes on from where the picture had them.
    if (stands) {
      it.cast?.forEach((_, n) => { const s = of(n), spot = stands.cast[n]; if (s && spot && !s.hidden) s.pose = { ...s.pose, ...at(spot) }; });
      const holder = to ?? from;
      sebi.stand({ ...at(stands.sebi), yaw: sebi.snapshot().yaw }, holder?.pose ?? { x: 6.5, z: 5.7, yaw: 0 });
    }
    // (He is out of breath: they have a while with it.)
    if (ends !== 'sebi') sebi.robbed(now, ends === 'floor' ? 0 : LAST_REST); else sebi.robbed(now, 0);
  }
  /** They stand at the open fridge, the kitchen's door is shut, he is in the hall. `friend`: comes in behind him for the last of it. False: something else has the screens. */
  toFridge(player: Session, friend: Session | undefined = this.able(player)[0]) {
    // (M-200: nobody can: one of those nobody plays, and the game pushes for them.)
    const other = friend?.character ?? this.friends.finale;
    if (!this.sebi || !this.chase('fridge', player, undefined, 'home', 0, [player.character!, ...other ? [other] : []])) return false;
    this.readied(player);
    if (friend) { this.rise(friend); this.readied(friend); friend.pose = { ...friend.pose, ...freeNear({ x: 6.5, z: 5.3 }, this.closed) }; }
    player.pose = { ...player.pose, ...FRIDGE_PLACES.you };
    player.act = undefined;
    this.sebi.stand({ ...FRIDGE_PLACES.him }, player.pose);
    this.fridge = undefined;
    // (Without a sound: nothing tells what comes. Whoever stands in its opening steps out of it.)
    if (!this.closed.includes(FRIDGE_DOOR)) this.closed = [...this.closed, FRIDGE_DOOR];
    for (const s of this.sessions.values()) if (s !== player && s.character && !s.hidden && blocked(s.pose, this.closed)) Object.assign(s.pose, freeNear(s.pose, this.closed));
    this.items.open.add(FRIDGE);
    this.gather(groundOfFilm('fridge', player.character!));
    return true;
  }
  private fridgePlays(it: Chase) {
    // M-197: his arm is through the kitchen's door: the hole stays.
    if (it.id === 'fridge' && (it.view().part === 'choked' || it.view().part === 'arm' && this.round.elapsed - it.view().at >= 14)) this.falls(holeOf(it.who));
    // M-197: the friend comes in behind him.
    const friend = it.id === 'fridge' && /^(bursts|dives|table|pull|push)$/.test(it.view().part) ? [...this.sessions.values()].find((s) => s.character === it.cast?.[1] && !s.ghost) : undefined;
    if (friend && roomAt(friend.pose) !== 'kitchen') friend.pose = { ...friend.pose, ...freeNear({ x: 9, z: 6.25 }, this.closed) };
    if (it.id === 'fridge' && ['bursts', 'dives', 'found', 'pull', 'takes', 'out'].includes(it.view().part) && (it.view().part !== 'bursts' || this.round.elapsed - it.view().at >= 18)) this.closed = this.closed.filter((id) => id !== FRIDGE_DOOR);
  }
  private fridgeEnds(it: Chase, player: Session | undefined) {
    const now = this.round.elapsed;
    this.items.shutAway(FRIDGE);
    // (It still burns, and the others still need something cold.)
    if (player && it.dead) { this.lose(player, it.id); this.rhythm.again('fridge'); }
    else {
      this.closed = this.closed.filter((id) => id !== FRIDGE_DOOR);
      if (player) player.pose = { ...player.pose, ...freeNear(FRIDGE_PLACES.runs, this.closed), yaw: Math.PI };
      const friend = [...this.sessions.values()].find((s) => s !== player && !!s.character && s.character === it.cast?.[1] && !s.ghost);
      if (friend) friend.pose = { ...friend.pose, ...freeNear({ x: FRIDGE_PLACES.runs.x - .7, z: FRIDGE_PLACES.runs.z + .3 }, this.closed), yaw: Math.PI };
      // Their phone was gone for a moment and it fell from their hand: in the picture they have run off with it.
      const { red } = this;
      if (red.thermostat === 'floor' && red.at && Math.hypot(red.at.x - FRIDGE_PLACES.you.x, red.at.z - FRIDGE_PLACES.you.z) < .6) {
        if (player?.socket && !player.carrying) { player.carrying = 'thermostat'; red.thermostat = 'carried'; red.at = undefined; } else red.at = freeNear(FRIDGE_PLACES.runs, this.closed);
      }
      this.falls(FRIDGE_DOWN);
      this.fridgeLies();
    }
    this.sebi?.leaveBe(it.who, now + ACT2.spareTicks);
    // He has to get out from under it first.
    if (this.finale && !it.dead) { this.sebi?.robbed(now, FINALE.restTicks); this.sebi?.rises(now, { ...FRIDGE_PLACES.lies, ...freeNear(FRIDGE_PLACES.lies, this.closed) }); }
  }
  /** On the floor since: what was in it lies before it, and nobody and nothing is under it. */
  private fridgeLies() {
    if (!this.fallen.includes(FRIDGE_DOWN)) return;
    const { x, z, w, d } = FRIDGE_LIES, under = (at: Point) => distanceTo(at, FRIDGE_LIES) < RADIUS;
    this.items.spill(FRIDGE, (n) => freeNear({ x: x + .3 + n * .3 % w, z: z + d + .35 }, this.closed));
    for (const thing of this.items.things) if (!thing.in && !thing.place && under(thing)) Object.assign(thing, freeNear(thing, this.closed));
    for (const pile of this.clothes) if (under(pile)) Object.assign(pile, freeNear(pile, this.closed));
    if (this.red.thermostat === 'floor' && this.red.at && under(this.red.at)) this.red.at = freeNear(this.red.at, this.closed);
    const gone = crushed(this.closed);
    for (const s of this.sessions.values()) if (s.seat && gone.includes(s.seat.id)) this.rise(s);
    for (const s of this.sessions.values()) if (s.character && !s.hidden && under(s.pose)) Object.assign(s.pose, freeNear(s.pose, this.closed));
    const he = this.sebi?.snapshot();
    if (he && under(he)) this.sebi!.place(freeNear({ x: he.x, z: he.z }, this.closed));
  }
  // ── M-131: act 2's two (server/act2.ts) ────────────────────────────────────
  // ── M-180: the steps of the story that set off a chase (shared/rhythm.ts). A chase goes before everything small, and never waits for people in the way.
  /** Every tick before the ending. */
  private steps() {
    const { round, sebi, rhythm, red } = this, now = round.elapsed;
    if (!sebi || this.climb || this.finale || this.moment || round.act < 2) return;
    const here = this.living().filter((s) => s.socket && !this.lockup?.state(s.character!));
    if (round.act === 2) {
      // (The first three have their own start, `comedy`; the bill is one for act 1 only.)
      rhythm.skip('bill');
      if (FIRST.some((id) => rhythm.waits(id))) return;
      for (const id of ['race', 'redDoor'] as const) {
        if (!rhythm.waits(id)) continue;
        if (id === 'race' ? !this.errandFor('race') : round.temperature < RHYTHM.heat[id]!.from || !rhythm.quiet(now)) return;
        if (id === 'redDoor' && !this.switchedOff(here)) return;
        // Nothing to do for the race but to come by: he stands there already.
        if (id === 'race' && this.cue?.id !== 'race') this.comes(SCENES.race.him);
        const { you, him } = SCENES[id], holds = id === 'redDoor' ? this.stat.on && this.cue?.done ? undefined : ['thermostat:sebi'] : this.stat.by ? undefined : ['take:thermostat'];
        // (M-191: the race is for whoever has it in their hands.)
        const doer = this.cued(id, here.filter((s) => !s.hidden && setsOff(id, s.pose) && (id !== 'race' || s.carrying !== 'clothes' && (this.stat.by ? this.stat.by === s.character : !this.stat.at || roomAt(this.stat.at) === 'hall'))), him, you, holds);
        if (doer && this.stages(id, doer)) {
          this.cue = undefined;
          // It is cold when they come to it, whoever has turned it on since: this one they turn on themselves.
          if (id === 'race') this.shutsOff('living');
        }
        return;
      }
      return;
    }
    if (red.thermostat !== 'ice' || !rhythm.waits('balcony')) return;
    // The key of the red door: in his room, as soon as nobody looks. Whoever comes out of there with it has him behind them.
    if (!red.key) {
      if (red.opened || here.some((s) => roomAt(s.pose) === 'sebi') && rhythm.watched++ < RHYTHM.campTicks) return;
      red.key = { ...KEY_LIES };
      return;
    }
    const holder = here.find((s) => s.character === red.key!.by && !s.hidden && (roomAt(s.pose) === 'hall' || roomAt(s.pose) === 'sebi')), { you, him } = SCENES.balcony;
    if (this.cued('balcony', holder ? [holder] : [], him, you) && this.stages('balcony', holder!)) this.cue = undefined;
  }
  /** Nobody gets into floor 1's bathroom but by that scene. */
  private get caseFirst() { return this.told && !!this.sebi && this.rhythm.waits('bookcase'); }
  /** M-182, floor 1: whoever stands at the bathroom's door with its handle. Nobody has been in there: he can be behind it. */
  private get fits() {
    const { lantern } = this;
    if (!this.climb || this.climb.walk || this.moment || !lantern || lantern.open || !this.rhythm.waits('bookcase') || !lantern.handle.by) return undefined;
    return this.living().find((s) => s.socket && !s.hidden && s.character === lantern.handle.by);
  }
  private fitting() {
    const doer = this.fits;
    // (Out by the front door first, if he is looking for them just then.)
    if (!doer || !this.sebi) { this.cueKept('bookcase'); return; }
    if (!this.sebi.offstage && this.cue?.id !== 'bookcase') { this.sebi.goes(); return; }
    this.cued('bookcase', [doer], SCENES.bookcase.him, SCENES.bookcase.you, ['fit']);
  }
  // ── M-193: from the bookcase to the stairs he is behind the gaming room's door, and nowhere else.
  // (M-197: played again after a death, the bookcase has been, but the bathroom is shut and its handle may lie in that very room: not before it is open.)
  private get keeps() { return this.told && !!this.sebi && this.climb?.floor === 1 && !this.climb.walk && !this.moment && this.rhythm.played('bookcase') && this.rhythm.waits('stairs') && this.lantern?.open !== false; }
  /** The door is shut, he is behind it and nobody is in there with him: it does not open. */
  private get shutIn() { return this.keeps && this.closed.includes(KEPT.room) && roomAt(this.sebi!.snapshot()) === KEPT.room && !this.livingIn(KEPT.room); }
  private livingIn(room: RoomId) { return this.living().some((s) => !inRed(s.pose) && !onStairs(s.pose) && roomAt(s.pose) === room); }
  private keeping() {
    if (!this.keeps) return;
    const { sebi } = this, { room, at, out } = KEPT, back = sebi!.offstage;
    // (On from a checkpoint: nobody has seen anything of this floor yet.)
    const there = sebi!.keepsTo(at, back ? at : undefined);
    if (!this.closed.includes(room) && (back || there) && !this.livingIn(room) && !this.inTheWay(room)) this.closed = [...this.closed, room];
    if (!this.shutIn) return;
    // What they need is not shut in with him.
    const lost = (p: Point) => !inRed(p) && !onStairs(p) && roomAt(p) === room;
    if (this.red.at && lost(this.red.at)) this.red.at = freeNear(out, this.closed);
    for (const thing of this.items.things) if (!thing.in && !thing.place && thing.x !== undefined && lost(thing as Point)) Object.assign(thing, freeNear(out, this.closed), { y: .02 });
  }
  /** Sebi has shut the heating off on his own wall, unseen, and until somebody goes and looks it stays off. */
  private switchedOff(here: readonly Session[]) {
    const { rhythm, stat } = this;
    if (!rhythm.off) {
      // Not while he has it in his hands or somebody stands before it.
      if (stat.carried || !this.sebi!.seizable || here.some((s) => roomAt(s.pose) === 'sebi') && rhythm.watched++ < RHYTHM.campTicks) return false;
      rhythm.off = true;
    }
    if (this.cue?.id === 'redDoor' && this.cue.done) return true;
    if (!stat.carried && !stat.by && !stat.at && (stat.on || stat.room !== 'sebi' || stat.tape)) this.stat = { ...stat, room: 'sebi', on: false, tape: 0 };
    return true;
  }
  /** The red door is locked until its key is there: the key, the balcony. */
  private get sealed() { return !this.red.opened && (this.rhythm.waits('balcony') || !!this.red.key); }
  /** Begins one of those on a stage of its own (shared/act2/stage.ts) for `player`. */
  private stages(id: StagedChase, player: Session, place: Place | undefined = this.round.act === 3 ? 'dark' : undefined) {
    const { sebi } = this, now = this.round.elapsed;
    if (!sebi?.seizable || this.stopped || this.climb?.walk) return false;
    const { you, him } = SCENES[id];
    this.ballot.drop();
    this.items.unlock();
    // (After 16 °C whoever dies in it comes back to before it.)
    if (!this.chase(id, player, undefined, place)) return false;
    sebi.seize(now);
    this.act2.begun(id);
    this.readied(player);
    // (They run on from where they stand: the picture shows them there.)
    if (id !== 'bookcase') player.pose = { ...you };
    sebi.stand(him, player.pose);
    if (id === 'race') this.dark = this.dark.filter((room) => room !== 'living');
    if (id === 'bookcase') this.closed = this.closed.filter((room) => room !== 'gaming');
    // (Who sits in the hiding place the scene goes to is out of it again.)
    this.gather(groundOf(id, player.character!), (s) => !!s.hidden && this.act2.inTheWay(id, s));
    return true;
  }
  /** Out of wherever they were, with free hands. */
  private readied(player: Session) {
    if (player.hidden) this.comeOut(player);
    if (player.carrying === 'clothes') { player.carrying = undefined; this.clothes.push({ id: ++this.piles, x: player.pose.x, z: player.pose.z, since: this.round.elapsed }); }
    player.act = player.valve = undefined;
  }
  /** The key falls where they were; from the balcony or his room's far end into the hall. */
  private dropKey(player: Session) {
    if (this.red.key?.by !== player.character) return;
    const at = roomAt(player.pose) === 'sebi' && player.pose.x < 1 || onStairs(player.pose) ? SCENES.balcony.you : player.pose;
    this.red.key = { ...freeNear({ x: at.x, z: at.z }, this.closed), y: .03 };
  }
  /** Every tick of it: where they are, and what happens to the flat. */
  private act2Plays(it: Chase, player: Session) {
    const view = it.view(), now = this.round.elapsed, sebi = this.sebi;
    if (!sebi || !act2(view)) return;
    // (M-128: in slow motion their way through the room is slow too.)
    const film = onFilm({ tick: now, phase: 'playing', moment: view }, now);
    const { you, him, hides } = this.act2.place(film.state.moment as typeof view, film.tick, player.pose, sebi.snapshot());
    player.pose = you;
    sebi.stand(him, you);
    // They go through the doors as they come to them.
    if (view.id === 'race' && (view.part === 'into' || view.part === 'run' && now - view.at >= 8) || (view.id === 'redDoor' || view.id === 'balcony') && !view.end) this.closed = this.closed.filter((id) => id !== (view.id === 'race' ? 'living' : 'sebi'));
    if (view.id === 'balcony') this.closed = this.closed.filter((id) => id !== BALCONY);
    if (hides && !player.hidden && !view.end) { player.hidden = hides; this.resting(); }
    // M-145: he has them out from under the bed; the door they pulled shut stays shut.
    if (view.id === 'bookcase') {
      if (player.hidden && !hides) player.hidden = undefined;
      if (view.part === 'closed' && !this.closed.includes('gaming')) this.closed = [...this.closed, 'gaming'];
      if (view.part === 'out' && !this.closed.includes(CASE_DOWN)) this.caseFalls(player);
    }
    if (view.id !== 'race') return;
    // As their hands turn it (shared/act2/racing.ts).
    if (view.part === 'round' && now === view.at || view.part === 'turned' && now - view.at === 6) this.act2Turns(view.part, view.who);
    if (view.part === 'kicked' && now === view.at) sebi.tumble(now, him.yaw);
    if (view.part === 'out' && now === view.at) this.shoves(player);
    else if ((view.part === 'kicked' || view.part === 'out') && view.waits) sebi.lies();
  }
  /** The bookcase is down, for good: whoever stood there and what lay there is beside it now. */
  private caseFalls(by: Session) {
    // (On its floor only: at home it stands.)
    if (this.climb && this.climb.floor < HOME) this.closed = [...this.closed, CASE_DOWN]; else this.falls(CASE_DOWN);
    seatVisitors(this.closed);
    const { closed } = this;
    for (const s of this.sessions.values()) if (s !== by && s.character && !this.clearing?.has(s.character) && !s.hidden && !s.ghost && roomAt(s.pose) === 'gaming') Object.assign(s.pose, besideCase(s.pose, closed));
    for (const thing of this.items.things) if (!thing.in && thing.x !== undefined && roomAt(thing as Point) === 'gaming') Object.assign(thing, besideCase(thing as Point, closed));
    for (const pile of this.clothes) if (roomAt(pile) === 'gaming') Object.assign(pile, besideCase(pile, closed));
    if (this.red.at && roomAt(this.red.at) === 'gaming') this.red.at = besideCase(this.red.at, closed);
  }
  // ── M-165: chase 12, held by the ankle (shared/act5) ───────────────────────────────────────────────────────
  /** M-180: in the ending, at 23 °C and on the way to its wall: whoever carries it through the hall. */
  private ankleBegins(holder: Session | undefined) {
    if (!this.rhythm.waits('ankle') || !holder?.socket || this.red.thermostat !== 'carried' || !this.sebi?.afoot || this.sebi.frozen()) return false;
    if (this.red.end !== 'ready') {
      // M-185: a step into his room takes it under 23 °C again (`keptIn`): he keeps his place a moment, or they would
      // go to and fro between the two rooms for ever. Whoever stays in there he fetches.
      if (this.cue?.id === 'ankle' && this.round.elapsed - this.cue.seen <= RHYTHM.cue.keepTicks) this.comes({ ...PLACES.him });
      this.cueKept('ankle');
      return false;
    }
    // He waits in the hall for whoever brings it.
    if (!this.cued('ankle', [holder], { ...PLACES.him }, PLACES.you) || !this.ankle(holder)) return false;
    this.cue = undefined;
    return true;
  }
  /** They run out of the bathroom with him behind. False: something else has the screens. */
  ankle(player: Session) {
    if (!this.sebi || !this.chase('ankle', player)) return false;
    // They come out through its door.
    this.closed = this.closed.filter((id) => id !== 'bath');
    player.pose = { ...player.pose, ...PLACES.you };
    player.act = undefined;
    this.sebi.stand({ ...PLACES.him }, player.pose);
    this.gather(groundOfFilm('ankle', player.character!));
    return true;
  }
  /** Loose, he lies there and lets them go; missed, he has dragged them off. */
  private ankleEnds(it: Chase, player: Session | undefined) {
    const now = this.round.elapsed, f = this.finale, threw = it.view().chose === 0 && player?.carrying === 'thermostat';
    // Thrown, it is on its way along the floor to whoever is nearest to the door; alone, it lies there.
    if (f && player && threw) {
      const from = inHall(CLUTCH.x, CLUTCH.slides), to = this.hands().filter((s) => s !== player && clearLine(from, s.pose, this.closed)).sort((a, b) => Math.hypot(a.pose.x - from.x, a.pose.z - from.z) - Math.hypot(b.pose.x - from.x, b.pose.z - from.z))[0];
      player.carrying = undefined;
      if (to) {
        this.red.thermostat = 'air';
        this.red.at = undefined;
        f.air = { from, to: { x: to.pose.x, z: to.pose.z }, who: to.character!, tick: now, ticks: Math.max(FINALE.leastTicks, Math.ceil(Math.hypot(to.pose.x - from.x, to.pose.z - from.z) / FINALE.flight * HZ)) };
      } else { this.red.thermostat = 'floor'; this.red.at = freeNear(from, this.closed); }
    }
    if (player && it.dead) this.lose(player, it.id);
    else if (player) player.pose = { ...freeNear(inHall(CLUTCH.x, CLUTCH.runs), this.closed), yaw: Math.PI };
    // Their phone never came back: it lies where they would be.
    if (this.red.thermostat === 'carried' && !it.dead && !player?.socket) { this.lay(freeNear(inHall(CLUTCH.x, CLUTCH.runs), this.closed)); if (player) player.carrying = undefined; }
    this.sebi?.leaveBe(it.who, now + ACT2.spareTicks);
    // The heel has thrown him off: the ending's few seconds without him.
    if (f && !it.dead) { this.sebi?.robbed(now); this.sebi?.rises(now, { ...PLACES.lies, ...freeNear(PLACES.lies, this.closed) }); }
  }
  // ── M-166: chase 8, the stairs (shared/act4) ───────────────────────────────────────────────────
  /** From floor 1 to 2, once: the first of them is some steps up, and he comes from below. Whoever dies of it comes back to floor 1, its
   *  way up already free. */
  private flightBegins(living: Session[]) {
    const c = this.climb!, w = c.walk!;
    if (w.way !== 'up' || c.floor !== 1 || w.turned || w.fled || !this.rhythm.waits('stairs')) return false;
    const first = living.reduce((a, b) => b.pose.x > a.pose.x ? b : a, living[0]);
    if (!first || first.pose.x <= WELL.x + FLIGHT_FROM) return false;
    // M-198: he comes from below: of those who are on the steps already he has the last one, and whoever is above can help. (Never somebody who still stands on the landing.)
    const there = living.filter((s) => s.socket && s.input && !s.away && w.under.has(s) && s.pose.x > WELL.x + ON_STEPS), last = there.length ? there.reduce((a, b) => b.pose.x < a.pose.x ? b : a) : first;
    if (!this.flight(last)) return false;
    w.fled = true;
    this.deaths.big({ ...this.mark(1), searched: true });
    return true;
  }
  /** They are on the way up and he comes from below. False: something else has the screens. */
  flight(player: Session) {
    if (!this.sebi || !this.climb || !this.chase('stairs', player)) return false;
    player.pose = { ...player.pose, ...FLIGHT.you };
    player.act = undefined;
    if (this.climb.walk) this.climb.walk.comes = undefined;
    this.sebi.follow(Infinity);
    this.sebi.stand({ ...FLIGHT.him }, player.pose);
    this.climb.adita.hush();
    return true;
  }
  /** Past the half-landing it is the next floor's landing they run to. */
  private flightPlays(it: Chase, player: Session) {
    if (it.id !== 'stairs' || !this.climb?.walk || it.view().part === 'run') return;
    this.turnFloor();
    this.climb.walk.under.delete(player);
  }
  /** Past the landing he lets them go; else he has them. The others come up after them. */
  private flightEnds(it: Chase, player: Session | undefined) {
    const w = this.climb?.walk;
    if (w && player) {
      this.turnFloor();
      if (it.dead) this.lands(player); else player.pose = { ...this.stops(player, FLIGHT.ends), yaw: Math.PI / 2 };
      w.under.delete(player);
      w.first ??= this.round.elapsed;
      // M-193: he lies where he fell; whoever stood there stands beside him.
      if (!it.dead && ['falls', 'tumbles'].includes(it.view().part)) {
        this.climb!.fell = this.round.elapsed;
        for (const { pose } of this.living()) if (pose.x > FELLED.x - FELLED.wide.x && pose.z > FELLED.z - FELLED.wide.z) pose.z = FELLED.z - FELLED.wide.z - RADIUS;
      }
    }
    if (player && it.dead) this.lose(player, it.id);
  }
  // ── M-168: chase 10, the banister (shared/rail) ────────────────────────────────────────────────
  /** From floor 23 down to home, once: whoever carries the thermostat is some steps down. Whoever dies of it comes back to floor 23,
   *  everything there found and the thermostat with them. */
  private railBegins(living: Session[]) {
    const w = this.climb!.walk!, holder = living.find((s) => s.carrying === 'thermostat');
    if (w.way !== 'down' || !this.rhythm.waits('rail') || !holder?.input || !w.under.has(holder) || holder.pose.x <= WELL.x + FLIGHT_FROM) return false;
    // (Before the floor turns to the one at home. M-185: or after it, if the others have gone ahead: they still have the flight before them.)
    const mark = { ...this.mark(TOP), searched: true as const };
    if (!this.rail(holder)) return false;
    this.deaths.big(mark);
    return true;
  }
  /** They come down the last flight to the landing at home. False: something else has the screens. */
  rail(player: Session) {
    if (!this.sebi || !this.climb || !this.chase('rail', player)) return false;
    if (this.climb.walk) { this.turnFloor(); this.climb.walk.under.delete(player); }
    player.pose = { ...player.pose, ...BANISTER.you };
    player.act = undefined;
    this.sebi.stand({ ...BANISTER.him }, player.pose);
    this.climb.adita.hush();
    return true;
  }
  /** Loose, they are on the landing at home and he leaves them alone for a while; else he has them. The others come down after them. */
  private railEnds(it: Chase, player: Session | undefined) {
    const w = this.climb?.walk;
    if (w && player) {
      this.lands(player);
      w.first ??= this.round.elapsed;
    }
    if (player && it.dead) this.lose(player, it.id);
    this.sebi?.spare([it.who], this.round.elapsed + ACT2.spareTicks);
  }
  // ── M-167: chase 9, the tall man made of cockroaches (shared/roachman): floor 3, after the padlock, on the way out ──────────
  /** Every tick of floor 3 until it was: as the first one heads for the front door he comes for whoever had the fewest of these. */
  private roachBegins(living: Session[]) {
    const c = this.climb!, now = this.round.elapsed, sebi = this.sebi;
    if (!this.rhythm.waits('roachman') || c.done === undefined || !(c.puzzle instanceof Lock) || sebi?.frozen()) return;
    const walks = living.filter((s) => s.socket && s.input && !s.valve && !s.exiting && !s.hidden && !s.seat && roomAt(s.pose) === 'hall' && (s.moved ?? 0) > 0);
    // M-185: nobody gets out past him: whoever goes through that door has him, however soon and whichever way they look.
    const past = walks.filter((s) => s.pose.z > ROACH_STARTS.door && (s.outward ?? 0) > 0);
    // The padlock was the last of this floor for Sebi, too.
    if (sebi?.about) { sebi.goes(); if (sebi.snapshot().target) { if (!past.length) return; sebi.withdraws(); } }
    const settled = now >= c.done + ROACH_STARTS.after && this.moments.free(now), out = past.length ? past : settled ? walks.filter((s) => leaves(s.pose)) : [];
    if (past.length) this.ballot.drop();
    // Whoever is nearest to that door.
    const player = out.length ? out.reduce((a, b) => b.pose.z > a.pose.z ? b : a) : undefined;
    if (player && this.roachman(player)) this.readied(player);
  }
  /** They run for the front door, and he piles up before it. False: something else has the screens. */
  roachman(player: Session) {
    if (!this.chase('roachman', player)) return false;
    player.pose = { ...player.pose, ...ROACH_PLACE };
    player.act = undefined;
    // Shut, whatever it was: on the floors it stands open.
    this.frontWas = this.closed.includes(FRONT_OPEN);
    this.front(false);
    this.gather(groundOfFilm('roachman', player.character!));
    return true;
  }
  private frontWas = false;
  private front(open: boolean) { if (this.closed.includes(FRONT_OPEN) !== open) this.closed = open ? [...this.closed, FRONT_OPEN] : this.closed.filter((id) => id !== FRONT_OPEN); }
  /** The front door gives as the last ring closes, and falls shut behind them. */
  private roachPlays(it: Chase) {
    const view = it.view(), t = this.round.elapsed - view.at;
    if (!roachChase(view)) return;
    this.front(view.part === 'shone' && t >= 14 || view.part === 'brush' && t >= ROACH_DOOR.gives || view.part === 'out' && t < ROACH_DOOR.shuts);
  }
  private roachEnds(it: Chase, player: Session | undefined) {
    this.front(this.frontWas);
    if (player && it.dead) { Object.assign(player.pose, freeNear(ROACH_FELL, this.closed)); this.lose(player, it.id); }
    // Out on the landing, where nobody stands yet.
    else if (player && this.climb) {
      player.pose = { ...player.pose, ...this.stops(player, ROACH_ENDS), yaw: Math.PI };
    }
    // He is on the stairs (`roachBegins`) and stays there: no warning of his right after it.
    this.sebi?.spare([it.who], this.round.elapsed + ACT2.spareTicks);
    this.sebi?.delay(Math.max(0, ROACH_STARTS.sebi + SWEEP.warnTicks - this.sebi.due));
  }
  /** The radiator is whose way it was. */
  private act2Turns(part: string, who: Character) {
    if (part === 'round' || part === 'turned') { if (!this.open.includes('living')) { this.open.push('living'); this.openedAt.set('living', this.round.elapsed); } this.openedBy.set('living', who); }
  }
  private act2Ends(it: Chase, player: Session | undefined) {
    const sebi = this.sebi, who = it.who, won = !player || !!it.end?.won, last = it.view().part, hiding = !!player?.hidden;
    if (!sebi) return;
    if (last === 'foundBehind') this.falls(CURTAIN_TORN);
    // (The scene may have ended before its last picture: a phone that has gone.)
    if (last === 'kicked' || last === 'out') { this.shoves(player); this.swept(); }
    // They stay where the last picture has them, beside the boxes they lay behind.
    if (it.id === 'balcony' && player) player.pose = { ...freeNear(player.pose, this.closed), yaw: player.pose.yaw };
    if (won) {
      this.act2Turns(last, who);
      sebi.leaveBe(who, this.round.elapsed + (it.id === 'bookcase' ? ACT3 : ACT2).spareTicks);
      return;
    }
    if (player!.hidden) this.comeOut(player!);
    if (it.dead) { this.lose(player!, it.id); sebi.leaveBe(who, this.round.elapsed); } else sebi.nab(who, hiding);
  }
  /** The coffee table is where the kick has sent it, for good: who stood there stands beside it now. */
  private shoves(by: Session | undefined) {
    if (this.fallen.includes(TABLE_SHOVED)) return;
    this.falls(TABLE_SHOVED);
    seatVisitors(this.closed);
    for (const s of this.sessions.values()) if (s !== by && s.character && !s.hidden && !s.seat && roomAt(s.pose) === 'living') Object.assign(s.pose, freeNear(s.pose, this.closed));
  }
  /** What lay on it is on the rug, where the picture has let it fall (props.ts); what lay where it stands now is beside it. */
  private swept() {
    if (!this.closed.includes(TABLE_SHOVED)) return;
    for (const thing of this.items.things) {
      if (thing.in) continue;
      if (onCoffeeTable(thing)) Object.assign(thing, { x: thing.x + SHOVED.x + SWEPT.aside, z: thing.z + SHOVED.z - SWEPT.far, y: .02, place: undefined });
      if (roomAt(thing) === 'living' && thing.y < .3) Object.assign(thing, freeNear(thing, this.closed));
    }
    for (const pile of this.clothes) if (roomAt(pile) === 'living') Object.assign(pile, freeNear(pile, this.closed));
  }
  /** For the rest of the game. */
  private falls(id: string) {
    if (this.fallen.includes(id)) return;
    this.fallen.push(id);
    this.closed = [...this.closed, id];
    // Whoever is still behind it (a phone that had dropped) is not hidden any more.
    for (const s of this.sessions.values()) if (s.hidden && !covers(s.hidden, this.closed)) this.comeOut(s);
  }
  /** He has somebody who has had their time in Baia 2: they tear loose or it is over. */
  private struggle(who: Character) {
    const player = [...this.sessions.values()].find((s) => s.character === who);
    if (!player || !this.sebi || !this.mayChase(player)) return false;
    const stand = shoulderAt(player.pose, this.closed);
    // M-182: never cut to the next room: he pulls them there first (for so long at most).
    // M-199: nor across the room: it is played where he has them (a bathroom has no floor for it: outside its door).
    const { sebi, victim } = shouldering(stand), away = stand.room !== roomAt(player.pose) || Math.hypot(victim.x - player.pose.x, victim.z - player.pose.z) > REACH;
    if (this.told && away && !this.sebi.pullEnds && this.sebi.pulled < RHYTHM.pullTicks) return freeNear(sebi, this.closed);
    const was = { his: { ...this.sebi.snapshot() }, theirs: { ...player.pose } };
    const times = this.shouldered.get(who) ?? 0;
    if (!this.chase('struggle', player, stand, undefined, times)) return false;
    this.shouldered.set(who, times + 1);
    // What they carry falls where they were caught.
    if (player.carrying === 'thermostat') this.letFall(player);
    player.pose = { ...victim };
    this.sebi.stand(sebi, victim);
    this.gather({ room: stand.room, rooms: [stand.room], ...aroundStand(stand) });
    // Only the picture is in the next room: afterwards they are where he caught them.
    this.back = stand.room === roomAt(was.theirs) && within(was.theirs, stand.room) ? undefined : { his: { x: was.his.x, z: was.his.z, yaw: was.his.yaw }, theirs: was.theirs };
    return true;
  }

  /** TAKE from under his hammer: the moment begins, on every screen. */
  private grapple(player: Session) {
    if (!this.finale || this.moment || this.red.broken) return;
    this.rise(player);
    player.pose = { ...freeNear(GRIP, this.closed), yaw: 0 };
    player.pose.yaw = Math.atan2(player.pose.x - ANVIL.x, player.pose.z - ANVIL.z);
    // Nobody sits on the chair he may go over.
    for (const s of this.sessions.values()) if (s.seat?.id === TOPPLES) this.rise(s);
    this.hushSax();
    this.moment = new Hammer(this.round.elapsed, player.character!, this.finale.kept);
  }

  /** Every tick of it: pushed over, he lets them have it; anything else, and the hammer falls. */
  private wrestling(f: Finale) {
    const m = this.moment, now = this.round.elapsed;
    if (m?.kind !== 'hammer') return;
    const player = [...this.sessions.values()].find((s) => s.character === m.who);
    if (!m.end && (!player?.socket || player.ghost || this.red.thermostat !== 'table')) { this.moment = undefined; return; }
    if (!m.end) this.sebi?.wrestle(now);
    if (m.tick(now)) {
      if (m.end!.won) { f.kept = 0; f.pushed++; f.fell = now; this.chairDown = true; } else {
        f.kept++;
        this.sebi?.wrestle(now, true);
        // Back from the hammer, as far as there is floor.
        player!.pose = { ...player!.pose, ...freeNear({ x: player!.pose.x - STUMBLE, z: player!.pose.z }, this.closed) };
      }
    }
    // He is on the floor: it is picked up from the table.
    if (m.end?.won && this.red.thermostat === 'table' && now >= m.end.tick + FINALE.snatchTicks) {
      // His clothes fall out of their arms.
      if (player!.carrying === 'clothes') this.clothes.push({ id: ++this.piles, x: player!.pose.x, z: player!.pose.z, since: now });
      player!.carrying = 'thermostat';
      this.red.thermostat = 'carried';
      this.red.at = undefined;
      // Their phone went away meanwhile: it lies there for the others.
      if (!player!.socket) this.letFall(player!, freeNear(player!.pose, this.closed));
    }
    if (m.end?.won && now === m.end.tick + FINALE.awayTicks) player!.pose = { ...player!.pose, ...freeNear({ x: player!.pose.x - STUMBLE, z: player!.pose.z }, this.closed) };
    // He lies there as long as the picture does; then he gets up.
    if (m.end?.won) { this.sebi?.wrestle(now); this.sebi?.robbed(undefined, f.rest); }
    // Until here the scene moves it; played again, it lies there from the start.
    if (m.over() && this.chairDown && !this.closed.includes(CHAIR_DOWN)) this.closed = [...this.closed, CHAIR_DOWN];
    // The picture stays on the pieces.
    if (m.over() && f.broke === undefined) this.moment = undefined;
  }

  /** THROW, let go: to whoever is nearest to the middle of their picture, or a few steps on. */
  private toss(player: Session, yaw: number) {
    const f = this.finale;
    if (!f || player.carrying !== 'thermostat' || this.sebi?.frozen() === player.character) return;
    const from = { x: player.pose.x, z: player.pose.z }, now = this.round.elapsed;
    const to = catcher({ ...from, yaw }, this.hands().filter((s) => s !== player).map((s) => ({ ...s.pose, character: s.character! })), this.closed);
    const far = to ? 0 : freeAlong(from, yaw, FINALE.far, this.closed);
    const at = to ? { x: to.x, z: to.z } : { x: from.x - Math.sin(yaw) * far, z: from.z - Math.cos(yaw) * far };
    player.carrying = undefined;
    this.red.thermostat = 'air';
    this.red.at = undefined;
    f.air = { from, to: at, ...(to ? { who: to.character } : {}), tick: now, ticks: Math.max(FINALE.leastTicks, Math.ceil(Math.hypot(at.x - from.x, at.z - from.z) / FINALE.flight * HZ)) };
    this.did(player, 'use');
  }

  /** On its wall at 23 °C: the door falls shut, and once they have held it that is the win. */
  private home(player: Session) {
    player.carrying = undefined;
    this.red.thermostat = 'hung';
    this.stat = { ...this.stat, room: 'sebi', on: true, tape: 0, carried: false };
    this.worked(player);
    this.holdDoor();
  }

  /** What the round has come to; true: it is over. */
  private settled() {
    this.phase = this.round.phase;
    if (this.phase === 'won') {
      this.cleared = true;
      this.sebi?.concede(this.round.elapsed);
    }
    if (this.phase === 'playing') return false;
    for (const player of this.sessions.values()) this.rise(player);
    this.lastWord();
    return true;
  }

  // ── M-115b: the door ──────────────────────────────────────────────────────
  /** Sebi's door falls shut and everybody alive has their back on it, wherever they were. Also where a lost one begins again. */
  private holdDoor(lost = 0) {
    const now = this.round.elapsed;
    // Whoever he has, or had put away, is let go.
    this.sebi?.snatch(now);
    this.ballot.drop();
    this.chatter.hush();
    this.scares.cease(now);
    this.deaths.big(this.mark('home'));
    if (!this.closed.includes(DOOR_ID)) this.closed.push(DOOR_ID);
    this.slam = DOOR_ID;
    this.swinging = this.swinging.filter((it) => it.id !== DOOR_ID);
    // Whoever's phone is gone too: they are drawn, so they have a place.
    const here = [...this.sessions.values()].filter((s) => s.character && !s.ghost && this.participants.has(s.character)), rows = doorRows(CHARACTERS.filter((who) => here.some((s) => s.character === who)));
    for (const { who, x, seated } of rows) {
      const player = here.find((s) => s.character === who)!;
      this.rise(player);
      this.letFall(player);
      player.hidden = undefined;
      player.pose = { ...atDoor(x, seated ? .55 : .2), yaw: doorYaw() };
    }
    this.hushSax();
    this.moment = new Door(rows.map(({ who }) => who), now, lost);
    this.lostDoor = lost;
    this.sebi?.stand({ ...atDoor(0, -.6), yaw: doorYaw() }, atDoor(0, .2) as Point & { yaw: number });
  }
  private lostDoor = 0;
  /** Every tick of it: held, and the flat is theirs; lost, and it falls shut again, a little easier. Nobody dies of it. */
  private holding(door: Door) {
    const now = this.round.elapsed;
    door.tick(now);
    if (!door.over(now)) return;
    this.moment = undefined;
    this.deaths.over();
    if (door.end!.won) this.round.win(); else this.holdDoor(this.lostDoor + 1);
  }

  /** His last blow: the thermostat is in pieces, and the round is lost. */
  private inPieces() {
    const broke = this.finale?.broke;
    if (broke === undefined || this.phase !== 'playing' || this.round.elapsed < broke + FINALE.brokenTicks) return false;
    this.round.smash();
    this.phase = 'lost';
    // It is everybody's end, whoever let him have it.
    this.deaths.fell([...this.sessions.values()].filter((s) => s.character && !s.ghost && this.participants.has(s.character)).map((s) => s.character!));
    for (const player of this.sessions.values()) this.rise(player);
    this.lastWord();
    return true;
  }

  /** What he needs of it. */
  private finaleWorld(): World['finale'] {
    const f = this.finale;
    if (!f || f.phase === 'rush') return undefined;
    const holder = [...this.sessions.values()].find((s) => s.carrying === 'thermostat');
    return {
      since: f.since, at: f.air?.to ?? this.red.at, holder: holder?.character ?? undefined, alone: f.alone,
      hidden: !!holder?.hidden, reach: (who) => {
        const s = [...this.sessions.values()].find((one) => one.character === who);
        // (In his own room it is as it was: there the wall is, and nobody is taken out of it by a cut.)
        // (M-206: out from under his bed first, or they could not walk once they have torn loose.)
        if (s?.hidden && roomAt(s.pose) === 'sebi') { this.comeOut(s); s.slipped = s.checked = undefined; }
        return !!s?.socket && roomAt(s.pose) !== 'sebi' && this.reached(who);
      },
      seize: () => {
        for (const s of this.sessions.values()) if (s.carrying === 'thermostat') s.carrying = undefined;
        f.air = undefined;
        this.red.at = undefined;
        this.red.thermostat = 'sebi';
      },
      lay: () => { this.red.thermostat = 'table'; },
      blow: () => {
        f.blows++;
        if (this.round.temperature > FINALE.breaksAt) this.round.chill();
        else if (!this.red.broken) { this.red.broken = true; f.broke = this.round.elapsed; }
      },
      open: () => { this.closed = this.closed.filter((id) => id !== LOCKUP.room); },
    };
  }

  /** Somebody living is in the red room. */
  private redOccupied() { return [...this.sessions.values()].some((s) => s.character && !s.ghost && inRed(s.pose)); }

  /** Free floor in the hall by the red door, nearest first: for whoever comes out of it or is put out at the flip. */
  private hallSpots() {
    const { x, z } = redPoints.hall;
    return [[0, 0], [0, 1.5], [0, -1.5], [.9, .75], [.9, -.75], [0, 2.3], [0, -2.3], [.9, 2.3], [.9, -2.3]]
      .map(([dx, dz]) => ({ x: x + dx, z: z + dz }))
      .filter((at) => !blocked(at, this.closed) && roomAt(at) === roomAt(redPoints.hall));
  }

  /** M-029 step 3: the living player in the red room, if any (ghosts drift in and out as they like). */
  private redInside(): Character | undefined {
    // The one he holds by the ear is on the way out (his, not theirs): not counted. Nor is a dropped phone: it would
    // lock the door (and the thermostat in the ice) until it came back.
    const held = this.sebi?.frozen();
    return [...this.sessions.values()].find((s) => s.character && s.socket && s.character !== held && !s.ghost && inRed(s.pose))?.character ?? undefined;
  }

  /** M-182: he is still on his way out of the flat: nobody goes in to the bed yet. */
  private get about() { return this.told && this.red.thermostat === 'ice' && !!this.sebi && !this.sebi.offstage; }

  /** The red door and what is behind it. */
  private redUse(player: Session, kind: 'red' | 'ice' | 'take' | 'hang') {
    // M-032: on the floors of the climb it is only a door.
    if (kind === 'red' && (this.climb?.floor || this.finale)) return;
    // One living player at a time: the others find the door shut until they come out (fun pass §2 D, "on your own").
    if (kind === 'red' && this.redInside() && this.redInside() !== player.character) return;
    // M-117: nor while Sebi has a look in there.
    const sebi = kind === 'red' ? this.sebi?.snapshot() : undefined;
    if (sebi && !sebi.away && inRed(sebi)) return;
    // M-182: it is him in the bed behind it: not while he is still on his way out of the flat.
    const about = kind === 'red' && this.about;
    // M-180: locked. It wants its key, and the balcony comes before that turns in it.
    if (kind === 'red' && this.sealed) {
      this.red.tried = true;
      if (this.red.key?.by !== player.character || this.rhythm.waits('balcony')) return;
      if (about) { this.sebi!.goes(); return; }
      this.red.key = undefined;
      this.did(player, 'use');
    }
    if (about) { this.sebi!.goes(); return; }
    if (kind === 'red') {
      // Through the red door: into the copy of Sebi's room, just inside its door.
      player.pose = { ...redPoints.entry, yaw: Math.PI / 2 };
      player.input = undefined;
      this.red.opened = true;
      if (this.red.thermostat === 'ice') {
        this.bed = new Bed(player.character!, this.lastPlace);
        // M-123: whoever dies while somebody is in there shares one entry, from the moment they went in.
        if (!this.climb) this.deaths.big(this.mark('dark'));
      }
      this.lastPlace = this.bed?.place ?? this.lastPlace;
      // M-054: nothing may keep him from it, or them from the way back.
      this.items.unlock();
    }
    if (kind === 'ice') { if (this.bed?.strike() && this.bed.hammer) this.did(player, 'smash'); return; }
    // M-051: on floor 23's wall it holds until the last wrong thing is gone.
    if (kind === 'take' && this.red.thermostat === 'hidden' && (this.climb?.floor !== TOP || this.climb.odd.length)) return;
    if (kind === 'take') {
      // M-115a: out from under the hammer.
      if (this.red.thermostat === 'table') { this.grapple(player); return; }
      player.carrying = 'thermostat';
      this.red.thermostat = 'carried';
      this.red.at = undefined;
    }
    // M-115a: at 23 °C it goes back for good.
    if (kind === 'hang' && this.finale) { if (this.red.end === 'ready' && player.carrying === 'thermostat') {
      // M-180: he has them by the ankle first, out in the hall (`keptIn`).
      if (!this.rhythm.waits('ankle')) this.home(player);
    } return; }
    if (kind === 'hang' && player.carrying === 'thermostat' && (!this.climb || this.climb.floor === HOME)) {
      player.carrying = undefined;
      this.red.thermostat = 'hung';
      // Back on Sebi's wall, switched on and free of tape.
      this.stat = { ...this.stat, room: 'sebi', on: true, tape: 0, carried: false };
      this.worked(player);
      if (this.climb) this.beginEnding();
    }
  }

  /** Out of the red room, to the hall in front of the red door. `creak`: the door was forced (held for three
   *  seconds before the ice broke), and Sebi hears it. */
  private leave(player: Session, creak: boolean) {
    // In front of the door, or beside it when Sebi stands right there (he comes and goes through this spot).
    const sebi = this.sebi?.snapshot();
    const others = [...this.sessions.values()].filter((s) => s !== player && s.character && !s.ghost && !s.hidden).map((s) => s.pose);
    const free = this.hallSpots().find((at) => (!sebi || inRed(sebi) || Math.hypot(sebi.x - at.x, sebi.z - at.z) > 1.2)
      && others.every((o) => Math.hypot(o.x - at.x, o.z - at.z) > .4)) ?? redPoints.hall;
    player.pose = { ...free, yaw: -Math.PI / 2 };
    player.input = undefined;
    player.exiting = undefined;
    if (creak) this.noises.push({ kind: 'creak', loud: true, ...redPoints.hall });
    this.visited();
    if (this.takesIt(player)) this.burst(player);
  }

  /** M-117: the visit to the red room, every tick. It lasts from its door to its door: whoever comes back finds the ice whole again,
   *  the hammer somewhere else and somebody else in the bed. */
  private visiting() {
    if (!this.bed) return;
    const who = this.redInside(), player = who && [...this.sessions.values()].find((s) => s.character === who);
    if (!player) { this.visited(); return; }
    if (this.bed.tick()) this.caughtInRed(player);
  }

  /** The visit is over, however it ended. */
  private visited() {
    if (this.bed) this.deaths.over();
    this.bed = undefined;
  }

  /** M-117: what it costs to be caught by the one in the bed, and the only place that says so: nobody dies, black, and they stand at the
   *  red door again, with the thermostat back in its ice (Xer: a checkpoint, M-123). */
  private caughtInRed(player: Session) {
    if (player.carrying) this.letFall(player);
    this.leave(player, false);
    this.red.caught = { who: player.character!, tick: this.round.elapsed };
  }
  /** In the black after it. */
  private inBlack(player: Session) { return !!this.red.caught && this.red.caught.who === player.character && this.round.elapsed < this.red.caught.tick + REDROOM.blackTicks; }

  /** The thermostat falls there. M-117: in the red room it is back in the ice. */
  private lay(at: Point) {
    // (M-191: before 16 °C it is no matter of the red room's.)
    if (this.round.act < 3) { this.stat = { room: this.stat.room, on: false, tape: 0, carried: false, at: freeNear({ x: at.x, z: at.z }, this.closed) }; return; }
    const cold = inRed(at);
    this.red.thermostat = cold ? 'ice' : 'floor';
    this.red.at = cold ? undefined : { x: at.x, z: at.z };
  }

  // ── M-032: the stairwell ───────────────────────────────────────────────────────────────────────────────────────
  /** M-160, act 3's last step, and the only place that says so (M-180 hangs its order on it): somebody has come out of the red room with the
   *  thermostat. */
  private takesIt(player: Session) { return !!this.stairs && !this.climb && player.carrying === 'thermostat'; }
  /** The door shuts, it is quiet, and he comes through it (shared/reddoor): on every screen, with all who can be there. */
  private burst(player: Session) {
    // M-182: only who is in the hall with them is thrown to its floor; who is in another room stays there and only watches.
    const there = this.living().filter((s) => s === player || roomAt(s.pose) === 'hall' && this.lockup?.state(s.character!) !== 'in'), cast = castOf(player.character!, there.map((s) => s.character!));
    this.sebi?.snatch(this.round.elapsed);
    this.ballot.drop();
    this.chatter.hush();
    this.scares.cease(this.round.elapsed);
    this.noises = [];
    // Something else has the screens: he has it all the same.
    if (!this.chase('burst', player, undefined, undefined, 0, cast)) { this.snatch(player.character!, cast); return; }
    for (const s of this.sessions.values()) {
      if (!s.character || !cast.includes(s.character)) continue;
      s.input = s.valve = s.exiting = s.act = undefined;
      this.rise(s);
      if (s.hidden) this.comeOut(s);
    }
  }
  private burstPlays(it: Chase) {
    if (it.id === 'burst' && second(it.view(), this.round.elapsed) >= FRONT_AT && !this.closed.includes(FRONT_OPEN)) this.closed = [...this.closed, FRONT_OPEN];
  }
  /** M-095: he has it and is gone; the door stays as he left it, the front door is open, and everybody is on the floor where he threw them. */
  private snatch(who: Character, cast: readonly Character[] = [who]) {
    const now = this.round.elapsed;
    this.climb = { floor: 0, since: now, entered: false, adita: new Drunk(), hurried: 0, taken: { tick: now, cast: [...cast] }, search: 0, odd: [] };
    this.climb.adita.move('floor', now);
    this.items.unlock();
    // M-112: when the film is over every drawer of the flat stands open, and the fridge if the door it hits is shut: something has looked for it. Nobody hears it.
    for (const c of containers) if (c.room !== RED.door && c.id !== PADLOCK && (c.style === 'drawer' || c.id === FRIDGE && this.closed.includes(FRIDGE_DOOR) && !this.fallen.includes(FRIDGE_DOWN))) this.items.open.add(c.id);
    this.vanish();
    for (const s of this.sessions.values()) {
      if (!s.character) continue;
      s.input = s.valve = s.exiting = undefined;
      if (!cast.includes(s.character)) continue;
      this.rise(s);
      if (s.hidden) this.comeOut(s);
      Object.assign(s.pose, LIE[cast.indexOf(s.character)]);
      this.did(s, 'lie');
    }
    // M-093: whoever is in Baia 2 is wanted on the stairs like the others: its door flies open.
    if (this.lockup?.shut) this.closed = this.closed.filter((id) => id !== LOCKUP.room);
    this.closed = [...this.closed.filter((id) => id !== FRONT_OPEN), FRONT_OPEN];
    if (!this.closed.includes(RED.door)) this.closed.push(RED.door);
    this.falls(RED_BROKEN);
    this.noises = [];
    this.ballot.drop();
    this.chatter.hush();
    this.scares.cease(now);
    this.sebi?.snatch(now);
    this.sebi?.spare(CHARACTERS, now + SNATCH.truceTicks);
  }
  /** The game stands still: only the scene runs (M-095, M-125: a film on every page; M-128: a chase; M-115b: the door). */
  private get stopped() { return this.snatched || !!this.haunted.view || this.moment?.kind === 'chase' || this.moment?.kind === 'door'; }
  /** M-095: the film, or the dark after it. M-127: or the film of the Santas. */
  private get snatched() { return snatching(this.climb?.taken, this.round.elapsed) || carolOn(this.santas, this.round.elapsed); }

  // ── M-127: the building's door ─────────────────────────────────────────────────────────────────────────────────
  /** USE on it: the film on every screen, for everybody. When it ends they are all where they were (M-188). */
  private carol(player: Session) {
    const now = this.round.elapsed;
    if (this.santas || !downstairs(this.stairsView())) return;
    this.santas = { tick: now, by: player.character!, end: now + SANTAS.filmTicks };
    for (const s of this.sessions.values()) if (s.character && !s.ghost) s.input = s.valve = s.exiting = s.act = undefined;
    // No door still on its way takes them back to where they stood.
    for (const swing of this.swinging) swing.to.clear();
    this.noises = [];
    this.ballot.drop();
    this.chatter.hush();
    this.climb!.adita.hush();
    this.scares.cease(now);
    // M-112: nothing big for a minute after it.
    this.moments.note(this.santas.end, 'film');
  }
  /** The film is over: its saxophone, the only one in the game, goes to whoever opened the door; with a full bag (or gone) it lies on the landing. */
  private horned() {
    if (!this.santas || this.horn || this.snatched) return;
    this.horn = true;
    const s = this.living().find((p) => p.character === this.santas!.by), bag = s && (s.items ??= []);
    if (bag && bag.length < ITEMS.slots) bag.push('saxofon');
    else this.items.put('saxofon', stairPoints.arrive[0], this.round.elapsed, false);
  }
  /** M-192: what the players see of Sebi once the film is over. His own game does not know of it: he catches nobody, and no hunt comes of it. */
  private feasts() {
    if (!this.santas || this.snatched) return;
    const it = this.feast ??= { ...feast(this.santas.end), ...(this.sebi && this.scares.on && this.climb?.floor === 0 && this.sebi.snapshot().away ? {} : { gone: true as const }) };
    feastStep(it, this.round.elapsed, [...this.sessions.values()].filter((s) => s.character && !s.ghost && this.participants.has(s.character) && onStairs(s.pose)).map((s) => s.pose));
  }
  private get feasting() { return this.climb?.floor === 0 && this.feast && !this.feast.gone ? this.feast : undefined; }
  /** Sebi as the pages have him. */
  private get himself() {
    const he = this.sebi?.snapshot(), it = this.feasting;
    // (M-193: down on the half-landing after the KICK.)
    if (he && this.climb?.fell !== undefined) return { ...he, x: FELLED.x, z: FELLED.z, yaw: FELLED.yaw };
    if (!he || !it) return he;
    return { x: it.x, z: it.z, yaw: it.yaw, state: 'Stairs' as const, variant: he.variant, activity: he.activity, target: null, moving: it.runs !== undefined, alerts: he.alerts, speed: it.speed, nextAlert: he.nextAlert, visits: he.visits, seen: he.seen,
      ejections: he.ejections, lectures: he.lectures, cycle: he.cycle, feast: { since: it.since, leg: it.leg, ...(it.runs === undefined ? {} : { runs: it.runs }) } };
  }
  /** A TV: somebody held the key. True when that ended it. */
  skipCarol() {
    if (this.phase !== 'playing' || !carolOn(this.santas, this.round.elapsed)) return false;
    this.santas = { ...this.santas!, end: this.round.elapsed };
    return true;
  }
  /** What lies on the steps lies at `spot`: nobody gets back to it. */
  private offSteps(spot: Point) {
    for (const it of [...this.red.thermostat === 'floor' && this.red.at ? [this.red.at] : [], ...this.items.things.filter((t) => !t.in)]) {
      if (onStairs(it) && it.x > WELL.x - RADIUS) { it.x = spot.x; it.z = spot.z; }
    }
  }

  /** Out of whoever's hands it is in, or off the floor: nobody is told where it went. */
  private vanish() {
    for (const s of this.sessions.values()) if (s.carrying === 'thermostat') s.carrying = undefined;
    this.red.thermostat = 'hidden';
    this.red.at = undefined;
  }

  /** Who the group waits for: everyone in this round who is alive and connected. */
  private living() {
    return [...this.sessions.values()].filter((s) => s.character && s.socket && !s.ghost && this.participants.has(s.character));
  }

  /** The way on is free: all the living are on the landing, and this floor is finished: its hiding place was searched; on floor
   *  23 everything wrong was found (it is on their way down) and one of them has the thermostat. */
  private get gate() {
    const c = this.climb, living = this.living();
    if (!c || c.walk || this.atLift || c.floor === HOME || !living.length || this.sebi?.frozen()) return false;
    // M-102: not past him. M-192: nor before he is up there and out of sight, or the film is over.
    if (this.santas && !c.floor && !this.feast?.gone) return false;
    const he = this.sebi?.snapshot();
    if (he && !he.away && onStairs(he)) return false;
    // M-127: nor while somebody is down at the building's door.
    if (!this.closed.includes(FRONT_OPEN) || !living.every((s) => onStairs(s.pose) && !(c.floor === 0 && isBelow(s.pose)))) return false;
    return c.floor === TOP ? c.hello !== undefined && !c.odd.length && living.some((s) => s.carrying === 'thermostat') : !c.floor || c.done !== undefined;
  }

  /** The stairs as they are for whoever walks on them. */
  private get way() { return this.climb && { floor: this.climb.floor, gate: this.gate, santas: this.santas, walk: this.walkView(), adita: this.climb.adita.view(this.round.elapsed) }; }

  /** M-051: this floor's hiding place is open: the way up is free, whatever becomes of what lies in it. */
  private searched() { this.climb!.done ??= this.round.elapsed; this.earns(); }
  /** M-209: from 16 °C on every finished floor gives its degree, there and then. Reckoned from where they are, so that one played again counts once. */
  private earns() {
    const c = this.climb;
    if (!c) return;
    const finished = c.floor === HOME || c.floor === TOP && c.hello !== undefined && !c.odd.length || c.floor < TOP && c.done !== undefined;
    this.round.earn(ACTS.horror + Math.min(TOP, finished ? c.floor : Math.max(0, c.floor - 1)));
  }

  // ── M-051: floor 23 ────────────────────────────────────────────────────────────────────────────────────────────
  /** Its door slams behind them: whoever is still outside (a ghost, a dropped phone) stands in the hall. */
  private slamTop() {
    this.closed = this.closed.filter((id) => id !== FRONT_OPEN);
    this.climb!.hello = this.round.elapsed;
    this.bringIn();
  }

  /** On the landing, or still in the doorway: the shut door would hold them there, or put them out. */
  private outside(at: Point) { return onStairs(at) || distanceTo(at, frontDoor) < RADIUS + .03; }

  /** Everybody who is not in the flat of floor 23 stands in its hall. */
  private bringIn() {
    const taken: Point[] = [], hall = { x: 8, z: 9.6 };
    for (const s of this.sessions.values()) if (s.character && !this.outside(s.pose) && !s.ghost) taken.push(s.pose);
    for (const s of this.sessions.values()) {
      if (!s.character || !this.outside(s.pose)) continue;
      const spot = [0, .45, .9, 1.35, 1.8].flatMap((dz) => [0, -.45].map((dx) => ({ x: hall.x + dx, z: hall.z - dz })))
        .find((at) => !blocked(at, this.closed) && taken.every((o) => Math.hypot(o.x - at.x, o.z - at.z) >= 2 * RADIUS)) ?? freeNear(hall, this.closed);
      s.pose = { ...spot, yaw: s.pose.yaw };
      if (!s.ghost) taken.push(spot);
    }
    for (const thing of [...this.items.things, ...this.clothes]) if (onStairs(thing)) Object.assign(thing, hall);
  }

  /** USE on something wrong: it breaks. After the last one the door is open again and the thermostat comes off its wall. Sebi
   *  does not come up here (M-053): he is after them on the ground floor. */
  private breaks(player: Session, id: string) {
    const c = this.climb, now = this.round.elapsed;
    if (c?.floor !== TOP || !c.odd.includes(id as Anomaly['id'])) return;
    // M-196: whoever is in there first and finds one at once shuts the door with it: the others are brought in.
    if (c.hello === undefined) { if (c.inside === undefined || this.outside(player.pose)) return; this.slamTop(); }
    c.odd = c.odd.filter((other) => other !== id);
    c.find = { n: (c.find?.n ?? 0) + 1, id, by: player.character!, tick: now };
    c.glow = undefined;
    if (c.odd.length) return;
    this.earns();
    this.closed.push(FRONT_OPEN);
  }

  /** Every tick on floor 23 with its door open for the first time, and then behind it. */
  private last(living: Session[]) {
    const c = this.climb!, now = this.round.elapsed;
    if (c.hello === undefined) {
      c.inside = living.some((s) => !this.outside(s.pose)) ? c.inside ?? now : undefined;
      if (c.inside !== undefined && living.length && (living.every((s) => !this.outside(s.pose)) || now >= c.inside + LAST.waitTicks)) this.slamTop();
      return;
    }
    if (c.glow?.until !== undefined && now >= c.glow.until) c.glow = undefined;
    if (!c.odd.length) return;
    // Shut, nobody is left on the landing, however they came to be there.
    if (living.some((s) => onStairs(s.pose))) this.bringIn();
  }

  /** M-039: a screen has Adiță and his scare ready, or no longer. */
  prepared(socket: string, on: boolean) {
    if (on) this.aware.add(socket);
    else this.aware.delete(socket);
  }

  /** M-061: a screen could not load Sebi's slap. */
  slapless() { if (this.sebi) this.sebi.slapless = true; }

  /** M-114: a TV says where its film is. True when it is news. */
  filmed(tv: string, step: unknown) { return this.film?.step(tv, step) ?? false; }
  /** M-045: the TV's scene after the credits has just scared them. */
  scaredAfter() {
    if (this.phase !== 'won' || this.scares.hits.some(({ id }) => id === 'adita-post')) return;
    this.scares.record('adita-post', this.round.elapsed);
  }
  /** Another floor, all at once, with nobody on the stairs: how the tests get there. */
  arrive(floor: number) {
    this.enter(floor);
    let n = 0;
    for (const s of this.sessions.values()) if (s.character) this.settle(s, n++);
    this.land();
  }
  /** M-184: there, where nobody stands yet. */
  /** On the landing where a scene's last picture leaves them, or the free place there nearest to it. */
  private stops(s: Session, at: Point): Point {
    const others = this.living().filter((o) => o !== s && !this.climb?.walk?.under.has(o)), far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z);
    const spots = [{ x: at.x, z: at.z }, ...stairPoints.arrive].filter((p) => others.every((o) => far(o.pose, p) >= 2 * RADIUS)).sort((a, b) => far(a, at) - far(b, at));
    return spots[0] ?? { x: at.x, z: at.z };
  }
  private lands(s: Session) {
    const spots = this.climb!.floor === TOP ? stairPoints.arriveTop : stairPoints.arrive, others = this.living().filter((o) => o !== s && !this.climb!.walk?.under.has(o));
    this.settle(s, Math.max(0, spots.findIndex((at) => others.every((o) => Math.hypot(o.pose.x - at.x, o.pose.z - at.z) >= 2 * RADIUS))));
  }
  private settle(s: Session, n: number) {
    const spots = this.climb!.floor === TOP ? stairPoints.arriveTop : stairPoints.arrive;
    s.pose = { ...spots[n % spots.length], yaw: 0 };
  }

  // ── M-102: the walk between two floors ─────────────────────────────────────────────────────────────────────────
  /** The first of them is on the steps: the door of the flat shuts behind them all. */
  private setOff() {
    const c = this.climb!, now = this.round.elapsed, kept = this.keeps;
    c.walk = { way: c.floor === TOP ? 'down' : 'up', since: now, turned: false, under: new Set(), fetched: new Map() };
    this.closed = this.closed.filter((id) => id !== FRONT_OPEN);
    let n = this.living().length;
    for (const s of this.sessions.values()) {
      if (!s.character || s.ghost) continue;
      // A phone that dropped inside the flat: they wait on the landing, not behind the shut door.
      // M-127: or at the building's door, half a floor below: not as if they were past the half-landing.
      if (!onStairs(s.pose) || c.floor === 0 && isBelow(s.pose)) this.settle(s, n++);
      c.walk.under.add(s);
      s.valve = s.exiting = undefined;
      // Out of the doorway.
      if (s.pose.x < WELL.x - RADIUS) Object.assign(s.pose, freeNear(s.pose, this.closed));
    }
    // He is not on these stairs until they are up. M-193: or he comes out from behind his door, and through the front door after them.
    if (kept) c.walk.comes = true; else this.sebi?.follow(Infinity);
    this.scares.held = true;
    this.ballot.drop();
  }

  /** Before the half-landing of floor 0 they all came back down: it was no walk. The flat opens again, and so does the flight down to the
   *  building's door (Xer, 2026-12-28: one step up shut it for good, by a wall nobody saw). */
  private turnBack(living: Session[]) {
    const c = this.climb!, w = c.walk!;
    w.off = !c.floor && !w.turned && !!living.length && living.every((s) => w.under.has(s) && s.pose.x < WELL.x - RADIUS + .015) ? (w.off ?? 0) + 1 : 0;
    if (w.off < HZ / 4) return false;
    c.walk = undefined;
    this.front(true);
    this.scares.held = false;
    return true;
  }
  /** What is behind the flat's shut door is the next floor's from now on, and so is the landing up there. */
  private turnFloor() {
    const c = this.climb!, w = c.walk!;
    if (w.turned) return;
    w.turned = true;
    if (w.comes) { w.comes = undefined; this.sebi?.follow(Infinity); }
    w.adita = c.adita.view(this.round.elapsed);
    w.lift = c.lift;
    this.enter(c.floor + 1);
  }
  /** Every tick of it. The flat becomes the next one while its door is shut and nobody is before the new one yet. */
  private walking(living: Session[]) {
    const c = this.climb!, w = c.walk!, now = this.round.elapsed;
    for (const s of living) {
      const near = nearSide(w.way, s.pose);
      if (near === undefined) continue;
      if (near) w.under.add(s); else w.under.delete(s);
    }
    if (w.comes) this.sebi?.keepsTo(KEPT.door);
    if (this.flightBegins(living) || this.railBegins(living)) return;
    const due = this.stairsDue(living);
    if (w.leads && w.leads.who !== due) w.leads = undefined;
    if (w.leads) { this.leadOn(w.leads); return; }
    if (living.some((s) => !w.under.has(s))) this.turnFloor();
    if (this.turnBack(living)) return;
    if (!living.length) return;
    const up = (s: Session) => !w.under.has(s) && s.pose.x < WELL.x - RADIUS + .02;
    if (living.some(up)) w.first ??= now;
    if (living.every(up)) { this.land(); return; }
    const late = now - (w.first === undefined ? w.since + WALK.mostTicks : w.first + WALK.waitTicks);
    if (late < 0) return;
    // M-185: with a scene on these steps still to come nobody is brought past it: whoever it is for walks into it by themselves.
    if (due) { if (!(late < WALK.graceTicks && due.moved && due.pose.x > WELL.x - RADIUS)) w.leads = { who: due, since: now }; return; }
    for (const s of living) {
      if (up(s) || w.fetched.has(s) || late < WALK.graceTicks && s.moved && s.pose.x > WELL.x - RADIUS) continue;
      w.fetched.set(s, now);
    }
    for (const [s, since] of w.fetched) {
      if (now - since < WALK.fadeTicks || up(s)) continue;
      this.turnFloor();
      const spots = c.floor === TOP ? stairPoints.arriveTop : stairPoints.arrive;
      const free = spots.findIndex((at) => living.every((o) => o === s || !up(o) || Math.hypot(o.pose.x - at.x, o.pose.z - at.z) >= 2 * RADIUS));
      this.settle(s, Math.max(0, free));
      w.under.delete(s);
    }
  }

  /** Whose scene on this flight is still to come: the first of them on the way up from floor 1, the thermostat's on the way home. */
  private stairsDue(living: Session[]): Session | undefined {
    const c = this.climb!, w = c.walk!;
    if (w.way === 'up') return c.floor === 1 && !w.turned && !w.fled && this.rhythm.waits('stairs') ? living.reduce<Session | undefined>((a, b) => a && a.pose.x >= b.pose.x ? a : b, undefined) : undefined;
    return this.rhythm.waits('rail') ? living.find((s) => s.carrying === 'thermostat' && w.under.has(s)) : undefined;
  }
  /** A tick of their way there, over the landing and up (or down) the first steps. */
  private leadOn({ who, since }: { who: Session; since: number }) {
    const { pose } = who, up = this.climb!.walk!.way === 'up', lane = { x: WELL.x + FLIGHT_FROM + .1, z: WELL.middle + (up ? -.6 : .6) };
    // (Something stands in the way: not for ever.)
    if (this.round.elapsed - since > LEAD_TICKS) { Object.assign(pose, lane); return; }
    const to = pose.x < WELL.x - .1 && Math.abs(pose.z - lane.z) > .1 ? { x: WELL.x - .35, z: lane.z } : lane, far = Math.hypot(to.x - pose.x, to.z - pose.z), k = Math.min(1, WALK_SPEED / HZ / (far || 1));
    Object.assign(pose, move(pose, (to.x - pose.x) * k, (to.z - pose.z) * k, lanes(this.closed, this.way, who.character)));
  }

  /** All of them are there: this floor begins, and its door opens. Whoever is out of the round, or off their phone, comes with them. */
  private land() {
    const c = this.climb!, now = this.round.elapsed, walked = c.walk, living = this.living();
    if (walked) {
      let n = living.length;
      for (const s of this.sessions.values()) if (s.character && !living.includes(s)) this.settle(s, n++);
      c.walk = undefined;
      // What a phone that dropped let fall on the steps lies up here: nobody gets back to it.
      this.offSteps((c.floor === TOP ? stairPoints.arriveTop : stairPoints.arrive)[0]);
    }
    c.since = now;
    if (c.floor === HOME) this.closed = [...this.closed.filter((id) => id !== FRONT_OPEN), FRONT_OPEN];
    else if (c.floor === 1) this.closed.push(FRONT_OPEN);
    this.freshPlaces();
    if (this.searching) this.sebi?.patrol(c.floor, this.solo, c.floor === 1 && this.santas ? this.santas.end + SANTAS.restTicks - this.round.elapsed : 0, !!walked?.fled);
    else this.sebi?.follow(this.followTicks);
    const theme = floorOf(c.floor)?.id;
    c.puzzle = theme && puzzleOf(theme, now, Math.random, this.handleRoom);
    if (this.lantern) this.handleRoom = this.lantern.handle.room;
    if (theme === 'unicorn') c.plush = new Plushes();
    this.scares.held = this.atLift;
    if (this.atLift) this.ballot.drop();
    if (c.floor === TOP && (!c.lift || c.opened)) this.openTop();
    this.earns();
    this.deaths.reach(this.mark(c.floor));
  }

  private walkView(): WalkView | undefined {
    const w = this.climb?.walk;
    if (!w) return undefined;
    return { way: w.way, since: w.since, ...(w.turned ? { turned: true as const } : {}), under: [...w.under].map((s) => s.character!),
      ...(w.fetched.size ? { fetched: Object.fromEntries([...w.fetched].map(([s, tick]) => [s.character!, tick])) } : {}), ...(w.adita ? { adita: w.adita } : {}), ...(w.lift ? { lift: w.lift } : {}) };
  }

  /** The flat, its things and the landing of `floor`. */
  private enter(floor: number) {
    this.hushSax();
    const c = this.climb!, now = this.round.elapsed;
    if (!c.home) {
      this.items.tvSince = this.items.sebiTv = this.items.fuse = undefined;
      c.home = { closed: this.closed, windows: this.windows, open: this.open, openedAt: [...this.openedAt], openedBy: [...this.openedBy], items: this.items, clothes: this.clothes };
    }
    Object.assign(c, { floor, since: now, entered: false, fell: undefined, taken: undefined, hello: undefined, done: undefined, said: undefined, inside: undefined, find: undefined, glow: undefined,
      search: SEARCH.holdTicks, odd: floor === TOP ? ANOMALIES.map((a) => a.id) : [], puzzle: undefined, mistake: undefined, hurried: 0, plush: undefined, tall: undefined });
    // M-052: once per climb there is something in the lift of the last landing.
    if (floor === TOP && !c.opened && this.aware.size) c.lift = {};
    c.adita.move(floor !== TOP || !c.opened && !c.lift ? placeOn(floor) : c.opened ? undefined : 'inside', now);
    this.water.clear();
    this.bait.clear();
    this.openedAt.clear();
    this.openedBy.clear();
    this.burned = [];
    this.noises = [];
    this.dark = rooms.map((room) => room.id);
    if (floor === HOME) {
      const home = c.home!;
      this.shutBefore = this.slam = undefined;
      Object.assign(this, { closed: home.closed, windows: home.windows, open: home.open, items: home.items, clothes: home.clothes });
      // M-110: from here on only the thermostat they carry heats: a wrench nobody found is not left to be found.
      this.items.things = this.items.things.filter((thing) => thing.kind !== 'cheie' || !thing.in && !thing.place);
      for (const [room] of home.openedAt) this.openedAt.set(room, now);
      for (const [room, by] of home.openedBy) this.openedBy.set(room, by);
    } else {
      // Another flat: every door open but the red one, nothing in it but this floor's item and two small things.
      const theme = floorOf(floor);
      // M-051: up the stairs before he was out of sight with it: it is as gone as ever.
      this.vanish();
      this.closed = [RED.door];
      this.shutBefore = this.slam = undefined;
      this.windows = [];
      this.open = [];
      this.clothes = [];
      this.items = new Items(theme ? this.extras(theme) : []);
      if (theme && this.notebook.lies('floor:' + floor)) this.items.hide(['floor:' + floor], (piece) => piece.id !== PADLOCK && piece.piece !== SEARCHED && piece.id !== SEARCHED
        && !(theme.id === 'unicorn' && piece.room === 'bath') && !(theme.id === 'bunica' && piece.room === 'living'));
      // M-042: Bunica sits in front of her own TV. The flat's stays off: it would call Sebi in there.
      // M-049: and her lamp is on, the only one on the climb.
      if (theme?.id === 'bunica') { this.closed.push(GRANNY.id, GRANNY.set.id); this.lamp(true); }
      if (theme?.id === 'unicorn') this.closed.push('bath');
      if (floor === TOP) this.closed.push(SOFA.id);
    }
    this.tvBy = undefined;
    for (const s of this.sessions.values()) {
      if (!s.character) continue;
      s.hidden = s.seat = s.valve = s.exiting = s.slipped = s.checked = undefined;
    }
  }

  /** M-051: two of the floor's other cupboards and drawers have something in them (M-054: this floor's own two finds); the
   *  rest are empty. */
  private extras({ id: theme, finds }: Floor) {
    const pick = <T>(list: T[]) => list.splice(Math.floor(Math.random() * list.length), 1)[0];
    const places = containers.filter((c) => c.room !== RED.door && c.id !== PADLOCK && c.piece !== SEARCHED && !(theme === 'unicorn' && c.room === 'bath')).map((c) => c.id);
    // M-056: something to go into Sebi's room for: one of floor 1's two is always in there.
    const sebis = theme === 'unicorn' ? places.filter((id) => id === 'sebiDresser' || id === 'sebiNightstand') : [], first = sebis.length ? pick(sebis) : undefined;
    if (first) places.splice(places.indexOf(first), 1);
    const lucky = Math.floor(Math.random() * finds.length);
    return finds.map((kind, i): [ItemKind, string] => [kind, first && i === lucky ? first : pick(places)]);
  }

  // ── M-052: Adiță in the lift before floor 23 ───────────────────────────────────────────────────────────────────
  private get followTicks() { return this.solo ? STAIRS.followSoloTicks : STAIRS.followTicks; }
  /** M-053: Sebi searches this floor now and then. */
  private get searching() { const floor = this.climb?.floor ?? 0; return floor > 0 && floor < TOP; }
  /** Bunica is up, or holds her door: her room is hers alone. */
  private get hers() { const p = this.climb?.puzzle; return p instanceof Adverts && (p.up || p.bolted); }
  /** What he needs to know for it. */
  private search() {
    const living = this.living();
    if (!this.searching) return this.sebi?.visiting ? { about: living.map((s) => s.pose) } : {};
    return { about: living.map((s) => s.pose), barred: this.hers ? ['living' as RoomId] : [], still: living.every((s) => onStairs(s.pose)) || this.hers || this.climb!.fell !== undefined };
  }
  /** They stand before the shut door of 23: something is in the lift, or he is on his way to the sofa. */
  private get atLift() { return !!this.climb?.lift && !this.climb.opened; }

  /** The lift's button. Whoever is first; anybody after them changes nothing. */
  private press() {
    const lift = this.climb?.lift;
    if (!lift || !this.atLift || lift.from !== undefined) return;
    this.climb!.lift = { from: this.round.elapsed };
    this.climb!.adita.move(undefined, this.round.elapsed);
  }

  /** The door of 23 opens: the one place that does it, once per climb. Sebi stays away while they look for what is wrong
   *  (M-051). */
  private openTop() {
    const c = this.climb;
    if (!c || c.floor !== TOP || c.opened && c.lift) return;
    c.opened = true;
    if (c.lift) c.lift = { ...c.lift, open: true };
    this.closed.push(FRONT_OPEN);
    this.scares.held = false;
    this.sebi?.follow(Infinity);
  }

  /** Every tick on the shut landing. It goes by its ticks alone: whoever leaves, drops out or presses nothing. */
  private lifting(living: Session[]) {
    const c = this.climb!, now = this.round.elapsed;
    if (c.lift!.from === undefined && now - c.since >= LIFT.alone * HZ) this.press();
    const from = c.lift!.from;
    if (from === undefined) return;
    const at = (seconds: number) => now === from + Math.round(seconds * HZ);
    const hit = hitAt({ noScares: !this.scares.on });
    if (hit !== undefined && at(hit) && this.scares.mayHit('adita')) this.scares.record('adita', now);
    if (at(LIFT.aside)) { this.closed.push(SLEEPER.id); this.makeWay(living); }
    if (now >= from + LIFT.open * HZ) this.openTop();
  }

  /** In the black: whoever stands before the lift, on his way to the sofa or against it is put beside it, on the nearest
   *  free place. (Two of the four places where they arrive are in his way.) */
  private makeWay(living: Session[]) {
    for (const s of living) {
      if (offWay(s.pose) >= LIFT_CLEAR) continue;
      const others = living.filter((o) => o !== s).map((o) => o.pose);
      let best: Point | undefined, near = Infinity;
      for (let x = LANDING.x; x < LANDING.x + LANDING.w; x += .1) for (let z = LANDING.z; z < LANDING.z + LANDING.d; z += .1) {
        const to = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }, d = Math.hypot(to.x - s.pose.x, to.z - s.pose.z);
        if (d < near && offWay(to) >= LIFT_CLEAR + .05 && !blocked(to, this.closed) && others.every((o) => Math.hypot(o.x - to.x, o.z - to.z) >= 2 * RADIUS)) { best = to; near = d; }
      }
      if (best) s.pose = { ...best, yaw: s.pose.yaw };
    }
  }

  // ── M-049: Bunica ──────────────────────────────────────────────────────────────────────────────────────────────
  private lamp(on: boolean) { if (this.dark.includes('living') === on) this.dark = [...this.dark.filter((id) => id !== 'living'), ...on ? [] : ['living']]; }
  /** What she can do to the flat (server/granny.ts decides when). */
  private readonly parlour: Parlour = ((room: Room) => ({
    get closed() { return room.closed; },
    get hunted() { return !!room.sebi?.about; },
    get voting() { return room.ballot.busy; },
    lamp: (on) => room.lamp(on),
    chair: (solid) => {
      room.closed = room.closed.filter((id) => id !== GRANNY.id);
      if (!solid) return;
      room.closed.push(GRANNY.id);
      // Whoever stood in its place meanwhile stands beside it.
      for (const s of room.sessions.values()) if (s.character && !s.hidden) Object.assign(s.pose, freeNear(s.pose, room.closed));
      const he = room.sebi?.snapshot();
      if (he && blocked(he, room.closed)) room.sebi!.place(freeNear(he, room.closed));
    },
    out: (who) => { for (const s of room.sessions.values()) if (s.character === who) room.putOut(s); },
    place: (who, at) => { for (const s of room.sessions.values()) if (s.character === who) room.setDown(s, at); },
    landing: (who, taken) => room.hallSpot(who, GRANNY.door.land, taken),
    push: (who, dx, dz) => { for (const s of room.sessions.values()) if (s.character === who && !s.seat) Object.assign(s.pose, move(s.pose, dx, dz, room.closed)); },
    slam: () => room.shutOut(),
    trap: () => room.closed.includes('living') || room.slamDoor('living'),
    open: () => { room.closed = room.closed.filter((id) => id !== 'living'); },
  }))(this);

  private get adverts() { const puzzle = this.climb?.puzzle; return puzzle instanceof Adverts ? puzzle : undefined; }
  /** M-106: she and whom she holds, while she does: nobody walks through them. */
  private get pair(): Point[] | undefined {
    const view = this.adverts?.view(), g = view?.kind === 'adverts' ? view.granny : undefined, who = g?.grip?.who;
    if (!g || !who) return undefined;
    return [g, ...[...this.sessions.values()].filter((s) => s.character === who).map((s) => s.pose)];
  }
  /** The free place in the hall nearest to `from`, by default in front of the living room's door. `taken`: nor there. */
  private hallSpot(who: string | null | undefined, from?: Point, taken: readonly Point[] = []) {
    const others: Point[] = [...taken, ...[...this.sessions.values()].filter((s) => s.character !== who && s.character && !s.ghost && !s.hidden).map((s) => s.pose)];
    const he = this.sebi?.snapshot(), leaf = doors.find((door) => door.id === 'living')!.box;
    from ??= { x: leaf.x + leaf.w / 2, z: leaf.z + leaf.d + .5 };
    if (he) others.push(he);
    let best: Point | undefined, near = Infinity;
    for (let x = from.x - 1.6; x <= from.x + 1.6; x += .1) for (let z = from.z - .3; z <= from.z + 2; z += .1) {
      const at = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }, d = Math.hypot(at.x - from.x, at.z - from.z);
      if (d < near && roomAt(at) === 'hall' && distanceTo(at, leaf) > RADIUS + .05 && !blocked(at, this.closed) && !throughWall(at, { ...from, w: 0, d: 0 })
        && others.every((o) => Math.hypot(o.x - at.x, o.z - at.z) >= 2 * RADIUS)) { best = at; near = d; }
    }
    return best ?? freeNear(from, this.closed);
  }
  /** Into the hall: nothing else happens to them. */
  private putOut(player: Session) { this.setDown(player, { ...this.hallSpot(player.character), yaw: player.pose.yaw }); }
  /** M-049, M-106: Bunica puts them here. */
  private setDown(player: Session, at: Session['pose']) {
    player.pose = { ...at };
    player.hidden = player.seat = player.slipped = player.checked = player.valve = player.input = player.act = player.exiting = undefined;
    player.moved = 0;
    // A leaf that was pushing them aside lets go: its step would lead back in.
    for (const swing of this.swinging) swing.to.delete(player);
  }

  /** Bunica at the door: shut, with nobody in the room (she sees to that first: server/granny.ts). False when Sebi stands in it or
   *  has somebody in there: she tries again. */
  private shutOut() {
    // M-053: nor while Sebi is about and somebody hides in there: she would put them in front of him. M-106: nor on anybody.
    if ([...this.sessions.values()].some((s) => s.character && !s.ghost && roomAt(s.pose) === 'living')) return false;
    if (this.closed.includes('living')) return true;
    // Whoever stands on the threshold takes a step back into the hall, a phone that dropped there too.
    const { box } = doors.find((door) => door.id === 'living')!;
    for (const s of this.sessions.values()) if (s.character && !s.ghost && !s.hidden && !s.seat && distanceTo(s.pose, box) < RADIUS + .02) {
      s.pose = { ...s.pose, ...move(s.pose, 0, Math.min(.15, box.z + box.d + RADIUS + .03 - s.pose.z), this.closed) };
    }
    return this.slamDoor('living');
  }

  /** The padlock's keypad, on the phone of someone who stands at it (not while Sebi has them or is after them). */
  unlock(socket: string, digits: unknown) {
    const player = this.find(socket)?.[1], lock = this.climb?.puzzle;
    if (this.phase !== 'playing' || this.stopped || !player?.character || player.ghost || player.hidden || !(lock instanceof Lock)) return;
    if (typeof digits !== 'string' || !/^\d{3}$/.test(digits)) return;
    if (this.sebi?.frozen() === player.character || this.sebi?.snapshot().target === player.character) return;
    const box = containerById(PADLOCK)?.box;
    if (!box) return;
    if (roomAt(player.pose) !== 'hall' || distanceTo(player.pose, box) > PUZZLE.lockReach || throughWall(player.pose, box)) return;
    this.pranked(player, () => {
      const said = lock.enter(digits, this.round.elapsed);
      this.did(player, 'use', said === 'open');
      if (said === 'open') { this.items.toggle(PADLOCK, this.round.elapsed, false); this.searched(); }
      if (said !== 'wrong') return;
      this.slip({ kind: 'lock', x: box.x + box.w, z: box.z + box.d / 2 });
      // The rats (M-051): nothing else jumps at them right after.
      if (this.scares.on && !this.sebi?.about && !this.lockup?.active) this.scares.record('rats', this.round.elapsed);
    });
  }

  /** A mistake: everyone hears it, and Sebi is here sooner; once he is here it is only a loud noise. */
  private slip({ kind, x, z }: Slip) {
    const c = this.climb!;
    const hurry = c.hurried < PUZZLE.hurries && !!this.sebi?.hurry(PUZZLE.hurryTicks);
    if (hurry) c.hurried++;
    c.mistake = { n: (c.mistake?.n ?? 0) + 1, kind, x, z, tick: this.round.elapsed, ...(hurry ? { hurry } : {}), ...(this.sebi?.about ? { alone: true } : {}) };
    this.noises.push({ kind: 'puzzle', loud: true, x, z });
  }

  /** Every tick of the climb: someone walked in; at home, once the thermostat hangs and Sebi is in, the door shuts. */
  private climbing() {
    const c = this.climb;
    if (!c) return;
    const living = this.living(), now = this.round.elapsed;
    if (!c.walk && this.gate && living.some((s) => s.pose.x > WELL.x - RADIUS + .02)) this.setOff();
    if (c.walk) { this.walking(living); return; }
    if (c.floor && c.floor < TOP && !this.closed.includes(FRONT_OPEN) && now >= c.since + SEARCH.doorTicks) this.closed.push(FRONT_OPEN);
    if (living.some((s) => !onStairs(s.pose))) {
      c.entered = true;
      // M-193: they are all in, and nobody sees him get up.
      if (living.every((s) => !onStairs(s.pose))) c.fell = undefined;
      if (floorOf(c.floor)) c.hello ??= now;
    }
    if (this.atLift) { this.lifting(living); return; }
    if (c.floor === TOP) this.last(living);
    this.horned();
    this.feasts();
    if (this.feast?.gone && this.scares.on && !c.floor) c.adita.sees();
    const said = this.sebi?.snapshot().say;
    c.adita.tick(now, living.some((s) => onStairs(s.pose)),
      !!this.feasting || !!this.sebi?.lecture || !!said && now < said.tick + (lineSeconds(said.id, !!said.horror) ?? 3) * HZ,
      !!c.walk || living.some((s) => { const at = talkPoint('steps')!, x = at.x - s.pose.x, z = at.z - s.pose.z; return onStairs(s.pose) && (s.pose.x > WELL.x || Math.hypot(x, z) < .5 || Math.cos(s.pose.yaw + Math.atan2(x, -z)) > 0); }));
    if (c.puzzle) {
      const held = this.sebi?.frozen();
      for (const slip of c.puzzle.tick(now, living.map((s) => ({ character: s.character!, x: s.pose.x, z: s.pose.z, yaw: s.pose.yaw,
        moved: s.character === held || s.hidden ? 0 : s.moved ?? 0, hidden: !!s.hidden, held: s.character === held })), this.parlour)) this.slip(slip);
      this.roachBegins(living);
      if (this.lantern?.open && c.done === undefined) { this.closed = this.closed.filter((id) => id !== LAMP_DOOR); this.searched(); }
    }
    if (c.floor === HOME) this.slammed();
    if (c.floor !== HOME || this.red.thermostat !== 'hung') return;
    // Not while he is on the stairs or in the doorway, nor while he has someone (he may be walking them in).
    const he = this.sebi?.snapshot();
    if (he && (he.z > 9.8 && he.x > 7 || ['EjectPlayer', 'Lecture', 'Debate'].includes(he.state))) return;
    this.shutFront();
  }
  /** Everybody is in, and the front door with them: the climb is over. */
  private shutFront() {
    this.closed = this.closed.filter((id) => id !== FRONT_OPEN);
    for (const s of this.sessions.values()) {
      if (!s.character) continue;
      if (onStairs(s.pose)) s.pose = { ...s.pose, x: 8.0, z: 9.7 };
      Object.assign(s.pose, freeNear(s.pose, this.closed));
    }
    // What lies on the landing comes in too, and he forgets whatever he was after out there.
    const inside = { x: 8.0, z: 9.7 };
    for (const thing of [...this.items.things, ...this.clothes]) if (onStairs(thing)) Object.assign(thing, inside);
    this.sebi?.shutIn();
    this.sebi?.place(freeNear(this.sebi.snapshot(), this.closed));
    this.climb = undefined;
  }

  /** M-112: home again, the one from the ceiling slams the front door behind him, unless somebody is out there or in the doorway; it opens
   *  again for the real one. */
  private slammed() {
    const out = this.house.view()?.crawl?.out, open = this.closed.includes(FRONT_OPEN);
    if (!open && this.sebi && this.sebi.due <= STAIRS.stepsTicks) this.closed.push(FRONT_OPEN);
    if (!open || out === undefined || this.round.elapsed !== out + Math.round(LEAF.shut * HZ)) return;
    if ([...this.sessions.values()].some((s) => s.character && (onStairs(s.pose) || s.pose.z > frontDoor.z - RADIUS - .15 && s.pose.x > 7))) return;
    this.closed = this.closed.filter((id) => id !== FRONT_OPEN);
  }

  private stairsView(): StairsView | undefined {
    const c = this.climb;
    if (!c) return;
    const living = this.living(), top = c.floor === TOP;
    const walk = this.walkView(), w = c.walk;
    const up = living.filter((s) => w ? !w.under.has(s) && s.pose.x < WELL.x : onStairs(s.pose) && !(c.floor === 0 && isBelow(s.pose))), missing = living.filter((s) => !up.includes(s)).map((s) => s.character!);
    return { floor: c.floor, since: c.since, gate: this.gate, ...(this.shutIn ? { kept: KEPT.room } : {}), ...(c.fell !== undefined ? { fell: c.fell } : {}), here: up.length, all: living.length, ...(up.length && missing.length ? { missing } : {}), ...(walk ? { walk } : {}),
      ...(c.taken ? { taken: c.taken } : {}), ...(this.santas ? { santas: this.santas } : {}), ...(c.hello !== undefined ? { hello: c.hello } : {}), ...(this.closed.includes(FRONT_OPEN) ? {} : { shut: true }),
      ...(c.said !== undefined ? { said: c.said } : {}), ...(c.done !== undefined ? { done: c.done } : c.search < SEARCH.holdTicks && c.floor === 2 ? { search: Math.round((1 - c.search / SEARCH.holdTicks) * 100) / 100 } : {}),
      ...(top ? { odd: [...c.odd], ...(c.find ? { find: c.find } : {}), ...(c.glow ? { glow: c.glow } : {}) } : {}),
      ...(c.puzzle ? { puzzle: c.puzzle.view() } : {}), ...(c.mistake ? { mistake: c.mistake } : {}), ...(c.plush ? { plush: c.plush.view(this.round.elapsed) } : {}),
      adita: c.adita.view(this.round.elapsed), ...(c.floor === TOP && c.lift ? { lift: c.lift } : {}) };
  }

  /** Holding USE on the red room's door (before the ice is broken it takes REDROOM.exitTicks without letting go). */
  private leaving(frozen?: Character) {
    for (const player of this.sessions.values()) {
      const holding = player.character && player.socket && player.input?.hold && !player.hidden && !player.ghost
        && player.character !== frozen && this.round.elapsed - (player.lastInput ?? 0) <= HZ / 4 && inRed(player.pose)
        && targetsInView(player.pose, player.input.yaw, this.scene(player)).find((t, i) => player.input!.on ? player.input!.on === t.kind + ':' + t.id : !i)?.kind === 'exit';
      if (!holding) { player.exiting = undefined; continue; }
      player.exiting = (player.exiting ?? 0) + 1;
      if (player.exiting >= REDROOM.exitTicks) this.leave(player, this.bed?.broken === false);
    }
  }

  /** A ghost's jobs. Knock: a loud noise at that room's radiator, Sebi walks over to look. Ping: the hammer's place in the red room. */
  ghost(socket: string, action: GhostAction) {
    const player = this.find(socket)?.[1];
    if (this.phase !== 'playing' || this.stopped || !player?.ghost || !action) return;
    const now = this.round.elapsed;
    if (action.kind === 'knock' && now >= (player.knockAt ?? 0) && (!this.knock || now >= this.knock.tick + GHOST.gapTicks)) {
      const heater = heaters.find((h) => h.room === action.room);
      // From the flip Andrei's room is sealed behind the red door (and its camera shows the red room).
      if (!heater || this.round.act === 3 && heater.room === RED.door) return;
      player.knockAt = now + GHOST.cooldownTicks;
      this.knock = { room: heater.room, tick: now };
      this.noises.push({ kind: 'knock', loud: true, ...radiatorStand(heater.room) });
    }
    if (action.kind === 'ping' && now >= (player.pingAt ?? 0) && this.bed?.show()) player.pingAt = now + GHOST.cooldownTicks;
    const c = this.climb;
    if (action.kind === 'help' && c && player.helpedAt !== c.since && this.help(now)) player.helpedAt = c.since;
  }

  /** M-051: a ghost's one help on this floor. False when it would change nothing now: it is not spent then. */
  private help(now: number) {
    const c = this.climb!, puzzle = c.puzzle;
    if (c.floor === TOP) {
      if (c.hello === undefined || c.glow || !c.odd.length) return false;
      c.glow = { id: c.odd[Math.floor(Math.random() * c.odd.length)], until: now + LAST.helpTicks };
      return true;
    }
    if (!(puzzle instanceof Adverts)) return !!puzzle?.help?.(now);
    // At Bunica's: a knock down the stairs. Sebi goes back to look.
    if (!this.sebi?.delay(GHOST.delayTicks)) return false;
    this.knock = { room: 'hall', tick: now };
    return true;
  }

  /** Everything that can pull Sebi away right now, oldest first. */
  private lures(): Lure[] {
    const list: Lure[] = this.clothes.map(({ id, x, z, since }) => ({ kind: 'clothes', id: String(id), x, z, since }));
    for (const [id, since] of this.water) {
      const box = furniture.find((piece) => piece.id === id)!.box;
      list.push({ kind: 'water', id, since, ...approach(box, pieceRoom(box)) });
    }
    for (const [id, since] of this.bait) {
      const room = rooms.find((r) => r.id === id)!;
      const middle = landmarks.patrol[id as RoomId];
      const door = doors.find((d) => d.id === id)?.box;
      const k = .45 / (Math.hypot(middle.x - room.switch.x, middle.z - room.switch.z) || 1);
      list.push({ kind: 'light', id, since,
        x: room.switch.x + (middle.x - room.switch.x) * k, z: room.switch.z + (middle.z - room.switch.z) * k,
        look: [middle, ...(door ? [{ x: door.x + door.w / 2, z: door.z + door.d / 2 }] : [])] });
    }
    // M-026: every open radiator (not the sealed room's after the flip). Seen when he looks at it while it is fresh;
    // after HEAT.noticeTicks he notices it anyway (the warm air), wherever he is.
    for (const room of this.open) {
      // (M-191: before 16 °C they are his chores, at a pace of their own.)
      if (this.round.act === 3 ? room === RED.door : this.told) continue;
      const heater = heaters.find((h) => h.room === room)!;
      const since = this.openedAt.get(room) ?? 0;
      list.push({ kind: 'radiator', id: room, since, ...radiatorStand(room),
        look: this.round.elapsed - since < (this.round.act === 3 ? HEAT.noticeTicks : this.level.noticeTicks)
          ? [{ x: heater.box.x + heater.box.w / 2 + heater.normal.x * .3, z: heater.box.z + heater.box.d / 2 + heater.normal.z * .3 }] : undefined });
    }
    // M-027: a thrown magazine, the living-room TV switched on.
    for (const thing of this.items.things) {
      if (thing.thrownAt === undefined || thing.kind !== 'zara') continue;
      list.push({ kind: thing.kind, id: String(thing.id), x: thing.x, z: thing.z, since: thing.thrownAt });
    }
    if (this.items.tvSince !== undefined) list.push({ kind: 'tv', id: 'living', since: this.items.tvSince, ...tvStand() });
    // M-121: from the flip he does not sit down to it: he comes and switches it off, as the living room's.
    if (this.items.sebiTv) list.push({ kind: this.round.act === 3 ? 'tv' : 'film', id: 'sebi', since: this.items.sebiTv.since, x: landmarks.anime.x, z: landmarks.anime.z });
    return list.sort((a, b) => a.since - b.since);
  }

  private fix(lure: Lure) {
    if (lure.kind === 'zara') this.items.remove(Number(lure.id));
    // M-092: off again, and no vote about it.
    if (lure.id === 'sebi' && (lure.kind === 'film' || lure.kind === 'tv')) this.items.sebiTv = undefined;
    else if (lure.kind === 'tv') {
      if (this.items.tvSince !== undefined) this.items.switchTv(this.round.elapsed);
      // A TV that switched itself on (M-029's director) has nobody to blame: no vote (review M-029).
      if (this.tvBy) this.blame('tv', undefined, this.tvBy);
    }
    if (lure.kind === 'clothes') this.clothes = this.clothes.filter((pile) => String(pile.id) !== lure.id);
    if (lure.kind === 'water') this.water.delete(lure.id);
    if (lure.kind === 'radiator') {
      this.open = this.open.filter((room) => room !== lure.id);
      this.chatter.note('T2', this.round.elapsed, { near: lure, wait: CHATTER.longWaitTicks });
      this.openedAt.delete(lure.id as RoomId);
      this.blame('radiator', lure.id, this.openedBy.get(lure.id as RoomId));
    }
    if (lure.kind === 'light') {
      this.bait.delete(lure.id);
      if (!this.dark.includes(lure.id)) this.dark = [...this.dark, lure.id];
    }
  }

  /** While Sebi checks a hiding spot, everyone inside must keep holding their breath (the thumb still on the circle,
   *  Space on a keyboard). The first quarter second is free: the phone hears about the check a moment late. */
  private breath() {
    const check = this.sebi?.snapshot().check;
    for (const player of this.sessions.values()) {
      const inside = check && player.hidden === check.spot;
      if (!check || !inside || check.phase === 'coming') { player.slipped = player.checked = undefined; continue; }
      if (check.phase !== 'hold') continue;
      player.checked = (player.checked ?? 0) + 1;
      const fresh = this.round.elapsed - (player.lastInput ?? 0) <= HZ / 4;
      if (player.checked > CHECK.graceTicks && !(fresh && player.input?.breath)) player.slipped = true;
    }
  }

  /** M-158: he goes, and somebody is still hidden: a hiding place he walks away from, though he never looked in. (With four he spends the
   *  whole visit on whoever still stands about, and checks none.) The one nearest to him. */
  private parted() {
    const { x, z } = this.sebi!.at, far = (s: Session) => Math.hypot(s.pose.x - x, s.pose.z - z);
    const near = [...this.sessions.values()].filter((s) => s.hidden && s.socket && s.character && !s.ghost).sort((a, b) => far(a) - far(b))[0];
    if (near) this.scares.passed([near.character!], near.hidden!, this.stage());
  }

  /** Sebi's check of `spot` is over: whoever let their breath go comes out in front of him. */
  private found(spot: string): Player[] {
    const out: Character[] = [];
    for (const [, player] of this.sessions) {
      if (!player.hidden || !player.character || player.hidden !== spot) continue;
      const slipped = player.slipped;
      player.slipped = player.checked = undefined;
      // M-053: on the floors a phone that dropped in hiding is left alone (it cannot hold its breath).
      if (!slipped || !player.socket && this.sebi?.about) continue;
      const others = [...this.sessions.values()].filter((s) => s !== player && s.character && !s.hidden && !s.ghost).map((s) => s.pose);
      if (this.sebi) others.push(this.sebi.snapshot());
      player.pose = { ...exitSpot(player.hidden, player.pose, others, this.closed), yaw: player.pose.yaw };
      player.hidden = undefined;
      out.push(player.character);
    }
    // M-201: found is out of a hiding place too.
    if (out.length && this.round.act === 3) this.scares.hid++;
    return this.players().filter((p) => out.includes(p.character));
  }

  /** M-030 step 2: the hold keeps counting on the radiator it started on while that one is still a target in front
   *  (small steps and turns are fine); only then the best radiator (or the taped thermostat) in view. */
  private holdTarget(player: Session, targets: ReturnType<typeof targetsInView>) {
    const holdable = targets.filter((t) => this.heldNow.includes(t.kind + ':' + t.id) || t.kind === 'radiator' || t.kind === 'search' || t.kind === 'rummage' || t.kind === 'fit' || t.kind === 'string' || t.kind === 'aerial' || t.kind === 'thermostat' && this.stat.tape > 0 || t.kind === 'door' && (this.forces(player, t.id) || this.shutOn(player, t.id)));
    // M-091: the phone says which one it shows.
    const shown = player.input?.on && holdable.find((t) => player.input!.on === t.kind + ':' + t.id);
    return shown || (holdable.find((t) => player.valve?.on === t.kind + ':' + t.id || player.valve?.on === 'search' && t.kind === 'search') ?? holdable[0]);
  }

  /** M-119, M-208: who has the dial keeps it, whichever way they turn, until they let go or leave (the phone takes it only when it is in view; nobody loses it to a gap in the net). */
  private aerialOf(player: Session): Target | undefined {
    const id = AERIAL_ID;
    return player.input?.on === 'aerial:' + id && roomAt(player.pose) === 'living' && atAerial(player.pose, .1) ? { kind: 'aerial', id, distance: 0, score: 0 } : undefined;
  }

  /** M-054: the chain on the door of the room this player is in: held, it gives from inside. */
  private shutOn(player: Session, door: string) { return this.chainedIn(player, door) && this.items.shut(this.round.elapsed).includes(door); }
  /** On the room's side of `door`. */
  private chainedIn({ pose }: Session, door: string) { return roomAt(pose) === door && !inRed(pose) && !onStairs(pose); }

  /** M-026: USE held on a closed radiator's valve opens it after HEAT.valveTicks; held on the taped thermostat it pulls
   *  the tape off. The hold must stay on the same target with a live input stream; letting go starts over. */
  private valves(frozen?: Character) {
    for (const player of this.sessions.values()) {
      const target = player.character && player.socket && player.input?.hold && !player.hidden && !player.seat && !player.ghost
        && player.character !== frozen && this.round.elapsed - (player.lastInput ?? 0) <= HZ / 4
        // Any valid hold target in view, not just the top one: the phone picked it from its own predicted pose.
        ? this.aerialOf(player) ?? this.holdTarget(player, allTargets(player.pose, player.input.yaw, this.scene(player))) : undefined;
      // With something in their arms they can still get out of a room that is shut (M-054), no more.
      const held = target && target.kind + ':' + target.id;
      const on = held && this.heldNow.includes(held) && !(target.kind === 'thermostat' && this.stat.tape > 0) ? held : player.carrying && target?.kind !== 'door' ? undefined : target?.kind === 'radiator' || target?.kind === 'door' || target?.kind === 'rummage' ? target.kind + ':' + target.id
        : target?.kind === 'string' || target?.kind === 'aerial' ? target.kind : target?.kind === 'search' && this.adverts?.unlocked ? 'search' : target?.kind === 'fit' ? 'fit' : target?.kind === 'thermostat' && this.stat.tape > 0 ? 'tape' : undefined;
      if (!on) { player.valve = undefined; continue; }
      const was = player.valve?.on === on ? player.valve.ticks : 0, need = on === 'fit' ? LAMP.fitTicks : this.heldNow.includes(on) ? RHYTHM.cue.holdTicks : 0;
      const ticks = need ? this.fills(was, need, on) : was + 1;
      player.valve = { on, ticks };
      if (on === 'aerial' || on === 'string') {
        // M-119: she decides what comes of it (server/granny.ts).
        const now = this.round.elapsed, she = this.adverts, done = on === 'aerial' ? she?.aerial(player.character!, player.input!.dial, now) ? 0 : undefined : she?.pull(player.character!, now, player.input!.pull);
        player.valve = done === undefined ? undefined : { on, ticks: Math.round(done * KEY.pullTicks) };
      } else if (on === 'fit') {
        // M-109: the handle onto its door; the lamp's tick opens it.
        if (ticks < LAMP.fitTicks) continue;
        // M-188: it opens onto the bookcase, or not yet.
        if (this.caseFirst && !(this.cue?.id === 'bookcase' && this.cue.there && this.sebi!.seizable && !this.stopped && this.mayChase(player, 'bookcase'))) { player.valve.ticks = was; continue; }
        if (!this.lantern?.fit(player.character!)) continue;
        player.valve = undefined;
        this.did(player, 'open', true);
        if (this.cue?.id === 'bookcase' && this.cue.there) {
          this.cue = undefined;
          this.closed = this.closed.filter((id) => id !== LAMP_DOOR);
          this.searched();
          // Whoever dies of it comes back to this floor with its way up free.
          if (this.stages('bookcase', player, 1)) this.deaths.big({ ...this.mark(1), searched: true });
        }
      } else if (this.heldNow.includes(on)) {
        const [kind, id] = on.split(':');
        if (ticks < RHYTHM.cue.holdTicks) continue;
        player.valve = undefined;
        this.cue!.done = true;
        this.cue!.holds = undefined;
        if (kind === 'open') this.items.open.add(id); else this.apply(player, kind as 'tap' | 'thermostat', id, true);
      } else if (target!.kind === 'rummage') {
        if (ticks < REDROOM.searchTicks) continue;
        player.valve = undefined;
        this.bed?.search(target!.id as NookId);
        this.did(player, nooks.find((nook) => nook.id === target!.id)!.y > .5 ? 'open' : 'floor');
      } else if (on === 'search') {
        // M-051: Bunica's cabinet, with the key in its lock (M-119). What is done stays done; in the dark of the adverts nobody gets on with it.
        const c = this.climb, puzzle = c?.puzzle;
        if (!c || !(puzzle instanceof Adverts) || puzzle.tv !== 'show' || puzzle.up || !puzzle.unlocked) continue;
        // (A second, however many hold it.)
        if (c.searchedAt !== this.round.elapsed) { c.searchedAt = this.round.elapsed; c.search--; }
        if (c.search > 0) continue;
        player.valve = undefined;
        puzzle.open();
        this.items.toggle(SEARCHED, this.round.elapsed, false);
        this.did(player, 'open', true);
        this.searched();
      } else if (on === 'tape') {
        this.stat.tape--;
        if (!this.stat.tape) player.valve = undefined;
      } else if (target!.kind === 'door' && this.forces(player, target!.id)) {
        if (!this.lockup!.push(roomAt(player.pose) === 'hall' ? 'hall' : 'in', this.round.elapsed, this.participants.size === 2)) continue;
        player.valve = undefined;
        this.items.unlock(LOCKUP.room);
        this.closed = this.closed.filter((id) => id !== LOCKUP.room);
        // M-093: he runs off, and catches nobody for a while: not the friend at the door either.
        this.sebi!.spare(this.living().map((s) => s.character!), this.round.elapsed + LOCKUP.awayTicks);
      } else if (target!.kind === 'door') {
        if (ticks < ITEMS.unchainTicks) continue;
        player.valve = undefined;
        this.items.unlock(target!.id);
        this.closed = this.closed.filter((id) => id !== target!.id);
      } else if (ticks >= HEAT.valveTicks) {
        const room = target!.id as RoomId;
        if (!this.open.includes(room)) { this.open.push(room); this.openedAt.set(room, this.round.elapsed); }
        if (player.character) this.openedBy.set(room, player.character);
        player.valve = undefined;
        // Turning a valve is a prank like any other: Sebi comes for the ear if he watched it.
        const me = this.players().find((p) => p.character === player.character);
        if (me) this.sebi?.prank(me);
      }
    }
  }

  /** M-027: a piece of furniture opened or shut, an item picked up, the chain or the wrench put where it goes. */
  private furnish(player: Session, kind: 'open' | 'pick' | 'place', id: string, slot?: number, item?: string) {
    const now = this.round.elapsed;
    const items = (player.items ??= []);
    if (kind === 'open') {
      if (this.heldNow.includes('open:' + id)) return;
      const running = !!player.input && Math.hypot(player.input.x, player.input.z) > RUN.threshold;
      const c = containerById(id);
      if (id === FRIDGE && !this.items.open.has(id) && !this.closed.includes(FRIDGE_DOOR)) {
        // First the door, then the fridge (fridgeAndDoor). One of them is enough.
        if (this.fridge) return;
        this.fridge = { by: player, items: this.items, since: now };
        const leaf = openLeaves.get(FRIDGE_DOOR)!;
        this.did(player, 'use');
        player.act!.yaw = Math.atan2(player.pose.x - leaf.x - leaf.w / 2, player.pose.z - leaf.z - leaf.d / 2);
        return;
      }
      // M-129: nobody shuts the washing machine on somebody's arm.
      if (id === VERMIN.washer && this.vermin.film) return;
      const how = this.items.toggle(id, now, running);
      const came = how === 'open' && !player.carrying && !player.seat ? this.vermin.opened(id, player.character!, this.critters()) : undefined;
      // He lets them brush in peace.
      if (came === 'roaches') Object.assign(this.vermin, backWay(player.pose, this.closed));
      if (came === 'roaches') this.sebi?.spare([player.character!], now + VERMIN.climbTicks + BRUSH.ticks + VERMIN.spareTicks);
      if (came === 'film') this.sebi?.spare([player.character!], now + VERMIN.filmTicks + VERMIN.spareTicks);
      if (came) return;
      if (how === 'open' && c?.style !== 'drawer') this.did(player, 'open');
      if (how === 'slam' && c) {
        this.noises.push({ kind: 'slam', range: ITEMS.slamRange, x: c.box.x + c.box.w / 2, z: c.box.z + c.box.d / 2 });
      }
      return;
    }
    if (kind === 'pick') {
      if (items.length >= ITEMS.slots) return;
      const thing = this.items.take(Number(id));
      if (!thing) return;
      items.push(thing.kind);
      this.did(player, !thing.in && thing.y < .1 ? 'floor' : 'pick');
      return;
    }
    const part = items[slot ?? -1];
    // A second tap sent before the bag was up to date: not with whatever has moved into that slot.
    if (!part || item !== undefined && item !== part) return;
    const { what, where } = placeOf(id);
    if (what === 'chain') {
      if (part !== 'lant' || !where || !canChain(where, this.scene(player))) return;
      items.splice(slot!, 1);
      this.shut(where);
      this.items.chain = { door: where, until: now + ITEMS.chainTicks };
      this.did(player, 'put');
    } else if (what === 'wrench') {
      // M-110: it hisses, it is open, and it is twice as hot for the rest of the round (whenever it is open).
      if (part !== 'cheie' || this.items.hot) return;
      const room = where as RoomId;
      items.splice(slot!, 1);
      this.items.hot = { room, tick: now };
      if (!this.open.includes(room)) { this.open.push(room); this.openedAt.set(room, now); }
      this.openedBy.set(room, player.character!);
      this.did(player, 'use');
      this.worked(player);
    }
  }

  /** Everything in someone's bag falls on the floor around them (caught for good, or gone from the room). */
  private spill(player: Session) {
    this.dropKey(player);
    const items = player.items ?? [];
    const c = this.climb;
    items.forEach((kind, i) => {
      // M-032: a floor is left behind for good. It all waits at
      // home, in the hall, so nothing is ever lost.
      if (c?.home && c.floor < HOME) {
        const spot = this.hallSpots()[i] ?? redPoints.hall;
        c.home.items.put(kind, spot, this.round.elapsed, false);
        return;
      }
      // M-188: behind the red door nobody picks anything up: before it.
      const at = inRed(player.pose) ? this.hallSpots()[i] ?? redPoints.hall : freeNear({ x: player.pose.x + Math.sin(i * 1.3) * .35, z: player.pose.z + Math.cos(i * 1.3) * .35 }, this.closed);
      this.items.put(kind, at, this.round.elapsed, false);
    });
    player.items = [];
  }

  /** M-054: this door shuts now, whoever stands in it: they step out of its opening first, Sebi too (review M-027). */
  private shut(id: string) {
    if (this.closed.includes(id)) return;
    const box = doors.find((door) => door.id === id)!.box, closed = [...this.closed, id];
    const inIt = (at: Point) => distanceTo(at, box) < RADIUS;
    for (const s of this.sessions.values()) if (s.character && !s.hidden && !s.ghost && inIt(s.pose)) Object.assign(s.pose, freeNear(s.pose, closed));
    const he = this.sebi?.snapshot();
    if (he && inIt(he)) this.sebi!.place(freeNear({ x: he.x, z: he.z }, closed));
    // Somebody behind its leaf with nowhere to step: it shuts all the same.
    if (!this.slamDoor(id)) { this.closed.push(id); this.slam = id; }
  }

  /** M-027: the picked item (bottom bar slot `slot`) used where the player stands, or dropped. */
  private useItem(player: Session, request: UseRequest) {
    const items = player.items ?? [];
    const slot = request.slot ?? -1, kind = items[slot];
    if (!kind || request.id && request.id !== kind || this.phase !== 'playing') return;
    const now = this.round.elapsed, pose = player.pose;
    const used = () => { items.splice(slot, 1); };
    // M-054: the one thing USE does while he holds them by the ear: the rolling pin.
    if (kind === 'facalet' && request.kind === 'item' && this.sebi?.hit(player.character)) {
      used();
      this.worked(player);
      this.items.hit = { x: pose.x, z: pose.z, tick: now };
      return;
    }
    if (this.sebi?.frozen() === player.character) return;
    if (request.kind === 'discard') {
      used();
      // M-127: from the steps down it lands at their top.
      this.items.put(kind, inRed(pose) ? this.hallSpots()[0] ?? redPoints.hall : freeNear(this.climb?.floor === 0 && !this.climb.walk && isBelow(pose) ? stairPoints.top : { x: pose.x, z: pose.z }, this.closed), now, false);
      this.noises.push({ kind: 'drop', range: ITEMS.dropRange, x: pose.x, z: pose.z });
      return;
    }
    // Nothing to do with it here: they say so themselves, in no words of how it works (M-110).
    const not = () => {
      if (player.failed?.kind === kind && now - player.failed.tick < ITEMS.failTicks) return;
      player.failed = { kind, tick: now };
      this.worked(player, 'fails');
    };
    const sebi = this.sebi?.snapshot();
    if (kind === 'ceai') {
      // Handed over, not through a wall (review M-027).
      if (!sebi || inRed(pose) || inRed(sebi) || Math.hypot(sebi.x - pose.x, sebi.z - pose.z) > ITEMS.giveReach
        || roomAt(sebi) !== roomAt(pose) && throughWall(pose, { x: sebi.x, z: sebi.z, w: 0, d: 0 })) return not();
      if (this.sebi!.offerTea(now)) { used(); this.worked(player); }
      else not();
      return;
    }
    if (kind === 'facalet' || kind === 'lant' || kind === 'cheie') return not();
    // M-054: the finds of floors 1 to 3 work there and at home, not on 23 nor in the red room; so does the oil (M-110).
    if (kind === 'spray' || kind === 'sclipici' || kind === 'ulei') {
      if (inRed(pose) || this.climb?.floor === TOP || kind === 'spray' && !this.sprayed(player)) return not();
      used();
      if (kind === 'spray') { this.worked(player); return; }
      this.items.put(kind, this.ahead(pose, request.yaw), now, true);
      this.did(player, kind === 'ulei' ? 'pour' : 'throw');
      return;
    }
    if (kind === 'saxofon') {
      if (inRed(pose) || this.climb?.floor === TOP || player.carrying) return not();
      if (!this.items.tune) this.playSax(player);
      return;
    }
    // M-032: on the climb only what helps right there works; the rest is for home.
    if (inRed(pose) || !atHome(this.climb?.floor, pose)) return not();
    const at = this.ahead(pose, request.yaw);
    if (kind === 'zara') { used(); this.items.put(kind, at, now, true); this.did(player, 'put'); this.worked(player, player.character === 'klax' ? 'zara' : 'works'); return; }
    if (kind === 'haine') {
      used();
      this.did(player, 'put');
      this.clothes.push({ id: ++this.piles, x: at.x, z: at.z, since: now });
      if (this.clothes.length > LURE.piles) this.clothes.shift();
      return;
    }
    const fuse = fusePoint();
    // One at a time: the second would take the first one's light for the round's.
    if (kind === 'siguranta' && !this.items.fuse && roomAt(pose) === 'hall' && Math.hypot(fuse.x - pose.x, fuse.z - pose.z) <= ITEMS.placeReach) {
      used();
      this.did(player, 'use');
      this.worked(player);
      this.items.fuse = { until: now + ITEMS.fuseTicks, dark: [...this.dark] as RoomId[], lit: [] };
      this.dark = [];
      if (this.sebi?.stun(ITEMS.stunTicks)) this.items.dazed = { by: 'fuse', tick: now, until: now + ITEMS.stunTicks };
      return;
    }
    not();
  }

  /** M-192: how often it has been played in this game, by anybody, wherever. After the second it breaks. */
  private saxPlays = 0;
  /** One that broke off at once has been given back: only the first is. */
  private saxSpared = false;
  /** One USE, the whole tune. Near enough, and in the mood, he dances (before 16 °C); otherwise he has heard it. */
  private playSax(player: Session) {
    const now = this.round.elapsed;
    this.danced = false;
    this.items.tune = { by: player.character!, tick: now + ITEMS.saxLead, until: now + ITEMS.saxLead + ITEMS.saxTicks, take: this.saxPlays ? 2 : 1 };
    this.did(player, 'sax');
  }
  /** The first note. */
  private hearSax(player: Session) {
    // (He does not dance to the squawk it ends with.)
    const { take } = this.items.tune!, ticks = ITEMS.saxTicks - (take === 2 ? ITEMS.squawkTicks : 0), pose = player.pose, sebi = this.sebi?.snapshot();
    this.saxPlays++;
    // From 16 °C on it is a loud noise and nothing else: nobody dances.
    const possessed = this.round.act === 3;
    this.danced = !possessed && !!sebi && !sebi.away && Math.hypot(sebi.x - pose.x, sebi.z - pose.z) <= ITEMS.saxReach && this.sebi!.dance(ticks, take);
    if (!this.danced) this.noises.push({ kind: 'sax', ...possessed ? { loud: true } : { range: ITEMS.saxRange }, ...sebi && !sebi.away ? this.short(sebi, pose) : { x: pose.x, z: pose.z } });
  }
  private danced = false;
  /** Where he stops on his way from `from`: on his own route, a step before whoever stands there playing; in the doorway if they stand just inside. */
  private short(from: Point, to: Point): Point {
    const way = [{ x: from.x, z: from.z }, ...route(from, to)], off = (i: number) => Math.hypot(way[i].x - to.x, way[i].z - to.z);
    let i = way.findIndex((at, n) => roomAt(at) === roomAt(to) && off(n) < ITEMS.saxStep);
    if (i < 0) i = way.length - 1;
    while (i > 0 && off(i) < ITEMS.saxStep) i--;
    return way[i];
  }
  /** Every tick: over, or whoever plays it does something else. */
  private saxTick(now: number) {
    const tune = this.items.tune;
    if (!tune) return;
    const player = [...this.sessions.values()].find((s) => s.character === tune.by), done = now >= tune.until;
    // (USE comes between two ticks: they still have the last one's step.)
    const plays = player && !player.hidden && !player.seat && !player.ghost && !player.carrying && !player.valve && !player.exiting && this.sebi?.frozen() !== tune.by && !this.adverts?.has(tune.by) && !this.snatched
      && player.act?.do === 'sax' && !!player.items?.includes('saxofon') && (now - tune.tick < 2 - ITEMS.saxLead || (player.moved ?? 0) <= .01);
    if (plays && now === tune.tick) this.hearSax(player);
    if (plays && !done) return;
    if (!done) { this.hushSax(); return; }
    this.items.tune = undefined;
    if (player && (this.danced || tune.take === 2)) this.worked(player, tune.take === 2 ? 'fails' : 'works');
    this.danced = false;
    this.breakSax(player);
  }
  /** It breaks off, and so does he. Any moment (a chase, the hammer, the door, the PC) begins with it: nothing ticks under one. */
  private hushSax() {
    const tune = this.items.tune, player = tune && [...this.sessions.values()].find((s) => s.character === tune.by);
    if (!tune) return;
    this.items.tune = undefined;
    if (player?.act?.do === 'sax') player.act = undefined;
    if (this.danced) this.sebi?.undance();
    this.danced = false;
    const heard = this.round.elapsed - tune.tick;
    if (heard >= 0 && !this.saxSpared && heard < ITEMS.saxFresh) { this.saxPlays--; this.saxSpared = true; }
    this.breakSax(player);
  }
  /** M-192 (Xer): after the second time it breaks and falls to the floor before them, and lies there for good: nobody takes it. */
  private breakSax(player: Session | undefined) {
    if (this.saxPlays < ITEMS.saxPlays || this.items.broken) return;
    // (Out of their bag, or from where they have just put it.)
    const lies = this.items.things.find((thing) => thing.kind === 'saxofon');
    this.items.things = this.items.things.filter((thing) => thing !== lies);
    for (const s of this.sessions.values()) if (s.items?.includes('saxofon')) s.items = s.items.filter((kind) => kind !== 'saxofon');
    const pose = player?.pose ?? { ...lies ?? stairPoints.top, yaw: 0 }, yaw = pose.yaw, ahead = { x: pose.x - Math.sin(yaw) * .5, z: pose.z - Math.cos(yaw) * .5 };
    // On the steps it would slide: it lies at their top. Nor does it lie behind the red door.
    const at = onStairs(pose) && pose.x > WELL.x - .5 ? stairPoints.top : inRed(pose) ? this.hallSpots()[0] ?? redPoints.hall : blocked(ahead, this.closed) || roomAt(ahead) !== roomAt(pose) ? pose : ahead;
    this.items.broken = { x: at.x, z: at.z, yaw, tick: this.round.elapsed };
    this.items.drop = { x: at.x, z: at.z, tick: this.round.elapsed };
  }

  /** Thrown a metre ahead, onto free floor. */
  private ahead(pose: Point, yaw: number): Point {
    const ahead = freeNear({ x: pose.x - Math.sin(yaw), z: pose.z - Math.cos(yaw) }, this.closed);
    return roomAt(ahead) === roomAt(pose) && !pastBalcony(pose, ahead, this.closed) && !blocked(ahead, this.closed) ? ahead : { x: pose.x, z: pose.z };
  }

  /** M-054: the spray: at Sebi when he is near (not through a wall); on floor 3 at the wall with a digit. */
  private sprayed(player: Session) {
    const now = this.round.elapsed, pose = player.pose, sebi = this.sebi?.snapshot(), room = roomAt(pose);
    const close = (at: Point) => Math.hypot(at.x - pose.x, at.z - pose.z) <= ITEMS.sprayReach;
    if (sebi && !sebi.away && !inRed(sebi) && close(sebi) && (roomAt(sebi) === room || !throughWall(pose, { x: sebi.x, z: sebi.z, w: 0, d: 0 }))
      && this.sebi!.halt(ITEMS.coughTicks, 'K1', HZ)) {
      this.items.spray = { x: sebi.x, z: sebi.z, tick: now, cough: true };
      return true;
    }
    const puzzle = this.climb?.puzzle;
    const digit = puzzle instanceof Lock ? puzzle.digits.find((d) => d.room === room) : undefined;
    if (!(puzzle instanceof Lock) || onStairs(pose) || !digit || !close(digitSpot(digit)) || !puzzle.spray(room, now)) return false;
    this.items.spray = { x: pose.x, z: pose.z, tick: now };
    return true;
  }

  /** M-027, every tick: the fuse runs out, the chain gives, Sebi walks into the glitter or the oil. */
  private itemsTick() {
    const now = this.round.elapsed;
    this.saxTick(now);
    const fuse = this.items.fuse;
    if (fuse && now >= fuse.until) {
      // From the flip the power is out: every room goes dark again.
      // Before it, the rooms that were dark then and are still not lit by hand since (a switch used meanwhile wins).
      this.dark = this.finale?.phase === 'rush' ? [] : this.round.act === 3 ? rooms.map((room) => room.id) : [...new Set([...fuse.dark.filter((r) => !fuse.lit.includes(r)), ...this.dark])];
      this.items.fuse = undefined;
      this.chatter.note('T6', now, { after: HZ, wait: 3 * HZ });
    }
    if (this.items.chain && now >= this.items.chain.until) this.items.chain = undefined;
    const sebi = this.sebi?.snapshot();
    // M-054: he walks into the glitter; M-110: or into the oil.
    const under = (kind: ItemKind, reach: number) => sebi && !sebi.away && !inRed(sebi) ? this.items.things.find((t) => t.kind === kind && t.thrownAt !== undefined
      && Math.hypot(t.x - sebi.x, t.z - sebi.z) <= reach && roomAt(t) === roomAt(sebi)) : undefined;
    const daze = (by: 'glitter' | 'oil', ticks: number, thing: number) => { this.items.remove(thing); this.items.dazed = { by, tick: now, until: now + ticks }; };
    const glitter = under('sclipici', ITEMS.glitterReach), oil = under('ulei', ITEMS.oilReach);
    if (glitter && this.sebi!.halt(ITEMS.glitterTicks, 'I7')) daze('glitter', ITEMS.glitterTicks, glitter.id);
    else if (oil && this.sebi!.stun(ITEMS.slipTicks, 'slip')) daze('oil', ITEMS.slipTicks, oil.id);
  }

  /** What Sebi can do to the heating (M-026): close a radiator, switch the thermostat off, carry it away, tape it. */
  private heatControls(): HeatControls {
    return {
      open: this.open, thermostat: this.stat, mounted: this.mounted,
      close: (room) => this.shutsOff(room),
      off: () => { this.stat.on = false; },
      lift: () => { this.stat.last = this.stat.room; this.stat.carried = true; },
      mount: (room, tape) => {
        this.stat = { ...this.stat, room, carried: false, on: false, tape: tape ? HEAT.untapeTicks : 0,
          shown: this.round.elapsed + HEAT.shownTicks };
      },
    };
  }

  /** 16 °C: the power goes (every room dark, switches dead), Sebi stares into the camera, every screen gets the static. */
  private flip() {
    this.hushSax();
    // M-085: once his stare is over.
    this.chatter.note('T6', this.round.elapsed, { after: HZ, wait: 12 * HZ });
    this.dark = rooms.map((room) => room.id);
    // M-121: his film goes out with the power; it can be turned on again, and then it shows the horror montage, as the living room's does.
    this.items.sebiTv = undefined;
    this.items.unlock(RED.door);
    // Andrei's door turns red and stays shut: whoever is in his room is put out in the hall first.
    if (!this.closed.includes(RED.door)) this.closed.push(RED.door);
    const leaf = doors.find((door) => door.id === RED.door)!.box;
    const spots = this.hallSpots();
    let put = 0;
    for (const player of this.sessions.values()) {
      // Also whoever stands in the doorway: the door shuts where they are.
      if (!player.character || roomAt(player.pose) !== RED.door && distanceTo(player.pose, leaf) >= RADIUS) continue;
      player.hidden = player.seat = undefined;
      player.pose = { ...(spots[put++] ?? redPoints.hall), yaw: -Math.PI / 2 };
    }
    // Nothing in the sealed room may pull Sebi through its door: lures left there are gone.
    this.clothes = this.clothes.filter((pile) => roomAt(pile) !== RED.door);
    this.bait.delete(RED.door);
    // ...and its radiator goes cold: nobody can reach it any more.
    this.open = this.open.filter((room) => room !== RED.door);
    // A thermostat taped in his room, or in Sebi's hands mid-move, goes back on Sebi's wall: he fetches it from there.
    // (M-191: or in a player's, or on the floor.)
    if (this.stat.by || this.stat.at || this.stat.loose) { for (const s of this.sessions.values()) if (s.carrying === 'thermostat') s.carrying = undefined; this.stat = freshStat(); }
    if (this.stat.carried || this.stat.room === RED.door) this.stat = { ...this.stat, room: 'sebi', carried: false, tape: 0 };
    // His spot: one of these, farthest from the players (the hall's middle too, when three were put out).
    this.sebi?.flip([...spots, landmarks.patrol.hall], [...this.sessions.values()].filter((p) => p.character && !p.ghost).map((p) => p.pose));
    this.stings.push(this.round.elapsed);
    this.deaths.reach(this.mark('dark'));
  }

  /** The flip to announce to every screen, once. */
  takeSting() { return this.stings.shift(); }

  private players() {
    const left = (at?: number) => Math.max(0, Math.ceil(((at ?? 0) - this.round.elapsed) / HZ));
    return [...this.sessions.values()].flatMap(({ character, socket, pose, ack, droppedAt, hidden, sweaterUntil, carrying, ghost,
      knockAt, pingAt, helpedAt, exiting, device, valve, items, ready, loaded, slapAt, slappedAt, act, seat }) => {
      if (!character) return [];
      const reconnect = droppedAt === undefined ? undefined
        : Math.max(0, Math.ceil(this.left(droppedAt) / 1000));
      const frozen = this.phase === 'playing' && this.sebi?.frozen() === character;
      const locked = this.phase === 'playing' ? this.lockup?.state(character) : undefined;
      const held = this.phase === 'playing' && this.adverts?.has(character) ? { held: 'granny' as const } : !frozen || this.moment?.kind === 'chase' ? {} : this.sebi?.gripping ? { held: this.sebi.pulled ? 'ear' as const : 'slap' as const } : { held: this.sebi?.lecture ? 'lecture' as const : this.sebi?.slapping ? 'slap' as const : 'ear' as const };
      return [{ character, ack, connected: socket !== null, ...pose, ...(this.phase === 'playing' && this.sebi?.weary(character) ? { talkRest: true as const } : {}), ...(reconnect === undefined ? {} : { reconnect }), ...held, ...(this.phase === 'playing' && !this.moment && (this.cue?.leads && this.cue.who === character || this.climb?.walk?.leads?.who.character === character) ? { led: true as const } : this.phase === 'playing' && this.clearing?.has(character) ? { led: true as const, flees: true as const } : {}),
        ...(device ? { device } : {}), ...(this.phase === 'loading' ? { ready: !!ready, ...(loaded ? { loaded } : {}) } : this.phase === 'lost' && loaded ? { loaded } : {}),
        ...(hidden && this.phase === 'playing' ? { hidden } : {}), ...(seat && this.phase === 'playing' ? { seat: seat.id } : {}), ...(carrying && this.phase === 'playing' ? { carrying } : {}),
        ...(locked ? { locked } : {}), ...(locked && this.lockup!.charged(character) ? { flare: true as const } : {}),
        ...(this.phase === 'playing' && this.lockup?.blind(character, this.round.elapsed) ? { blind: true as const } : {}),
        ...(!ghost && this.phase === 'playing' && this.round.act === 3 && this.shouldered.has(character) && this.moment?.kind !== 'chase' ? { hurt: this.shouldered.get(character)! - (this.torn === character ? 1 : 0) } : {}),
        ...(ghost && this.phase === 'playing' ? { ghost, knockIn: left(knockAt), pingIn: left(pingAt), ...(helpedAt !== undefined && helpedAt === this.climb?.since ? { helped: true } : {}) } : {}),
        ...(this.phase === 'playing' && this.finale?.hot(character) ? { hot: Math.round(this.finale.hot(character) * 100) / 100 } : {}),
        ...(exiting && this.phase === 'playing' ? { exiting: Math.min(1, exiting / REDROOM.exitTicks) } : {}),
        ...(valve && this.phase === 'playing' ? { valve: Math.min(1, valve.on === 'aerial' ? this.adverts?.picture ?? 0 : valve.on === 'tape'
          ? 1 - this.stat.tape / HEAT.untapeTicks : valve.on === 'fit' ? valve.ticks / LAMP.fitTicks : this.heldNow.includes(valve.on) ? valve.ticks / RHYTHM.cue.holdTicks : valve.on.startsWith('rummage:') ? valve.ticks / REDROOM.searchTicks : valve.on === 'search' ? 1 - (this.climb?.search ?? 0) / SEARCH.holdTicks : valve.on === 'string' ? valve.ticks / KEY.pullTicks : valve.on === 'door:' + LOCKUP.room && this.lockup?.shut ? this.lockup.force : valve.ticks / (valve.on.startsWith('door:') ? ITEMS.unchainTicks : HEAT.valveTicks)) } : {}),
        ...(this.phase === 'playing' && (sweaterUntil ?? 0) > this.round.elapsed ? this.round.act < 3 ? { sweater: true } : { cold: true } : {}),
        ...(act && this.phase === 'playing' && this.round.elapsed - act.tick < actTicks(act.do, act.won) ? { act } : {}), ...(valve?.on.startsWith('radiator:') && this.phase === 'playing' ? { kneel: true as const } : {}),
        ...(this.phase === 'playing' && slapAt !== undefined && this.round.elapsed - slapAt < SLAP.restTicks ? { slapRest: true as const } : {}),
        ...(this.phase === 'playing' && slappedAt !== undefined && this.round.elapsed - slappedAt < SLAP.safeTicks ? { slapSafe: true as const } : {}),
        ...(this.phase === 'playing' && items?.length ? { items: [...items] } : {}) }];
    });
  }

  // ── M-028 ──────────────────────────────────────────────────────────────────────────────────────────────────────
  /** Everyone in this round who is still connected may vote (ghosts too); the living are the faces to vote for. */
  private electorate() {
    const all = [...this.sessions.values()].filter((s) => s.character && s.socket && this.participants.has(s.character));
    return { voters: all.map((s) => s.character!), candidates: all.filter((s) => !s.ghost).map((s) => s.character!) };
  }

  /** Sebi found what someone switched on: who was it? */
  private blame(reason: Reason, room: string | undefined, culprit: Character | undefined) {
    // M-089: only so many polls a round, none for two, and none he would do nothing about.
    if (this.ballot.held >= this.level.votes[Math.min(4, this.participants.size) - 1] || !this.sebi?.keen) return;
    const { voters, candidates } = this.electorate();
    this.ballot.start(this.round.elapsed, reason, candidates, voters, { room, culprit });
  }

  /** M-118: three knocks from behind Andrei's door while nobody is in there, in a quiet moment: nobody hunted, nothing else going on. */
  private knocking() {
    const { act, temperature, elapsed } = this.round;
    if (this.firstKnock !== undefined || act === 3 || temperature < FIRST_KNOCK || !this.sebi || this.climb) return;
    // M-130: act 1 has barely a minute left at 7 °C: the bathroom's chase goes first, else the knock comes with act 2.
    if (act === 1 && this.rhythm.waits('bath')) return;
    // Act 2 is short too, and the knock's minute would take most of it from the slipper.
    if (this.rhythm.waits('slipper') && temperature < ACT1.knock) return;
    if (this.sebi.hunting || this.sebi.talking || this.sebi.lecture || this.visit.view || this.scares.quiet(elapsed) || this.vermin.view() || !this.moments.free(elapsed)) return;
    if (this.sebi.room === RED.door || this.living().some((s) => roomAt(s.pose) === RED.door)) return;
    this.firstKnock = elapsed;
    this.moments.note(elapsed, 'knock');
  }

  /** The poll's clock, and the group vote's take. */
  private votes() {
    const verdict = this.ballot.tick(this.round.elapsed);
    if (verdict) {
      if (verdict.votes) this.memories.named(verdict.character);
      const player = this.players().find((p) => p.character === verdict.character && !p.ghost && !p.hidden);
      if (player && this.sebi?.call(player, verdict.unanimous)) this.ballot.credit();
    }
    const lecture = this.sebi?.lecture;
    this.advice.sync(lecture ? lecture.serial + ':' + lecture.view().index : '');
  }

  vote(socket: string, choice: unknown) {
    const character = this.find(socket)?.[1].character;
    if (this.phase !== 'playing' || !character || !this.participants.has(character)) return false;
    return this.ballot.vote(character, choice);
  }

  /** Advice in someone else's lecture: what Sebi wants to hear (the answer's index on everyone's buttons). */
  advise(socket: string, choice: unknown) {
    const character = this.find(socket)?.[1].character;
    const lecture = this.sebi?.lecture;
    if (this.phase !== 'playing' || !character || !lecture || lecture.character === character || !this.participants.has(character)) return false;
    if (lecture.view().stage !== 'pick') return false;
    return this.advice.add(lecture.serial + ':' + lecture.view().index, character, choice);
  }

  /** The take on the others' phones, only while the lectured player picks. */
  private adviceView(): AdviceView | undefined {
    const lecture = this.sebi?.lecture;
    const view = lecture?.view();
    if (!lecture || view?.stage !== 'pick') return;
    return { character: lecture.character, key: lecture.serial + ':' + view.index, index: view.index, total: view.total,
      topic: view.topic, take: view.take, answers: view.answers, split: this.advice.split, voted: this.advice.voted,
      seconds: view.seconds };
  }

  /** M-123, how good a job it was: 1 the story is finished, 2 with STARS.returns returns at most, 3 with none and nobody a ghost. */
  private stars(): 1 | 2 | 3 {
    return this.returns > STARS.returns ? 1 : this.returns || this.ghosts.length ? 2 : 3;
  }

  /** The recap's titles: caught most, the snitch (votes that sent someone to the kitchen), Sebi's favourite (caught
   *  least), the last survivor (once someone became a ghost). */
  private recap(): RecapView {
    const who = CHARACTERS.filter((c) => this.participants.has(c));
    const titles: RecapView['titles'] = [];
    const best = (score: (c: Character) => number, low = false) => {
      let pick: Character | undefined;
      for (const c of who) if (pick === undefined || (low ? score(c) < score(pick) : score(c) > score(pick))) pick = c;
      return pick;
    };
    const caught = (c: Character) => this.catches.get(c) ?? 0;
    const most = best(caught);
    if (most && caught(most) > 0) titles.push({ key: 'caught', character: most, n: caught(most) });
    const snitched = (c: Character) => this.ballot.snitched.get(c) ?? 0;
    const snitch = best(snitched);
    if (snitch && snitched(snitch) > 0) titles.push({ key: 'snitch', character: snitch, n: snitched(snitch) });
    const favorite = best(caught, true);
    if (favorite && who.length > 1 && favorite !== most) titles.push({ key: 'favorite', character: favorite, n: caught(favorite) });
    if (this.ghosts.length) {
      const living = who.filter((c) => !this.ghosts.includes(c));
      const last = living.length === 1 ? living[0] : !living.length ? this.ghosts[this.ghosts.length - 1] : undefined;
      if (last) titles.push({ key: 'survivor', character: last });
    }
    return { seconds: Math.round(this.round.elapsed / HZ), titles, ...(this.outro ? { outro: this.outro } : {}), ghosts: [...this.ghosts], ...(this.phase === 'won' ? { stars: this.stars() } : {}) };
  }

  /** A phone's answer to the lecture on its screen. */
  answer(socket: string, choice: unknown) {
    const character = this.find(socket)?.[1].character;
    const lecture = this.sebi?.lecture;
    if (this.phase === 'playing' && character && lecture?.character === character) lecture.answer(choice);
  }

  /** Private lecture screen for this phone, or null. */
  lectureView(socket: string): LectureView | null {
    const character = this.find(socket)?.[1].character;
    const lecture = this.sebi?.lecture;
    if (this.phase !== 'playing' || !character || lecture?.character !== character) return null;
    const view = lecture.view();
    return view.stage === 'pick' ? { ...view, advice: this.advice.split } : view;
  }

  snapshot(): Snapshot {
    const players = this.players(), pc = this.phase === 'playing' ? this.pcView() : undefined, laptop = this.phase === 'playing' ? this.laptopView() : undefined;
    const { temperature, heating, holdTicks, act, flipTick } = this.round;
    return {
      ...(this.phase === 'playing' && this.heldNow.length ? { holds: [...this.heldNow] } : {}),
      ...(this.phase === 'playing' && act < 3 ? { quest: this.earlyGoal } : {}),
      temperature, heating, holdTicks, act, flipTick, cleared: this.cleared,
      heat: { open: [...this.open], degreeSeconds: this.round.degreeTicks / HZ, ...(this.capped ? { capped: true as const } : {}), thermostat: { room: this.stat.room, on: this.stat.on,
        ...(this.stat.tape ? { tape: this.stat.tape / HEAT.untapeTicks } : {}), ...(this.stat.carried ? { carried: true } : {}),
        ...(this.stat.loose ? { loose: true as const } : {}), ...(this.stat.by ? { by: this.stat.by } : {}), ...(this.stat.at ? { at: { ...this.stat.at } } : {}),
        ...(this.stat.shown && this.stat.shown > this.round.elapsed ? { shown: this.stat.shown } : {}) } },
      ...(this.moment && this.phase === 'playing' ? { moment: this.moment.view() } : {}),
      ...(this.phase === 'playing' && this.vermin.view() ? { vermin: this.vermin.view() } : {}),
      ...(this.finale && this.phase === 'playing' ? { finale: this.finale.view() } : {}),
      phase: this.phase, ...(this.phase === 'loading' ? { load: this.loads } : {}), ...this.openingView(), ...this.film?.view(), ...(this.calm ? { calm: true } : {}), ...(this.scares.on ? {} : { noScares: true }), ...(this.mode ? { mode: { id: this.mode.id, min: this.mode.min, max: this.mode.max } } : {}),
      tick: this.round.elapsed, players, ...(this.befriended || this.company.length ? { friends: this.company } : {}), ...(this.phase === 'playing' && Object.keys(this.rests).length ? { rests: { ...this.rests } } : {}), closed: [...this.closed], ...(this.slam ? { slam: this.slam } : {}), dark: [...this.dark],
      windows: [...this.windows], clothes: this.clothes.map(({ id, x, z }) => ({ id, x, z })), water: [...this.water.keys()], ...this.water.view(),
      knock: this.knock, ...(this.firstKnock === undefined ? {} : { firstKnock: this.firstKnock }), ...(this.memories.echo && act === 3 ? { echo: this.memories.echo } : {}), ...this.housed(),
      ...(this.climb && this.phase === 'playing' ? { stairs: this.stairsView() } : {}),
      red: this.round.act === 3 ? { thermostat: this.red.thermostat, ...(this.red.broken ? { broken: true as const } : {}), at: this.red.at, opened: this.red.opened, ...(this.sealed && !this.climb && !this.finale ? { locked: true as const, ...(this.red.tried ? { tried: true as const } : {}), ...(this.red.key?.by && (this.rhythm.waits('balcony') || this.about) ? { stiff: true as const } : {}) } : {}), ...(this.red.key ? { key: this.red.key } : {}), ...(this.finale?.burns ? { burns: true as const } : {}), ...this.visitView(), ...(this.red.caught ? { caught: this.red.caught } : {}),
        ...(this.red.end ? { end: this.red.end } : {}), ...(this.redInside() ? { inside: this.redInside() } : {}) } : undefined,
      sebi: this.himself,
      lastDeath: this.phase === 'won' && Object.keys(this.lastDeath).length ? { ...this.lastDeath } : undefined,
      participants: this.phase === 'won' || this.climb && this.phase === 'playing' ? [...this.participants] : undefined,
      ...(this.phase === 'lost' && this.round.broken ? { broken: true as const } : {}),
      allOut: this.phase === 'lost' && this.round.allOut ? true : undefined,
      ...(this.returns ? { again: this.returns } : {}), ...(this.phase === 'lost' ? { choices: this.choices() } : {}),
      ...(this.phase === 'playing' ? { items: this.items.view(this.round.elapsed) } : {}),
      ...(pc ? { pc } : {}), ...(laptop ? { laptop } : {}),
      ...(this.phase === 'playing' && this.smashed.length ? { smashed: this.smashed } : {}), ...(this.phase === 'playing' && this.haunted.view ? { haunted: this.haunted.view } : {}),
      ...(this.phase === 'playing' && Object.keys(this.litter.left).length ? { left: this.lying } : {}),
      ...(this.phase === 'playing' && this.visit.view ? { visit: this.visit.view } : {}),
      ...(this.phase === 'playing' && this.ballot.busy ? { vote: this.ballot.view(this.round.elapsed) } : {}),
      ...(this.phase === 'playing' ? { advice: this.adviceView(), ...(this.lockup?.active ? { lockup: this.lockup.view() } : {}) } : {}),
      ...(this.phase === 'playing' && this.slaps.length ? { slaps: this.slaps.map((slap) => ({ ...slap })) } : {}),
      ...(this.phase === 'playing' && this.chatter.view() ? { chats: this.chatter.view() } : {}),
      ...(this.phase === 'won' || this.phase === 'lost' ? { recap: this.recap() } : {}),
      ...(['playing', 'won', 'lost'].includes(this.phase) ? { pages: this.notebook.view() } : {}),
    };
  }
}
