// M-033 B: a phone's side of the scare director (server/scares.ts): the hits. M-116: a build-up neither shows nor sounds: nothing tells
// that one is coming. The hits: Sebi in the mirror, his face while he has you by the ear, what waits outside a hiding place. All of it is this phone's own:
// a picture and a sound for under a second, no flash, and nothing in the game changes. He is the world's second Sebi (shared/sebi/
// double.ts), drawn with the flat, so there is nothing to load or to compile here.
import { MathUtils, type PerspectiveCamera } from 'three';
import { SCARES } from '../shared/constants.ts';
import { doors, FRONT_OPEN, type Point } from '../shared/level/apartment.ts';
import type { NookKind } from '../shared/level/hiding.ts';
import { facing, MIRRORS, type Mirror } from '../shared/level/mirrors.ts';
import { clearLine } from '../shared/level/plush.ts';
import { blocked } from '../shared/level/motion.ts';
import { CLOSING } from '../shared/cues.ts';
import { roundNow } from '../shared/pause.ts';
import type { Omen, ScareVariant } from '../shared/protocol.ts';
import type { Double } from '../shared/sebi/double.ts';
import { play as sound } from '../shared/sound.ts';

/** Seconds. `grab`: his face, then the blood; `ghost`: the blood closes in for `close`, then the face, then the ghost screen. */
export const HIT = { mirror: .9, grab: .35, close: CLOSING, ghost: .55, face: .75, eye: .75, hand: .6 } as const;

/** M-211, seconds: his eye at the crack, then the leaves are torn off. */
const RIP = .2;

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

/** M-211 (Xer, 31 Dec: "nu sunt destul de tari"): as the files stand, -4.2 dBFS; still under Adiță's. */
const HIT_LOUD = 1;
export function createOmens(root: HTMLElement, world: World, camera: PerspectiveCamera, blood: Blood, gloom: { scare(now: number, hit?: () => void): void }, struck: (now: number) => void = () => {}, drains: (now: number) => void = () => {}) {
  const sheet = document.createElement('div');
  sheet.id = 'omen';
  sheet.setAttribute('aria-hidden', 'true');
  sheet.innerHTML = '<i class="narrow"></i>';
  root.querySelector('.vignette')!.after(sheet);
  let n = -1, muted = false, since = 0;
  let hit: { variant: ScareVariant; at: number; seconds: number; mirror?: Mirror; roll: number; side: number } | undefined;
  let blink = 0, holding = 0, steps: { at: number; volume: number }[] = [], eye: Point & { yaw: number } = { x: 0, z: 0, yaw: 0 }, closed: readonly string[] = [], calm = false;
  /** `far` metres behind the player. */
  const behind = (far: number) => ({ x: eye.x + Math.sin(eye.yaw) * far, z: eye.z + Math.cos(eye.yaw) * far });
  /** Every cue goes, in its own time. */
  function calmDown() {
    steps = [];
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
    // M-081: on the walk to Baia 2 there is only sound.
    if (omen.variant === 'walk') {
      gloom.scare(now, calm ? undefined : () => loud('walk'));
      return;
    }
    const variant = omen.variant as ScareVariant, him = world.double(omen.scare === 'mirror' ? 'mirror' : 'seen');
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
      struck(now);
      sound('mirrorHit', HIT_LOUD);
      navigator.vibrate?.(60);
      return;
    }
    if (him && (at > now)) him.root.visible = false;
    him?.pose(variant === 'hand' ? 'reach' : 'face', { mouth: variant === 'eye' ? 0 : 1 });
    if (variant !== 'ghost') loud(variant);
  }
  let said = false, slammed = false;
  const loud = (variant: ScareVariant) => {
    struck(roundNow());
    sound(variant === 'eye' || variant === 'face' || variant === 'hand' ? 'scareHit' : 'mirrorHit', HIT_LOUD);
    navigator.vibrate?.(variant === 'hand' ? 140 : 90);
  };
  return {
    /** The server says so, for this phone. */
    tell(omen: Omen) {
      const now = roundNow();
      // M-211: a friend's: heard in the same moment, a little under theirs.
      if (omen.step === 'near') { struck(now); sound(omen.scare === 'tv' ? 'lensHit' : omen.scare === 'hiding' ? 'scareHit' : 'mirrorHit', HIT_LOUD * .7); navigator.vibrate?.(60); return; }
      if (omen.step === 'build') {
        gone(now);
        calmDown();
        n = omen.n;
        said = false;
        return;
      }
      if (omen.n !== n) return;
      if (omen.step === 'hush') { drains(now); return; }
      if (omen.step === 'hit') { calmDown(); if (omen.scare === 'caught' && omen.variant !== 'ghost') { muted = true; since = now; sheet.classList.add('narrowed'); } scare(omen, now); return; }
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
    /** M-211: the leaves are off: nothing between his face and theirs. */
    get torn() { return hit?.variant === 'eye' && (roundNow() - hit.at) / 1000 >= RIP; },
    /** The blood of this catch comes after the face: `tell` has set its time. */
    get bloody() { return !!hit && (hit.variant === 'grab' || hit.variant === 'ghost'); },
    /** Every frame, after the camera and before the picture. */
    frame(now: number, me: Point & { yaw: number }, state: { closed: readonly string[]; calm?: boolean }, held: boolean, hidden: boolean, nook?: NookKind) {
      eye = me;
      closed = state.closed;
      calm = !!state.calm;
      // (The snapshot that says he has them comes right after.)
      if (muted && !held && !hit && now - since > 700) calmDown();
      for (const step of steps.splice(0).filter((s) => { if (s.at > now) return true; sound('footstep', s.volume, behind(1.5)); return false; })) steps.push(step);
      // He goes as the torch blinks, once.
      world.setDim(now - blink < 110 && !calm ? .05 : 1);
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
      else if (hit.variant === 'eye' && t >= RIP) {
        // Both eyes, nearer and nearer, and the mouth comes open.
        const k = Math.min(1, (t - RIP) / .4), in_ = 1 - (1 - Math.min(1, (t - RIP) / .09)) ** 3;
        him.pose('face', { mouth: k });
        him.before(camera, 'face', MathUtils.lerp(.34, .155, in_) - .025 * k, .012 * hit.side + shake(97), .01 + shake(71), hit.roll, .5);
      } else if (hit.variant === 'eye') him.before(camera, 'face', .17, hit.side * .032 + shake(29) * .3, -.005, hit.roll * .5, past);
      else if (hit.variant === 'hand') {
        him.before(camera, 'hand', MathUtils.lerp(.7, .24, land), .02 * hit.side, .03, 0, past);
        // The door bangs to under it.
        slammed = t > .14 && t < .46;
      } else him.before(camera, 'face', MathUtils.lerp(.4, .19, land), shake(97), shake(71), hit.roll, .5);
    },
    /** Another round, no connection, a ghost: nothing of it stays. */
    clear() { gone(0); calmDown(); blink = holding = 0; world.setDim(1); },
    dispose() { this.clear(); sheet.remove(); },
  };
}
