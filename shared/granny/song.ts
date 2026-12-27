// M-171: the song of her flat (Xer, 2026-12-27): from the first step into it, on every page at the same place in the song, for as long as
// this page's player is in there. It makes room for a chase and for her voice, and knows nothing else of what is coming: no sign of a scare.
import { HZ, type Character } from '../constants.ts';
import { chaseLevel } from '../chase.ts';
import { onStairs, roomAt } from '../level/apartment.ts';
import type { GrannyView, Snapshot } from '../protocol.ts';
import { audio, MIX, sounding } from '../sound.ts';

/** Seconds. The file: `pad` of the loop's end, the loop (`long`), `pad` of its beginning; so no page hears where it joins. `from`: its first
 *  notes are nearly silent. `lost`: only this far from the game's clock (the page slept) does it start again while it is heard; unheard for
 *  `unheard`, it stops, and comes back at the right place. */
export const SONG = { pad: .5, long: 100, from: 2.5, lost: 2, unheard: 3,
  /** In the room with her own TV; and while she speaks. */
  living: .7, voice: .45 } as const;

const AWAY: ReadonlySet<GrannyView['act']> = new Set(['stand', 'chase', 'hold', 'throw', 'slam']);

/** Where in the song every page is, `s` seconds into the round. */
export const songAt = (hello: number, s: number) => (SONG.from + Math.max(0, s - hello / HZ)) % SONG.long;

/** Is this her flat with somebody in it? `me`: this page's player; none for the TV. */
export function atHers(state: Snapshot, me?: Character): boolean {
  const stairs = state.stairs;
  if (state.phase !== 'playing' || stairs?.puzzle?.kind !== 'adverts' || stairs.lift || stairs.walk || stairs.hello === undefined) return false;
  return state.players.some((p) => (me ? p.character === me : !p.ghost) && !onStairs(p));
}
/** How loud, 0 to 1. */
export function songLevel(state: Snapshot, me?: Character): number {
  const puzzle = state.stairs?.puzzle;
  if (puzzle?.kind !== 'adverts' || !atHers(state, me)) return 0;
  // From the moment she comes until the door is shut: her own music (attack.ts musicAt()). Nor under Sebi's. (`lurk`, out of her chair in
  // the dark: it goes on, or it would tell.)
  const { act } = puzzle.granny;
  if (AWAY.has(act) || chaseLevel(state, me) > 0) return 0;
  const at = me && state.players.find((p) => p.character === me);
  return at && roomAt(at) === 'living' ? SONG.living : 1;
}

/** The round's clock runs up to 2 % slower than a page's sound under load (its ticks are timers), and every page counts by it. So the song keeps up
 *  as a player with a slow hand would: a little slower or faster (at most `most`, a third of a semitone), never with a jump. `slew`: how
 *  quickly it may change, a second: 3 cents, which no ear follows. */
const PACE = { most: .03, slew: .0015, pull: .06, learn: .0009, smooth: 1 } as const;
/** `behind`: seconds the song is behind the clock. Gives how fast to play it. */
export function createPace() {
  let rate = 1, steady = 0, mean: number | undefined;
  return (behind: number, dt: number) => {
    mean = mean === undefined ? behind : mean + (behind - mean) * (1 - Math.exp(-dt / PACE.smooth));
    const bound = (v: number, by: number) => Math.max(-by, Math.min(by, v));
    steady = bound(steady + mean * PACE.learn * dt, PACE.most);
    return rate += bound(1 + bound(steady + mean * PACE.pull, PACE.most) - rate, PACE.slew * dt);
  };
}
/** From `b` to `a` the short way round the loop. */
const between = (a: number, b: number) => ((a - b) % SONG.long + SONG.long * 1.5) % SONG.long - SONG.long / 2;

/** `phone`: a player's page, quieter than the TV. `buffer`: the file, once it is there. */
export function createSong({ phone, buffer }: { phone: boolean; buffer: () => AudioBuffer | undefined }) {
  let on: { source: AudioBufferSourceNode; gain: GainNode; pace: ReturnType<typeof createPace>; /** Where it is, and when that was. */ at: number; when: number } | undefined, level = 0, hushed = 0, out: GainNode | undefined, played = false;
  function stop(seconds: number) {
    if (!on) return;
    const { source, gain } = on, t = audio().context.currentTime;
    gain.gain.setTargetAtTime(0, t, seconds / 4);
    source.stop(t + seconds);
    on = undefined;
  }
  return {
    /** With every snapshot. `s`: the page's clock. `speaking`: her voice is heard. */
    update(state: Snapshot, me: Character | undefined, s: number, speaking: boolean) {
      const hello = state.stairs?.hello, file = buffer(), want = file ? songLevel(state, me) : 0;
      if (on && !want && !level && audio().context.currentTime - hushed > SONG.unheard) stop(.05);
      if (!on && !want || !file || hello === undefined || !sounding()) { if (!want) level = 0; return; }
      const { context: ctx, music, out: room } = audio(), t = ctx.currentTime;
      // The TV's page keeps it in an online round, like the music of the acts.
      if (!out) { out = new GainNode(ctx, { gain: 0 }); out.connect(phone ? room : music); }
      const to = want * (speaking ? SONG.voice : 1);
      if (to !== level) {
        // The first time at once, after a fright slowly; away quickly when something else begins.
        out.gain.setTargetAtTime(to * (phone ? MIX.hersPhone : MIX.hers), t, to < level ? want ? .12 : atHers(state, me) ? .06 : .5 : level ? .5 : played ? 2 : .6);
        level = to;
        if (!to) hushed = t;
        played ||= to > 0;
      }
      const right = songAt(hello, s);
      if (on) {
        const dt = t - on.when;
        on.at = (on.at + dt * on.source.playbackRate.value) % SONG.long;
        on.when = t;
        const behind = between(right, on.at);
        if (Math.abs(behind) < SONG.lost) { if (dt > 0) on.source.playbackRate.value = on.pace(behind, Math.min(dt, .5)); return; }
        stop(.3);
      }
      // (After a chase it is where it would have been.)
      const source = new AudioBufferSourceNode(ctx, { buffer: file, loop: true, loopStart: SONG.pad, loopEnd: SONG.pad + SONG.long }), gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setTargetAtTime(1, t, .08);
      source.connect(gain).connect(out);
      source.start(0, SONG.pad + right);
      on = { source, gain, pace: createPace(), at: right, when: t };
    },
    /** Off her floor, or out of the round. */
    leave() { stop(1.5); out?.gain.setTargetAtTime(0, audio().context.currentTime, .4); level = 0; played = false; },
    dispose() { stop(.05); out?.disconnect(); out = undefined; level = 0; },
  };
}
