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
/** Out of step with the round by this much (s): it starts again at the right place. */
const DRIFT = .3;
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
  let playing: { clip: number; source: AudioBufferSourceNode; gain: GainNode; at: number; from: number } | undefined;

  function load(clip: number) {
    const mine: typeof loaded = loaded = { clip };
    void (async () => {
      try {
        const r = await fetch(FILES[clip]);
        if (!r.ok) throw new Error(String(r.status));
        const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer());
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
        if (playing.clip === clip && Math.abs(playing.from + ctx.currentTime - playing.at - at) < DRIFT) return;
        quiet();
      }
      const source = new AudioBufferSourceNode(ctx, { buffer: loaded.buffer }), gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setTargetAtTime(level, ctx.currentTime, .05);
      source.connect(gain).connect(out);
      if (import.meta.env?.DEV) (globalThis as { __hisTv?: GainNode }).__hisTv = gain;
      source.start(0, at);
      playing = { clip, source, gain, at: ctx.currentTime, from: at };
    },
    dispose() { quiet(); loaded = undefined; },
  };
}
