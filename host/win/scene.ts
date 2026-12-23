// M-037: the win scene on the TV: the round's own renderer and flat (monitor.ts film()), the people loaded during the
// round (cast.ts), one clock for the shots, the words and the sound.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { createWorld } from '../../shared/world.ts';
import type { Cast } from './cast.ts';
import { isBody, isFace } from '../../shared/sebi/rig.ts';
import { Puppet } from './puppet.ts';
import { dropScore, playScore } from './score.ts';
import { pose, type Stage } from './shots.ts';
import { AFTER, createPace, CREDITS_AT, SCARE_AT, sceneSeconds, skipTo, spare } from './timeline.ts';
import { createTitles } from './titles.ts';
import type { Playing } from './video.ts';

/** What the camera wall gives: one full-screen picture instead of eight tiles. */
export interface Screen {
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  set: NonNullable<ReturnType<ReturnType<typeof createWorld>['strike']>>;
  /** Run `frame` on every animation frame, then draw the camera's picture. */
  start(frame: (now: number) => void): void;
  /** Called when the GPU goes away or a picture cannot be drawn. */
  lost(callback: (reason: unknown) => void): void;
  /** Free the renderer, the flat and the cast. */
  dispose(): void;
}
/** Slower than this over a whole window, the video looks better. */
const TOO_SLOW = { fps: 20, windowMs: 2500 } as const;

/** `spared`: no scares in this room. `onScare`: once, as his face jumps at them after the credits (M-045). */
export interface SceneOptions { from: number; calm: boolean; spared?: boolean; onScare?: () => void }

export function playScene(panel: HTMLElement, screen: Screen, people: ReturnType<Cast['take']>, who: readonly Character[],
  { from, calm, spared = false, onScare }: SceneOptions, onEnd: () => void, onFail: (t: number) => void): Playing {
  const { scene, camera, set } = screen;
  const sebi = new Puppet(set.sebi.model, set.sebi.clips, set.sebi.mixer);
  for (const [character, puppet] of people.players) puppet.root.visible = who.includes(character);
  people.stage.add(sebi.root);
  scene.add(people.stage);
  const faces = sebi.meshes.filter((mesh) => mesh.morphTargetDictionary && isFace(mesh));
  const stage: Stage = {
    cast: who, camera, calm, spared, wake: people.wake, sebi, adita: people.adita, props: people.props,
    players: new Map([...people.players].filter(([character]) => who.includes(character))),
    lights(dark, torch, from, at) { set.lights(dark, torch, from, at); set.sebi.possess(dark); },
    door: set.door,
    face(morphs) {
      for (const mesh of faces) for (const [name, i] of Object.entries(mesh.morphTargetDictionary!)) mesh.morphTargetInfluences![i] = morphs[name] ?? 0;
    },
    mouth(id, t) {
      const line = people.sync[id];
      if (t < 0 || t > line.d) return {};
      return { ['viseme_' + (line.c.findLast(([at]) => at <= t)?.[1] ?? 'X')]: 1 };
    },
    headless(on) { for (const mesh of sebi.meshes) mesh.visible = !on || isBody(mesh); },
  };
  panel.append(screen.canvas);
  const titles = createTitles(panel, people.wake && { spared, calm });
  const wakes = !!people.wake, seconds = sceneSeconds(wakes);
  screen.canvas.dataset.after = wakes ? 'wake' : 'none';
  let active = true, t = from, scared = false;
  let zero: number | undefined;
  let hush = () => {};
  const pace = createPace(TOO_SLOW.windowMs);
  const shown = () => pace.restart(performance.now());
  document.addEventListener('visibilitychange', shown);

  function stop() {
    if (!active) return;
    active = false;
    document.removeEventListener('visibilitychange', shown);
    hush();
    dropScore();
    // A renderer that cannot even be freed must not keep the recap or the video from opening.
    try { screen.dispose(); } catch (error) { console.warn('win scene: not freed', error); }
    screen.canvas.remove();
  }
  function fail(reason: unknown) {
    if (!active) return;
    console.warn('win scene: the video takes over', reason);
    stop();
    onFail(t);
  }
  function begin(now: number, at: number) {
    hush();
    zero = now - at * 1000;
    pace.restart(now);
    hush = playScore(at, wakes ? { cast: who, spared } : undefined);
  }
  screen.lost(fail);
  screen.start((now) => {
    if (!active) return;
    try {
      // The clock starts with the first picture, not before it.
      if (zero === undefined) begin(now, from);
      t = (now - zero!) / 1000;
      if (wakes && spared && spare(t) !== t) { t = spare(t); begin(now, t); }
      if (t >= seconds) { stop(); onEnd(); return; }
      const fps = pace.frame(now);
      if (fps !== undefined) {
        screen.canvas.dataset.fps = fps.toFixed(1);
        // Once he is up nothing better could take over.
        if (fps < TOO_SLOW.fps && !document.hidden && t < CREDITS_AT + AFTER.wake) { fail(`${fps.toFixed(1)} fps`); return; }
      }
      if (import.meta.env?.DEV) {
        // Dev: the screenshots and the tests hold the clock at a moment.
        const hold = (globalThis as { __winHold?: number }).__winHold;
        if (hold !== undefined) t = hold;
        screen.canvas.dataset.t = t.toFixed(2);
      }
      pose(stage, t);
      // Their clothes to that pose.
      set.sebi.settle();
      for (const puppet of [...stage.players.values(), stage.adita, stage.wake?.puppet]) if (puppet?.root.visible) puppet.settle?.(t);
      titles.at(t);
      if (wakes && !spared && !scared && t >= CREDITS_AT + SCARE_AT.from) { scared = true; onScare?.(); }
    } catch (error) { fail(error); }
  });
  return {
    skip() {
      if (!active) return;
      const to = skipTo(t, wakes);
      if (to === undefined) { stop(); onEnd(); }
      else { t = to; begin(performance.now(), to); }
    },
    stop,
  };
}
