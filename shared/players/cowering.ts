// How they stand by, once they are at the wall (shared/bystanders.ts): filmed clips the game has already, not the same for all four, or three
// of them would move as one. Alex and Rada keep the rig's own `Scared`; Marica's of it is stiff.
import type { Character } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { stoodBy } from '../bystanders.ts';
import { DOOR, RACE, type SlapClip } from './slaps.ts';
import type { SlapPose } from './slapping.ts';

/** The seconds of the clip they sway between, and how long once to and fro takes. */
const STANDS: Partial<Record<Character, { clip: string; from: number; to: number; sways: number }>> = {
  klax: { clip: RACE.wary, from: .45, to: 1.05, sways: 3.4 },
  marica: { clip: DOOR.hush, from: 1.7, to: 2.7, sways: 4.2 },
};
const IN = .4, OUT = .3, STILL = .12;

export function createCowering(clip: (who: Character, name: string) => SlapClip | undefined) {
  const has = new Map<Character, { weight: number; at: number; since: number }>();
  /** Once a frame for each, `now` in milliseconds of the picture. */
  return (who: Character, state: Snapshot, now: number, speed: number): SlapPose | undefined => {
    const how = STANDS[who];
    if (!how) return undefined;
    const it = has.get(who) ?? { weight: 0, at: now, since: now }, dt = Math.max(0, Math.min(.1, (now - it.at) / 1000));
    const stands = stoodBy(who, state) && speed < STILL && !state.players.find((p) => p.character === who)?.carrying;
    if (!it.weight) it.since = now;
    it.weight = Math.max(0, Math.min(1, it.weight + (stands ? dt / IN : -dt / OUT)));
    it.at = now;
    if (!it.weight && !stands) { has.delete(who); return undefined; }
    has.set(who, it);
    const of = it.weight ? clip(who, how.clip) : undefined;
    if (!of) return undefined;
    const u = .5 - .5 * Math.cos((now - it.since) / 1000 / how.sways * 2 * Math.PI), w = it.weight;
    return { clip: of, t: how.from + (how.to - how.from) * u, weight: w * w * (3 - 2 * w), x: 0, z: 0, turn: 0, whole: true };
  };
}
