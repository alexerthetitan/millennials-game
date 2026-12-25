// M-125: Marică's PC has come on by itself: over everything on this page (the TV and the phones), on the round's clock. The round
// stands still meanwhile, so everybody is where the snapshot has them. And after it, on the screen of whom it stood behind: the
// fingers, when they turn round to look.
import { HZ, type Character } from '../constants.ts';
import { inRed } from '../level/apartment.ts';
import { roundNow } from '../pause.ts';
import type { Snapshot } from '../protocol.ts';
import { painter, type Figure } from './draw.ts';
import { drawFingers, FINGERS } from './fingers.ts';
import { H, W } from './flat.ts';
import { drawScare, SCARE } from './scare.ts';
import { arcadeSound } from './sound.ts';
import type { Way } from './sprites.ts';

const make = () => document.createElement('canvas');
/** No sharper than this: the picture is 384 pixels wide. */
const WIDE = 1920;
/** Which way somebody looks, from above. */
export function wayOf(yaw: number): Way {
  const x = -Math.sin(yaw), z = -Math.cos(yaw);
  return Math.abs(x) > Math.abs(z) ? x > 0 ? 'right' : 'left' : z > 0 ? 'down' : 'up';
}
/** Everybody who is still in it, where they really stand; who is in the red room is not in this flat. */
export function castOf(state: Pick<Snapshot, 'players'>, victim: Character) {
  const there = state.players.filter((p) => p.connected && !p.ghost && !inRed(p) || p.character === victim);
  return { people: there.map((p): Figure => ({ who: p.character, x: p.x, z: p.z, way: wayOf(p.yaw), sits: !!p.seat })), victim: Math.max(0, there.findIndex((p) => p.character === victim)) };
}

/** A canvas over `host`, as large as it is shown. */
function sheet(name: string) {
  const canvas = make(), ctx = canvas.getContext('2d')!;
  canvas.className = name;
  canvas.setAttribute('aria-hidden', 'true');
  return { canvas, ctx, fit() {
    const k = Math.min(devicePixelRatio || 1, WIDE / Math.max(1, canvas.clientWidth)), w = Math.max(1, Math.round(canvas.clientWidth * k)), h = Math.max(1, Math.round(canvas.clientHeight * k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  } };
}

/** `volume`: of its sound on this page. */
export function createHauntedFilm(host: () => HTMLElement, { volume }: { volume: number }) {
  const { canvas, ctx, fit } = sheet('haunted-film'), wide = Object.assign(make(), { width: WIDE, height: WIDE * 9 / 16 }), full = wide.getContext('2d')!;
  const small = Object.assign(make(), { width: W, height: H }), sound = arcadeSound(volume);
  let paint: ReturnType<typeof painter> | undefined, on: number | undefined, zero = 0, frame = 0, cast: ReturnType<typeof castOf> & { cracked?: boolean } = { people: [], victim: 0 }, tuned = false, broke = false, loaded = false;
  function draw() {
    const t = Math.max(0, (roundNow() - zero) / 1000);
    // The server has not said so yet, or cannot.
    if (t >= SCARE.end) { canvas.remove(); return; }
    frame = requestAnimationFrame(draw);
    if (!tuned && t >= SCARE.on && t < SCARE.crack) { tuned = true; void sound.tune(t - SCARE.on); }
    if (!broke && t >= SCARE.crack) { broke = true; sound.stop(); if (t < SCARE.dead) void sound.hear('glass'); }
    // The picture is 16:9, whatever the page is: black beside it.
    fit();
    drawScare(full, wide.width, wide.height, small, paint ??= painter(make), t, cast, t + 40);
    const k = Math.min(canvas.width / wide.width, canvas.height / wide.height), w = wide.width * k, h = wide.height * k;
    ctx.fillStyle = '#04050a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(wide, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }
  function stop() {
    if (on === undefined) return;
    on = undefined;
    cancelAnimationFrame(frame);
    sound.stop();
    canvas.remove();
  }
  return {
    /** With every snapshot. `late`: seconds it is old. */
    update(state: Snapshot, late = 0) {
      if (!loaded && state.phase === 'playing' && state.act === 3) { loaded = true; sound.preload(); }
      const now = state.phase === 'playing' ? state.haunted : undefined;
      if (!now) { stop(); return; }
      if (on !== now.since) {
        stop();
        on = now.since;
        zero = roundNow() - ((state.tick - now.since) / HZ + late) * 1000;
        cast = { ...castOf(state, now.victim), cracked: now.cracked };
        tuned = broke = false;
        host().append(canvas);
        draw();
      } else if (canvas.parentNode !== host() && (roundNow() - zero) / 1000 < SCARE.end) host().append(canvas);
    },
    get on() { return on !== undefined; },
    dispose: stop,
  };
}

/** After the big one: turned so far round from how they stood (radians), or so long after it at the latest, ms; not before `rest`, and
 *  not at all after `lost`: hidden or hunted until then, they have other things on their mind. */
export const BEHIND = { turn: 1.9, rest: 900, latest: 15_000, lost: 25_000 } as const;

/** M-125: the black fingers over this player's own picture. `scream`: with their own voice. */
export function createFingers(host: HTMLElement, me: Character, { volume }: { volume: number }) {
  const { canvas, ctx, fit } = sheet('fingers'), voice = me === 'rada' ? 'scream-her' as const : 'scream' as const, sound = arcadeSound(volume);
  let at: number | undefined, screams = false, waits: { yaw: number; since: number } | undefined, shown = false;
  function off() { at = undefined; if (shown) { shown = false; canvas.remove(); } }
  return {
    preload() { sound.preload([voice, 'hit']); },
    /** At `when` on the round's clock, without a scream. */
    soon(when: number) { at = when; screams = false; },
    /** When they turn round. */
    behind(yaw: number, now: number) { waits = { yaw, since: now }; },
    /** Every frame. `free`: they see the room, and nothing else has them. */
    frame(now: number, yaw: number, free: boolean) {
      if (waits && now - waits.since > BEHIND.lost) waits = undefined;
      if (waits && free && now - waits.since >= BEHIND.rest) {
        const turned = Math.abs(Math.atan2(Math.sin(yaw - waits.yaw), Math.cos(yaw - waits.yaw)));
        if (turned >= BEHIND.turn || now - waits.since >= BEHIND.latest) { waits = undefined; at = now; screams = true; }
      }
      if (at === undefined || now < at) return;
      if (!shown) {
        // Something else came first: it is not kept for later.
        if (!free) { off(); return; }
        shown = true;
        // From here on, however late this frame is.
        at = now;
        host.append(canvas);
        void sound.hear('hit');
        if (screams) void sound.hear(voice);
      }
      const t = (now - at) / 1000;
      if (t >= FINGERS.end) { off(); return; }
      fit();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawFingers(ctx, canvas.width, canvas.height, t);
    },
    clear() { waits = undefined; off(); },
  };
}
