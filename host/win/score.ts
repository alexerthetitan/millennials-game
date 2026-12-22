// M-037: the win scene's sound, mixed like the video's (levels, times and ducking are the approved mix), as a whole at
// the TV's voice level (MIX.film). Everything is put on the audio clock at once; stop() silences all of it at once.
import { audio, MIX } from '../../shared/sound.ts';
import { voiceUrl } from '../../shared/voice.ts';
import { CREDITS_SONG, KNEES_AT, levelAt, LIGHTS_AT, LINES_AT, SHOTS, SONG } from './timeline.ts';

const own = (name: string) => new URL(`../../shared/audio/sfx/${name}.m4a`, import.meta.url).href;
const FILES = {
  song: new URL('./audio/win-song.m4a', import.meta.url).href,
  credits: new URL('./audio/credits-song.m4a', import.meta.url).href,
  D1: voiceUrl('D1', false, 'm4a'), L24: voiceUrl('L24', false, 'm4a'),
  heartbeat: own('heartbeat'), powerCut: own('powerCut'), dropThud: own('dropThud'), clothesDrop: own('clothesDrop'),
  step1: own('footstep-1'), step2: own('footstep-2'),
};
type Name = keyof typeof FILES;
type Buffers = Partial<Record<Name, AudioBuffer>>;
let buffers: Buffers = {};
let loading: Promise<void> | undefined;

/** Fetch and decode everything ahead. A file that fails is a missing sound, never a missing scene. */
export function loadScore() {
  loading ??= Promise.all((Object.keys(FILES) as Name[]).map(async (name) => {
    try {
      const data = await fetch(FILES[name]).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`)));
      buffers[name] = await audio().context.decodeAudioData(data);
    } catch (error) { console.warn('win scene: no sound', name, error); }
  })).then((): void => undefined);
  return loading;
}
/** The decoded songs are about 15 MB: let go with the scene, decoded again in the next round. */
export function dropScore() { buffers = {}; loading = undefined; }

/** Recordings: what, when, how loud. */
const EFFECTS: readonly (readonly [Name, number, number])[] = [
  ['heartbeat', 0, .9], ['heartbeat', .62, .9], ['heartbeat', 1.24, .9], ['powerCut', 1.86, .7], ['dropThud', KNEES_AT, .9],
  ['D1', LINES_AT.D1, 1], ['L24', LINES_AT.L24, 1], ['clothesDrop', 26.1, .6],
  ...Array.from({ length: 9 }, (_, i) => [i % 2 ? 'step2' : 'step1', SHOTS.door + .1 + i * .24, .5] as const),
];

/** Play from `from` seconds into the scene. A page without sound yet (no key or click) joins in when it gets it. */
export function playScore(from: number): () => void {
  let stop = () => {};
  try {
    const { context } = audio();
    if (context.state === 'running') return play(from);
    const asked = performance.now();
    const wake = () => {
      if (context.state !== 'running') return;
      context.removeEventListener('statechange', wake);
      stop = play(from + (performance.now() - asked) / 1000);
    };
    context.addEventListener('statechange', wake);
    return () => { context.removeEventListener('statechange', wake); stop(); };
  } catch (error) { console.warn('win scene: no sound', error); }
  return stop;
}

function play(from: number): () => void {
  let stop = () => {};
  try {
    const { context: ctx, out } = audio();
    const bus = ctx.createGain();
    bus.gain.value = MIX.film;
    bus.connect(out);
    const sources: AudioScheduledSourceNode[] = [];
    const zero = ctx.currentTime + .03 - from;
    const start = (source: AudioScheduledSourceNode, at: number, seconds: number, into: AudioNode) => {
      source.connect(into);
      const late = Math.max(0, from - at);
      if (late >= seconds) return;
      if (source instanceof AudioBufferSourceNode) source.start(zero + Math.max(at, from), late);
      else { source.start(zero + Math.max(at, from)); source.stop(zero + at + seconds); }
      sources.push(source);
    };
    const level = (value = 1) => { const gain = ctx.createGain(); gain.gain.value = value; gain.connect(bus); return gain; };
    const record = (name: Name, at: number, into: AudioNode) => {
      const buffer = buffers[name];
      if (!buffer) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      start(source, at, buffer.duration, into);
    };
    for (const [name, at, volume] of EFFECTS) if (at >= from) record(name, at, level(volume));
    for (const [name, curve] of [['song', SONG], ['credits', CREDITS_SONG]] as const) {
      const gain = level(levelAt(curve, from));
      gain.gain.setValueAtTime(levelAt(curve, from), zero + from);
      for (const [t, v] of curve) if (t > from) gain.gain.linearRampToValueAtTime(v, zero + t);
      record(name, curve[0][0], gain);
    }
    // The horror's low hum, the four sad notes, and the chord as they find Adiță.
    const tone = (frequency: number, at: number, seconds: number, peak: number) => {
      if (at < from) return;
      const gain = level(0);
      gain.gain.setValueAtTime(peak, zero + at);
      gain.gain.exponentialRampToValueAtTime(.0005, zero + at + seconds);
      for (const [n, share] of [[1, 1], [2, .5], [3, .25]]) {
        const part = ctx.createOscillator(), own = ctx.createGain();
        part.frequency.value = frequency * n;
        own.gain.value = share;
        own.connect(gain);
        start(part, at, seconds, own);
      }
    };
    const note = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
    if (from < LIGHTS_AT) {
      const hum = ctx.createOscillator(), gain = level(0);
      hum.frequency.value = 56;
      gain.gain.linearRampToValueAtTime(.18, zero + from + 1);
      start(hum, 0, LIGHTS_AT, gain);
    }
    [55, 54, 53, 52].forEach((n, i) => tone(note(n), 15 + i * .28, i === 3 ? 1.2 : .5, .3));
    for (const n of [55, 61, 64]) tone(note(n), 23.1, 1.6, .12);
    stop = () => {
      bus.gain.cancelScheduledValues(0);
      bus.gain.value = 0;
      for (const source of sources) try { source.stop(); } catch { /* Not started or ended. */ }
      bus.disconnect();
    };
  } catch (error) { console.warn('win scene: no sound', error); }
  return stop;
}
