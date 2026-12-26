// M-095: the thermostat is snatched: who plays, and what of the flat the scene moves. The pictures are in shots.ts.
import * as THREE from 'three/webgpu';
import { reflector } from 'three/tsl';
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
/** M-143: the glass on the end of the hall's divider really reflects in the films: the cameras' own is a still picture of the empty
 *  hall, black in the dark act, with the people's shadows on it. */
/** Drawn, and casting shadows, but not in the mirror (`unseen`). */
const UNSEEN = 20;
function mirror(scene: THREE.Scene) {
  const own = scene.getObjectByName('hall__decor__mirror');
  if (!own) throw new Error('no mirror in the hall');
  const box = new THREE.Box3().setFromObject(own), size = box.getSize(new THREE.Vector3()), at = box.getCenter(new THREE.Vector3());
  const seen = reflector({ bounces: false }), material = new THREE.MeshBasicNodeMaterial({ fog: false });
  // The mirror's own camera leaves UNSEEN out. The spare layer keeps three from resetting the lamps' shadow cameras to it.
  const base = seen.reflector as unknown as { getVirtualCamera(from: THREE.Camera): THREE.Camera }, made = base.getVirtualCamera.bind(base);
  base.getVirtualCamera = (from) => { const eye = made(from); eye.layers.set(0); eye.layers.enable(UNSEEN + 1); return eye; };
  // Glass takes a little of the light.
  material.colorNode = seen.rgb.mul(.86);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.y), material);
  glass.add(seen.target);
  // It faces north, into the hall.
  glass.position.set(at.x, at.y, box.min.z - .004);
  glass.rotation.y = Math.PI;
  glass.name = 'snatch-mirror';
  return glass;
}
/** Sebi in the mirror or not: beside the kitchen's doorway it has no edge to be seen by, and he read as two of him. */
export function unseen({ scene, camera, sebi }: Stage, on: boolean) {
  camera.layers.enable(UNSEEN);
  scene.traverse((it) => { const light = it as THREE.SpotLight; if (light.isLight && light.shadow) light.shadow.camera.layers.enableAll(); });
  sebi.root.traverse((it) => { it.layers.set(on ? UNSEEN : 0); });
}
export type Stage = ReturnType<typeof createTaken>;
export function createTaken({ scene, camera, loan, light, people }: Set) {
  const sebi = new Body(new Puppet(loan.sebi.model, loan.sebi.clips), loan.sebi.clips, loan.sebi.settle);
  for (const mesh of sebi.puppet.meshes) { mesh.frustumCulled = false; mesh.castShadow = !/Eye|Mouth|Short/.test((mesh.material as THREE.Material).name); }
  const bodies = new Map<Character, Body>();
  for (const [who, { puppet, clips }] of people.players) bodies.set(who, new Body(puppet, clips, () => puppet.clothes?.()));
  const root = new THREE.Group();
  root.add(sebi.root, ...[...bodies.values()].map((body) => body.root));
  root.add(mirror(scene));
  scene.add(root);
  const stat = loan.thermostat()!.clone();
  stat.visible = true;
  root.add(stat);
  return { root, scene, camera, light, loan, sebi, bodies, stat, sync: people.sync, THREE };
}
