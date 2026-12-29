// M-127: the film of the Santas, over everything on this page (the TV and the phones), like the snatch (shared/snatch/film.ts): silent
// videos follow the round's clock, the sound comes from the page's own audio. Fetched during act 3; what is not here in time plays as it comes.
import { CHARACTERS, SANTAS, type Character } from '../constants.ts';
import { frozen, roundNow } from '../pause.ts';
import type { Snapshot } from '../protocol.ts';
import { audio } from '../sound.ts';
import { JUMP, steady } from '../snatch/story.ts';
import { carolOn, carolTime, HUSH, loudness, veil } from './story.ts';

const FILES = {
  tv: { alex: new URL('./film/open-alex.mp4', import.meta.url).href, rada: new URL('./film/open-rada.mp4', import.meta.url).href,
    marica: new URL('./film/open-marica.mp4', import.meta.url).href, klax: new URL('./film/open-klax.mp4', import.meta.url).href,
    rest: new URL('./film/rest.mp4', import.meta.url).href },
  phone: { alex: new URL('./film/phone/open-alex.mp4', import.meta.url).href, rada: new URL('./film/phone/open-rada.mp4', import.meta.url).href,
    marica: new URL('./film/phone/open-marica.mp4', import.meta.url).href, klax: new URL('./film/phone/open-klax.mp4', import.meta.url).href,
    rest: new URL('./film/phone/rest.mp4', import.meta.url).href },
} as const;
const SOUND = new URL('./film/sound.m4a', import.meta.url).href;
/** Seconds the picture may be off before it is put right. */
const OFF = .15;
/** M-190: and the sound: the page's audio stands still in a call or behind a lock, the round does not. */
const APART = .3;
const whole = (url: string) => fetch(url).then((r) => r.ok ? r.blob() : Promise.reject(new Error(`${r.status}`)));

/** `host`: what it is shown in. `volume`: of its sound. `load`: how a file is fetched ahead. */
export function createSantasFilm(host: () => HTMLElement, { volume, size, load = whole }: { volume: number; size: keyof typeof FILES; load?: (url: string) => Promise<Blob | undefined> }) {
  const files = FILES[size], here = new Map<string, string>(), asked = new Map<string, Promise<void>>();
  /** `clip`: the sound as it came; `sound`: ready to play, about 19 MB, so a phone has it only while the film is on. */
  let clip: Blob | undefined, sound: AudioBuffer | undefined, gone = false, spent = false;
  const decode = async (blob: Blob) => audio().context.decodeAudioData(await blob.arrayBuffer());
  /** Each file once; one that failed is tried again the next time it is asked for. */
  function get(url: string) {
    let it = asked.get(url);
    if (!it) asked.set(url, it = load(url).then(async (blob) => {
      // A dev server answers a missing file with a page.
      if (gone || spent) return;
      if (!blob || blob.type.startsWith('text/')) throw new Error('not a film: ' + blob?.type);
      if (url !== SOUND) here.set(url, URL.createObjectURL(blob));
      else { clip = blob; if (size === 'tv') sound = await decode(blob); }
    }).catch((error: unknown) => { asked.delete(url); if (!gone) console.warn('santas: not loaded', error); }));
    return it;
  }
  let expecting = false;
  /** One after the other: the sound, the long part, then the opening of each who might be at the door. */
  async function expect(who: readonly Character[]) {
    if (expecting) return;
    expecting = true;
    for (const url of [SOUND, files.rest, ...who.map((c) => files[c])]) if (!gone && !spent) await get(url);
  }
  /** It has been on, or they are past it: nothing of it is kept until the next game. */
  function release() {
    spent = true;
    for (const url of here.values()) URL.revokeObjectURL(url);
    here.clear();
    asked.clear();
    clip = sound = undefined;
  }

  const box = document.createElement('div'), cover = document.createElement('i');
  box.className = 'snatch-film santas-film';
  const reel = () => { const video = document.createElement('video'); video.muted = video.playsInline = true; video.preload = 'auto'; return video; };
  const open = reel(), rest = reel();
  box.append(rest, open, cover);

  let on: number | undefined, zero = 0, timer: ReturnType<typeof setInterval> | undefined, still = false, gentle: Pick<Snapshot, 'calm' | 'noScares'> = {}, seen = false;
  let source: AudioBufferSourceNode | undefined;
  /** By how much the round's clock was ahead of the audio's when the sound began; one is being got ready. */
  let ahead = 0, tuning = false;
  const now = () => (roundNow() - zero) / 1000;

  /** One video at its own second `t`; before its time it waits on its first picture. */
  function run(video: HTMLVideoElement, t: number) {
    if (!video.src || video.readyState < 1) return;
    const at = Math.max(0, Math.min(t, (video.duration || 99) - .02));
    // A phone that lets no video run by itself (a low battery) gets it frame by frame.
    if (still || frozen() || t < 0) {
      if (!video.paused) video.pause();
      if (!frozen() && !video.seeking && Math.abs(video.currentTime - at) > .02) video.currentTime = at;
      return;
    }
    if (Math.abs(video.currentTime - at) > OFF && !video.seeking) video.currentTime = at;
    if (video.paused && !video.ended) video.play().catch((error: unknown) => { if ((error as DOMException).name === 'NotAllowedError') still = true; });
  }
  function follow() {
    const t = now(), second = t >= SANTAS.openSeconds;
    // Until the long part has a picture the opening stays on its last one.
    open.hidden = second && rest.readyState >= 2;
    if (!open.hidden) run(open, t);
    else if (!open.paused) open.pause();
    run(rest, t - SANTAS.openSeconds);
    cover.style.opacity = String(veil(t, gentle));
    if (!source || tuning || frozen()) return;
    const { context } = audio();
    if (context.state === 'running' && Math.abs(t - context.currentTime - ahead) > APART) void hear(on!);
  }
  function mute() { try { source?.stop(); } catch { /* It never began. */ } source = undefined; }
  async function hear(mine: number) {
    mute();
    tuning = true;
    try {
      // On and not here yet (a page that was loaded again): at once, not gently.
      const ready = sound ?? await decode(clip ?? await whole(SOUND));
      if (on !== mine || gone) return;
      sound = ready;
      const { context, out } = audio(), t = Math.max(0, now());
      if (t >= sound.duration) return;
      const spared = !!gentle.noScares, gain = new GainNode(context, { gain: volume * loudness(t, spared) });
      if (spared && t < HUSH.to) {
        const at = (second: number) => context.currentTime + Math.max(0, second - t);
        gain.gain.setValueAtTime(volume * loudness(t, true), at(HUSH.from));
        gain.gain.linearRampToValueAtTime(volume * HUSH.level, at(HUSH.to));
      }
      // One that came while this one was loading goes.
      mute();
      source = new AudioBufferSourceNode(context, { buffer: sound });
      source.connect(gain).connect(out);
      source.start(0, t);
      ahead = t - context.currentTime;
    } catch (error) { console.warn('santas: no sound', error); } finally { if (on === mine) tuning = false; }
  }
  function stop() {
    if (on === undefined) return;
    seen = now() > SANTAS.seconds - 1;
    on = undefined;
    clearInterval(timer);
    mute();
    for (const video of [open, rest]) { video.pause(); video.removeAttribute('src'); video.load(); }
    box.remove();
    release();
  }
  function start(by: Character, tick: number) {
    on = tick;
    still = seen = tuning = false;
    for (const [video, url] of [[open, files[by]], [rest, files.rest]] as const) video.src = here.get(url) ?? url;
    host().append(box);
    follow();
    void hear(tick);
    timer = setInterval(follow, 40);
  }
  return {
    /** With every snapshot. `late`: seconds it is old. */
    update(state: Snapshot, late = 0) {
      if (state.phase !== 'playing') { if (spent) spent = expecting = false; }
      else if (!spent && state.stairs?.floor) release();
      const it = state.phase === 'playing' ? state.stairs?.santas : undefined;
      if (state.phase === 'playing' && state.act === 3 && !it && !spent) void expect(CHARACTERS.filter((c) => state.players.some((p) => p.character === c)));
      if (!it || !carolOn(it, state.tick)) { stop(); return; }
      gentle = { calm: state.calm, noScares: state.noScares };
      const from = roundNow() - (carolTime(it, state.tick) + late) * 1000;
      if (on !== it.tick) { zero = from; start(it.by, it.tick); return; }
      const was = zero;
      zero = steady(zero, from);
      if (zero - was > JUMP) void hear(it.tick);
      // The TV's wall was built, or built anew, under it.
      if (box.parentNode !== host()) host().append(box);
    },
    get on() { return on !== undefined; },
    /** The last one ran to its end on this page. */
    get whole() { return seen; },
    dispose() {
      gone = true;
      stop();
      release();
    },
  };
}
