import { onStairs } from './level/apartment.ts';
import { controls, redDoor, stairwell } from './strings.ro.ts';
import { HOME, TOP } from './level/stairs.ts';
import { seatById } from './level/seats.ts';
import { placeShut } from './level/places.ts';
import { CHARACTERS, KEY, REDROOM } from './constants.ts';
import { ro } from './strings.ro.ts';
import type { PuzzleView, Snapshot, UseKind } from './protocol.ts';

/** Outline colours for the selected USE target. Items and hiding spots (M-006, M-007) use `neutral`. */
export const OUTLINE = { on: '#2fe37a', off: '#ff3348', neutral: '#ffd21f', shut: '#8d939c' } as const;
export type OutlineState = keyof typeof OUTLINE;

/** On/off objects show their state; everything without one (doors, items, hiding spots) is neutral.
 *  M-074: a hiding place nobody can go into now is grey. */
export function outlineState(kind: UseKind | 'item' | 'hide', id: string,
  state: Pick<Snapshot, 'heating' | 'dark'> & Partial<Pick<Snapshot, 'water' | 'heat' | 'players' | 'rests' | 'tick' | 'items' | 'stairs'>>): OutlineState {
  // M-026: the thermostat is a target only while off or taped; a radiator only while closed.
  if (kind === 'thermostat') return state.heat?.thermostat.on && !state.heat.thermostat.tape ? 'on' : 'off';
  if (kind === 'radiator') return state.heat?.open.includes(id) ? 'on' : 'off';
  if (kind === 'light') return state.dark.includes(id as never) ? 'off' : 'on';
  // Only an open window is a target, and open is the bad state.
  if (kind === 'window') return 'off';
  if (kind === 'tv') return (id === 'living' ? state.items?.tv.living : state.items?.tv.sebi) ? 'on' : 'off';
  if (kind === 'tap') return state.water?.includes(id) ? 'on' : 'off';
  if (kind === 'hide' && state.players && placeShut(id, state.players, state.rests, state.tick ?? 0)) return 'shut';
  // M-210: the string on the arm of her chair gives only while she laughs.
  const she = state.stairs?.puzzle;
  if (kind === 'string' && she?.kind === 'adverts') return she.laugh && (state.tick ?? 0) - she.laugh.since < KEY.laughTicks ? 'on' : 'shut';
  return 'neutral';
}

/** Can a player walk up to Sebi and start a lecture ("Ia-l la vorbă")? Not while he deals with someone, stares,
 *  or reads the gas bill. Mirrors Sebi.approachable on the server. */
export function approachable(sebi: Snapshot['sebi']) {
  return !!sebi && !['EjectPlayer', 'Lecture', 'Stare', 'Stairs', 'LockUp', 'Flee', 'Visitor'].includes(sebi.state) && sebi.left === undefined;
}

/** Which visible shape outlines a target: a door shows its leaf when closed and its frame when open. */
export function shapeKey(kind: UseKind | 'hide', id: string, closed: readonly string[]) {
  // M-042: the padlock's cupboard, whole.
  if (kind === 'lock') return `open:${id}`;
  if (kind === 'door') return `door:${id}:${closed.includes(id) ? 'closed' : 'open'}`;
  // M-073: the whole sofa for a place on it.
  if (kind === 'sit') return `sit:${seatById(id)?.piece}`;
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
export function useLabel(target: { kind: UseKind | 'hide' } | undefined, hidden: boolean, taped = false, working = false, locked = false) {
  if (hidden) return controls.exit;
  if (target?.kind === 'thermostat') return taped ? controls.hold : working ? controls.statOn : controls.start;
  if (target?.kind === 'radiator') return controls.turn;
  if (target?.kind === 'clothes') return controls.take;
  if (target?.kind === 'paper') return controls.lookAt;
  if (target?.kind === 'talk' || target?.kind === 'adita') return controls.talk;
  if (target?.kind === 'drop') return controls.drop;
  if (target?.kind === 'take' || target?.kind === 'page' || target?.kind === 'handle') return controls.take;
  if (target?.kind === 'hang') return controls.hang;
  if (target?.kind === 'exit') return controls.exit;
  if (target?.kind === 'lift') return controls.openUp;
  if (target?.kind === 'search' && !locked || target?.kind === 'rummage' || target?.kind === 'fit') return controls.hold;
  if (target?.kind === 'string') return controls.string;
  if (target?.kind === 'aerial') return controls.tune;
  if (target?.kind === 'ice') return controls.hit;
  if (target?.kind === 'sit') return controls.sit;
  if (target?.kind === 'stand') return controls.stand;
  if (target?.kind === 'pc') return controls.pc;
  return target?.kind === 'hide' ? controls.hide : controls.use;
}

/** M-051: USE on this door says that it is locked (M-109, floor 1's bathroom: it has no handle). */
export function lockedDoor(state: Pick<Snapshot, 'stairs'>, id: string) {
  const puzzle = state.stairs?.puzzle;
  // M-193: Sebi is behind that one.
  return id === 'bath' && puzzle?.kind === 'lamp' && !puzzle.open || !!state.stairs?.kept && state.stairs.kept === id;
}

/** M-196: the names of who the others wait for on the stairs. */
export const absent = (stairs: Pick<NonNullable<Snapshot['stairs']>, 'missing'>) => (stairs.missing ?? []).map((c) => ro.characters[c]);

/** Act 3's one-line objective: where the thermostat is and what to do about it. `me`: the phone's own player. */
export function redObjective(state: Pick<Snapshot, 'red' | 'players'> & Partial<Pick<Snapshot, 'heat' | 'stairs' | 'sebi'>>, me?: string) {
  const red = state.red;
  if (!red) return '';
  // M-032: the climb, except while the thermostat lies on the floor; at home the usual lines are right again.
  const stairs = state.stairs;
  // M-102: on the way to another floor; up there they wait for the rest.
  if (stairs?.walk) return stairs.here ? stairwell.wait(stairs.here, stairs.all, absent(stairs)) : stairs.walk.way === 'up' ? stairwell.climb : stairwell.descend;
  // M-052: whatever is in the lift comes first, and while it comes out there is nothing to do.
  if (stairs?.lift && !stairs.lift.open) return stairs.lift.from === undefined ? stairwell.inLift : '';
  if (stairs && stairs.floor < HOME && red.thermostat !== 'floor') {
    const { floor, here, all } = stairs;
    // M-051: nobody carries it up: what they look for is the thermostat, and what is in the way they see for themselves.
    if (floor === TOP) return stairs.odd?.length !== 0 ? stairwell.goal
      : stairs.gate ? stairwell.down : red.thermostat !== 'carried' ? stairwell.onWall : here ? stairwell.wait(here, all, absent(stairs)) : stairwell.carryDown;
    if (stairs.gate) return stairwell.up;
    // M-102: they have everything, but he is on the steps.
    if (stairs.done !== undefined && here === all && state.sebi && !state.sebi.away && onStairs(state.sebi)) return stairwell.blocked;
    if (floor && stairs.done === undefined || stairs.taken && stairs.shut) return stairwell.goal;
    return here ? stairwell.wait(here, all, absent(stairs)) : floor ? stairwell.back : stairwell.climb;
  }
  if (red.thermostat === 'wall' || red.thermostat === 'sebi') return redDoor.taken;
  if (red.thermostat === 'ice') return red.hits >= REDROOM.blows ? redDoor.broken : redDoor.taken;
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

/** M-051: what a ghost can do for the living on this floor (a key of `caught.helps`), and whether it would do anything now. */
export function helpOf(state: Pick<Snapshot, 'stairs'>): PuzzleView['kind'] | 'odd' | undefined {
  const puzzle = state.stairs?.puzzle;
  if (state.stairs?.odd?.length && state.stairs.hello !== undefined) return 'odd';
  return puzzle?.kind === 'adverts' || puzzle?.kind === 'lock' && !puzzle.open || puzzle?.kind === 'lamp' && !puzzle.open ? puzzle.kind : undefined;
}
export function helpReady(state: Pick<Snapshot, 'stairs' | 'sebi'>) {
  const puzzle = state.stairs?.puzzle;
  if (state.stairs?.odd?.length) return !state.stairs.glow;
  if (puzzle?.kind === 'lock') return puzzle.digits.some((d) => d.digit === undefined);
  if (puzzle?.kind === 'lamp') return puzzle.need !== puzzle.colour && puzzle.flicker === undefined;
  // The knock only reaches him before his last flight.
  // (M-196: nor once he has been here and does not come again.)
  return state.sebi?.state === 'Stairs' && !!state.sebi.away && !state.sebi.spent;
}
