// M-069: which face for what happens. MOOD_TABLE is the whole of it: change a mood, how strong or how long it is, or move a row up or
// down (the first row that is going on wins). How each mood looks: MOODS in shared/characters/face.ts.
import { stoodBy } from '../bystanders.ts';
import { bursting, second, times } from '../reddoor/scene.ts';
import { faceIn } from '../act1/bath.ts';
import { faceIn as faceBy } from '../act1/bill.ts';
import { faceIn as faceAt } from '../act1/slipper.ts';
import type { Mood } from '../characters/face.ts';
import { HZ, type Character } from '../constants.ts';
import { FINALE } from '../finale.ts';
import { doors, roomAt } from '../level/apartment.ts';
import { CATCH_HIT_TICKS, HIT_TICKS } from '../level/slap.ts';
import type { Player, Snapshot } from '../protocol.ts';
import { CUTS } from '../vermin.ts';
import { doing } from './moves.ts';

/** `strength` 1 unless it says so. `seconds`: how long, then the next one of its row; without it as long as it goes on. `pace`: how fast the face
 * gets there (per second), instead of its own quick rates. */
export interface Feeling { mood: Mood; strength?: number; seconds?: number; pace?: number; /** M-130, 0 to 1: how red the face has got. */ flush?: number }
const TABLE = {
  /** The round is lost. */
  lost: [{ mood: 'sad' }],
  /** M-166, the stairs: they lie there and he comes up behind them; then he has them by the shirt. */
  fallen: [{ mood: 'scared' }],
  dragged: [{ mood: 'panic' }],
  ghost: [{ mood: 'sad' }],
  /** The race of act 2: he is after them, and he has them. */
  race: [{ mood: 'scared' }],
  taken: [{ mood: 'surprised', strength: 1.25 }],
  /** Sebi's attack, from 16 °C on. */
  attack: [{ mood: 'scared', seconds: .4 }, { mood: 'pain' }],
  /** He walks them out by the ear. */
  ear: [{ mood: 'pain', strength: .7 }],
  /** His lecture in the kitchen. */
  lecture: [{ mood: 'suspicious' }],
  /** A hand has just met their face: a friend's or his. */
  slap: [{ mood: 'pain', seconds: .6 }, { mood: 'angry', seconds: 2 }],
  /** Cockroaches run up them, and they brush them off. */
  roaches: [{ mood: 'panic' }],
  /** They are off, and they look their hands over; the fright leaves the face over a second. */
  rid: [{ mood: 'worried', pace: 3 }],
  /** The lecture is behind them. */
  freed: [{ mood: 'amused', seconds: 2 }],
  /** The lights go out where they are, a door slams close by, the flat turns at 16 °C. */
  startled: [{ mood: 'surprised', seconds: .8 }, { mood: 'scared', seconds: 1.5 }],
  /** M-129: the rat jumps out at whoever opened the washing machine: whole in the first picture after the cut. Before that they only open a door. */
  rat: [{ mood: 'panic', pace: Infinity }],
  washer: [{ mood: 'neutral' }],
  /** He runs after them; from 16 °C on also: he sees them, or hunts close by. */
  chased: [{ mood: 'scared' }],
  /** M-178: any chase of the story with nothing of its own above: whoever is in it, until they are out. */
  hunted: [{ mood: 'scared' }],
  /** Their own dance after a success. */
  dance: [{ mood: 'happy' }],
  /** Before 16 °C, for everybody: a whole degree more, the wrench on a radiator. */
  success: [{ mood: 'happy', seconds: 2 }],
  /** Before 16 °C he has caught somebody else. */
  friend: [{ mood: 'amused', seconds: 2 }],
  /** He is near, his steps are heard, the lights announce his hunt. */
  near: [{ mood: 'worried' }],
  /** From 16 °C on, when nothing else is the matter. */
  horror: [{ mood: 'worried', strength: .6 }],
} as const satisfies Record<string, readonly Feeling[]>;
export type Reason = keyof typeof TABLE;
export const MOOD_TABLE: Record<Reason, readonly Feeling[]> = TABLE;
/** The win scene: in the dark before the lights, and then to its end. */
export const WIN_MOODS = { dark: 'scared', party: 'happy' } as const satisfies Record<string, Mood>;

/** M-115a: at his hammer. Low on purpose: at full strength the brows leave no eyes, seen from the film camera.
 *  Rada's brow is so light that any frown does it: a fright with the teeth showing. */
const STRAIN: Feeling = { mood: 'angry', strength: .3 }, STRAINS: Partial<Record<Character, Feeling>> = { rada: { mood: 'scared', strength: .5 } };

/** Metres. */
const NEAR = 4, SLAM = 6;
/** Seconds after the drawer: the first cockroach is on them. */
const CLIMB = .9;
/** Seconds after the last one is off: the last strokes are done. */
const RID = .85;
const CALM: Feeling = { mood: 'neutral' };
const ROWS = Object.keys(TABLE) as Reason[];
type Moment = 'slap' | 'freed' | 'startled' | 'success' | 'friend';

/** One for a screen's round: it remembers what has just happened to whom, from one snapshot to the next. */
export function createFeelings() {
  /** The first picture of the latest tick: the players of a later one are already the next tick's (interpolation.ts). `top`: whole degrees reached. */
  let last: Snapshot | undefined, top = Infinity;
  const moments = new Map<Character, Partial<Record<Moment, number>>>();
  const mark = (who: Character, what: Moment, tick: number) => { moments.set(who, { ...moments.get(who), [what]: tick }); };

  /** Once a frame, before anybody is asked for. */
  function update(state: Snapshot) {
    const was = last;
    if (was === state) return;
    if (was?.tick !== state.tick || was.phase !== state.phase) last = state;
    if (state.phase !== 'playing' || was && state.tick < was.tick) { moments.clear(); top = Infinity; }
    if (state.phase !== 'playing') return;
    const { tick, sebi, act } = state;
    // As the picture and the sound have them: by the tick of the hit.
    for (const slap of state.slaps ?? []) if (slap.hit) mark(slap.to, 'slap', slap.tick + HIT_TICKS);
    const caught = sebi?.slap;
    if (caught && !caught.strike && tick >= caught.tick + CATCH_HIT_TICKS) mark(caught.victim, 'slap', caught.tick + CATCH_HIT_TICKS);
    const degrees = Math.floor(state.temperature), warmer = degrees > top;
    top = top === Infinity ? degrees : Math.max(top, degrees);
    // What follows is a change since the last picture; after a gap, or on another floor, it is old news.
    if (!was || was.phase !== 'playing' || tick === was.tick || tick - was.tick > HZ || was.stairs?.since !== state.stairs?.since || was.stairs?.floor !== state.stairs?.floor) return;
    const everybody = (what: Moment, but?: Character) => { for (const { character } of state.players) if (character !== but) mark(character, what, tick); };
    if (act < 3) {
      if (state.items?.hot && !was.items?.hot || warmer) everybody('success');
      if (caught && caught.tick !== was.sebi?.slap?.tick) everybody('friend', caught.victim);
    } else if (was.act < 3) everybody('startled');
    const slammed = state.slam !== was.slam && doors.find((door) => door.id === state.slam)?.box;
    for (const player of state.players) {
      const before = was.players.find((p) => p.character === player.character), room = roomAt(player);
      if (before?.held === 'lecture' && !player.held && act < 3) mark(player.character, 'freed', tick);
      const dark = state.dark.includes(room) && !was.dark.includes(room) && !!before && roomAt(before) === room && !(player.act && tick - player.act.tick < 3);
      if (dark || slammed && Math.hypot(slammed.x + slammed.w / 2 - player.x, slammed.z + slammed.d / 2 - player.z) < SLAM) mark(player.character, 'startled', tick);
    }
  }

  /** Seconds since `why` began for them; undefined: it is not going on. */
  function since(why: Reason, player: Player, state: Snapshot): number | undefined {
    const { sebi } = state, on = (yes: boolean | undefined) => yes ? 0 : undefined;
    const from = (tick: number | undefined) => tick === undefined ? undefined : (state.tick - tick) / HZ;
    const rid = (it: { end?: { tick: number } } | undefined) => from(it?.end?.tick) ?? -1;
    const here = sebi && !sebi.away ? sebi : undefined, far = here ? Math.hypot(here.x - player.x, here.z - player.z) : Infinity;
    switch (why) {
      case 'lost': return on(state.phase === 'lost');
      case 'ghost': return on(player.ghost);
      case 'race': case 'taken': { if (bursting(state.moment)) return state.moment.cast?.includes(player.character) ? on(why === 'race' && second(state.moment, state.tick) > times.hit + .15) : undefined; const it = state.moment; return on(it?.kind === 'chase' && it.who === player.character && (it.id === 'bookcase' ? why === (it.end && !it.end.won ? 'taken' : 'race') : it.id === 'race' && (why === 'race' ? it.part === 'seen' || it.part === 'run' : it.part === 'taken' || it.part === 'grabbed'))); }
      case 'fallen': case 'dragged': { const it = state.moment; return on(it?.kind === 'chase' && it.id === 'stairs' && it.who === player.character && it.part === (why === 'fallen' ? 'down' : 'taken')); }
      case 'hunted': {
        const it = state.moment, g = state.stairs?.puzzle?.kind === 'adverts' ? state.stairs.puzzle.granny : undefined;
        return on(stoodBy(player.character, state) || it?.kind === 'chase' && it.who === player.character && !it.end?.won || g?.act === 'chase' && !player.hidden && Math.hypot(g.x - player.x, g.z - player.z) < NEAR);
      }
      case 'attack': if (player.held === 'granny') { const g = state.stairs?.puzzle?.kind === 'adverts' ? state.stairs.puzzle.granny : undefined; return g?.grip?.who === player.character ? from(g.since) : undefined; }
        return player.held === 'slap' && sebi?.slap?.strike && sebi.slap.victim === player.character ? from(sebi.slap.tick) : undefined;
      case 'ear': return on(player.held === 'ear');
      case 'roaches': { const it = state.vermin?.brush, t = it?.who === player.character ? from(it.since) : undefined; return t !== undefined && t >= CLIMB && !(rid(it) >= RID) ? t - CLIMB : undefined; }
      case 'rid': { const it = state.vermin?.brush; return it?.who === player.character && rid(it) >= RID ? rid(it) - RID : undefined; }
      case 'lecture': return on(player.held === 'lecture');
      case 'chased': { const { chased, scared } = doing(player, state); return on(chased || scared || state.act === 3 && !!here?.seen.includes(player.character)); }
      case 'rat': { const film = state.vermin?.film, t = film?.who === player.character ? from(film.since)! - CUTS.leap : -1; return t >= 0 ? t : undefined; }
      case 'washer': return on(state.vermin?.film?.who === player.character);
      case 'dance': return on(doing(player, state).act?.loop);
      case 'near': return on(far < NEAR || !!sebi?.steps || sebi?.sweep === 'warn' || sebi?.cycle?.phase === 'signs');
      case 'horror': return on(state.act === 3);
      default: return from(moments.get(player.character)?.[why]);
    }
  }
  function of(player: Player, state: Snapshot): Feeling {
    if (state.phase !== 'playing' && state.phase !== 'lost') return CALM;
    // M-130: the chases of act 1 have faces of their own.
    const it = state.moment?.kind === 'chase' && state.moment.who === player.character && state.phase === 'playing' ? state.moment : undefined, own = it?.id === 'bath' ? faceIn(it, state.tick) : it?.id === 'slipper' ? faceAt(it, state.tick) : it?.id === 'bill' ? faceBy(it, state.tick) : undefined;
    if (own) return own;
    if (state.moment?.kind === 'hammer' && state.moment.who === player.character) {
      const { end } = state.moment;
      // The hammer has come down; or he looks up at them from the floor.
      if (end && !end.won && state.tick >= end.tick + FINALE.strikeTicks) return { mood: 'pain', strength: .8 };
      if (end?.won && state.tick >= end.tick + FINALE.grindTicks[0]) return { mood: 'scared', strength: .8 };
      return STRAINS[player.character] ?? STRAIN;
    }
    for (const why of ROWS) {
      let t = since(why, player, state);
      if (t === undefined) continue;
      for (const feeling of MOOD_TABLE[why]) {
        if (feeling.seconds === undefined || t < feeling.seconds) return feeling;
        t -= feeling.seconds;
      }
    }
    return CALM;
  }
  return { update, of };
}
