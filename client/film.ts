// M-114: the scenes of the TV on the player's own page: the opening, the end of a win (with the credits and Adiță) and of a loss. Whoever
// plays from another house never sees the TV. A light silent video follows the room's clock, the sound comes from the page's own audio.
// Fetched ahead, a piece at a time: the opening in the lobby, the endings during the round. What is not here in time plays as it comes.
import { CHARACTERS } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { FILM_SECONDS, FILM_WAIT_MS, type Visit } from '../shared/film.ts';
import { openingPlan, type OpeningPlan } from '../shared/opening.ts';
import { audio, MIX } from '../shared/sound.ts';
import { dropScore, loadScore, playScore } from '../host/opening/score.ts';
import { dropScore as dropLoss, loadScore as loadLoss, playScore as playLoss } from '../host/losing/score.ts';
import { LIGHTS_AT, spare } from '../host/win/timeline.ts';
import { SHORT_FROM, SHOTS } from '../host/losing/timeline.ts';

const FILES = {
  open: new URL('./film/open.mp4', import.meta.url).href,
  won: new URL('./film/win.mp4', import.meta.url).href, wonSound: new URL('./film/win.m4a', import.meta.url).href,
  side: new URL('./film/loss-side.mp4', import.meta.url).href,
  // From SHORT_FROM on: an evening's first loss is always the whole one, which ends with the first way.
  low: new URL('./film/loss-low.mp4', import.meta.url).href, over: new URL('./film/loss-over.mp4', import.meta.url).href,
} as const;
type Name = keyof typeof FILES;

/** Seconds the picture, or the sound, may be off before it is put right. */
const OFF = .25, OFF_SOUND = .12;
/** No picture for this long: the film is given up, ms. */
const NOTHING_MS = 7000;
/** The endings are fetched this long into the round: the flat, the voices and the hello are over, ms. */
const QUIET_MS = 45_000;
/** A piece, and the rest after each: about 1.3 Mbit/s for each player, so that the round's own messages always get through. */
const PIECE = 160 * 1024, REST_MS = 1000;
/** The whole opening scene, seconds. */
const OPENING = 30.5;

const ALL_SHOTS = openingPlan(CHARACTERS).cuts;
/** Where the opening's video is at `t`: the shots of whoever does not play are left out. */
export function openingFrame(plan: OpeningPlan, t: number) {
  if (t >= plan.logo) return Math.min(OPENING, OPENING - plan.seconds + t);
  const i = Math.max(0, plan.cuts.findLastIndex(({ from }) => from <= t)), cut = plan.cuts[i], whole = cut.whole + t - cut.from;
  // In the video the others' shots are on both sides of it: one made longer waits on its last picture.
  const own = ALL_SHOTS.find(({ id }) => id === cut.id)!;
  return Math.max(own.from, Math.min(whole, own.to - .05));
}

/** `gentle`: no scares, or no flashing lights, in this room. Seconds of a loss that may be shown then; undefined: all of it. */
export const lossPart = (gentle: boolean) => gentle ? { from: SHOTS.morning, to: SHORT_FROM } : undefined;

interface Show {
  /** Another one: another film. */
  key: string;
  seconds: number;
  file: Name;
  /** The video's time at `t`. */
  frame(t: number): number;
  /** Nothing but black there. */
  black?(t: number): boolean;
  /** Where the clock goes on from by itself. */
  next?(t: number): number;
  load(): Promise<unknown>;
  /** The sound from `t` on; returns its end. */
  play(t: number): (() => void) | undefined;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A file in pieces, with a rest after each. A server that knows no pieces gives it whole. */
export async function fetchGently(url: string, alive: () => boolean, { piece = PIECE, rest = REST_MS } = {}): Promise<Blob | undefined> {
  const parts: Blob[] = [];
  for (let from = 0, total = Infinity; from < total;) {
    if (!alive()) return undefined;
    const answer = await fetch(url, { headers: { Range: `bytes=${from}-${from + piece - 1}` } });
    if (!answer.ok) throw new Error(`${answer.status}`);
    const type = answer.headers.get('content-type') ?? '';
    // A dev server answers a missing file with a page.
    if (type.startsWith('text/')) throw new Error('not a film: ' + type);
    const part = await answer.blob();
    if (answer.status !== 206) return part;
    total = Number(answer.headers.get('content-range')?.split('/')[1]);
    if (!part.size || !Number.isFinite(total)) throw new Error('no length');
    parts.push(part);
    from += part.size;
    if (from < total) await wait(rest);
  }
  return new Blob(parts, { type: parts[0].type });
}

export function createFilms() {
  const box = document.createElement('div');
  box.className = 'scene-film';
  const video = document.createElement('video');
  video.muted = video.playsInline = true;
  video.preload = 'auto';
  box.append(video);

  // What has come so far.
  const files = new Map<Name, Blob>(), urls = new Map<Name, string>(), asked = new Map<Name, Promise<void>>();
  let wanted = 0, quiet: ReturnType<typeof setTimeout> | undefined;
  function get(name: Name, mine: number) {
    let it = asked.get(name);
    if (!it) asked.set(name, it = fetchGently(FILES[name], () => mine === wanted).then((blob) => {
      if (blob) files.set(name, blob); else asked.delete(name);
    }, (error: unknown) => { console.warn('film: not loaded ahead', name, error); asked.delete(name); }));
    return it;
  }
  async function getAll(...names: Name[]) { const mine = ++wanted; for (const name of names) if (mine === wanted) await get(name, mine); }
  const source = (name: Name) => {
    const blob = files.get(name);
    if (!blob) return FILES[name];
    if (!urls.has(name)) urls.set(name, URL.createObjectURL(blob));
    return urls.get(name)!;
  };

  /** The sound of an ending: one recording. */
  function track(name: Name) {
    let buffer: AudioBuffer | undefined;
    return {
      async load() {
        const data: Blob = files.get(name) ?? await fetch(FILES[name]).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob(); });
        buffer = await audio().context.decodeAudioData(await data.arrayBuffer());
      },
      play(t: number) {
        if (!buffer || t >= buffer.duration) return undefined;
        const { context, out } = audio(), node = new AudioBufferSourceNode(context, { buffer }), gain = new GainNode(context, { gain: MIX.filmPhone });
        node.connect(gain).connect(out);
        node.start(0, t);
        return () => { try { node.stop(); } catch { /* It never began. */ } gain.disconnect(); };
      },
    };
  }

  let show: Show | undefined, take = -1, zero = Infinity, timer: ReturnType<typeof setInterval> | undefined;
  /** The film that is over (or could not be shown) here, while the room still has it. */
  let done = '', failed: (() => void) | undefined;
  /** Frame by frame: no video may run by itself here (an iPhone with a low battery). */
  let still = false, lead = 0, sent = 0, seen = 0;
  let heard = false, silence: (() => void) | undefined, began = { film: 0, audio: 0 };
  const now = () => (performance.now() - zero) / 1000;

  function hush() { silence?.(); silence = undefined; }
  function sound(t: number) {
    if (!show || !heard) return;
    let context: AudioContext;
    try { ({ context } = audio()); } catch { return; }
    if (context.state !== 'running') { hush(); return; }
    // The page's sound stood still for a while (a call, another tab), or the film jumped.
    if (silence && Math.abs((t - began.film) - (context.currentTime - began.audio)) > OFF_SOUND) hush();
    if (silence || t < 0) return;
    began = { film: t, audio: context.currentTime };
    silence = show.play(t) ?? (() => {});
  }
  function picture(t: number) {
    box.classList.toggle('black', t < 0 || !!show!.black?.(t));
    if (video.readyState < 1) return;
    const to = Math.max(0, Math.min(show!.frame(Math.max(0, t)), (video.duration || 999) - .04));
    const send = (at: number) => { sent = performance.now(); video.currentTime = Math.min(at, (video.duration || 999) - .04); };
    if (still) { if (!video.seeking && Math.abs(video.currentTime - to) > .02) send(to); return; }
    // A shot that waits: the clock moves, its picture does not.
    const waits = t >= 0 && show!.frame(t + .05) === show!.frame(t);
    if (t < 0 || waits) { if (!video.paused) video.pause(); if (!video.seeking && Math.abs(video.currentTime - to) > .06) send(to); return; }
    // It lands a little late: so much ahead the next time.
    if (Math.abs(video.currentTime - to) > OFF && !video.seeking) send(to + lead);
    if (video.paused && !video.ended) video.play().catch((error: unknown) => { if ((error as DOMException).name === 'NotAllowedError') still = true; });
  }
  video.addEventListener('seeked', () => { lead = still ? 0 : Math.min(.8, (performance.now() - sent) / 1000); });
  video.addEventListener('error', () => { if (show && video.hasAttribute('src')) giveUp(video.error?.message); });
  function giveUp(why?: string) {
    console.warn('film: cannot play', why);
    const instead = failed;
    end();
    instead?.();
  }
  function tick() {
    if (!show) return;
    let t = now();
    const to = show.next?.(t) ?? t;
    if (to !== t) { zero -= (to - t) * 1000; t = to; }
    if (t >= show.seconds) { end(); return; }
    if (video.readyState >= 2 || document.hidden) seen = performance.now();
    else if (performance.now() - seen > NOTHING_MS) { giveUp('nothing came'); return; }
    picture(t);
    sound(t);
  }
  function close() {
    clearInterval(timer);
    hush();
    show = undefined;
    video.pause();
    video.removeAttribute('src');
    video.load();
    box.remove();
    document.body.classList.remove('filming');
  }
  function end() { done = show!.key; close(); }

  function open(next: Show, instead?: () => void) {
    if (show) close();
    show = next;
    failed = instead;
    still = heard = false;
    lead = 0;
    seen = performance.now();
    // The rest of what was being fetched waits: this needs the line.
    wanted++;
    video.src = source(next.file);
    document.body.append(box);
    document.body.classList.add('filming');
    next.load().then(() => { if (show === next) heard = true; }, (error: unknown) => console.warn('film: no sound', error));
    clearInterval(timer);
    timer = setInterval(tick, 40);
  }

  let plan: { cast: string; it: OpeningPlan } | undefined;
  function opening(cast: Parameters<typeof openingPlan>[0]): Show {
    if (plan?.cast !== cast.join()) plan = { cast: cast.join(), it: openingPlan(cast) };
    const it = plan.it;
    return { key: 'open', seconds: it.seconds, file: 'open', frame: (t) => openingFrame(it, t), load: loadScore, play: (t) => playScore(it, t) };
  }
  function ending(won: boolean, visit: Visit, calm: boolean, spared: boolean): Show {
    if (won) return { key: 'won', seconds: FILM_SECONDS.won, file: 'won', frame: (t) => t, ...track('wonSound'),
      // As on the TV: without the torch's flicker, and straight over his face.
      black: (t) => calm && t < LIGHTS_AT, next: (t) => calm || spared ? spare(t) : t };
    const part = lossPart(calm || spared);
    return { key: 'lost ' + visit, seconds: part?.to ?? FILM_SECONDS.lost, file: visit, frame: (t) => visit === 'side' ? t : t - SHORT_FROM,
      load: loadLoss, play: (t) => playLoss(t, { visit, spared: calm || spared }), next: (t) => part ? Math.max(t, part.from) : t };
  }

  return {
    /** With every state. `instead`: the opening cannot be shown here. */
    update(state: Snapshot, instead?: () => void) {
      const { film, opening: first } = state, ends = state.phase === 'won' || state.phase === 'lost';
      if (state.phase === 'intro' && first?.at !== undefined) {
        const next = opening(first.cast);
        if (done === next.key) return;
        if (show?.key !== next.key) { zero = Infinity; open(next, instead); }
        // The state that came the fastest tells the time best.
        zero = Math.min(zero, performance.now() - first.at);
        tick();
        return;
      }
      if (ends && film) {
        const next = ending(state.phase === 'won', film.visit ?? 'side', !!state.calm, !!state.noScares);
        if (done === next.key) return;
        if (show?.key !== next.key) { zero = Infinity; take = -1; open(next); }
        // Nobody has begun it: black, then by itself.
        const from = film.at === undefined ? performance.now() + FILM_WAIT_MS : performance.now() - film.at;
        if (film.take !== take) { take = film.take; zero = from; hush(); } else zero = Math.min(zero, from);
        tick();
        return;
      }
      done = '';
      if (show) close();
    },
    /** What will be needed, while there is time. */
    ahead(state: Snapshot) {
      if (state.phase === 'playing') {
        quiet ??= setTimeout(() => { dropScore(); void loadLoss(); void getAll('side', 'low', 'over', 'wonSound', 'won'); }, QUIET_MS);
        return;
      }
      clearTimeout(quiet);
      quiet = undefined;
      if (state.opening && state.phase !== 'intro' && !files.has('open') && !asked.has('open')) void getAll('open').then(loadScore);
    },
    get on() { return !!show; },
    /** Left the room. */
    stop() { dropLoss(); clearTimeout(quiet); quiet = undefined; wanted++; done = ''; if (show) close(); },
  };
}
