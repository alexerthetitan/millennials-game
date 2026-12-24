// M-076: the opening scene on the TV: the camera wall's own renderer and flat (monitor.ts), the people of the win scene (win/cast.ts)
// and a second Sebi, before the round begins. Everything is given back afterwards: the round starts as if nothing had been there.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import { openingAt, openingPlan } from '../../shared/opening.ts';
import type { createWorld } from '../../shared/world.ts';
import type { Cast } from '../win/cast.ts';
import { runFilm, type Reel } from '../win/film.ts';
import { Puppet } from '../win/puppet.ts';
import type { Playing } from '../win/video.ts';
import { Body } from './body.ts';
import { createLook } from './look.ts';
import { createProps } from './props.ts';
import { playScore } from './score.ts';
import { pose, type Stage } from './shots.ts';

export interface Set {
  /** The wall's own box: the words and the frost go over its picture. */
  host: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  loan: NonNullable<ReturnType<ReturnType<typeof createWorld>['borrow']>>;
  people: ReturnType<Cast['people']>;
}
export interface OpeningEvents { onStart(): void; onEnd(): void; onFail(t: number): void }
export type OpeningScene = ReturnType<typeof createOpeningScene>;

/** The soft light on the people, for the video's lamp beside the camera: warm, then cold. In the unit of characters/light.ts. */
const FILL = { warm: new THREE.Color(.2, .165, .13), cold: new THREE.Color(.12, .165, .22), chest: 1.1 } as const;

export function createOpeningScene({ host, scene, camera, loan, people }: Set, who: readonly Character[]) {
  const plan = openingPlan(who), root = new THREE.Group(), props = createProps();
  const sebi = new Body(new Puppet(loan.sebi.model, loan.sebi.clips), loan.sebi.clips, loan.sebi.settle);
  const bodies = new Map(who.map((character) => {
    const { puppet, clips } = people.players.get(character)!;
    return [character, new Body(puppet, clips, () => puppet.clothes?.())];
  }));
  for (const mesh of sebi.puppet.meshes) mesh.frustumCulled = false;
  root.add(props.root, sebi.root, ...[...bodies.values()].map((body) => body.root));
  const fill = new THREE.Color(), way = new THREE.Vector3();
  const stage: Stage = {
    people: bodies, sebi, props, camera,
    light(room, from, cold) {
      loan.room(room);
      // The camera wall's picture is flatter than the video's, and Marica's room has no lamp on.
      host.style.setProperty('--gain', room === 'gaming' ? '1.45' : '1.1');
      fill.copy(FILL.warm).lerp(FILL.cold, cold);
      for (const body of [...bodies.values(), sebi]) {
        const rest = body.puppet.light?.rest;
        if (!rest || !body.root.visible) continue;
        // place() has just written the room's own light there.
        way.copy(from).sub(body.root.position).setY(from.y - FILL.chest).normalize();
        [.5, .5 * way.x, .5 * way.y, .5 * way.z].forEach((share, i) => { rest[i].x += fill.r * share; rest[i].y += fill.g * share; rest[i].z += fill.b * share; });
      }
    },
    mouth(id, t) {
      const line = people.sync[id];
      if (!line || t < 0 || t > line.d) return { level: 0 };
      const shape = line.c.findLast(([at]) => at <= t)?.[1] ?? 'X';
      return { shape: 'viseme_' + shape, level: shape === 'X' ? 0 : .8 };
    },
  };
  const look = createLook(host, plan);
  scene.add(root);
  host.classList.add('opening');
  let gone = false;
  // Dev: the pictures of the hands (logs/m076/hands.ts) move the camera after the shot has.
  const frame = (t: number) => {
    const { cut, whole } = openingAt(plan, t);
    pose(stage, cut, whole);
    if (import.meta.env?.DEV) (globalThis as { __openingEye?: (s: Stage) => void }).__openingEye?.(stage);
    look.at(t);
  };
  return {
    plan,
    /** Draw a picture of every shot behind the loading screen: whatever is new to the GPU is new here. False: stopped. */
    async rehearse(draw: () => void) {
      for (const { from, to } of plan.cuts) {
        if (gone) return false;
        frame((from + to) / 2);
        draw();
        await new Promise<void>((done) => requestAnimationFrame(() => done()));
      }
      if (!gone) frame(0);
      return !gone;
    },
    play(reel: Reel, { onStart, onEnd, onFail }: OpeningEvents): Playing {
      const film = runFilm(reel, { name: 'opening', from: 0, seconds: plan.seconds, frame, sound: (at) => playScore(plan, at), onStart, onEnd, onFail,
        // The last picture stays until the round takes the wall.
        free() { /* dispose() */ } });
      return { skip: film.skip, stop: film.stop };
    },
    dispose() {
      if (gone) return;
      gone = true;
      host.classList.remove('opening');
      look.dispose();
      for (const body of bodies.values()) { body.relax(); body.puppet.face?.setViseme(null); body.puppet.face?.rest(); people.back(body.root); }
      scene.remove(root);
      props.dispose();
      loan.back();
    },
  };
}
