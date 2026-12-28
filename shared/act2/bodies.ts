// M-131: the filmed movements of the red door (tools/moves/door.mjs), over the walk and the run they always have: they look about, dive
// under the bed, put their hands to their mouth; he bends down to the bed or to the curtain and reaches in. Worked out by every screen for
// itself from the snapshot. Where the two stand, and the cameras: stage.ts.
import { LOWER } from '../characters/neck.ts';
import { TICK_MS, type Character } from '../constants.ts';
import { CHASES, type ChaseView } from '../chases.ts';
import type { Intent, Snapshot } from '../protocol.ts';
import type { Catching } from '../players/catching.ts';
import { DOOR, type Catcher, type SlapClip } from '../players/slaps.ts';
import type { SlapPose } from '../players/slapping.ts';
import { EDGE, FOUND, POCKET, SCENES, tears } from './stage.ts';

const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds of DoorBend: his hand on the floor, both down there and his face lowest, on his way up, and upright. */
const BEND = { feels: .95, low: 1.95, last: 2.35, up: 2.9, end: 3.4 } as const;
/** Seconds he is further up than the clip when he turns to go, as after a miss: his arm would go through his own knee. */
const AHEAD = .22;
/** Down there he goes on moving, slowly. */
const lower = (t: number) => Math.max(0, t < BEND.low ? t : Math.min(BEND.last, BEND.low + (t - BEND.low) * .2));
/** Seconds of DoorLook (his): towards the cloth, nearest to it, and once he has looked past it. */
const LOOK = { from: 2.7, near: 3.3 } as const;
/** DoorHush: the second they are highest, how slowly it goes on there, and where their mouth is then (they look along +x). */
const HANDS = { up: .7, slow: .06, mouth: { x: 1.28, z: 2.63 } } as const;
/** How high their mouth is in that clip (metres). */
const MOUTH: Record<Character, number> = { alex: 1.49, rada: 1.57, marica: 1.58, klax: 1.41 };
/** Milliseconds for his face to come up to them when he has heard them. */
const HEARD = 340;
/** Seconds he goes on looking after a miss. */
const STARE = 1.5;
/** Where the camera under the bed is: they look out of it. */
const EYE = [2.894, .13, 2.61] as const;
/** Degrees he bends lower than the filmed man, who had no bed before him. */
const DEEPER = 26;
/** His left hand on the floor. */
const LEANS = [2.55, .05, 3.42] as const;
/** Seconds after he is there: his hand comes, for so long, and shuts. */
const TAKES = { from: .75, over: .45, shut: 1.3 } as const;
/** His right hand on the floor under the edge of the bed, to and fro: `s` seconds after he went down, at `when` of the clip; `nears`: 0-1, he has heard them. */
const feels = (s: number, when: number, nears: number) => {
  const sweep = (s - .9) * 3.2;
  return { at: [3.06 + .12 * Math.sin(sweep) - .1 * nears, .05, 3.28 - .12 * smooth((when - .9) / 1.2) + .05 * nears] as const, fingers: [.25 * Math.cos(sweep), -.12, -1] as const, palm: [0, -1, -.1] as const, elbow: [.8, .5, .3] as const };
};
const NONE: SlapPose = { clip: [], t: 0, weight: 0, x: 0, z: 0, turn: 0 };

export function createDoorBodies(clip: (who: Catcher, name: string) => SlapClip | undefined) {
  /** `from`: the tick the part began; `late`: this page came in the middle of it. */
  let part = '', from = 0, since = 0, start = 0, late = false;
  /** The press of this scene: when it was known (ms) and how it went; when he was within reach. */
  let said: { at: number; hit: boolean } | undefined, there: number | undefined, gone: number | undefined, hush = 0;
  /** `now`: ms on the round's clock. `at`: where somebody is drawn. */
  let at0 = 0;
  return Object.assign(function update(state: Snapshot, now: number, at: (who: Character) => Intent | undefined): Catching | undefined {
    const it: ChaseView | undefined = state.phase === 'playing' && state.moment?.kind === 'chase' && state.moment.id === 'redDoor' ? state.moment : undefined;
    const { sebi } = state;
    if (!it || !sebi) { part = ''; return undefined; }
    const you = at(it.who) ?? state.players.find((p) => p.character === it.who), ago = (tick: number) => now - (state.tick - tick) * TICK_MS;
    if (!part) { said = gone = undefined; hush = 0; }
    const long = (what: string) => (CHASES.redDoor.parts[what] as { ticks: number }).ticks * TICK_MS;
    if (part !== it.part) {
      part = it.part; from = it.at; since = ago(it.at); start = ago(it.since); there = undefined; at0 = 0; late = now - since > 300;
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
      return mine && weight > 0 ? { clip: mine, t: Math.max(0, when), weight, x: on && body ? on.x - body.x : 0, z: on && body ? on.z - body.z : 0, turn: on && body ? wrap(on.yaw - body.yaw) : 0, whole: true, eased: true } : undefined;
    };
    let his: SlapPose | undefined, theirs: SlapPose | undefined;
    if (name === 'steps' || name === 'where') theirs = pose(it.who, DOOR.look, (now - start) / 1000 * .85);
    else if (name === 'dive') theirs = pose(it.who, DOOR.dive, t * .76, 1, { ...SCENES.redDoor.you, yaw: 0 }, you);
    else if (hush && name.startsWith('behind')) {
      // Their hands come up with the press, or too late, and stay there to the end of the scene: he may come back.
      const up = said ? (now - said.at) / 1000 : 0, high = smooth((up - .15) / .4);
      theirs = pose(it.who, DOOR.hush, .05 * Math.sin(now / 450) * (1 - smooth(up / .3)) + Math.min(HANDS.up, .1 + up) + Math.max(0, up + .1 - HANDS.up) * HANDS.slow, 1, { ...POCKET, yaw: -Math.PI / 2 }, you);
      if (theirs) {
        // On the way up the hands go round the belly, not through it: they are broader than the man who was filmed (Marică's arms are long enough: further, his fingers come through the cloth).
        // At the mouth they are held there: every player's mouth is somewhere else.
        const { x, z } = HANDS.mouth, y = MOUTH[it.who] - LOWER[it.who];
        const covers = (side: 1 | -1) => ({ share: 1, shift: [it.who === 'marica' ? .08 : .16, 0, 0] as const, held: high, grasp: { at: [x + (side < 0 ? .06 : 0), y - (side < 0 ? .03 : 0), z] as const, fingers: [.1, .8, -.6 * side] as const, palm: [-1, 0, 0] as const, elbow: [-.7, -1, .45 * side] as const } });
        // Until then he holds his breath badly: his chest goes up and down, he leans away from the face at the cloth and does not let it out of his eyes.
        const face = at('sebi' as Character) ?? sebi, close = smooth((t + (name === 'behindHush' ? 0 : 3)) / .6);
        theirs.work = { upright: 3 * close + 2.2 * Math.sin(now / 330), look: { at: [face.x - .25, 1.6, face.z], share: .55 * close }, holds: {}, hands: { Left: covers(-1), Right: covers(1) } };
      }
    }
    // How long ago he gave it up: they were quiet in time, or he has looked for long enough.
    if (gone === undefined && (said?.hit || name.endsWith('Stare') && t >= STARE)) gone = said?.hit ? said.at : since + STARE * 1000;
    const s = (now - hush) / 1000, off = gone === undefined ? 0 : (now - gone) / 1000;
    if (hush && name.startsWith('under')) {
      // Down, his hand about on the floor, his eyes where it goes; and up. Heard, he turns his face to them and stays.
      const when = said?.hit ? s + AHEAD * smooth((s - 1.4) / .9) : gone === undefined ? lower(s) : lower((gone - hush) / 1000) + off, heard = said && !said.hit ? smooth((now - said.at) / HEARD) * (1 - smooth(off / .4)) : 0;
      his = pose('sebi', DOOR.bend, when, smooth((s - .05) / .3) * (1 - smooth((when - BEND.up) / (BEND.end - BEND.up))));
      if (his) {
        // Palm down on the floor under the edge of the bed, to and fro; the other hand holds him up when he goes lower.
        const down = 1 - smooth((when - BEND.last) / .35), nears = said ? heard * smooth((now - said.at - 300) / 1500) : 0;
        his.work = { bare: true, upright: -(DEEPER + 6 * nears) * smooth((when - .4) / .6) * down, holds: {}, look: { at: [EYE[0] + .3 * Math.sin((nears - .2) * 5) * nears, EYE[1], EYE[2]], share: heard }, hands: {
          Right: { share: 1, held: smooth((when - .5) / .45) * down, loose: .3, grasp: feels(s, when, nears) },
          Left: { share: 1, held: smooth((when - 1.35) / .5) * down, loose: .3, grasp: { at: LEANS, fingers: [-.3, -.1, -1], palm: [0, -1, 0], elbow: [-.8, .5, .3] } } } };
      }
    } else if (name === 'behind') his = pose('sebi', DOOR.look, (t - 3.1) * .9, smooth((t - 3.1) / .4));
    else if (hush && name.startsWith('behind')) {
      // With his face at the cloth, going along it; then he straightens up out of it (further on the filmed man turns round, and so does he by himself).
      // Heard, his face goes to theirs, cloth or not.
      const so = LOOK.from + (gone === undefined ? s : (gone - hush) / 1000) * .22, heard = said && !said.hit ? smooth((now - said.at) / HEARD) * (1 - smooth(off / .4)) : 0;
      his = pose('sebi', DOOR.look, Math.min(LOOK.near, so + off * .3), name === 'behindLeaves' ? 1 - smooth(t / .5) : 1);
      if (his) his.work = { bare: true, upright: 0, holds: {}, look: { at: [1.2, 1.5, 2.65], share: heard }, hands: {} };
    } else if (FOUND[name]) {
      const spot = FOUND[name], was = name === 'foundLow';
      // Down there already, in the same shot: he goes on from there at once.
      if (was) there ??= since;
      if (Math.hypot(spot.x - sebi.x, spot.z - sebi.z) < spot.far + .1) there ??= late ? since : now;
      const g = there === undefined ? -1 : (now - there) / 1000;
      at0 = Math.max(0, g);
      if (g >= 0 && name !== 'foundBehind') {
        // Down (or from where he is already), his eyes on them, and his hand comes at them, opens and closes.
        const bent = hush ? Math.max(.2, Math.min(BEND.low, lower((since - hush) / 1000))) : .2, comes = smooth((g - TAKES.from) / TAKES.over);
        his = pose('sebi', DOOR.bend, lower(bent + g * 1.4), was ? 1 : smooth(g / .3));
        const from = feels((since - hush) / 1000, bent, said ? smooth((since - said.at - 300) / 1500) : 0), to = { at: [EYE[0] + .04, EYE[1] + .05, EYE[2] + .2] as const, fingers: [-.05, .1, -1] as const, palm: [0, -1, -.35] as const, elbow: [.7, .6, .2] as const };
        const over = (k: keyof typeof to) => to[k].map((v, n) => was ? from[k][n] + (v - from[k][n]) * comes : k === 'at' && n === 2 ? v + .3 * (1 - comes) : v) as unknown as readonly [number, number, number];
        if (his) his.work = { bare: true, upright: -DEEPER * smooth((bent + g * 1.4 - .4) / .6), look: { at: EYE, share: was ? smooth((now - (said?.at ?? since)) / HEARD) : smooth((g - .3) / .2) }, holds: { Right: g < TAKES.shut ? 'Open' : 'Fist' },
          hands: {
          Right: { share: 1, held: was ? 1 : comes, grasp: { at: over('at'), fingers: over('fingers'), palm: over('palm'), elbow: over('elbow') } },
          Left: { share: 1, held: was ? 1 : smooth((g - .5) / .5), loose: .3, grasp: { at: LEANS, fingers: [-.3, -.1, -1], palm: [0, -1, 0], elbow: [-.8, .5, .3] } } } };
      } else if (g >= 0) {
        // His right hand closes round the edge of the cloth, where the camera sees it, tears it aside and keeps it; then he looks at them.
        // The hand goes on the way the forearm goes, palm down on the edge: the knuckles are on our side of the cloth.
        const { z } = tears(g), out = Math.max(0, -z / .24);
        his = pose('sebi', DOOR.grab, g < .8 ? g * 1.1 : .88 + (g - .8) * .25, smooth(g / .25));
        // He leans right in, or his arm would be too short for it, and his weight goes with the tear (his feet are not in the picture).
        if (his) { his.x -= .2 * smooth(g / .4); his.z -= .06 * smooth(g / .4) + .12 * out; }
        if (his) his.work = { bare: true, upright: 0, look: { at: [1.12, 1.45, 2.63], share: smooth((g - .1) / .2) },
          holds: { Right: g < .27 ? 'Open' : 'Fist' }, hands: {
          Right: { share: 1, held: smooth(g / .35), grasp: { at: [EDGE.x - .05, 1.36, EDGE.z + z - .03], fingers: [-1, .3 + .15 * out, -.12 - .4 * out], palm: [0, -1, -.45], elbow: [.2, -1, -.6] } } } };
      }
    }
    return { victim: it.who, sebi: his ?? NONE, caught: theirs };
  }, { /** Seconds he has been at the curtain, tearing it aside. */ tearing: () => at0 });
}
