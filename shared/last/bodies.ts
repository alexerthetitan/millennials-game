// M-197: who does what in the finale, worked out by every screen for itself from the snapshot: baked clips (tools/finale/bake.ts), all on the
// part's clock and measured from one place, so that hands meet. The thermostat goes from one pair of hands to the other here.
import * as THREE from 'three';
import { TICK_MS, type Character } from '../constants.ts';
import type { ChaseView } from '../chases.ts';
import type { Catching } from '../players/catching.ts';
import { createClips, fetchClips } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import { HIS_OWN, fridgeOpen, inFridge, lastOne, NECK, rolesOf, secondAt, SPOT, TAKES, THROW, type ClipName } from './scene.ts';
import box from './box.json' with { type: 'json' };

type File = Character | 'sebi' | `sebi_${Character}`;
const FILES: Record<File, string> = {
  sebi: new URL('./moves/sebi.glb', import.meta.url).href,
  alex: new URL('./moves/alex.glb', import.meta.url).href, sebi_alex: new URL('./moves/sebi_alex.glb', import.meta.url).href,
  klax: new URL('./moves/klax.glb', import.meta.url).href, sebi_klax: new URL('./moves/sebi_klax.glb', import.meta.url).href,
  marica: new URL('./moves/marica.glb', import.meta.url).href, sebi_marica: new URL('./moves/sebi_marica.glb', import.meta.url).href,
  rada: new URL('./moves/rada.glb', import.meta.url).href, sebi_rada: new URL('./moves/sebi_rada.glb', import.meta.url).href,
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
type Where = readonly number[];
/** Where the thermostat is in one's hands at a second of the clip. */
function held(name: string, t: number): Where | undefined {
  const way = (box.at as Record<string, number[][]>)[name];
  if (!way) return undefined;
  const at = Math.max(0, Math.min(way.length - 1.001, t * box.fps)), n = Math.floor(at), k = at - n, a = way[n], b = way[n + 1], near = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
  return a.map((v, i) => v + (b[i] * (i > 2 ? near : 1) - v) * k);
}
const LETS = THROW.lets - THROW.from, THERE = THROW.there - THROW.from;
/** From one to the other in an arc; nobody's hands closed on it: on past them, down to the floor, and there it lies. */
function flies(from: Where, to: Where, t: number, missed: boolean): Where {
  const k = (t - LETS) / (THERE - LETS), x = from[0] + (to[0] - from[0]) * k, z = from[2] + (to[2] - from[2]) * k, y = from[1] + (to[1] - from[1]) * k + 1.2 * k * (1 - k), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(k * 5, k * 2, 0));
  if (k <= 1 || !missed) return [x, y, z, ...spin.toArray()];
  const on = Math.min(.45, (k - 1) * .5) , fall = Math.max(.04, to[1] - .3 * (t - THERE) - 4.9 * (t - THERE) ** 2), lies = fall <= .04;
  return [to[0] + (to[0] - from[0]) * on * .5, fall, to[2] + (to[2] - from[2]) * on * .5, ...(lies ? new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, .7)) : spin).toArray()];
}
/** Ticks one clip takes to go over into the next. */
const OVER = 5;
const IN_IT: ReadonlySet<ClipName> = new Set(['Door', 'Arm', 'Choked', 'Bursts', 'Under', 'Found', 'Pull']);
export interface LastScene extends Catching { victim: Character; others: ReadonlyMap<Character, SlapPose>; stat?: { at: Where; turn: Where };
  /** He stands in the hall, or in the kitchen. */ room: 'hall' | 'kitchen' }

export function createLastBodies() {
  const { want, clip } = createClips<File>((file) => fetchClips(FILES[file]), 'no clips for the finale');
  let seen = { tick: -1, now: 0 }; /** What each of them, he and the thermostat were last seen in: in the hall the picture does not cut, so one clip goes over into the next. */
  let was: { name: ClipName; at: number; bodies: Map<Character | 'sebi', SlapPose>; stat?: Where } | undefined, had: typeof was, since = 0;
  return { want(who: Character) { want('sebi'); want(who); want(`sebi_${who}`); }, update(state: Snapshot, now: number, drawn: (who: Character) => Intent | undefined): LastScene | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && lastOne(state.moment) ? state.moment : undefined, { sebi } = state;
    if (!it || !sebi) return undefined;
    // Between two of the server's ticks it goes on.
    if (state.tick !== seen.tick) seen = { tick: state.tick, now };
    const tick = state.tick + (it.waits ? 0 : Math.max(0, Math.min(1, (now - seen.now) / TICK_MS))), t = secondAt(it, tick), missed = it.marks?.[0]?.hit === false;
    const name: ClipName = missed && it.part === 'slip' ? 'Grabbed' : missed && it.part === 'slip2' ? 'GrabbedR' : TAKES[it.part].clip, roles = rolesOf(it), a = roles.find(([role]) => role === 'a')?.[1] ?? it.who;
    const pose = (of: ReturnType<typeof clip>, body: Intent | undefined): SlapPose | undefined => of && body && { clip: of, t, weight: 1, eased: true, x: SPOT.x - body.x, z: SPOT.z - body.z, turn: wrap(Math.PI - body.yaw), whole: true };
    let his = pose(HIS_OWN.has(name) ? clip(`sebi_${a}`, name) : clip('sebi', name), sebi), caught = pose(clip(a, name + '_a'), drawn(a));
    if (!his || !caught) return undefined;
    // (Whom it is thrown to is `f` in every throw; in the first picture the left one is.)
    const others = new Map<Character, SlapPose>(), swaps = name === 'Right';
    for (const [role, who] of roles) if (role !== 'a') { const is = swaps ? role === 'f' ? 'g' : 'f' : role, theirs = pose(clip(who, `${name}_${is}`), drawn(who)); if (theirs) others.set(who, theirs); }
    const catcher = roles.find(([role]) => role === (swaps ? 'g' : 'f'))?.[1], from = held(`${name}_a_${a}`, t), to = catcher && held(`${name}_f_${catcher}`, t);
    let at: Where | undefined = from;
    if (name.startsWith('Back')) { const his_ = held(name + '_s', .93)!; at = t < .55 ? from : t < .93 ? mix(held(`${name}_a_${a}`, .55)!, his_, (t - .55) / .38) : held(name + '_s', t); }
    else if (/^(Left|Right|Over.|Last.)$/.test(name) && to && t >= LETS) at = t < THERE || missed ? flies(held(`${name}_a_${a}`, LETS)!, held(`${name}_f_${catcher}`, THERE)!, t, missed) : to;
    // (On its shelf from there on, behind the shut door or not.)
    if (IN_IT.has(name)) at = [...inFridge(0).at, ...inFridge(0).turn];
    if ((IN_IT.has(name) || name === 'Place' && t > 1.7) && fridgeOpen(it, tick) < .2) at = undefined;
    // (Where a choice is answered is never the same second: who breathes, waves or creeps up on them does it from there on.)
    const bodies = new Map<Character | 'sebi', SlapPose>([['sebi', his], [a, caught], ...others]), one = it.id === 'pass' && !(name.startsWith('Last') && t > .7);
    if (was && was.name !== name) { had = one && tick - was.at < 4 && tick >= was.at ? was : undefined; since = tick; }
    was = one ? { name, at: tick, bodies: new Map(bodies), ...(at ? { stat: at } : {}) } : undefined;
    const k = had ? Math.min(1, (tick - since) / OVER) : 1, w = k * k * (3 - 2 * k);
    if (had && w < 1) {
      const goes = (who: Character | 'sebi', to: SlapPose): SlapPose => { const from = had!.bodies.get(who); return from ? { ...to, clip: from.clip, t: from.t, over: { ...to, x: 0, z: 0, turn: 0, weight: w } } : to; };
      bodies.forEach((to, who) => { if (who === 'sebi') his = goes(who, to); else if (who === a) caught = goes(who, to); else others.set(who, goes(who, to)); });
      if (at && had.stat) { const from = had.stat, same = [3, 4, 5, 6].reduce((sum, i) => sum + from[i] * at![i], 0) < 0 ? -1 : 1, q = at.map((v, i) => from[i] + (v * (i > 2 ? same : 1) - from[i]) * w), long = Math.hypot(...q.slice(3)); at = q.map((v, i) => i > 2 ? v / long : v); }
    }
    return { victim: a, sebi: his, caught, others, room: ['Bursts', 'Under', 'Found', 'Pull', 'Takes', 'Out'].includes(name) ? 'kitchen' : 'hall', ...(at ? { stat: { at: at.slice(0, 3), turn: at.slice(3) } } : {}) };
  } };
}
const mix = (a: Where, b: Where, k: number): Where => a.map((v, i) => v + (b[i] - v) * k + (i === 1 ? 1.1 * k * (1 - k) : 0));

/** Just off the shut leaf's two faces (8.405 and 8.445), as the flat's model has it. */
const LEAF = { hall: 8.4, kitchen: 8.45 };
/** The hole his arm makes in the kitchen's door beside `who`: dark on both sides, with splinters round it. It stands where the shut door does. */
export function createHole(who: Character) {
  const hole = new THREE.Group(), star = new THREE.Shape(), { sin, cos, PI, abs } = Math;
  for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2, r = (i % 2 ? .075 : .125) * (1 + .35 * sin(i * 7.3)); star[i ? 'lineTo' : 'moveTo'](cos(a) * r * .8, sin(a) * r * 1.25); }
  const dark = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: '#050303', side: THREE.DoubleSide })), wood = new THREE.MeshStandardMaterial({ color: '#c9a77a', roughness: .9 });
  dark.rotation.y = PI / 2; hole.add(dark); const back = dark.clone(); back.position.x = LEAF.hall - LEAF.kitchen; hole.add(back);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * PI * 2 + sin(i * 3.1) * .2, chip = new THREE.Mesh(new THREE.ConeGeometry(.014 + .008 * sin(i * 5), .09 + .05 * sin(i * 2.3), 4), wood);
    chip.position.set(.012 + .02 * abs(sin(i)), sin(a) * .135, cos(a) * .085); chip.rotation.set(a - PI / 2 + PI, 0, -.7 - .4 * abs(sin(i * 1.7))); hole.add(chip);
  }
  hole.position.set(LEAF.kitchen, NECK[who][0] + .03, NECK[who][1] + .2); hole.visible = false;
  return hole;
}
