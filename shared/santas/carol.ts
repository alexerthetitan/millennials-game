// M-192: the Santas heard before they are seen: their carol from behind the building's door, on a player's own page, from where the door is. On the
// landing faint and through the wood, at the glass near and clear; a phrase, then quiet. Once their film has begun it is never heard again.
import { ADITA_SOUNDS } from '../adita/lines.ts';
import { HZ } from '../constants.ts';
import { roundNow } from '../pause.ts';
import { audio, sounding } from '../sound.ts';
import type { Snapshot } from '../protocol.ts';
import { heightOn } from '../level/stairs.ts';
import { onStairs, type Point } from '../level/apartment.ts';
import { STREET } from './story.ts';

/** The two recordings: through a door, and close by. Both levelled to the same loudness. */
const FILES = { shut: new URL('./audio/carol_far.m4a', import.meta.url).href, near: new URL('./audio/carol_near.m4a', import.meta.url).href } as const;
/** Metres to the door: from `far` on only the muffled one, at `close` only the clear one. */
export const CAROL = { far: 6, close: 1.6, /** Lowpass (Hz) up there and down here. */ dull: 620, clear: 3200, level: { shut: .95, near: .72 }, first: 1.5, /** Seconds of quiet between two phrases. */ rest: [6, 9] } as const;

/** Ears at `me` (1.6 m over their step): how far the door is, and how near that is, 0 (the landing) to 1. */
export function carolAt(me: Point, stairs: Snapshot['stairs']) {
  const metres = Math.hypot(STREET.x - me.x, STREET.y + 1.3 - (heightOn(me, stairs) + 1.6), STREET.z - me.z);
  return { metres, near: Math.max(0, Math.min(1, (CAROL.far - metres) / (CAROL.far - CAROL.close))) };
}
/** They play: floor 0, the film has not been, and nothing else is to be heard or seen just now. */
export function carolHeard(state: Snapshot, me: Point & { ghost?: boolean }) {
  const s = state.stairs;
  return state.phase === 'playing' && !state.paused && s?.floor === 0 && !s.walk && !s.santas && !me.ghost && onStairs(me)
    && !state.moment && !state.haunted && !(s.taken && state.tick < s.taken.tick + 6 * HZ);
}
/** Adiță is saying something. */
export function aditaSays({ stairs, tick }: Snapshot) {
  const line = stairs?.adita?.line;
  return !!line && tick - line.tick < ADITA_SOUNDS[line.id].seconds * HZ;
}
/** Equal power from one recording into the other. */
export const carolGains = (near: number) => ({ shut: CAROL.level.shut * Math.cos(near * Math.PI / 2), near: CAROL.level.near * Math.sin(near * Math.PI / 2), dull: CAROL.dull * (CAROL.clear / CAROL.dull) ** near });

export function createCarol(volume = 1, random = Math.random) {
  type Voice = { source: AudioBufferSourceNode[]; shut: GainNode; near: GainNode; dull: BiquadFilterNode; all: GainNode; ends: number };
  let buffers: { shut: AudioBuffer; near: AudioBuffer } | undefined, asked = false, gone = false, voice: Voice | undefined, next: number | undefined;
  async function load() {
    asked = true;
    try {
      const [shut, near] = await Promise.all([FILES.shut, FILES.near].map(async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return audio().context.decodeAudioData(await r.arrayBuffer()); }));
      buffers = { shut, near };
    } catch (error) { console.warn('no carol at the door', error); setTimeout(() => { asked = false; }, 15_000); }
  }
  function stop(seconds: number) {
    if (!voice) return;
    const t = audio().context.currentTime;
    voice.all.gain.setTargetAtTime(0, t, seconds / 3);
    for (const one of voice.source) try { one.stop(t + seconds * 1.5); } catch { /* Ended. */ }
    voice = undefined;
  }
  return {
    /** With every snapshot, after the listener is put where they stand. `quiet`: somebody speaks (Adiță, another player's answer). */
    update(state: Snapshot, me: Point & { ghost?: boolean }, quiet: boolean) {
      if (!asked && state.phase === 'playing' && state.act === 3 && !state.stairs?.santas) void load();
      const now = roundNow(), on = carolHeard(state, me);
      if (!on) { stop(.25); next = undefined; return; }
      next ??= now + CAROL.first * 1000;
      if (quiet) { stop(.5); next = Math.max(next, now + 1200); return; }
      const { context: ctx, out } = audio(), { near } = carolAt(me, state.stairs), gains = carolGains(near), t = ctx.currentTime;
      if (voice && t > voice.ends) voice = undefined;
      if (voice) {
        voice.shut.gain.setTargetAtTime(gains.shut, t, .12); voice.near.gain.setTargetAtTime(gains.near, t, .12); voice.dull.frequency.setTargetAtTime(gains.dull, t, .12);
        return;
      }
      if (now < next || !buffers || gone || !sounding()) return;
      const all = new GainNode(ctx, { gain: volume }), dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: gains.dull, Q: .4 });
      const at = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 1.8, rolloffFactor: 1.3, maxDistance: 30, positionX: STREET.x, positionY: STREET.y + 1.3, positionZ: STREET.z });
      const shut = new GainNode(ctx, { gain: gains.shut }), close = new GainNode(ctx, { gain: gains.near });
      const source = [new AudioBufferSourceNode(ctx, { buffer: buffers.shut }), new AudioBufferSourceNode(ctx, { buffer: buffers.near })];
      source[0].connect(shut).connect(dull); source[1].connect(close).connect(dull);
      dull.connect(at).connect(all).connect(out);
      for (const one of source) one.start();
      const seconds = Math.max(buffers.shut.duration, buffers.near.duration);
      voice = { source, shut, near: close, dull, all, ends: t + seconds };
      next = now + (seconds + CAROL.rest[0] + random() * (CAROL.rest[1] - CAROL.rest[0])) * 1000;
    },
    get playing() { return !!voice; },
    dispose() { gone = true; stop(.1); },
  };
}
