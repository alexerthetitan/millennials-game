// M-038: a player's model inside the world's group for them, in place of the capsule. The world keeps placing the
// group (floor, yaw); this reads the snapshot for what the body should do. If the model does not load, the capsule
// stays, the others still get theirs, and it is asked for again (M-101).
import * as THREE from 'three';
import type { Character } from '../constants.ts';
import { keepTrying } from '../fetch-model.ts';
import { roomAt } from '../level/apartment.ts';
import { TONE } from '../level/look.ts';
import type { Player, Snapshot } from '../protocol.ts';
import { contactShadow, disposeShadow, shadowUnder } from '../sebi/body.ts';
import type { PlayerRig } from './rig.ts';
import type { Feeling } from './moods.ts';
import type { SlapPose } from './slapping.ts';
import { doing, isJump, stride } from './moves.ts';

/** Self-light. The camera wall: a little out of dim rooms in acts 1–2 (like Sebi's), enough to find them in the horror
 *  act; `ghost`: the page of a ghost, watching through the cameras: only a little, the light there does the rest. (At .35 a laptop, which has the
 *  TV's small maps for it, black lifted, showed them grey, flat and blurred.) */
export const LIFT = { day: .05, horror: .12, film: .06, scene: .02, ghost: .02, fill: .03 } as const;
/** A ghost's page: so much of a lit room's light they have in the dark one. Times their own colours: black stays black, and a body keeps its shape. */
export const GHOST_LEAK = .6;
/** M-040, acts 1-2: they are lit like the room; on the wall a dark room leaves them this much. */
export const DARK_LIFT = .012;
/** What a switched-off room leaves of their colours (Sebi's number). */
const DARK = .45;

export interface PlayerSight {
  /** Where the group stands (the phone's own player: predicted, not the snapshot's). */
  at: { x: number; z: number; yaw: number; /** M-073: put there by a seat: no steps. */ still?: boolean };
  dark: boolean;
  /** 0–1: how much colour to keep near the room's key light (see world.ts). */
  near: number;
  /** M-187: how much of them is drawn, 0 to 1 (person.ts seenFrom). */
  seen?: number;
  /** Self-light: the wall in acts 1–2, or a camera's picture in the horror act (the TV, a ghost's phone). */
  glow: number;
  /** M-128, a film picture: in the dark at least so much of it, for all of them alike. */
  fill?: number;
  /** In a dark room: how much of its light they have all the same (M-130). */
  leak?: number;
  /** M-128: where the film's camera stands: in acts 1-2 the fill comes from beside it (characters/light.ts FILM_FILL). */
  lens?: { x: number; z: number };
  grey?: THREE.Color;
  slap?: SlapPose;
  feeling?: Feeling;
}

export type PlayerActor = ReturnType<typeof createPlayerActor>;
/** `capsule`: the meshes the model replaces. `came`: the model is in. `loaded` settles after the first try. */
export function createPlayerActor(character: Character, group: THREE.Group, capsule: THREE.Object3D[], load: () => Promise<PlayerRig>,
  came: (rig: PlayerRig) => void, waits?: readonly number[]) {
  let rig: PlayerRig | undefined, body: THREE.Object3D | undefined, shadow: ReturnType<typeof contactShadow> | undefined, gone = false;
  const loaded = keepTrying(character, load, (it) => {
    if (gone) { it.dispose(); return; }
    rig = it;
    shadow = contactShadow();
    group.add(rig.root, shadow);
    for (const part of capsule) part.visible = false;
    came(rig);
  }, () => gone, waits);

  let last: { x: number; z: number; yaw: number; at: number } | undefined;
  let vx = 0, vz = 0, turn = 0, back = false, since = 0, fresh = true, jumped = true, posed = 0, held = 0, whole = false, staged = false;
  return {
    loaded,
    get rig() { return rig; },
    /** Metres per second, eased. */
    get speed() { return Math.hypot(vx, vz); },
    /** Out of the picture (hidden, a ghost): the next time they appear is not a sprint from here. */
    rest() { last = undefined; fresh = true; },
    /** M-177: the picture cuts to another camera: in its first frame they stand as they do now, not as they were last drawn. */
    cut() { fresh = true; },
    update(player: Player, state: Snapshot, sight: PlayerSight, now: number) {
      if (!rig) return;
      const { at, seen = 1 } = sight;
      // (Gone with all they hold.)
      rig.light.seen.value = seen;
      rig.root.visible = seen > 0;
      const dt = last ? (now - last.at) / 1000 : 0;
      let put = false;
      if (last && dt > 0) {
        // From the pose between frames (the snapshot's are 20 Hz, interpolated), eased. A jump is not a sprint: told by
        // its length, as a late snapshot moves a running player 10 cm in one frame.
        const dx = (at.x - last.x) / dt, dz = (at.z - last.z) / dt, jump = isJump(at.x - last.x, at.z - last.z, dt);
        const dy = Math.atan2(Math.sin(at.yaw - last.yaw), Math.cos(at.yaw - last.yaw)) / dt;
        const k = 1 - Math.exp(-dt * 10);
        vx += ((jump ? 0 : dx) - vx) * k;
        vz += ((jump ? 0 : dz) - vz) * k;
        turn += (dy - turn) * k;
        if (jump) jumped = put = true;
      } else if (!last) { vx = vz = turn = 0; jumped = true; }
      if (at.still) vx = vz = turn = 0;
      // M-130: put on their mark behind the cut to a scene: the walk they were in, and the step to the mark, are over with the first picture.
      const played = state.moment?.kind === 'chase' && !!state.moment.stand?.eye && state.moment.who === player.character;
      const placed = played && !staged;
      if (placed) { vx = vz = turn = 0; jumped = true; }
      staged = played;
      last = { x: at.x, z: at.z, yaw: at.yaw, at: now };
      since += dt;
      // Nobody drew them last frame: the clips stand still (the time is made up for when they are seen again).
      // (Not one frame, but a while: a screen that is drawn every second frame still sees them turn.)
      // This frame may be drawn, though: in the pose they have, so facing as they did when they got it.
      if (held) rig.root.rotation.y = held = 0;
      // (Not in a pose of the whole body: the picture may cut to them in this very frame, and there they are held, not standing about; nor when a scene has just put them somewhere else: they stood there one picture long with their back turned; nor when it has just ended, or they would be left in it.)
      const taken = whole;
      whole = !!sight.slap?.whole;
      if (!rig.drawn && !fresh && since > .3) jumped = true;
      if (!rig.drawn && !fresh && !placed && !put && !whole && !taken) {
        if (since <= .3 && !rig.hammering) rig.root.rotation.y = held = Math.atan2(Math.sin(posed - at.yaw), Math.cos(posed - at.yaw));
        return;
      }
      posed = at.yaw;
      fresh = false;
      const step = Math.min(.1, since);
      since = 0;
      const speed = this.speed;
      let hips = 0;
      // M-072: by the ear, the pair of clips has them face the way he goes.
      if (speed > .25 && player.held !== 'ear') {
        const walk = stride(Math.atan2(-vx, -vz) - at.yaw, back);
        back = walk.back;
        hips = walk.hips;
      } else if (speed < .01 || player.held === 'ear') back = false; // M-138: only once they stand: the walk still plays, and would turn round
      rig.update(step, { speed, turn, back, hips, jumped, doing: doing(player, state), slap: sight.slap, feeling: sight.feeling }, now);
      jumped = false;
      // Its shadow slides along (a flat disc in the group).
      if (shadow) shadow.visible = !sight.slap?.aloft;
      const { slap } = sight, c = Math.cos(at.yaw), s = Math.sin(at.yaw);
      if (shadow && (slap?.whole || rig.hammering)) shadowUnder(shadow, body ??= rig.root.getObjectByName('Hips'), slap?.floor);
      else if (shadow) { shadow.position.x = slap ? slap.x * c - slap.z * s : 0; shadow.position.z = slap ? slap.x * s + slap.z * c : 0; }
      rig.light.at(roomAt(at), at.x, at.z, sight.dark, step, TONE.value ? sight.lens : undefined, at.yaw, sight.leak);
      // (Not in a film picture: the wall's map for it has black lifted, and black cloth went grey.)
      if (TONE.value) rig.paint(1, sight.glow && sight.dark && !sight.lens ? DARK_LIFT : 0, sight.grey);
      // (Here bodies are not lit by the measured light of the spot: the room's switch decides.)
      else rig.paint((sight.dark ? DARK + (1 - DARK) * (sight.leak ?? 0) : 1) * sight.near, sight.dark && sight.fill ? Math.max(sight.glow, sight.fill) : sight.glow, sight.grey);
    },
    dispose() {
      gone = true;
      if (shadow) disposeShadow(shadow);
      rig?.dispose();
      rig = undefined;
    },
  };
}
