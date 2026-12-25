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
import { runFilm, type Reel } from './film.ts';
import { CREDITS_AT, SCARE_AT, sceneSeconds, skipTo, spare, WAKE_AT } from './timeline.ts';
import { createTitles } from './titles.ts';
import type { Playing } from './video.ts';

/** What the camera wall gives: one full-screen picture instead of eight tiles. */
export interface Screen extends Reel {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  set: NonNullable<ReturnType<ReturnType<typeof createWorld>['strike']>>;
  /** Free the renderer, the flat and the cast. */
  dispose(): void;
}

/** `spared`: no scares in this room. `onScare`: once, as his face jumps at them after the credits (M-045). */
export interface SceneOptions { from: number; calm: boolean; spared?: boolean; onScare?: () => void; onAt?: (t: number) => void }

export function playScene(panel: HTMLElement, screen: Screen, people: ReturnType<Cast['take']>, who: readonly Character[],
  { from, calm, spared = false, onScare, onAt }: SceneOptions, onEnd: () => void, onFail: (t: number) => void): Playing {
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
  let scared = false;
  const film = runFilm(screen, {
    name: 'win', from, seconds,
    sound: (at) => playScore(at, wakes ? { cast: who, spared } : undefined),
    next: (t) => wakes && spared ? spare(t) : t,
    // Once he is up nothing better could take over.
    watched: (t) => t < WAKE_AT,
    frame(t) {
      pose(stage, t);
      // Their clothes to that pose.
      set.sebi.settle();
      for (const puppet of [...stage.players.values(), stage.adita, stage.wake?.puppet]) if (puppet?.root.visible) puppet.settle?.(t);
      titles.at(t);
      if (wakes && !spared && !scared && t >= CREDITS_AT + SCARE_AT.from) { scared = true; onScare?.(); }
    },
    free() {
      dropScore();
      try { screen.dispose(); } finally { screen.canvas.remove(); }
    },
    // M-114: he was not ready in time: the video has him, from where the credits end.
    onAt, onEnd: wakes ? onEnd : () => onFail(WAKE_AT), onFail,
  });
  return { skip: () => film.seek((t) => skipTo(t, wakes)), stop: film.stop };
}
