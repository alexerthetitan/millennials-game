// M-090: what every screen says about where the round stands: the one goal, the open window, the thermostat, the radiators,
// and somebody else's lecture. Pure: the phone (client/play.ts) and the TV (host/overlay.ts) show the same words.
import { HZ, REDROOM, ROUND, type Character } from './constants.ts';
import { redObjective } from './highlight.ts';
import { heaters } from './level/apartment.ts';
import { HOME } from './level/stairs.ts';
import type { Snapshot } from './protocol.ts';
import { goals, lockup, monitor, ro, roomNames } from './strings.ro.ts';

type State = Pick<Snapshot, 'red' | 'players' | 'windows' | 'heating' | 'temperature' | 'holdTicks'> & Partial<Pick<Snapshot, 'heat' | 'stairs' | 'advice' | 'lockup'>>;

const nameOf = (room: string) => roomNames[room as keyof typeof roomNames] ?? room;
/** On another floor, or on the way there: the flat's radiators and thermostat are no business of theirs now. */
const climbing = (state: Pick<State, 'stairs'>) => !!state.stairs && state.stairs.floor < HOME;
/** From 16 °C until it hangs on its wall again, the thermostat has a story of its own (redObjective). */
const astray = (state: Pick<State, 'red'>) => !!state.red && state.red.thermostat !== 'hung';

/** "Calorifere 3/8", and of 7 from 16 °C on: Andrei's is behind the red door. Nothing on the climb. */
export function radiatorCount(state: Pick<State, 'heat' | 'stairs' | 'red'>) {
  return state.heat && !climbing(state) ? monitor.radiators(state.heat.open.length, heaters.length - (state.red ? 1 : 0)) : '';
}

/** The thermostat is not heating: what is wrong and where, for as long as it lasts. */
export function thermostatWarning(state: Pick<State, 'heat' | 'stairs' | 'red'>) {
  const stat = state.heat?.thermostat;
  if (!stat || astray(state) || climbing(state)) return '';
  return stat.carried ? monitor.thermostatMoving : stat.tape ? monitor.thermostatTaped(nameOf(stat.room)) : stat.on ? '' : monitor.thermostatOff(nameOf(stat.room));
}

/** The one thing to do now. `alarm`: an open window, before everything else in the flat. `me`: the phone's own player. */
export function currentGoal(state: State, me?: Character): { text: string; alarm?: boolean } {
  // M-093: locked in Baia 2, nothing else is theirs to do. Only where they are: how to get out is for them to find.
  if (state.lockup?.shut && state.players.some((p) => p.character === me && p.locked === 'in')) return { text: lockup.inside };
  if (climbing(state)) return { text: redObjective(state, me) };
  if (state.windows.length) return { text: goals.window(state.windows), alarm: true };
  const red = state.red?.thermostat;
  // One living player at a time goes in; the others hear who is there.
  if (red === 'ice') {
    const inside = state.red!.inside;
    return { text: state.red!.found.length >= REDROOM.need ? goals.broken : inside && inside !== me ? goals.inside(ro.characters[inside]) : goals.redDoor };
  }
  if (red && !state.stairs) {
    // Until it is out of the red room there is no climb: out with it, wherever it lies.
    if (red === 'carried' || red === 'floor') return { text: goals.broken };
    if (red === 'wall' || red === 'sebi') return { text: goals.wait };
  }
  if (astray(state)) return { text: redObjective(state, me) };
  if (state.heating && state.temperature >= ROUND.target) return { text: goals.hold(Math.ceil((ROUND.holdTicks - state.holdTicks) / HZ)) };
  const stat = state.heat?.thermostat, open = state.heat?.open.length ?? 0;
  if (!open) return { text: goals.radiators };
  if (stat && !stat.carried && stat.tape) return { text: goals.untape(nameOf(stat.room)) };
  if (stat && !stat.carried && !stat.on) return { text: goals.thermostat(nameOf(stat.room)) };
  return { text: red === 'hung' ? goals.toTheEnd : goals.toTheDoor };
}

/** Somebody else's lecture, in one small line, with the seconds while they pick an answer. */
export function lectureLine(state: Pick<State, 'players' | 'advice'>, me?: Character) {
  const who = state.players.find((p) => p.held === 'lecture' && p.character !== me)?.character;
  return who ? goals.lecture(ro.characters[who], state.advice?.character === who ? state.advice.seconds : undefined) : '';
}
