// M-085: the players' own voices, on the phones and on the TV. The server says who speaks (Snapshot.chats); a line sounds from
// where its speaker stands: clear in the same room, dull from next door, not at all from further away.
// The files (./audio/players) come in the background once the round has begun, and only the lines this round can use. A line
// whose file is missing is silence. Browser only (import.meta.glob), like voice.ts.
import { HZ, type Character } from './constants.ts';
import { lateness } from './late.ts';
import { earshot, type Heard } from './level/earshot.ts';
import type { Point } from './level/apartment.ts';
import { PLAYER_LINES } from './player-lines.ts';
import type { Snapshot } from './protocol.ts';
import { audio, DULL, sounding } from './sound.ts';

const files = import.meta.glob('./audio/players/*/*.{ogg,m4a}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const OPEN = 20000;
/** Ticks into the round before the first file is fetched: the flat and Sebi's own lines go first. */
const LATER = 10 * HZ;
/** A file that takes longer than this (ms) comes too late: its line would lose its end. */
const SLOW = 400;

/** The lines a round with these characters can use: their own, and the exchanges of those pairs that are there. */
export function linesFor(there: readonly Character[]) {
  return Object.keys(PLAYER_LINES).filter((id) => there.includes(PLAYER_LINES[id].who)
    && (!/^D\d/.test(id) || Object.keys(PLAYER_LINES).every((other) => other.slice(0, 3) !== id.slice(0, 3) || there.includes(PLAYER_LINES[other].who))));
}

export interface ChatterOptions {
  /** Phones: from where the speaker stands. The TV says it plainly. */
  positional: boolean;
  volume: number;
}
interface Playing { source: AudioBufferSourceNode; gain: GainNode; door: BiquadFilterNode; panner?: PannerNode; by: Character; heard: Heard }

export function createChatter({ positional, volume }: ChatterOptions) {
  let format: 'ogg' | 'm4a' = document.createElement('audio').canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a';
  // The compressed bytes are kept (about 28 kB a line); a line is decoded when it is said.
  const bytes = new Map<string, Promise<ArrayBuffer | undefined>>();
  const load = (url: string) => {
    if (!bytes.has(url)) bytes.set(url, fetch(url).then((r) => r.ok ? r.arrayBuffer() : undefined).catch(() => { bytes.delete(url); return undefined; }));
    return bytes.get(url)!;
  };
  const playing = new Map<number, Playing>();
  /** A round's last word (the TV). */
  let last: Playing | undefined;
  /** The lines being said, as of the last snapshot. */
  let current = new Set<number>();
  let asked = 0, latest = 0, disposed = false, fetching = '';
  const lag = lateness();

  async function preload(there: readonly Character[]) {
    const mine = fetching;
    for (const id of linesFor(there)) {
      if (disposed || mine !== fetching) return;
      const url = files[`./audio/players/${format}/${id}.${format}`];
      if (url) await load(url);
    }
  }
  async function decode(id: string) {
    for (const kind of format === 'ogg' ? ['ogg', 'm4a'] as const : ['m4a'] as const) {
      const url = files[`./audio/players/${kind}/${id}.${kind}`], data = url && await load(url);
      if (!data) continue;
      try { return await audio().context.decodeAudioData(data.slice(0)); } catch { format = 'm4a'; }
    }
    return undefined;
  }
  function place({ positionX, positionY, positionZ }: PannerNode, at: Point, panner: PannerNode, now = false) {
    if (!positionX) { panner.setPosition(at.x, 1.6, at.z); return; }
    const t = audio().context.currentTime;
    if (now) { positionX.value = at.x; positionY.value = 1.6; positionZ.value = at.z; return; }
    positionX.setTargetAtTime(at.x, t, .05);
    positionY.setTargetAtTime(1.6, t, .05);
    positionZ.setTargetAtTime(at.z, t, .05);
  }
  const loud = (heard: Heard) => heard ? volume : 0;
  const cutoff = (heard: Heard) => heard === 'muffled' ? DULL * 1.5 : OPEN;

  function begin(buffer: AudioBuffer, by: Character, heard: Heard, at?: Point): Playing {
    const { context: ctx, out } = audio();
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = loud(heard);
    const door = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cutoff(heard), Q: .4 });
    let panner: PannerNode | undefined;
    if (at) {
      panner = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 2.2, rolloffFactor: 1.4, maxDistance: 30 });
      place(panner, at, panner, true);
      source.connect(panner).connect(door);
    } else source.connect(door);
    door.connect(gain).connect(out);
    source.start();
    return { source, gain, door, panner, by, heard };
  }
  function stop({ source, gain }: Playing) {
    const t = audio().context.currentTime;
    gain.gain.setTargetAtTime(0, t, .04);
    try { source.stop(t + .2); } catch { /* Already ended. */ }
  }
  type Hears = (by: Character, id: string) => Heard;

  async function speak(id: string, n: number, by: Character, hears: () => Heard, where: () => Point | undefined) {
    const asked = performance.now(), buffer = await decode(id);
    // Taken back or over while it loaded, or this page may not sound yet: nothing is queued for later.
    if (!buffer || disposed || !current.has(n) || performance.now() - asked > SLOW || !sounding()) return;
    const at = positional ? where() : undefined;
    if (positional && !at) return;
    const one = begin(buffer, by, hears(), at);
    playing.set(n, one);
    one.source.onended = () => { if (playing.get(n) === one) playing.delete(n); };
  }

  let state: Snapshot | undefined, hears: Hears = () => undefined;
  const where = (by: Character) => state?.players.find((p) => p.character === by);
  return {
    /** With every snapshot, after the voice (which puts the listener where the player stands). `ear`: where the player of
     *  this phone stands. `on`: the TV's own say in what is heard. `quiet`: nothing just now. */
    update(next: Snapshot, { ear, on, quiet = false }: { ear?: Point; on?: Hears; quiet?: boolean } = {}) {
      if (disposed) return;
      state = next;
      hears = quiet ? () => undefined : on ?? ((by) => { const at = where(by); return at && ear && earshot(at, ear); });
      const there = next.participants ?? next.players.flatMap((p) => p.character ?? []);
      const late = lag(next.tick);
      if (next.phase === 'playing' && next.tick >= LATER && fetching !== there.join()) { fetching = there.join(); void preload(there); }
      const lines = next.phase === 'playing' ? next.chats ?? [] : [];
      current = new Set(lines.map((line) => line.n));
      // Gone: it is over, or it was cut off.
      for (const [n, one] of playing) {
        if (!current.has(n)) { playing.delete(n); stop(one); continue; }
        const at = where(one.by), heard = hears(one.by, lines.find((line) => line.n === n)!.id);
        if (one.panner && at) place(one.panner, at, one.panner);
        if (heard === one.heard) continue;
        const t = audio().context.currentTime;
        one.gain.gain.setTargetAtTime(loud(heard), t, .08);
        if (heard) one.door.frequency.setTargetAtTime(cutoff(heard), t, .08);
        one.heard = heard;
      }
      // A new round counts from the start.
      if (!lines.length) { if (next.phase !== 'playing' || next.tick < 2 * HZ) latest = 0; return; }
      for (const { id, n, tick, by } of lines) {
        if (n <= latest) continue;
        latest = n;
        // Begun a while ago (this page has just come, or was asleep): not said late.
        if (next.tick - tick <= HZ && late < 1000) void speak(id, n, by, () => hears(by, id), () => where(by));
      }
    },
    /** One line now, plainly: the last word of a round, on the TV. */
    async say(id: string) {
      const mine = ++asked, buffer = await decode(id);
      if (!buffer || disposed || mine !== asked || !sounding()) return;
      if (last) stop(last);
      last = begin(buffer, PLAYER_LINES[id].who, 'clear');
    },
    /** The last word stops, also one that is still loading. */
    quiet() { asked++; if (last) stop(last); last = undefined; },
    dispose() {
      disposed = true;
      this.quiet();
      for (const one of playing.values()) stop(one);
      playing.clear();
    },
  };
}
