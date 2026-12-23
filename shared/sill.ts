// M-055: from inside Baia 2 the only thing to see of the hall: a strip of light under the shut door, and the shadow of two feet in
// it when he stands there. Phones only (their WebGL renderer); one small quad on the floor and a hair of light at the leaf's edge.
import * as THREE from 'three';
import { LOCKUP } from './constants.ts';
import { doors, roomAt } from './level/apartment.ts';
import { eyesKit } from './level/eyes.ts';
import type { Snapshot } from './protocol.ts';

const DEEP = 1;

export function createSill(parent: THREE.Object3D) {
  const { box } = doors.find((door) => door.id === LOCKUP.room)!, inside = box.z + box.d, w = box.w;
  const uniforms = { light: { value: 0 }, feet: { value: .5 }, shade: { value: 0 }, wide: { value: w } };
  const material = eyesKit()?.sill(uniforms) ?? new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 at;\nvoid main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float light; uniform float feet; uniform float shade; uniform float wide; varying vec2 at;
void main() {
  float spill = ( pow( 1.0 - at.y, 3.0 ) + 0.5 * pow( 1.0 - at.y, 1.3 ) ) * smoothstep( 0.0, 0.08, at.x ) * smoothstep( 1.0, 0.92, at.x );
  // Two shoes, a little wider the further their shadow falls into the room.
  float off = ( at.x - feet ) * wide, soft = 0.05 + at.y * 0.07;
  float shoe = max( 1.0 - smoothstep( soft * 0.6, soft * 1.5, abs( off - 0.1 ) ), 1.0 - smoothstep( soft * 0.6, soft * 1.5, abs( off + 0.1 ) ) );
  gl_FragColor = vec4( vec3( 0.86, 0.72, 0.5 ) * spill * light * ( 1.0 - 0.96 * shade * shoe ), 1.0 );
}`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, DEEP), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(box.x + w / 2, .012, inside + DEEP / 2);
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(w, .016), material);
  gap.position.set(box.x + w / 2, .009, inside + .004);
  // The gap is all edge: brightest there.
  const uv = gap.geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0);
  // Across the plane on the floor, 1 is at the leaf: turned round.
  const across = floor.geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < across.count; i++) across.setY(i, 1 - across.getY(i));
  const group = new THREE.Group();
  group.name = 'sill';
  group.add(floor, gap);
  group.visible = false;
  parent.add(group);
  let last: number | undefined;
  return {
    group,
    /** `eye`: whose phone this is. */
    update(state: Snapshot, eye: { x: number; z: number } | undefined, now: number) {
      const dt = last === undefined ? 0 : Math.min(100, Math.max(0, now - last));
      last = now;
      group.visible = !!state.lockup?.shut && state.closed.includes(LOCKUP.room) && !!eye && roomAt(eye) === LOCKUP.room;
      if (!group.visible) { uniforms.shade.value = 0; return; }
      const him = state.sebi && !state.sebi.away && roomAt(state.sebi) === 'hall' ? state.sebi : undefined;
      const far = him ? Math.hypot(him.x - (box.x + w / 2), him.z - box.z) : Infinity, k = 1 - Math.exp(-dt / 160);
      uniforms.light.value += ((far < 2.6 ? .95 : .3) - uniforms.light.value) * k;
      uniforms.shade.value += ((far < 1.1 ? 1 : 0) - uniforms.shade.value) * k;
      if (him) uniforms.feet.value = (him.x - box.x) / w;
    },
  };
}
