// M-083: the losing scene on the TV, "The morning after": the round's own renderer and flat (monitor.ts lament()), the people loaded during
// the round (win/cast.ts), and a second Sebi whom nothing of the round moves. One clock (win/film.ts) for pictures, words and sound.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import { FROST } from '../../shared/characters/person.ts';
import type { createWorld } from '../../shared/world.ts';
import type { Cast } from '../win/cast.ts';
import { runFilm } from '../win/film.ts';
import { Puppet } from '../win/puppet.ts';
import type { Screen } from '../win/scene.ts';
import type { Playing } from '../win/video.ts';
import { Body } from '../opening/body.ts';
import { createLook } from './look.ts';
import { playScore } from './score.ts';
import { pose, type Lamp, type Stage } from './shots.ts';
import { LOSS_SECONDS, seats, SLAM, type Visit } from './timeline.ts';

/** `spared`: no scares in this room. */
export interface LossOptions { from: number; visit: Visit; calm: boolean; spared: boolean; onAt?: (t: number) => void }

/** The wall it plays on gets everything back (monitor.ts). */
export type LossScreen = Omit<Screen, 'set'> & { set: NonNullable<ReturnType<ReturnType<typeof createWorld>['lend']>> };

export function playLoss(panel: HTMLElement, screen: LossScreen, people: ReturnType<Cast['mourn']>, who: readonly Character[],
  { from, visit, calm, spared, onAt }: LossOptions, onEnd: () => void, onFail: (t: number) => void): Playing {
  const { scene, camera, set } = screen, twin = set.twin();
  if (!twin) throw new Error('no Sebi');
  const sebi = new Body(new Puppet(twin.model, twin.clips), twin.clips, twin.settle);
  for (const mesh of sebi.puppet.meshes) {
    // The skinned bounds lag the pose.
    mesh.frustumCulled = false;
    mesh.castShadow = !/Eye|Mouth|Short/.test((mesh.material as THREE.Material).name);
  }
  const { adita: him, props, sync } = people;
  const adita = new Body(him, him.own, () => him.clothes?.()), bodies = new Map<Character, Body>();
  for (const [character, { puppet, clips }] of people.players) {
    puppet.root.visible = who.includes(character);
    if (puppet.root.visible) bodies.set(character, new Body(puppet, clips, () => puppet.clothes?.()));
  }
  people.stage.add(sebi.root);
  scene.add(people.stage);
  const all = [...bodies.values(), adita, sebi], way = new THREE.Vector3(), colour = new THREE.Color();
  const stage: Stage = {
    people: bodies, seats: seats(who), noses: people.noses, sebi, adita, props, camera, visit, spared,
    hour: set.hour, studio: set.studio, door: set.swing, possess: set.possess,
    lamps(list: readonly Lamp[], dark: boolean) {
      for (const body of all) {
        const light = body.puppet.light;
        if (!light || !body.root.visible) continue;
        const { rest, lamp: ceiling } = light;
        const chest = body.spot('UpperChest');
        // place() has just written the light of a room with its lamp on.
        if (dark) for (const v of ceiling) v.set(0, 0, 0);
        if (dark) for (const v of rest) v.multiplyScalar(.15);
        for (const lamp of list) {
          way.set(...lamp.at).sub(chest);
          const far = Math.max(.3, way.length());
          // What a white surface there sends back.
          colour.copy(lamp.colour).multiplyScalar(lamp.candela / (Math.PI * far * far));
          way.divideScalar(far);
          [.5, .5 * way.x, .5 * way.y, .5 * way.z].forEach((share, i) => { rest[i].x += colour.r * share; rest[i].y += colour.g * share; rest[i].z += colour.b * share; });
        }
      }
    },
    mouth({ id, horror }, t) {
      const line = sync[horror ? 'horror' : 'normal'][id];
      if (!line) return { loud: 0 };
      const shape = line.c.findLast(([at]) => at <= t)?.[1] ?? 'X';
      return { shape: shape === 'X' ? undefined : 'viseme_' + shape, loud: line.e?.[Math.round(t * line.f)] ?? 0 };
    },
  };
  panel.append(screen.canvas);
  const over = createLook(panel, screen.canvas, { visit, spared, calm });
  const film = runFilm(screen, {
    name: 'losing', from, seconds: LOSS_SECONDS,
    sound: (at) => playScore(at, { visit, spared }),
    // Under the black nothing better could take over.
    watched: (t) => t < SLAM,
    frame(t) {
      if (t < SLAM || import.meta.env?.DEV) pose(stage, t);
      if (import.meta.env?.DEV) (globalThis as { __losingEye?: (s: Stage) => void }).__losingEye?.(stage);
      over.at(t);
    },
    free() {
      FROST.value = 0;
      // M-123: the next scene starts from the rest pose. The sounds stay for it: the cast lets go of them.
      for (const body of [...bodies.values(), adita]) { body.relax(); body.puppet.face?.setViseme(null); body.puppet.face?.rest(); }
      twin.dispose();
      sebi.root.removeFromParent();
      try { screen.dispose(); } finally { screen.canvas.remove(); }
    },
    onAt, onEnd, onFail,
  });
  return { skip: film.skip, stop: film.stop };
}
