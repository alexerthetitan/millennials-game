export const HZ = 20;
export const TICK_MS = 1000 / HZ;
export const PORT = 3000;
export const CHARACTERS = ['alex', 'rada', 'marica', 'klax'] as const;
export type Character = (typeof CHARACTERS)[number];
export const COLORS = { alex: '#ff855b', rada: '#65e6c1', marica: '#c3a0ff', klax: '#ffd658' };
export const WALK_SPEED = 2;
/** Joystick past this share of full tilt (or Shift on a keyboard) is running: Sebi hears it from act 2 on. */
export const RUN = { threshold: .62 } as const;
export const EYE_HEIGHT = 1.53;
/** Lobby and level select keep a dropped player's character this long. */
export const RESERVE_MS = 60_000;
/** M-046: the loading screen waits this long for a dropped phone; the round then starts without it and its seat stays. */
export const LOADING_MS = 45_000;

/** The round's temperature (M-026, core loop v3: hold-to-heat is gone; open radiators heat, see HEAT). */
export const ROUND = {
  start: 0, target: 23, degreesPerStep: 1,
  /** Each open window costs a degree in this long. */
  windowTicks: 15 * HZ,
  /** Thermostat off its wall: a degree in this long. (M-209: neither this nor a window from 16 °C on.) */
  awayTicks: 20 * HZ,
  /** Finale: the flat must stay heated at 23 °C this long (thermostat on, a radiator open). Losing the heat
   *  drains it at the same speed. */
  holdTicks: 15 * HZ,
  reach: 1,
} as const;

/** M-026: the radiators. Each open one warms the flat while the thermostat is on and on a wall (n open: n times as
 *  fast). USE held on a closed valve opens it in `valveTicks`; Sebi closes one in `closeTicks`. In acts 2–3 he tapes
 *  the thermostat after moving it: `untapeTicks` of held USE pull the tape off.
 *  The TV shows the thermostat's new room for `shownTicks`. */
export const HEAT = {
  /** M-026's single pace (tests, and the default of a bare ThermalRound). A round uses PACE by player count (M-030). */
  degreeTicks: 150 * HZ, valveTicks: 2.5 * HZ, closeTicks: 2 * HZ, untapeTicks: 6 * HZ,
  shownTicks: 2 * HZ, reach: 1,
  /** An open radiator he has not seen pulls him anyway once it has been open this long (he feels the warmth). */
  noticeTicks: 45 * HZ,
  /** Rest after closing one before the next radiator can pull him. */
  restTicks: 12 * HZ,
} as const;

/** M-030 step 1: seconds per degree per open radiator, by the number of players who started the round (1, 2, 3,
 *  4+). Solo, 150 s needed ~3.8 radiators open nonstop for 15 min against Sebi closing them: it could not be won.
 *  The card's first table (55/85/120/150) ended the pacing sim's rounds at 8–10 min; these hit 10–14 min (see
 *  docs/DECISIONS.md, M-030 step 1). The 4+ value is no longer HEAT.degreeTicks. */
export const PACE = [90, 125, 140, 160] as const;
export const degreeTicksFor = (players: number, pace: readonly number[] = PACE) => pace[Math.min(pace.length, Math.max(1, Math.round(players))) - 1] * HZ;

/** The acts follow the highest temperature reached: comedy, unease from `unease`, horror from `horror` (the flip).
 *  The horror never flips back. M-209: from there nothing cools the flat, and every finished floor gives a degree (server/room.ts, `earns`). */
export const ACTS = {
  unease: 10, horror: 16,
  /** TV static on every screen at the flip. */
  stingMs: 1000,
  /** Sebi stands and stares into his room's camera right after the flip. */
  stareTicks: 4 * HZ,
} as const;
export type Act = 1 | 2 | 3;
/** M-118: the first knock from behind the door that turns red later: once a round, from this many degrees on (as notebook page 2 says). */
export const FIRST_KNOCK = 10;

export const SEBI = {
  /** `doorAhead`: how far before a door that swings towards him he opens it, metres of his way. */
  doorAhead: 1.6,
  grid: .1, walk: 1.4, response: 2.6, speedFactor: 1.1,
  /** M-026 step 9: the alert speed-up stops here (×1.25, 3.25 m/s): with the thermostat moving at every alert it
   *  used to reach 5 m/s by minute 10, far past a running player (2 m/s). */
  responseCap: 1.25,
  alerts: [5, 10, 13, 16, 19, 22, ROUND.target],
  sight: 5, darkSight: 1.2, halfCone: Math.PI / 4, investigateTicks: 3 * HZ,
} as const;

/** M-089, M-123: how hard he is before 16 °C. Nobody chooses it: the game gets harder by itself, from act 1 (easy) to act 2 (moderate);
 *  from 16 °C on the horror act's own numbers count. */
export interface Level {
  /** Seconds, [min, max], as in CYCLE: the calm between hunts, and the hunt. */
  calm: readonly [number, number];
  hunt: readonly [number, number];
  /** Nobody is caught this long after the start. */
  quietTicks: number;
  /** He goes after somebody at most this often in any CHASE_SPAN. */
  chases: number;
  /** He sees somebody use something: he comes for them, or only has a word on it. */
  strict: boolean;
  /** Whoever he let go is left alone for this long. */
  peaceTicks: number;
  /** HEAT.noticeTicks and HEAT.restTicks: how soon an open radiator pulls him wherever he is, and his rest after one. */
  noticeTicks: number;
  restTicks: number;
  /** "Cine a dat drumul la căldură?": polls in a round, by the players who started it (1, 2, 3, 4+). */
  votes: readonly [number, number, number, number];
  /** Sweaters that slow a player, for each of them. */
  sweaters: number;
  /** The degrees at which he goes to the thermostat, and from which on he moves it as well. */
  alerts: readonly number[];
  moves: number;
  /** Seconds per degree per open radiator, as PACE. */
  pace: readonly [number, number, number, number];
}
export const CHASE_SPAN = 10 * 60 * HZ;
export type Levels = Readonly<Record<1 | 2, Level>>;
const alerts = SEBI.alerts.filter((at) => at >= ACTS.unease);
export const LEVELS: Levels = {
  1: { calm: [150, 180], hunt: [20, 30], quietTicks: 150 * HZ, chases: 3, strict: false, peaceTicks: 60 * HZ,
    noticeTicks: 120 * HZ, restTicks: 60 * HZ, votes: [0, 0, 0, 0], sweaters: 0, alerts, moves: ACTS.unease, pace: [70, 90, 110, 130] },
  2: { calm: [90, 120], hunt: [20, 30], quietTicks: 0, chases: 5, strict: true, peaceTicks: 30 * HZ,
    noticeTicks: 90 * HZ, restTicks: 40 * HZ, votes: [0, 0, 1, 1], sweaters: 1, alerts, moves: ACTS.unease, pace: [80, 110, 125, 145] },
};
/** Tests and flow sims only: he is quick and strict from the first second. */
const bare: Level = { calm: [80, 110], hunt: [25, 35], quietTicks: 0, chases: 8, strict: true, peaceTicks: 4 * HZ,
  noticeTicks: HEAT.noticeTicks, restTicks: HEAT.restTicks, votes: [0, 0, 3, 3], sweaters: Infinity, alerts: SEBI.alerts, moves: ACTS.unease, pace: PACE };
export const BARE: Levels = { 1: bare, 2: { ...bare, calm: [60, 80] } };
/** M-030: the heating's pace in each act, by how many started. */
export const paceFor = (players: number, levels: Levels): [number, number, number] =>
  [degreeTicksFor(players, levels[1].pace), degreeTicksFor(players, levels[2].pace), degreeTicksFor(players)];

/** Sebi's habits (gameplay v2 §6). Act 2: he may skip a stop (`skip`) or go back to his room early (`early`), and
 *  stays `dwell` of the usual time. The sweater he leaves on a caught player slows them for `sweaterTicks`. */
export const HABIT = { early: .3, skip: .3, dwell: .7, sweaterTicks: 5 * HZ, sweaterSlow: .5,
  /** M-026 lecture cap: one lecture per player per act; a second catch is this sweater, on the spot, instead. */
  capSweaterTicks: 20 * HZ,
  /** M-089: the sweater's lines, any of them, at most once in so long. */
  sweaterLineTicks: 240 * HZ } as const;
/** How far he hears a running player (metres), per act. */
export const HEAR = { unease: 4.5, horror: 9 } as const;
/** Checking a hiding spot: a second of warning, then everyone inside holds their breath this long. */
export const CHECK = { warnTicks: HZ, holdTicks: 3 * HZ, graceTicks: HZ / 4 } as const;
/** Act 3, no routine: room to room, toward noise and heat. Torches give players away at `sight` in the dark. */
export const HUNT = {
  walk: 1.7, hallBoost: 1.35, sight: 3.5, pauseTicks: 3 * HZ, mutterSeconds: 25, heatTicks: 25 * HZ,
  // Whoever he just let go is not caught again for this long (they stand right next to him).
  spareTicks: 4 * HZ,
} as const;

/** M-026, Sebi's rhythm (fun pass B): calm (his habits) → signs (lights flicker, a warning line, the TV says so)
 *  → hunt (fast, whoever he sees is caught) → release (tea in the kitchen, nobody caught). Seconds, [min, max].
 *  In the horror act the signs are shorter and calm is shorter; outside a hunt, act 3 catches only up close. */
export const CYCLE = {
  /** The horror act's calm and hunt; before 16 °C LEVELS. */
  calm: [35, 50],
  signs: [5, 8], signsHorror: [3, 4], hunt: [20, 30], release: [30, 40],
  /** Hunting speed (m/s) in every act; the hall boost of act 3 still applies on top. */
  huntWalk: 1.9,
  /** Act 3 outside a hunt: he catches only whoever he sees this close. */
  closeCatch: 1.6,
} as const;

/** M-026 step 8, Sebi's talk budget (voice note, anti-repetition rules): at most one line per `gapTicks` (twice that
 *  in the horror act: silence is scarier); urgent lines (catches, the hunt warning) are exempt. The same line never
 *  twice within `repeatTicks`. Idle lines only with nobody within `idleRange` m, at most one per `idleTicks`. */
export const TALK = { gapTicks: 20 * HZ, horrorGapTicks: 40 * HZ, repeatTicks: 240 * HZ, idleRange: 6, idleTicks: 45 * HZ,
  /** The hunt warning in the horror act plays at this share of the volume (quieter signs). */
  softVolume: .5,
  /** Act 3: he whispers X5 at a player this close to the red door (outside it). */
  redDoorRange: 2.5,
  /** News held back by his own sentence is said when it ends, if that is within this long. */
  queueTicks: 5 * HZ,
  /** M-057: the same in the horror act, where his sentences last up to about 8 s. */
  horrorQueueTicks: 8 * HZ,
  /** M-029: the fake voice waits this long after any line of his; in the horror act a pool picks a line of at most
   *  `horrorShort` seconds (of its normal take) when it has one (the talk budget itself is halved since M-026: horrorGapTicks). */
  fakeGapTicks: 15 * HZ, horrorShort: 3 } as const;

/** M-162: what Sebi says once in act 1, to somebody this near (m). Not before `fromTicks`, nor this
 *  soon after a scare or a strange moment (`apartTicks`), nor before a hunt (`beforeTicks`). */
export const PARTING = { line: 'O3', near: 5, fromTicks: 60 * HZ, apartTicks: 10 * HZ, beforeTicks: 10 * HZ } as const;

/** M-118: Sebi in act 2 (server/dread.ts): his walk to an open radiator, times his own; how long he looks at the red door, how long it
 *  is before the next look in passing, and how near he then is (m). */
export const DREAD = { hz: HZ, hurry: 1.5, lookTicks: Math.round(1.6 * HZ), brokenTicks: Math.round(2.4 * HZ), restTicks: 25 * HZ, near: 5 } as const;

/** M-085, the players' own voices (server/chatter.ts): the gaps from the end of one line to the next (`ownGap`: of the same player,
 *  `anyGap`: of anybody), how often one line is said in a round, and how long each moment rests after a line of its own. */
export const CHATTER = { hz: HZ, ownGap: 25 * HZ, anyGap: 10 * HZ, repeats: 2,
  /** At most this many lines of one player in a round (the answer of an exchange may come on top). */
  most: 12,
  /** Cold: below this temperature, after standing still this long. */
  coldBelow: 16, stillTicks: 15 * HZ,
  /** Scared: he is this close (m) after they had not seen him for this long; `sight`: how far they see him at all. */
  close: 3.5, unseenTicks: 8 * HZ, sight: 9,
  /** A line that waits for the end of Sebi's sentence waits this long; the ear pull has lasted this long first. */
  waitTicks: 6 * HZ, longWaitTicks: 8 * HZ, earTicks: HZ, grabTicks: 11,
  /** "Somebody nearby" (m, and within earshot). */
  near: 8,
  /** Two in one room for this long; the answer comes so many seconds after the first line. */
  pairTicks: 8 * HZ, answer: .25,
  rest: { cold: 90 * HZ, scared: 60 * HZ, ear: 0, works: 20 * HZ, zara: 0, fails: 30 * HZ, win: 0, loss: 0,
    T1: 90 * HZ, T2: 60 * HZ, T3: 60 * HZ, T4: 60 * HZ, T5: 90 * HZ, T6: 60 * HZ },
} as const;

/** Lures (gameplay v2 §6b): clothes thrown on the floor, a light a player switched on, water left running. He walks
 *  over, fixes it for `fixTicks`, and ignores that kind of lure for `cooldownTicks` from the moment it pulled him
 *  (so turning the tap off before he arrives still costs the cooldown), and every lure for `gapTicks` after one
 *  ends: lures buy seconds, they do not switch him off. */
export const LURE = {
  delayTicks: 2 * HZ, fixTicks: 4 * HZ, cooldownTicks: 30 * HZ, gapTicks: 8 * HZ, lightSight: 10, piles: 3, reach: .8,
} as const;

/** M-092, Sebi's own TV (off until a player turns it on, no power from 16 °C): he goes and watches it for `watchTicks`, turns
 *  it off, and it does not pull him again for `restTicks`. Whoever is in his room when he gets there has `graceTicks` to
 *  walk out. USE reaches it from `reach` metres (nearer than that the dresser under it comes first). `clips`: their seconds. */
export const SEBI_TV = { watchTicks: 25 * HZ, restTicks: 120 * HZ, graceTicks: 5 * HZ, reach: 2, clips: [16.624, 88.541, 13.041, 14.083, 120.166] } as const;

/** Caught in Sebi's room: he chases, grabs the ear and walks the player to the hallway. */
export const EJECT = {
  chase: 2.4, grab: .7, lostTicks: 2 * HZ, rerouteTicks: HZ / 2,
  trail: .6,
  /** He gives a chase up after this long: quickly in the comedy acts, late in the horror act. */
  maxTicks: { 1: 6 * HZ, 2: 6 * HZ, 3: 12 * HZ },
} as const;

/** M-096: Proprietara at the front door. `way`: from the message to her first knock at the soonest; `hear`: from it to his setting off;
 *  `again`: between knocks; `open`: he stands there before he opens; `patience`: she waits this long; `hisStep`, `herStep`: metres
 *  from the door's middle, `…Side`: to the sides, so that she is seen past him. */
export const VISIT = {
  wayTicks: 6 * HZ, hearTicks: 1.2 * HZ, againTicks: 5 * HZ, openTicks: .5 * HZ, patienceTicks: 45 * HZ, helloTicks: 1.2 * HZ, gapTicks: .4 * HZ,
  byeTicks: 1.5 * HZ, slamTicks: 1.2 * HZ, hisStep: .85, hisSide: .17, herStep: .62, herSide: .1,
} as const;
/** Hiding under beds and in wardrobes: reach from the furniture edge. Sebi never sees a hidden player. */
/** M-074: one player per hiding place; once it is empty, nobody gets in for `restTicks`. */
export const HIDE = { reach: .7, restTicks: 20 * HZ } as const;

/** The red room (§7): `need` of the five differences crack the ice. Sebi looks in every `checkTicks`, sooner by
 *  `checkStep` per crack. Leaving before the ice is broken: hold USE on the door for `exitTicks` (it creaks).
 *  The thermostat's carrier walks at `carrySlow` of the normal speed. */
/** M-032: the stairwell. Sebi reaches the ground floor `followTicks` after the group (floors 1 to 3: SWEEP; `followSoloTicks` in a round that started
 *  with one player, M-034: a search alone takes about 108 s); the last `stepsTicks` he is on the stairs
 *  (heard, and on the stairwell camera). The timer
 *  light: on for `lightOn` seconds, off for `lightOff` */
export const STAIRS = { followTicks: 40 * HZ, followSoloTicks: 90 * HZ, stepsTicks: 7 * HZ, reach: 1.5, lightOn: 25, lightOff: 7 } as const;
/** M-102, the walk between two floors. Who is not up `waitTicks` after the first of them (`mostTicks` after they set off, if nobody is) is brought
 *  there: their screen is dark after `fadeTicks`. Whoever is on their way is waited for `graceTicks` longer. */
export const WALK = { waitTicks: 15 * HZ, mostTicks: 45 * HZ, graceTicks: 8 * HZ, fadeTicks: Math.round(.45 * HZ) } as const;
/** M-053, floors 1 to 3: Sebi comes by, searches two or three rooms and leaves. `firstTicks` after the first of them walked in he is at
 *  the door, by floor (alone: `firstSoloTicks`; the card's 75 and 100 s came after every floor was done), the last `warnTicks` of them are the warning: steps on the stairs, one line. He searches for
 *  `searchTicks` at most (a look round of `lookTicks` and one hiding place in each room, `spots` places in all) and walks out; after
 *  `quietTicks` without him the next warning may begin. The flight takes him `flightTicks` in sight, `goneTicks` on his way off;
 *  a third room comes at odds of `third`. */
export const SWEEP = {
  firstTicks: [45 * HZ, 50 * HZ, 28 * HZ], firstSoloTicks: [50 * HZ, 60 * HZ, 38 * HZ], warnTicks: 10 * HZ, quietTicks: 60 * HZ, quietSoloTicks: 80 * HZ,
  searchTicks: 26 * HZ, lookTicks: 2 * HZ, spots: 2, third: .3, flightTicks: 4 * HZ, goneTicks: 4 * HZ, spareTicks: 13 * HZ,
} as const;
/** M-108, from 16 °C until the thermostat is torn away: Sebi is out of the flat for `awayTicks`, the sign that he comes included (a round
 *  alone: `…SoloTicks`). A noise that carries `loud` metres, or a step of the quest, brings him after `stirTicks`, but not before
 *  `leastTicks` without him (the sign comes on top), and nothing within `restTicks` of a chase. The sign lasts `signTicks`, and `holdTicks` longer when somebody sees
 *  where he comes out of the pipes: then the front door's sign begins and he comes that way; his line comes `lineTicks` into it. In the flat for `searchTicks` at most, then he leaves. He turns to
 *  what he heard for `heedTicks`. A torch in his face for `glareTicks`, within `glareReach` metres and `glareAngle` radians, brings him to
 *  whoever holds it. Whoever goes behind the red door has `redTicks` before his first look in there; when one is due a visit begins with it at odds of `redOdds`. `leafTicks`: a door opens for him this long before he is in it. */
export const HAUNT = {
  awayTicks: [60 * HZ, 100 * HZ], awaySoloTicks: [70 * HZ, 110 * HZ], stirTicks: [2 * HZ, 5 * HZ], leastTicks: [45 * HZ, 65 * HZ], leastSoloTicks: [55 * HZ, 75 * HZ], restTicks: 45 * HZ,
  loud: 6, waterTicks: 8 * HZ, signTicks: [8 * HZ, 10 * HZ], holdTicks: 3 * HZ, lineTicks: 2 * HZ, searchTicks: 36 * HZ, heedTicks: .8 * HZ,
  glareTicks: .7 * HZ, glareReach: 5, glareAngle: Math.PI / 18, redTicks: 25 * HZ, redOdds: .5, leafTicks: HZ, pastTicks: 12 * HZ,
} as const;
/** M-042: one puzzle per floor of the climb. A mistake is a loud noise and brings Sebi `hurryTicks` closer, at most
 *  `hurries` times per floor (never past his last flight of steps).
 *  Adverts (M-049): GRANNY_TIMES below. `lockTicks`: the padlock's rest after a wrong code. */
export const PUZZLE = {
  hurryTicks: 5 * HZ, hurries: 3,
  /** M-051: how long a floor's opening message stays, from the first step into the flat. */
  helloTicks: 4 * HZ,
  lockTicks: 3 * HZ, lockReach: 1.15,
} as const;
/** M-051, floor 3: a light on a digit from `reach` metres at most, `angle` radians off its middle at most, drives the
 *  cockroaches off it in `clearTicks` (two lights: half of it); without light they are back after `backTicks`. The digit is
 *  read until they are on it again (`cover`, of 1 = all gone). A ghost's help: one digit bare for `helpTicks`. */
export const ROACHES = { reach: 2.5, angle: Math.PI / 9, clearTicks: 3 * HZ, backTicks: 4 * HZ, cover: .2, helpTicks: 4 * HZ } as const;
/** M-095: Sebi tears the thermostat out of their hands: the film (`filmTicks`), then dark until their eyes are open (`stillTicks` in all: until
 *  then the round stands still, the clock too). Nobody is caught before `truceTicks`. The screens say it from `sayTicks` on, for `bannerTicks`. */
/** (M-160: the scene itself is a chase now, shared/reddoor: this is what follows it: the dark, their eyes, the words.) */
export const SNATCH = { filmTicks: 0, stillTicks: Math.round(2.217 * HZ), truceTicks: Math.round(10.7 * HZ), sayTicks: Math.round(2.87 * HZ), bannerTicks: 5 * HZ } as const;
/** M-127: the Santas at the building's door: the film (`seconds`; its first `openSeconds` show who opened the door). Sebi has eaten: he is on
 *  floor 1 with no sign of him in the first `restTicks` after the film (Xer: a minute to breathe after every scene). */
export const SANTAS = { seconds: 50.375, filmTicks: Math.ceil(50.375 * HZ), openSeconds: 5, restTicks: 60 * HZ, reach: 1.15 } as const;
/** M-051, the hiding places: `holdTicks` of USE for the key in the cabinet of floor 2 (M-119: once it is out of her lap); the doors of floors 2 and 3 open after
 *  `doorTicks`; a click every `clickTicks`, heard `clickRange` metres away; the TV looks at the open place for `lookTicks`, the
 *  screens read Sebi's note for `noteTicks` and say `goOnTicks` long to go on; steps overhead from `noteTicks` on. */
export const SEARCH = { holdTicks: 1 * HZ, doorTicks: 1 * HZ, clickTicks: 1.5 * HZ, clickRange: 3, lookTicks: 3.5 * HZ, noteTicks: 3.5 * HZ, goOnTicks: 3.5 * HZ } as const;
/** M-051, floor 23: the door slams `waitTicks` after the first one is in, at the latest. No hint says
 *  where a thing is (M-104). A ghost's help: one glows for `helpTicks`. */
export const LAST = { waitTicks: 10 * HZ, helpTicks: 6 * HZ, sayTicks: 3 * HZ, breakTicks: 2.3 * HZ } as const;
/** A wrong code: every torch out for `darkTicks`, `count` rats. */
export const RATS = { darkTicks: 4 * HZ, count: 13 } as const;
/** M-109, floor 1: the coloured lamp. A press counts `pressTicks` after the last one. With nothing new found for `helpTicks`, and no
 *  press for `quietTicks`, it flickers for `flickerTicks` and stands in the colour that is needed (a ghost can make it do so once).
 *  The bathroom's door is found from `doorNear` metres; the handle goes on it while USE is held for `fitTicks`. `reach`: of the lamp.
 *  The marks come out `printEvery` ticks apart, from the lamp on, `prints` at most. */
export const LAMP = {
  reach: 1.15, pressTicks: .3 * HZ, helpTicks: 45 * HZ, /** A press this soon after it changed by itself was meant for the colour before. */ settleTicks: HZ,
  /** Whoever has the handle and does not move for this long lays it down, with others there. */ idleTicks: 40 * HZ,
  quietTicks: 8 * HZ, flickerTicks: 1.2 * HZ, doorNear: 1.1, fitTicks: 3 * HZ, handleReach: 1.2, fitReach: 1.15,
  printEvery: .08 * HZ, prints: 48,
} as const;
/** M-056, floor 1: four plush animals that walk only while no living player has them in view. `cone` radians to either side and
 *  `range` metres count as seen (wider than any phone's picture); they stay still until nobody has seen them for `calmTicks`.
 *  `near`: how close the next place may be to the player it follows, one step closer each time it was seen and left alone;
 *  never closer than the last one. `crowd`: at most two of them that close to one player (alone: `crowdSolo`).
 *  It begins with the first player `inside` metres into Sebi's room, or `lateTicks` after the bathroom opened, or once Sebi has
 *  searched the floor. The rabbit is alone until it was seen, or for `aloneTicks`; the others come `gapTicks` apart.
 *  `cutTicks`: the TV's pictures of a place go dark this long before one is suddenly there or gone, and `darkTicks` in all.
 *  `doorway`: metres that stay free to walk in every doorway. `rest`: seconds they stay at a place nobody looks at.
 *  M-109, `red`: under the lamp's red they walk and rest so many times faster, and the next one comes sooner. */
export const PLUSH = {
  cone: Math.PI / 3, range: 14, calmTicks: .6 * HZ, speed: 1.2, near: [5, 3.5, 2, 1.2], crowd: 2.5, crowdSolo: 4, inside: 1,
  lateTicks: 20 * HZ, aloneTicks: 15 * HZ, gapTicks: 12 * HZ, cutTicks: .5 * HZ, darkTicks: 1 * HZ, doorway: .7, rest: [7, 14], red: 1.7,
  /** M-109, the steps of one nobody sees: heard this far, louder and quicker with every metre; within `stepsHush` they stop dead. */
  stepsRange: 6, stepsHush: 1.7,
} as const;
/** M-208, the tuning dial of her TV (until then her aerial, M-119, whose name it keeps in the code). It and the station are at -1 to 1; `sweep`: the knob's
 *  way from the middle to one end, radians. The picture is whole within `clear` of the station and gone at `gone`: from nearly everywhere a turn says warmer or
 *  colder; `curve`: how sharply it gets better close by. `start`: how far off the station the dial is as the floor begins. Let go, the station stays `stillTicks` (`manyTicks` with more
 *  than one in her room), then leaves at `drift` a second (M-195: for the last `looseTicks` before it the set trembles), at most `far` away. In the hand it stays, alone;
 *  with others in the room it wanders at `wander`, from `manyTicks` after it was found until it is lost. A picture below `dead` for `deadTicks` (`firstTicks` until it was found once) brings the adverts;
 *  nobody loses that time with the dial in their hand. After them her show comes back `off` beside the station. `reach`: metres from the set. */
export const AERIAL = {
  clear: .14, gone: 1.5, curve: 1.6, sweep: 135 * Math.PI / 180, start: [.9, 1.1], stillTicks: 20 * HZ, manyTicks: 8 * HZ, looseTicks: 2.5 * HZ, drift: .12, far: .9, wander: .045,
  dead: .5, deadTicks: 15 * HZ, firstTicks: 45 * HZ, off: .75, reach: .6,
} as const;
/** M-119, the key on its string in her lap. She laughs for `laughTicks`, `gap` ticks (min, max) after the last time, only with a picture of at least
 *  `picture`. USE held for `pullTicks` in a laugh (or `lateTicks` after it) gets the string one of `need` steps on; one step a laugh. Held for `quietTicks` while
 *  she is quiet: the first time her head turns for `glanceTicks`, the second time she gets up. `runTicks`: the key's way along the string. */
export const KEY = {
  need: 3, laughTicks: 2.6 * HZ, firstTicks: 1 * HZ, gap: [3.4 * HZ, 6.4 * HZ], picture: .75, pullTicks: .9 * HZ, lateTicks: .5 * HZ, quietTicks: .4 * HZ,
  /** M-210: the swipe: a finger less than `slack` of its way down is not pulling yet, at `full` the step is done, in `swipeTicks` at the soonest. */
  slack: .2, full: .92, swipeTicks: .4 * HZ,
  glanceTicks: 2.2 * HZ, runTicks: .8 * HZ, reach: 1.05,
} as const;
/** M-119, the end of her evening: `waitTicks` after the cabinet opened the TV goes off; `moveTicks` into the dark she is not in her chair any more.
 *  She stands where nobody looks, `near` metres away at least, until somebody has her in view (`cone` radians to a side) for `seenTicks` or somebody walks, `lurk` ticks (min, max).
 *  Then every torch fails for `blackTicks`, and she has everybody by the throat, each on their own screen. The door is shut from the TV's end to the throw. */
export const EVENING = { waitTicks: 2.5 * HZ, leaves: .9, moveTicks: .5 * HZ, near: 1.25, away: 1.15, cone: .6, seenTicks: .25 * HZ, lurk: [1.6 * HZ, 3.2 * HZ], blackTicks: .25 * HZ } as const;
/** M-049, Bunica's evening. M-119: the adverts come when the picture dies or she is woken. `warnTicks`: the advert is heard, the lamp fails; then `advertTicks` of dark, in
 *  which moving counts after `graceTicks`. She stands up (`standTicks`), runs at `speed` m/s after whoever is nearest,
 *  takes them by the throat at `catch` metres, and gives up after `chaseTicks`. With the room empty she has
 *  `doorTicks` to get the door shut: `slamAt` into the slam (`slamTicks` long); it stays shut `boltTicks`.
 *  M-106: she holds them for `hold` ticks (shortest, longest: as long as the way to the door needs at `drag` m/s), the throw takes
 *  `throwTicks` of hers and `flyTicks` of theirs, and they are themselves again after `upTicks`. `dark`: who is put out otherwise is
 *  moved so many ticks after their picture began to go black, and sees again after so many. */
export const GRANNY_TIMES = {
  warnTicks: 1.2 * HZ, advertTicks: 6 * HZ, graceTicks: .4 * HZ,
  standTicks: 1.2 * HZ, speed: Math.min(2.6, WALK_SPEED * .9), catch: .62, chaseTicks: 10 * HZ, doorTicks: 5 * HZ,
  hold: [59, 5 * HZ], drag: 1.4, throwTicks: 6, flyTicks: 13, upTicks: 58, dark: [10, 22],
  slamAt: .5 * HZ, slamTicks: 2.8 * HZ, backTicks: 5 * HZ, downTicks: 1.5 * HZ, boltTicks: 6 * HZ,
} as const;
/** Her films, seconds. `ads`: where each break of adverts begins, one after the other. */
export const GRANNY_FILMS = { show: 141.5, ad: 20, ads: [0, 6.2, 17] } as const;
export const REDROOM = {
  checkTicks: 40 * HZ, exitTicks: 3 * HZ, carrySlow: .7, ripTicks: 1.5 * HZ, reach: 1.1,
  /** M-117: holding USE at a place where the hammer may be; from then on it glints; a ghost shows it for so long. */
  searchTicks: 1.2 * HZ, glintTicks: 45 * HZ, showTicks: 6 * HZ,
  /** Blows that break the ice, from one to the next at least, and from the press to the ice. */
  blows: 4, blowTicks: 1.1 * HZ, landTicks: 6,
  /** Caught in there: so long nothing but black, then they stand at the red door again. */
  blackTicks: 1.6 * HZ,
  /** M-123, after the power cut: so long until he fetches the thermostat. For the first `quietTicks` he keeps to a room away from them and
   *  catches nobody, then he searches the flat, once. M-182: from the cut on it stays at `homeMost` °C until the
   *  thermostat hangs at home again. */
  homeTicks: 60 * HZ, quietTicks: 25 * HZ, homeMost: ACTS.horror,
} as const;

/** Ghosts keep playing: a radiator knock (a loud lure) and a glint where the red room's hammer is, each with its own rest. */
/** `gapTicks`: no radiator knock within this long of the last one, whoever knocked (three ghosts must not pin him). */
export const GHOST = { cooldownTicks: 20 * HZ, gapTicks: 10 * HZ, speed: .7,
  /** M-051, the help per floor: how much later Sebi comes to Bunica's. */
  delayTicks: 5 * HZ } as const;

/** Caught: Sebi takes the player by the ear to the kitchen and lectures them on three of his hot takes. */
export const LECTURE = {
  /** M-089: every right answer keeps him talking (another take, about 10 s more for the others), the first wrong one is his last. */
  topics: 4, reach: 1.1,
  /** "Ia-l la vorbă": how close a player must stand to start a lecture on purpose. */
  talk: 1.3,
  pickTicks: 15 * HZ, rightTicks: 1.5 * HZ, fullTicks: 8 * HZ, verdictTicks: 10 * HZ, grumbleTicks: 5 * HZ,
  /** Sebi gives up after this long: he is busy (no alerts) for the whole lecture. */
  maxTicks: 45 * HZ,
  /** M-089: one player gets him talking ("Ia-l la vorbă") at most once in so long. */
  askTicks: 240 * HZ,
} as const;

/** M-033 B: the scare director (server/scares.ts). Ticks unless said otherwise. The lead's starting values, to tune after a playtest. */
export const SCARES = {
  /** Nothing this long after the flip; at least this long between two moments (M-112: Xer's minute); after one: no change of the flat. */
  flipTicks: 30 * HZ, gap: 60 * HZ, rest: 37 * HZ,
  /** Real scares of the four on one phone. */
  phone: 3,
  /** M-112: the TV and the mirror come after the house's eyes, or this long after the flip if nobody ever saw those; the mirror after the
   *  TV's, or this long after the eyes. */
  noEyes: 240 * HZ, noTv: 150 * HZ,
  /** From one build-up to the next, once one may come. A mirror is looked into for a moment only: `glance` after the last one is enough. */
  soon: 6 * HZ, glance: 8 * HZ,
  /** A build-up lasts this long; on a screen that has to be caught in time, `brief`. Nobody stays at a mirror for 12 s: `mirror`. */
  build: [3 * HZ, 12 * HZ], mirror: [3 * HZ, 7 * HZ], brief: [.6 * HZ, 1.9 * HZ],
  /** The mirror: looked into for `look`, within `reach` metres and `cone` radians; the real Sebi at least `away` metres off.
   *  At the end it waits `wait` for them to look again; `second`: for the second look. */
  look: 1.5 * HZ, reach: 2.6, cone: .42, away: 6, wait: 4 * HZ, second: 10 * HZ,
  /** Caught, on the walk: this long after the grab. */
  walk: [1.5 * HZ, 5 * HZ],
  /** Hiding: he is `gone` metres away, then the silence; no longer than `leave` for him to go. */
  gone: 2.5, silence: [2 * HZ, 6 * HZ], leave: 30 * HZ,
  /** M-201: so much of the silence at least before they are torn out as they come out; and so long since anything else that was a scare. */
  hush: 1 * HZ, apart: 15 * HZ,
  /** How long the TV shows him (host/omens.ts): he stands still in that room for at least this long. */
  shots: { tile: 1.2 * HZ, full: 1.2 * HZ, cut: 2.75 * HZ },
} as const;

/** M-055, caught from 16 °C on: locked in `room`. A walk there of more than `walkTicks` is cut; he puts them in within `putTicks`
 *  (boards on the door first: `breakTicks`). The door gives after `forceTicks` of held USE from inside, `outsideTicks` from the
 *  hall, both together add up; it bangs every `bangTicks`, and he hears that within `hear` metres: he stands before the door for
 *  `standTicks`. After `limitTicks` (alone: `limitSoloTicks`) he comes back in. Until then he goes from door to door (`stop`
 *  seconds at each) and is back at this one within `passTicks`. */
export const LOCKUP = {
  room: 'bath2', /** M-081: the caught player sees none of it. */ walkTicks: 7 * HZ, putTicks: 1.2 * HZ, breakTicks: 1.5 * HZ, forceTicks: 8 * HZ, /** M-093: a round of two. */ forceTwoTicks: 5 * HZ, outsideTicks: 3 * HZ, bangTicks: HZ,
  hear: 4, standTicks: 4 * HZ, limitTicks: 45 * HZ, limitSoloTicks: 60 * HZ, collectTicks: .9 * HZ, stop: [2, 3], passTicks: 15 * HZ,
  /** M-093: when the door gives he runs off, `clear` metres from it at least, and catches nobody for `awayTicks`; then he comes to look. */
  clear: 6, awayTicks: 8 * HZ,
  /** M-093: whoever he puts in there stands this near its door at most (a door is in reach from .96 m). */
  setDown: .85,
  /** At the open door he looks in for this long; nobody there: it is over. */
  lookTicks: 1.5 * HZ,
  /** The one light: on him within `angle` radians and `reach` metres for `litTicks`; then he runs (`flee` m/s), and after
   *  `fleeTicks` hunts for `hunt` seconds. `dieTicks` after it hit him (he is seen running) the torch
   *  is dead for `deadTicks`. */
  angle: Math.PI / 12, reach: 5, litTicks: .5 * HZ, flee: 4.2, dieTicks: 1.1 * HZ, fleeTicks: 5 * HZ, hunt: [20, 25], deadTicks: 25 * HZ,
  /** Once free, he does not take the same player again for this long (it was one lecture per act; the bot rounds set the number). */
  spareTicks: 240 * HZ,
  /** The calm after it, seconds. */
  calm: [35, 50],
  /** No scare of the director's until this long after they are free; the line on the phone. */
  quietTicks: 10 * HZ, sayTicks: 3 * HZ,
} as const;

/** M-033 B: the black silhouette (server/shades.ts). */
export const SHADES = {
  /** On a phone at most this long, on the TV so long, and sliding past. */
  stay: 6 * HZ, shown: Math.round(1.5 * HZ), slide: Math.round(.45 * HZ),
  /** Gone after being looked at (within `straight` radians of the middle) for so many seconds, or from `near` metres on. */
  look: [.3, 1.5], straight: .2, near: 4, far: 11,
  /** It comes this far off the middle of their picture (radians); what slides, within `sight`. */
  aside: .3, edge: 1.2, sight: .5,
  /** The real one is so many metres from it and from who sees it, where the hall is one of the two rooms. */
  away: 4,
  /** Looks for a place every so many ticks; on a phone first, after this long on the TV, and so on. */
  every: 5, patience: 30 * HZ,
  /** Taller than he is. */
  size: 1.08,
} as const;

/** M-027: openable furniture, items, the 5-slot inventory. */
export const ITEMS = {
  slots: 5,
  /** Reach to a piece of furniture's front, to an item, to where an item goes, to Sebi (tea). */
  reach: .95, pickReach: 1.1, placeReach: 1.2, giveReach: 1.8,
  /** How long the doors take to swing (the pages animate it; the server only knows open or shut). */
  swingMs: 280,
  /** M-100: USE on the fridge while the kitchen door is open: the hand goes out for `reach`, the door shuts, and after `after` the
   *  fridge opens. With somebody in the doorway they wait this long for them at most. */
  fridge: { reach: HZ * .2, after: HZ * .4, wait: HZ * 2 },
  /** A door shut within this long of opening it, or while running, is a slam (Sebi hears it this far). */
  slamTicks: HZ * .6, slamRange: 10,
  /** A dropped item: heard this far (any act). */
  dropRange: 6,
  /** What he does with each thrown item (ticks), act 3 in brackets where it differs. */
  zaraTicks: 8 * HZ, zaraHorrorTicks: 4 * HZ, foldTicks: 10 * HZ, foldHorrorTicks: 6 * HZ,
  tvFixTicks: 3 * HZ, teaTicks: 15 * HZ,
  /** The fuse: every light on for `fuseTicks`, Sebi stunned for `stunTicks`. */
  fuseTicks: 10 * HZ, stunTicks: 5 * HZ,
  /** M-110: with the wrench on it a radiator heats `wrench` times as much for the rest of the round; the oil on the floor
   *  has Sebi down for `slipTicks` (once), from `oilReach`. */
  wrench: 2, slipTicks: 5 * HZ, oilReach: .8,
  /** M-126, the saxophone: one USE plays for `saxTicks` (three times `saxPart`, the length of a dance); Sebi within `saxReach` dances to it. M-192 (Xer):
   *  it works `saxPlays` times in a game, whether he dances or not; the second ends in a squawk of `squawkTicks`, and it breaks and falls to the floor.
   *  `saxLead`: first it comes from their back to the lips. Broken off within `saxFresh` it does not count. Heard this far by him when he does not dance. */
  saxPlays: 2, saxLead: HZ, saxPart: 5.2 * HZ, saxTicks: 15.6 * HZ, squawkTicks: 2.7 * HZ, saxReach: 6, saxRange: 10, saxFresh: HZ / 2, /** He stops this far before them. */ saxStep: .9,
  /** The same item says that it is of no use here at most this often. */
  failTicks: 4 * HZ,
  /** M-054, the finds of the floors: the glitter stops him within `glitterReach` for `glitterTicks`; the cake and the jam are
   *  lures; hit with the rolling pin he stands for `hitTicks` and leaves that player alone for `hitSpareTicks`; the spray
   *  reaches `sprayReach` (`coughTicks`; on floor 3 it keeps a wall bare for `bareTicks`); the chain holds a door for
   *  `chainTicks` (a tap takes it off only after `chainFresh`), and from inside it is off in `unchainTicks` of holding USE. */
  glitterReach: 1, glitterTicks: 8 * HZ, hitTicks: 4 * HZ, hitSpareTicks: 8 * HZ,
  sprayReach: 2, coughTicks: 4 * HZ, bareTicks: 10 * HZ, chainTicks: 15 * HZ, chainFresh: HZ, unchainTicks: 3 * HZ,
} as const;

/** M-054: shut in a room, he bangs on its door every `bang` seconds; heard this far on a phone, and never silent. */
export const SHUT = { bang: [3, 5], range: 14, least: .3 } as const;

/** M-044: the pages of Sebi's notebook: `home` of them lie in the flat, in different rooms, the others further on (server/notebook.ts); the TV says who found one
 *  for `sayTicks`. One taken while Sebi was after its finder opens after `calmTicks` of peace. With an item closer than
 *  `beside` (m) the item goes first. */
export const NOTEBOOK = { pages: 6, home: 2, sayTicks: 5 * HZ, calmTicks: 3 * HZ, beside: .2 } as const;

/** M-058, a slap for a friend: USE with nothing else to do. It changes nothing in the round. `horror`: also from 16 °C on and in the
 *  stairwell. A slapper waits `restTicks`; whoever got one is left alone for `safeTicks`. Further apart than `miss` metres at the hit
 *  it misses. For the picture only: the slapper slides `slide` metres at most, whoever gets it turns `turn` radians at most.
 *  `on`: the whole thing. */
export const SLAP = { on: true as boolean, horror: false as boolean, restTicks: 20 * HZ, safeTicks: 5 * HZ, miss: 1.2, slide: .5, turn: Math.PI / 4 } as const;

/** M-061, before 16 °C a catch starts with a slap on the back of the head: the two stand still for `ticks`, then the ear (or the
 *  sweater) as ever. For the picture only: he slides `slide` metres at most. `on`: the whole thing. */
/** M-067: his attack from 16 °C on, before the ear: both stand still for `ticks`. The arm pull (`share` of the catches where it fits) needs
 *  `free` metres of floor the way he leads them, which is at most `turn` off the line from them to him. */
export const STRIKE = { ticks: 22, share: .7, free: 1.5, turn: Math.PI / 4 } as const;
/** Ticks it, and his fall on the oil, take to fade into what he does next. */
export const STRIKE_OUT = 6;
/** M-067: his fall on the oil goes this far forward as he gets up. */
export const SLIP_FAR = .75;
export const CATCH_SLAP = { on: true as boolean, ticks: 16, slide: .3 } as const;

/** M-028: "Cine a dat drumul la căldură?" When Sebi finds a radiator open (or the living TV on), every phone gets
 *  `ticks` to vote; the result stays on the screens for `showTicks`. */
/** `callTicks`: how long he goes after the one called before he gives up (a plain chase gives up in 6 s). */
export const VOTE = { ticks: 5 * HZ, showTicks: 4 * HZ, callTicks: 25 * HZ } as const;

/** M-123, how good a job it was: a star for the end of the story, two with so many returns at most, three with none and nobody dead. */
export const STARS = { returns: 2 } as const;

/** M-029, the horror act's systems. `changeTicks`: one change of the flat every 40–60 s where nobody looks; `lookRange`
 *  / `lookHalfCone`: what a phone is taken to see from another room (wider than Sebi's cone). */
export const HORROR = { changeTicks: [40 * HZ, 60 * HZ], lookRange: 12, lookHalfCone: Math.PI / 3,
  /** The fake voice: at most once per 90 s, on average 30 s after that once he is quiet. */
  fakeTicks: 90 * HZ, fakeMeanTicks: 30 * HZ,
  /** Sebi on the ceiling (§8): at most twice in act 3 (the second time at even odds); 1 s to climb, 2 s to turn his
   *  face to the camera, 2.5 s staring (the TV zooms that feed; X1), then the hunt starts from that room. */
  ceilings: 2, walkTicks: 20 * HZ, climbTicks: HZ, turnTicks: 2 * HZ, stareTicks: 2.5 * HZ, ceilingFrom: 2.2 } as const;
