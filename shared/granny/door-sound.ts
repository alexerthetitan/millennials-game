// M-096: Proprietara's voice at the front door: from where she stands on a phone, even on the TV. Loaded when she knocks.
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { audio, sounding } from '../sound.ts';
import { DOORSTEP } from './door.ts';

const files = import.meta.glob('./audio/door/*.m4a', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const LEVEL = { phone: 1, tv: .9 } as const;
/** A line this old (a page that came back) is not said any more, seconds. */
const LATE = .8;

export function createDoorTalk({ positional }: { positional: boolean }) {
  let buffers: Map<string, AudioBuffer> | undefined, heard = -1, gone = false, now: AudioBufferSourceNode | undefined;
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
    update(state: Snapshot) {
      const visit = state.phase === 'playing' ? state.visit : undefined;
      if (!visit) { if (buffers) { hush(); buffers = undefined; heard = -1; } return; }
      if (!buffers) void load();
      if (visit.phase === 'slam') hush();
      const line = visit.line;
      if (!line || line.tick === heard) return;
      const buffer = buffers?.get(line.id), late = (state.tick - line.tick) / HZ;
      if (late <= LATE && !buffer) return;
      heard = line.tick;
      if (!buffer || late > LATE || gone || !sounding()) return;
      hush();
      const { context: ctx, out } = audio(), source = now = new AudioBufferSourceNode(ctx, { buffer }), gain = new GainNode(ctx, { gain: LEVEL[positional ? 'phone' : 'tv'] });
      source.connect(gain);
      if (positional) gain.connect(new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 2.2, rolloffFactor: 1.4, maxDistance: 30,
        positionX: DOORSTEP.x, positionY: 1.5, positionZ: DOORSTEP.z })).connect(out);
      else gain.connect(out);
      source.start(0, late > .15 ? late : 0);
    },
    dispose() { gone = true; hush(); buffers = undefined; },
  };
}
