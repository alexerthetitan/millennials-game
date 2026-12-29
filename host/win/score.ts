// M-037: the win scene's sound, mixed like the video's (levels, times and ducking are the approved mix), as a whole at
// the TV's voice level (MIX.film). Everything is put on the audio clock at once; stop() silences all of it at once.
import type { Character } from '../../shared/constants.ts';
import { audio, draw, evenEcho, hush, isOnlyMusic, MIX, silence } from '../../shared/sound.ts';
import { STEPS } from '../../shared/sprites.ts';
import { voiceUrl } from '../../shared/voice.ts';
import { doorfalls, exits, footfalls, type Leaver } from './leave.ts';
import { BEFORE } from '../../shared/film.ts';
import { AFTER, BEATS, CREDITS_AT, CREDITS_SONG, END_SONG, freshEnding, KNEES_AT, LEAVING_SONG, levelAt, LIGHTS_AT, LINES_AT, SHOTS, SONG } from './timeline.ts';
import { WAKE } from './wake/data.ts';

const own = (name: string) => new URL(`../../shared/audio/sfx/${name}.m4a`, import.meta.url).href;
const friend = (id: string) => new URL(`../../shared/audio/players/m4a/${id}.m4a`, import.meta.url).href;
const FILES = {
  song: new URL('./audio/win-song.m4a', import.meta.url).href,
  credits: new URL('./audio/credits-song.m4a', import.meta.url).href,
  D1: voiceUrl('D1', false, 'm4a'), L24: voiceUrl('L24', false, 'm4a'),
  heartbeat: own('heartbeat'), powerCut: own('powerCut'), dropThud: own('dropThud'), clothesDrop: own('clothesDrop'),
  steps: new URL('../../shared/audio/horror/steps.m4a', import.meta.url).href,
  room: new URL('../../shared/audio/horror/echo-room.m4a', import.meta.url).href,
  bed: new URL('../../shared/audio/horror/bed.m4a', import.meta.url).href,
};
/** M-159: what only the new beginning needs. */
const BEFORE_FILES = {
  party: new URL('./audio/party-song.m4a', import.meta.url).href, burn: new URL('./audio/burn.m4a', import.meta.url).href, knock: new URL('./audio/knock.m4a', import.meta.url).href,
  burnt1: new URL('./audio/burnt-1.m4a', import.meta.url).href, burnt2: new URL('./audio/burnt-2.m4a', import.meta.url).href, burnt3: new URL('./audio/burnt-3.m4a', import.meta.url).href,
  creak: own('redDoorCreak'), doorOpen: own('doorOpen'), doorClose: own('doorClose'),
  M11: friend('M11'), A11: friend('A11'), K11: friend('K11'), R07: friend('R07'),
};
type Name = keyof typeof FILES | keyof typeof BEFORE_FILES;
type Buffers = Partial<Record<Name, AudioBuffer>>;
let buffers: Buffers = {};
let loading: Promise<void> | undefined;

/** Fetch and decode everything ahead. A file that fails is a missing sound, never a missing scene. */
export function loadScore() {
  const files: Partial<Record<Name, string>> = freshEnding() ? { ...FILES, ...BEFORE_FILES } : FILES;
  loading ??= Promise.all((Object.entries(files) as [Name, string][]).map(async ([name, file]) => {
    try {
      const data = await fetch(file).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`)));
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

/** M-159, the new beginning, by its own clock: what, when, how loud, and whose voice it is. */
const BEFORE_EFFECTS: readonly (readonly [Name, number, number, Character?])[] = [
  ['doorOpen', .05, .6], ['burn', .1, .5], ['burnt1', .4, .85], ['burnt2', 2.2, .9], ['burnt3', 4.15, .8], ['doorClose', 5.7, .7],
  ['M11', 7.35, 1, 'marica'], ['A11', 8.6, 1, 'alex'], ['K11', 9.7, 1, 'klax'], ['R07', 11.6, 1, 'rada'],
  // His fist on the kitchen's door: heard inside first, then as one sees it (before.ts, FIST); then the door.
  ['knock', BEATS.knock + .1, .7], ['knock', BEATS.knock + .55, .7], ['knock', BEATS.knock + 1, .7], ['knock', BEATS.outside + .74, 1], ['knock', BEATS.outside + 1.68, 1],
  ['creak', BEATS.opens + .5, .7],
];
/** His soles as he runs out (before.ts: the clip's contacts at its rate). */
const RUNS: readonly number[] = [4.325, 4.617, 4.926, 5.218, 5.528];
/** And in the morning, slowly, with the bill. */
const COMES: readonly number[] = [BEATS.comes + .3, BEATS.comes + 1.43];
/** The party's song: the scene's second, the file's, how long, and its level over that time. It comes from the kitchen first, through the walls
 *  (that is in the file, tools/sound/party.sh), opens as we get there, is behind the door while he knocks, and goes on under Sebi, lower. */
const PARTY_SONG: readonly { at: number; from: number; seconds: number; level: typeof SONG }[] = [
  { at: 12.4, from: 0, seconds: 43, level: [[12.4, 0], [14.4, .3], [17, .42], [20.1, .55], [20.25, .6], [25.7, .6], [25.95, .36], [28.15, .36], [28.25, .42], [31.6, .42], [33.8, .17], [38.2, .17], [39.4, .6], [BEATS.morning - .3, .6], [BEATS.morning + 1.7, 0]] },
];

/** M-116: whose shoes, on the living room's floor: one recording each time, never one of the last two. */
const SHOES: Record<Leaver, keyof typeof STEPS> = { alex: 'sneakerWood', marica: 'sneakerWood', rada: 'leatherWood', klax: 'bootWood', sebi: 'sebiWood' };
/** dBFS in the loudest 100 ms, in the film's own mix (the takes are at -20): out of the door, away under the credits, Adiță's. `room`: the
 *  room's echo against the step. */
const STEP = { run: -28, door: -36, credits: -40, adita: -35, room: -17 } as const;

/** M-045: what follows the credits: who leaves, and whether the scare comes. */
export interface Afterwards { spared: boolean }
/** M-116: the empty flat under Adiță, in the film's own mix (the recording is at -20 dBFS rms): the same from his waking up to the end. The
 *  quiet does not change before his face. */
const BED = { level: 10 ** (-16 / 20), in: 1.5, out: 1.2 } as const;

/** Play from `from` seconds into the scene (M-159: of the new one, when it plays). A page without sound yet (no key or click) joins in when it gets it. */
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

function play(second: number, cast: readonly Character[], after?: Afterwards): () => void {
  let stop = () => {};
  // Everything below is told in the old scene's time; the new beginning lies before it, and nothing of the old one until he reads.
  const fresh = freshEnding(), from = second - (fresh ? BEFORE : 0), since = fresh ? SHOTS.reading : 0;
  try {
    const { context: ctx, out } = audio();
    const bus = ctx.createGain();
    bus.gain.value = MIX.film;
    bus.connect(out);
    const sources: AudioScheduledSourceNode[] = [];
    const zero = ctx.currentTime + .03 - from;
    const start = (source: AudioScheduledSourceNode, at: number, seconds: number, into: AudioNode, offset = 0) => {
      source.connect(into);
      const late = Math.max(0, from - at);
      if (late >= seconds) return;
      if (source instanceof AudioBufferSourceNode) source.start(zero + Math.max(at, from), offset + late, seconds - late);
      else { source.start(zero + Math.max(at, from)); source.stop(zero + at + seconds); }
      sources.push(source);
    };
    const level = (value = 1) => { const gain = ctx.createGain(); gain.gain.value = value; gain.connect(bus); return gain; };
    const record = (name: Name, at: number, into: AudioNode, offset = 0, seconds = Infinity) => {
      const buffer = buffers[name];
      if (!buffer) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      start(source, at, Math.min(seconds, buffer.duration - offset), into, offset);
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
    for (const [name, at, volume] of EFFECTS) if (at >= from && at >= since) record(name, at, level(volume));
    /** A gain that follows `curve`. */
    const rides = (curve: typeof SONG, shift = 0) => {
      const gain = level(levelAt(curve, from + shift));
      gain.gain.setValueAtTime(levelAt(curve, from + shift), zero + from);
      for (const [t, v] of curve) if (t - shift > from) gain.gain.linearRampToValueAtTime(v, zero + t - shift);
      return gain;
    };
    if (fresh) {
      for (const [name, at, volume, who] of BEFORE_EFFECTS) if (at - BEFORE >= from && (!who || cast.includes(who))) record(name, at - BEFORE, level(volume));
      for (const { at, from: offset, seconds, level: curve } of PARTY_SONG) record('party', at - BEFORE, rides(curve, BEFORE), offset, seconds);
      for (const at of RUNS) step('sebiWood', at - BEFORE, STEP.run);
      for (const at of COMES) step('sebiWood', at - BEFORE, STEP.door);
    }
    const songs = [...fresh ? [] : [['song', SONG]], ['credits', after ? LEAVING_SONG : CREDITS_SONG]] as [Name, typeof SONG][];
    if (after) {
      songs.push(['credits', END_SONG]);
      wakeUp(after);
    }
    for (const [name, curve] of songs) record(name, curve[0][0], rides(curve));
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
    if (!fresh && from < LIGHTS_AT) {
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
