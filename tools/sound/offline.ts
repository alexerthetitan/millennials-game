// M-141: just enough of Web Audio, in Node, to draw what a synth in the game's code sounds like (tests/m141-shrill.test.ts).
// Every node works out its whole sound once; no real time, no browser. What a synth needs and this lacks throws.
import { RATE } from './shrill.ts';

type Event = { kind: 'set' | 'line' | 'curve' | 'target'; v: number; t: number; tau?: number };
class Param {
  value: number;
  private events: Event[] = [];
  private inputs: Node[] = [];
  constructor(value: number) { this.value = value; }
  setValueAtTime(v: number, t: number) { this.events.push({ kind: 'set', v, t }); return this; }
  linearRampToValueAtTime(v: number, t: number) { this.events.push({ kind: 'line', v, t }); return this; }
  exponentialRampToValueAtTime(v: number, t: number) { this.events.push({ kind: 'curve', v, t }); return this; }
  setTargetAtTime(v: number, t: number, tau: number) { this.events.push({ kind: 'target', v, t, tau }); return this; }
  cancelScheduledValues() { return this; }
  feed(node: Node) { this.inputs.push(node); }
  get still() { return !this.events.length && !this.inputs.length; }
  draw(n: number) {
    const out = new Float64Array(n).fill(this.value), events = this.events.toSorted((a, b) => a.t - b.t);
    let k = 0, from = this.value, since = 0, last = this.value, target: Event | undefined;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      while (k < events.length && events[k].t <= t) { const e = events[k++]; if (e.kind === 'target') { from = last; target = e; } else { from = e.v; target = undefined; } since = e.t; }
      const next = events[k];
      if (target) last = target.v + (from - target.v) * Math.exp(-(t - since) / target.tau!);
      else if (next?.kind === 'line') last = from + (next.v - from) * (t - since) / (next.t - since);
      else if (next?.kind === 'curve') last = from * (next.v / from) ** ((t - since) / (next.t - since));
      else last = from;
      out[i] = last;
    }
    for (const input of this.inputs) { const x = input.draw(n); for (let i = 0; i < n; i++) out[i] += x[i]; }
    return out;
  }
}

abstract class Node {
  private inputs: Node[] = [];
  private done?: Float64Array;
  connect<T extends Node | Param>(to: T): T { if (to instanceof Param) to.feed(this); else to.inputs.push(this); return to; }
  disconnect() { /* Nothing here goes on. */ }
  protected mix(n: number) { const out = new Float64Array(n); for (const input of this.inputs) { const x = input.draw(n); for (let i = 0; i < n; i++) out[i] += x[i]; } return out; }
  draw(n: number) { return this.done ??= this.make(n); }
  protected abstract make(n: number): Float64Array;
}
type Options = Record<string, unknown>;
function put(node: object, options: Options = {}) {
  for (const [key, v] of Object.entries(options)) { const own = (node as Options)[key]; if (own instanceof Param) own.value = v as number; else if (key in node) (node as Options)[key] = v; else throw new Error('offline audio has no ' + key); }
}
class Gain extends Node {
  gain = new Param(1);
  constructor(_: unknown, o?: Options) { super(); put(this, o); }
  protected make(n: number) { const x = this.mix(n), g = this.gain.draw(n); return x.map((v, i) => v * g[i]); }
}
abstract class Source extends Node {
  protected from = Infinity; protected to = Infinity;
  onended?: () => void;
  start(t = 0) { this.from = t; }
  stop(t = 0) { this.to = t; }
}
class Oscillator extends Source {
  type = 'sine'; frequency = new Param(440); detune = new Param(0);
  constructor(_: unknown, o?: Options) { super(); put(this, o); }
  protected make(n: number) {
    const f = this.frequency.draw(n), out = new Float64Array(n);
    let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      if (t < this.from || t >= this.to) continue;
      const w = 2 * Math.PI * turn;
      if (this.type === 'sine') out[i] = Math.sin(w);
      // Built from its overtones, like the browser's: a plain corner would fold back as whistles that are not there.
      else for (let k = 1; k * f[i] < 20000 && k < 64; k++) {
        if (this.type === 'sawtooth') out[i] += Math.sin(k * w) * 2 / Math.PI / k * (k % 2 ? 1 : -1);
        else if (k % 2) out[i] += this.type === 'square' ? Math.sin(k * w) * 4 / Math.PI / k : Math.sin(k * w) * 8 / Math.PI ** 2 / k ** 2 * (k % 4 === 1 ? 1 : -1);
      }
      turn += f[i] / RATE;
    }
    return out;
  }
}
class Samples {
  private data: Float32Array;
  length: number; sampleRate: number; numberOfChannels = 1;
  constructor(length: number, sampleRate: number) { this.length = length; this.sampleRate = sampleRate; this.data = new Float32Array(length); }
  get duration() { return this.length / this.sampleRate; }
  getChannelData() { return this.data; }
}
class BufferSource extends Source {
  buffer?: Samples; loop = false; playbackRate = new Param(1);
  constructor(_: unknown, o?: Options) { super(); put(this, o); }
  protected make(n: number) {
    const out = new Float64Array(n), rate = this.playbackRate.draw(n), data = this.buffer!.getChannelData();
    let at = 0;
    for (let i = 0; i < n; i++) {
      if (i / RATE < this.from || i / RATE >= this.to) continue;
      if (this.loop) at %= data.length;
      out[i] = data[Math.floor(at)] ?? 0;
      at += rate[i];
    }
    return out;
  }
}
class Biquad extends Node {
  type = 'lowpass'; frequency = new Param(350); Q = new Param(1); gain = new Param(0);
  constructor(_: unknown, o?: Options) { super(); put(this, o); }
  protected make(n: number) {
    const x = this.mix(n), f = this.frequency.draw(n), q = this.Q.draw(n), out = new Float64Array(n);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    for (let i = 0; i < n; i++) {
      if (i % 32 === 0) {
        const w = 2 * Math.PI * Math.min(f[i], RATE / 2) / RATE, cos = Math.cos(w), sin = Math.sin(w);
        const alpha = sin / 2 / (this.type === 'bandpass' ? q[i] : 10 ** (q[i] / 20)), a0 = 1 + alpha;
        if (this.type === 'bandpass') { b0 = alpha; b1 = 0; b2 = -alpha; }
        else if (this.type === 'lowpass') { b0 = b2 = (1 - cos) / 2; b1 = 1 - cos; }
        else if (this.type === 'highpass') { b0 = b2 = (1 + cos) / 2; b1 = -1 - cos; }
        else throw new Error('offline audio has no filter ' + this.type);
        b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * cos / a0; a2 = (1 - alpha) / a0;
      }
      const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = y; out[i] = y;
    }
    return out;
  }
}

const context = { sampleRate: RATE, currentTime: 0, state: 'running', createGain: () => new Gain(0), createOscillator: () => new Oscillator(0), createBufferSource: () => new BufferSource(0),
  createBiquadFilter: () => new Biquad(0), createBuffer: (_: number, length: number, rate: number) => new Samples(length, rate) };
/** What `synth` sounds like, `seconds` long, the same every time: chance is drawn from a fixed row. */
export function draw(synth: (ctx: AudioContext, out: AudioNode, at: number) => void, seconds = 5) {
  const scope = globalThis as unknown as Record<string, unknown>, names = { GainNode: Gain, OscillatorNode: Oscillator, AudioBufferSourceNode: BufferSource, BiquadFilterNode: Biquad };
  const chance = Math.random, before = Object.keys(names).map((name) => [name, scope[name]] as const), out = new Gain(0);
  let seed = 141;
  Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
  Object.assign(scope, names);
  try { synth(context as unknown as AudioContext, out as unknown as AudioNode, 0); }
  finally { Math.random = chance; for (const [name, v] of before) if (v === undefined) delete scope[name]; else scope[name] = v; }
  const x = Float32Array.from(out.draw(Math.round(seconds * RATE)));
  let end = x.length;
  while (end > 1 && Math.abs(x[end - 1]) < 1e-4) end--;
  return x.slice(0, end);
}
