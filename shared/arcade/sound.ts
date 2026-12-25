// M-125: what the retro game sounds like, out of the PC's own small speakers: through sound.ts, so the player's switch, the pause
// and the silences hold for it too.
import { audio } from '../sound.ts';
import type { Sound } from './game.ts';

/** `hit`, `scream`: with the fingers (film.ts). */
type Extra = 'tune' | 'glass' | 'hit' | 'scream' | 'scream-her';
const FILES: Record<Sound | Extra, string> = {
  tune: new URL('../audio/arcade/tune.m4a', import.meta.url).href, open: new URL('../audio/arcade/open.m4a', import.meta.url).href, shut: new URL('../audio/arcade/shut.m4a', import.meta.url).href,
  seen: new URL('../audio/arcade/seen.m4a', import.meta.url).href, caught: new URL('../audio/arcade/caught.m4a', import.meta.url).href, hide: new URL('../audio/arcade/hide.m4a', import.meta.url).href,
  won: new URL('../audio/arcade/won.m4a', import.meta.url).href, glass: new URL('../audio/arcade/glass.m4a', import.meta.url).href,
  hit: new URL('../audio/horror/hit.m4a', import.meta.url).href, scream: new URL('../audio/arcade/scream.m4a', import.meta.url).href, 'scream-her': new URL('../audio/arcade/scream-her.m4a', import.meta.url).href,
};
/** The part of the tune that repeats, seconds; its beats are half a second apart. */
const LOOP = { from: 2, to: 22 };
/** Starting values: nobody has listened to them in the game yet. */
export const LEVEL = { tune: .3, effects: .3, glass: 1, hit: .5, scream: 1 } as const;

/** `volume`: of all of it on this page. */
export function arcadeSound(volume = 1) {
  const loaded = new Map<string, Promise<AudioBuffer | undefined>>();
  const buffer = (name: keyof typeof FILES) => {
    let it = loaded.get(name);
    if (!it) loaded.set(name, it = fetch(FILES[name]).then((r) => r.arrayBuffer()).then((data) => audio().context.decodeAudioData(data)).catch(() => undefined));
    return it;
  };
  interface Playing { source?: AudioBufferSourceNode; gain?: GainNode }
  let playing: Playing | undefined;
  return {
    preload(names: readonly (keyof typeof FILES)[] = ['tune', 'open', 'shut', 'seen', 'caught', 'hide', 'won', 'glass']) { for (const name of names) void buffer(name); },
    async hear(name: Sound | Exclude<Extra, 'tune'>) {
      const data = await buffer(name);
      if (!data) return;
      const { context, out } = audio(), gain = new GainNode(context, { gain: volume * (name === 'glass' || name === 'hit' ? LEVEL[name] : name === 'scream' || name === 'scream-her' ? LEVEL.scream : LEVEL.effects) });
      const source = new AudioBufferSourceNode(context, { buffer: data });
      source.onended = () => gain.disconnect();
      source.connect(gain).connect(out);
      source.start();
    },
    /** The tune, from `at` seconds into it; the same one in the scare: nothing in it says what is coming. */
    async tune(at = 0) {
      if (playing) return;
      const mine: Playing = {};
      playing = mine;
      const data = await buffer('tune');
      // Stopped again while it loaded.
      if (!data || playing !== mine) return;
      const { context, out } = audio();
      mine.gain = new GainNode(context, { gain: volume * LEVEL.tune });
      mine.source = new AudioBufferSourceNode(context, { buffer: data, loop: true, loopStart: LOOP.from, loopEnd: LOOP.to });
      mine.source.connect(mine.gain).connect(out);
      mine.source.start(0, at % LOOP.to);
    },
    /** At once: the glass cuts it off. */
    stop() { const it = playing; playing = undefined; try { it?.source?.stop(); } catch { /* Never started. */ } it?.gain?.disconnect(); },
  };
}
