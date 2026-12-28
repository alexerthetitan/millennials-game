// M-092: the sound of Sebi's own TV, and since M-189 of the living room's, from files of its own (never from the video element: an iPhone does not let a page set a
// video's volume, and a video with sound may be refused; the picture stays muted and plays either way). M-098: heard in its
// room, dull from the hall within a few steps of that room's door, nowhere else; never on the TV's page, which is in no room.
// Everybody hears the same moment of the same clip.
import { HZ, SEBI_TV } from './constants.ts';
import { tickClock } from './granny/act.ts';
import { doors, inRed, onStairs, roomAt, type Point } from './level/apartment.ts';
import { roundNow } from './pause.ts';
import type { SebiTvView, Snapshot } from './protocol.ts';
import { audio, MIX, sounding } from './sound.ts';

const FILES = [
  new URL('./audio/tv/sebi-tv-1.m4a', import.meta.url).href, new URL('./audio/tv/sebi-tv-2.m4a', import.meta.url).href,
  new URL('./audio/tv/sebi-tv-3.m4a', import.meta.url).href, new URL('./audio/tv/sebi-tv-4.m4a', import.meta.url).href,
  new URL('./audio/tv/sebi-tv-5.m4a', import.meta.url).href,
];
/** Out of step with the round by this much (s): it starts again at the right place. Under it the film runs a little faster or
 *  slower until it is right: the server's clock is up to 2% slow, and a jump every few seconds was heard. */
const DRIFT = 1;
export const catchUp = (behind: number) => 1 + Math.max(-.04, Math.min(.04, behind * .15));
/** Switched on and off in a hurry: only a clip that stays this long (ms) is loaded. */
const SETTLE = 300;
/** A TV's sound does not need more, and the longest clip takes 11 MB decoded instead of 23. */
const RATE = 24000;

/** What a TV shows at second `s` of the round: the clips one after another, from the one it began with. */
export function filmOf(tv: SebiTvView, s: number) {
  const { clips } = SEBI_TV, all = clips.reduce((sum, length) => sum + length, 0);
  let clip = tv.clip, at = Math.max(0, s - tv.since / HZ) % all;
  while (at >= clips[clip]) { at -= clips[clip]; clip = (clip + 1) % clips.length; }
  return { clip, at };
}

export type TvRoom = 'sebi' | 'living';
const doorOf = (room: TvRoom): Point => { const { box } = doors.find((door) => door.id === room)!; return { x: box.x + box.w / 2, z: box.z + box.d / 2 }; };
const DOOR = { sebi: doorOf('sebi'), living: doorOf('living') };
/** From the room's door this far into the hall (m) it can still be heard. */
const REACH = 3;
/** How loud (0 to 1) the TV of `room` is for a player at `ear`, and what comes through (Hz). `shut`: that room's door. */
export function hearsTv(ear: Point, shut: boolean, room: TvRoom = 'sebi'): { level: number; top: number } {
  if (!inRed(ear) && !onStairs(ear)) {
    if (roomAt(ear) === room) return { level: 1, top: 18000 };
    const near = roomAt(ear) === 'hall' ? 1 - Math.hypot(ear.x - DOOR[room].x, ear.z - DOOR[room].z) / REACH : 0;
    if (near > 0) return shut ? { level: near * .25, top: 560 } : { level: near * .6, top: 1300 };
  }
  return { level: 0, top: 560 };
}

function createSet(room: TvRoom) {
  const clock = tickClock();
  /** One clip at a time: they are long. `buffer` is not there while it loads, or when it could not be loaded. */
  let loaded: { clip: number; buffer?: AudioBuffer } | undefined;
  let playing: { clip: number; source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode; /** Where it is in the clip, as of `at` on the audio clock, and how fast it runs. */ pos: number; at: number; rate: number } | undefined;

  function load(clip: number) {
    const mine: typeof loaded = loaded = { clip };
    void (async () => {
      try {
        await new Promise((done) => setTimeout(done, SETTLE));
        if (loaded !== mine) return;
        const r = await fetch(FILES[clip]);
        if (!r.ok) throw new Error(String(r.status));
        const bytes = await r.arrayBuffer();
        if (loaded !== mine) return;
        const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
        if (loaded === mine) mine.buffer = buffer;
      } catch (error) { console.warn(`TV (${room}): clip ${clip + 1} is not heard on this page`, error); }
    })();
  }
  function quiet() {
    if (!playing) return;
    const { source, gain } = playing, t = audio().context.currentTime;
    gain.gain.setTargetAtTime(0, t, .04);
    source.stop(t + .25);
    playing = undefined;
  }
  return {
    /** With every snapshot. `ear`: the player of this page. */
    update(state: Snapshot, ear: Point) {
      const tv = state.phase === 'playing' && state.act < 3 ? state.items?.tv[room === 'living' ? 'film' : 'sebi'] : undefined, s = clock(state.tick, roundNow());
      if (!tv) { quiet(); loaded = undefined; return; }
      const { level, top } = hearsTv(ear, state.closed.includes(room), room);
      if (!level) { quiet(); return; }
      const { clip, at } = filmOf(tv, s);
      if (loaded?.clip !== clip) load(clip);
      if (!loaded?.buffer || !sounding()) { if (playing?.clip !== clip) quiet(); return; }
      const { context: ctx, out } = audio();
      if (playing) {
        playing.pos += (ctx.currentTime - playing.at) * playing.rate;
        playing.at = ctx.currentTime;
        const behind = at - playing.pos;
        if (playing.clip === clip && Math.abs(behind) < DRIFT) {
          playing.rate = playing.source.playbackRate.value = catchUp(behind);
          playing.gain.gain.setTargetAtTime(level * MIX.hisTv, ctx.currentTime, .1);
          playing.filter.frequency.setTargetAtTime(top, ctx.currentTime, .1);
          return;
        }
        quiet();
      }
      const source = new AudioBufferSourceNode(ctx, { buffer: loaded.buffer }), gain = new GainNode(ctx, { gain: 0 }), filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: top, Q: .5 });
      gain.gain.setTargetAtTime(level * MIX.hisTv, ctx.currentTime, .05);
      source.connect(filter).connect(gain).connect(out);
      if (import.meta.env?.DEV) ((globalThis as { __tvs?: Partial<Record<TvRoom, GainNode>> }).__tvs ??= {})[room] = gain;
      source.start(0, at);
      playing = { clip, source, gain, filter, pos: at, at: ctx.currentTime, rate: 1 };
    },
    dispose() { quiet(); loaded = undefined; },
  };
}

/** Both TVs of the flat, on a player's page. */
export function createTvSound() {
  const sets = [createSet('sebi'), createSet('living')];
  return {
    update(state: Snapshot, ear: Point) { for (const set of sets) set.update(state, ear); },
    dispose() { for (const set of sets) set.dispose(); },
  };
}
