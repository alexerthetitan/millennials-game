// M-039: Adiță's sounds: the humming (harmless while it lasts), his lines from where he is, and the lift's. The hit is
// the loudest sound of the whole game: S01 plays at gain 1 straight into the destination, past MIX and the master. Never
// level it, normalise it or turn it down; if the difference is too small, the rest comes down (SHY).
import { roundTimeout } from '../pause.ts';
import { audio, hush, isOnlyMusic, MASTER, setMaster, sounding } from '../sound.ts';
import { ADITA_SOUNDS, type AditaSound } from './lines.ts';
import { LIFT, SCARE, voicePoint, type AditaPlace, type Thud } from './story.ts';

/** Where the master glides on the last landing (over `stairs` seconds; within `press` once the lift opens), so that the hit
 *  is at least 12 dB over what they heard before the silence (at .4 Sebi's loudest line was 11 dB under it, at .3 it
 *  is 13.6). */
export const SHY = { level: .3, stairs: 20, press: 1.5 } as const;
/** M-052, the lift's own sounds, before the master. */
export const LIFT_MIX = { thud: .9, press: .8, doors: .9, shaft: .5 } as const;
/** The humming's level in each place, under his voice; `far` and `above` come muffled through the stairwell. */
const HUM: Record<AditaPlace, number> = { floor: .8, steps: .8, lift: .8, above: .9, far: .5, inside: .8 };

const files = import.meta.glob('./audio/*.m4a', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (id: AditaSound) => files[`./audio/${ADITA_SOUNDS[id].file}.m4a`];

/** `positional`: phones hear him from where he is; the TV says everything evenly. */
export function createAditaSound({ positional, volume }: { positional: boolean; volume: number }) {
  const bytes = new Map<AditaSound, Promise<ArrayBuffer>>(), decoded = new Map<AditaSound, AudioBuffer>();
  const load = (id: AditaSound) => {
    if (!bytes.has(id)) bytes.set(id, fetch(url(id)).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${id}: ${r.status}`))));
    return bytes.get(id)!;
  };
  // decodeAudioData empties the buffer it is given: a copy.
  const decode = async (id: AditaSound) => decoded.get(id) ?? audio().context.decodeAudioData((await load(id)).slice(0));
  let gone = false;

  type Spot = { x: number; y: number; z: number };
  function panner({ x, y, z }: Spot) {
    return new PannerNode(audio().context, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 1.8, rolloffFactor: 1.3,
      maxDistance: 30, positionX: x, positionY: y, positionZ: z });
  }
  const running = sounding;

  // ── The humming ────────────────────────────────────────────────────────────────────────────────────────────────
  let hum: { place: AditaPlace; gain: GainNode; source: AudioBufferSourceNode } | undefined;
  function stopHum(seconds: number) {
    if (!hum) return;
    const { gain, source } = hum, t = audio().context.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + seconds);
    source.stop(t + seconds + .02);
    hum = undefined;
  }
  function startHum(place: AditaPlace) {
    const buffer = decoded.get('H01');
    if (!buffer || !running()) return;
    const { context: ctx, out } = audio();
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true }), gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(HUM[place] * (positional ? 1 : volume * .6), ctx.currentTime + .4);
    let end: AudioNode = source;
    if (place === 'above' || place === 'far' || place === 'inside') end = end.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: place === 'above' ? 620 : 420, Q: .5 }));
    if (positional) end = end.connect(panner(voicePoint(place)));
    end.connect(gain).connect(out);
    // Not from its first note every time.
    source.start(0, Math.random() * buffer.duration);
    hum = { place, gain, source };
  }

  // ── His lines ──────────────────────────────────────────────────────────────────────────────────────────────────
  let line: { gain: GainNode; source: AudioBufferSourceNode } | undefined, asked = 0, talking = false;
  function stopLine() {
    asked++;
    talking = false;
    if (!line) return;
    const t = audio().context.currentTime;
    line.gain.gain.setTargetAtTime(0, t, .03);
    line.source.stop(t + .15);
    line = undefined;
  }

  // ── The lift ───────────────────────────────────────────────────────────────────────────────────────────────────
  const DOORS: Spot = { x: 9.35, y: 1.2, z: 10.3 }, BUTTON: Spot = { x: 9.95, y: 1.1, z: 10.36 };
  /** One of the lift's sounds, `at` seconds from now, in the mix like everything else. */
  function play(id: AditaSound, spot: Spot, level: number, at = 0) {
    const buffer = decoded.get(id);
    if (!buffer || !running() || at < -buffer.duration) return;
    const { context: ctx, out } = audio(), source = new AudioBufferSourceNode(ctx, { buffer });
    (positional ? source.connect(panner(spot)) : source).connect(new GainNode(ctx, { gain: level * volume })).connect(out);
    source.start(ctx.currentTime + Math.max(0, at), Math.max(0, -at));
    scheduled.push(source);
    source.onended = () => { scheduled = scheduled.filter((one) => one !== source); };
  }
  let shy = false, loop: { gain: GainNode; source: AudioBufferSourceNode } | undefined;
  let scheduled: AudioBufferSourceNode[] = [], timers: (() => void)[] = [];
  /** Straight to the destination, past the silence; `gain` 1 for the hit. `at`: seconds from now (a little late: from inside the sound). */
  function direct(id: AditaSound, at: number, gain: number, offset = 0) {
    const buffer = decoded.get(id), { context: ctx } = audio();
    if (!buffer || !running() || at < -.3 || isOnlyMusic()) return;
    const source = new AudioBufferSourceNode(ctx, { buffer });
    if (gain === 1) source.connect(ctx.destination);
    else source.connect(new GainNode(ctx, { gain })).connect(ctx.destination);
    source.start(ctx.currentTime + Math.max(0, at), offset + Math.max(0, -at));
    scheduled.push(source);
  }
  const later = (seconds: number, run: () => void) => { timers.push(roundTimeout(run, Math.max(0, seconds * 1000))); };

  return {
    /** Everything that must start on the instant, decoded before the front door opens; the lines only fetched. */
    async prepare() {
      const now: AditaSound[] = ['S01', 'S02', 'H01', 'L01', 'L02', 'L03', 'L04', 'L05'];
      await Promise.all(now.map(async (id) => { const buffer = await decode(id); if (!gone) decoded.set(id, buffer); }));
      for (const id of Object.keys(ADITA_SOUNDS) as AditaSound[]) if (!now.includes(id)) void load(id).catch(() => bytes.delete(id));
    },
    /** With every snapshot: where he hums from (undefined: he is not there, or the scare has begun). */
    hum(place: AditaPlace | undefined) {
      const wanted = talking || !place || !HUM[place] ? undefined : place;
      if (hum && hum.place !== wanted) stopHum(.25);
      if (wanted && !hum) startHum(wanted);
    },
    /** A line of his, `late` seconds after it began. */
    async say(id: AditaSound, place: AditaPlace | Spot, late = 0) {
      stopLine();
      const mine = asked;
      talking = true;
      // The humming waits as long as the line lasts, heard here or not.
      later(ADITA_SOUNDS[id].seconds - late, () => { if (mine === asked) talking = false; });
      const buffer = await decode(id).catch(() => undefined);
      if (!buffer || gone || mine !== asked || !running()) return;
      const { context: ctx, out } = audio();
      const source = new AudioBufferSourceNode(ctx, { buffer }), gain = new GainNode(ctx, { gain: volume });
      (positional ? source.connect(panner(typeof place === 'string' ? voicePoint(place) : place)) : source).connect(gain).connect(out);
      source.start(0, Math.min(late, buffer.duration));
      line = { gain, source };
    },
    stopLine,
    /** The landing with the lift, until the door of 23 opens: its shaft is heard, and the whole game gets quieter, too slowly
     *  to notice. With every snapshot. */
    shaft(on: boolean) {
      if (on !== shy) {
        shy = on;
        setMaster(on ? SHY.level : MASTER, on ? SHY.stairs : 1);
      }
      const buffer = decoded.get('L05');
      if (on && !loop && buffer && running()) {
        const { context: ctx, out } = audio(), gain = ctx.createGain();
        const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
        gain.gain.value = 0;
        gain.gain.linearRampToValueAtTime(LIFT_MIX.shaft * volume, ctx.currentTime + 1);
        (positional ? source.connect(panner(DOORS)) : source).connect(gain).connect(out);
        source.start();
        loop = { gain, source };
      } else if (!on && loop) {
        const t = audio().context.currentTime;
        loop.gain.gain.setTargetAtTime(0, t, .3);
        loop.source.stop(t + 1.5);
        loop = undefined;
      }
    },
    /** Something hits the doors from inside. */
    thud({ kind, loud }: Thud) { play(kind ? 'L02' : 'L01', DOORS, LIFT_MIX.thud * loud); },
    /** The whole scene, on the audio clock. `t`: seconds since the press (it may have been a while ago). `hits`: his face
     *  comes in this room (see scream()). */
    scene(t: number, { hits, calm }: { hits: boolean; calm: boolean }) {
      this.cancel();
      stopLine();
      stopHum(calm ? .2 : .03);
      play('L03', BUTTON, LIFT_MIX.press, -t);
      play('L04', DOORS, LIFT_MIX.doors, LIFT.doorsFrom - t);
      const { hit, dark } = LIFT, back = hit + SCARE.hit + SCARE.quietAfter;
      if (!hits) return;
      if (t > hit) { setMaster(MASTER, .1); if (t > back) return; }
      else setMaster(SHY.level, SHY.press);
      later(dark - t, () => hush(true));
      later(hit + SCARE.hit - t, () => setMaster(MASTER, .3));
      later(back - t, () => hush(false, .05));
    },
    /** The breath and the scream of the hit, `at` seconds from now; a screen without his face only hears the others'. */
    scream(at: number) {
      direct('S02', at - SCARE.breath, 1);
      direct('S01', at, 1);
    },
    /** Not going to happen after all (the round was left): nothing scheduled plays, and the sound is back. */
    cancel() {
      for (const cancel of timers) cancel();
      timers = [];
      for (const source of scheduled) try { source.stop(); } catch { /* Ended. */ }
      scheduled = [];
      talking = false;
      hush(false, .05);
    },
    dispose() {
      gone = true;
      this.cancel();
      stopHum(.1);
      stopLine();
      this.shaft(false);
      setMaster(MASTER, 1);
    },
  };
}
