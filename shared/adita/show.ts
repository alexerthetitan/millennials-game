// M-039: Adiță on this screen (the TV or a phone): his sounds, the black and his face over everything, and whether this
// screen has him at all. If a file fails or comes too late, the climb plays here without him: filter() takes him out of
// the snapshot before anything else reads it. M-052: his scene in the lift keeps its times on such a screen, with the lift
// empty and no face.
import { roundNow } from '../pause.ts';
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { loadFace, type AditaFace, type AditaProfile } from './model.ts';
import { createAditaSound } from './sound.ts';
import { hitAt, LIFT, liftLine, SCARE, thudsBetween } from './story.ts';
import { TOP } from '../level/stairs.ts';

/** The black outlasts the server's by this much: the pictures run 100 ms behind the snapshots. */
const AFTER = .1, OPEN = .18;
/** The scream is handed to the audio clock only this long before the hit: a phone that was locked meanwhile has another one. */
const AHEAD = 1;
/** The switch against flashing lights: the face comes and goes slowly, and does not shake. */
const CALM = .15;

export type AditaShow = ReturnType<typeof createAditaShow>;
/** `tell`: this screen has him ready, or not any more (the server plays the scene only if somebody has). */
export function createAditaShow({ profile, tell, phone = profile === 'phone' }: { profile: AditaProfile; tell: (ready: boolean) => void; /** A player's screen, whichever files it has (M-062). */ phone?: boolean }) {
  const sound = createAditaSound({ positional: phone, volume: phone ? 1 : .7 });
  let face: AditaFace | undefined, body = false, heard = false, gone = false;
  /** He is here on this floor: decided when they come to it (he does not pop up in front of them); on the last landing also
   *  later, when he is behind the lift's doors, or for a phone that comes back. */
  let on = false, told = false;

  const cover = document.createElement('div');
  cover.className = 'adita-cover';
  Object.assign(cover.style, { position: 'fixed', inset: '0', zIndex: '2147483000', background: '#000', opacity: '0', visibility: 'hidden', pointerEvents: 'none' });
  document.body.append(cover);

  const complete = () => !!face && body && heard && !gone;
  function report() {
    const ready = complete();
    if (ready !== told) tell(told = ready);
  }
  let stage: AditaFace | undefined;
  const lost = () => { face = undefined; report(); };
  const back = () => { face = stage; report(); };

  let priming: Promise<void> | undefined;
  /** M-203: his face and sounds alone: a phone has them made on the loading screen. */
  const prime = (transcoder: string) => priming ??= (async () => {
    if (!heard) { await sound.prepare(); if (gone) return; heard = true; }
    if (stage) return;
    const got = await loadFace(profile, transcoder, lost, back);
    if (gone) { got.dispose(); return; }
    face = stage = got;
    Object.assign(got.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0' });
    cover.replaceChildren(got.canvas);
  })().finally(() => { priming = undefined; });
  /** Behind the round, one thing after the other. `him`: puts his body on this page's landing (world.useAdita). */
  async function load(transcoder: string, him: () => Promise<void>) {
    body = false;
    report();
    try {
      // A new wall or a new round: the body again; the face and the sounds stay.
      await prime(transcoder);
      if (gone) return;
      await him();
      if (gone) return;
      body = true;
    } catch (error) {
      if (!gone) console.warn('adita: not on this screen, the climb plays without him', error);
    }
    report();
  }
  const resize = () => face?.resize();
  addEventListener('resize', resize);

  // ── The tick clock ─────────────────────────────────────────────────────────────────────────────────────────────
  // When tick 0 was, by the snapshot that came quickest of the last two seconds: the same moment on every screen, without
  // one slow packet moving it.
  const arrivals: number[] = [];
  let last = -1;
  function origin(tick: number, now: number) {
    if (tick < last) arrivals.length = 0;
    if (tick !== last) { arrivals.push(now - tick * 1000 / HZ); if (arrivals.length > 2 * HZ) arrivals.shift(); }
    last = tick;
    return Math.min(...arrivals);
  }

  // ── The hit ────────────────────────────────────────────────────────────────────────────────────────────────────
  /** `from`: when the lift's button was pressed, on the round's clock. */
  let playing: { from: number; calm: boolean; face?: boolean; hit?: number } | undefined, frame = 0;
  function begin(from: number, calm: boolean) {
    stop();
    playing = { from, calm };
    frame = requestAnimationFrame(step);
  }
  /** Over, or called off. The black and the face go by the round's clock: a pause holds them (M-046). */
  function stop() {
    if (!playing) return;
    cancelAnimationFrame(frame);
    playing = undefined;
    cover.style.visibility = 'hidden';
    cover.style.opacity = '0';
  }
  function step() {
    if (!playing) return;
    const { from, calm } = playing, into = (roundNow() - from) / 1000 - LIFT.hit, over = SCARE.hit + SCARE.black + AFTER;
    if (into > over + OPEN) { stop(); return; }
    // His face and the scream come together or not at all.
    if (into >= -AHEAD && playing.face === undefined) {
      playing.face = !!face && into < .1;
      if (playing.face) sound.scream(-into);
    }
    let black = 0, seen = 0;
    if (into >= 0) {
      black = into > over ? 1 - (into - over) / OPEN : calm ? Math.min(1, into / CALM) : 1;
      if (into < SCARE.hit && face && playing.face) {
        face.draw(into, calm);
        seen = calm ? Math.min(1, into / CALM, (SCARE.hit - into) / CALM) : 1;
        if (playing.hit === undefined) {
          playing.hit = performance.timeOrigin + performance.now();
          cover.dataset.hit = playing.hit.toFixed(1);
          if (phone && !calm) navigator.vibrate?.(350);
        }
      }
    }
    cover.style.opacity = String(black);
    cover.style.visibility = black > 0 ? 'visible' : 'hidden';
    if (face) face.canvas.style.opacity = String(seen);
    frame = requestAnimationFrame(step);
  }

  let line = -1, floor: number | undefined, pressed: number | undefined, heardTo = 0, spoken: string | undefined;
  return {
    load, prime,
    /** The snapshot as this screen plays it: without him when he is not here. Call it before anything reads the state. */
    filter(state: Snapshot): Snapshot {
      const { stairs } = state;
      if (stairs?.floor !== floor || stairs?.floor === TOP) on = !!stairs && complete();
      if (!stairs || on || !stairs.adita && !stairs.walk?.adita) return state;
      return { ...state, stairs: { ...stairs, adita: undefined, unseen: { now: stairs.adita, before: stairs.walk?.adita }, ...(stairs.walk ? { walk: { ...stairs.walk, adita: undefined } } : {}) } };
    },
    /** With every (filtered) snapshot. `late`: an old one, handled long after it was sent. `ghost`: this phone's player
     *  is out: they hear him, but the hit is on the TV for them. */
    update(state: Snapshot, { late = 0, ghost = false }: { late?: number; ghost?: boolean } = {}) {
      const zero = origin(state.tick, roundNow()), { stairs } = state, adita = stairs?.adita, lift = stairs?.lift;
      floor = stairs?.floor;
      const quiet = !!lift && !lift.open;
      // ── M-052: the lift of the last landing ──
      sound.shaft(quiet);
      if (quiet && lift.from === undefined) {
        // Not the ones a phone that comes back has missed.
        const now = (state.tick - stairs!.since) / HZ;
        for (const thud of thudsBetween(stairs!.since, Math.max(heardTo, now - .3), now)) if (late < 1000) sound.thud(thud);
        heardTo = now;
      } else heardTo = 0;
      if (lift?.from !== pressed) {
        pressed = lift?.from;
        spoken = undefined;
        if (pressed === undefined) { stop(); sound.cancel(); }
        else {
          const from = zero + pressed * 1000 / HZ, t = (roundNow() - from) / 1000, hits = hitAt(state) !== undefined;
          if (t < LIFT.open) sound.scene(t, { hits, calm: !!state.calm });
          // The face only with the face; a phone that comes back after the hit has missed it.
          if (hits && !ghost && t < LIFT.hit) begin(from, !!state.calm);
        }
      }
      const said = pressed === undefined ? undefined : liftLine((state.tick - pressed) / HZ);
      if (said && said.id !== spoken) {
        spoken = said.id;
        if (on && said.since <= 1.5 && late < 1000) void sound.say(said.id, said.at, said.since);
      }
      // ── His own lines on the landings below ──
      if (!stairs) sound.stopLine();
      else if (adita?.line && adita.line.n !== line) {
        line = adita.line.n;
        const since = (state.tick - adita.line.tick) / HZ;
        if (since <= 1.5 && late < 1000) void sound.say(adita.line.id, adita.place, since);
      } else if (!adita?.line && pressed === undefined) { sound.stopLine(); line = -1; }
      sound.hum(adita?.place);
    },
    /** The round's screen is over: the landing went with it. */
    leave() {
      stop();
      sound.cancel();
      sound.stopLine();
      sound.hum(undefined);
      sound.shaft(false);
      on = false;
      floor = pressed = undefined;
    },
    /** A new connection: the server knows this screen by another name now. */
    announce() { if (told) tell(true); },
    get ready() { return complete(); },
    dispose() {
      if (gone) return;
      if (told) tell(false);
      gone = true;
      stop();
      sound.dispose();
      stage?.dispose();
      cover.remove();
      removeEventListener('resize', resize);
    },
  };
}
