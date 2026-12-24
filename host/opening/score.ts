// M-076: the opening scene's sound. The song in two parts (the second one enters with the cold), the noises of each shot cut out of
// the whole scene's, and Sebi's voice message. Everything is put on the audio clock at once; the returned function silences it.
import { audio, MIX } from '../../shared/sound.ts';
import { BEAT, MESSAGE, type OpeningPlan } from '../../shared/opening.ts';

const part = (name: string) => new URL(`./audio/${name}.m4a`, import.meta.url).href;
// TO BE REPLACED before the game is ever published: music_a and music_b are a commercial song (Paraziții, "Am comis-o din nou nr. 64").
const FILES = { a: part('music_a'), b: part('music_b'), sfx: part('sfx'), voice: new URL('../../shared/audio/phone_message.m4a', import.meta.url).href };
type Name = keyof typeof FILES;
let buffers: Partial<Record<Name, AudioBuffer>> = {};
let loading: Promise<void> | undefined;

/** Fetch and decode everything ahead. A file that fails is a missing sound, never a missing scene. */
export function loadScore() {
  const mine = buffers;
  loading ??= Promise.all((Object.keys(FILES) as Name[]).map(async (name) => {
    try {
      const data = await fetch(FILES[name]).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`)));
      // Into the ones that were asked for: after a drop nobody has them.
      mine[name] = await audio().context.decodeAudioData(data);
    } catch (error) { console.warn('opening scene: no sound', name, error); }
  })).then((): void => undefined);
  return loading;
}
export function dropScore() { buffers = {}; loading = undefined; }

/** Where the song is while he talks. */
const UNDER = .3;
/** His voice in the video's mix, against the parts' level. */
const VOICE = 1.35;
/** The song's own cold start: part b begins this long before the hit. */
const ENTER = .012;
/** The song goes out with the picture. */
const OUT = .9;
/** A cut in the noises, so that it does not click. */
const EDGE = .012;

/** Play from `from` seconds into the scene; a page without sound yet joins in when it gets it. */
export function playScore(plan: OpeningPlan, from: number): () => void {
  let stop = () => {};
  try {
    const { context } = audio();
    if (context.state === 'running') return play(plan, from);
    const asked = performance.now();
    const wake = () => {
      if (context.state !== 'running') return;
      context.removeEventListener('statechange', wake);
      stop = play(plan, from + (performance.now() - asked) / 1000);
    };
    context.addEventListener('statechange', wake);
    return () => { context.removeEventListener('statechange', wake); stop(); };
  } catch (error) { console.warn('opening scene: no sound', error); }
  return stop;
}

function play(plan: OpeningPlan, from: number) {
  const { context: ctx, out } = audio(), zero = ctx.currentTime + .03 - from, sources: AudioBufferSourceNode[] = [];
  const level = (value: number, into: AudioNode) => { const gain = ctx.createGain(); gain.gain.value = value; gain.connect(into); return gain; };
  const bus = level(MIX.film, out), song = level(1, bus);
  /** `buffer` from `offset` for `seconds` into it, at `at` in the scene. */
  const put = (name: Name, at: number, offset: number, seconds: number, into: AudioNode) => {
    const buffer = buffers[name], late = Math.max(0, from - at);
    if (!buffer || late >= seconds) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(into);
    source.start(zero + at + late, offset + late, seconds - late);
    sources.push(source);
  };
  // The start of the song ends where the cold hits, whatever was left out before it.
  const first = buffers.a, enter = plan.cold - ENTER;
  if (first) {
    const offset = Math.max(0, first.duration - enter), fade = level(1, song);
    if (offset > .01 && from < .05) { fade.gain.setValueAtTime(0, zero); fade.gain.linearRampToValueAtTime(1, zero + .05); }
    put('a', Math.max(0, enter - first.duration), offset, first.duration - offset, fade);
  }
  const rest = level(1, song), end = plan.seconds;
  rest.gain.setValueAtTime(1, Math.max(ctx.currentTime, zero + end - OUT));
  rest.gain.linearRampToValueAtTime(0, Math.max(ctx.currentTime + .01, zero + end));
  put('b', enter, 0, end - enter, rest);
  // Down under his voice.
  for (const [i, { from: a, to: b }] of MESSAGE.entries()) {
    const at = plan.lines[i], over = at + b - a;
    if (over + .35 <= from) continue;
    const down = Math.max(ctx.currentTime, zero + at - .25);
    song.gain.setValueAtTime(1, down);
    song.gain.linearRampToValueAtTime(UNDER, down + .25);
    song.gain.setValueAtTime(UNDER, Math.max(down + .25, zero + over));
    song.gain.linearRampToValueAtTime(1, Math.max(down + .25, zero + over) + .35);
    put('voice', at, a, b - a, level(VOICE, bus));
  }
  // The noises: each shot's own piece of the whole scene's; one piece while nothing was left out between two shots.
  const pieces: { from: number; to: number; whole: number }[] = [];
  for (const cut of [...plan.cuts, { from: plan.logo, to: plan.seconds, whole: 30.5 - (plan.seconds - plan.logo) }]) {
    // A `message` made longer (nobody to cut to): not the noises of the shots after it.
    const to = 'id' in cut && cut.id === 'message' ? Math.min(cut.to, cut.from + 3 * BEAT) : cut.to, last = pieces.at(-1);
    if (last && Math.abs(last.whole + cut.from - last.from - cut.whole) < .02) last.to = to;
    else pieces.push({ from: cut.from, to, whole: cut.whole });
  }
  for (const piece of pieces) {
    const gain = level(1, bus);
    if (piece.from >= from) { gain.gain.setValueAtTime(0, Math.max(ctx.currentTime, zero + piece.from)); gain.gain.linearRampToValueAtTime(1, zero + piece.from + EDGE); }
    if (piece.to > from + EDGE) { gain.gain.setValueAtTime(1, zero + piece.to - EDGE); gain.gain.linearRampToValueAtTime(0, zero + piece.to); }
    put('sfx', piece.from, piece.whole, piece.to - piece.from, gain);
  }
  return () => {
    const now = ctx.currentTime;
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + .12);
    for (const source of sources) try { source.stop(now + .15); } catch { /* Never started. */ }
  };
}
