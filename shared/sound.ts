// Every sound that is not Sebi's voice. Most play a recorded file from ./audio/sfx (AAC, mono, loudness-matched to
// the voice at -16 LUFS, peaks capped at -1.5 dBTP). The files are sound-library PREVIEWS for private play only:
// replace them with licensed or CC0 files before any public release. Sounds without a file (static, window,
// thermostat rip, ear grab) are still synthesised here with Web Audio until Xer finds
// recordings: give the entry a `file` (`new URL('./audio/sfx/<name>.m4a', import.meta.url).href`) and play() uses it.
// If a file fails to load or decode, play() falls back to the synth.
// One AudioContext per page, resumed on the first tap or key (browsers start it suspended).
let context: AudioContext | undefined;
let master: GainNode | undefined;

export function audio() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = .9;
    master.connect(context.destination);
    // iPhones: play with the ringer switch on silent too (Safari 16.4+; ignored elsewhere).
    try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'playback'; } catch { /* Not there. */ }
    const resume = () => { if (context!.state === 'suspended') void context!.resume(); };
    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(type, resume, { passive: true });
    resume();
  }
  return { context, out: master! };
}

function noise(ctx: AudioContext, seconds: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  return source;
}

/** A gain that rises to `peak` in `attack` s and is silent again `seconds` after `at`. */
function envelope(ctx: AudioContext, out: AudioNode, at: number, seconds: number, peak: number, attack = .005) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, at + seconds);
  gain.connect(out);
  return gain;
}

// Four building blocks for the placeholders below.
/** Filtered noise: scrapes, cloth, water, grit. */
function grit(ctx: AudioContext, out: AudioNode, at: number, seconds: number, frequency: number, peak: number) {
  const source = noise(ctx, seconds);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 1.2;
  source.connect(filter).connect(envelope(ctx, out, at, seconds, peak, .004));
  source.start(at);
}
/** A sine that drops in pitch: thuds, steps, heartbeats. */
function thump(ctx: AudioContext, out: AudioNode, at: number, from: number, to: number, seconds: number, peak: number) {
  sweep(ctx, out, at, from, to, seconds, peak, 'sine');
}
/** A short pure tone that rings out: metal, glass, clicks. */
function ring(ctx: AudioContext, out: AudioNode, at: number, frequency: number, seconds: number, peak: number) {
  sweep(ctx, out, at, frequency, frequency, seconds, peak, 'sine');
}
function sweep(ctx: AudioContext, out: AudioNode, at: number, from: number, to: number, seconds: number, peak: number,
  type: OscillatorType) {
  const tone = ctx.createOscillator();
  tone.type = type;
  tone.frequency.setValueAtTime(from, at);
  if (to !== from) tone.frequency.exponentialRampToValueAtTime(to, at + seconds);
  tone.connect(envelope(ctx, out, at, seconds, peak, .008));
  tone.start(at);
  tone.stop(at + seconds + .02);
}

type Synth = (ctx: AudioContext, out: AudioNode, at: number) => void;
/** `files`: variations, one picked at random per play (never the same one twice in a row). */
interface Sound { synth: Synth; file?: string; files?: readonly string[] }

/** Sounds by name: a recorded file where there is one, the synth otherwise. Keep the names. */
export const SOUNDS = {
  /** The 1 s white-noise burst with a 60 Hz hum under the TV static at the 16 °C flip. */
  staticBurst: { synth(ctx, out, at) {
    const hiss = noise(ctx, 1);
    hiss.connect(envelope(ctx, out, at, 1, .5, .01));
    hiss.start(at);
    const hum = ctx.createOscillator();
    hum.frequency.value = 60;
    hum.connect(envelope(ctx, out, at, 1, .35, .02));
    hum.start(at);
    hum.stop(at + 1);
  } },
  /** "Clac": the fuse goes and every light dies. */
  powerCut: { file: new URL('./audio/sfx/powerCut.m4a', import.meta.url).href, synth(ctx, out, at) {
    const click = noise(ctx, .08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    click.connect(filter).connect(envelope(ctx, out, at, .09, .9, .002));
    click.start(at);
    const thud = ctx.createOscillator();
    thud.frequency.setValueAtTime(140, at);
    thud.frequency.exponentialRampToValueAtTime(40, at + .25);
    thud.connect(envelope(ctx, out, at, .3, .6));
    thud.start(at);
    thud.stop(at + .3);
  } },
  /** Sebi grinding his teeth, close by in the horror act. */
  teethGrind: { file: new URL('./audio/sfx/teethGrind.m4a', import.meta.url).href, synth(ctx, out, at) {
    for (let i = 0; i < 5; i++) grit(ctx, out, at + i * .11, .09, 1800 + i * 90, .22);
  } },
  /** One of Sebi's steps on the parquet. */
  footstep: { files: [1, 2, 3, 4, 5, 6].map((n) => new URL(`./audio/sfx/footstep-${n}.m4a`, import.meta.url).href), synth(ctx, out, at) {
    thump(ctx, out, at, 95, 48, .12, .5);
    grit(ctx, out, at, .05, 700, .12);
  } },
  /** A ghost knocking on a radiator: two metallic knocks. */
  radiatorKnock: { file: new URL('./audio/sfx/radiatorKnock.m4a', import.meta.url).href, synth(ctx, out, at) {
    for (const t of [0, .19]) {
      ring(ctx, out, at + t, 640, .22, .5);
      ring(ctx, out, at + t, 1510, .12, .25);
    }
  } },
  /** A room door opening or closing. */
  doorCreak: { file: new URL('./audio/sfx/doorCreak.m4a', import.meta.url).href, synth(ctx, out, at) { sweep(ctx, out, at, 210, 330, .32, .16, 'sawtooth'); } },
  /** The red room's door forced open from inside: long and loud. */
  redDoorCreak: { file: new URL('./audio/sfx/redDoorCreak.m4a', import.meta.url).href, synth(ctx, out, at) {
    sweep(ctx, out, at, 150, 420, 1.1, .32, 'sawtooth');
    sweep(ctx, out, at + .2, 310, 190, .9, .18, 'square');
  } },
  /** The low hum of the red door, heard near it. */
  redDoorHum: { file: new URL('./audio/sfx/redDoorHum.m4a', import.meta.url).href, synth(ctx, out, at) {
    sweep(ctx, out, at, 49, 51, 2.2, .3, 'sine');
    sweep(ctx, out, at, 98.5, 97, 2.2, .12, 'sine');
  } },
  /** One crack in the ice around the thermostat. */
  iceCrack: { file: new URL('./audio/sfx/iceCrack.m4a', import.meta.url).href, synth(ctx, out, at) {
    grit(ctx, out, at, .06, 5200, .5);
    ring(ctx, out, at + .02, 2900, .18, .22);
  } },
  /** The ice breaks: the thermostat is free. */
  iceBreak: { file: new URL('./audio/sfx/iceBreak.m4a', import.meta.url).href, synth(ctx, out, at) {
    for (let i = 0; i < 7; i++) grit(ctx, out, at + i * .045, .08, 6200 - i * 500, .45);
    ring(ctx, out, at + .1, 1900, .6, .25);
  } },
  /** USE on something in the red room that is not a difference. */
  wrongTouch: { file: new URL('./audio/sfx/wrongTouch.m4a', import.meta.url).href, synth(ctx, out, at) { thump(ctx, out, at, 180, 60, .35, .6); } },
  /** Sebi rips the thermostat off the wall. */
  thermostatRip: { synth(ctx, out, at) {
    grit(ctx, out, at, .18, 1200, .5);
    thump(ctx, out, at + .05, 160, 50, .3, .5);
  } },
  /** The thermostat clicks back onto its mount. */
  thermostatHang: { file: new URL('./audio/sfx/thermostatHang.m4a', import.meta.url).href, synth(ctx, out, at) {
    ring(ctx, out, at, 880, .09, .4);
    ring(ctx, out, at + .11, 1320, .2, .4);
  } },
  /** The thermostat (or anything heavy) hits the floor. */
  dropThud: { file: new URL('./audio/sfx/dropThud.m4a', import.meta.url).href, synth(ctx, out, at) { thump(ctx, out, at, 120, 38, .3, .7); } },
  /** Clothes landing on the floor. */
  clothesDrop: { file: new URL('./audio/sfx/clothesDrop.m4a', import.meta.url).href, synth(ctx, out, at) { grit(ctx, out, at, .22, 420, .3); } },
  /** A tap or the shower turned on. */
  waterRun: { file: new URL('./audio/sfx/waterRun.m4a', import.meta.url).href, synth(ctx, out, at) { grit(ctx, out, at, 1.4, 3400, .16); } },
  /** Sebi opening a window: the latch, then the wind. */
  windowOpen: { synth(ctx, out, at) {
    ring(ctx, out, at, 420, .08, .3);
    grit(ctx, out, at + .1, .9, 900, .14);
  } },
  /** One heartbeat while holding your breath in a hiding spot. */
  heartbeat: { file: new URL('./audio/sfx/heartbeat.m4a', import.meta.url).href, synth(ctx, out, at) {
    thump(ctx, out, at, 70, 42, .16, .8);
    thump(ctx, out, at + .22, 62, 40, .18, .55);
  } },
  /** Sebi's hand closes on an ear. */
  earGrab: { synth(ctx, out, at) { sweep(ctx, out, at, 520, 180, .22, .3, 'triangle'); } },
  /** A player becomes a ghost. */
  ghostTurn: { file: new URL('./audio/sfx/ghostTurn.m4a', import.meta.url).href, synth(ctx, out, at) {
    sweep(ctx, out, at, 660, 220, 1.2, .2, 'sine');
    sweep(ctx, out, at, 668, 226, 1.2, .2, 'sine');
  } },
  /** A ghost's ping on a red-room object. */
  ghostPing: { file: new URL('./audio/sfx/ghostPing.m4a', import.meta.url).href, synth(ctx, out, at) { ring(ctx, out, at, 1760, .5, .25); } },
} satisfies Record<string, Sound>;
export type SoundName = keyof typeof SOUNDS;

const files = new Map<string, Promise<AudioBuffer | undefined>>();
const last = new Map<string, number>();
/** The file to play: the one file, or a random variation that is not the last one played. */
function pick(name: string, sound: Sound) {
  if (!sound.files?.length) return sound.file;
  let i = Math.floor(Math.random() * sound.files.length);
  if (sound.files.length > 1 && i === last.get(name)) i = (i + 1 + Math.floor(Math.random() * (sound.files.length - 1))) % sound.files.length;
  last.set(name, i);
  return sound.files[i];
}

/** Play a named sound now, at `volume` 0..1. Never throws: a page without audio just stays silent. */
export function play(name: SoundName, volume = 1) {
  try {
    const { context: ctx, out } = audio();
    // No tap or key yet on this page: the sound is dropped, not queued (they would all play at once at the first tap).
    if (ctx.state !== 'running') return;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(out);
    const sound: Sound = SOUNDS[name];
    const file = pick(name, sound);
    if (!file) { sound.synth(ctx, gain, ctx.currentTime + .005); return; }
    if (!files.has(file)) {
      files.set(file, fetch(file).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .catch(() => undefined));
    }
    void files.get(file)!.then((buffer) => {
      if (!buffer) { sound.synth(ctx, gain, ctx.currentTime + .005); return; }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.start();
    });
  } catch { /* No audio on this page. */ }
}

/** M-026: the ambience beds (TV only), replacing the synthesised music: a calm room tone in act 1, a dark drone in
 *  act 2, a deep rumble in act 3 (sound-library previews, -16 LUFS: played low, under Sebi's voice). Each bed loops
 *  with a crossfade (the next pass starts `overlap` s before the last one ends); a new act crossfades beds. */
const BEDS = {
  1: new URL('./audio/ambience/room-act1.m4a', import.meta.url).href,
  2: new URL('./audio/ambience/tension-act2.m4a', import.meta.url).href,
  3: new URL('./audio/ambience/horror-act3.m4a', import.meta.url).href,
} as const;
export const AMBIENCE = { level: { 1: .22, 2: .26, 3: .32 }, overlap: 2.5, fade: 2 } as const;

const RISE = Float32Array.from({ length: 64 }, (_, i) => Math.sin(i / 63 * Math.PI / 2));
const FALL = Float32Array.from({ length: 64 }, (_, i) => Math.cos(i / 63 * Math.PI / 2));

export function createAmbience() {
  const buffers = new Map<number, Promise<AudioBuffer | undefined>>();
  let current: { bed: 1 | 2 | 3; gain: GainNode; timer: ReturnType<typeof setTimeout> | undefined; sources: AudioBufferSourceNode[] } | undefined;
  const load = (ctx: AudioContext, bed: 1 | 2 | 3) => {
    if (!buffers.has(bed)) {
      buffers.set(bed, fetch(BEDS[bed]).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => undefined));
    }
    return buffers.get(bed)!;
  };
  function fadeOut(playing: NonNullable<typeof current>) {
    const ctx = playing.gain.context;
    clearTimeout(playing.timer);
    playing.timer = undefined;
    playing.gain.gain.cancelScheduledValues(ctx.currentTime);
    playing.gain.gain.setValueAtTime(playing.gain.gain.value, ctx.currentTime);
    playing.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + AMBIENCE.fade);
    setTimeout(() => {
      for (const source of playing.sources) try { source.stop(); } catch { /* Ended. */ }
      playing.gain.disconnect();
    }, AMBIENCE.fade * 1000 + 200);
  }
  function start(bed: 1 | 2 | 3) {
    if (current?.bed === bed) return;
    try {
      const { context: ctx, out } = audio();
      if (current) fadeOut(current);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      const playing: NonNullable<typeof current> = current = { bed, gain, timer: undefined, sources: [] };
      void load(ctx, bed).then((buffer) => {
        if (!buffer || current !== playing) return;
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(AMBIENCE.level[bed], ctx.currentTime + AMBIENCE.fade);
        // One pass: fades in over the overlap, out over the overlap; the next one is queued to start as it fades.
        const pass = (at: number) => {
          if (current !== playing) return;
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const part = ctx.createGain();
          const end = at + buffer.duration;
          // Equal-power seam: sine in, cosine out, so the two passes add up to a steady level (no 3 dB dip).
          part.gain.value = 0;
          part.gain.setValueCurveAtTime(RISE, at, AMBIENCE.overlap);
          part.gain.setValueCurveAtTime(FALL, end - AMBIENCE.overlap, AMBIENCE.overlap);
          source.connect(part).connect(gain);
          source.start(at);
          source.stop(end);
          playing.sources = [...playing.sources.filter((s) => s !== source).slice(-1), source];
          source.onended = () => part.disconnect();
          const next = end - AMBIENCE.overlap;
          // Queued well ahead (a throttled tab's timers run late): the start time itself is exact on the audio clock.
          playing.timer = setTimeout(() => pass(Math.max(next, ctx.currentTime + .05)), Math.max(0, (next - ctx.currentTime - 15) * 1000));
        };
        pass(ctx.currentTime + .05);
      });
    } catch { /* No audio on this page. */ }
  }
  return {
    start,
    stop() { if (current) fadeOut(current); current = undefined; },
  };
}

/** M-026: the chase layer (synthesised; no chase stems in the sound packs). A driving 150 bpm loop: a low pulse in
 *  eighths, a thump on the beat, a tense minor-second stab every bar and offbeat ticks. `set(level)` 0–1 follows the
 *  danger; going to 0 fades out over `fade` s. The scheduler sleeps while it is silent (no CPU when nothing chases). */
export function createChase({ fade = 3 } = {}) {
  const beat = 60 / 150, eighth = beat / 2;
  let gain: GainNode | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let next = 0, step = 0, level = 0, silentSince = 0;
  let hiss: AudioBuffer | undefined;
  /** The offbeat tick: one short noise buffer, made once and replayed (no garbage per beat). */
  function tick(ctx: AudioContext, out: AudioNode, at: number) {
    if (!hiss) {
      hiss = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .05), ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = hiss;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    source.connect(filter).connect(envelope(ctx, out, at, .05, .25, .004));
    source.start(at);
  }
  function voice(ctx: AudioContext, out: AudioNode, type: OscillatorType, frequency: number, at: number, seconds: number, peak: number, cutoff?: number) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    let node: AudioNode = osc;
    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      node = osc.connect(filter);
    }
    node.connect(envelope(ctx, out, at, seconds, peak, .006));
    osc.start(at);
    osc.stop(at + seconds + .05);
  }
  function schedule() {
    const { context: ctx } = audio();
    if (ctx.state !== 'running' || !gain) return;
    if (level === 0 && gain.gain.value < .002) {
      if (!silentSince) silentSince = ctx.currentTime;
      // Silent for a while: sleep until the next set() above 0.
      if (ctx.currentTime - silentSince > fade + 1) { clearInterval(timer); timer = undefined; return; }
    } else silentSince = 0;
    if (next < ctx.currentTime) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .25) {
      const bar = Math.floor(step / 8) % 4, inBar = step % 8;
      // Bass: A1, and a step up to B♭1 in the last bar (the tension turns).
      voice(ctx, gain, 'sawtooth', bar === 3 ? 58.27 : 55, next, eighth * .9, .5, 220);
      if (inBar % 2 === 0) thump(ctx, gain, next, 120, 45, .18, .9);
      if (inBar % 2 === 1) tick(ctx, gain, next);
      // The stab: A4 against B♭4, on the first beat of every bar and the "and" of beat 3.
      if (inBar === 0 || inBar === 5) {
        voice(ctx, gain, 'sawtooth', 440, next, .22, .12, 2400);
        voice(ctx, gain, 'sawtooth', 466.16, next, .22, .1, 2400);
      }
      next += eighth;
      step++;
    }
  }
  function set(target: number) {
    try {
      const { context: ctx, out } = audio();
      if (!gain) {
        gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(out);
      }
      target = Math.max(0, Math.min(1, target));
      if (Math.abs(target - level) < .02 && (target > 0 || level === 0)) return;
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      // Up quickly (he is coming), down slowly (he lost you): `fade` s to silence.
      if (target > level) gain.gain.setTargetAtTime(target * .35, t, .25);
      else if (target === 0) gain.gain.linearRampToValueAtTime(0, t + fade);
      else gain.gain.setTargetAtTime(target * .35, t, .6);
      level = target;
      if (target > 0 && !timer) { silentSince = 0; timer = setInterval(schedule, 60); }
    } catch { /* No audio on this page. */ }
  }
  return {
    set,
    dispose() { clearInterval(timer); timer = undefined; gain?.disconnect(); gain = undefined; level = 0; },
  };
}
