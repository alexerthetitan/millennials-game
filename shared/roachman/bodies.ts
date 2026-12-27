// M-167: the player and the tall man of cockroaches, worked out by every screen for itself from the snapshot and its clock (in slow motion the
// snapshot itself is slow: shared/slowmo.ts). Their body: filmed clips (shared/roachman/moves); him: man.ts.
import * as THREE from 'three';
import joints from './joints.json' with { type: 'json' };
import { HZ, TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { FILES, poses } from '../real/models.ts';
import { prop } from '../redroom.ts';
import { keepTrying } from '../fetch-model.ts';
import { chest, createMan, lies, newBody, stands, walked, type Doing } from './man.ts';
import { HIM, roachChase, roachEye, shines } from './stage.ts';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Each part: its clip, from which second, how fast, how long the clip is; `way`: its way through the hall (else where they are, and on from there). */
const CLIPS: Record<string, { clip: string; from?: number; rate?: number; after?: number; long: number; way: 'hall' | 'here' | 'none' }> = {
  run: { clip: 'RoachMeet', long: 3.8, way: 'hall' }, stands: { clip: 'RoachMeet', from: 3.09, rate: .17, long: 3.8, way: 'hall' },
  light: { clip: 'RoachLight', from: .15, long: 2.3, way: 'hall' }, through: { clip: 'RoachThrough', from: .15, long: 2.3, way: 'hall' },
  brush: { clip: 'Brush', from: 3.7, long: 8.6, way: 'none' }, out: { clip: 'RoachOut', long: 1.2, way: 'here' }, taken: { clip: 'RoachDown', long: 3, way: 'here' },
};
const OVER = .2, WAY = 30;
/** Seconds into the way he breaks: in the beam, or as they run into him. */
const BREAKS: Record<string, number> = { light: .24, through: .53 }, LONG = 2.15;
/** He is up again, and comes: on the clock that began with the choice. */
const COMES = 2.05, UP = 1.1;
/** Going down they are pulled round and along, clear of the cabinet, the rack and the radiator, the head most of all: [second, radians, metres, metres]. */
const PULLED = [[0, 0, 0, 0], [.4, -.4, .15, 0], [.8, -1.3, .22, -.01], [1.2, -1.83, .18, -.14], [1.7, -1.63, .12, -.26], [2.3, -1.73, -.05, -.24]] as const;
function pulled(t: number) { let i = 0; while (i < PULLED.length - 2 && t > PULLED[i + 1][0]) i++; const a = PULLED[i], b = PULLED[i + 1], k = smooth((t - a[0]) / (b[0] - a[0])); return { turn: a[1] + (b[1] - a[1]) * k, x: a[2] + (b[2] - a[2]) * k, z: a[3] + (b[3] - a[3]) * k }; }
/** The torch is in their hand until the camera has cut to the door (seconds of the part), and burns from here on in LIGHT. */
const TORCH: Record<string, number> = { run: 99, stands: 99, light: .95, through: .8 }, BURNS = .1;
/** The shoe rack stands out into their way: round it. */
const RACK = { z: 8.25, wide: .9, by: .13 };
/** How many he is made of. (Measured: docs/cards/M-167-roachman.md.) */
export const COUNT = { tv: 1700, phone: 750 } as const;

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function between(a: SlapClip, ta: number, b: SlapClip, tb: number, share: number): SlapClip {
  return b.map((track) => {
    const other = a.find((it) => it.bone === track.bone && it.what === track.what);
    if (!other) return track;
    return { bone: track.bone, what: track.what, at: () => {
      const from = [...Array.from(other.at(ta))], to = track.at(tb);
      return track.what === 'position' ? from.map((v, n) => v + (to[n] - v) * share) : qa.fromArray(from).slerp(qb.fromArray(Array.from(to)), share).toArray();
    } };
  });
}
function wayAt(clip: string, t: number) { const w = (joints.way as Record<string, number[]>)[clip], x = clamp(t * WAY, 0, w.length / 2 - 1.001), i = Math.floor(x), k = x - i; return { x: w[i * 2] + (w[i * 2 + 2] - w[i * 2]) * k, z: w[i * 2 + 1] + (w[i * 2 + 3] - w[i * 2 + 1]) * k }; }

export interface RoachScene { victim: Character; caught?: SlapPose; doing: Doing; /** The clock he crawls by. */ t: number; /** How bright he is in this shot. */ shine: number; /** Those on the player: how many of the three strokes have taken theirs off, since when; undefined: none on them. */ skin?: { off: (number | undefined)[] }; /** The torch in their fist: how bright, where they stand, and where it points. */ torch?: { level: number; x: number; z: number; to: THREE.Vector3 } }
type Way = { on: string; way: [string, number, number, number, number, number, number][] };
const LIMB: Record<string, number> = { Left: 0, Neck: 1, Trunk: 2, Right: 2, LeftLeg: 2, RightLeg: 2 };

export function createRoachBodies(clip: (who: Character, name: string) => SlapClip | undefined) {
  const first = newBody(), again = newBody(), down = newBody(), aim = new THREE.Vector3();
  let seen = { tick: -1, now: 0 }, part = '', was: { name: string; t: number } | undefined, last: { name: string; t: number } | undefined, chose = '', w = 0, before = 0, clock = 0, clockWas = 0, near = 0;
  let here = { x: 0, z: 0 }, off = { x: 0, z: 0 }, base = { x: 0, z: 0 };
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): RoachScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && roachChase(state.moment) ? state.moment : undefined;
    if (!it) { part = ''; was = last = undefined; chose = ''; near = 0; return undefined; }
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + clamp((now - seen.now) / TICK_MS), piece = CLIPS[it.part], sec = Math.max(0, (tick - it.at) / HZ);
    if (!piece) return undefined;
    const t = clamp((piece.from ?? 0) + sec * (piece.rate ?? 1), 0, piece.long - .001);
    const spot = (from: { x: number; z: number }) => {
      if (piece.way === 'none') return from;
      const p = wayAt(piece.clip, t); if (piece.way === 'hall') return it.part === 'light' || it.part === 'through' ? { x: p.x + RACK.by * smooth(1 - Math.abs(p.z - RACK.z) / RACK.wide), z: p.z } : p;
      const { turn: a, x, z } = it.part === 'taken' ? pulled(sec) : { turn: 0, x: 0, z: 0 }; return { x: from.x + p.x * Math.cos(a) + p.z * Math.sin(a) + x, z: from.z + p.z * Math.cos(a) - p.x * Math.sin(a) + z };
    };
    if (part !== it.part) {
      const fresh = !part; was = fresh ? undefined : last; part = it.part;
      if (it.part === 'light' || it.part === 'through') chose = it.part; else if (it.part === 'run') chose = ''; else if (it.part !== 'stands') chose ||= 'light';
      if (fresh && piece.way !== 'hall') { here = wayAt(chose === 'through' ? 'RoachThrough' : 'RoachLight', 9); w = LONG + (it.part === 'brush' ? 0 : 2.4); }
      before = it.part === chose ? 0 : w; clockWas = clock;
      // Where they were, over into where this part has them.
      const to = spot(here); off = fresh || piece.way !== 'hall' ? { x: 0, z: 0 } : { x: here.x - to.x, z: here.z - to.z };
      if (piece.way !== 'hall') base = { ...here };
    }
    last = { name: piece.clip, t };
    w = before + sec; clock = clockWas + sec;
    const k = 1 - smooth(sec / .9), p = spot(base); here = { x: p.x + off.x * k, z: p.z + off.z * k };
    const share = was ? smooth(sec / OVER) : 1, you = at(it.who) ?? state.players.find((o) => o.character === it.who), mine = clip(it.who, piece.clip), old = was && share < 1 ? clip(it.who, was.name) : undefined;
    const twist = it.part === 'taken' ? pulled(sec).turn : 0;
    const caught = you && mine && { clip: old ? between(old, was!.t, mine, t, share) : mine, t, weight: 1, x: here.x - you.x, z: here.z - you.z, turn: wrap(Math.PI + twist - you.yaw), whole: true } as SlapPose;
    // Him, first before the door. (His head comes up and he takes his first step only once he stands.)
    const his = Math.max(0, it.part === 'run' ? sec - 2.2 : it.part === 'stands' ? .9 + sec * .2 : 1.3) * .5, one = (h: number) => stands(first, { ...HIM.first, z: HIM.first.z - walked(h), t: h });
    let doing: Doing;
    if (!chose) { one(his); doing = { body: first, gathers: it.part === 'run' ? sec - .05 : 9 }; }
    else {
      one(.62);
      // Then behind them: every miss lets him come nearer.
      near += (it.closer - near) * .06;
      const comes = Math.max(0, w - COMES), hurry = it.part === 'out' ? sec * 1.1 : 0, h = UP + comes + hurry, limit = it.part === 'out' ? 9.75 : here.z - .55;
      const z = Math.min(limit, HIM.again.z + walked(h) - walked(UP) + near * .3 + (it.part === 'taken' ? .5 * smooth(sec / .6) : 0) + (it.part === 'out' ? 2.2 * sec * sec : 0));
      stands(again, { ...HIM.again, z, t: h, reach: it.part === 'taken' || it.part === 'out' ? smooth(sec / .4) : smooth(near - .4) * .8, lean: it.part === 'taken' ? .5 * smooth(sec / .9) : it.part === 'out' ? .25 * smooth(sec / .5) : 0 });
      doing = { body: again, gathers: Infinity, broke: { ago: w - BREAKS[chose], body: first, push: chose === 'through' ? [0, .3, 1.1] : [0, 0, .5] } };
      if (it.part === 'taken') { lies(down, { x: here.x, z: here.z, yaw: twist, t }); doing.onto = { body: down, much: clamp((sec - .25) / 1.5) }; }
      // He comes too late: against the shut door.
      if (it.part === 'out' && sec > 1.35) doing = { body: again, gathers: -1, broke: { ago: sec - 1.35, body: again, push: [0, .2, 1.4], over: true } };
    }
    const lit = it.part === 'light' && sec < TORCH.light ? smooth((sec - BURNS) / .06) : 0, skin = it.part === 'brush' || it.part === 'taken' || it.part === 'out' || !!chose && w > 1.1 ? { off: [0, 1, 2].map((i) => { const mark = it.part === 'brush' ? it.marks?.[i] : undefined; return it.part === 'out' ? sec + .5 : mark?.hit && mark.said !== undefined && tick >= mark.said ? (tick - mark.said) / HZ : undefined; }) } : undefined;
    const torch = sec < (TORCH[it.part] ?? 0) ? { level: lit, x: here.x, z: here.z, to: chest(first, aim) } : undefined; doing.beam = torch;
    return { victim: it.who, caught, doing, t: clock, shine: shines(roachEye(it, tick).key), skin, torch };
  };
}

/** Him, and those on the player. Loads the cockroach the phones have: there are too many for the TV's. */
export function createRoachMan(phone: boolean) {
  const group = new THREE.Group(), shell = phone ? prop({ vertexColors: true }, true, .45) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: 0 }), dark = phone ? prop({ color: '#0a0504' }, true, .3) : new THREE.MeshStandardMaterial({ color: '#070302', roughness: 1 });
  const own = phone ? 1.4 : 1.7;
  let man: ReturnType<typeof createMan> | undefined, asked = false, gone = false, ways: Record<string, Way[]> | undefined;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  return {
    group,
    want() {
      if (asked || typeof document === 'undefined') return; asked = true;
      void keepTrying('roachman', async () => { const [roach, skin] = await Promise.all([fetch(FILES.roach[1]), fetch(new URL('../vermin/ways.json', import.meta.url).href)]); if (!roach.ok || !skin.ok) throw new Error(`${roach.status}`); return [await roach.json(), await skin.json()]; },
        ([file, skin]) => { ways = skin; man = createMan(phone ? COUNT.phone : COUNT.tv, poses('roach', { bones: file.bones, mesh: file.phone }, 'walk'), shell, dark); group.add(man.group); }, () => gone);
    },
    update(it: RoachScene | undefined) { group.visible = !!it; if (it) shell.color.setScalar(own * it.shine); if (it) man?.update(it.doing, it.t); },
    /** After their body stands: those crawling over them. */
    crawl(it: RoachScene | undefined, bones: Readonly<Record<string, THREE.Object3D>> | undefined) {
      if (!man || !it?.skin || !bones) return;
      (ways?.[it.victim] ?? []).forEach((bug, n) => {
        const gone = it.skin!.off[LIMB[bug.on] ?? 2], s = gone === undefined ? it.t : it.t - gone, x = (Math.sin(s * .55 + n * 2.3) * .5 + .5) * (bug.way.length - 1.001), i = Math.floor(x), [p, q] = [bug.way[i], bug.way[i + 1]], bp = bones[p[0]], bq = bones[q[0]];
        if (!bp || !bq) return;
        a.set(p[1], p[2], p[3]).applyMatrix4(bp.matrixWorld); b.set(q[1], q[2], q[3]).applyMatrix4(bq.matrixWorld); ahead.copy(b).sub(a); a.lerp(b, x - i); up.set(p[4], p[5], p[6]).transformDirection(bp.matrixWorld);
        if (Math.cos(s * .55 + n * 2.3) < 0) ahead.negate();
        if (gone !== undefined && gone > 0) { const v = .8 + n % 5 * .25; a.addScaledVector(up, v * gone).setY(a.y + up.y * v * gone + .8 * gone - 4.9 * gone * gone); if (a.y < 0) return; }
        man!.more(a, up, ahead, 2, s);
      });
      man.sent();
    },
    dispose() { gone = true; man?.dispose(); shell.dispose(); dark.dispose(); },
  };
}
