// M-090: what every screen says about where the round stands: the one goal, the open window, the thermostat, the radiators,
// and somebody else's lecture. Pure: the phone (client/play.ts) and the TV (host/overlay.ts) show the same words.
import { HZ, REDROOM, ROUND, type Character } from './constants.ts';
import { redObjective } from './highlight.ts';
import { heaters } from './level/apartment.ts';
import { HOME, TOP } from './level/stairs.ts';
import type { Snapshot } from './protocol.ts';
import { goals, lockup, monitor, ro, stairwell } from './strings.ro.ts';

type State = Pick<Snapshot, 'red' | 'players' | 'windows' | 'heating' | 'temperature' | 'holdTicks'> & Partial<Pick<Snapshot, 'heat' | 'stairs' | 'advice' | 'lockup'>>;

/** The windows that open (AIRING in windows.ts, which would bring all of three.js in here). */
const PANES = 2, WINDOW_TICKS = 3 * HZ;
/** On another floor, or on the way there: the flat's radiators and thermostat are no business of theirs now. */
const climbing = (state: Pick<State, 'stairs'>) => !!state.stairs && (state.stairs.floor < HOME || !!state.stairs.walk);
/** From 16 °C until it hangs on its wall again, the thermostat has a story of its own (redObjective). */
const astray = (state: Pick<State, 'red'>) => !!state.red && state.red.thermostat !== 'hung';

/** "Calorifere 3/8", and of 7 from 16 °C on: Andrei's is behind the red door. Nothing on the climb. */
export function radiatorCount(state: Pick<State, 'heat' | 'stairs' | 'red'>) {
  return state.heat && !climbing(state) ? monitor.radiators(state.heat.open.length, heaters.length - (state.red ? 1 : 0)) : '';
}

/** "Geamuri 1/2": how many stand open, of those that can. Nothing on the climb. */
export function windowCount(state: Pick<State, 'windows' | 'stairs'>) {
  return climbing(state) ? '' : monitor.windows(state.windows.length, PANES);
}

/** Says for WINDOW_TICKS that a window has opened; after that only the count does. One for each screen. */
export function createWindowNews() {
  let before: readonly string[] = [], until = 0;
  return (state: Pick<State, 'windows' | 'stairs'> & Pick<Snapshot, 'tick'>) => {
    if (state.windows.some((room) => !before.includes(room))) until = state.tick + WINDOW_TICKS;
    before = state.windows;
    return state.windows.length && !climbing(state) && state.tick < until ? goals.window(state.windows.length) : '';
  };
}

/** The thermostat is not heating: what is wrong, for as long as it lasts. */
export function thermostatWarning(state: Pick<State, 'heat' | 'stairs' | 'red'>) {
  const stat = state.heat?.thermostat;
  if (!stat || astray(state) || climbing(state)) return '';
  return stat.carried ? monitor.thermostatMoving : stat.tape ? monitor.thermostatTaped : stat.on ? '' : monitor.thermostatOff;
}

/** The one thing to do now. `also`: the climb's next step, in small,
 *  under a goal that stays the same. `me`: the phone's own player. */
export function currentGoal(state: State, me?: Character): { text: string; also?: string } {
  // M-093: locked in Baia 2, nothing else is theirs to do. Only where they are: how to get out is for them to find.
  if (state.lockup?.shut && state.players.some((p) => p.character === me && p.locked === 'in')) return { text: lockup.inside };
  if (climbing(state)) {
    const now = redObjective(state, me), where = state.red?.thermostat, { floor, odd } = state.stairs!;
    // Until they have it (on floor 23: until it can be taken) they look for it, whatever is in the way.
    if ((where === 'sebi' || where === 'hidden') && !(floor === TOP && odd?.length === 0)) return { text: stairwell.goal, also: now === stairwell.goal ? '' : now };
    return { text: now };
  }
  const red = state.red?.thermostat;
  if (red === 'wall' || red === 'sebi') return { text: goals.wait };
  // Until it is out of the red room there is no climb. One living player at a time goes in and is told what to do; to the
  // others and on the TV the room stays a question.
  if (red && red !== 'hung' && !state.stairs) {
    const inside = state.red!.inside;
    if (!inside) return { text: goals.redDoor };
    if (inside !== me) return { text: goals.inside(ro.characters[inside]) };
    return { text: red === 'carried' ? goals.out : red === 'floor' || state.red!.found.length >= REDROOM.need ? goals.take : goals.look };
  }
  if (astray(state)) return { text: redObjective(state, me) };
  if (state.heating && state.temperature >= ROUND.target) return { text: goals.hold(Math.ceil((ROUND.holdTicks - state.holdTicks) / HZ)) };
  const stat = state.heat?.thermostat, open = state.heat?.open.length ?? 0;
  if (!open) return { text: goals.radiators };
  if (stat && !stat.carried && stat.tape) return { text: goals.untape };
  if (stat && !stat.carried && !stat.on) return { text: goals.thermostat };
  return { text: red === 'hung' ? goals.toTheEnd : goals.toTheDoor };
}

/** Somebody else's lecture, in one small line, with the seconds while they pick an answer. */
export function lectureLine(state: Pick<State, 'players' | 'advice'>, me?: Character) {
  const who = state.players.find((p) => p.held === 'lecture' && p.character !== me)?.character;
  return who ? goals.lecture(ro.characters[who], state.advice?.character === who ? state.advice.seconds : undefined) : '';
}
