// M-071: the players blink, and their lips can follow a line. Kept small and apart: M-069 replaces it with its own face layer.
// It writes blink_* and viseme_* only; the shapes of the clothes are driver.ts's.
import type * as THREE from 'three';

const VISEMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
/** Rhubarb's mouth shapes; X: closed. */
export type Viseme = typeof VISEMES[number] | 'X';
/** Seconds: one blink in every span of this length, somewhere in it; the lid down, and up again. */
const SPAN = 4, DOWN = .07, UP = .13;
const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/** 0 open to 1 shut, `t` in seconds. By the clock alone, so a held or skipped scene has the same face; another `seed`, other times. */
export function blink(t: number, seed: number) {
  const span = Math.floor(t / SPAN), at = t - span * SPAN - noise(span + seed * 31.7) * (SPAN - DOWN - UP);
  return at < 0 || at > DOWN + UP ? 0 : at < DOWN ? at / DOWN : 1 - (at - DOWN) / UP;
}

export function createFace(model: THREE.Object3D, seed: number) {
  const slots = new Map<string, [influences: number[], i: number][]>();
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    for (const [name, i] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      if (!/^(blink|viseme)_/.test(name)) continue;
      if (!slots.has(name)) slots.set(name, []);
      slots.get(name)!.push([mesh.morphTargetInfluences!, i]);
    }
  });
  const set = (name: string, value: number) => { for (const [influences, i] of slots.get(name) ?? []) influences[i] = value; };
  const open = new Map(VISEMES.map((v) => [v, 0]));
  /** `t` seconds on any clock, `dt` since the last call: a mouth shape comes and goes within about .1 s. */
  return (t: number, dt = 0, mouth: Viseme = 'X') => {
    const lid = blink(t, seed), k = 1 - Math.exp(-dt * 18);
    set('blink_L', lid);
    set('blink_R', lid);
    for (const [v, was] of open) {
      const to = Number(v === mouth), now = Math.abs(to - was) < .004 ? to : was + (to - was) * k;
      if (now === was) continue;
      open.set(v, now);
      set('viseme_' + v, now);
    }
  };
}
