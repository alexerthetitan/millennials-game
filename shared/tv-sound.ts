// M-092: the sound of Sebi's own TV, from files of its own (never from the video element: an iPhone does not let a page set a
// video's volume, and a video with sound may be refused; the picture stays muted and plays either way). The TV's page
// plays it evenly, a phone only while its player is in his room. Everybody hears the same moment of the same clip.
import { HZ, SEBI_TV } from './constants.ts';
import { tickClock } from './granny/act.ts';
import { inRed, onStairs, roomAt, type Point } from './level/apartment.ts';
import { roundNow } from './pause.ts';
import type { SebiTvView, Snapshot } from './protocol.ts';
import { audio, MIX, sounding } from './sound.ts';

const FILES = [
  new URL('./audio/tv/sebi-tv-1.m4a', import.meta.url).href, new URL('./audio/tv/sebi-tv-2.m4a', import.meta.url).href,
  new URL('./audio/tv/sebi-tv-3.m4a', import.meta.url).href, new URL('./audio/tv/sebi-tv-4.m4a', import.meta.url).href,
  new URL('./audio/tv/sebi-tv-5.m4a', import.meta.url).href,
];
/** Out of step with the round by this much (s): it starts again at the right place. Under it the film runs a little faster or
 *  slower until it is right: the server's clock is up to 2% slow, and a jump every few seconds was heard. */
const DRIFT = 1;
export const catchUp = (behind: number) => 1 + Math.max(-.04, Math.min(.04, behind * .15));
/** Switched on and off in a hurry: only a clip that stays this long (ms) is loaded. */
const SETTLE = 300;
/** A TV's sound does not need more, and the longest clip takes 11 MB decoded instead of 23. */
const RATE = 24000;

/** What his TV shows at second `s` of the round: the clips one after another, from the one it began with. */
export function filmOf(tv: SebiTvView, s: number) {
  const { clips } = SEBI_TV, all = clips.reduce((sum, length) => sum + length, 0);
  let clip = tv.clip, at = Math.max(0, s - tv.since / HZ) % all;
  while (at >= clips[clip]) { at -= clips[clip]; clip = (clip + 1) % clips.length; }
  return { clip, at };
}

/** Heard on this page? `ear`: the player of this phone. */
export const hearsTv = (phone: boolean, ear?: Point) => !phone || !!ear && !inRed(ear) && !onStairs(ear) && roomAt(ear) === 'sebi';

export function createTvSound({ phone }: { phone: boolean }) {
  const clock = tickClock(), level = phone ? MIX.hisTvPhone : MIX.hisTv;
  /** One clip at a time: they are long. `buffer` is not there while it loads, or when it could not be loaded. */
  let loaded: { clip: number; buffer?: AudioBuffer } | undefined;
  let playing: { clip: number; source: AudioBufferSourceNode; gain: GainNode; /** Where it is in the clip, as of `at` on the audio clock, and how fast it runs. */ pos: number; at: number; rate: number } | undefined;

  function load(clip: number) {
    const mine: typeof loaded = loaded = { clip };
    void (async () => {
      try {
        await new Promise((done) => setTimeout(done, SETTLE));
        if (loaded !== mine) return;
        const r = await fetch(FILES[clip]);
        if (!r.ok) throw new Error(String(r.status));
        const bytes = await r.arrayBuffer();
        if (loaded !== mine) return;
        const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
        if (loaded === mine) mine.buffer = buffer;
      } catch (error) { console.warn(`Sebi's TV: clip ${clip + 1} is not heard on this page`, error); }
    })();
  }
  function quiet() {
    if (!playing) return;
    const { source, gain } = playing, t = audio().context.currentTime;
    gain.gain.setTargetAtTime(0, t, .04);
    source.stop(t + .25);
    playing = undefined;
  }
  return {
    /** With every snapshot. */
    update(state: Snapshot, ear?: Point) {
      const tv = state.phase === 'playing' && state.act < 3 ? state.items?.tv.sebi : undefined, s = clock(state.tick, roundNow());
      if (!tv) { quiet(); loaded = undefined; return; }
      if (!hearsTv(phone, ear)) { quiet(); return; }
      const { clip, at } = filmOf(tv, s);
      if (loaded?.clip !== clip) load(clip);
      if (!loaded?.buffer || !sounding()) { if (playing?.clip !== clip) quiet(); return; }
      const { context: ctx, out } = audio();
      if (playing) {
        playing.pos += (ctx.currentTime - playing.at) * playing.rate;
        playing.at = ctx.currentTime;
        const behind = at - playing.pos;
        if (playing.clip === clip && Math.abs(behind) < DRIFT) {
          playing.rate = playing.source.playbackRate.value = catchUp(behind);
          return;
        }
        quiet();
      }
      const source = new AudioBufferSourceNode(ctx, { buffer: loaded.buffer }), gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setTargetAtTime(level, ctx.currentTime, .05);
      source.connect(gain).connect(out);
      if (import.meta.env?.DEV) (globalThis as { __hisTv?: GainNode }).__hisTv = gain;
      source.start(0, at);
      if (import.meta.env?.DEV) (globalThis as { __hisTvStarts?: number }).__hisTvStarts = ((globalThis as { __hisTvStarts?: number }).__hisTvStarts ?? 0) + 1;
      playing = { clip, source, gain, pos: at, at: ctx.currentTime, rate: 1 };
    },
    dispose() { quiet(); loaded = undefined; },
  };
}
