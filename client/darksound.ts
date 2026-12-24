// M-081: what there is to hear while the caught player sees nothing: his steps ahead, their own feet dragged behind, his breath, the door,
// their body on the tiles, the slam and the bolt. What the snapshots bring (cues.ts) is only made louder and put in its place; what no
// cue knows is added. All of it is in shared/sound.ts already.
import { LOCKUP, type Character } from '../shared/constants.ts';
import type { Cue } from '../shared/cues.ts';
import { roundTimeout } from '../shared/pause.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { play, type SoundName, type Spot } from '../shared/sound.ts';
import type { Dark } from './dark.ts';

/** How much louder it is in the black, and `most` (over it the teeth clip); not these (they are as loud as sounds get). Seconds: one heartbeat, and how long they go on once
 *  the eyes open; the breath, after the hit; the dragged foot, after his; after the door gives: it opens (until then only the heart), the
 *  body, the cloth; `cut`: all of that after the lock, before the slam; the bolt, after the slam; the hit of a scare, after its breath. */
export const GLOOM = { louder: 2.2, most: 1.35, beat: 1.15, beats: 2.4, breath: 2.7, drag: .24, open: .45, body: .85, cloth: .08, cut: .7, bolt: .45, scare: 1.2 } as const;
const LOUD: readonly SoundName[] = ['heartbeat', 'omenSlam', 'omenHit', 'bolt', 'slap', 'bonk', 'sebiAuHorror', 'sebiScreech'];
export const louder = (name: SoundName, black: boolean) => black && !LOUD.includes(name) ? GLOOM.louder : 1;
const level = (name: SoundName, volume: number, black: boolean) => black && !LOUD.includes(name) ? Math.max(volume, Math.min(GLOOM.most, volume * GLOOM.louder)) : volume;

interface Ear { x: number; z: number; yaw: number }
/** A metre from the ear, `pan` -1 left to 1 right, before or behind it. */
export function beside(ear: Ear, pan: number, behind = false): Spot {
  const a = pan * Math.PI / 2, ahead = Math.cos(a) * (behind ? -1 : 1), right = Math.sin(a);
  return { x: ear.x - Math.sin(ear.yaw) * ahead + Math.cos(ear.yaw) * right, z: ear.z - Math.cos(ear.yaw) * ahead - Math.sin(ear.yaw) * right };
}

export function createDarkSound(dark: Dark, sound: (name: SoundName, volume?: number, spot?: Spot) => unknown = play) {
  let waits: (() => void)[] = [], ear: Ear = { x: 0, z: 0, yaw: 0 }, held = false, putting = false, put = false, locks = false, foot = 0, breathed = -Infinity, next: number | undefined;
  const say = (name: SoundName, volume: number, now: number, pan = 0, behind = false) => void sound(name, level(name, volume, dark.black(now)), pan ? beside(ear, pan, behind) : undefined);
  /** `black`: it belongs to the black, however late it comes. */
  const later = (seconds: number, name: SoundName, volume: number, pan = 0, behind = false) => {
    const loud = level(name, volume, true);
    if (seconds <= 0) void sound(name, loud, pan ? beside(ear, pan, behind) : undefined);
    else waits.push(roundTimeout(() => void sound(name, loud, pan ? beside(ear, pan, behind) : undefined), seconds * 1000));
  };
  function stop() { for (const cancel of waits) cancel(); waits = []; next = undefined; held = putting = put = locks = false; breathed = -Infinity; foot = 0; }
  /** His breath at the ear; not twice at once. */
  function breath(now: number) { if (now - breathed > 2500) { breathed = now; void sound('omenBreath', level('omenBreath', .9, true), beside(ear, -.6)); } }
  return {
    /** With every snapshot, after dark.update() and before its cues. `at`: where the ear is. */
    update(state: Snapshot, me: Character, at: Ear) {
      ear = { x: at.x, z: at.z, yaw: at.yaw };
      const mine = state.players.find((p) => p.character === me), was = held;
      locks = false;
      if (!dark.on || !mine) { stop(); return; }
      if (mine.held === 'ear') {
        if (!was) { stop(); held = true; }
        putting = state.sebi?.state === 'LockUp';
        if (putting && !put && !state.closed.includes(LOCKUP.room)) {
          put = true;
          later(GLOOM.open, 'doorOpen', 1, .1);
          later(GLOOM.body, 'dropThud', .9);
          later(GLOOM.body + GLOOM.cloth, 'clothesDrop', .8);
        }
        return;
      }
      held = putting = false;
      if (!dark.waking) { stop(); return; }
      if (!was) return;
      locks = true;
      // The walk was cut: no door yet, nobody put down.
      const lead = put ? 0 : GLOOM.cut;
      if (!put) {
        later(0, 'doorOpen', 1, .1);
        later(lead * .55, 'dropThud', .9);
        later(lead * .55 + GLOOM.cloth, 'clothesDrop', .8);
      }
      later(lead, 'omenSlam', .8);
      later(lead, 'doorClose', 1);
      later(lead + GLOOM.bolt, 'bolt', .4);
    },
    /** One of this snapshot's cues: true when it is taken care of. */
    cue({ name, volume, spot }: Cue, now: number) {
      if (!dark.on) return false;
      // Its own door's, in their own time.
      if (locks && (name === 'doorClose' || name === 'bolt')) return true;
      if (putting && (name === 'doorOpen' || name === 'footstep' || name === 'teethGrind')) return true;
      if (held && name === 'footstep') {
        say(name, volume, now, -.35);
        const black = dark.black(now);
        if (foot++ % 2) waits.push(roundTimeout(() => { if (held && !putting) void sound('clothesDrop', level('clothesDrop', .5, black), beside(ear, .3, true)); }, GLOOM.drag * 1000));
        return true;
      }
      if (held && name === 'teethGrind') { say(name, volume, now, -.5); return true; }
      if (!dark.black(now)) return false;
      void sound(name, level(name, volume, true), spot);
      return true;
    },
    /** Every frame: the heart, and his breath. */
    frame(now: number) {
      const t = dark.since(now), until = dark.until(now);
      if (t === undefined || until !== undefined && until < -GLOOM.beats) { next = undefined; return; }
      // Dark before this page saw it: from now on.
      next ??= now + (Number.isFinite(t) ? GLOOM.beat - t : 0) * 1000;
      if (now >= next) { next += Math.max(1, Math.ceil((now - next) / 1000 / GLOOM.beat)) * GLOOM.beat * 1000; void sound('heartbeat', .55); }
      if (held && !putting && breathed === -Infinity && Number.isFinite(t) && t >= GLOOM.breath) breath(now);
    },
    /** The scare on the walk: his breath, and `hit` after it, if he still leads them. */
    scare(now: number, hit?: () => void) {
      if (!held || putting) return;
      breath(now);
      if (hit) waits.push(roundTimeout(() => { if (held && !putting) hit(); }, GLOOM.scare * 1000));
    },
    stop,
  };
}
