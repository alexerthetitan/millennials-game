// M-116: the flat from 16 °C on, on a player's own page: a quiet that is never empty, and small things that happen at any time and mean
// nothing. All of it runs on this page's own dice: it knows nothing of the scares, so nobody can read one coming out of it.
import type { Air } from '../shared/level/air.ts';
import { inRed, onStairs, roomAt, rooms, type Point, type RoomId } from '../shared/level/apartment.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { createBed, foley, play, type Spot } from '../shared/sound.ts';

/** Seconds, but `bed` (dBFS rms): how long between two things, and between two with a voice in them; how long the quiet lasts before it drains,
 *  and how long it stays drained. */
export const HAUNT = { bed: -37, drained: -64, gap: [16, 46], voices: 75, first: [8, 25], full: [18, 70], empty: [2.5, 8] } as const;
export type Oddity = 'thud' | 'slide' | 'creak' | 'step' | 'gasp' | 'voices' | 'hum' | 'laugh';
/** `voice`: one of the rare ones; `sudden`: close by (not with the scares off). */
export const ODDITIES: Record<Oddity, { weight: number; voice?: true; sudden?: true }> = {
  thud: { weight: 3 }, slide: { weight: 3 }, creak: { weight: 3, sudden: true }, step: { weight: 2, sudden: true },
  gasp: { weight: 1, voice: true, sudden: true }, voices: { weight: 2, voice: true }, hum: { weight: 2, voice: true }, laugh: { weight: 1, voice: true, sudden: true },
};
/** What may come next: never the same twice, the voices far apart. */
export function choose(last: Oddity | undefined, voiceSince: number, noScares: boolean, may: (kind: Oddity) => boolean, roll = Math.random()): Oddity | undefined {
  const all = (Object.keys(ODDITIES) as Oddity[]).filter((k) => k !== last && !(ODDITIES[k].voice && voiceSince < HAUNT.voices) && !(noScares && ODDITIES[k].sudden) && may(k));
  let at = roll * all.reduce((sum, k) => sum + ODDITIES[k].weight, 0);
  return all.find((k) => (at -= ODDITIES[k].weight) < 0) ?? all.at(-1);
}

const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);
const middle = (id: RoomId): Point => { const a = rooms.find((r) => r.id === id)!.areas[0]; return { x: a.x + a.w / 2, z: a.z + a.d / 2 }; };
/** `turn` from where they look (radians, left is plus), `far` metres. */
const round = (eye: Point & { yaw: number }, turn: number, far: number): Point => ({ x: eye.x - Math.sin(eye.yaw + turn) * far, z: eye.z - Math.cos(eye.yaw + turn) * far });

export function createHaunt() {
  const bed = createBed();
  let on = false, next = 0, voiced = -Infinity, last: Oddity | undefined, drain = 0, back = 0, hit = -Infinity, waits: (() => void)[] = [];
  /** What stops the last few sounds: some are seconds long. */
  let sounding: (() => void)[] = [];
  const sing = (...what: Parameters<typeof foley>) => { sounding = [...sounding.slice(-5), foley(...what)]; };
  let hum: { stop: () => void; room: RoomId } | undefined;
  const later = (seconds: number, act: () => void) => { const timer = setTimeout(act, seconds * 1000); waits.push(() => clearTimeout(timer)); };
  function quiet() { for (const cancel of waits) cancel(); waits = []; for (const stop of sounding) stop(); sounding = []; hum?.stop(); hum = undefined; }
  function rest() { if (!on) return; on = false; quiet(); bed.set(-Infinity, 1.2); }
  const at = (p: Point, air?: Air): Spot => ({ x: p.x, z: p.z, ...(air ? { air } : {}) });

  function happen(kind: Oddity, state: Snapshot, eye: Point & { yaw: number }) {
    const side = Math.random() < .5 ? -1 : 1, behind = round(eye, Math.PI + side * Math.random() * .7, 1.5), away = round(eye, Math.random() * Math.PI * 2, 6);
    if (kind === 'thud') sing('thud', -34, at(away, { top: 700, wet: -4, echo: 'hall' }));
    else if (kind === 'slide') sing('slide', -33, at(away, { top: 850, wet: -4, echo: 'hall' }));
    else if (kind === 'creak') sing('creak', -29, at(behind));
    else if (kind === 'step') { sing('creak', -30, at(behind)); later(1.3 + Math.random() * .8, () => sing('bare', -31, at(behind))); }
    else if (kind === 'gasp') sing('gasp', -34, at(round(eye, side * 1.9, 1.2), { top: 3000, wet: -8, echo: 'room' }));
    else if (kind === 'laugh') sing('halfLaugh', -29, at(behind, { top: 3800, wet: -12, echo: 'room' }));
    else if (kind === 'voices') {
      const wall: Air = { top: 780, wet: -3, echo: 'hall' }, more = round(eye, Math.random() * Math.PI * 2, 5);
      sing('voices', -40, at(more, wall), .97 + Math.random() * .06);
      later(.9, () => sing('voices', -42, at({ x: more.x + .8, z: more.z + .5 }, { ...wall, top: 700 })));
    } else {
      const room = bathroom(state, eye)!;
      hum = { room, stop: foley('hum', -34, at(middle(room), { top: 1500, wet: 0, echo: 'bathroom' })) };
      // It breaks off as they come in, and sometimes for no reason.
      const mine = hum;
      later(Math.random() < .5 ? 1.2 + Math.random() * 1.6 : 5, () => { mine.stop(); if (hum === mine) hum = undefined; });
    }
  }
  /** The nearest bathroom with nobody in it. */
  function bathroom(state: Snapshot, eye: Point): RoomId | undefined {
    const near = (id: RoomId) => { const p = middle(id); return Math.hypot(p.x - eye.x, p.z - eye.z); };
    return (['bath', 'bath2'] as const).filter((id) => near(id) < 8 && !(state.sebi && !state.sebi.away && roomAt(state.sebi) === id) && !state.players.some((p) => !p.ghost && roomAt(p) === id && !inRed(p) && !onStairs(p)))
      .sort((a, b) => near(a) - near(b))[0];
  }

  return {
    /** Every frame. `alive`: this player sees and hears the flat (no ghost, no film). `busy`: he has them, is after them, or stands before
     *  their hiding place: then nothing of this comes; the quiet itself does not change, it would tell of him (M-141). */
    frame(now: number, state: Snapshot, eye: Point & { yaw: number }, alive: boolean, busy: boolean) {
      if (state.act !== 3 || state.phase !== 'playing' || state.paused || !alive) { rest(); return; }
      const s = now / 1000;
      if (!on) { on = true; next = s + between(HAUNT.first); drain = s + between(HAUNT.full); back = 0; bed.set(HAUNT.bed, 4); }
      // The quiet itself drains now and then, mostly for nothing.
      if (s >= drain) { back = s + between(HAUNT.empty); drain = back + between(HAUNT.full); }
      const after = s - hit;
      bed.set(after < 3.5 || s < back ? HAUNT.drained : HAUNT.bed, after < .5 ? .15 : s < back ? 2.5 : 3.5);
      if (hum && roomAt(eye) === hum.room) { hum.stop(); hum = undefined; }
      if (s < next) return;
      next = s + between(HAUNT.gap);
      if (busy) return;
      const kind = choose(last, s - voiced, !!state.noScares, (k) => k !== 'hum' || !onStairs(eye) && !!bathroom(state, eye));
      if (!kind) return;
      last = kind;
      if (ODDITIES[kind].voice) voiced = s;
      happen(kind, state, eye);
    },
    /** No connection, a ghost, a film: all of it stops. */
    rest,
    /** A scare has just hit this page: nothing is left of the quiet, and then their heart, for as long as `heart`. */
    struck(now: number, heart: () => boolean) {
      hit = now / 1000;
      if (on) for (let i = 0; i < 5; i++) later(2 + i * .95, () => { if (heart()) play('heartbeat', .75 * .7 ** i); });
    },
    /** M-201: the quiet drains now, as it does now and then. */
    drains(now: number) { back = now / 1000 + 7; drain = back + between(HAUNT.full); },
    /** A foot of cloth stopped dead behind them. */
    chuckle(spot: Point) { sing('chuckle', -27, at(spot)); },
    dispose() { quiet(); on = false; bed.dispose(); },
  };
}
