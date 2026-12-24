// M-095: the thermostat is snatched: who plays, and what of the flat the scene moves. The pictures are in shots.ts.
import * as THREE from 'three';
import type { Character } from '../../shared/constants.ts';
import type { createWorld } from '../../shared/world.ts';
import type { Cast } from '../../host/win/cast.ts';
import { Body } from '../../host/opening/body.ts';
import { Puppet } from '../../host/win/puppet.ts';

export interface Set {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; light: THREE.SpotLight;
  loan: NonNullable<ReturnType<ReturnType<typeof createWorld>['borrow']>>;
  people: ReturnType<Cast['mourn']>;
}
export type Stage = ReturnType<typeof createTaken>;
export function createTaken({ scene, camera, loan, light, people }: Set) {
  const sebi = new Body(new Puppet(loan.sebi.model, loan.sebi.clips), loan.sebi.clips, loan.sebi.settle);
  for (const mesh of sebi.puppet.meshes) { mesh.frustumCulled = false; mesh.castShadow = !/Eye|Mouth|Short/.test((mesh.material as THREE.Material).name); }
  const bodies = new Map<Character, Body>();
  for (const [who, { puppet, clips }] of people.players) bodies.set(who, new Body(puppet, clips, () => puppet.clothes?.()));
  const root = new THREE.Group();
  root.add(sebi.root, ...[...bodies.values()].map((body) => body.root));
  scene.add(root);
  const stat = loan.thermostat()!.clone();
  stat.visible = true;
  root.add(stat);
  return { root, scene, camera, light, loan, sebi, bodies, stat, sync: people.sync, THREE };
}
