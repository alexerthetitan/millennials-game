// Named test poses on plan v3, derived from the level data where possible.
// Each test asserts the preconditions it relies on (room, sight, reach), so a layout change fails loudly.
import { CHARACTERS, EYE_HEIGHT, HEAT, HZ, WALK_SPEED } from '../shared/constants.ts';
import { doors, furniture, landmarks, rooms, widen, type Point, type Rect, type RoomId } from '../shared/level/apartment.ts';
import { route } from '../server/navigation.ts';
import type { HeatControls, World } from '../server/sebi.ts';
import type { Room, Stat } from '../server/room.ts';
import { sebiTakes } from '../shared/data/sebi-questions.ts';
import type { LectureView } from '../shared/protocol.ts';

export const piece = (id: string) => {
  const found = furniture.find((p) => p.id === id);
  if (!found) throw new Error(`no furniture ${id}`);
  return found;
};
export const door = (id: string) => doors.find((d) => d.id === id)!.box;
export const lightSwitch = (id: string) => rooms.find((r) => r.id === id)!.switch;
export const center = (box: Rect): Point => ({ x: box.x + box.w / 2, z: box.z + box.d / 2 });

/** Yaw that looks from `from` toward `to` (forward is (-sin yaw, -cos yaw)). */
export const facing = (from: Point, to: Point) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
/** Pitch from eye height toward a point `height` metres above the floor. */
export const pitchTo = (from: Point, to: Point, height: number) =>
  Math.atan2(height - EYE_HEIGHT, Math.hypot(to.x - from.x, to.z - from.z));

/** Sebi's first stop: at the foot of his bed facing +z toward the dresser TV. */
export const sebiStart = landmarks.anime;
/** In Sebi's room, 1.6 m ahead of him at his anime stop, inside his cone and beyond grab range. */
export const inFront = { x: 3.9, z: 4.1 };
/** In Sebi's room behind him at his anime stop, beside the head of his bed. */
export const behind = { x: 4.3, z: 1.5 };
/** In the hall on his way from his room to the kitchen (the cooking stop). */
export const hallway = { x: 6.0, z: 5.6 };
/** A hall point far from his room, for "send him away first" setups. */
export const farHall = landmarks.clothes;

/** A Sebi pose west of his bed facing +z (his stop's heading), and a spot in his cone within reach of the bed. */
export const besideSebiBed = { sebi: { x: 1.75, z: 1.8, yaw: Math.PI }, player: { x: 2.35, z: 3.0 } };

/** North of Andrei's bed, looking south (+z) and down at the mattress. */
export const byAndreiBed = { x: 3.0, z: 7.4, yaw: Math.PI };
export const down = -.9;

/** Next to the hall light switch, and a Sebi 0.9 m north of the player facing them (his anime heading). */
export const atHallSwitch = { player: { x: widen(7.55), z: 9.8 }, sebi: { x: widen(7.55), z: 8.9, yaw: Math.PI } };

/** Drive a player by stick input along Sebi's nav grid to `target`. Returns true once there. */
export function walkTo(target: Point, pose: () => Point, send: (x: number, z: number) => void, tick: () => void,
  maxTicks = 60 * HZ) {
  const stride = WALK_SPEED / HZ;
  const path = [...route(pose(), target), target];
  for (let i = 0; i < maxTicks; i++) {
    const at = pose();
    while (path.length > 1 && Math.hypot(path[0].x - at.x, path[0].z - at.z) < 1e-6) path.shift();
    const next = path[0];
    const dx = next.x - at.x, dz = next.z - at.z;
    if (path.length === 1 && Math.hypot(dx, dz) < 1e-6) return true;
    // A stick deflection below 1 walks a partial stride, so the player lands on each waypoint.
    send(dx / stride, dz / stride);
    tick();
  }
  return false;
}

/** A full Sebi World from the fields a test cares about (step 2 added windows, burned spots, noises and `found`;
 *  step 3 added lures and `fix`; step 4 added `hiding`; step 6 added `red`). */
export const world = (w: Pick<World, 'round' | 'closed' | 'dark' | 'players'> & Partial<World>): World =>
  ({ windows: [], burned: [], noises: [], lures: [], fix: () => {}, found: () => [], hiding: () => undefined, red: noRed(), ...w });

/** Step 6: the World's red door, for tests before the flip or after it is over (the thermostat back on the wall,
 *  so no errand and no red checks). */
export const noRed = (): World['red'] => ({ thermostat: 'hung', rip: () => {}, place: () => {} });

/** M-026: the World's heating for Sebi-only tests: radiators open in `open`, the thermostat in Sebi's room (on). The
 *  returned object is also the live state the test reads (offs, moves, tape). */
export function heatWorld(open: RoomId[] = []) {
  const stat: Stat = { room: 'sebi', on: true, tape: 0, carried: false };
  const log = { offs: 0, moves: [] as RoomId[], closed: [] as RoomId[] };
  const controls: HeatControls = {
    open, thermostat: stat, mounted: true,
    close: (room) => { const i = open.indexOf(room); if (i >= 0) open.splice(i, 1); log.closed.push(room); },
    off: () => { stat.on = false; log.offs++; },
    lift: () => { stat.last = stat.room; stat.carried = true; controls.mounted = false; },
    mount: (room, tape) => { Object.assign(stat, { room, carried: false, on: false, tape: tape ? HEAT.untapeTicks : 0 }); controls.mounted = true; log.moves.push(room); },
  };
  return { controls, stat, open, log, heating: () => controls.mounted && stat.on && !stat.tape ? open.length : 0 };
}

/** The button index of Sebi's own answer on a lecture screen. */
export const sebiAnswer = (view: LectureView) => view.answers.indexOf(sebiTakes.find((t) => t.take === view.take)!.answerSebi);

/** Step 4: every catch ends in a kitchen lecture. Answer the lecture shown on `socket` (Sebi's answer, or the other
 *  one when `right` is false) and agree at every verdict. Call once per tick. */
export function answerLecture(room: Room, socket: string, right = true) {
  const view = room.lectureView(socket);
  if (view?.stage === 'pick') room.answer(socket, right ? sebiAnswer(view) : 1 - sebiAnswer(view));
  else if (view?.stage === 'verdict') room.answer(socket, 0);
}

/** One tick of stick input that walks from `at` toward `target` along Sebi's nav grid ([0, 0] once there). */
export function stickToward(at: Point, target: Point): [number, number] {
  const stride = WALK_SPEED / HZ;
  const path = [...route(at, target), target];
  while (path.length > 1 && Math.hypot(path[0].x - at.x, path[0].z - at.z) < 1e-6) path.shift();
  const dx = path[0].x - at.x, dz = path[0].z - at.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return [0, 0];
  const scale = Math.min(1, length / stride) / length;
  return [dx * scale, dz * scale];
}

/** Step 6: the thermostat is already back on Sebi's wall, so the flip leads straight to the hunt (no red-door errand,
 *  no red checks, heating works). For tests about other things in act 3. */
export function skipErrand(room: Room) {
  (room as unknown as { red: { thermostat: string } }).red.thermostat = 'hung';
}

/** M-026: Sebi stays in the calm of his rhythm (no signs, hunt or tea) for tests of what he does in between.
 *  Takes a Sebi or a Room (whose current Sebi it is). */
export function calm(target: unknown) {
  const sebi = ((target as { sebi?: unknown }).sebi ?? target) as { cycleLeft: number };
  sebi.cycleLeft = Infinity;
}

/** M-026: helpers off-screen keep every radiator open (Sebi closes them; they open them again). Call once per tick. */
export function keepRadiatorsOpen(room: Room) {
  const inside = room as unknown as { open: string[]; stat: Stat };
  inside.open = ['sebi', 'living', 'kitchen', 'andrei', 'gaming', 'bath', 'bath2', 'hall'];
  // M-026 step 7: they also find the thermostat he moved, untape it and put it back on his wall (still off: switching
  // it on is the test's own player). The moves have their own tests (m026-thermostat).
  if (!inside.stat.carried && (inside.stat.room !== 'sebi' || inside.stat.tape)) Object.assign(inside.stat, { room: 'sebi', tape: 0 });
}

/** A helper off-screen shuts every window Sebi opened (M-024 pacing: at 20 s a degree one open window, -1 °C per 15 s,
 *  out-cools a lone holder, so rounds about heat alone need someone on the windows). Windows have their own tests. */
export function closeWindows(room: Room) {
  (room as unknown as { windows: string[] }).windows.length = 0;
}

/** M-055: from 16 °C on nobody is caught, for tests of a whole round: a capture is a round of its own (m055-lockup). Call
 *  once per tick. */
export function uncaught(room: Room) {
  const { sebi, round } = room as unknown as { sebi?: { spare(who: readonly string[], until: number): void }; round: { act: number } };
  if (round.act === 3) sebi?.spare(CHARACTERS, Infinity);
}

/** M-191: the errand that sets the scene `id` off is behind him. The kitchen is as it was before him; the thermostat hangs there or is in `by`'s hands. */
export function meddled(game: unknown, id: 'slipper' | 'bath' | 'race', by?: string) {
  const room = game as { errand?: object; windows: string[]; open: string[]; stat: object; sessions: Map<string, { character: string | null; carrying?: string }> };
  if (id === 'slipper') {
    room.windows = room.windows.filter((r) => r !== 'kitchen');
    if (!room.open.includes('kitchen')) room.open = [...room.open, 'kitchen'];
  } else {
    room.stat = { room: id === 'bath' ? 'bath' : 'hall', on: false, tape: 0, carried: false, ...(by ? { by } : { loose: true }) };
    for (const s of room.sessions.values()) if (by && s.character === by) s.carrying = 'thermostat';
  }
  room.errand = { id, stop: 9, ticks: 0, set: true };
}
/** The steps before 14 °C are no part of this test: he has no errands. */
export function noErrands(game: unknown) {
  const { rhythm } = game as { rhythm: { skip(id: string): void } };
  for (const id of ['bill', 'slipper', 'bath', 'race']) rhythm.skip(id);
}
