// M-058: may this player slap that one now? One rule for both: the phone asks it before it writes SLAP on the button, the
// server asks it again when the tap arrives. It reads the snapshot and nothing else.
import { ACTS, HZ, PUZZLE, RATS, SLAP, SNATCH, type Character } from '../constants.ts';
import type { Intent, Player, Snapshot } from '../protocol.ts';
import { CATCH_CLIP } from '../players/catch/table.ts';
import { SLAP_CLIP, type SlapSide } from '../players/slap/table.ts';
import { doors, inRed, onStairs, type Point } from './apartment.ts';
import { containerById, frontPoint } from './items.ts';
import { crosses, personInView } from './motion.ts';
import { PADLOCK } from './stairs.ts';

/** Ticks from the press to the hit, and to the end of both clips. */
export const HIT_TICKS = Math.round((SLAP_CLIP.hit - SLAP_CLIP.start) * HZ), CLIP_TICKS = Math.ceil((SLAP_CLIP.end - SLAP_CLIP.start) * HZ);

/** M-061: the same for Sebi's, from the catch. */
export const CATCH_HIT_TICKS = Math.round((CATCH_CLIP.hit - CATCH_CLIP.start) * HZ), CATCH_CLIP_TICKS = Math.ceil((CATCH_CLIP.end - CATCH_CLIP.start) * HZ);

/** Something else has the screens or the players' heads: a vote, a scare, a scene, a puzzle's round. */
export function busy(state: Snapshot, horror: boolean) {
  if (state.phase !== 'playing' || state.paused || state.vote || !horror && (state.act === 3 || state.stairs)) return true;
  const { stairs, tick } = state, puzzle = stairs?.puzzle, slip = stairs?.mistake;
  return state.flipTick !== undefined && tick - state.flipTick < ACTS.stareTicks || !!state.sebi?.ceiling
    || !!stairs?.taken && tick - stairs.taken.tick < SNATCH.truceTicks || !!stairs?.lift && !stairs.lift.open
    || slip?.kind === 'lock' && tick - slip.tick < RATS.darkTicks
    || puzzle?.kind === 'rainbow' && !puzzle.open && puzzle.phase !== 'idle' || puzzle?.kind === 'adverts' && puzzle.tv !== 'show';
}
/** Out of the game for a slap, on either end of it. */
export const barred = (p: Player) => !p.connected || !!p.hidden || !!p.seat || !!p.ghost || !!p.held || p.locked === 'in' || !!p.sweater
  || p.valve !== undefined || p.exiting !== undefined || inRed(p);
function atPadlock(state: Snapshot, at: Point) {
  const puzzle = state.stairs?.puzzle, lock = puzzle?.kind === 'lock' && !puzzle.open && !onStairs(at) ? containerById(PADLOCK) : undefined;
  if (!lock) return false;
  const front = frontPoint(lock);
  return Math.hypot(front.x - at.x, front.z - at.z) <= PUZZLE.lockReach;
}
/** A shut door between the two (walls: personInView). */
const doorBetween = (state: Snapshot, a: Point, b: Point) => doors.some((door) => state.closed.includes(door.id) && crosses(a, b, door.box));

/** `at`: where the slapper stands and looks (a phone knows better than its last snapshot). What USE would do here comes first:
 *  that is the caller's to ask. `horror`: SLAP.horror (tests ask for both). */
export function maySlap(state: Snapshot, by: Character, at: Intent, to: Character, horror: boolean = SLAP.horror): boolean {
  if (!SLAP.on || by === to || busy(state, horror)) return false;
  const me = state.players.find((p) => p.character === by), other = state.players.find((p) => p.character === to);
  if (!me || !other || barred(me) || barred(other) || inRed(at) || me.carrying || me.slapRest || other.slapSafe) return false;
  // One slap at a time for a body: neither of them is in the middle of another.
  if (state.slaps?.some((s) => [s.by, s.to].some((who) => who === by || who === to))) return false;
  if (atPadlock(state, at) || atPadlock(state, other)) return false;
  return !!personInView(at, at.yaw, [other]) && !doorBetween(state, at, other);
}

/** Across the face from the front half of where they look, on the back of the head from behind. */
export function slapSide(by: Point, to: Intent): SlapSide {
  return -Math.sin(to.yaw) * (by.x - to.x) - Math.cos(to.yaw) * (by.z - to.z) > 0 ? 'face' : 'back';
}

/** The slaps that land between two snapshots. A picture is drawn 100 ms after its snapshot came: so is this. */
export function landing(before: Snapshot, now: Snapshot) {
  return (now.slaps ?? []).filter((s) => { const at = s.tick + HIT_TICKS + 2; return s.hit && before.tick < at && now.tick >= at; });
}
/** M-061: whom Sebi's hand meets between two snapshots, as late as the picture. */
export function smacked(before: Snapshot, now: Snapshot): Character | undefined {
  const slap = now.sebi?.slap, at = slap && slap.tick + CATCH_HIT_TICKS + 2;
  // M-067: from 16 °C on it is another attack, without a smack.
  return at !== undefined && !slap!.strike && before.tick < at && now.tick >= at ? slap!.victim : undefined;
}
