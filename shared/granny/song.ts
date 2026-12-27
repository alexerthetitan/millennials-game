// M-171: the song of her flat (Xer, 2026-12-27): from the first step into it, on every page at the same place in the song, for as long as
// this page's player is in there. It makes room for a chase and for her voice, and knows nothing else of what is coming: no sign of a scare.
import { HZ, type Character } from '../constants.ts';
import { chaseLevel } from '../chase.ts';
import { keepUp } from './pace.ts';
import { onStairs, roomAt } from '../level/apartment.ts';
import type { GrannyView, Snapshot } from '../protocol.ts';
import { audio, MIX, sounding } from '../sound.ts';

/** Seconds. The file: `pad` of the loop's end, the loop (`long`), `pad` of its beginning; so no page hears where it joins. `from`: its first
 *  notes are nearly silent. Unheard for `unheard`, it stops, and comes back at the right place. */
export const SONG = { pad: .5, long: 100, from: 2.5, unheard: 3,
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

/** `phone`: a player's page, quieter than the TV. `buffer`: the file, once it is there. */
export function createSong({ phone, buffer }: { phone: boolean; buffer: () => AudioBuffer | undefined }) {
  let on: { source: AudioBufferSourceNode; gain: GainNode; keep: ReturnType<typeof keepUp> } | undefined, level = 0, hushed = 0, out: GainNode | undefined, played = false;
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
        if (on.keep(right, t)) return;
        stop(.3);
      }
      // (After a chase it is where it would have been.)
      const source = new AudioBufferSourceNode(ctx, { buffer: file, loop: true, loopStart: SONG.pad, loopEnd: SONG.pad + SONG.long }), gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setTargetAtTime(1, t, .08);
      source.connect(gain).connect(out);
      source.start(0, SONG.pad + right);
      on = { source, gain, keep: keepUp(source, SONG.long, right, t) };
    },
    /** Off her floor, or out of the round. */
    leave() { stop(1.5); out?.gain.setTargetAtTime(0, audio().context.currentTime, .4); level = 0; played = false; },
    dispose() { stop(.05); out?.disconnect(); out = undefined; level = 0; },
  };
}
