// What her TV says: the show and the adverts, in step with their pictures (parlour.ts), which count by the same clock.
import { GRANNY_FILMS, HZ } from '../constants.ts';
import { audio, sounding } from '../sound.ts';
import { filmAt, type Adverts } from './act.ts';
import { keepUp } from './pace.ts';

/** `level`: how loud. `buffer`: a film's sound, once it is there. */
export function createShowSound(level: number, buffer: (name: string) => AudioBuffer | undefined) {
  let on: { key: string; source: AudioBufferSourceNode; gain: GainNode; keep: ReturnType<typeof keepUp> } | undefined;
  function stop(seconds = .06) {
    if (!on) return;
    const { source, gain } = on, t = audio().context.currentTime;
    gain.gain.setTargetAtTime(0, t, seconds / 3);
    source.stop(t + seconds + .05);
    on = undefined;
  }
  return {
    /** With every snapshot. `s`: the page's clock. */
    update(p: Adverts, s: number, to: AudioNode) {
      const { film: name, at } = filmAt(p, s - p.film.at / HZ), long = GRANNY_FILMS[name], file = buffer(name);
      if (!file || !sounding()) return;
      const ctx = audio().context, key = name + p.film.at;
      // M-172: it keeps up by its speed. Before, it started again whenever it was .25 s off: every ten seconds or so on a slow clock.
      if (on?.key === key && on.keep(at, ctx.currentTime)) return;
      stop();
      const source = new AudioBufferSourceNode(ctx, { buffer: file, loop: true, loopStart: 0, loopEnd: Math.min(long, file.duration) }), gain = new GainNode(ctx, { gain: level });
      source.connect(gain).connect(to);
      source.start(0, at);
      on = { key, source, gain, keep: keepUp(source, long, at, ctx.currentTime) };
    },
    /** A poor picture (M-119): under its snow the film is quieter. `poor`: 0 to 1. */
    poor(poor: number) { on?.gain.gain.setTargetAtTime(level * (1 - .8 * poor), audio().context.currentTime, .08); },
    stop,
  };
}
