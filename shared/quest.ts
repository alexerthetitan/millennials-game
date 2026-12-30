// M-104: the one lead through the round, as a path: every step is a goal or a question, never the how. When a step comes is decided
// here and nowhere else; the words are `quest` in strings.ro.ts, and goal.ts puts both on the screens.
import { HZ, KEY, REDROOM, ROUND, type Character } from './constants.ts';
import { redObjective } from './highlight.ts';
import { HOME, TOP } from './level/stairs.ts';
import type { Snapshot } from './protocol.ts';
import { KEY_LIES } from './rhythm.ts';
import { hints, quest, redDoor, ro, stairwell } from './strings.ro.ts';

/** Before 16 °C, in this order. A step that has come stays until the next one: the server keeps it, so every screen agrees. */
export const EARLY = ['cold', 'secret', 'watched', 'strange', 'stopped', /** M-130: the heat waits for somebody to go in there (server/room.ts, `coldIn`). */ 'living', 'kitchen', 'bath', 'hall',
  /** M-191: he has been in the kitchen; the thermostat is gone, and gone again; they have it; it lies somewhere. */ 'draught', 'gone', 'again', 'back', 'floor'] as const;
export type Early = (typeof EARLY)[number];
interface Flat { act: number; /** Open radiators. */ open: number; thermostat: { room: string; on: boolean; tape?: number; carried?: boolean }; /** M-180: he has switched it off and nobody has been there yet. */ stopped?: boolean }

export class EarlySteps {
  step: Early = 'cold';
  private open = 0;
  tick({ act, open, thermostat: t, stopped }: Flat) {
    // He has shut a radiator, or done something to the thermostat: nobody else does either.
    const meddled = open < this.open || !t.on || !!t.tape || !!t.carried || t.room !== 'sebi';
    if (act >= 2) this.step = stopped ? 'stopped' : 'strange';
    else if (this.step === 'secret' && meddled) this.step = 'watched';
    else if (this.step === 'cold' && open) this.step = 'secret';
    this.open = open;
  }
}

type State = Pick<Snapshot, 'red' | 'players' | 'heating' | 'temperature' | 'holdTicks'> & Partial<Pick<Snapshot, 'heat' | 'stairs' | 'quest' | 'finale'>>;
export interface Step { text: string; /** In small under it: what the stairs ask for just now. */ also?: string }

/** The red door's key is no longer where it was hidden: it fell from somebody's hand. */
export const fell = (key: { x?: number; y?: number } | undefined) => key?.y !== undefined && key.y !== KEY_LIES.y;
/** Where they are on the path. `climbing`: away from the flat; `me`: the phone's own player. */
export function questStep(state: State, climbing: boolean, me?: Character): Step {
  const where = state.red?.thermostat, stairs = state.stairs;
  if (climbing) {
    const now = redObjective(state, me);
    if (where === 'floor') return { text: now };
    if (where === 'carried') return { text: quest.home, also: now === stairwell.carryDown ? '' : now };
    // M-102: on the steps between two floors.
    if (stairs!.walk) return { text: stairwell.goal, also: now };
    // M-052: whatever is in the lift comes first.
    if (stairs!.lift && !stairs!.lift.open) return { text: now };
    // Home again, it seems: only once the door has slammed behind them.
    if (stairs!.floor === TOP) return { text: stairs!.hello === undefined ? stairwell.goal : stairs!.odd?.length ? quest.copy : now, ...(stairs!.hello !== undefined && stairs!.odd?.length ? { also: stairwell.hello.top } : {}) };
    return { text: stairwell.goal, also: now !== stairwell.goal ? now : stairs!.floor ? quest.neighbours : '' };
  }
  // M-196: what is to be done with it, from where it is just now, for as long as that lasts (a phone says each for a moment, goal.ts's screens).
  if (state.finale) {
    if (state.finale.phase === 'rush') return { text: '' };
    if (state.finale.stays) return { text: quest.out };
    // Before the first blow nothing says that he is there.
    if (where === 'table') return { text: state.finale.blows ? quest.smash : '' };
    if (where === 'floor') return { text: redDoor.floor };
    // (In the air it is on its way to the next hand.)
    if (where !== 'carried' && !state.finale.air) return { text: '' };
    return { text: state.red?.burns ? quest.cold : state.temperature >= ROUND.target ? quest.wall : quest.keep };
  }
  // M-123: nothing says that he will come for it.
  if (!where || where === 'wall') return { text: quest.early[state.quest ?? (where ? 'strange' : 'cold')] };
  if (where === 'sebi') return { text: quest.where };
  if (where === 'hung') return { text: state.heating && state.temperature >= ROUND.target ? quest.hold(Math.ceil((ROUND.holdTicks - state.holdTicks) / HZ)) : quest.most };
  if (stairs?.floor === HOME) return { text: where === 'carried' ? quest.back : redDoor.floor };
  // Behind the red door. One living player at a time goes in; to the others and on the TV the room stays a question.
  const inside = state.red!.inside;
  // M-180: only once its key lies there to be found.
  // Before that, whoever has tried the door knows that it wants one.
  if (!inside) return { text: state.red!.key ? state.red!.key.by ? state.red!.key.by === me ? quest.redDoor : quest.keyWith(ro.characters[state.red!.key.by]) : fell(state.red!.key) ? quest.keyFell : quest.key : state.red!.locked && state.red!.tried ? quest.needsKey : quest.redDoor };
  if (inside !== me) return { text: quest.inside(ro.characters[inside]) };
  return { text: where === 'carried' ? quest.leave : where === 'floor' ? redDoor.floor : state.red!.hits >= REDROOM.blows ? quest.take : quest.ice };
}

/** M-196: for whoever taps on the goal: what to look for just now, in a few words ('': the goal says it all). Same order as questStep. */
export function questHint(state: State, climbing: boolean, me?: Character): string {
  const red = state.red, where = red?.thermostat, stairs = state.stairs;
  if (climbing) {
    if (where === 'floor') return hints.floor;
    if (stairs!.walk || stairs!.gate || where === 'carried') return hints.stairs;
    if (stairs!.lift && !stairs!.lift.open) return '';
    if (stairs!.floor === TOP) return stairs!.hello === undefined ? '' : stairs!.odd?.length ? hints.top : hints.onWall;
    if (!stairs!.floor || stairs!.done !== undefined) return hints.stairs;
    const puzzle = stairs!.puzzle;
    if (puzzle?.kind === 'lamp') return puzzle.open ? hints.bathroom : puzzle.handle.by ? puzzle.handle.by === me ? hints.noHandle : stairwell.handleWith(ro.characters[puzzle.handle.by]) : puzzle.colour === 'plain' ? hints.lamp : hints.handle;
    if (puzzle?.kind === 'adverts') return puzzle.key.out !== undefined ? hints.cabinet : puzzle.tv === 'adverts' || puzzle.signal >= KEY.picture ? hints.string : hints.aerial;
    if (puzzle?.kind === 'lock') return puzzle.open ? hints.cupboard : puzzle.digits.every((d) => d.digit !== undefined) ? hints.padlock : hints.digits;
    return '';
  }
  if (state.finale) {
    if (state.finale.phase === 'rush' || state.finale.stays) return '';
    if (where === 'table') return state.finale.blows ? hints.smash : '';
    if (where === 'floor') return hints.floor;
    if (where !== 'carried') return '';
    return red!.burns ? hints.cold : state.temperature >= ROUND.target ? hints.wall : hints.keep;
  }
  if (!where || where === 'wall') return hints.early[state.quest ?? (where ? 'strange' : 'cold')];
  if (where === 'sebi') return hints.where;
  if (where === 'hung') return hints.most;
  if (stairs?.floor === HOME) return where === 'carried' ? hints.wall : hints.floor;
  const inside = red!.inside, key = red!.key;
  if (!inside) return key ? key.by ? key.by === me ? red!.stiff ? hints.stiff : hints.turn : '' : fell(key) ? hints.keyFell : hints.key : red!.locked && red!.tried ? hints.key : hints.redDoor;
  if (inside !== me) return '';
  return where === 'carried' ? hints.exit : where === 'floor' ? hints.floor : red!.hits >= REDROOM.blows ? hints.broken : red!.hammer ? hints.ice : hints.hammer;
}
