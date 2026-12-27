// TV quality presets (M-019). The phones have one light profile (shared/level/model.ts 'phone').
export interface Quality {
  name: 'high' | 'medium' | 'low';
  /** Internal resolution of the eight feeds relative to the screen. */
  scale: number;
  /** Screen-space ambient occlusion + bloom pass (host/post.ts). */
  post: boolean;
  /** 1: every feed every frame. 2: half the feeds each frame (each camera at half the screen's rate, like real
   *  30 fps security footage), which halves the CPU cost of the wall on a weak laptop (M-021). */
  stride: 1 | 2;
  /** M-040: the same for the feeds out of focus on the WebGPU wall alone, so the focused one keeps the screen's rate. */
  others?: 1 | 2;
  lower?: Quality;
}

const low: Quality = { name: 'low', scale: .6, post: false, stride: 2 };
const medium: Quality = { name: 'medium', scale: .8, post: false, stride: 2, lower: low };
const high: Quality = { name: 'high', scale: 1, post: true, stride: 1, others: 2, lower: medium };

/** Auto preset (M-021): step down when a 3 s window has p95 frame time over this many ms or runs under MIN_FPS.
 *  22 ms, not 20: a 50 Hz TV's vsync alone gives 20 ms frames. Never back up mid-round, so presets never flap. */
/** `windows`: slow windows in a row before stepping down (M-021 step 5: one busy moment, e.g. phones joining on the
 *  same machine, cost a TV that holds high a whole round on medium). */
export const STEP_DOWN = { p95: 22, minFps: 45, windowMs: 3000, windows: 2 } as const;

export function shouldStepDown(deltas: readonly number[]) {
  if (deltas.length < 10) return false;
  const sorted = [...deltas].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(.95 * sorted.length)];
  const fps = 1000 * deltas.length / deltas.reduce((a, b) => a + b, 0);
  return p95 > STEP_DOWN.p95 || fps < STEP_DOWN.minFps;
}
export const QUALITIES = { high, medium, low };

/** M-147: a slow graphics chip first gets a slightly smaller picture and keeps every effect; only then a lower preset, which drops the
 *  contact shadows and reflections at once. `cpuMs`: a main thread that needs this much itself gains nothing from fewer pixels. */
export const FINER = { steps: [1, .9, .8], cpuMs: 11 } as const;
/** What a TV that is too slow draws next: the preset and its share of the resolution. Undefined: it is at the bottom. */
export function stepDown(quality: Quality, share: number, cpuMs: number, small: boolean): { quality: Quality; share: number } | undefined {
  const next = FINER.steps.find((step) => step < share);
  if (small && next && cpuMs < FINER.cpuMs && quality.name === 'high') return { quality, share: next };
  return quality.lower && { quality: quality.lower, share: 1 };
}

export function pickQuality(search: string): Quality {
  const wanted = new URLSearchParams(search).get('quality');
  return wanted === 'medium' ? medium : wanted === 'low' ? low : high;
}

/** What each preset turns on with the WebGPU wall (shared/gpu/wall.ts, M-021 step 5); the WebGL 2 fallback keeps the
 *  `post` flag above. Dev: ?fx=ao,ssr,bloom,taa,fxaa,grade (or ?fx=none) overrides, to compare effects one by one. */
export interface Effects { ao: boolean; ssr: boolean; bloom: boolean; taa: boolean; fxaa: boolean; grade: boolean }
export function effectsOf(name: Quality['name'], search: string): Effects {
  const wanted = new URLSearchParams(search).get('fx');
  if (wanted !== null) {
    const on = new Set(wanted.split(','));
    return { ao: on.has('ao'), ssr: on.has('ssr'), bloom: on.has('bloom'), taa: on.has('taa'), fxaa: on.has('fxaa'),
      grade: on.has('grade') };
  }
  return name === 'high' ? { ao: true, ssr: true, bloom: true, taa: true, fxaa: false, grade: true }
    : name === 'medium' ? { ao: false, ssr: false, bloom: true, taa: true, fxaa: false, grade: true }
    : { ao: false, ssr: false, bloom: false, taa: false, fxaa: true, grade: true };
}

/** Main-thread speed probe for the renderer choice: ms for a fixed workload shaped like a renderer's per-object
 *  work (4x4 matrix products and small-object property traffic), best of 4 runs (the first warms the JIT); ~4 ms on the 2026 Mac. */
export function cpuProbe(now: () => number = () => performance.now()) {
  let best = Infinity;
  const a = new Float64Array(16).map((_, i) => (i % 5) * .25 + 1), b = new Float64Array(16), c = new Float64Array(16);
  b.set(a);
  for (let run = 0; run < 4; run++) {
    const start = now();
    let sink = 0;
    for (let n = 0; n < 60000; n++) {
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          let v = 0;
          for (let k = 0; k < 4; k++) v += a[i * 4 + k] * b[k * 4 + j];
          c[i * 4 + j] = v * 1e-3;
        }
      }
      b.set(c);
      const o = { id: n, key: `k${n & 63}`, v: c[n & 15] };
      sink += o.v + o.key.length;
    }
    best = Math.min(best, now() - start);
    if (sink === -1) best = 0;
  }
  return best;
}

/** cpuProbe() above this (ms) means a TV over ~1.5x slower than the 2026 Mac (3.4–4 ms): three's WebGPU renderer
 *  costs about 1.7x the CPU of the WebGL one per draw (M-021 step 5 profile), so such a TV keeps the WebGL 2 wall. */
export const GPU_PROBE_MS = 6;

/** Which renderer draws the wall. WebGPU is the `high` renderer (per-feed GTAO, SSR, TAA); an explicit medium/low
 *  preset, a browser without WebGPU or a slow CPU get the WebGL 2 wall. ?renderer=webgl|webgpu forces one. */
export function pickBackend(search: string, hasGpu: boolean, probe: () => number): 'webgpu' | 'webgl' {
  const params = new URLSearchParams(search);
  const forced = params.get('renderer');
  if (forced === 'webgl' || !hasGpu) return 'webgl';
  if (forced === 'webgpu') return 'webgpu';
  const quality = params.get('quality');
  if (quality === 'medium' || quality === 'low') return 'webgl';
  return probe() <= GPU_PROBE_MS ? 'webgpu' : 'webgl';
}
