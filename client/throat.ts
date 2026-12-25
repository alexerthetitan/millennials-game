// M-106: what whoever Proprietara has by the throat sees: her face at arm's length, the edges and the lids closing (drawn by blood.ts, like
// dark.ts's), the flight through the door, the shut door from the floor, and up. Also those who are only moved out of the way, behind a black
// picture. All of it from the ticks (shared/granny/attack.ts): a page that comes back sees the rest of it.
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import { EYE_HEIGHT, type Character } from '../shared/constants.ts';
import { doors } from '../shared/level/apartment.ts';
import type { Player, Snapshot } from '../shared/protocol.ts';
import { tickClock } from '../shared/granny/act.ts';
import { FILM, momentOf, movedSince, ss, throatAt, veilAt, type Moment, type Throat } from '../shared/granny/attack.ts';
import { sinkAt } from '../shared/granny/grapple.ts';
import type { Look } from './dark.ts';

const leaf = doors.find((door) => door.id === 'living')!.box, DOOR = new Vector3(leaf.x + leaf.w / 2, 1.2, leaf.z + leaf.d / 2);
/** Seconds the head takes to turn to her: she may have come from behind. */
const TURN = .16, SLOW = .5;
const UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1);

export function createThroat() {
  const clock = tickClock(), eye = new Vector3(), to = new Vector3(), goal = new Quaternion(), from = new Quaternion(), aim = new Matrix4(), f = new Vector3();
  let moment: Moment | undefined, sight: Throat | undefined, key: number | undefined, wide: number | undefined, moved: number | undefined, soft = false, at: Player | undefined;
  return {
    /** Every frame, before the player is placed: where the server has them, if she has them (or they are being moved). `state`: the smooth one. */
    frame(state: Snapshot, me: Character, now: number): Player | undefined {
      const s = clock(state.tick, now), puzzle = state.phase === 'playing' ? state.stairs?.puzzle : undefined, p = puzzle?.kind === 'adverts' ? puzzle : undefined;
      const mine = state.players.find((q) => q.character === me), it = p && momentOf(p, s);
      moment = sight = moved = at = undefined;
      if (!p || !mine || mine.ghost) return undefined;
      soft = !!state.calm;
      if (it?.who === me) {
        moment = it;
        sight = throatAt(it, s, EYE_HEIGHT, sinkAt(it.t), soft);
        // (Thrown, they still face the way she had them.)
        f.set(Math.sin(mine.yaw), 0, Math.cos(mine.yaw));
        eye.set(mine.x + f.x * sight.along - f.z * sight.aside, sight.y, mine.z + f.z * sight.along + f.x * sight.aside);
      } else moved = movedSince(p, me, s);
      return at = moment || moved !== undefined ? mine : undefined;
    },
    /** Where they see from, in her grip. */
    get eye() { return moment && eye; },
    get on() { return !!at; },
    /** After both bodies are posed: the camera, looking at `head` (her face) or at the door. Gives the way they look, for the page to go on from. */
    look(camera: PerspectiveCamera, head: Vector3 | undefined): { yaw: number; pitch: number } | undefined {
      if (!moment || !sight) {
        if (wide !== undefined) { camera.fov = wide; wide = undefined; camera.updateProjectionMatrix(); }
        key = undefined;
        // Set down behind the black: they face the door they came through.
        return at && moved !== undefined && veilAt(moved) >= 1 ? { yaw: Math.atan2(at.x - DOOR.x, at.z - DOOR.z), pitch: -.1 } : undefined;
      }
      if (key === undefined) { from.copy(camera.quaternion); key = moment.key; }
      camera.position.copy(eye);
      if (head) to.copy(head).setY(head.y + .055 - .027 * ss(.9, 1.6, moment.t)).lerp(DOOR, sight.door); else to.copy(DOOR);
      goal.setFromRotationMatrix(aim.lookAt(eye, to, UP));
      camera.quaternion.copy(goal);
      const k = ss(0, soft ? SLOW : TURN, moment.early - FILM.grab);
      if (k < 1) camera.quaternion.copy(from).slerp(goal, k);
      camera.quaternion.multiply(goal.setFromAxisAngle(AHEAD, sight.roll));
      wide ??= camera.fov;
      camera.fov = wide + sight.lens * (1 - ss(FILM.open, FILM.up, moment.t));
      camera.updateProjectionMatrix();
      to.sub(eye).normalize();
      return { yaw: Math.atan2(-to.x, -to.z), pitch: Math.asin(to.y) };
    },
    /** What of the picture is black, over what dark.ts has. */
    over(look: Look): Look {
      if (sight) return { ...look, shut: Math.max(look.shut, sight.shut), lid: Math.max(look.lid, sight.lid), veil: Math.max(look.veil, sight.veil) };
      return moved === undefined ? look : { ...look, veil: Math.max(look.veil, veilAt(moved)) };
    },
  };
}
