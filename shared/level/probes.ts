// Per-room reflection probes (M-021 step 4): each room gets a cube map of itself, rendered once at load from the
// room's middle with the baked lightmaps (one for lights on, one for lights off), prefiltered with PMREM and
// box-projected onto the room's walls, so glossy floors, tiles, chrome and mirrors reflect that room — not a generic
// studio — and go dark with the switch (hunt-1 A10, A24, A25, A29: floor glare and light leaking with lights off).
import * as THREE from 'three';
import { rooms, WALL_HEIGHT, type RoomId } from './apartment.ts';

export const PROBE_HEIGHT = 1.3;
export const PROBE_SIZE = 128;

export interface ProbeBox { position: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3 }

/** Probe spots moved off the area's middle: bath 2's middle is 12 cm from the shower cabin, whose wall then filled
 *  every reflection (the mirror showed one flat tan slab). x, z in metres. */
export const PROBE_SPOT: Partial<Record<RoomId, readonly [number, number]>> = { bath2: [5.55, 10.85] };

/** The room's box for parallax correction and the probe's spot in its middle. L-shaped rooms (the hall) use their
 *  biggest area: its walls are where most of its reflections land. */
export function probeBox(room: RoomId): ProbeBox {
  const areas = rooms.find((r) => r.id === room)!.areas;
  const area = areas.reduce((a, b) => (b.w * b.d > a.w * a.d ? b : a));
  const min = new THREE.Vector3(area.x, 0, area.z);
  const max = new THREE.Vector3(area.x + area.w, WALL_HEIGHT, area.z + area.d);
  const [x, z] = PROBE_SPOT[room] ?? [area.x + area.w / 2, area.z + area.d / 2];
  const position = new THREE.Vector3(x, PROBE_HEIGHT, z);
  return { position, min, max };
}

/** GLSL: intersect the world reflection ray from this fragment with the room box and look the cube map up from the
 *  probe towards that hit point (box projection), so reflections line up with the walls. */
export const PROBE_PARALLAX = /* glsl */ `
uniform vec3 probePosition;
uniform vec3 probeMin;
uniform vec3 probeMax;
varying vec3 vProbeWorld;
vec3 probeParallax( vec3 r ) {
  vec3 d = mix( r, vec3( 1e-5 ), step( abs( r ), vec3( 1e-5 ) ) );  // no division by an exact zero component
  vec3 hitMax = ( probeMax - vProbeWorld ) / d;
  vec3 hitMin = ( probeMin - vProbeWorld ) / d;
  vec3 far = max( hitMax, hitMin );
  float t = min( min( far.x, far.y ), far.z );
  return normalize( vProbeWorld + r * max( t, 0.0 ) - probePosition );
}
`;

/** Patch a MeshStandardMaterial's shader for box projection (call from onBeforeCompile). */
export function boxProject(shader: THREE.WebGLProgramParametersWithUniforms, box: ProbeBox) {
  shader.uniforms.probePosition = { value: box.position };
  shader.uniforms.probeMin = { value: box.min };
  shader.uniforms.probeMax = { value: box.max };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vProbeWorld;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvProbeWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
  const radiance = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
  const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
  if (!chunk.includes(radiance)) throw new Error('probes: three changed getIBLRadiance');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${PROBE_PARALLAX}`)
    .replace('#include <envmap_physical_pars_fragment>', chunk.replace(radiance, `${radiance}\n\t\t\treflectVec = probeParallax( reflectVec );`));
}

export interface Probes {
  get(room: RoomId): Record<'on' | 'off', THREE.Texture> | undefined;
  dispose(): void;
}

/** Render every room's probe for both switch states. `setDark` switches the lightmaps; the caller restores them.
 *  The materials must not reflect anything yet (no feedback, no studio light caught in the probes): baked ones at
 *  envMapIntensity 0. `environment` lights the unbaked parts (door leaves) in the lit state only; with the lights
 *  off they stay black in the probe, so nothing bright comes back through reflections. `background`: what the
 *  windows show (daylight). */
export function renderProbes(renderer: THREE.WebGLRenderer, root: THREE.Object3D, ids: RoomId[],
  setDark: (dark: readonly string[]) => void, environment?: THREE.Texture, background = new THREE.Color(0)): Probes {
  const target = new THREE.WebGLCubeRenderTarget(PROBE_SIZE, { type: THREE.HalfFloatType, generateMipmaps: false });
  const camera = new THREE.CubeCamera(.05, 40, target);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  scene.background = background;
  const parent = root.parent;
  scene.add(root);
  const maps = new Map<RoomId, Record<'on' | 'off', THREE.Texture>>();
  const targets: THREE.WebGLRenderTarget[] = [];
  for (const state of ['on', 'off'] as const) {
    setDark(state === 'on' ? [] : ids);
    scene.environment = state === 'on' ? environment ?? null : null;
    for (const room of ids) {
      camera.position.copy(probeBox(room).position);
      camera.updateMatrixWorld(true);
      camera.update(renderer, scene);
      const filtered = pmrem.fromCubemap(target.texture);
      targets.push(filtered);  // disposing only .texture would leave its framebuffer behind
      filtered.texture.name = `probe-${room}-${state}`;
      if (!maps.has(room)) maps.set(room, {} as Record<'on' | 'off', THREE.Texture>);
      maps.get(room)![state] = filtered.texture;
    }
  }
  scene.remove(root);
  if (parent) parent.add(root);
  pmrem.dispose();
  target.dispose();
  return { get: (room) => maps.get(room), dispose() { for (const t of targets) t.dispose(); } };
}
