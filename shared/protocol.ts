import type { HouseView } from './level/house.ts';
import type { FilmStep, FilmView } from './film.ts';
import type { ThermostatPlace } from './level/red.ts';
import type { FinaleView } from './finale.ts';
import type { Frame, MomentView } from './moment.ts';
import type { VerminView } from './vermin.ts';
import type { ChaseAct, ChaseView } from './chases.ts';
import type { Act, Character } from './constants.ts';
import type { Layout } from './level/layout.ts';
import type { RoomId } from './level/apartment.ts';
import type { ItemKind } from './level/items.ts';
import type { PlushPose } from './level/plush.ts';
import type { LampColour } from './level/lamp.ts';
import type { AditaPlace, LiftView } from './adita/story.ts';
import type { WalkView } from './level/stairs.ts';
import type { AditaSound } from './adita/lines.ts';
import type { Early } from './quest.ts';
import type { Friend } from './friends.ts';
import type { SlapSide } from './players/slap/table.ts';
import type { ActKind } from './players/acts.ts';
import type { Way } from './haunt.ts';
import type { Death } from './players/injury.ts';
import type { RedVisit } from './possessed.ts';
import type { Left } from './act1/left.ts';

export interface Intent { x: number; z: number; yaw: number }
export type Strike = { kind: 'scratch' } | ({ kind: 'pull'; /** M-201: out of a hiding place: more of the clips. */ out?: true } & Intent);
/** M-201: he tears `who` out of their hiding place, from `tick` until `until`, along `yaw`. `eyes`: the friends who would see him appear: their phones have the TV's film of it. */
export interface FlungView { who: Character; tick: number; until: number; yaw: number; eyes?: Character[]; film: NonNullable<GrabView['film']> }
export interface Player extends Intent {
  ack?: number;
  character: Character;
  connected: boolean;
  /** Seconds left before a dropped lobby player's character is freed. */
  reconnect?: number;
  /** What they play on (M-023), for the icon in the TV lobby. */
  device?: 'phone' | 'desktop';
  /** M-030 step 11, on the loading screen: pressed READY. */
  ready?: boolean;
  /** On the loading screen: this phone has the flat and only waits for READY (M-036). */
  loaded?: boolean;
  /** Sebi is walking this player out by the ear, or lecturing them. `slap` (M-061): he has just caught them. `granny` (M-106):
   *  Bunica has them by the throat, or they lie where she threw them. */
  held?: 'slap' | 'ear' | 'lecture' | 'granny';
  /** M-182: the server walks them the last steps to where a scene begins: the stick rests. */
  led?: true;
  /** M-184: they run out of the room a scene begins in (with `led`). */
  flees?: true;
  /** The bed or wardrobe this player is hiding in. */
  hidden?: string;
  /** Sebi left a sweater on them: slowed for a few seconds. M-054: from 16 °C on there is no sweater, only `cold` legs. */
  sweater?: boolean;
  cold?: boolean;
  /** M-055: locked in Baia 2, or out of it and not free yet. `flare`: the torch is charged, he runs from it. `blind`: it is dead. */
  locked?: 'in' | 'out';
  flare?: true;
  blind?: true;
  /** Caught for good: a ghost for the rest of the run. Sebi cannot see or catch them any more. */
  ghost?: boolean;
  /** M-199: how often they have torn loose from his shoulder: their own screen shows it, nobody is told. */
  hurt?: number;
  /** Ghosts: seconds until the radiator knock and the red-room ping are ready again (0: ready). */
  knockIn?: number;
  pingIn?: number;
  /** Ghosts, M-051: this floor's help is spent. */
  helped?: boolean;
  /** What they carry in their arms: Sebi's clothes, to throw on the floor as a lure. */
  carrying?: 'clothes' | 'thermostat';
  /** M-115a: how hot the thermostat has made their hand: at 1 it lets go. */
  hot?: number;
  /** Holding USE on the red room's door: 0..1 of the three seconds it takes to slip out. */
  exiting?: number;
  /** M-026: holding USE on a radiator's valve (or on the thermostat's tape): 0..1 of the way there. */
  valve?: number;
  /** M-027: the inventory, at most ITEMS.slots (only this player's phone shows it). */
  items?: ItemKind[];
  /** M-089: got Sebi talking a while ago ("Ia-l la vorbă"): not again yet. */
  talkRest?: true;
  /** M-058: slapped somebody a moment ago (no SLAP yet); got one a moment ago (nobody slaps them yet). */
  slapRest?: true;
  slapSafe?: true;
  /** M-067: what their hands have just done, at `tick`; `won`: with that they solved a puzzle. For the picture only. */
  act?: { do: ActKind; tick: number; won?: true; /** M-100: the body turns this way for it, whatever the eyes look at. */ yaw?: number };
  /** M-067: the valve they hold is a radiator's. */
  kneel?: true;
  /** M-073: the seat they sit on (shared/level/seats.ts). Their yaw is still where they look. */
  seat?: string;
}
/** M-058: `by` slaps `to`, from the press at `tick` until both clips have ended. `hit`: from the hit on, whether it met them. */
export interface SlapView { by: Character; to: Character; side: SlapSide; tick: number; hit?: boolean }

/** M-027: an item in the flat: in a piece of furniture (`in`), or lying loose (on top of a piece or on the floor). */
/** `thrown`: a lure lying where it was thrown (nobody picks it back up). */
export interface Thing { id: number; kind: ItemKind; in?: string; thrown?: boolean; x: number; z: number; y: number }
export interface SebiTvView { since: number; clip: number }
export interface ItemsView {
  /** Open furniture (container ids, shared/level/items.ts). */
  open: string[];
  things: Thing[];
  /** The living-room TV is on (a lure). M-092: Sebi's own, once a player has turned it on: since when, and the clip it began with. */
  /** M-189: `film`: the same for the living-room TV, there while it is on. */
  tv: { living: boolean; film?: SebiTvView; sebi?: SebiTvView };
  /** M-075: somebody has opened the taped carton on the balcony this round. */
  untaped?: true;
  /** The latest slam and drop (the screens play each once). */
  slam?: { id: string; tick: number };
  drop?: { x: number; z: number; tick: number };
  /** M-054: the bicycle chain on a door; the latest hit with the rolling pin, and spray (`cough`: Sebi got it). */
  chain?: { door: string; until: number };
  hit?: { x: number; z: number; tick: number };
  spray?: { x: number; z: number; tick: number; cough?: boolean };
  /** M-110: the radiator the wrench is on, since `tick`; what has just got Sebi (drawn on him while it lasts). */
  hot?: { room: string; tick: number };
  dazed?: { by: 'fuse' | 'glitter' | 'oil'; tick: number; until: number };
  /** M-126: `by` plays the saxophone from `tick` to `until`, after they have brought it up: which of the two tunes. */
  tune?: { by: Character; tick: number; until: number; take: 1 | 2 };
  /** M-192: it broke after the second and lies there, since `tick`, for good. */
  broken?: { x: number; z: number; yaw: number; tick: number };
  /** The fuse is in: every light is on until this tick. */
  fuse?: number;
  /** M-044: pages of Sebi's notebook still lying in the furniture. Which page it is, nobody knows before taking it. */
  pages?: PageThing[];
}
/** M-073: a PC while somebody uses it: who. M-125: on Marică's they play (their own page knows how it stands). M-096: `desk`: Andrei's
 *  laptop instead: a message to Proprietara. `more`: it has not been sent yet. */
export interface PcView { by: Character; more: boolean; desk?: 'andrei' }
/** M-125: Marică's PC has come on by itself: every page shows it, and nothing else moves (shared/arcade/scare.ts). `cracked`: the glass went before. */
export interface HauntedView { since: number; victim: Character; cracked?: true }
/** M-096: Proprietara at the front door, which is open from `talk` on; `line`: the latest thing she said. */
export interface VisitView { phase: 'knock' | 'talk' | 'bye' | 'slam'; since: number; line?: { id: string; tick: number } }
/** M-044: a notebook page in a piece of furniture. */
export interface PageThing { id: number; in: string; x: number; z: number; y: number }
/** M-044, for every screen: how many pages this room has found, and the last find of this round. Never the text. */
export interface PagesFound { found: number; total: number; last?: { character: Character; x: number; z: number; tick: number } }
/** M-044: a page on its finder's phone alone. */
export interface PageView { n: number; total: number; text: string }

/** M-026: the thermostat. It switches the heating on and off; Sebi turns it off at every alert and, from act 2, carries
 *  it to another room and tapes it to the wall there. */
export interface ThermostatView {
  /** The room whose wall it hangs on (the last one while it is carried or, in act 3, away behind the red door). */
  room: string;
  on: boolean;
  /** Taped to the wall: 0..1 of the tape still on (USE held pulls it off). */
  tape?: number;
  /** Sebi is carrying it to its next room. */
  carried?: boolean;
  /** M-191: he has hung it there without tape: it does not work there, it is taken off the wall (USE `take`). */
  loose?: true;
  /** M-191, before 16 °C: whose hands it is in, or where on the floor it lies. After that the red room says it (RedState). */
  by?: Character;
  at?: { x: number; z: number };
  /** Tick until which the TV shows the room it went to. */
  shown?: number;
}

/** M-033 B: the four scares of the director (server/scares.ts), and what it tells the one screen that shows one. */
export type Scare = 'mirror' | 'caught' | 'hiding' | 'tv';
export type OmenCue = 'quiet' | 'dim' | 'creak' | 'breath' | 'door';
/** `build`: it begins, nobody knows how it ends; `hit`: `variant` of the scare, now; `fade`: it was nothing (`variant`: how);
 *  `drop`: the moment has passed. */
export interface Omen {
  n: number;
  scare: Scare;
  /** `hush`: M-201, he has gone: the quiet of that page drains, as it does now and then for nothing. */
  /** `near`: M-211, a friend's scare lands: this page only hears it, in the same moment. */
  step: 'build' | 'hush' | 'hit' | 'near' | 'fade' | 'drop';
  variant?: ScareVariant | FalseVariant;
  cues?: OmenCue[];
  /** The feed, or the mirror's room; the other feeds that jitter; the hiding spot. */
  room?: RoomId;
  others?: RoomId[];
  spot?: string;
}
/** M-033 B: the black silhouette, for the one screen that shows it: at this spot (shared/level/shades.ts; on the TV for `ticks`), or gone. */
export interface Shade { n: number; spot?: string; ticks?: number }
export type ScareVariant = 'behind' | 'doorway' | 'second' | 'grab' | 'walk' | 'ghost' | 'face' | 'eye' | 'hand' | 'tile' | 'full' | 'cut';
export type FalseVariant = 'nobody' | 'silent' | 'back' | 'normal' | 'frozen' | 'door';

export interface Snapshot {
  /** M-182: what USE holds down now although it is a tap elsewhere, as `kind:id`: the next scene comes when it is done. */
  holds?: string[];
  /** M-115a: the ending, from the moment the thermostat hangs at home again. */
  finale?: FinaleView;
  /** M-115a: every screen shows one film camera, and everybody taps. M-128: or one is chased, chooses and presses, and the others watch. */
  moment?: MomentView | ChaseView;
  /** M-129: the animals before 16 °C. */
  vermin?: VerminView;
  /** M-009: the room plays without full-screen static (the TV lobby's switch). */
  calm?: boolean;
  /** M-045: this room plays without the scares. No player can choose it (Xer, 2026-12-24); only tests and sims do. */
  noScares?: boolean;
  /** M-030 step 11: 'mode' the TV's game-mode screen (no room yet); 'loading' after START until every connected
   *  player pressed READY; 'intro' (M-076) the opening scene on the TV, once per room. */
  phase: 'mode' | 'lobby' | 'select' | 'loading' | 'intro' | 'playing' | 'won' | 'lost';
  /** M-076: the opening scene, while it is still to come (`lobby`, `select`, `loading`) or on (`intro`): who is in it, and how long the TV has
   *  been playing it, ms (none: it has not begun). */
  opening?: { cast: Character[]; at?: number };
  /** M-190, `loading`: which loading screen of this room it is. */
  load?: number;
  /** M-114: the winning or the losing film, while it is on. */
  film?: FilmView;
  /** M-030 step 11: the room's mode (none on the mode screen). */
  mode?: { id: string; min: number; max: number };
  temperature: number;
  /** At least one open radiator heats this tick (the thermostat is on). */
  heating: boolean;
  /** M-026: rooms whose radiator is open, and the thermostat. */
  /** `degreeSeconds`: M-030, seconds per degree for one open radiator in this round (the pace for the player count). */
  heat?: { open: string[]; degreeSeconds?: number; /** M-196: it gets no warmer now, whatever is open: a step of the story comes first. */ capped?: true; thermostat: ThermostatView };
  /** 1 comedy, 2 unease (from 10 °C), 3 horror (from 16 °C, never back). */
  act: Act;
  /** Server tick of the 16 °C flip, once it has happened. */
  flipTick?: number;
  holdTicks: number;
  cleared: boolean;
  /** M-123: how often this game has gone on from a death. Another number: everything a screen remembers of the scene is over. */
  again?: number;
  /** Lost: the deaths to go on from, the first one first (`n`: for the `again` message). */
  choices?: { n: number; who: Character[] }[];
  /** Lost because every player became a ghost. */
  allOut?: boolean;
  /** M-115a, on a loss: he broke the thermostat. */
  broken?: true;
  tick: number;
  players: Player[];
  /** M-200: the friends nobody plays, in the flat until the flip. Never among `players`. */
  friends?: Friend[];
  /** M-074: the tick at which each resting hiding place is free again. Who is in one: `players[].hidden`. */
  rests?: Record<string, number>;
  participants?: Character[];
  /** M-159, once it is won: how each of them died last in this game, also those who were won back; they come to the party bandaged. */
  lastDeath?: Partial<Record<Character, Death>>;
  sebi?: SebiSnapshot;
  closed: string[];
  /** The door shut last was slammed: the screens swing it fast (its id stays until the next door moves). */
  slam?: string;
  dark: string[];
  /** Rooms whose window Sebi left open: each cools the flat until someone closes it. */
  windows: string[];
  /** Sebi's clothes lying on the floor (lures). */
  clothes: { id: number; x: number; z: number }[];
  /** Taps and showers left running (furniture ids). */
  water: string[];
  /** M-176: the bathtub's tap last changed at this tick, with this much water in it (metres); the screens work out the rest. */
  tub?: { at: number; level: number };
  /** The latest radiator knock by a ghost: where and at which tick (the screens play it once). */
  knock?: { room: string; tick: number };
  /** M-118: the tick something knocked behind the door that turns red later, once a round. */
  firstKnock?: number;
  /** M-161: what was heard behind the red door, and at which tick, once a game. */
  echo?: { what: 'song' | 'breath'; tick: number };
  /** M-112: the house's own events (server/house.ts). */
  house?: HouseView;
  /** From the flip on: the red door, the ice and the thermostat's whereabouts. */
  red?: RedState;
  /** The round stands still: the TV is in the F2 layout editor (dev only, M-025), or paused it (`menu`, M-046). */
  paused?: boolean | 'menu';
  /** M-027: furniture and items. */
  items?: ItemsView;
  /** M-104: the step of the path before 16 °C. */
  quest?: Early;
  /** M-032: the climb. */
  stairs?: StairsView;
  /** M-028: the "Cine a dat drumul la căldură?" vote, while it runs and while its result is shown. */
  vote?: VoteView;
  /** M-028: a lecture's take, for everyone but the lectured player to vote on (only while they pick). */
  advice?: AdviceView;
  /** M-055: somebody is locked in Baia 2, or just got out of it. */
  lockup?: LockupView;
  /** M-028: the end of a round: stars (won rounds) and the recap's titles. */
  recap?: RecapView;
  /** M-044: in a round and on its recap. */
  pages?: PagesFound;
  /** M-058: while there is one. */
  slaps?: SlapView[];
  /** M-073: only while somebody uses Marică's PC. */
  pc?: PcView;
  /** M-096: the same for Andrei's laptop. */
  laptop?: PcView;
  /** M-096: whose screens are broken for the rest of the round. */
  smashed?: ('marica' | 'andrei')[];
  /** M-130: what act 1's chases left lying about, for the rest of the game. */
  left?: Left;
  haunted?: HauntedView;
  visit?: VisitView;
  /** M-085: what players are saying, each line as long as it lasts (gone before that: cut off). */
  chats?: ChatLine[];
}
/** `id` in PLAYER_LINES (shared/player-lines.ts); `n` counts the round's lines, `tick`: when it began. */
export interface ChatLine { id: string; n: number; tick: number; by: Character }
/** M-055. `shut`: the door is locked, since `since`; `force`: how far it gives, 0 to 1; `bang`: the tick of the latest blow on it;
 *  `cut`: the walk there was cut short at this tick. */
export interface LockupView { shut?: true; since: number; force: number; bang?: number; cut?: number }
/** M-032: `floor` 0 our flat with its door open, 1–3 the themed floors, 4 floor 23, which looks like home, 5 home (the ground floor). */
export interface StairsView {
  floor: number;
  /** Tick of arrival on this floor. */
  since: number;
  /** The way up is open: every living player is on the landing with what this floor asks for. */
  gate: boolean;
  /** M-193: the room of floor 1 whose door does not open: Sebi stands behind it. */
  kept?: string;
  /** M-193: since when he lies on the half-landing under this one (FELLED). */
  fell?: number;
  /** Living players on the landing, and all of them. */
  here: number;
  all: number;
  /** M-196: who is not there yet, once somebody is. */
  missing?: Character[];
  /** M-095, floor 0: Sebi tore the thermostat out of the first one's hands at `tick`; they all fell. */
  taken?: { tick: number; cast: Character[] };
  /** M-127, on floor 0, once per game: `by` opened the building's door at `tick`: the film of the Santas, until `end` (sooner: skipped). M-192: then
   *  they lie on that landing until a new game. */
  santas?: { tick: number; by: Character; end: number };
  /** This floor's flat was entered at this tick (floor 23: its door slammed behind them). */
  hello?: number;
  /** The front door is shut. */
  shut?: true;
  /** This floor's hiding place was opened at this tick: the way up is free. Before that, on floor 2: how far they have searched
   *  the cabinet, 0 to 1. */
  done?: number;
  /** M-196: since when his note can be read: a scene that comes right after the find goes first. */
  said?: number;
  search?: number;
  /** Floor 23: the wrong things nobody has found (ANOMALIES); the last find, the `n`-th; the room a hint named at `tick`; the
   *  thing that glows (`until` a tick, or until it is found). */
  odd?: string[];
  find?: { n: number; id: string; by: Character; tick: number };
  glow?: { id: string; until?: number };
  /** M-102: they are on the stairs between two floors. */
  walk?: WalkView;
  /** M-039: Adiță on this landing. */
  adita?: AditaView;
  /** M-102, never sent: Adiță on a screen that has no picture of him; he is as solid there (adita/show.ts filter()). */
  unseen?: { now?: AditaView; before?: AditaView };
  /** M-052, on the last landing: something is in the lift, and what became of it. */
  lift?: LiftView;
  /** M-042: this floor's puzzle, and the last mistake made on it. Every screen gets the same facts (M-051). */
  puzzle?: PuzzleView;
  mistake?: MistakeView;
  /** M-056, on floor 1. */
  plush?: PlushView;
}
/** M-056: the four plush animals, in the order of PLUSH_KINDS (shared/level/plush.ts). `yaw`: atan2(dx, dz) of the way the body
 *  faces; `turn`, `nod`: the head, from there; `step`: metres walked so far; `lean`: round a corner. The server moves them; a phone
 *  holds what it is looking at. `cut`: from this tick the TV's pictures of these rooms are dark: one is about to be gone. */
export interface PlushAnimal extends Intent { pose: PlushPose; turn: number; nod: number; step: number; lean?: -1 | 1 }
export interface PlushView { animals: PlushAnimal[]; cut?: { tick: number; rooms: RoomId[] } }
/** M-042, for every screen: nobody knows more than the others (M-051). */
export type PuzzleView =
  /** M-109, the coloured lamp: its colour since tick `since`, and the colour that would help them on (`need`). `way`: x, z, x, z… in
   *  centimetres, from the lamp to what this colour leads to (shared/level/lamp.ts draws the marks along it). `handle`: the bathroom
   *  door's handle: where it lies, or who has it. `flicker`: the lamp fails since then, and changes by itself. `open`: it is on the door. */
  { kind: 'lamp'; colour: LampColour; since: number; need: LampColour; way?: readonly number[]; handle: { room: RoomId; x: number; z: number; by?: Character };
    flicker?: number; open?: true }
  /** M-049, Bunica's TV: her show, the warning (the advert is on, the lamp fails), or the adverts in the dark; `since`: the
   *  tick it began. `film`: the show or the advert was at second `from` at tick `at`; `breaks`: how many
   *  breaks of adverts there were. M-119: `off`: it went off by itself, at the end. `signal`: how much of the picture there is, 0 to 1. `aerial`: how
   *  it is turned, -1 to 1, and in whose hand. `laugh`: her last one. `key`: how many steps the string has given; `out`: since when it hangs in the
   *  cabinet's lock. `glance`: she turned her head to whoever pulled. `takes`: which neck crack, which
   *  voice and which laugh. `bolted`: she holds the living room's door shut. */
  | { kind: 'adverts'; tv: 'show' | 'warn' | 'adverts' | 'off'; since: number; film: { at: number; from: number }; breaks: number;
    granny: GrannyView; takes: [number, number, number]; bolted?: true;
    signal: number; aerial: { angle: number; by?: Character; /** M-195: let go of, it is about to turn away. */ loose?: true }; laugh?: { since: number; n: number }; key: { pull: number; out?: number; /** M-210: somebody has the string: how much of this step has come, 0 to 1. */ tug?: number; /** They pull at it while she is quiet: it does not give. */ tight?: true }; glance?: { since: number; look: number } }
  /** The padlock: open for good once the code was right; after a wrong one it takes no code until tick `wait`. `digits`: on
   *  the wall of `room`, under cockroaches (M-051): `gone` 0 to 1; which digit it is and its `place`, 1 to 3 in the code, only
   *  while it can be read. */
  | { kind: 'lock'; open: boolean; wait?: number; digits: { room: RoomId; spot: number; gone: number; place?: number; digit?: number }[] };
/** Where Bunica stands and what she does since tick `since`. `yaw`: atan2(dx, dz) of the way she faces. `look`: how far to
 *  her left her head turns in these adverts (radians). M-106: `hold`: she has `grip.who` by the throat and walks them backwards to
 *  the door; `throw`: they fly. `grip.out`: the tick of the throw. `out`: who was put out at tick `since`: thrown, or (`dark`) moved
 *  behind a black picture. M-119, the end of her evening: she has everybody in the room at once, each on their own screen: `each`: where
 *  she stands for whom; `grip`, `x`, `z`, `yaw` are for everybody else, and the TV. `aside`: thrown in that moment, true for those the TV does
 *  not show (shared/granny/attack.ts `asSeen`, `unseen`). `lurk`: out of her chair in the dark, standing. */
export interface GrannyView { act: 'sit' | 'lurk' | 'stand' | 'chase' | 'hold' | 'throw' | 'slam' | 'back' | 'down'; since: number; x: number; z: number; yaw: number; look: number;
  grip?: { who: Character; out: number }; each?: { who: Character; x: number; z: number; yaw: number }[]; out?: { who: Character; since: number; dark?: true; aside?: boolean }[] }
/** `hurry`: it brought Sebi closer. `alone`: he is about, nothing else jumps at them (no rats, M-053). */
export interface MistakeView { n: number; kind: Exclude<PuzzleView['kind'], 'lamp'>; x: number; z: number; tick: number; hurry?: boolean; alone?: boolean }
export interface AditaView {
  place: AditaPlace;
  /** The tick he came here. */
  since: number;
  /** What he is saying, since `tick`; `n` counts his lines. */
  line?: { id: AditaSound; n: number; tick: number };
  /** USE on him would get an answer now. */
  free?: boolean;
}
export interface VoteView {
  id: number;
  /** What he found: a radiator (its room) or the living-room TV. */
  reason: 'radiator' | 'tv';
  room?: string;
  /** The living players: the faces on the phones. */
  candidates: Character[];
  /** Everyone who may vote (ghosts too), and who already has. */
  voters: Character[];
  voted: Character[];
  counts: Partial<Record<Character, number>>;
  /** Seconds left to vote (0 once the result is in). */
  left: number;
  /** Called to the kitchen. `unanimous`: every vote went to them. */
  result?: Character;
  unanimous?: boolean;
  /** With the result, when known: whether the one called really did it (the recap says so; no phone shows it). */
  guilty?: boolean;
}
export interface AdviceView {
  /** The player in the lecture, and the take they are answering. */
  character: Character;
  key: string;
  index: number;
  total: number;
  topic: string;
  take: string;
  answers: [string, string];
  /** Votes for answer 0 and answer 1 so far, and who voted. */
  split: [number, number];
  voted: Character[];
  seconds?: number;
}
export type RecapTitle = 'caught' | 'snitch' | 'favorite' | 'survivor';
export interface RecapView {
  /** Won rounds: 1–3 (see STARS). */
  stars?: 1 | 2 | 3;
  /** Round length in seconds. */
  seconds: number;
  /** Who became a ghost, in order (the last one ends a lost round in the same snapshot, M-028 review). */
  ghosts?: Character[];
  titles: { key: RecapTitle; character: Character; n?: number }[];
  /** M-085: the last word (a line in PLAYER_LINES), said by the TV on the recap. */
  outro?: string;
}
export interface RedState extends RedVisit {
  /** M-115a: his last blow has it in pieces; the round is lost in a moment. */
  broken?: true;
  thermostat: ThermostatPlace;
  /** Where it lies, when it was dropped on the floor. */
  at?: { x: number; z: number };
  /** Someone has been through the red door. */
  opened: boolean;
  /** M-180: in the ending, at 21 °C: the thermostat burns and gets no warmer until the fridge is opened. */
  burns?: true;
  /** M-180: it is locked; its key, where it lies or who has it. */
  locked?: true;
  /** M-196: its key does not turn yet, whoever has it. */
  stiff?: true;
  /** Somebody has tried it since: every screen says that it wants a key. */
  tried?: true;
  key?: { x: number; z: number; y: number; by?: undefined } | { by: Character; x?: undefined };
  /** M-117: who was caught in there last, and when: black, and back at the red door. */
  caught?: { who: Character; tick: number };
  /** M-029: the living player in the red room (it lets in one at a time). */
  inside?: Character;
  /** M-115a, the ending: it does not go back on its wall yet, or it does (23 °C). */
  end?: 'low' | 'ready';
}

/** `host`: the TV's own browser tried to join as a player (M-023: the host never plays). */
export type Failure = { ok: false; error: 'wrongCode' | 'taken' | 'started' | 'needPlayer' | 'invalid' | 'host' | 'noRoom' | 'full' };
export type Result = { ok: true } | Failure;
export type JoinResult = { ok: true; token: string; character: Character | null } | Failure;
export type Destination = 'select' | 'lobby' | 'replay' | 1;
/** `clothes`: take Sebi's clothes from his dresser; `drop`: throw them on the floor; `tap`: a sink or shower. */
/** `talk`: "Ia-l la vorbă", USE on Sebi himself starts a lecture on purpose. */
/** `radiator`: hold USE on a closed radiator's valve to open it (M-026). `thermostat`: tap to switch the heating
 *  back on, hold to pull Sebi's tape off. */
export type UseKind = 'door' | 'light' | 'thermostat' | 'hide' | 'window' | 'clothes' | 'drop' | 'tap' | 'talk' | 'radiator'
  /** The red door from the hall, the door back out (held), the thermostat (out of the broken
   *  ice or off the floor), and its mount on Sebi's wall. */
  | 'red' | 'exit' | 'take' | 'hang'
  /** M-117, in the red room: search a place (held), hit the ice. */
  | 'rummage' | 'ice'
  /** M-115a: the thermostat out of the hand, to whoever is looked at. */
  | 'throw'
  /** M-027: open or shut a piece of furniture; pick an item up; put the selected item into a build spot; use the
   *  selected item; drop it (a long press on its slot). */
  | 'open' | 'pick' | 'place' | 'item' | 'discard'
  /** M-044: a page of Sebi's notebook (no bag slot). */
  | 'page'
  /** M-092: Sebi's own TV, on and off. */
  | 'tv'
  /** M-032: the flight up (everyone goes), and floor 23's wrong things. */
  | 'up' | 'anomaly'
  /** M-051: the cabinet of floor 2 (held); from floor 23 the flight down; the shut front door (it only says so). */
  | 'search' | 'down' | 'front'
  /** M-119: the dial of her TV (M-208; `aerial` in the code) and the string with the key (held). */
  | 'aerial' | 'string'
  /** M-052: the button of the lift on the last landing. */
  | 'lift'
  /** M-127: the building's door, under floor 0. */
  | 'entrance'
  /** M-109: the coloured lamp; the handle on the floor; the handle onto its door (held). */
  | 'lamp' | 'handle' | 'fit'
  /** M-039: a word with Adiță. */
  | 'adita'
  /** M-042: the padlock: opens the keypad on the phone (the code itself goes through `unlock`). */
  | 'lock'
  /** M-195: a drawn hint (`id`: which one). Only the phone that looks at it knows. */
  | 'paper'
  /** M-058: a friend (`id`: their character), with nothing else to do. */
  | 'slap'
  /** M-073: a free seat; up from it again; a PC on and off, and its one button (`hint`), from the seat in front of it: Andrei's
   *  message goes; M-125: Marică's little game was won. */
  | 'sit' | 'stand' | 'pc' | 'hint';
/** `id`: the target the phone outlined; the server takes it when it is still valid from the player's pose.
 *  `yaw`: where the player looked when the finger went down (M-091). `pitch` is ignored; kept for older clients. */
export interface UseRequest { kind: UseKind; yaw: number; id?: string; pitch?: number; slot?: number; /** With `place`: what the phone saw in that slot. */ item?: string }
export interface Commands {
  probe: (reply: () => void) => void;
  navigate: (target: Destination, reply: (result: Result) => void) => void;
  /** M-123, the TV after a loss: on from before this death. */
  again: (n: number, reply: (result: Result) => void) => void;
  restore: () => void;
  /** `hold`: USE is held down (a radiator valve, the thermostat's tape, the red room's door), `on` what (`kind:id`, M-091). `breath`: the thumb rests on the breath circle (hiding check). */
  input: (intent: Intent & { seq: number; hold?: boolean; on?: string; breath?: boolean; pitch?: number; /** M-208: where they have turned her TV's dial, -1 to 1. */ dial?: number; /** M-210: how far down their finger has her string, 0 to 1. */ pull?: number; /** M-190: the page is hidden or the phone upright: nobody sees the game on it. */ away?: boolean }) => void;
  interact: (request: UseRequest) => void;
  /** M-115a: one tap of a moment (shared/moment.ts). `at`: the tick their picture showed; `moved`: no tap, the phone or the mouse (M-115b). */
  tap: (at?: number, moved?: boolean) => void;
  /** M-128: what the chased player did in a chase (shared/chases.ts). */
  chase: (what: ChaseAct) => void;
  join: (code: string, token: string | null, reply: (result: JoinResult) => void) => void;
  pick: (character: Character, reply: (result: Result) => void) => void;
  answer: (choice: number) => void;
  /** M-044: the tap that puts the page away. */
  fold: () => void;
  /** M-042: three digits for the padlock this player stands at. */
  unlock: (digits: string) => void;
  /** Phone or laptop: sent after joining and when the player flips the switch on the join screen. */
  device: (kind: 'phone' | 'desktop') => void;
  /** A ghost's job: knock on the radiator of a room (a lure), or ping one red-room difference for the living. */
  ghost: (action: GhostAction) => void;
  /** The TV opened (true) or closed its F2 layout editor (dev only, M-025): the round stands still meanwhile. */
  edit: (on: boolean) => void;
  /** M-046: the TV pauses the round, or goes on with it. */
  pause: (on: boolean) => void;
  /** M-028: a vote in "Cine a fost?" (a living player's character), and advice in someone else's lecture (0/1). */
  vote: (character: Character) => void;
  advise: (choice: number) => void;
  /** M-030: "Ieși din cameră" from the phone menu: the lobby frees the character at once; a round keeps the seat for
   *  a rejoin with the same code (the reconnect rule), as if the phone had dropped. */
  quit: () => void;
  /** M-009 step 0: the TV's switch "no full-screen static", for every screen of the room. */
  calm: (on: boolean) => void;
  /** M-030 step 11: the TV picked a game mode (it makes the room with it). */
  mode: (id: string, reply: (result: Result) => void) => void;
  /** M-030 step 11: this phone loaded the round and pressed READY. `load`: on which loading screen (Snapshot.load, M-190). */
  ready: (load?: number) => void;
  /** The loading screen: this phone has loaded the flat. M-203, on the losing screen (without `load`): it is ready for another try. */
  loaded: (load?: number) => void;
  /** M-039: this screen has Adiță and his scare ready (or not any more). */
  adita: (ready: boolean) => void;
  /** M-061: the clips of Sebi's slap did not come: he catches without it for the rest of this round. */
  slapless: () => void;
  /** M-101, a TV: a model did not load, and why (for the server's log). */
  trouble: (text: string) => void;
  /** M-045: his face has jumped at them after the credits. */
  scared: () => void;
  /** M-205, the TV: whether the machine at `address` may be a TV too. */
  admit: (address: string, ok: boolean) => void;
  /** M-190: from the TV: begin without the phones that are not READY. */
  without: () => void;
  /** M-076: this TV began the opening scene, it is over there (or cannot be played), or somebody skipped it. */
  opening: (step: 'started' | 'over' | 'skip') => void;
  /** M-114: where this TV's winning or losing film is. */
  film: (step: FilmStep) => void;
  /** M-127: somebody skipped the film of the Santas on this TV. */
  santas: (step: 'skip') => void;
}
/** `help` (M-051): this floor's one help for the living. */
export type GhostAction = { kind: 'knock'; room: string } | { kind: 'ping' } | { kind: 'help' };
export interface Events {
  welcome: (code: string, url: string, qr: string) => void;
  /** M-205: to a page that would be a TV while another is one: it waits for ALLOW there, may come in (it loads itself again), or not. */
  claim: (answer: 'wait' | 'yes' | 'no') => void;
  /** M-205, to the TV: the address of a machine that wants to be one too; null: nobody asks. */
  asks: (address: string | null) => void;
  /** M-190: this player goes on in another tab: this page is out of the room. */
  replaced: () => void;
  /** M-101: which start of the server this is. Another one than before: the page may be from another build. */
  run: (id: string) => void;
  state: (snapshot: Snapshot) => void;
  /** Private to the lectured phone; null when there is no lecture for it. */
  lecture: (view: LectureView | null) => void;
  /** M-044: private to the finder: the page to show; null puts it away. */
  page: (view: PageView | null) => void;
  /** M-044: the pages this phone may read again in the "?" menu (from the recap on), in order. */
  pages: (texts: string[]) => void;
  /** M-033 B: private to the one screen a scare or a false alarm is for: a phone, or the TV. */
  omen: (omen: Omen) => void;
  shade: (shade: Shade) => void;
  /** The 16 °C flip: every screen plays the 1 s static now (not through the snapshot delay). */
  /** `calm` (M-009): a plain fade to black of the same length instead, no static. */
  sting: (tick: number, calm: boolean) => void;
  /** The furniture layout in force (M-025), sent first on connection and again whenever its file changes. */
  layout: (layout: Layout | null) => void;
}

export interface LectureView {
  stage: 'coming' | 'pick' | 'right' | 'full' | 'verdict' | 'grumble' | 'done';
  index: number;
  total: number;
  topic: string;
  take: string;
  answers: [string, string];
  fullTake?: string;
  seconds?: number;
  /** M-028: what the others voted Sebi would say (answer 0, answer 1), while the take is open. */
  advice?: [number, number];
}

export type LureKind = 'clothes' | 'light' | 'water' | 'radiator' | 'zara' | 'tv'
  /** M-092: his own TV. */
  | 'film';
export type SebiState = 'Routine' | 'GoToThermostat' | 'Investigate' | 'Lecture'
  | 'Debate' | 'Distracted' | 'EjectPlayer' | 'Stare' | 'Check' | 'Hunt' | 'Carry' | 'RedCheck'
  | 'Signs' | 'Tea' | 'Relocate' | 'Ceiling' | 'Stairs'
  /** M-053: on his way out of a floor he has searched. */
  | 'Leave'
  /** M-054: shut in a room by boards or a chain: at its door, banging on it. */
  | 'Locked'
  /** M-096: opens the front door to Proprietara and talks to her. */
  | 'Visitor'
  /** M-055: puts somebody into Baia 2 and locks it; goes from door to door while they are in there; runs from the light. */
  | 'LockUp' | 'Watch' | 'Flee'
  /** M-115a: at the kitchen table, with the hammer. */
  | 'Smash';
/** M-026: where Sebi is in his rhythm (see CYCLE). */
export type CyclePhase = 'calm' | 'signs' | 'hunt' | 'release';
/** M-140: he takes `who` by the ear: from `since` on he goes to `x`, `z`, `yaw`, at `hand` he has it, and at `until` he walks off with them.
 *  `film`: the TV shows it on its whole page. (Ticks.) */
export interface GrabView extends Intent { who: Character; since: number; hand: number; until: number;
  film?: { room: RoomId; since: number; until: number; from: Frame; to: Frame } }
export interface SebiSnapshot extends Intent {
  /** M-182, after 16 °C: he is on his way to where the next scene begins, or waits there. The cameras do not show him. */
  lurks?: true;
  /** M-196: out of the flat of a floor for good: he has been there. */
  spent?: true;
  state: SebiState;
  /** M-029 step 4: he is on the ceiling of `room`, staring at its camera; `zoom` while the TV fills the screen with it. */
  ceiling?: { room: RoomId; zoom: boolean };
  /** M-192: over the Santas as their film ends, `since` that tick; he runs up the stairs since `runs`, towards point `leg` of his way (santas/after.ts). */
  feast?: { since: number; leg: number; runs?: number };
  /** M-032: a floor below, out of sight. */
  away?: boolean;
  /** M-053, floors 1 to 3: he is on the stairs on his way here (the warning), in the flat, or on his way off. */
  sweep?: 'warn' | 'here' | 'leave';
  /** M-108: the same for his visits at home, and by which way he comes, or came. While he warns he is still `away`. `door`: this leaf stands open
   *  for him now. `far`: heard from outside, now and then, while he is away. */
  way?: Way;
  door?: 'front' | 'red';
  far?: { kind: 'cough' | 'steps'; tick: number };
  /** How loud his steps on the stairs are, 0 to 1 (only then). */
  steps?: number;
  /** M-054: the room he is shut in, and the tick of his latest bang on its door. */
  shut?: RoomId;
  bang?: number;
  activity: string;
  variant: number;
  alerts: number;
  nextAlert: number | null;
  visits: number;
  ejections: number;
  lectures: number;
  target: Character | null;
  speed: number;
  moving: boolean;
  seen: Character[];
  grab?: GrabView;
  flung?: FlungView;
  /** M-061: he slaps `victim`, whom he caught at `tick`: until both clips have ended (`held` goes on to the ear before that). */
  slap?: { victim: Character; tick: number;
    /** M-067: from 16 °C on: he scratches, or pulls them by the arm: `x`, `z`, `yaw`: where both clips stand, and the way out. */
    strike?: Strike };
  /** M-067: he slipped on the oil at `tick`, standing there; getting up takes him `far` metres on. For the picture only. */
  slip?: { tick: number; x: number; z: number; yaw: number; far: number };
  /** M-126: he dances to the saxophone since `tick`, standing there, for `ticks` at most: which of his two dances. */
  dance?: { tick: number; x: number; z: number; yaw: number; take: 1 | 2; ticks: number };
  /** The hiding spot he is walking to or checking: `warn` is the second before everyone inside must hold their breath. */
  check?: { spot: string; phase: 'coming' | 'warn' | 'hold' };
  /** His latest voice line (id from the voice manifest) and its running number, so each is played once. */
  /** `tick`: when he started it, so a page that was away does not play an old line late. */
  /** `soft`: played quieter (the horror act's hunt warning). */
  /** `from`: M-029's fake voice, said from another room than his (the voice plays there; the TV shows where he is). */
  /** `horror`: heard in its possessed take (M-057: settled when he starts it, so the flip to 16 °C does not change it). */
  /** `cut`: M-118: he breaks off after this many seconds. */
  /** `off`: the tick somebody cried out over it (M-140). */
  say?: { id: string; n: number; tick: number; cut?: number; off?: number; horror?: boolean; soft?: boolean; from?: { x: number; z: number } };
  /** The lure he is walking to or fixing. */
  lure?: { kind: LureKind; id: string };
  /** Seconds left of the gas bill: the safe window the TV announces. */
  left?: number;
  /** M-026: his rhythm and the seconds left of this phase (signs, hunt and tea are announced). */
  cycle?: { phase: CyclePhase; left: number };
  /** M-026: in a hunt, the room he is heading for (a phone in that room hears the chase layer). */
  heading?: RoomId;
}
