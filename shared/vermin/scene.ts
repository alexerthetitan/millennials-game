// M-129: what every screen sees of the three animal moments (shared/vermin.ts): the rat of the washing machine and the one in the hall,
// the cockroaches on whoever opened the drawer, and what that player's body does. Everything follows from the snapshot and its clock.
import * as THREE from 'three';
import { createActed } from '../characters/acted.ts';
import { HZ, type Character } from '../constants.ts';
import { roomAt, type RoomId } from '../level/apartment.ts';
import { keepTrying } from '../fetch-model.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { poseAt, type Gait, type Real } from '../real/models.ts';
import { prop } from '../redroom.ts';
import ratFace from '../players/alex-rat.json' with { type: 'json' };
import type { SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { preload } from '../sound.ts';
import { CLOSE, closeAt, CUTS, filmShot, flowTick, LANDS, LATE, runAt, SQUAT, VERMIN } from '../vermin.ts';

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a)), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** M-174: Alex, right after the leap (tools/faces). */
const RAT_FACE = createActed(ratFace);
/** M-177: as the close-up ends the filmed man's head comes round in .07 s. It takes its time, and has caught up with the body at the end: seconds of the picture, seconds of the clip. */
const SWING = [[1.03, 1.03], [1.31, 1.13], [1.9, 1.9]] as const;
export function swings(t: number) {
  const i = SWING.findIndex(([at]) => at > t);
  if (i < 1) return t;
  const [a, from] = SWING[i - 1], [b, to] = SWING[i];
  return from + (to - from) * (t - a) / (b - a);
}
const softened = new WeakMap<SlapClip, SlapClip>();
function soft(clip: SlapClip) {
  let it = softened.get(clip);
  if (!it) softened.set(clip, it = clip.map((track) => /^(Neck|Head)$/.test(track.bone) ? { ...track, at: (t: number) => track.at(swings(t)) } : track));
  return it;
}
const DEG = Math.PI / 180, RAT = 1.2, RUNNER = 1.7, ROACH = 1.7;

/** The eyes it jumps at: a place, and which way they look. */
export interface Eyes { x: number; y: number; z: number; yaw: number; pitch: number }
/** `head`: 0 is +z, in degrees. */
interface Beast { /** With the head made for a close look. */ close?: true; size?: number; roll?: number; x: number; y?: number; z: number; head: number; pitch?: number; gait?: Gait; moving: boolean; gone: number; time?: number }
/** The TV's lens as it comes out. */
const LENS: Eyes = (() => { const s = filmShot(CUTS.leap, true), dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z; return { x: s.x, y: s.y, z: s.z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; })();
/** How large it gets before them, and how far off its nose is (metres), before the TV's lens and before a player's eyes: always beyond what each cuts off
 *  (.04 and .01), or one sees into its head; and as far as shows its eyes, nose and open mouth in one picture.
 *  `up`: its nose over the middle of the picture (metres). `down`: how far it is bent down (degrees). `tip`: its nose from its feet's place, at size 1. */
const FACE = { size: 4.6, tv: .135, own: .08, up: .018, down: 0, tip: { y: .0341, z: .114 } } as const;
/** How far it has run, `t` seconds after the machine was opened: its stride. */
const galloped = (t: number) => .07 + (Math.min(t, CUTS.hall) - CUTS.leap) * 1.6;
/** Right before those eyes, its nose to theirs: its feet's place. */
function inFace({ x, y, z, yaw, pitch }: Eyes, t: number, nose: number) {
  const far = nose + .012 * Math.sin(t * 31), tilt = -pitch - FACE.down * DEG, out = Math.cos(pitch) * far - Math.sin(pitch) * FACE.up, over = Math.sin(pitch) * far + Math.cos(pitch) * FACE.up;
  // It is held by its nose, not by its feet: bent, its face stays where it is.
  // (Its gallop carries its head round in a small ring: held against that, or its mouth leaves the picture with every stride.)
  const ring = poseAt('ratface', { moving: true, gone: galloped(t) / FACE.size, time: 0 }, 'run') / 4 * Math.PI, tip = { y: FACE.tip.y + .0045 * Math.sin(ring), z: FACE.tip.z - .0057 * Math.cos(ring) };
  const back = out + (tip.z * Math.cos(tilt) - tip.y * Math.sin(tilt)) * FACE.size, high = (tip.y * Math.cos(tilt) + tip.z * Math.sin(tilt)) * FACE.size;
  return { x: x - Math.sin(yaw) * back, y: y + over - high, z: z - Math.cos(yaw) * back, head: Math.atan2(Math.sin(yaw), Math.cos(yaw)) / DEG, pitch: tilt / DEG };
}
/** Where the washing machine's rat is, `t` seconds after it was opened: out of the drum, into the eyes it jumps at, down and away along the hall.
 *  Without `eyes`: the TV's film, which cuts to the hall as it falls. `aside`: for whoever stands by: a rat as large as it is, straight out at them and down. */
export function filmRat(t: number, eyes?: Eyes | 'aside'): Beast | undefined {
  if (t < CUTS.leap) return undefined;
  if (eyes === 'aside') {
    if (t >= CUTS.hall) return filmRat(t);
    // It meets the film's fall at the cut, at that speed.
    const u = (t - CUTS.leap) / (CUTS.hall - CUTS.leap);
    return { x: mix(6.45, 5.98, u ** .7), y: .35 + .07 * u + .3 * Math.sin(Math.PI * u) * ramp(u, .25, .8), z: 4.1, head: mix(-90, -88, u), pitch: 26 * Math.sin(Math.PI * u) + 4 * u, gait: 'run', moving: true, gone: .02 + .08 * u };
  }
  const to = inFace(eyes ?? LENS, t, eyes ? FACE.own : FACE.tv);
  if (t < CUTS.hall) {
    const u = clamp((t - CUTS.leap) / LANDS), k = u ** 1.25, by = (a: number, m: number, c: number) => mix(mix(a, m, k), mix(m, c, k), k), turn = ramp(k, .15, .9);
    return { x: by(6.45, 6.16, to.x), y: by(.35, .45, to.y), z: by(4.1, 4.103, to.z), head: -90 + wrap((to.head + 90) * DEG) / DEG * turn, pitch: mix(10, to.pitch, turn), roll: u < 1 ? 0 : 7 * Math.sin((t - CUTS.leap - LANDS) * 24), close: true, size: mix(RAT, FACE.size, k * k), gait: 'run', moving: true, gone: galloped(t) };
  }
  const s = t - CUTS.hall, land = eyes ? .34 : .27;
  // Off their face, or out low past the open porthole; down at their feet, under it and straight off along the hall; slower half way.
  if (s < land && eyes) { const u = s / land; return { x: mix(to.x, 5.9, u), y: to.y * (1 - u * u), z: mix(to.z, 4.12, u), head: to.head + wrap((-50 - to.head) * DEG) / DEG * u, pitch: mix(to.pitch, -4, ramp(u, 0, .8)), close: true, size: mix(FACE.size, RAT, ramp(u, 0, .7)), gait: 'run', moving: true, gone: galloped(t) + u * .2 }; }
  if (s < land) { const u = s / land; return { x: mix(5.98, 5.9, u), y: Math.max(0, .42 + .3 * s - 6.9 * s * s), z: mix(4.1, 4.12, u), head: mix(-88, -50, u), pitch: mix(4, -28, u) + 24 * ramp(u, .8, 1), gait: 'run', moving: true, gone: .1 + u * .2 }; }
  const w = (s - land) / 1.95;
  if (w >= 1) return undefined;
  const k = w + .6 * Math.sin(2 * Math.PI * w) / (2 * Math.PI), bend = (a: number, b: number, c: number) => mix(mix(a, b, k), mix(b, c, k), k), way = (a: number, b: number, c: number) => mix(b - a, c - b, k);
  return { x: bend(5.9, 5.8, 5.98), z: bend(4.12, 4.9, 6.9), head: mix(-50, Math.atan2(way(5.9, 5.8, 5.98), way(4.12, 4.9, 6.9)) / DEG, ramp(w, 0, .12)), gait: 'run', moving: true, gone: .3 + 2.8 * k };
}

/** The cockroaches' ways over each body: points on its skin, each in the frame of a bone. (tools/moves/vermin.mjs) */
type Way = { on: string; way: [bone: string, x: number, y: number, z: number, nx: number, ny: number, nz: number][] };
const WAYS = new URL('./ways.json', import.meta.url).href;
/** Seconds since the drawer: when the filmed hands get to each part, the first time; and the stretch of `Brush` that goes round again. */
const REACH: Record<string, [number, number]> = { Left: [2.62, 3.85], Neck: [4.1, 4.95], Trunk: [5.3, 6.1], Right: [6.3, 7.1], RightLeg: [7.4, 8.2], LeftLeg: [7.3, 8.1] };
/** When his feet come down hard in `Brush`: what is still on that leg, below the hands, drops off. */
const STAMP: Record<string, number> = { RightLeg: 8.34, LeftLeg: 8.6 };
/** One that is due waits for a hand to pass over it (metres), but not longer than this (seconds), or on a leg until the next stamp: the hands take them off, not the air. */
const PALM = .11, WAIT = .5;
/** One comes last: with the bar this full it runs from the left hand up to the sleeve (seconds), where the last strokes, after the end, take it: a palm this near, or by itself after so long. */
const LAST = { bar: .75, run: .9, palm: .08, wait: .75 };
/** Seconds after the drawer: the first stroke lands. */
const BRUSHING = REACH.Left[0];
const AGAIN = { from: 2.6, to: 8.6, fade: .4 }, END_FADE = .28;
/** How often that foot has come down, `t` seconds after the drawer. */
const stamps = (limb: string, t: number) => t < STAMP[limb] ? 0 : 1 + Math.floor((t - STAMP[limb]) / (AGAIN.to - AGAIN.from));
interface Bug { way: Way['way']; limb: string; on: number; share: number; speed: number; phase: number; toss: [number, number, number]; spin: number; run: number; due?: number; last?: true; gone?: { t: number; p: THREE.Vector3; n: THREE.Vector3 } }

/** Its fur's own brightness, and what a hall with its lamp off leaves of it: whole, it shone over a black floor. */
const FUR = 1.5, UNLIT = .4;

export type Critters = ReturnType<typeof createCritters>;
export function createCritters(phone: boolean, real: Real) {
  const group = new THREE.Group(), fur = prop({ vertexColors: true }, phone, .4), skin = prop({ vertexColors: true }, phone, .55);
  fur.color.multiplyScalar(FUR);
  skin.color.multiplyScalar(1.25);
  group.name = 'vermin';
  const gaits = { walk: real.animal('rat', 'walk'), run: real.animal('rat', 'run') }, faces = real.animal('ratface', 'run'), rat = new THREE.Mesh(gaits.walk[0], fur);
  const dark = new THREE.RingGeometry(0, 1, 18, 4).rotateX(-Math.PI / 2), shades = new Float32Array(dark.getAttribute('position').count * 4);
  for (let i = 0; i < shades.length / 4; i++) shades[i * 4 + 3] = .6 * Math.max(0, 1 - Math.hypot(dark.getAttribute('position').getX(i), dark.getAttribute('position').getZ(i)));
  dark.setAttribute('color', new THREE.BufferAttribute(shades, 4));
  const under = new THREE.Mesh(dark, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  under.scale.set(.09, 1, .16);
  group.add(rat, under);
  // One mesh for each pose, as many copies as there are cockroaches in it.
  const steps = real.animal('roach').map((geometry) => { const mesh = new THREE.InstancedMesh(geometry, skin, 48); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; group.add(mesh); return mesh; });
  rat.frustumCulled = under.frustumCulled = false;
  let ways: Record<string, Way[]> | undefined, asked = false, gone = false;
  let bugs: Bug[] = [], brush: { who: Character; since: number; ended?: number; /** How far their body is turned from where they look, not wrapped: looking round past half a turn must not swing it round. */ off?: number } | undefined, room: RoomId | undefined, bugRoom: RoomId | undefined, film = false;
  const matrix = new THREE.Matrix4(), right = new THREE.Vector3(), tall = new THREE.Vector3(), ahead = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), na = new THREE.Vector3(), nb = new THREE.Vector3();

  function stand(it: Beast | undefined, size = it?.size ?? RAT, lit = 1) {
    fur.color.setScalar(FUR * lit);
    rat.visible = under.visible = !!it;
    room = it && roomAt(it);
    if (!it) return;
    const step = poseAt('rat', { moving: it.moving, gone: it.gone / size, time: it.time ?? 0 }, it.gait ?? 'walk'), face = it.close && faces[step];
    // (Until its file is there: the one that runs about, not a lump.)
    rat.geometry = face && face.getAttribute('position').count > 1000 ? face : gaits[it.gait ?? 'walk'][step];
    rat.rotation.set(-(it.pitch ?? 0) * DEG, it.head * DEG, (it.roll ?? 0) * DEG, 'YXZ');
    rat.scale.setScalar(size);
    under.scale.set(.09 * size / RAT, 1, .16 * size / RAT);
    rat.position.set(it.x, it.y ?? 0, it.z);
    under.position.set(it.x, .006, it.z);
    under.rotation.y = it.head * DEG;
    under.visible = (it.y ?? 0) < .3;
  }
  /** One cockroach at `at`, its back along `up`, on its way along `ahead`. */
  function add(step: { moving: boolean; gone: number; time: number }) {
    const mesh = steps[poseAt('roach', step)];
    if (!mesh || mesh.count >= 48) return;
    tall.copy(up).normalize();
    ahead.addScaledVector(tall, -ahead.dot(tall));
    if (ahead.lengthSq() < 1e-8) ahead.set(1, 0, 0);
    ahead.normalize();
    right.crossVectors(tall, ahead);
    mesh.setMatrixAt(mesh.count++, matrix.makeBasis(right.multiplyScalar(ROACH), tall.multiplyScalar(ROACH), ahead.multiplyScalar(ROACH)).setPosition(at));
  }
  function hatch(who: Character) {
    let seed = 11;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, total: Record<string, number> = {}, n: Record<string, number> = {};
    const all = ways?.[who] ?? [];
    for (const { on } of all) total[on] = (total[on] ?? 0) + 1;
    bugs = all.map(({ on, way }) => {
      const k = n[on] = (n[on] ?? 0) + 1, [from, to] = REACH[on], when = mix(from, to, (k - .5) / total[on]);
      return { way, limb: on, on: .75 + (/Leg/.test(on) ? .5 : /Trunk|Neck/.test(on) ? .9 : .1) + random() * .75, share: clamp((when - 2.7) / 6.6, .02, .98), speed: .07 + random() * .06, phase: random() * 9,
        toss: [(random() - .5) * 1.7, .5 + random() * 1.1, (random() - .5) * 1.7], spin: (random() - .5) * 30, run: random() * Math.PI * 2 };
    });
    const top = highest(all);
    if (top) bugs.push({ way: top.way, limb: 'Left', on: Infinity, share: 1, speed: 0, phase: 3, toss: [.5, 1, .7], spin: 14, run: 1, last: true });
  }
  /** Of those on the left arm, the one that gets highest: its way for the last one. */
  const highest = (all: Way[]) => { const high = (w: Way) => { const [bone, , y] = w.way[w.way.length - 1]; return bone.startsWith('LeftUpperArm') ? y : Infinity; }; return all.filter((w) => w.on === 'Left').sort((p, q) => high(p) - high(q))[0]; };
  /** Where a cockroach is on the body `t` seconds after the drawer: into `at`, `up` and `ahead`. False: that body has no such bone. */
  function crawl(bug: Bug, t: number, bones: Readonly<Record<string, THREE.Object3D>>) {
    const long = bug.way.length - 1, climb = (t - bug.on) / LAST.run, far = bug.last ? Math.min(.97, climb * .97) : clamp((t - bug.on) * 1.1, 0, .45 + bug.phase / 30) + Math.max(0, t - bug.on - .6) * bug.speed * 2.2, back = far % 2 > 1;
    const x = (1 - Math.abs(1 - far % 2)) * long, i = Math.min(long - 1, Math.floor(x)), k = x - i, [p, q] = [bug.way[i], bug.way[i + 1]], bp = bones[p[0]], bq = bones[q[0]];
    if (!bp || !bq) return false;
    a.set(p[1], p[2], p[3]).applyMatrix4(bp.matrixWorld); b.set(q[1], q[2], q[3]).applyMatrix4(bq.matrixWorld);
    na.set(p[4], p[5], p[6]).transformDirection(bp.matrixWorld); nb.set(q[4], q[5], q[6]).transformDirection(bq.matrixWorld);
    at.copy(a).lerp(b, k); up.copy(na).lerp(nb, k).normalize(); ahead.copy(b).sub(a);
    if (back) ahead.negate();
    return far * .5 + .001;
  }

  /** Whether a palm is over the cockroach just worked out (`at`); on an arm only the other hand's counts, its own is always near. */
  function underHand(limb: string, bones: Readonly<Record<string, THREE.Object3D>>, near = PALM) {
    return ['Left', 'Right'].some((side) => { if (side === limb) return false; const wrist = bones[side + 'Hand'], knuckle = bones[side + 'MiddleProximal']; return !!wrist && !!knuckle && a.setFromMatrixPosition(wrist.matrixWorld).lerp(b.setFromMatrixPosition(knuckle.matrixWorld), .8).distanceTo(at) < near; });
  }

  /** This picture's time, in ticks. */
  let flow = 0, filming = false;
  return {
    group,
    /** `now`: milliseconds of the round's clock. The rat, for this picture. `cuts`: this page shows the film (the TV); `eyes`: this page's own, if it is them it jumps at. */
    update(state: Snapshot, now: number, cuts = false, eyes?: Eyes) {
      const it = state.vermin;
      flow = flowTick(state.tick, now);
      if (it?.film && !film) preload('clothesDrop', 'cupboardOpen', 'laundry', 'ratLeap', 'ratSting', 'ratPatter', 'footstep', 'dropThud');
      film = !!it?.film;
      filming = cuts;
      // (Large only before a lens or the eyes it jumps at: from beside it was as big as a dog.)
      if (it?.film) stand(filmRat((flow - it.film.since) / HZ, cuts ? undefined : eyes ?? 'aside'));
      else if (it?.run) {
        const place = runAt((flow - it.run.since) / HZ, state.players.filter((p) => !p.ghost && !p.hidden));
        stand(place && { x: place.x, z: place.z, head: place.yaw / DEG, gait: place.moving ? 'run' : 'walk', moving: place.moving, gone: place.gone, time: now / 1000 }, RUNNER, state.dark.includes('hall') ? UNLIT : 1);
      } else stand(undefined);
      if (!ways && !asked && typeof document !== 'undefined' && typeof Image !== 'undefined') {
        asked = true;
        void keepTrying('cockroach ways', async () => { const response = await fetch(WAYS); if (!response.ok) throw new Error(`${response.status}`); return await response.json() as Record<string, Way[]>; }, (come) => { ways = come; }, () => gone);
      }
      if (it?.brush && (brush?.who !== it.brush.who || brush.since !== it.brush.since)) { brush = { who: it.brush.who, since: it.brush.since }; hatch(brush.who); }
      if (!it?.brush && brush && (state.tick < brush.since || state.tick - brush.since > VERMIN.climbTicks + 20 * HZ)) brush = undefined;
      if (it?.brush?.end && brush && brush.ended === undefined) brush.ended = (it.brush.end.tick - brush.since) / HZ;
    },
    /** The bodies' poses: who opens the washing machine, who brushes. `at`: where they are drawn. */
    pose(state: Snapshot, clip: (who: Character, name: string) => SlapClip | undefined, at: (who: Character) => Intent | undefined): { who: Character; pose: SlapPose } | undefined {
      const it = state.vermin;
      if (it?.film) {
        const { who } = it.film, t = (flow - it.film.since) / HZ, you = at(who);
        // For whoever is there it goes on without a cut: bent to it, and up and away from the rat, one clip into the next.
        const parts = filming ? ([['WasherOpen', 0, 0], ['WasherSearch', CUTS.search, 0], ['WasherBack', CUTS.hall, 0]] as const) : ([['WasherOpen', 0, .4], ['WasherSearch', CUTS.search - .3, .3], ['WasherBack', CUTS.leap + .12, .44]] as const);
        let pose: SlapPose | undefined;
        const out = filming ? 1 : 1 - ramp(t, VERMIN.filmTicks / HZ - .5, VERMIN.filmTicks / HZ - .05);
        if (!you) return undefined;
        for (const [name, from, fade] of parts) {
          const own = clip(who, name), weight = (fade ? ramp(t, from, from + fade) : 1) * out;
          if (t < from || !own) continue;
          const top: SlapPose = { clip: filming && name === 'WasherBack' && who === CLOSE.who ? soft(own) : own, t: t - from, weight, x: (SQUAT.x - you.x) * weight, z: (SQUAT.z - you.z) * weight, turn: wrap(SQUAT.yaw - you.yaw) * weight, whole: true, ...filming && closeAt(t, who) ? { face: RAT_FACE.at(t - CUTS.hall).shapes } : {} };
          if (!pose || !fade || t >= from + fade) pose = top; else pose = { ...pose, over: { ...top, weight: weight / (out || 1) } };
        }
        return pose && { who, pose };
      }
      if (!it?.brush || !brush) return undefined;
      const { who } = it.brush, own = clip(who, 'Brush'), last = clip(who, 'BrushEnd'), t = (flow - brush.since) / HZ;
      if (!own) return undefined;
      const you = at(who), ended = brush.ended === undefined ? -1 : t - brush.ended;
      if (you) brush.off = (brush.off ?? 0) + wrap(it.brush.faces - you.yaw - (brush.off ?? 0));
      const turn = you ? brush.off! * ramp(t, VERMIN.turnFrom, VERMIN.turnTo) * (1 - ramp(ended, VERMIN.returnFrom, VERMIN.returnTo)) : 0;
      const lay = (clip: SlapClip, t: number, weight: number, over?: SlapPose): SlapPose => ({ clip, t, weight, x: 0, z: 0, turn, whole: true, ...over ? { over } : {} });
      const twice = it.brush.twice;
      const round = (now: number): SlapPose => {
        // Two steps back: the first one's end runs on under the second's start.
        const again = twice ? now - VERMIN.againTo : -1, t = again < 0 ? now : now - LATE;
        if (again >= 0 && again < VERMIN.againFade) return lay(own, now, 1, lay(own, t, smooth(again / VERMIN.againFade)));
        if (t < AGAIN.to) return lay(own, t, smooth(t / .2));
        const long = AGAIN.to - AGAIN.from, u = (t - AGAIN.to) % long, k = smooth(u / AGAIN.fade);
        return k < 1 ? lay(own, AGAIN.to + u, 1, lay(own, AGAIN.from + u, k)) : lay(own, AGAIN.from + u, 1);
      };
      if (brush.ended === undefined || !last) return { who, pose: round(t) };
      const s = t - brush.ended, out = 1 - smooth((s - 1.75) / .45);
      if (s >= END_FADE) return { who, pose: lay(last, s, out) };
      // The end may come in the middle of another fade: over that one too.
      const now = round(t), end = lay(last, s, smooth(s / END_FADE));
      return { who, pose: { ...now, over: now.over ? { ...now.over, over: end } : end } };
    },
    /** After the bodies are posed: the cockroaches on this one (its bones). Without `bones`: that body is not in this picture. */
    crawlOver(state: Snapshot, bones: Readonly<Record<string, THREE.Object3D>> | undefined) {
      for (const mesh of steps) mesh.count = 0;
      const it = state.vermin?.brush, you = it && state.players.find((p) => p.character === it.who);
      bugRoom = you && roomAt(you);
      if (it && brush && you && bones) {
        if (!bugs.length && ways) hatch(brush.who);
        const t = (flow - brush.since) / HZ, late = it.twice ? LATE : 0;
        for (const bug of bugs) {
          if (bug.last && bug.on === Infinity && (it.bar >= LAST.bar || it.end)) bug.on = it.end ? t - LAST.run : t;
          if (t < bug.on) continue;
          // Tapped off as the bar fills, or at the end by themselves.
          if (bug.last) { if (!bug.gone && brush.ended !== undefined && crawl(bug, t, bones) !== false && (t - brush.ended > LAST.wait || underHand(bug.limb, bones, LAST.palm))) bug.gone = { t, p: at.clone(), n: up.clone() }; }
          else if (!bug.gone && (it.bar >= bug.share || it.end)) { bug.due ??= Math.max(t, BRUSHING + late); if (crawl(bug, t, bones) !== false && (it.end || (bug.limb in STAMP ? stamps(bug.limb, t - late) > stamps(bug.limb, bug.due - late) : t - bug.due > WAIT) || underHand(bug.limb, bones))) bug.gone = { t: t + (it.end ? bug.share * .5 : 0), p: at.clone(), n: up.clone() }; }
          const off = bug.gone;
          if (!off || t < off.t) { const far = crawl(bug, t, bones); if (far !== false) add({ moving: true, gone: far, time: t + bug.phase }); continue; }
          const s = t - off.t, vx = bug.toss[0] + off.n.x * .9, vz = bug.toss[2] + off.n.z * .9, vy = bug.toss[1], land = (vy + Math.sqrt(vy ** 2 + 19.6 * Math.max(0, off.p.y - .01))) / 9.8, f = Math.min(s, land);
          at.set(off.p.x + vx * f, Math.max(.004, off.p.y + vy * f - 4.9 * f * f), off.p.z + vz * f);
          if (s < land) { up.set(Math.sin(bug.spin * s), Math.cos(bug.spin * s), .3); ahead.set(Math.cos(bug.phase), 0, Math.sin(bug.phase)); add({ moving: true, gone: s * .4, time: s }); continue; }
          const u = Math.max(0, s - land - .25);
          if (u > 2.4) continue;
          const course = bug.run + Math.sin(u * 4 + bug.phase) * .35;
          at.x += Math.cos(bug.run) * .55 * u; at.z += Math.sin(bug.run) * .55 * u;
          up.set(0, 1, 0); ahead.set(Math.cos(course), 0, Math.sin(course));
          add({ moving: u > 0, gone: u * .55, time: s });
        }
      }
      for (const mesh of steps) { mesh.visible = mesh.count > 0; if (mesh.visible) mesh.instanceMatrix.needsUpdate = true; }
    },
    /** A camera of the TV: only what is in its rooms. */
    show(seen: ReadonlySet<RoomId>) {
      rat.visible = !!room && seen.has(room);
      under.visible = rat.visible && rat.position.y < .3;
      for (const mesh of steps) mesh.visible = mesh.count > 0 && !!bugRoom && seen.has(bugRoom);
    },
    get film() { return film; },
    /** world.prepare(): in the picture once, to compile and upload. */
    prepare() { rat.visible = under.visible = true; for (const mesh of steps) { mesh.count = 1; mesh.setMatrixAt(0, matrix.makeTranslation(6, -3, 6)); mesh.visible = true; } },
    dispose() { gone = true; for (const mesh of steps) mesh.dispose(); for (const list of [gaits.walk, gaits.run, faces, steps.map((m) => m.geometry)]) for (const g of list) g.dispose(); dark.dispose(); (under.material as THREE.Material).dispose(); fur.dispose(); skin.dispose(); },
  };
}
