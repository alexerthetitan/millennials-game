// M-095: the film of the snatch, over everything on this page (the TV and the phones): the picture is a silent video that follows the
// round's clock, the sound comes from the page's own audio. Loaded from 16 °C on. A page that cannot show it stays black for as long.
import { SNATCH, HZ, type Character } from '../constants.ts';
import { frozen, roundNow } from '../pause.ts';
import type { Snapshot } from '../protocol.ts';
import { audio } from '../sound.ts';
import { castOf, filmOn, filmTime, JUMP, steady } from './story.ts';

const picture = (name: string) => new URL(`./film/${name}.mp4`, import.meta.url).href;
const noise = (name: string) => new URL(`./sound/${name}.m4a`, import.meta.url).href;
/** Seconds the picture may be off before it is put right. */
const OFF = .25;
/** ms without a change of who is there before the films are fetched. */
const SETTLED = 4000;

/** Files, each fetched once; one that failed is tried again. */
function shelf<T>(open: (r: Response) => Promise<T>) {
  const all = new Map<string, Promise<T | undefined>>();
  return {
    get(url: string) {
      let it = all.get(url);
      if (!it) all.set(url, it = fetch(url).then((r) => r.ok ? open(r) : Promise.reject(new Error(`${r.status}`))).catch((error: unknown) => { console.warn('snatch: not loaded', error); all.delete(url); return undefined; }));
      return it;
    },
    clear() { const old = [...all.values()]; all.clear(); return old; },
  };
}

/** `host`: what it is shown in. `volume`: of its sound. */
export function createSnatchFilm(host: () => HTMLElement, { volume }: { volume: number }) {
  const films = shelf(async (r) => {
    const blob = await r.blob();
    // A dev server answers a missing file with a page.
    if (!blob.type.startsWith('video/')) throw new Error('not a video: ' + blob.type);
    return URL.createObjectURL(blob);
  });
  const sounds = shelf(async (r) => audio().context.decodeAudioData(await r.arrayBuffer()));
  const box = document.createElement('div');
  box.className = 'snatch-film';
  box.hidden = true;
  const video = document.createElement('video');
  video.muted = video.playsInline = true;
  video.preload = 'auto';
  box.append(video);
  let on: number | undefined, zero = 0, timer: ReturnType<typeof setInterval> | undefined, source: AudioBufferSourceNode | undefined, gone = false, still = false, asked = '', soon: ReturnType<typeof setTimeout> | undefined;
  const now = () => (roundNow() - zero) / 1000;

  /** The picture where the clock is. A phone that lets no video run by itself (a low battery) gets it frame by frame. */
  function follow() {
    if (!video.src || video.readyState < 1) return;
    const t = Math.max(0, Math.min(now(), (video.duration || 9) - .02));
    if (frozen()) { video.pause(); return; }
    if (still) { if (!video.seeking) video.currentTime = t; return; }
    if (Math.abs(video.currentTime - t) > OFF && !video.seeking) video.currentTime = t;
    if (video.paused && !video.ended) video.play().catch((error: unknown) => { if ((error as DOMException).name === 'NotAllowedError') still = true; });
  }
  function mute() { try { source?.stop(); } catch { /* It never began. */ } source = undefined; }
  async function hear(cast: readonly Character[], mine: number) {
    mute();
    try {
      const buffer = await sounds.get(noise(`${cast[0]}-${cast.length}`));
      if (!buffer || on !== mine || gone) return;
      const { context, out } = audio(), late = Math.max(0, now());
      if (late >= buffer.duration) return;
      source = new AudioBufferSourceNode(context, { buffer });
      source.connect(new GainNode(context, { gain: volume })).connect(out);
      source.start(0, late);
    } catch (error) { console.warn('snatch: no sound', error); }
  }
  function stop() {
    if (on === undefined) return;
    on = undefined;
    clearInterval(timer);
    mute();
    video.pause();
    video.removeAttribute('src');
    video.load();
    box.hidden = true;
    box.remove();
  }
  function start(cast: readonly Character[], tick: number) {
    stop();
    const mine = on = tick;
    still = false;
    host().append(box);
    box.hidden = false;
    void films.get(picture(cast.join('-'))).then((url) => { if (url && on === mine && !gone) { video.src = url; follow(); } });
    void hear(cast, mine);
    timer = setInterval(follow, 40);
  }
  /** What may be needed soon: the film for whoever carries it, at once; or for each who might, one after the other once nobody
   *  has come or gone for a while. */
  function expect(state: Snapshot) {
    const carrier = state.players.find((p) => p.carrying === 'thermostat')?.character;
    const there = state.players.filter((p) => p.connected && !p.ghost && !(carrier && p.locked === 'in')).map((p) => p.character);
    const casts = (carrier ? [carrier] : there).map((who) => castOf(who, there)), key = casts.join('|');
    if (key === asked) return;
    asked = key;
    clearTimeout(soon);
    soon = setTimeout(async () => {
      for (const cast of casts) {
        if (gone || asked !== key) return;
        await films.get(picture(cast.join('-')));
        try { await sounds.get(noise(`${cast[0]}-${cast.length}`)); } catch { /* No audio on this page. */ }
      }
    }, carrier ? 0 : SETTLED);
  }
  return {
    /** With every snapshot. `late`: seconds it is old. */
    update(state: Snapshot, late = 0) {
      const taken = state.phase === 'playing' ? state.stairs?.taken : undefined;
      if (state.phase === 'playing' && state.act === 3 && !state.stairs) expect(state);
      if (!taken || !filmOn(taken, state.tick)) { stop(); return; }
      const from = roundNow() - (filmTime(taken, state.tick) + late) * 1000;
      if (on !== taken.tick) { zero = from; start(taken.cast, taken.tick); return; }
      const was = zero;
      zero = steady(zero, from);
      if (zero - was > JUMP) void hear(taken.cast, taken.tick);
      // The TV's wall was built, or built anew, under it.
      if (box.parentNode !== host()) host().append(box);
    },
    get on() { return on !== undefined; },
    /** ms on the round's clock when it ends. */
    get end() { return zero + SNATCH.filmTicks / HZ * 1000; },
    dispose() {
      gone = true;
      clearTimeout(soon);
      stop();
      for (const url of films.clear()) void url.then((it) => { if (it) URL.revokeObjectURL(it); });
      sounds.clear();
    },
  };
}
