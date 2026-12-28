// M-166: the two of them in chase 8, worked out by every screen for itself from the snapshot: two filmed scenes (tools/moves/stairs,
// shared/act4/moves), both bodies on one clock and from one place, each shoe on its step.
import * as THREE from 'three';
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Catching } from '../players/catching.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catcher, SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { CLIPS, PARTS, type ClipName as Name } from './clock.ts';
import { act4, SHOTS, shotNow, treadAt } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds one clip takes to go over into another. */
const OVER = .25;
/** His right hand is on the shirt from here on the clip's clock (PULL in tools/moves/stairs/plans.ts), and closes. */
const GRAB = 1.8;
/** From here his left palm is on its way to the wall (WALL in tools/moves/stairs/plans.ts): the fingers open. */
const LEANS = 1.3;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** Two clips of the same bones as one: `share` of the second, each at its own second. */
function between(a: SlapClip, ta: number, b: SlapClip, tb: number, share: number): SlapClip {
  return b.map((track, i) => {
    const other = a[i]?.bone === track.bone && a[i].what === track.what ? a[i] : a.find((it) => it.bone === track.bone && it.what === track.what);
    if (!other) return track;
    return { bone: track.bone, what: track.what, at: () => {
      const from = [...Array.from(other.at(ta))], to = track.at(tb);
      if (track.what === 'position') return from.map((v, n) => v + (to[n] - v) * share);
      return qa.fromArray(from).slerp(qb.fromArray(Array.from(to)), share).toArray();
    } };
  });
}

export function createStairsBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  let seen = { tick: -1, now: 0, at: 0 }, on: { part: string; at: number; from: number } | undefined, was: { clip: Name; from: number; at: number } | undefined;
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && act4(state.moment) ? state.moment : undefined, { sebi } = state;
    // M-193: kicked down the steps he lies on the half-landing, as the film left him.
    if (!it && sebi && state.phase === 'playing' && state.stairs?.fell !== undefined) {
      const lies = clip('sebi', 'StairsKick'), { x, z, yaw } = SHOTS.upper;
      on = was = undefined; seen.tick = -1;
      return lies && { sebi: { clip: lies, t: CLIPS.StairsKick[1] - .001 - CLIPS.StairsKick[0], weight: 1, x: x - sebi.x, z: z - sebi.z, turn: wrap(yaw - sebi.yaw), whole: true, floor: (at) => treadAt('upper', at) } };
    }
    if (!it || !sebi) { on = was = undefined; seen.tick = -1; return undefined; }
    // Between two of the server's ticks it goes on; in slow motion the ticks themselves are in between.
    // (Its own clock: begun again at every tick, whatever moment that one was first drawn at, they went 4, 8 and 12 cm in turn.)
    const ran = seen.at + Math.max(0, now - seen.now) / TICK_MS, off = state.tick - ran;
    seen = { tick: state.tick, now, at: seen.tick < 0 || Math.abs(off) > 1.5 ? state.tick : ran + off * .05 };
    const tick = seen.at, piece = PARTS[it.part];
    if (!piece) return undefined;
    if (on?.part !== it.part) {
      const before = on && PARTS[on.part], same = before && shotNow(on!.part) === shotNow(it.part), from = piece.on && same ? on!.from + (it.at - on!.at) / HZ : piece.from;
      was = same && before.clip !== piece.clip ? { clip: before.clip, from: on!.from, at: on!.at } : undefined;
      on = { part: it.part, at: it.at, from };
    }
    const shot = shotNow(it.part), on_ = on!, sec = Math.max(0, (tick - it.at) / HZ), within = (name: Name, g: number) => Math.max(0, Math.min(CLIPS[name][1] - .001, g) - CLIPS[name][0]);
    const t = within(piece.clip, on_.from + sec), share = was ? smooth(sec / OVER) : 1, place = SHOTS[shot], you = at(it.who) ?? state.players.find((p) => p.character === it.who);
    const pose = (who: Catcher, body: Intent): SlapPose | undefined => {
      // His hand comes down on each back where that one is: his own clip for each of them (Alex's is the plain one).
      const of = (name: Name) => (who === 'sebi' ? clip(who, `${name}_${it.who}`) : undefined) ?? clip(who, name), mine = of(piece.clip), before = was && share < 1 ? of(was.clip) : undefined;
      return mine && { clip: before ? between(before, within(was!.clip, was!.from + (tick - was!.at) / HZ), mine, t, share) : mine, t, weight: 1, x: place.x - body.x, z: place.z - body.z, turn: wrap(place.yaw - body.yaw), whole: true, floor: (x) => treadAt(shot, x), ...who === 'sebi' && (piece.clip === 'StairsDown' || piece.clip === 'StairsFlee' && on_.from + sec < 2.1) && on_.from + sec > LEANS ? { holds: { Left: 'Open', ...on_.from + sec > GRAB ? { Right: 'Fist' as const } : {} } } : {} };
    };
    const his = pose('sebi', sebi), theirs = you && pose(it.who, you);
    return his && theirs ? { victim: it.who, sebi: his, caught: theirs } : undefined;
  };
}
