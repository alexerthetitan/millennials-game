// M-131: the filmed movements of the red door (tools/moves/door.mjs), over the walk and the run they always have: they look about, dive
// under the bed, put their hands to their mouth; he bends down to the bed or to the curtain and reaches in. Worked out by every screen for
// itself from the snapshot. Where the two stand, and the cameras: stage.ts.
import { TICK_MS, type Character } from '../constants.ts';
import { CHASES, type ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import { DOOR, type Catcher, type SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { FOUND, POCKET, SCENES } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds of DoorBend: halfway down, right down with a hand in front, halfway again on the way up, and upright. */
const BEND = { hush: 1.24, low: 1.95, up: 2.35, end: 3.35 } as const;
/** Down there he goes on moving, slowly. */
const lower = (t: number) => Math.max(0, t < BEND.low - .3 ? t : Math.min(BEND.low + .1, BEND.low - .3 + (t - BEND.low + .3) * .25));
/** Seconds of DoorLook (his): towards the cloth, nearest to it, and once he has looked past it. */
const LOOK = { from: 2.7, near: 3.3, end: 4.8 } as const;
/** DoorHush: the second they are highest, how slowly it goes on there, and where their mouth is then (they look along +x). */
const HANDS = { up: .7, slow: .06, mouth: { x: 1.28, z: 2.63 } } as const;
/** How high their mouth is in that clip (metres). */
const MOUTH: Record<Character, number> = { alex: 1.49, rada: 1.57, marica: 1.58, klax: 1.41 };
/** Seconds he goes on looking after a miss. */
const STARE = .85;
const NONE: SlapPose = { clip: [], t: 0, weight: 0, x: 0, z: 0, turn: 0 };

export function createDoorBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** `from`: the tick the part began; `late`: this page came in the middle of it. */
  let part = '', from = 0, since = 0, start = 0, late = false;
  /** The press of this scene: when it was known (ms) and how it went; when he was within reach. */
  let said: { at: number; hit: boolean } | undefined, there: number | undefined, gone: number | undefined, hush = 0;
  /** `now`: ms on the round's clock. `at`: where somebody is drawn. */
  return function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'redDoor' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (!part) { said = gone = undefined; hush = 0; }
    const long = (what: string) => (CHASES.redDoor.parts[what] as { ticks: number }).ticks * TICK_MS;
    if (part !== it.part) {
      part = it.part; from = it.at; since = ago(it.at); start = ago(it.since); there = undefined; late = now - since > 300;
      const missed = part.endsWith('Stare'), leaves = part.endsWith('Leaves');
      if (part.endsWith('Hush')) { hush = since; said = gone = undefined; }
      // A page that comes in only now: as if they had been quiet in time, or missed it, just before.
      else if ((missed || leaves) && !hush) { hush = since - long(part.replace(/Stare|Leaves/, 'Hush')); said = { at: since - (missed ? 0 : 1000), hit: leaves }; }
      if (leaves) gone ??= since;
    } else if (from !== it.at) {
      // The scene waits for somebody (server/chase.ts): so do they.
      const by = (it.at - from) * TICK_MS;
      from = it.at; since += by; start += by; hush &&= hush + by;
      if (said) said.at += by;
      if (gone !== undefined) gone += by;
      if (there !== undefined) there += by;
    }
    // Known a moment after it was pressed: they begin then, not in the middle.
    const mark = it.marks?.[0];
    if (mark?.hit !== undefined && !said) said = { at: late ? ago(mark.said ?? mark.at) : now, hit: mark.hit };
    const t = (now - since) / 1000, name = it.part;
    const pose = (who: Catcher, what: string, when: number, weight = 1, on?: { x: number; z: number; yaw: number }, body?: Intent): SlapPose | undefined => {
      const mine = clip(who, what);
      return mine && weight > 0 ? { clip: mine, t: Math.max(0, when), weight, x: on && body ? on.x - body.x : 0, z: on && body ? on.z - body.z : 0, turn: on && body ? wrap(on.yaw - body.yaw) : 0, whole: true } : undefined;
    };
    /** From one moment of a clip to another, `k` 0 to 1. */
    const over = (a: SlapPose | undefined, b: SlapPose | undefined, k: number): SlapPose | undefined => k <= 0 || !b ? a : k >= 1 || !a ? b : { ...a, over: { ...b, weight: b.weight * k } };
    let his: SlapPose | undefined, theirs: SlapPose | undefined;
    if (name === 'steps' || name === 'where') theirs = pose(it.who, DOOR.look, (now - start) / 1000 * .85);
    else if (name === 'dive') theirs = pose(it.who, DOOR.dive, t * .76, 1, { ...SCENES.redDoor.you, yaw: 0 }, you);
    else if (hush && name.startsWith('behind')) {
      // Their hands come up with the press, or too late, and stay there until he goes.
      const up = said ? (now - said.at) / 1000 : 0, lets = name === 'behindLeaves' ? Math.max(0, t - 1.3) : 0, high = smooth((up - .15) / .4) * (1 - smooth(lets / .6));
      theirs = pose(it.who, DOOR.hush, .05 * Math.sin(now / 450) * (1 - smooth(up / .3)) + Math.min(HANDS.up, .1 + up) + Math.max(0, up + .1 - HANDS.up - lets) * HANDS.slow + lets, 1, { ...POCKET, yaw: -Math.PI / 2 }, you);
      if (theirs) {
        // On the way up and down the hands go round the belly, not through it: they are broader than the man who was filmed (Marică's arms are long enough: further, his fingers come through the cloth).
        // At the mouth they are held there: every player's mouth is somewhere else.
        const { x, z } = HANDS.mouth, y = MOUTH[it.who];
        const covers = (side: 1 | -1) => ({ share: 1, shift: [it.who === 'marica' ? .08 : .16, 0, 0] as const, held: high, grasp: { at: [x + (side < 0 ? .035 : 0), y - (side < 0 ? .02 : 0), z] as const, fingers: [.1, .8, -.6 * side] as const, palm: [-1, 0, 0] as const, elbow: [-.7, -1, .45 * side] as const } });
        theirs.work = { upright: 0, holds: {}, hands: { Left: covers(-1), Right: covers(1) } };
      }
    }
    // How long ago he gave it up: they were quiet in time, or he has looked for long enough.
    if (gone === undefined && (said?.hit || name.endsWith('Stare') && t >= STARE)) gone = said?.hit ? said.at : since + STARE * 1000;
    const s = (now - hush) / 1000, off = gone === undefined ? 0 : (now - gone) / 1000;
    if (hush && name.startsWith('under')) {
      // Down until then, or right down, with his face before theirs; and up again.
      const down = lower(BEND.hush + (s - 1.1) * (s < 1.1 ? 1.3 : 1)), up = said?.hit ? BEND.up : BEND.low + .1;
      const when = off ? up + off : down, weight = smooth((s - .15) / .3) * (1 - smooth((when - BEND.end + .4) / .4));
      his = over(pose('sebi', DOOR.bend, down, weight), pose('sebi', DOOR.bend, when, weight), smooth(off / .3));
    } else if (name === 'behind') his = pose('sebi', DOOR.look, (t - 3.1) * .9, smooth((t - 3.1) / .4));
    else if (hush && name.startsWith('behind')) {
      // With his face at the cloth, and past it when there is nobody.
      const so = LOOK.from + (gone === undefined ? s : (gone - hush) / 1000) * .22, near = Math.max(0, LOOK.near - so) * smooth(off / .5), weight = (name === 'behindLeaves' ? 1 - smooth((t - .1) / .45) : 1);
      his = pose('sebi', DOOR.look, Math.min(LOOK.end, so + near + off), weight);
    } else if (FOUND[name]) {
      const spot = FOUND[name];
      if (Math.hypot(spot.x - sebi.x, spot.z - sebi.z) < spot.far + .1) there ??= now;
      const g = there === undefined ? -1 : (now - there) / 1000;
      if (g >= 0) his = name === 'foundUnder' ? pose('sebi', DOOR.bend, lower(.2 + g * 1.5), smooth(g / .3)) : pose('sebi', DOOR.grab, g < .8 ? g * 1.1 : .88 + (g - .8) * .3, smooth(g / .25));
    }
    return { victim: it.who, sebi: his ?? NONE, caught: theirs };
  };
}
