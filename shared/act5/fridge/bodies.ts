// M-169: the two of them in chase 11, worked out by every screen for itself from the snapshot: one film with two ends (tools/moves/fridge), both
// bodies and the fridge on one clock and from one place, so that the palms lie on the door wherever it is.
import * as THREE from 'three';
import { HZ, TICK_MS, type Character } from '../../constants.ts';
import type { ChaseView } from '../../chases.ts';
import type { Catching } from '../../players/catching.ts';
import type { Intent, Snapshot } from '../../protocol.ts';
import { createClips, fetchClips, type Catcher, type SlapClip, type SlapClips } from '../../players/slaps.ts';
import type { SlapPose } from '../../players/slapping.ts';
import { leafAt, SPOT, tiltAt, type End } from './fall.ts';
import { atFridge, secondOf } from './stage.ts';

/** A sketch: only Alex so far. */
const FILES: Partial<Record<Catcher, string>> = { sebi: new URL('./moves/sebi.glb', import.meta.url).href, alex: new URL('./moves/alex.glb', import.meta.url).href };
const createFridgeClips = () => createClips<Catcher>((who) => FILES[who] ? fetchClips(FILES[who]) : Promise.resolve<SlapClips>(new Map()), 'no clips for the fridge');
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** Seconds one end of the film takes to go over into the other, and how much faster than itself it may run to catch up. */
const OVER = .22, HURRY = 2;
const CLIP = { saved: 'FridgeSaved', missed: 'FridgeMissed' } as const;

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** Two clips of the same bones as one: `share` of the second. */
function between(a: SlapClip, b: SlapClip, share: number): SlapClip {
  const other = new Map(a.map((track) => [track.bone + track.what, track]));
  return b.map((track) => {
    const was = other.get(track.bone + track.what);
    return !was ? track : { ...track, at: (t: number) => { const from = [...Array.from(was.at(t))], to = track.at(t); return track.what === 'position' ? from.map((v, n) => mix(v, to[n], share)) : qa.fromArray(from).slerp(qb.fromArray(Array.from(to)), share).toArray(); } };
  });
}
/** Which of the two ends it is on its way to: until a press is known, on as it was. */
function endOf(it: ChaseView): End {
  if (it.part === 'under') return 'missed';
  if (it.part !== 'push') return 'saved';
  return [...it.marks ?? []].reverse().find((mark) => mark.hit !== undefined)?.hit === false ? 'missed' : 'saved';
}
export interface FridgeScene extends Catching { /** Radians: the fridge over to the table's side, and its door open. */ tilt: number; leaf: number }

export function createFridgeBodies() {
  const { want, clip } = createFridgeClips();
  let seen = { tick: -1, now: 0 }, part = '', from = 0, g = 0, at = 0, end: End = 'saved', other: { end: End; g: number } | undefined;
  return { want, update(state: Snapshot, now: number, drawn: (who: Character) => Intent | undefined): FridgeScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && atFridge(state.moment) ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) { part = ''; other = undefined; return undefined; }
    // Between two of the server's ticks it goes on; in slow motion the ticks themselves are in between.
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + Math.max(0, Math.min(1, (now - seen.now) / TICK_MS));
    if (!part) { g = secondOf(it, tick, 2.6); at = tick; end = endOf(it); }
    if (part !== it.part) { part = it.part; from = g; }
    // A press that came early or late: it catches up, and never goes back.
    g = Math.max(g, Math.min(secondOf(it, tick, from), g + Math.max(0, tick - at) / HZ * HURRY)); at = tick;
    const to = endOf(it);
    if (to !== end) { other = { end, g }; end = to; }
    const share = other ? smooth((g - other.g) / OVER) : 1, you = drawn(it.who) ?? state.players.find((p) => p.character === it.who), was = share < 1 ? other!.end : undefined;
    const pose = (who: Catcher, body: Intent): SlapPose | undefined => {
      const out = it.part === 'out' && who !== 'sebi', mine = clip(who, out ? 'FridgeOut' : CLIP[end]), before = was && !out ? clip(who, CLIP[was]) : undefined;
      return mine && { clip: before ? between(before, mine, share) : mine, t: out ? Math.max(0, tick - it.at) / HZ : g, weight: 1, eased: true, x: SPOT.x - body.x, z: SPOT.z - body.z, turn: wrap(Math.PI - body.yaw), whole: true };
    };
    const his = pose('sebi', sebi), theirs = you && pose(it.who, you);
    if (!his || !theirs) return undefined;
    const now_ = (f: typeof tiltAt) => was ? mix(f(g, was), f(g, end), share) : f(g, end);
    return { victim: it.who, sebi: his, caught: theirs, tilt: now_(tiltAt), leaf: now_(leafAt) };
  } };
}
