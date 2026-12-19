// Every sound that is not Sebi's voice. PLACEHOLDERS: all of them are synthesised here with Web Audio, so the game
// ships no ambience or SFX files yet. Xer drops in a sound pack later: give an entry of SOUNDS a file
// (`file: new URL('./audio/<name>.ogg', import.meta.url).href`) and play() uses it instead of the synth.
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

type Synth = (ctx: AudioContext, out: AudioNode, at: number) => void;
interface Sound { synth: Synth; file?: string }

/** Placeholder sounds by name. Keep the names when the real pack comes in. */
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
  powerCut: { synth(ctx, out, at) {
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
} satisfies Record<string, Sound>;
export type SoundName = keyof typeof SOUNDS;

const files = new Map<string, Promise<AudioBuffer | undefined>>();

/** Play a named sound now, at `volume` 0..1. Never throws: a page without audio just stays silent. */
export function play(name: SoundName, volume = 1) {
  try {
    const { context: ctx, out } = audio();
    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(out);
    const sound: Sound = SOUNDS[name];
    if (!sound.file) { sound.synth(ctx, gain, ctx.currentTime + .005); return; }
    if (!files.has(sound.file)) {
      files.set(sound.file, fetch(sound.file).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .catch(() => undefined));
    }
    void files.get(sound.file)!.then((buffer) => {
      if (!buffer) { sound.synth(ctx, gain, ctx.currentTime + .005); return; }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.start();
    });
  } catch { /* No audio on this page. */ }
}

/** Placeholder music beds (TV only): a light sitcom loop for acts 1 and 2, a low drone for the horror act. */
export function createMusic() {
  let stop = () => {};
  let current: 'sitcom' | 'horror' | undefined;
  function start(bed: 'sitcom' | 'horror') {
    if (bed === current) return;
    stop();
    current = bed;
    try {
      const { context: ctx, out } = audio();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(bed === 'sitcom' ? .05 : .11, ctx.currentTime + 1.5);
      gain.connect(out);
      const nodes: AudioScheduledSourceNode[] = [];
      let timer: ReturnType<typeof setInterval> | undefined;
      if (bed === 'sitcom') {
        // A bouncy I–vi–IV–V arpeggio, one note every 240 ms.
        const chords = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
        let step = 0;
        timer = setInterval(() => {
          if (ctx.state !== 'running') return;
          const chord = chords[Math.floor(step / 8) % chords.length];
          const note = ctx.createOscillator();
          note.type = 'triangle';
          note.frequency.value = chord[step % 3] * (step % 8 === 7 ? 2 : 1);
          note.connect(envelope(ctx, gain, ctx.currentTime, .22, 1, .01));
          note.start();
          note.stop(ctx.currentTime + .25);
          step++;
        }, 240);
      } else {
        // Two detuned low sines beating against each other, and a thin high tone that drifts.
        for (const [frequency, level] of [[55, .8], [58.3, .7], [831, .04]]) {
          const tone = ctx.createOscillator();
          tone.frequency.value = frequency;
          const part = ctx.createGain();
          part.gain.value = level;
          tone.connect(part).connect(gain);
          tone.start();
          nodes.push(tone);
        }
        const drift = ctx.createOscillator();
        drift.frequency.value = .07;
        const depth = ctx.createGain();
        depth.gain.value = 9;
        drift.connect(depth).connect((nodes[2] as OscillatorNode).frequency);
        drift.start();
        nodes.push(drift);
      }
      stop = () => {
        clearInterval(timer);
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setTargetAtTime(0, ctx.currentTime, .15);
        for (const node of nodes) node.stop(ctx.currentTime + 1);
        setTimeout(() => gain.disconnect(), 1200);
      };
    } catch { stop = () => {}; }
  }
  return { start, stop() { stop(); stop = () => {}; current = undefined; } };
}
