// M-037: the win scene on the TV: the round's own renderer and flat (monitor.ts film()), the people loaded during the
// round (cast.ts), one clock for the shots, the words and the sound.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { createWorld } from '../../shared/world.ts';
import type { Cast } from './cast.ts';
import { Puppet } from './puppet.ts';
import { dropScore, playScore } from './score.ts';
import { pose, type Stage } from './shots.ts';
import { createPace, skipTo, WIN_SECONDS } from './timeline.ts';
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

export function playScene(panel: HTMLElement, screen: Screen, people: ReturnType<Cast['take']>, who: readonly Character[],
  { from, calm }: { from: number; calm: boolean }, onEnd: () => void, onFail: (t: number) => void): Playing {
  const { scene, camera, set } = screen;
  const sebi = new Puppet(set.sebi.model, set.sebi.clips, set.sebi.mixer);
  for (const [character, puppet] of people.players) puppet.root.visible = who.includes(character);
  people.stage.add(sebi.root);
  scene.add(people.stage);
  const faces = sebi.meshes.filter((mesh) => mesh.morphTargetDictionary);
  const body = (mesh: THREE.Mesh) => /Body|Hands/.test((mesh.material as THREE.Material).name);
  const stage: Stage = {
    cast: who, camera, calm, sebi, adita: people.adita, props: people.props,
    players: new Map([...people.players].filter(([character]) => who.includes(character))),
    lights(dark, torch) { set.lights(dark, torch); set.sebi.possess(dark); },
    door: set.door,
    face(morphs) {
      for (const mesh of faces) for (const [name, i] of Object.entries(mesh.morphTargetDictionary!)) mesh.morphTargetInfluences![i] = morphs[name] ?? 0;
    },
    mouth(id, t) {
      const line = people.sync[id];
      if (t < 0 || t > line.d) return {};
      return { ['viseme_' + (line.c.findLast(([at]) => at <= t)?.[1] ?? 'X')]: 1 };
    },
    headless(on) { for (const mesh of sebi.meshes) mesh.visible = !on || body(mesh); },
  };
  panel.append(screen.canvas);
  const titles = createTitles(panel, true);
  let active = true, t = from;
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
    hush = playScore(at);
  }
  screen.lost(fail);
  screen.start((now) => {
    if (!active) return;
    try {
      // The clock starts with the first picture, not before it.
      if (zero === undefined) begin(now, from);
      t = (now - zero!) / 1000;
      if (t >= WIN_SECONDS) { stop(); onEnd(); return; }
      const fps = pace.frame(now);
      if (fps !== undefined) {
        screen.canvas.dataset.fps = fps.toFixed(1);
        if (fps < TOO_SLOW.fps && !document.hidden) { fail(`${fps.toFixed(1)} fps`); return; }
      }
      if (import.meta.env?.DEV) {
        // Dev: the screenshots and the tests hold the clock at a moment.
        const hold = (globalThis as { __winHold?: number }).__winHold;
        if (hold !== undefined) t = hold;
        screen.canvas.dataset.t = t.toFixed(2);
      }
      pose(stage, t);
      titles.at(t);
    } catch (error) { fail(error); }
  });
  return {
    skip() {
      if (!active) return;
      const to = skipTo(t);
      if (to === undefined) { stop(); onEnd(); }
      else { t = to; begin(performance.now(), to); }
    },
    stop,
  };
}
