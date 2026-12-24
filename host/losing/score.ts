// M-083: the losing scene's sound: the approved mix in two pieces, both cut at the scene's own seconds: the night and the morning (Sebi's
// two lines and the music box, Grieg's "Morning Mood", are in it), then the door (one that hits, one that does not, for a room without
// scares). What he says at the door is played here, because it changes. All of it at the TV's voice level (MIX.film).
import { audio, MIX } from '../../shared/sound.ts';
import { voiceUrl } from '../../shared/voice.ts';
import { SHORT_FROM, VISIT_LINES, type Visit } from './timeline.ts';

const own = (name: string) => new URL(`./audio/${name}.m4a`, import.meta.url).href;
const FILES = { morning: own('morning'), visit: own('visit'), kind: own('kind'), L20: voiceUrl('L20', true, 'm4a'), X1: voiceUrl('X1', true, 'm4a'), M4: voiceUrl('M4', true, 'm4a') };
type Name = keyof typeof FILES;
/** Where the door's piece begins in the scene. */
const DOOR_AT = 16.8;
/** His voice at the door against the rest, and its echo in the hall: seconds later, how loud, from which side. */
const VOICE = 1.6, ECHO = [[.09, .28, -.4], [.17, .18, .4], [.29, .12, .4], [.43, .07, .4]] as const;
let buffers: Partial<Record<Name, AudioBuffer>> = {};
let loading: Promise<void> | undefined;

/** Fetch and decode everything ahead. A file that fails is a missing sound, never a missing scene. */
export function loadScore() {
  const mine = buffers;
  loading ??= Promise.all((Object.keys(FILES) as Name[]).map(async (name) => {
    try {
      const data = await fetch(FILES[name], { priority: 'low' }).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`)));
      mine[name] = await audio().context.decodeAudioData(data);
    } catch (error) { console.warn('losing scene: no sound', name, error); }
  })).then((): void => undefined);
  return loading;
}
export function dropScore() { buffers = {}; loading = undefined; }

export interface Told { visit: Visit; spared: boolean }
/** Play from `from` seconds into the scene; a page without sound yet joins in when it gets it. */
export function playScore(from: number, told: Told): () => void {
  let stop = () => {};
  try {
    const { context } = audio();
    if (context.state === 'running') return play(from, told);
    const asked = performance.now();
    const wake = () => {
      if (context.state !== 'running') return;
      context.removeEventListener('statechange', wake);
      stop = play(from + (performance.now() - asked) / 1000, told);
    };
    context.addEventListener('statechange', wake);
    return () => { context.removeEventListener('statechange', wake); stop(); };
  } catch (error) { console.warn('losing scene: no sound', error); }
  return stop;
}

function play(from: number, { visit, spared }: Told) {
  const { context: ctx, out } = audio(), zero = ctx.currentTime + .03 - from, sources: AudioBufferSourceNode[] = [];
  const level = (value: number, into: AudioNode) => { const gain = ctx.createGain(); gain.gain.value = value; gain.connect(into); return gain; };
  const bus = level(MIX.film, out);
  // Not in the middle of a sound, at full height.
  if (from >= SHORT_FROM) { bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(MIX.film, zero + from + .15); }
  /** The recording from its second `a` to `b`, at `at` in the scene. */
  const put = (name: Name, at: number, into: AudioNode, a = 0, b = Infinity) => {
    const buffer = buffers[name], late = Math.max(0, from - at);
    if (!buffer) return;
    const seconds = Math.min(b, buffer.duration) - a - late;
    if (seconds <= 0) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(into);
    source.start(zero + at + late, a + late, seconds);
    sources.push(source);
  };
  put('morning', 0, bus);
  put(spared ? 'kind' : 'visit', DOOR_AT, bus);
  if (!spared) for (const { id, at, from: a, to: b } of VISIT_LINES[visit]) {
    // Its ends without a click.
    const voice = ctx.createGain(), edge = .012;
    voice.gain.setValueAtTime(0, Math.max(ctx.currentTime, zero + at));
    voice.gain.linearRampToValueAtTime(VOICE, Math.max(ctx.currentTime, zero + at) + edge);
    voice.gain.setValueAtTime(VOICE, Math.max(ctx.currentTime + edge, zero + at + b - a - edge));
    voice.gain.linearRampToValueAtTime(0, Math.max(ctx.currentTime + 2 * edge, zero + at + b - a));
    voice.connect(bus);
    for (const [later, share, side] of ECHO) {
      const delay = ctx.createDelay(1), pan = ctx.createStereoPanner();
      delay.delayTime.value = later;
      pan.pan.value = side;
      voice.connect(delay).connect(level(share, pan));
      pan.connect(bus);
    }
    put(id as Name, at, voice, a, b);
  }
  return () => {
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + .12);
    for (const source of sources) try { source.stop(now + .15); } catch { /* Never started. */ }
    setTimeout(() => bus.disconnect(), 400);
  };
}
