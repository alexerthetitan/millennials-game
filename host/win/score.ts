// M-037: the win scene's sound, mixed like the video's (levels, times and ducking are the approved mix), as a whole at
// the TV's voice level (MIX.film). Everything is put on the audio clock at once; stop() silences all of it at once.
import type { Character } from '../../shared/constants.ts';
import { audio, draw, evenEcho, hush, isOnlyMusic, MIX, silence } from '../../shared/sound.ts';
import { STEPS } from '../../shared/sprites.ts';
import { voiceUrl } from '../../shared/voice.ts';
import { doorfalls, exits, footfalls, type Leaver } from './leave.ts';
import { AFTER, CREDITS_AT, CREDITS_SONG, END_SONG, KNEES_AT, LEAVING_SONG, levelAt, LIGHTS_AT, LINES_AT, SONG } from './timeline.ts';
import { WAKE } from './wake/data.ts';

const own = (name: string) => new URL(`../../shared/audio/sfx/${name}.m4a`, import.meta.url).href;
const FILES = {
  song: new URL('./audio/win-song.m4a', import.meta.url).href,
  credits: new URL('./audio/credits-song.m4a', import.meta.url).href,
  D1: voiceUrl('D1', false, 'm4a'), L24: voiceUrl('L24', false, 'm4a'),
  heartbeat: own('heartbeat'), powerCut: own('powerCut'), dropThud: own('dropThud'), clothesDrop: own('clothesDrop'),
  steps: new URL('../../shared/audio/horror/steps.m4a', import.meta.url).href,
  room: new URL('../../shared/audio/horror/echo-room.m4a', import.meta.url).href,
  bed: new URL('../../shared/audio/horror/bed.m4a', import.meta.url).href,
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
export function dropScore() { buffers = {}; loading = undefined; lines = {}; }

/** M-045: his lines and the hit. */
type Line = keyof typeof WAKE.voice | 'hit';
let lines: Partial<Record<Line, AudioBuffer>> = {};
const spoken = (file: string) => new URL(`./wake/audio/${file}.m4a`, import.meta.url).href;
/** Without one of them there is no scene after the credits: this throws. */
export async function loadWakeScore() {
  const got = await Promise.all(Object.entries({ ...WAKE.voice, hit: WAKE.hit }).map(async ([id, { file }]) => {
    const r = await fetch(spoken(file), { priority: 'low' });
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    return [id, await audio().context.decodeAudioData(await r.arrayBuffer())] as const;
  }));
  lines = Object.fromEntries(got);
}

/** Recordings: what, when, how loud. */
const EFFECTS: readonly (readonly [Name, number, number])[] = [
  ['heartbeat', 0, .9], ['heartbeat', .62, .9], ['heartbeat', 1.24, .9], ['powerCut', 1.86, .7], ['dropThud', KNEES_AT, .9],
  ['D1', LINES_AT.D1, 1], ['L24', LINES_AT.L24, 1], ['clothesDrop', 26.1, .6],
];

/** M-116: whose shoes, on the living room's floor: one recording each time, never one of the last two. */
const SHOES: Record<Leaver, keyof typeof STEPS> = { alex: 'sneakerWood', marica: 'sneakerWood', rada: 'leatherWood', klax: 'bootWood', sebi: 'sebiWood' };
/** dBFS in the loudest 100 ms, in the film's own mix (the takes are at -20): out of the door, away under the credits, Adiță's. `room`: the
 *  room's echo against the step. */
const STEP = { door: -36, credits: -40, adita: -35, room: -17 } as const;

/** M-045: what follows the credits: who leaves, and whether the scare comes. */
export interface Afterwards { spared: boolean }
/** M-116: the empty flat under Adiță, in the film's own mix (the recording is at -20 dBFS rms): the same from his waking up to the end. The
 *  quiet does not change before his face. */
const BED = { level: 10 ** (-16 / 20), in: 1.5, out: 1.2 } as const;

/** Play from `from` seconds into the scene. A page without sound yet (no key or click) joins in when it gets it. */
export function playScore(from: number, cast: readonly Character[], after?: Afterwards): () => void {
  let stop = () => {};
  try {
    const { context } = audio();
    if (context.state === 'running') return play(from, cast, after);
    const asked = performance.now();
    const wake = () => {
      if (context.state !== 'running') return;
      context.removeEventListener('statechange', wake);
      stop = play(from + (performance.now() - asked) / 1000, cast, after);
    };
    context.addEventListener('statechange', wake);
    return () => { context.removeEventListener('statechange', wake); stop(); };
  } catch (error) { console.warn('win scene: no sound', error); }
  return stop;
}

function play(from: number, cast: readonly Character[], after?: Afterwards): () => void {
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
    const echo = ctx.createConvolver(), wet = level(10 ** (STEP.room / 20));
    echo.normalize = false;
    if (buffers.room) echo.buffer = evenEcho(buffers.room);
    echo.connect(wet);
    /** M-116: a foot comes down. */
    const step = (kind: keyof typeof STEPS, at: number, db: number) => {
      const takes = STEPS[kind], [offset, seconds] = takes[draw(kind, takes.length)];
      if (!buffers.steps || at < from) return;
      const source = ctx.createBufferSource(), gain = level(10 ** ((db + 20 + (Math.random() - .5) * 2.4) / 20));
      source.buffer = buffers.steps;
      source.playbackRate.value = .96 + Math.random() * .08;
      source.connect(gain).connect(echo);
      source.start(zero + at, offset, seconds);
      sources.push(source);
    };
    for (const { who, at } of doorfalls(cast)) step(SHOES[who], at, STEP.door);
    for (const [name, at, volume] of EFFECTS) if (at >= from) record(name, at, level(volume));
    const songs = [['song', SONG], ['credits', after ? LEAVING_SONG : CREDITS_SONG]] as [Name, typeof SONG][];
    if (after) {
      songs.push(['credits', END_SONG]);
      wakeUp(after);
    }
    for (const [name, curve] of songs) {
      const gain = level(levelAt(curve, from));
      gain.gain.setValueAtTime(levelAt(curve, from), zero + from);
      for (const [t, v] of curve) if (t > from) gain.gain.linearRampToValueAtTime(v, zero + t);
      record(name, curve[0][0], gain);
    }
    function wakeUp({ spared }: Afterwards) {
      const wake = CREDITS_AT + AFTER.wake, hit = wake + WAKE.hit.start;
      const effect = (name: Name, at: number, volume: number) => { if (at >= from) record(name, at, level(volume)); };
      for (const exit of exits(cast)) for (const t of footfalls(exit)) step(SHOES[exit.who], CREDITS_AT + t, STEP.credits);
      effect('clothesDrop', wake + 1, .25);
      effect('clothesDrop', wake + 9.9, .35);
      for (const t of WAKE.steps) if (!spared || t < WAKE.hit.start - .1) step('sneakerWood', wake + t, STEP.adita);
      const bed = level(0), up = Math.max(from, wake), end = CREDITS_AT + AFTER.black;
      if (up < end) {
        bed.gain.setValueAtTime(0, zero + up);
        bed.gain.linearRampToValueAtTime(BED.level, zero + Math.min(up + BED.in, end));
        bed.gain.setValueAtTime(BED.level, zero + end);
        bed.gain.linearRampToValueAtTime(0, zero + end + BED.out);
        record('bed', wake, bed);
      }
      const say = (id: Line, at: number, into: AudioNode) => {
        const source = ctx.createBufferSource();
        source.buffer = lines[id]!;
        start(source, at, source.buffer.duration, into);
      };
      for (const [id, { start: at, gain: volume }] of Object.entries(WAKE.voice)) {
        if (wake + at < from || spared && at > WAKE.hit.start) continue;
        // As loud as his lines on the stairs: not through the film's level.
        const gain = ctx.createGain();
        gain.gain.value = volume;
        gain.connect(out);
        say(id as Line, wake + at, gain);
      }
      if (spared || hit < from || isOnlyMusic()) return;
      // Straight to the speakers, past the master and the silence, which comes with it and not before: the loudest sound of the scene. Never level it.
      silence(zero + hit, zero + hit + WAKE.hit.seconds);
      say('hit', hit, audio().exit);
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
      if (after) hush(false, .02);
    };
  } catch (error) { console.warn('win scene: no sound', error); }
  return stop;
}
