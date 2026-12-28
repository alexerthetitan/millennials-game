// M-069: the face of everybody but Sebi (he has his own, M-070): moods, blink, small eye movements, lips. The card's face.js: the numbers
// were tuned by eye on the final faces. In a frame it comes after the driver of the clothes, whose shapes it never touches (OWN).
import type * as THREE from 'three';

const VISEMES = ['viseme_A', 'viseme_B', 'viseme_C', 'viseme_D', 'viseme_E', 'viseme_F', 'viseme_G', 'viseme_H'] as const;
const MOUTH = ['scared_mouth', 'snarl', 'smile_big', 'smile_calm', 'frown_mouth', 'frown'] as const;
const REST = ['brows_scared', 'brows_up', 'brows_angry', 'eyes_wide', 'brows_possessed', 'blink_L', 'blink_R', 'look_L', 'look_R', 'look_U', 'look_D'] as const;
/** The only shapes a face writes. */
export const OWN = [...VISEMES, ...MOUTH, ...REST] as const;
type Shape = typeof OWN[number];
/** Rhubarb's mouth shapes; X: closed, between two words. */
export type Viseme = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'X';

/** `lids`: how far they stay shut between blinks. `blink`: how often, against the usual (0 never). `eyes`: 0 keeps them still. */
interface Look { s: Partial<Record<Shape, number>>; lids?: number; blink?: number; eyes?: number;
  /** M-178: nobody stands there with the mouth open: it is `s`'s as the fright comes and at a deep breath, and in between only so much of it (0 to 1), with these shapes. */
  shut?: { left: number; s: Partial<Record<Shape, number>> } }
export type Mood = 'neutral' | 'happy' | 'amused' | 'scared' | 'panic' | 'worried' | 'angry' | 'surprised' | 'sad' | 'pain' | 'winces' | 'bears' | 'suspicious' | 'asleep';
export const MOODS: Record<Mood, Look> = {
  neutral: { s: {} },
  happy: { s: { smile_big: .95, brows_up: .25 }, lids: .12 },
  amused: { s: { smile_calm: 1, brows_up: .2 }, lids: .08 },
  scared: { s: { brows_scared: 1.35, eyes_wide: 1.15, scared_mouth: 1.05, viseme_D: .2 }, blink: .35, shut: { left: .1, s: { frown_mouth: .7 } } },
  /** Something crawls on them: the mouth open, its corners down. */
  panic: { s: { brows_scared: 1.6, brows_up: 1.4, eyes_wide: 1.15, frown_mouth: 1.6, scared_mouth: .4, viseme_D: 1 }, blink: .35, shut: { left: .12, s: { frown_mouth: 1.3 } } },
  worried: { s: { brows_scared: .8, eyes_wide: .35, frown_mouth: .5 }, blink: 1.4 },
  angry: { s: { brows_angry: 2, snarl: 1.2, frown_mouth: .6, viseme_B: .3 }, lids: .04, blink: .6 },
  surprised: { s: { brows_up: 1.15, eyes_wide: .9, viseme_C: .7 }, blink: .5, shut: { left: .12, s: {} } },
  sad: { s: { brows_scared: .9, frown_mouth: 1.5 }, lids: .2, blink: .8 },
  pain: { s: { brows_angry: 1.1, scared_mouth: .8, brows_scared: .3 }, lids: .8, blink: 0, shut: { left: .25, s: { frown_mouth: .6 } } },
  winces: { s: { brows_angry: .9, brows_scared: .5, frown_mouth: .6 }, lids: 1.15, blink: 0 },
  /** M-130: a pain nobody may hear: eyes squeezed shut, the teeth together. */
  bears: { s: { brows_angry: 1.4, brows_scared: .8, frown_mouth: 1.1, snarl: .9, viseme_B: .35 }, lids: 1.15, blink: 0 },
  suspicious: { s: { brows_angry: .8, frown_mouth: .35 }, lids: .3, blink: .6 },
  asleep: { s: {}, lids: 1, blink: 0, eyes: 0 },
};
const TALKING = new Set<Shape>([...MOUTH, ...VISEMES]);
/** How fast a shape follows, per second. */
const rateOf = (n: Shape) => n.startsWith('viseme') ? 22 : n.startsWith('look') ? 30 : 9;
/** Everything but the lids, which have a clock of their own. */
const EASED = OWN.filter((n) => n !== 'blink_L' && n !== 'blink_R').map((name) => ({ name, rate: rateOf(name) }));
/** M-178, seconds: how long the mouth stays open at a fright, how long it takes to close, and that one so soon after another is still the same fright.
 *  Pain and panic always open it anew.
 *  Then a breath through the mouth, one in so many seconds, no two alike. */
const GASP = { open: .55, close: .4, again: 1, every: 3.4, breath: 1.1 } as const;
const smooth = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
/** How far a frightened mouth is open, 0 to 1, `t` seconds after the fright. `seed`: another breath for each character. */
export function gasp(t: number, seed = 0) {
  const n = Math.floor((t - GASP.open - GASP.close) / GASP.every), odd = (Math.sin((n + 1) * 12.9898 + seed * 78.233) * 43758.5453 % 1 + 1) % 1;
  const at = (t - GASP.open - GASP.close - n * GASP.every - 1 - odd) / GASP.breath;
  return Math.max(1 - smooth((t - GASP.open) / GASP.close), n >= 0 && at > 0 && at < 1 ? (.35 + .25 * odd) * Math.sin(Math.PI * at) ** 2 : 0);
}
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** Seconds: a longer step, or one back, is another moment of a scene and not the next frame. */
const JUMP = .5;

/** The mouth for a line without cues, from its loudness (0 to 1). */
export const mouthFor = (loud: number): Viseme | null => loud < .08 ? null : loud < .35 ? 'B' : loud < .7 ? 'C' : 'D';

export type Face = ReturnType<typeof createFace>;
/** M-178: with the mouth shut again, Klax's calm brows look watchful, not afraid: so much more of them while he is scared. By character, as in CHARACTERS. */
export const BROWS: Partial<Record<string, number>> = { klax: 1.2 };
/** Every mesh of `model` that has a face's shapes. `seed`: another for each character, or they all blink together. `brows`: how much of the frightened ones. */
export function createFace(model: THREE.Object3D, seed: number, brows = 1) {
  const slots = new Map<Shape, [influences: number[], i: number][]>();
  model.traverse((o) => {
    const { morphTargetDictionary: names, morphTargetInfluences: influences } = o as THREE.Mesh;
    if (names && influences) for (const name of OWN) if (names[name] !== undefined) slots.set(name, [...slots.get(name) ?? [], [influences, names[name]]]);
  });
  const value = Object.fromEntries(OWN.map((n) => [n, 0])) as Record<Shape, number>, goal = { ...value };
  let state = (seed * 9301 + 49297) % 233280;
  const random = () => { state = (state * 9301 + 49297) % 233280; return state / 233280; };
  let time = 0, mood: Look = MOODS.neutral, strength = 1, back: { mood: Look; strength: number; at: number } | undefined;
  let viseme: Shape | undefined, talk = 0, talkUntil = 0, lids = 0, blinkAt = 1 + random() * 4, blinking = -1;
  /** Set: every shape but the eyes' own turns follows this fast (per second), not at its own rate. */
  let slow: number | undefined;
  /** When the fright that is still in the face began, and when it was last there. */
  let fright = 0, afraid = -Infinity, before: Look | undefined;
  let gazeX = 0, gazeY = 0, dartX = 0, dartY = 0, dartAt = 1, clock: number | undefined, still = true;

  const face = {
    /** With `seconds` it goes back by itself to the mood before. */
    setMood(name: Mood, how = 1, seconds = 0, pace?: number) {
      slow = pace;
      back = seconds > 0 ? { ...back ?? { mood, strength }, at: time + seconds } : undefined;
      mood = MOODS[name];
      strength = how;
    },
    /** The line's mouth now, frame by frame; null when nothing is said. */
    setViseme(cue: Viseme | null) {
      viseme = cue && cue !== 'X' ? `viseme_${cue}` : undefined;
      if (cue) talkUntil = time + .35;
    },
    /** Where the eyes look, against the head: x -1 left to 1 right, y -1 down to 1 up. */
    look(x: number, y: number) { gazeX = clamp(x); gazeY = clamp(y); },
    update(dt: number) {
      dt = Math.min(dt, .1);
      time += dt;
      if (back && time >= back.at) { ({ mood, strength } = back); back = undefined; }
      const { s, lids: shut = 0, blink: often = 1, eyes = 1, shut: closed } = mood;
      if (closed) { if (time - afraid > GASP.again || mood !== before && (mood === MOODS.pain || mood === MOODS.panic)) fright = time; afraid = time; }
      before = mood;
      const open = closed ? closed.left + (1 - closed.left) * gasp(time - fright, seed) : 1;
      // Talking: the mood stays in the brows and the eyes, the mouth is the line's.
      talk += ((time < talkUntil ? 1 : 0) - talk) * (1 - Math.exp(-dt * 12));
      for (const n of OWN) goal[n] = (TALKING.has(n) ? ((s[n] ?? 0) * open + (closed?.s[n] ?? 0) * (1 - open)) * (1 - .7 * talk) : s[n] ?? 0) * strength;
      if (mood === MOODS.scared) goal.brows_scared *= brows;
      if (viseme) goal[viseme] = Math.max(goal[viseme], .95);
      // Who has no frown for the mouth alone has the whole one.
      if (!slots.has('frown_mouth')) goal.frown = goal.frown_mouth;
      // Small eye movements, wider while scared.
      if (time > dartAt) {
        const a = (s.eyes_wide ?? 0) > .8 ? .3 : .12;
        dartX = (random() - .5) * 2 * a;
        dartY = (random() - .5) * a;
        dartAt = time + .5 + random() * 2;
      }
      const x = eyes * (gazeX + dartX), y = eyes * (gazeY + dartY);
      goal.look_L = Math.max(0, -x); goal.look_R = Math.max(0, x); goal.look_U = Math.max(0, y); goal.look_D = Math.max(0, -y);
      for (const { name, rate } of EASED) value[name] += (goal[name] - value[name]) * (slow === Infinity && !name.startsWith('look') ? 1 : 1 - Math.exp(-dt * (name.startsWith('look') ? rate : slow ?? rate)));
      // A blink: .07 s down, .15 s up, sometimes twice.
      lids += (shut * strength - lids) * (1 - Math.exp(-dt * 9));
      if (often > 0 && blinking < 0 && time > blinkAt) blinking = 0;
      let lid = 0;
      if (blinking >= 0) {
        blinking += dt;
        lid = blinking < .07 ? blinking / .07 : Math.max(0, 1 - (blinking - .07) / .15);
        if (blinking > .22) { blinking = -1; blinkAt = time + (random() < .15 ? .12 : (2.2 + random() * 3.8) / (often || 1)); }
      }
      value.blink_L = value.blink_R = lid = Math.min(1, Math.max(lids, lid));
      for (const [name, at] of slots) {
        // Shapes add up: a wide-open eye gives way while the lid closes.
        const v = name === 'eyes_wide' ? value[name] * (1 - lid) : value[name];
        for (const [influences, i] of at) influences[i] = v < .003 ? 0 : v;
      }
      still = false;
    },
    /** M-174: over the mood, for this frame: an acted face (acted.ts), all of it. The next update() is the mood's again. */
    wear(shapes: Readonly<Record<string, number>>) {
      for (const [name, at] of slots) for (const [influences, i] of at) influences[i] = shapes[name] ?? 0;
    },
    /** The same by a scene's own clock, in seconds: held, it stands still; after a jump the mood is there at once. */
    at(t: number) {
      const dt = clock === undefined ? -1 : t - clock;
      clock = t;
      // A paused round's clock creeps back to its tick (granny/act.ts tickClock): that is held, not a jump.
      if (dt > -JUMP && dt < JUMP) face.update(Math.max(0, dt));
      else for (let i = 0; i < 8; i++) face.update(.1);
    },
    /** Out of the way, all of it, while another face or other eyes are shown. */
    rest() {
      if (still) return;
      still = true;
      viseme = clock = back = undefined;
      mood = MOODS.neutral;
      strength = 1;
      talk = talkUntil = lids = 0;
      afraid = -Infinity;
      blinking = -1;
      for (const n of OWN) value[n] = 0;
      for (const at of slots.values()) for (const [influences, i] of at) influences[i] = 0;
    },
  };
  return face;
}
