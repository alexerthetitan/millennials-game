// M-090: what every screen says about where the round stands: the one goal, the open window, the thermostat, the radiators,
// and somebody else's lecture. Pure: the phone (client/play.ts) and the TV (host/overlay.ts) show the same words.
import { HZ, type Character } from './constants.ts';
import { heaters } from './level/apartment.ts';
import { atHome, HOME } from './level/stairs.ts';
import type { Snapshot } from './protocol.ts';
import { questHint, questStep, type Step } from './quest.ts';
import { goals, lockup, monitor, ro } from './strings.ro.ts';

type State = Pick<Snapshot, 'red' | 'players' | 'windows' | 'heating' | 'temperature' | 'holdTicks'> & Partial<Pick<Snapshot, 'heat' | 'stairs' | 'advice' | 'lockup' | 'quest' | 'finale'>>;

/** The windows that open (AIRING in windows.ts, which would bring all of three.js in here). */
const PANES = 2, WINDOW_TICKS = 3 * HZ;
/** On another floor, or on the way there: the flat's radiators and thermostat are no business of theirs now. */
const climbing = (state: Pick<State, 'stairs'>) => !!state.stairs && (state.stairs.floor < HOME || !!state.stairs.walk);
/** Our flat's radiators and windows are this screen's business: at home, and on its own phone while they are still in the flat
 *  with its front door open (floor 0). */
const inFlat = (state: Pick<State, 'stairs' | 'players'>, me?: Character) => {
  const own = state.players.find((p) => p.character === me);
  return !climbing(state) || state.stairs!.floor === 0 && !!own && atHome(0, own);
};
/** From when he takes it after 16 °C until it hangs on its wall again, the thermostat has a story of its own (quest.ts). */
const astray = (state: Pick<State, 'red'>) => !!state.red && state.red.thermostat !== 'hung' && state.red.thermostat !== 'wall';

/** "Calorifere 3/8", and of 7 from 16 °C on: Andrei's is behind the red door. Nothing outside our flat. */
export function radiatorCount(state: Pick<State, 'heat' | 'stairs' | 'red' | 'players' | 'finale'>, me?: Character) {
  // M-115a: in the ending they count for nothing.
  return state.heat && !state.finale && inFlat(state, me) ? monitor.radiators(state.heat.open.length, heaters.length - (state.red ? 1 : 0)) : '';
}

/** "Geamuri 1/2": how many stand open, of those that can. Nothing outside our flat. */
export function windowCount(state: Pick<State, 'windows' | 'stairs' | 'players' | 'finale'>, me?: Character) {
  return !state.finale && inFlat(state, me) ? monitor.windows(state.windows.length, PANES) : '';
}

/** Says for WINDOW_TICKS that a window has opened; after that only the count does. One for each screen. */
export function createWindowNews() {
  let before: readonly string[] = [], until = 0;
  return (state: Pick<State, 'windows' | 'stairs' | 'players'> & Pick<Snapshot, 'tick'>, me?: Character) => {
    if (state.windows.some((room) => !before.includes(room))) until = state.tick + WINDOW_TICKS;
    before = state.windows;
    return state.windows.length && inFlat(state, me) && state.tick < until ? goals.window(state.windows.length) : '';
  };
}

/** The thermostat is not heating: what is wrong, for as long as it lasts. */
export function thermostatWarning(state: Pick<State, 'heat' | 'stairs' | 'red'>) {
  const stat = state.heat?.thermostat;
  if (!stat || astray(state) || climbing(state)) return '';
  return stat.carried ? monitor.thermostatMoving : stat.tape ? monitor.thermostatTaped : stat.on ? '' : monitor.thermostatOff;
}

/** The one thing they are after now: their step on the path (quest.ts). `me`: the phone's own player. */
export function currentGoal(state: State, me?: Character): Step {
  // M-093: locked in Baia 2, nothing else is theirs to do. Only where they are: how to get out is for them to find.
  if (state.lockup?.shut && state.players.some((p) => p.character === me && p.locked === 'in')) return { text: lockup.inside };
  return questStep(state, climbing(state), me);
}

/** M-196: what they get to read under it when they tap for it. */
export function goalHint(state: State, me?: Character): string {
  if (state.lockup?.shut && state.players.some((p) => p.character === me && p.locked === 'in')) return '';
  return questHint(state, climbing(state), me);
}

/** Somebody else's lecture, in one small line, with the seconds while they pick an answer. */
export function lectureLine(state: Pick<State, 'players' | 'advice'>, me?: Character) {
  const who = state.players.find((p) => p.held === 'lecture' && p.character !== me)?.character;
  return who ? goals.lecture(ro.characters[who], state.advice?.character === who ? state.advice.seconds : undefined) : '';
}
