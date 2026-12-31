// Sebi's voice (gameplay v2 §15). The recorded lines live in ./audio/sebi (copied from Art/Audio/Sebi with their
// manifest; ids kept). A line he starts below 16 °C plays its normal file; from 16 °C its pre-rendered possessed file
// (`say.horror`). There is no live voice effect. Opus in Ogg first, AAC (.m4a) where the browser cannot play it (iOS
// Safari).
// Browser only (import.meta.glob), like level/sources.ts.
import { EYE_HEIGHT, HZ, TALK } from './constants.ts';
import { lateness } from './late.ts';
import { doorHeard } from './granny/door.ts';
import type { Snapshot } from './protocol.ts';
import { AGAIN_MS, audio, DULL, sounding } from './sound.ts';
import { isPossessed } from './voice-lines.ts';

/** M-029 step 5: in the horror act a slow breath follows each of his lines, from where he spoke (synthesised: the
 *  packs have no breath). Filtered noise, in then out, about 1.6 s, quiet. */
function breathe(ctx: AudioContext, into: AudioNode, at: number) {
  const length = Math.round(ctx.sampleRate * 1.7);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 520, Q: .7 });
  const level = ctx.createGain();
  const g = level.gain;
  g.setValueAtTime(0, at);
  // In (rising, rougher), a pause, out (longer, lower).
  g.linearRampToValueAtTime(.16, at + .45);
  g.linearRampToValueAtTime(.02, at + .7);
  g.linearRampToValueAtTime(.12, at + .95);
  g.linearRampToValueAtTime(0, at + 1.65);
  band.frequency.setValueAtTime(700, at);
  band.frequency.linearRampToValueAtTime(380, at + 1.6);
  noise.connect(band).connect(level).connect(into);
  noise.start(at);
  noise.stop(at + 1.7);
  return noise;
}

const files = import.meta.glob('./audio/sebi/**/*.{ogg,m4a}', { query: '?url', import: 'default', eager: true }) as
  Record<string, string>;

type Format = 'ogg' | 'm4a';
function preferred(): Format {
  const probe = document.createElement('audio');
  return probe.canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a';
}

export function voiceUrl(id: string, horror: boolean, format: Format) {
  return files[`./audio/sebi/${isPossessed(id, horror) ? 'horror/' : ''}${format}/${id}.${format}`];
}

export interface VoiceOptions {
  /** Phones: the line comes from where Sebi stands, quieter with distance. The TV plays every line the same. */
  positional: boolean;
  volume: number;
  /** M-031: a line has just started to sound on this page (Sebi's mouth follows it). */
  onStart?: (id: string, horror: boolean, seconds: number) => void;
}

export function createVoice({ positional, volume, onStart }: VoiceOptions) {
  let format = preferred();
  // Compressed bytes are kept (about 60 kB a line); a line is decoded when it is spoken, not before.
  const bytes = new Map<string, Promise<ArrayBuffer | undefined>>();
  const load = (url: string) => {
    if (!bytes.has(url)) bytes.set(url, fetch(url).then((r) => r.ok ? r.arrayBuffer() : undefined).catch(() => undefined).then((data) => { if (!data) setTimeout(() => bytes.delete(url), AGAIN_MS); return data; }));
    return bytes.get(url)!;
  };
  let heard = -1;
  let fetched = 0;
  let current: { source: AudioBufferSourceNode; panner?: PannerNode; door?: BiquadFilterNode; fixed?: boolean; gain: GainNode; base: number } | undefined;
  /** M-055: he is behind a shut door. */
  let muffled = false;
  /** M-098: at the front door with Proprietara he is heard near it only. */
  let air = { level: 1, top: 20000 }, talking = false;
  let disposed = false;
  /** The breath after his last line (M-029), cut by the next line. */
  let breathing: AudioBufferSourceNode | undefined;
  const hush = () => { try { breathing?.stop(); } catch { /* Already ended. */ } breathing = undefined; };

  /** Fetch every line of one variant ahead of time, one after another, so nothing waits on the network later. */
  async function preload(horror: boolean) {
    for (const key of Object.keys(files)) {
      if (disposed) return;
      if (key.includes('/horror/') === horror && key.endsWith('.' + format)) await load(files[key]);
    }
  }

  async function decode(id: string, horror: boolean) {
    const ctx = audio().context;
    for (const kind of format === 'ogg' ? ['ogg', 'm4a'] as const : ['m4a'] as const) {
      const url = voiceUrl(id, horror, kind);
      const data = url && await load(url);
      if (!data) continue;
      try {
        // decodeAudioData empties the buffer it is given: hand it a copy.
        return await ctx.decodeAudioData(data.slice(0));
      } catch {
        // This browser said it plays Ogg and then did not: use the AAC files from here on.
        format = 'm4a';
      }
    }
    return undefined;
  }

  function place(panner: PannerNode, at: { x: number; z: number }) {
    const t = audio().context.currentTime;
    if (panner.positionX) {
      panner.positionX.setTargetAtTime(at.x, t, .05);
      panner.positionY.setTargetAtTime(1.6, t, .05);
      panner.positionZ.setTargetAtTime(at.z, t, .05);
    } else panner.setPosition(at.x, 1.6, at.z);
  }

  const OPEN = 20000;
  let asked = 0;
  /** The line that somebody cried out over (M-140). */
  let off = -1;
  const lag = lateness();
  let retired = false;
  async function speak(id: string, horror: boolean, state: Snapshot, centred: boolean, cut?: number) {
    // Loading and decoding take a moment: a line that a newer one has overtaken meanwhile stays unsaid.
    const mine = ++asked;
    const buffer = await decode(id, horror);
    if (!buffer || disposed && !retired || mine !== asked) return;
    const { context: ctx, out } = audio();
    // No tap or key yet on this page: nothing is queued for later.
    if (!sounding()) return;
    // One mouth: a new line cuts the one before it, and a breath still to come.
    try { current?.source.stop(); } catch { /* Already ended. */ }
    hush();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    // The horror act's hunt warning is said quieter (M-026).
    // M-211: 4 dB less from 16 °C on, or an ordinary line is as loud as a scare.
    const base = volume * (horror ? .63 : 1) * (state.sebi?.say?.id === id && state.sebi.say.soft ? TALK.softVolume : 1);
    gain.gain.value = base * air.level;
    let panner: PannerNode | undefined, door: BiquadFilterNode | undefined;
    if (positional && !centred && state.sebi) {
      // M-053: called up the stairs, his warning is heard in every room: it falls to about half, no further.
      const far = state.sebi.say?.id === id && state.sebi.sweep === 'warn';
      panner = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: far ? 'linear' : 'inverse', refDistance: 2.2, rolloffFactor: far ? .8 : talking ? 0 : 1.4,
        maxDistance: 30 });
      place(panner, state.sebi.say?.id === id && state.sebi.say.from || state.sebi);
      door = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: muffled ? DULL * 1.5 : air.top, Q: .4 });
      source.connect(panner).connect(door).connect(gain);
    } else source.connect(gain);
    gain.connect(out);
    const playing = current = { source, gain, base, panner, door, fixed: !!(state.sebi?.say?.id === id && state.sebi.say.from) };
    // Not after the lines said to this player face to face (the lecture), nor on the TV.
    const breath = horror && !centred;
    source.onended = () => {
      // A line cut by the next one gets no breath; one that ran out does (phones, horror act).
      if (current === playing && breath && positional && !disposed) breathing = breathe(ctx, panner ?? gain, ctx.currentTime + .35);
      if (current === playing) current = undefined;
    };
    source.start();
    // M-118: he breaks off.
    if (cut !== undefined) source.stop(ctx.currentTime + cut);
    // Not the fake voice: that one is not his mouth (M-029).
    if (!playing.fixed) onStart?.(id, horror, Math.min(cut ?? Infinity, buffer.duration));
  }

  return {
    /** With every snapshot. `ear`: where this page's listener stands and looks (phones). `centred`: the line is
     *  spoken to this player face to face (their lecture), so it comes from the middle, full volume. `behind`: a shut door
     *  is between them (M-055). */
    update(state: Snapshot, ear?: { x: number; z: number; yaw: number }, centred = false, behind = false) {
      if (disposed) return;
      // The second variant is fetched when the flat starts to turn (act 2), well before it is needed.
      if (fetched === 0) { fetched = 1; void preload(false); }
      if (fetched === 1 && state.act >= 2) { fetched = 2; void preload(true); }
      if (ear && positional) {
        const { listener, currentTime: t } = audio().context;
        const fx = -Math.sin(ear.yaw), fz = -Math.cos(ear.yaw);
        if (listener.positionX) {
          listener.positionX.setTargetAtTime(ear.x, t, .05);
          listener.positionY.setTargetAtTime(EYE_HEIGHT, t, .05);
          listener.positionZ.setTargetAtTime(ear.z, t, .05);
          listener.forwardX.setTargetAtTime(fx, t, .05);
          listener.forwardZ.setTargetAtTime(fz, t, .05);
        } else {
          listener.setPosition(ear.x, EYE_HEIGHT, ear.z);
          listener.setOrientation(fx, 0, fz, 0, 1, 0);
        }
      }
      // The door slams (16 °C): his line ends with hers.
      if (talking && state.visit?.phase === 'slam') { asked++; try { current?.source.stop(); } catch { /* Already ended. */ } }
      talking = state.phase === 'playing' && state.visit?.phase === 'talk';
      const next = talking ? doorHeard(state, positional ? ear : undefined) : { level: 1, top: OPEN };
      if (next.level !== air.level || next.top !== air.top) {
        air = next;
        current?.gain.gain.setTargetAtTime(current.base * air.level, audio().context.currentTime, .1);
        if (!muffled) current?.door?.frequency.setTargetAtTime(air.top, audio().context.currentTime, .1);
      }
      if (behind !== muffled) {
        muffled = behind;
        current?.door?.frequency.setTargetAtTime(behind ? DULL * 1.5 : air.top, audio().context.currentTime, .08);
      }
      // A fake line stays where it was said from; his own voice follows him.
      if (current?.panner && !current.fixed && state.sebi) place(current.panner, state.sebi);
      const late = lag(state.tick);
      const say = state.sebi?.say;
      // No line yet: a new round (a rematch starts his count again).
      if (!say) { heard = off = -1; return; }
      if (say.off !== undefined && off !== say.n) {
        off = say.n;
        asked++;
        // Out in a blink, no click.
        if (current) { const { currentTime: t } = audio().context; current.gain.gain.setTargetAtTime(0, t, .03); try { current.source.stop(t + .15); } catch { /* Already ended. */ } }
      }
      if (say.n === heard) return;
      heard = say.n;
      // M-029: the fake voice is for the phones only (from an empty room); the TV's speakers would give it away.
      if (say.from && !positional) return;
      // A line that started a while ago (this page just joined, or was offline) is not played late.
      if (say.off === undefined && state.tick - say.tick <= 1.5 * HZ && late < 1000) void speak(say.id, !!say.horror, state, centred, say.cut);
    },
    /** M-037: this line now, whatever the snapshot says. */
    say(id: string, state: Snapshot) { if (!disposed) void speak(id, isPossessed(id, state.act === 3), state, true); },
    /** M-037: quiet now: the line being said stops, and one still loading stays unsaid. */
    hush() {
      asked++;
      try { current?.source.stop(); } catch { /* Already ended. */ }
      hush();
    },
    /** The round is over for this page: his last line (the win) is still said, nothing after it. */
    finish(state: Snapshot) {
      this.update(state);
      disposed = retired = true;
    },
    dispose() {
      disposed = true;
      try { current?.source.stop(); } catch { /* Already ended. */ }
      hush();
    },
  };
}
