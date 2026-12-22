import { controls, redDoor, roomNames, stairwell } from './strings.ro.ts';
import { floorOf, HOME, TOP } from './level/stairs.ts';
import { CHARACTERS } from './constants.ts';
import { ro } from './strings.ro.ts';
import type { PuzzleView, SecretView, Snapshot, UseKind } from './protocol.ts';

/** Outline colours for the selected USE target. Items and hiding spots (M-006, M-007) use `neutral`. */
export const OUTLINE = { on: '#2fe37a', off: '#ff3348', neutral: '#ffd21f' } as const;
export type OutlineState = keyof typeof OUTLINE;

/** On/off objects show their state; everything without one (doors, items, hiding spots) is neutral. */
export function outlineState(kind: UseKind | 'item' | 'hide', id: string,
  state: Pick<Snapshot, 'heating' | 'dark'> & Partial<Pick<Snapshot, 'water' | 'heat'>>): OutlineState {
  // M-026: the thermostat is a target only while off or taped; a radiator only while closed.
  if (kind === 'thermostat') return state.heat?.thermostat.on && !state.heat.thermostat.tape ? 'on' : 'off';
  if (kind === 'radiator') return state.heat?.open.includes(id) ? 'on' : 'off';
  if (kind === 'light') return state.dark.includes(id as never) ? 'off' : 'on';
  // Only an open window is a target, and open is the bad state.
  if (kind === 'window') return 'off';
  if (kind === 'tap') return state.water?.includes(id) ? 'on' : 'off';
  return 'neutral';
}

/** Can a player walk up to Sebi and start a lecture ("Ia-l la vorbă")? Not while he deals with someone, stares,
 *  or reads the gas bill. Mirrors Sebi.approachable on the server. */
export function approachable(sebi: Snapshot['sebi']) {
  return !!sebi && !['EjectPlayer', 'Lecture', 'Stare', 'Stuck', 'Stairs'].includes(sebi.state) && sebi.left === undefined;
}

/** Which visible shape outlines a target: a door shows its leaf when closed and its frame when open. */
export function shapeKey(kind: UseKind | 'hide', id: string, closed: readonly string[]) {
  // M-042: the padlock's cupboard, whole.
  if (kind === 'lock') return `open:${id}`;
  if (kind === 'door') return `door:${id}:${closed.includes(id) ? 'closed' : 'open'}`;
  return `${kind}:${id}`;
}

/** Outline pulse: opacity over time (ms), one soft breath per second. */
export const PULSE = { hz: 1, min: .55, max: 1 } as const;
export function pulse(ms: number) {
  const wave = .5 - .5 * Math.cos(2 * Math.PI * PULSE.hz * ms / 1000);
  return PULSE.min + (PULSE.max - PULSE.min) * wave;
}

/** The text on the USE button: HIDE at a hiding spot, EXIT while hidden, TURN at a radiator's valve,
 *  TURN ON at a switched-off thermostat (HOLD while it is taped, ON while it works: M-030), otherwise USE. */
export function useLabel(target: { kind: UseKind | 'hide' } | undefined, hidden: boolean, taped = false, working = false) {
  if (hidden) return controls.exit;
  if (target?.kind === 'thermostat') return taped ? controls.hold : working ? controls.statOn : controls.start;
  if (target?.kind === 'radiator') return controls.turn;
  if (target?.kind === 'clothes') return controls.take;
  if (target?.kind === 'talk' || target?.kind === 'adita') return controls.talk;
  if (target?.kind === 'drop') return controls.drop;
  if (target?.kind === 'take' || target?.kind === 'page') return controls.take;
  if (target?.kind === 'hang') return controls.hang;
  if (target?.kind === 'exit') return controls.exit;
  if (target?.kind === 'lift') return controls.openUp;
  return target?.kind === 'hide' ? controls.hide : controls.use;
}

/** M-042: who knows something about this floor's puzzle, never what (the TV's line, and the other phones'). */
export function whoKnows(puzzle: PuzzleView | undefined) {
  return puzzle?.knows.length && puzzle.kind !== 'adverts' && !(puzzle.kind === 'lock' && puzzle.open) ? stairwell.knows[puzzle.kind](puzzle.knows.map((c) => ro.characters[c])) : '';
}
/** M-046: a ghost's line: the digits in order (their dots tell the place, as on the walls), or what the
 *  marks in the picture mean. */
export function ghostLine(state: Pick<Snapshot, 'stairs' | 'players' | 'tick'>, secret: SecretView | null) {
  if (!secret || !state.stairs?.puzzle) return '';
  if (secret.kind === 'toys') return stairwell.ghosts.toys;
  if (secret.kind === 'lock') return stairwell.ghosts.lock([...secret.digits].sort((a, b) => a.place - b.place).map((d) => d.digit + ' ' + '•'.repeat(d.place)));
  return puzzleLine(state, secret);
}
/** M-042: the phone's own line about the puzzle: what it alone sees, or what to mind and whom to ask. */
export function puzzleLine(state: Pick<Snapshot, 'stairs' | 'players' | 'tick'>, secret: SecretView | null) {
  const puzzle = state.stairs?.puzzle;
  if (!puzzle) return '';
  // M-049: Bunica's floor says nothing: what they see and hear is all anybody gets.
  if (puzzle.kind === 'adverts') return '';
  if (puzzle.kind === 'lock' && puzzle.open) return '';
  if (secret?.kind === 'lock') return stairwell.mine.lock(secret.digits.map((d) => roomNames[d.room]));
  if (secret?.kind === 'toys') return state.players.length > 1 ? stairwell.mine.toys : stairwell.mine.toysSolo;
  return stairwell.others[puzzle.kind] + ' · ' + whoKnows(puzzle);
}

/** Act 3's one-line objective: where the thermostat is and what to do about it. `me`: the phone's own player. */
export function redObjective(state: Pick<Snapshot, 'red' | 'players'> & Partial<Pick<Snapshot, 'heat' | 'stairs'>>, me?: string) {
  const red = state.red;
  if (!red) return '';
  // M-032: the climb, except while the thermostat lies on the floor; at home the usual lines are right again.
  const stairs = state.stairs;
  // M-052: whatever is in the lift comes first, and while it comes out there is nothing to do.
  if (stairs?.lift && !stairs.lift.open) return stairs.lift.from === undefined ? stairwell.inLift : '';
  if (stairs && stairs.floor < HOME && red.thermostat !== 'floor') {
    const { floor, here, all } = stairs, theme = floorOf(floor);
    if (stairs.gate) return stairwell.up;
    if (floor === 0) return here ? stairwell.wait(here, all) : stairwell.climb(1);
    if (floor === TOP) return stairs.spotted ? here ? stairwell.wait(here, all) : stairwell.spotted : stairs.looped ? stairwell.looped : stairwell.odd;
    return !stairs.found ? stairwell.find(floor, stairwell.goals[theme!.id]) : here ? stairwell.wait(here, all) : stairwell.back(floor);
  }
  if (red.thermostat === 'wall' || red.thermostat === 'sebi') return redDoor.taken;
  if (red.thermostat === 'ice') return red.found.length >= 3 ? redDoor.broken : redDoor.behind;
  if (red.thermostat === 'floor') return redDoor.floor;
  // Hung back: the red-door part is over. Once Sebi has switched it off, moved or taped it again, the screens show
  // that like in acts 1–2 (M-026), not "back in place".
  if (red.thermostat === 'hung') {
    const stat = state.heat?.thermostat;
    return !stat || stat.on && !stat.tape && !stat.carried && stat.room === 'sebi' ? redDoor.hung : '';
  }
  const carrier = state.players.find((p) => p.carrying === 'thermostat')?.character;
  return carrier === me ? redDoor.mine : carrier && CHARACTERS.includes(carrier) ? redDoor.carried(ro.characters[carrier]) : redDoor.floor;
}
