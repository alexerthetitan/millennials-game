// M-049: what is heard of Bunica: her two films (always from here, never from the video elements), her neck, her voice, the
// laugh and the door. On a phone it comes from her corner, full in the living room, dull through the open door in the
// hall, duller through the shut one, and nowhere else. The TV plays it low, louder while somebody is in there.
import { GRANNY_FILMS, HZ } from '../constants.ts';
import { doors, roomAt, type Point } from '../level/apartment.ts';
import { GRANNY } from '../level/stairs.ts';
import { roundNow } from '../pause.ts';
import { chaseLevel } from '../chase.ts';
import type { Character } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { audio, MIX, play, sounding } from '../sound.ts';
import { createDoorTalk } from './door-sound.ts';
import { filmAt, heardAt, tickClock, type Adverts } from './act.ts';
import { momentsOf, musicAt } from './attack.ts';
import { beatsOf } from './beats.ts';

const files = import.meta.glob('./audio/*.m4a', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const LEVEL = { film: .5, neck: .8, voice: .8, laugh: .9, slam: .85 } as const;
const leaf = doors.find((door) => door.id === 'living')!.box, DOOR = { x: leaf.x + leaf.w / 2, z: leaf.z + leaf.d / 2 };
/** Out of step with the picture by this much: it starts again at the right place. */
const DRIFT = .25;
/** An event this old (a page that came back, a tab that slept) is not played any more. */
const LATE = .5;
/** M-106: the picture runs this far behind the snapshots (shared/interpolation.ts); and how soon a sound may be laid ahead. */
const SHOWN = .1, AHEAD = .06;

/** `positional`: a phone, which hears it from where it is; the TV's page says it evenly. */
export function createGrannySound({ positional }: { positional: boolean }) {
  const decoded = new Map<string, AudioBuffer>();
  let gone = false, asked = false;
  /** Everything, once per climb. The films at 22 kHz: an old TV's sound, and half the memory (14 MB for the two). */
  async function prepare() {
    asked = true;
    await Promise.all(Object.entries(files).map(async ([path, url]) => {
      const name = path.slice(8, -4), film = name === 'ad' || name === 'show';
      try {
        const r = await fetch(url, { priority: 'low' });
        if (!r.ok) throw new Error(String(r.status));
        const bytes = await r.arrayBuffer(), ctx = film ? new OfflineAudioContext(1, 1, 22050) : audio().context;
        const buffer = await ctx.decodeAudioData(bytes);
        if (!gone && asked) decoded.set(name, buffer);
      } catch (error) {
        // One that fails is silent in this climb, the others are heard: never tried again and again on the way up.
        if (!gone) console.warn(`granny: ${name} is not heard on this page`, error);
      }
    }));
  }

  interface Line { filter: BiquadFilterNode; gain: GainNode; panner?: PannerNode }
  /** Her TV, herself, and the door. */
  let tv: Line | undefined, her: Line | undefined, slam: Line | undefined;
  /** M-106: at the ear of whoever she has. */
  let close: Line | undefined;
  /** All of it, on its way to the page's master. */
  let bus: GainNode | undefined;
  function line(positional_ = positional): Line {
    const { context: ctx, out: master } = audio(), out = bus ??= new GainNode(ctx), filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: .5 }), gain = new GainNode(ctx, { gain: 0 });
    out.connect(master);
    if (import.meta.env?.DEV) (globalThis as { __granny?: GainNode }).__granny = out;
    filter.connect(gain);
    if (!positional_) { gain.connect(out); return { filter, gain }; }
    const panner = new PannerNode(ctx, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 2, rolloffFactor: .7, maxDistance: 30, positionY: .9 });
    gain.connect(panner).connect(out);
    return { filter, gain, panner };
  }
  function set(it: Line, from: Point, level: number, top: number, outside: boolean) {
    const t = audio().context.currentTime;
    it.gain.gain.setTargetAtTime(level, t, .1);
    it.filter.frequency.setTargetAtTime(top, t, .1);
    if (!it.panner) return;
    // From the hall it comes through the door.
    const at = outside ? DOOR : from;
    it.panner.positionX.setTargetAtTime(at.x, t, .06);
    it.panner.positionZ.setTargetAtTime(at.z, t, .06);
  }

  let film: { key: string; source: AudioBufferSourceNode; gain: GainNode; at: number; from: number } | undefined;
  function stopFilm(seconds = .06) {
    if (!film) return;
    const { source, gain } = film, t = audio().context.currentTime;
    gain.gain.setTargetAtTime(0, t, seconds / 3);
    source.stop(t + seconds + .05);
    film = undefined;
  }
  function drive(p: Adverts, s: number) {
    const ctx = audio().context, { film: name, at } = filmAt(p, s - p.film.at / HZ), long = GRANNY_FILMS[name], buffer = decoded.get(name);
    if (!buffer || !tv || !sounding()) return;
    const key = name + p.film.at;
    if (film) {
      const off = Math.abs((film.from + ctx.currentTime - film.at) % long - at);
      if (film.key === key && Math.min(off, long - off) < DRIFT) return;
      stopFilm();
    }
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: 0, loopEnd: Math.min(long, buffer.duration) }), gain = new GainNode(ctx, { gain: LEVEL.film });
    source.connect(gain).connect(tv.filter);
    source.start(0, at);
    film = { key, source, gain, at: ctx.currentTime, from: at };
  }

  // ── What she does ──────────────────────────────────────────────────────────────────────────────────────────────
  const done = new Set<string>();
  let speaking: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  /** Once per `key`, `ago` seconds after its moment (negative: not yet). */
  function once(key: string, name: string, level: number, ago: number, to: Line, speech = false, wait = 0) {
    if (ago < 0 || done.has(key)) return;
    done.add(key);
    const buffer = decoded.get(name);
    if (ago > LATE || !buffer || !sounding()) return;
    const ctx = audio().context, source = new AudioBufferSourceNode(ctx, { buffer }), gain = new GainNode(ctx, { gain: level });
    source.connect(gain).connect(to.filter);
    source.start(wait && ctx.currentTime + wait, ago > .1 ? ago : 0);
    if (speech) { quiet(); speaking = { source, gain }; }
  }
  function quiet() {
    if (!speaking) return;
    const t = audio().context.currentTime;
    speaking.gain.gain.setTargetAtTime(0, t, .04);
    speaking.source.stop(t + .2);
    speaking = undefined;
  }

  // ── M-106: the attack ──────────────────────────────────────────────────────────────────────────────────────────
  /** `me`: the player of this page. `level`: how her room is heard from here. */
  function attack(p: Adverts, s: number, me: Character | undefined, level: number, soft: boolean) {
    for (const it of momentsOf(p, s)) for (const beat of beatsOf(it.extra)) {
      const mine = it.who === me, key = `${it.key}:${it.who}:${beat.id}`, ago = (beat.early ? it.early : it.late) - beat.at;
      // (Without scares: nothing loud out of nowhere.)
      if (ago < -AHEAD || done.has(key) || beat.near && !mine || soft && beat.sudden) continue;
      const volume = beat.level * (soft ? .6 : 1) * (mine ? 1 : .8);
      if (beat.own) { once(key, beat.own, volume, Math.max(0, ago), mine ? close! : her!, false, Math.max(0, -ago)); continue; }
      done.add(key);
      if (ago <= LATE && beat.game) play(beat.game, Math.min(1, volume * (mine ? 1 : level)), mine ? undefined : positional ? { x: p.granny.x, z: p.granny.z, dull: level < .5 } : undefined);
    }
  }
  /** The chase's music: only once there is a file for it (audio/chase.m4a, not picked yet); without it, silence. */
  let music: { source: AudioBufferSourceNode; gain: GainNode; level: number } | undefined;
  function score(level: number) {
    const buffer = decoded.get('chase');
    if (!music) {
      if (!buffer || !level || !sounding()) return;
      const ctx = audio().context, source = new AudioBufferSourceNode(ctx, { buffer, loop: true }), gain = new GainNode(ctx, { gain: 0 });
      line(false);
      source.connect(gain).connect(bus!);
      source.start();
      music = { source, gain, level: 0 };
    }
    if (music.level === level) return;
    const t = audio().context.currentTime;
    // In quickly, and at the slam it is gone.
    music.gain.gain.setTargetAtTime(level * (positional ? MIX.chasePhone : MIX.chase), t, level ? .12 : .012);
    music.level = level;
    if (!level) { music.source.stop(t + .1); music = undefined; }
  }

  const clock = tickClock(), atDoor = createDoorTalk({ positional });
  let wasShut: boolean | undefined, since = -1;
  function leave() {
    stopFilm();
    quiet();
    score(0);
    for (const it of [tv, her, slam]) it?.gain.gain.setTargetAtTime(0, audio().context.currentTime, .05);
    wasShut = undefined;
    done.clear();
  }
  return {
    /** With every snapshot. `ear`: the player of this phone, `me`. */
    update(state: Snapshot, ear?: Point, me?: Character) {
      atDoor.update(state, ear);
      const floor = state.phase === 'playing' ? state.stairs?.floor : undefined, puzzle = state.stairs?.lift ? undefined : state.stairs?.puzzle;
      // From the first landing on, so that the films are ready a floor early.
      const wanted = floor !== undefined && floor <= 2;
      if (wanted && !asked) void prepare();
      if (!wanted && asked) { asked = false; decoded.clear(); }
      if (floor === undefined || puzzle?.kind !== 'adverts') { if (since >= 0) leave(); since = -1; return; }
      const p = puzzle, s = clock(state.tick, roundNow()), g = p.granny, t = s - p.since / HZ, act = s - g.since / HZ, shut = state.closed.includes('living');
      tv ??= line();
      her ??= line();
      slam ??= line();
      if (!close) { close = line(false); close.gain.gain.value = 1; }
      const somebody = state.players.some((q) => !q.ghost && roomAt(q) === 'living');
      const { level, top } = positional && ear ? heardAt(ear, shut) : { level: somebody ? .5 : .22, top: 18000 }, outside = positional && !!ear && roomAt(ear) !== 'living';
      set(tv, GRANNY.set, level, top, outside);
      set(her, g, level, top, outside);
      drive(p, s);
      if (p.tv === 'adverts' && g.act === 'sit') {
        if (g.look > .2) once('neck' + p.since, `neck-${p.takes[0] + 1}`, LEVEL.neck, t - .3, her);
        once('voice' + p.since, `voice-${p.takes[1] + 1}`, LEVEL.voice, t - 1.1, her, true);
      } else if (p.tv === 'show') quiet();
      if (g.act === 'stand') once('laugh' + g.since, `laugh-${p.takes[2] + 1}`, LEVEL.laugh, act - .2, her, true);
      // The door is heard by everybody near it at once, whatever is left of the room behind it.
      const near = positional && ear ? heardAt(ear, false).level : .6;
      set(slam, DOOR, Math.min(1, near * 2), near < .2 ? 900 : 18000, true);
      if (wasShut === false && shut && state.slam === 'living') {
        once('slam' + state.tick, 'slam', LEVEL.slam, 0, slam);
        // M-106: thrown out, they lie right behind it.
        if (g.act === 'slam' && g.out?.some((o) => !o.dark)) {
          const soft = state.noScares ? .6 : 1, mine = !!me && g.out.some((o) => o.who === me && !o.dark);
          play('doorClose', .8 * soft * (mine ? 1 : Math.min(1, near * 2)));
          if (mine && !state.noScares) play('omenSlam', .9);
        }
      }
      attack(p, s - SHOWN, me, positional && ear ? heardAt(ear, shut).level : .5, !!state.noScares);
      // Never two of them: Sebi's own goes first.
      score(chaseLevel(state, me) > 0 ? 0 : musicAt(p, shut) * (positional ? level : somebody ? 1 : .5));
      wasShut = shut;
      since = p.since;
    },
    dispose() { atDoor.dispose(); gone = true; asked = false; leave(); decoded.clear(); bus?.disconnect(); },
  };
}
