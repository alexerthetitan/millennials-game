// M-031: the final Sebi inside the world's Sebi group, in place of the capsule. The world keeps placing the group
// (floor or ceiling, yaw); this reads the snapshot for what the model should do: gait from how fast he moves, the
// talk director and lip sync when a line starts, the mood, holding the thermostat, an ear, the possessed look.
// If the model does not load, the capsule stays (and nothing here runs) until a later try brings it (M-101).
import { SMITH } from '../finale.ts';
import { roundNow } from '../pause.ts';
import * as THREE from 'three';
import { HUNT, HZ } from '../constants.ts';
import { keepTrying } from '../fetch-model.ts';
import { lineSeconds } from '../voice-lines.ts';
import type { SebiState, Snapshot } from '../protocol.ts';
import { onStairs, roomAt } from '../level/apartment.ts';
import { sees } from '../level/sight.ts';
import type { SlapPose } from '../players/slapping.ts';
import { heldHammer } from '../players/hammering.ts';
import { contactShadow, disposeShadow, shadowUnder } from './body.ts';
import type { Double } from './double.ts';
import { inHands } from '../level/items.ts';
import { act2, unseeing } from '../act2/stage.ts';
import { act4 } from '../act4/stage.ts';
import { railChase } from '../rail/stage.ts';
import { act5 } from '../act5/stage.ts';
import { atFridge } from '../act5/fridge/stage.ts';
import { loadSebi, type SebiProfile, type SebiRig } from './rig.ts';

/** M-067: he looks for somebody (or for what is wrong). */
const LOOKING = new Set<SebiState>(['Investigate', 'Hunt', 'Check']);

/** M-068: how far his head follows a player (m), in the light and in the dark; `keep`: he changes to another player only
 *  when they are this much nearer. `head`: how high he looks. */
const FOLLOW = { far: 5, dark: 1.8, keep: .6, head: 1.55 } as const;
/** M-068: whom he follows with his head: the one he holds, else the nearest he can notice. Never through a wall, a shut door
 *  or tall furniture. In the horror act the turn of his head is the warning: exactly whom the server says he sees. */
export function followed(state: Snapshot, was?: string) {
  const sebi = state.sebi!, room = roomAt(sebi), stairs = onStairs(sebi);
  if (state.moment?.kind === 'chase' && unseeing(state.moment)) return undefined;
  // M-192: his own look, and then nobody.
  if (sebi.feast) return undefined;
  // M-096: he looks at her.
  if (sebi.state === 'Visitor') return undefined;
  let best: Snapshot['players'][number] | undefined, least = Infinity;
  for (const player of state.players) {
    if (player.held) return player;
    if (player.hidden || player.ghost || !player.connected || onStairs(player) !== stairs) continue;
    const far = Math.hypot(player.x - sebi.x, player.z - sebi.z);
    if (state.act === 3) {
      if (!sees(sebi, player, state.closed, [], HUNT.sight)) continue;
    } else if (roomAt(player) !== room || !sees(sebi, player, state.closed, [], state.dark.includes(room) ? FOLLOW.dark : FOLLOW.far, Math.PI)) continue;
    const rank = far - (player.character === was ? FOLLOW.keep : 0);
    if (rank < least) { least = rank; best = player; }
  }
  return best;
}

/** A whole-body clip has him: alone, or under a slap that is laid over it (M-072: the walk by the ear). */
export function wholeBody(pose?: SlapPose) {
  for (let it = pose; it; it = it.over) if (it.whole) return true;
  return false;
}

/** M-115a: seconds the hammer falls, and how it lies. */
const DROPS = .36, BOUNCE = { for: .28, high: .1 }, LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.35, Math.PI / 2));
/** Where it ends up: on the table, past the bowls; from where he stands to it. */
const ON_TOP = { x: .68, y: .775, z: -.62 };

export interface SebiActor {
  readonly ready: boolean;
  /** He has the thermostat in his hands (this frame). */
  readonly carrying: boolean;
  /** M-110: the magazine or the mug he has in them (reactions.ts draws it). */
  readonly has: 'zara' | 'ceai' | undefined;
  /** Settles after the first try: the model is in, or the capsule stays for now. */
  readonly loaded: Promise<void>;
  /** `near`: 0–1, his colour kept near the room's key light (1 away from it). */
  /** `slap`: M-061, over all of it (the world has moved and turned his group already). */
  update(state: Snapshot, dark: boolean, now: number, near?: number, slap?: SlapPose, filmed?: boolean, dropped?: number, dim?: number, seen?: number): void;
  /** M-140: as a mirror shows him, for one drawing (rig.ts). */
  mirrored(): (() => void) | undefined;
  /** M-128: his hand round their forearm, after both are posed (rig.ts). */
  clasp: SebiRig['clasp'];
  shoulder: SebiRig['shoulder'];
  /** The page's voice started a line now: the mouth follows the sound exactly (otherwise it follows the snapshot). */
  heard(id: string, horror: boolean, seconds: number): void;
  /** Where his hands meet, world space (a carried thermostat sits there). */
  holdPoint(out: THREE.Vector3): THREE.Vector3 | undefined;
  /** M-074: where his head is, world space: he bends at a check in the horror act. */
  headPoint(out: THREE.Vector3): THREE.Vector3 | undefined;
  /** M-037: the model for the win scene (rig.ts puppet), out of the world's group; undefined when it did not load. The
   *  actor still frees it. */
  release(): (ReturnType<SebiRig['puppet']> & { possess(on: boolean): void }) | undefined;
  /** M-123: his look for the losing scene, which plays with a standIn(); `back`: the round goes on. */
  lend(): { possess(on: boolean): void; back(): void } | undefined;
  /** M-033 B: a second one of him (rig.ts); undefined while the model is not in. */
  double(material?: THREE.Material): Double | undefined;
  /** M-076: one more of him to pose freely (rig.ts); undefined while the model is not in. */
  standIn(): ReturnType<SebiRig['standIn']> | undefined;
  /** Textures to upload ahead (the possessed look). */
  readonly textures: THREE.Texture[];
  dispose(): void;
}

/** `capsule`: the meshes the model replaces (hidden once it has loaded). `lift`: the camera wall's self-light (see
 *  loadSebi). `came`: the model is in, perhaps long after `loaded`. */
export function createSebiActor(group: THREE.Group, capsule: THREE.Object3D[], profile: SebiProfile, transcoder: string,
  renderer: THREE.WebGLRenderer | object, { lift = 0, came = () => {} }: { lift?: number; came?: () => void } = {}): SebiActor {
  const shadow = contactShadow();
  let rig: SebiRig | undefined, hips: THREE.Object3D | undefined;
  let gone = false;
  const loading = keepTrying('sebi', () => loadSebi(profile, renderer, transcoder, { lift }), (loaded) => {
    if (gone) { loaded.dispose(); return; }
    rig = loaded;
    // The capsule's group is stretched (×1.12 high); the model has its own height (1.80 m).
    rig.root.scale.y = 1 / group.scale.y;
    group.add(rig.root, shadow);
    for (const part of capsule) part.visible = false;
    came();
  }, () => gone);

  let last: { x: number; z: number; yaw: number; at: number } | undefined;
  let carrying = false, hung = false, leads = false, has: 'zara' | 'ceai' | undefined, hammer: THREE.Object3D | undefined, flung: { it: THREE.Object3D; from: THREE.Vector3; turn: THREE.Quaternion } | undefined;
  /** M-068: whom he follows with his head, and where that head is. */
  let follows: string | undefined;
  const target = new THREE.Vector3();
  let speed = 0, turn = 0, heardN = -1, off = -1, spokenAt = -Infinity, shown = '';
  /** The voice usually starts before the world shows the line (it plays on arrival, the world ~120 ms later). */
  let early: { id: string; at: number; seconds: number } | undefined;
  return {
    get ready() { return !!rig; },
    get carrying() { return !!rig && carrying; },
    get has() { return rig && !carrying ? has : undefined; },
    loaded: loading,
    update(state, dark, now, near = 1, slap, filmed, dropped, dim, seen = 1) {
      const sebi = state.sebi;
      if (!rig || !sebi) { last = undefined; return; }
      // Speed and turning from his pose between frames (the snapshot's are 20 Hz, interpolated by the world), eased.
      let jumped = !last;
      if (last) {
        const dt = Math.max(1e-3, (now - last.at) / 1000);
        const d = Math.hypot(sebi.x - last.x, sebi.z - last.z) / dt;
        let dy = sebi.yaw - last.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy)) / dt;
        const k = 1 - Math.exp(-dt * 8);
        // A jump (a teleport to the ceiling, a reset) is not a sprint.
        jumped = d > 9;
        speed += ((d > 9 ? 0 : d) - speed) * k;
        turn += (dy - turn) * k;
      }
      const dt = last ? Math.min(.1, (now - last.at) / 1000) : 0;
      last = { x: sebi.x, z: sebi.z, yaw: sebi.yaw, at: now };
      const horror = state.act === 3;
      rig.possess(horror);
      // A new line: the snapshot says when it started; the page's own voice (heard) corrects it to the sound.
      const say = sebi.say;
      if (say && say.n !== heardN) {
        heardN = say.n;
        const late = (state.tick - say.tick) / HZ;
        // The fake voice (M-029) is said from another room: his own mouth stays shut (it would give the trick away).
        if (!say.from && late < 1.5) {
          spokenAt = now;
          shown = say.id;
          // Timed from the sound if this page already started it; else a guess (no sound here, or not yet decoded):
          // measured, the sound began ~150 ms before the world showed the line (it plays on arrival; the world is a
          // little behind and `late` counts from the older snapshot of the pair).
          const sound = early?.id === say.id && now - early.at < 1500 ? early : undefined;
          rig.say(say.id, say.horror ? 'horror' : 'normal', sound ? sound.at : now - 120 - late * 1000,
            sound?.seconds ?? say.cut ?? lineSeconds(say.id, !!say.horror) ?? 2.2);
          if (import.meta.env?.DEV) (globalThis as { __sebiTimed?: string[] }).__sebiTimed = [
            ...(globalThis as { __sebiTimed?: string[] }).__sebiTimed ?? [], `${say.id}:${sound ? 'sound' : 'guess'}`];
        }
        early = undefined;
      }
      if (say?.off !== undefined && off !== say.n) { off = say.n; rig.hush(); }
      const s = sebi.state, /* (M-130: only fingers or a look, or a chase: no hammer in his hand.) */ work = slap?.work?.hands, armed = s === 'Smash' || state.moment?.kind !== 'chase' && !!(work?.Right || work?.Left) && !slap!.work!.bare;
      const stat = state.heat?.thermostat;
      const carry = s === 'Carry' || state.red?.thermostat === 'sebi'
        || !!stat?.carried && !state.players.some((p) => p.carrying === 'thermostat');
      const up = !!sebi.ceiling;
      if (up !== hung) { hung = up; jumped = true; }
      carrying = carry && !up;
      has = slap ? undefined : inHands(sebi, speed);
      const dazed = state.items?.dazed, zapped = dazed?.by !== 'oil' && !!dazed && state.tick < dazed.until;
      // M-182: the one in the red room's bed wears the same materials: they take the light of where he lies.
      // (M-191: how much of him a player's own page draws, as with the others: M-187.)
      rig.light.seen.value = seen;
      if (state.red?.bed?.who === 'sebi') rig.light.at('sebi', 3.5, 1.5, true, 9);
      else rig.light.at(roomAt(sebi), sebi.x, sebi.z, dark, speed > 9 ? 0 : dt);
      const player = up || sebi.away || state.moment?.kind === 'chase' && state.moment.id === 'burst' ? undefined : followed(state, follows);
      follows = player?.character;
      if (player) target.set(player.x, FOLLOW.head, player.z);
      leads = state.players.some((p) => p.held === 'ear');
      rig.update(dt, {
        handsBusy: state.moment?.kind === 'chase' && (act2(state.moment) || act4(state.moment) || railChase(state.moment) || act5(state.moment) || atFridge(state.moment) || state.moment.id === 'burst' || state.moment.id === 'pass'),
        speed: up ? 0 : speed, turn: up ? 0 : turn,
        mood: horror && (s === 'Hunt' || s === 'Stare' || s === 'Ceiling' || s === 'Watch' || s === 'LockUp' || up) ? 'stare'
          : s === 'Lecture' || s === 'Debate' || s === 'EjectPlayer' ? 'annoyed' : 'calm',
        dark, near, dim, carry: carry || !!has, ear: s === 'EjectPlayer' || s === 'LockUp' && leads, ceiling: up,
        cower: s === 'Flee' || zapped, smash: armed, filmed, strip: filmed && !!state.sebi?.grab?.film, listen: s === 'Watch' && speed < .2, slap,
        possessed: horror, search: dark && LOOKING.has(s),
        target: player && target, jumped, limp: wholeBody(slap),
        // (In a staged chase he stands at height 0, world.ts.)
        closed: state.moment?.kind === 'chase' && act2(state.moment) ? [] : state.closed, upstairs: sebi.feast?.leg,
      }, now);
      // M-115a: his hammer.
      if (armed && !hammer) hammer = heldHammer(rig.root);
      if (hammer) {
        hammer.visible = armed && dropped === undefined;
        // Out of his hand when he is pushed: it flies over the table, turns over and lies there.
        if (dropped === undefined) { flung?.it.removeFromParent(); flung = undefined; } else {
          if (!flung && group.parent) {
            const it = hammer.clone();
            it.visible = true;
            group.parent.add(it);
            hammer.getWorldPosition(it.position); hammer.getWorldQuaternion(it.quaternion); hammer.getWorldScale(it.scale);
            flung = { it, from: it.position.clone(), turn: it.quaternion.clone() };
          }
          if (flung) {
            // Out to the side first, over the table and clear of his face; it falls as things do, strikes the table and jumps once.
            const t = Math.min(1, dropped / DROPS), b = Math.max(0, Math.min(1, (dropped - DROPS) / BOUNCE.for)), slid = .7 * t + .3 * b, out = .94 * (1 - (1 - t) ** 2.4) + .06 * b, { it, from, turn } = flung;
            it.position.set(from.x + (SMITH.x + ON_TOP.x - from.x) * slid, from.y + (ON_TOP.y - from.y) * t * t + .1 * t * (1 - t) + 4 * BOUNCE.high * b * (1 - b), from.z + (SMITH.z + ON_TOP.z - from.z) * out);
            it.quaternion.copy(turn).slerp(LYING, .75 * t + .25 * b);
          }
        }
      }
      // The disc is the floor's: not on the ceiling.
      shadow.visible = !up;
      if (slap?.whole) shadowUnder(shadow, hips ??= rig.root.getObjectByName('Hips'), slap.floor);
      else shadow.position.x = shadow.position.z = 0;
    },
    clasp(arm, how) { rig?.clasp(arm, how); },
    shoulder(into) { return rig?.shoulder(into); },
    heard(id, horror, seconds) {
      if (!rig) return;
      const at = roundNow();
      // The line the mouth already shows (a slow decode): re-timed to the sound. Otherwise kept for when the world
      // shows it.
      if (id === shown && at - spokenAt < 2500) {
        rig.say(id, horror ? 'horror' : 'normal', at, seconds);
        if (import.meta.env?.DEV) (globalThis as { __sebiTimed?: string[] }).__sebiTimed?.push(`${id}:re-timed`);
      }
      else early = { id, at, seconds };
    },
    mirrored() { return rig?.mirrored(); },
    holdPoint(out) { return rig?.holdPoint(out, leads); },
    release() {
      const own = rig;
      if (!own) return undefined;
      own.root.removeFromParent();
      return { ...own.puppet(), possess: (on) => own.possess(on) };
    },
    lend() {
      const own = rig;
      if (!own) return undefined;
      const back = own.lend();
      return { possess: (on) => own.possess(on), back() { last = undefined; back(); } };
    },
    headPoint: (out) => rig?.headPoint(out),
    double: (material) => rig?.double(material),
    standIn: () => rig?.standIn(),
    get textures() { return rig?.textures ?? []; },
    dispose() {
      gone = true;
      flung?.it.removeFromParent();
      disposeShadow(shadow);
      rig?.dispose();
      rig?.root.removeFromParent();
    },
  };
}
