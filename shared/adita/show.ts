// M-039: Adiță on this screen (the TV or a phone): his sounds, the black and his face over everything, and whether this
// screen has him at all. If a file fails or comes too late (the front door is already open), the climb plays here
// exactly as it did without him: filter() takes him out of the snapshot before anything else reads it.
import { roundNow } from '../pause.ts';
import { HZ } from '../constants.ts';
import type { Snapshot } from '../protocol.ts';
import { loadFace, type AditaFace, type AditaProfile } from './model.ts';
import { createAditaSound, SHY } from './sound.ts';
import { SCARE, type ScarePlan } from './story.ts';
import { TOP } from '../level/stairs.ts';

/** The black outlasts the server's hold by this much: the pictures run 100 ms behind the snapshots. */
const AFTER = .2, OPEN = .18;
/** The switch against flashing lights: the face comes and goes slowly, and does not shake. */
const CALM = .15;

export type AditaShow = ReturnType<typeof createAditaShow>;
/** `tell`: this screen has him ready, or not any more (the server plays the scare only if somebody has). */
export function createAditaShow({ profile, tell }: { profile: AditaProfile; tell: (ready: boolean) => void }) {
  const phone = profile === 'phone';
  const sound = createAditaSound({ positional: phone, volume: phone ? 1 : .7 });
  let face: AditaFace | undefined, body = false, heard = false, gone = false;
  /** On this climb he is here; decided when the front door opens. */
  let on = false, climbing = false, told = false;

  const cover = document.createElement('div');
  cover.className = 'adita-cover';
  Object.assign(cover.style, { position: 'fixed', inset: '0', zIndex: '2147483000', background: '#000', opacity: '0', visibility: 'hidden', pointerEvents: 'none' });
  document.body.append(cover);

  const complete = () => !!face && body && heard && !gone;
  function report() {
    const ready = complete() && (!climbing || on);
    if (ready !== told) tell(told = ready);
  }
  let stage: AditaFace | undefined;
  const lost = () => { face = undefined; stop(); report(); };
  const back = () => { face = stage; report(); };

  /** Behind the round, one thing after the other. `him`: puts his body on this page's landing (world.useAdita). */
  async function load(transcoder: string, him: () => Promise<void>) {
    body = false;
    report();
    try {
      // A new wall or a new round: the body again; the face and the sounds stay.
      if (!heard) { await sound.prepare(); if (gone) return; heard = true; }
      if (!stage) {
        const got = await loadFace(profile, transcoder, lost, back);
        if (gone) { got.dispose(); return; }
        face = stage = got;
        Object.assign(got.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0' });
        cover.replaceChildren(got.canvas);
      }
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

  // ── The scare ──────────────────────────────────────────────────────────────────────────────────────────────────
  let playing: { plan: ScarePlan; from: number; calm: boolean; hit?: number } | undefined, frame = 0;
  function begin(plan: ScarePlan, from: number, calm: boolean, ear = true) {
    stop();
    playing = { plan, from, calm };
    if (ear) sound.scare(plan, (roundNow() - from) / 1000);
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
    const { plan, from, calm } = playing, t = (roundNow() - from) / 1000, { hit, dark } = plan;
    const over = plan.end + (plan.tick < 0 ? 0 : AFTER);
    if (t > over + OPEN) { stop(); return; }
    let black = 0, seen = 0;
    if (plan.tick >= 0 && (t < dark || hit === undefined || hit === dark)) black = Math.min(1, t / .08);
    if (hit !== undefined && t >= hit) {
      black = 1;
      const into = t - hit;
      if (into < SCARE.hit && face) {
        face.draw(into, calm);
        seen = calm ? Math.min(1, into / CALM, (SCARE.hit - into) / CALM) : 1;
        if (playing.hit === undefined) {
          playing.hit = performance.timeOrigin + performance.now();
          cover.dataset.hit = playing.hit.toFixed(1);
          if (phone && !calm) navigator.vibrate?.(350);
        }
      }
    } else if (hit !== undefined && t >= dark && hit > dark) black = Math.max(0, plan.tick < 0 ? 0 : 1 - (t - dark) / .06);
    if (t > over) black = 1 - (t - over) / OPEN;
    // Ending C slowly fades in over the recap for those who asked for no flashes.
    cover.style.opacity = String(calm && plan.tick < 0 && hit !== undefined && t < hit + CALM ? Math.max(0, (t - hit) / CALM) : black);
    cover.style.visibility = black > 0 ? 'visible' : 'hidden';
    if (face) face.canvas.style.opacity = String(seen);
    frame = requestAnimationFrame(step);
  }

  let line = -1, floor: number | undefined, begun = -1;
  return {
    load,
    /** The snapshot as this screen plays it: without him when he is not here. Call it before anything reads the state. */
    filter(state: Snapshot): Snapshot {
      const { stairs } = state;
      if (!!stairs !== climbing) {
        climbing = !!stairs;
        on = climbing && complete();
        report();
      }
      if (!stairs || on || !stairs.adita && !stairs.scare) return state;
      // The others are in the scare: here the way up just stays lit until they are home.
      return { ...state, stairs: { ...stairs, gate: stairs.gate || !!stairs.scare, adita: undefined, scare: undefined } };
    },
    /** With every (filtered) snapshot. `late`: an old one, handled long after it was sent. `ghost`: this phone's player
     *  is out: they hear him, but the scare is on the TV for them. */
    update(state: Snapshot, { late = 0, ghost = false }: { late?: number; ghost?: boolean } = {}) {
      const zero = origin(state.tick, roundNow()), { stairs } = state, scare = stairs?.scare, adita = stairs?.adita;
      if (stairs?.floor !== floor) {
        // The way to the last landing: quieter and quieter, so that the hit is not.
        if (on && stairs?.floor === TOP) sound.shy(SHY.stairs);
        else if (floor === TOP && !playing) sound.bold();
        floor = stairs?.floor;
      }
      if (scare && scare.tick !== begun) {
        begun = scare.tick;
        // The face only with the face; a phone that comes back after the hit has missed it.
        if (!ghost && face && state.tick - scare.tick < (scare.hit ?? scare.dark) * HZ) begin(scare, zero + scare.tick * 1000 / HZ, !!state.calm);
      }
      if (!stairs) begun = -1;
      if (!stairs || scare) sound.stopLine();
      else if (adita?.line && adita.line.n !== line) {
        line = adita.line.n;
        const since = (state.tick - adita.line.tick) / HZ;
        if (since <= 1.5 && late < 1000) void sound.say(adita.line.id, adita.place, since);
      } else if (!adita?.line) { sound.stopLine(); line = -1; }
      sound.hum(!stairs || scare ? undefined : adita?.place);
    },
    /** Ending C: over the recap. */
    encore(plan: ScarePlan, calm: boolean) {
      if (!complete()) return;
      sound.shy(SHY.recap);
      begin(plan, roundNow(), calm);
      const mine = playing;
      setTimeout(() => { if (!gone && playing === mine) void sound.say('A15', undefined); }, plan.end * 1000);
    },
    /** The round's screen is over (won): the landing went with it; the face waits for the recap. */
    leave() {
      if (playing) { stop(); sound.cancel(); }
      sound.stopLine();
      sound.hum(undefined);
      sound.bold();
      climbing = on = false;
      floor = undefined;
      begun = -1;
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
