// M-033 B: a phone's side of the scare director (server/scares.ts): the build-up's cues (they end the same whether it hits or not), and
// the hits: Sebi in the mirror, his face while he has you by the ear, what waits outside a hiding place. All of it is this phone's own:
// a picture and a sound for under a second, no flash, and nothing in the game changes. He is the world's second Sebi (shared/sebi/
// double.ts), drawn with the flat, so there is nothing to load or to compile here.
import { MathUtils, type PerspectiveCamera } from 'three';
import { SCARES } from '../shared/constants.ts';
import { doors, FRONT_OPEN, type Point } from '../shared/level/apartment.ts';
import type { NookKind } from '../shared/level/hiding.ts';
import { facing, MIRRORS, type Mirror } from '../shared/level/mirrors.ts';
import { clearLine } from '../shared/level/plush.ts';
import { blocked } from '../shared/level/motion.ts';
import { roundNow, roundTimeout } from '../shared/pause.ts';
import type { Omen, OmenCue, ScareVariant } from '../shared/protocol.ts';
import type { Double } from '../shared/sebi/double.ts';
import { duck, play as sound } from '../shared/sound.ts';
import { beside, GLOOM } from './darksound.ts';

/** Seconds. `grab`: his face, then the blood; `ghost`: the blood closes in for `close`, then the face, then the ghost screen. */
export const HIT = { mirror: .9, grab: .35, close: .8, ghost: .55, face: .6, eye: .75, hand: .6 } as const;
/** M-081: on the walk to Baia 2 there is only sound: his breath at the ear, and the hit so long after. */
const BREATH = 1.2;
/** The room goes quiet: what is left of every sound; the torch, dimmed. */
const QUIET = .28, DIM = .42;

interface World {
  setDim(level: number): void;
  double(where?: 'mirror' | 'seen'): Double | undefined;
}
interface Blood { hit(now: number, calm: boolean): void; close(now: number, calm: boolean): void }

/** Where the glass shows something at `at` to this eye: metres from its middle, along the wall (it shows it within `half`). */
export function through(eye: Point, mirror: Mirror, at: Point) {
  const { way } = mirror, across = { x: -way.z, z: way.x };
  const of = (p: Point) => ({ out: (p.x - mirror.x) * way.x + (p.z - mirror.z) * way.z, side: (p.x - mirror.x) * across.x + (p.z - mirror.z) * across.z });
  const a = of(eye), b = of(at);
  // A straight line from the eye to it, folded at the glass.
  return a.side + (b.side - a.side) * a.out / Math.max(.01, a.out + b.out);
}
/** Where he stands behind a player who looks into `mirror`: in a doorway the glass shows, if there is one, else at their back; always
 *  beside their own reflection. */
export function reflected(eye: Point & { yaw: number }, mirror: Mirror, variant: ScareVariant, closed: readonly string[]): Point & { yaw: number } {
  const { way } = mirror, across = { x: -way.z, z: way.x };
  const mine = through(eye, mirror, eye), shows = (at: Point, body: number) => { const cross = through(eye, mirror, at); return Math.abs(cross) < mirror.half * .92 && Math.abs(cross - mine) > body; };
  if (variant === 'doorway') {
    const seen = doors.flatMap(({ id, box }) => {
      const at = { x: box.x + box.w / 2, z: box.z + box.d / 2 }, far = Math.hypot(at.x - eye.x, at.z - eye.z), out = (at.x - eye.x) * way.x + (at.z - eye.z) * way.z;
      return !closed.includes(id) && out > .8 && far < 7 && shows(at, .08) && clearLine(eye, at, [...closed, FRONT_OPEN].filter((d) => d !== id)) ? [{ at, far }] : [];
    }).sort((a, b) => a.far - b.far)[0];
    if (seen) return { ...seen.at, yaw: Math.atan2(-(eye.x - seen.at.x), -(eye.z - seen.at.z)) };
  }
  // On the floor if there is room, else half in a piece of furniture (behind them: the glass shows him from the chest up).
  const spots = (variant === 'doorway' ? [1.3, 1, .7, .5, .35, .2, .1] : [.75, .55, .4, .3, .2, .1]).flatMap((back) => [.45, -.45, .6, -.6, .33, -.33].map((aside) => ({ x: eye.x + way.x * back + across.x * aside, z: eye.z + way.z * back + across.z * aside })))
    .filter((p) => clearLine(eye, p, closed) && shows(p, .1));
  const at = spots.find((p) => !blocked(p, closed as string[])) ?? spots[0] ?? { x: eye.x + way.x * .7, z: eye.z + way.z * .7 };
  return { ...at, yaw: Math.atan2(way.x, way.z) };
}

export function createOmens(root: HTMLElement, world: World, camera: PerspectiveCamera, blood: Blood, dark: { readonly on: boolean; readonly waking: boolean }) {
  const sheet = document.createElement('div');
  sheet.id = 'omen';
  sheet.setAttribute('aria-hidden', 'true');
  sheet.innerHTML = '<i class="narrow"></i>';
  root.querySelector('.vignette')!.after(sheet);
  let n = -1, cues: { kind: OmenCue; at: number }[] = [], dim = 1, dimTo = 1, quiet = false, muted = false, since = 0, last = 0;
  let hit: { variant: ScareVariant; at: number; seconds: number; mirror?: Mirror; roll: number; side: number } | undefined;
  let blink = 0, holding = 0, steps: { at: number; volume: number }[] = [], eye: Point & { yaw: number } = { x: 0, z: 0, yaw: 0 }, closed: readonly string[] = [], calm = false;
  /** `far` metres behind the player. */
  const behind = (far: number) => ({ x: eye.x + Math.sin(eye.yaw) * far, z: eye.z + Math.cos(eye.yaw) * far });
  const hush = (on: boolean, seconds: number) => { if (on !== quiet) { quiet = on; duck(on ? QUIET : 1, seconds); } };
  /** Every cue goes, in its own time. */
  function calmDown() {
    cues = [];
    steps = [];
    dimTo = 1;
    hush(false, 1.4);
    muted = false;
    sheet.classList.remove('narrowed');
  }
  function gone(now: number) {
    if (!hit) return;
    if (hit.mirror) blink = now;
    hit = undefined;
    slammed = false;
    world.double();
    sheet.className = sheet.classList.contains('narrowed') ? 'narrowed' : '';
    root.classList.remove('omen-on');
  }
  function scare(omen: Omen, now: number) {
    if (omen.variant === 'walk') {
      hush(false, .05);
      sound('omenBreath', .9 * GLOOM.louder, beside(eye, -.6));
      if (!calm) roundTimeout(() => { if (dark.on && !dark.waking) loud('walk'); }, BREATH * 1000);
      return;
    }
    const variant = omen.variant as ScareVariant, him = world.double(omen.scare === 'mirror' ? 'mirror' : 'seen');
    hush(false, .05);
    // No model on this phone: the sound alone, never a capsule.
    const seconds = variant === 'grab' ? HIT.grab : variant === 'ghost' ? HIT.ghost : variant === 'face' ? HIT.face : variant === 'eye' ? HIT.eye : variant === 'hand' ? HIT.hand : HIT.mirror;
    const at = variant === 'ghost' ? now + HIT.close * 1000 : now, side = Math.random() < .5 ? -1 : 1;
    if (variant === 'grab') blood.hit(now + HIT.grab * 1000, calm);
    if (variant === 'ghost') { blood.close(now, calm); holding = at + HIT.ghost * 1000; }
    hit = { variant, at, seconds, roll: side * (.08 + Math.random() * .1), side };
    if (omen.scare === 'mirror') {
      hit.mirror = MIRRORS.find((m) => m.room === omen.room);
      if (!hit.mirror) { gone(now); return; }
      const place = reflected(eye, hit.mirror, variant, closed);
      him?.pose('stand');
      him?.stand(place.x, 0, place.z, place.yaw, variant === 'doorway' ? 1.04 : 1);
      dimTo = 1;
      sound('omenHit', .8, behind(.6));
      navigator.vibrate?.(60);
      return;
    }
    if (him && (at > now)) him.root.visible = false;
    him?.pose(variant === 'hand' ? 'reach' : 'face', { mouth: variant === 'eye' ? 0 : 1 });
    if (variant !== 'ghost') loud(variant);
  }
  let said = false, slammed = false;
  const loud = (variant: ScareVariant) => {
    sound(variant === 'hand' ? 'omenSlam' : 'omenHit');
    navigator.vibrate?.(variant === 'hand' ? 140 : 90);
  };
  return {
    /** The server says so, for this phone. */
    tell(omen: Omen) {
      const now = roundNow();
      if (omen.step === 'build') {
        gone(now);
        calmDown();
        n = omen.n;
        said = false;
        if (omen.scare === 'caught') { muted = true; since = now; sheet.classList.add('narrowed'); }
        // His steps go first; then nothing.
        else if (omen.scare === 'hiding') cues = [{ kind: 'quiet', at: now + 2200 }];
        else cues = (omen.cues ?? []).map((kind, i) => ({ kind, at: now + 150 + i * (900 + Math.random() * 1600) }));
        return;
      }
      if (omen.n !== n) return;
      if (omen.step === 'hit') { const narrowed = muted; calmDown(); if (narrowed && omen.variant !== 'ghost') { muted = true; sheet.classList.add('narrowed'); } scare(omen, now); return; }
      // The silent walk goes on until he lets go (`free`).
      if (omen.scare === 'caught' && omen.step === 'fade') return;
      calmDown();
      // They stop, come back once, and really go.
      if (omen.variant === 'back') steps = [.28, .4, .55, .7, .6, .45, .3, .16].map((volume, i) => ({ volume, at: now + 300 + i * 520 + (i > 3 ? 1500 : 0) }));
    },
    /** He says nothing on this phone. */
    get muted() { return muted; },
    /** M-033: they are a ghost, but the face comes first. */
    holds(now: number) { return now < holding; },
    /** M-074: something is at the crack: the head looks straight at it. The hand slams the crack shut. */
    get atCrack() { return !!hit && (hit.variant === 'eye' || hit.variant === 'hand' || hit.variant === 'face'); },
    get slammed() { return slammed; },
    /** The blood of this catch comes after the face: `tell` has set its time. */
    get bloody() { return !!hit && (hit.variant === 'grab' || hit.variant === 'ghost'); },
    /** Every frame, after the camera and before the picture. */
    frame(now: number, me: Point & { yaw: number }, state: { closed: readonly string[]; calm?: boolean }, held: boolean, hidden: boolean, nook?: NookKind) {
      eye = me;
      closed = state.closed;
      calm = !!state.calm;
      const dt = Math.min(.1, Math.max(0, (now - last) / 1000));
      last = now;
      // (The snapshot that says he has them comes right after.)
      if (muted && !held && !hit && now - since > 700) calmDown();
      for (const cue of cues.splice(0).filter((c) => { if (c.at > now) return true; give(c.kind); return false; })) cues.push(cue);
      for (const step of steps.splice(0).filter((s) => { if (s.at > now) return true; sound('footstep', s.volume, behind(1.5)); return false; })) steps.push(step);
      dim += MathUtils.clamp(dimTo - dim, -dt / 1.6, dt / .9);
      // He goes as the torch blinks, once.
      world.setDim(now - blink < 110 && !calm ? .05 : dim);
      if (!hit) return;
      const t = (now - hit.at) / 1000;
      if (t < 0) return;
      if (hit.variant === 'ghost' && !said) { said = true; loud('ghost'); }
      const over = t >= hit.seconds || hit.mirror && !facing(eye, hit.mirror, SCARES.reach + .6, SCARES.cone + .3) || (hit.variant === 'face' || hit.variant === 'eye' || hit.variant === 'hand') && !hidden;
      if (over) { gone(now); return; }
      if (hit.mirror) return;
      root.classList.add('omen-on');
      const him = world.double('seen');
      if (!him) return;
      him.root.visible = true;
      // Outside the real crack: past the leaves' edges, or past the two cloths.
      const past = nook === 'cloth' ? 1.5 : 1.6;
      const shake = (f: number) => Math.sin(now / 1000 * f) * .008, land = 1 - (1 - Math.min(1, t / .11)) ** 3;
      if (hit.variant === 'face') him.before(camera, 'face', .23, .02 * hit.side + shake(91), MathUtils.lerp(.62, .01, land) + shake(73), Math.PI + hit.roll, 1);
      else if (hit.variant === 'eye') him.before(camera, 'face', .17, hit.side * .032 + shake(29) * .3, -.005, hit.roll * .5, past);
      else if (hit.variant === 'hand') {
        him.before(camera, 'hand', MathUtils.lerp(.7, .24, land), .02 * hit.side, .03, 0, past);
        // The door bangs to under it.
        slammed = t > .14 && t < .46;
      } else him.before(camera, 'face', MathUtils.lerp(.4, .19, land), shake(97), shake(71), hit.roll, .5);
    },
    /** Another round, no connection, a ghost: nothing of it stays. */
    clear() { gone(0); calmDown(); blink = holding = 0; dim = dimTo = 1; world.setDim(1); },
    dispose() { this.clear(); sheet.remove(); },
  };
  function give(kind: OmenCue) {
    // What is not ducked with the rest has to come through it.
    const volume = quiet ? 1 / QUIET : 1;
    if (kind === 'quiet') hush(true, 1.2);
    else if (kind === 'dim') dimTo = DIM;
    else if (kind === 'creak') sound('omenCreak', .9 * volume, behind(1.4));
    else if (kind === 'breath') sound('omenBreath', .8 * volume, behind(.35));
    else {
      // The nearest door that is not before them.
      const door = doors.map(({ box }) => ({ x: box.x + box.w / 2, z: box.z + box.d / 2 })).map((at) => ({ ...at, far: Math.hypot(at.x - eye.x, at.z - eye.z) })).filter((d) => d.far > .8).sort((a, b) => a.far - b.far)[0];
      sound('redDoorCreak', .3 * volume, door ?? behind(2));
    }
  }
}
