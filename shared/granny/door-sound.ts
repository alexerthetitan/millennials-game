// M-096: Proprietara's voice at the front door: from where she stands on a phone, even on the TV; M-098: near the door only. Loaded when she knocks.
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { audio, sounding } from '../sound.ts';
import type { Point } from '../level/apartment.ts';
import { doorHeard, DOORSTEP } from './door.ts';

const files = import.meta.glob('./audio/door/*.m4a', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const LEVEL = .85;
/** A line this old (a page that came back) is not said any more, seconds. */
const LATE = .8;

export function createDoorTalk({ positional }: { positional: boolean }) {
  let buffers: Map<string, AudioBuffer> | undefined, heard = -1, gone = false, now: AudioBufferSourceNode | undefined;
  let air: { gain: GainNode; filter: BiquadFilterNode } | undefined;
  async function load() {
    const mine = buffers = new Map<string, AudioBuffer>();
    await Promise.all(Object.entries(files).map(async ([path, url]) => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(String(r.status));
        mine.set(path.slice(path.lastIndexOf('/') + 1, -4), await audio().context.decodeAudioData(await r.arrayBuffer()));
      } catch (error) { if (!gone) console.warn('granny: a line at the door is not heard on this page', error); }
    }));
  }
  const hush = () => { try { now?.stop(); } catch { /* Already ended. */ } now = undefined; };
  return {
    /** With every snapshot. `ear`: the player of this page. */
    update(state: Snapshot, ear?: Point) {
      const visit = state.phase === 'playing' ? state.visit : undefined;
      if (!visit) { if (buffers) { hush(); buffers = undefined; heard = -1; } return; }
      if (!buffers) void load();
      if (visit.phase === 'slam') hush();
      const { level, top } = doorHeard(state, ear);
      if (now && air) {
        const t = audio().context.currentTime;
        air.gain.gain.setTargetAtTime(level * LEVEL, t, .1);
        air.filter.frequency.setTargetAtTime(top, t, .1);
      }
      const line = visit.line;
      if (!line || line.tick === heard) return;
      const buffer = buffers?.get(line.id), late = (state.tick - line.tick) / HZ;
      if (late <= LATE && !buffer) return;
      heard = line.tick;
      if (!buffer || late > LATE || gone || !sounding()) return;
      hush();
      const { context: ctx, out } = audio(), source = now = new AudioBufferSourceNode(ctx, { buffer }), gain = new GainNode(ctx, { gain: level * LEVEL }), filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: top, Q: .5 });
      air = { gain, filter };
      source.connect(filter).connect(gain);
      if (positional) gain.connect(new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', rolloffFactor: 0,
        positionX: DOORSTEP.x, positionY: 1.5, positionZ: DOORSTEP.z })).connect(out);
      else gain.connect(out);
      source.start(0, late > .15 ? late : 0);
    },
    dispose() { gone = true; hush(); buffers = undefined; },
  };
}
