// Per-room reflection probes (M-021 step 4): each room gets a cube map of itself, rendered once at load from the
// room's middle with the baked lightmaps (one for lights on, one for lights off), prefiltered with PMREM and
// box-projected onto the room's walls, so glossy floors, tiles, chrome and mirrors reflect that room — not a generic
// studio — and go dark with the switch (hunt-1 A10, A24, A25, A29: floor glare and light leaking with lights off).
import * as THREE from 'three';
import { rooms, WALL_HEIGHT, type RoomId } from './apartment.ts';
import { GLOSS, fill, oldLook, TONE } from './look.ts';

export const PROBE_HEIGHT = 1.3;
export const PROBE_SIZE = 128;

export interface ProbeBox { position: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3;
  /** M-143, the cameras' mirror in the hall (`mirrorBox`): 0 in acts 1-2; in act 3 1 while its room is dark, 2 while it is lit. */
  glass?: { value: number } }

/** Probe spots moved off the area's middle: bath 2's middle is 12 cm from the shower cabin, whose wall then filled
 *  every reflection (the mirror showed one flat tan slab). x, z in metres. */
export const PROBE_SPOT: Partial<Record<RoomId, readonly [number, number]>> = { bath2: [5.55, 10.85] };
/** M-040, acts 1-2: in front of the mirror on the hall's divider: from the middle of the hall it showed only itself,
 *  black. Act 3 and ?look=old keep the middle, so such a room has a second pair of probes. */
const NEW_SPOT: Partial<Record<RoomId, readonly [number, number]>> = { hall: [6.85, 5.5] };
const MIDNIGHT = new THREE.Color('#05080d');
/** Where each room's probe stands now; every material's uniform holds this very vector. */
const spots = new Map<RoomId, THREE.Vector3>();
function spotOf(room: RoomId, fresh: boolean) {
  const areas = rooms.find((r) => r.id === room)!.areas, area = areas.reduce((a, b) => (b.w * b.d > a.w * a.d ? b : a));
  return (fresh ? NEW_SPOT[room] : undefined) ?? PROBE_SPOT[room] ?? [area.x + area.w / 2, area.z + area.d / 2] as const;
}
/** The reflections look from the spot their probe was taken at (model.ts setDark: at every flip and switch). */
export function aimProbes() {
  for (const [room, at] of spots) { const [x, z] = spotOf(room, !!TONE.value); at.set(x, PROBE_HEIGHT, z); }
}

/** The room's box for parallax correction and the probe's spot in its middle. L-shaped rooms (the hall) use their
 *  biggest area: its walls are where most of its reflections land. */
export function probeBox(room: RoomId): ProbeBox {
  const areas = rooms.find((r) => r.id === room)!.areas;
  const area = areas.reduce((a, b) => (b.w * b.d > a.w * a.d ? b : a));
  const min = new THREE.Vector3(area.x, 0, area.z);
  const max = new THREE.Vector3(area.x + area.w, WALL_HEIGHT, area.z + area.d);
  const [x, z] = spotOf(room, !!TONE.value);
  const position = spots.get(room) ?? new THREE.Vector3();
  spots.set(room, position.set(x, PROBE_HEIGHT, z));
  return { position, min, max };
}

/** M-143, the cameras: the glass on the end of the hall's divider. In act 3 too it looks from in front of itself, and at the lit
 *  room, as bright as the light the camera sees it by (look.ts GLASS_NIGHT): from the middle of the hall it was a black slab. */
export function mirrorBox(room: RoomId): ProbeBox | undefined {
  const spot = NEW_SPOT[room];
  if (!spot || oldLook()) return undefined;
  const { min, max } = probeBox(room);
  return { position: new THREE.Vector3(spot[0], PROBE_HEIGHT, spot[1]), min, max, glass: { value: 0 } };
}

/** GLSL: intersect the world reflection ray from this fragment with the room box and look the cube map up from the
 *  probe towards that hit point (box projection), so reflections line up with the walls. */
export const PROBE_PARALLAX = /* glsl */ `
uniform vec3 probePosition;
uniform vec3 probeMin;
uniform vec3 probeMax;
uniform float probeInside;
varying vec3 vProbeWorld;
vec3 probeParallax( vec3 r ) {
  // M-040, acts 1-2: what hangs outside the box (the hall's mirror) looks from its edge (kit.ts boxProjected).
  vec3 at = mix( vProbeWorld, clamp( vProbeWorld, probeMin, probeMax ), probeInside );
  vec3 d = mix( r, vec3( 1e-5 ), step( abs( r ), vec3( 1e-5 ) ) );  // no division by an exact zero component
  vec3 hitMax = ( probeMax - at ) / d;
  vec3 hitMin = ( probeMin - at ) / d;
  vec3 far = max( hitMax, hitMin );
  float t = min( min( far.x, far.y ), far.z );
  return normalize( at + r * max( t, 0.0 ) - probePosition );
}
`;

/** Patch a MeshStandardMaterial's shader for box projection (call from onBeforeCompile). */
export function boxProject(shader: THREE.WebGLProgramParametersWithUniforms, box: ProbeBox) {
  shader.uniforms.probePosition = { value: box.position };
  shader.uniforms.probeMin = { value: box.min };
  shader.uniforms.probeMax = { value: box.max };
  shader.uniforms.probeInside = box.glass ? { value: 1 } : TONE;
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

/** What a probe capture needs from the renderer: WebGL's classes by default, WebGPU's from the TV's kit
 *  (shared/gpu/kit.ts), so this file never imports three/webgpu (the phones load it too). */
export interface ProbeTools {
  /** Cube size in pixels (PROBE_SIZE if not given). */
  size?: number;
  cubeTarget(size: number): THREE.RenderTarget & { texture: THREE.Texture };
  /** PMREM filtering (TV). Without it each probe is its own mipmapped cube target (phones: MeshBasic reads plain
   *  cube maps, and blurs by mip bias). */
  pmrem?(renderer: unknown): { fromCubemap(texture: THREE.Texture): THREE.RenderTarget; dispose(): void };
}

export const WEBGL_PROBE_TOOLS: ProbeTools = {
  cubeTarget: (size) => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }),
  pmrem: (renderer) => new THREE.PMREMGenerator(renderer as THREE.WebGLRenderer),
};

/** Phones (M-021 step 6): 64 px sRGB 8-bit cubes with mipmaps, 16 of them ≈ 2 MB of GPU memory. */
export const PHONE_PROBE_SIZE = 64;
export const PHONE_PROBE_TOOLS: ProbeTools = {
  size: PHONE_PROBE_SIZE,
  cubeTarget: (size) => new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace }),
};

/** Patch a phone MeshBasicMaterial for its room's probe (call from onBeforeCompile): the reflection is computed per
 *  fragment from the face normal (the phone GLB carries no normals: pack.mjs drops them, MeshBasic needs none;
 *  every glossy surface that matters is flat), box-projected, and
 *  blurred by `blur` mip levels for rough surfaces. `fresnel` 1 (lacquer, tiles, glass): Schlick from F0 0.04, so
 *  the reflection shows at grazing angles and not as a haze over a surface seen head-on; 0 (mirrors, metal): flat.
 *  Only active once the material has its envMap. */
/** M-040: glossy pieces bring their normals now (pack.mjs), so a round tap is round; what has none keeps the face's.
 *  `metal`: in acts 1-2 it shows only the room, tinted with this colour (needs the look's `newLook`, torchPatch). */
export function phoneReflect(shader: THREE.WebGLProgramParametersWithUniforms, box: ProbeBox, blur: number,
  fresnel: number, metal?: THREE.Color) {
  shader.uniforms.probeMetal = { value: metal ?? new THREE.Color(0, 0, 0) };
  shader.uniforms.gloss = GLOSS;
  shader.uniforms.probeMetalShare = { value: metal ? .94 : 0 };
  shader.uniforms.probePosition = { value: box.position };
  shader.uniforms.probeMin = { value: box.min };
  shader.uniforms.probeMax = { value: box.max };
  shader.uniforms.probeInside = TONE;
  shader.uniforms.probeBlur = { value: blur };
  shader.uniforms.probeRough = { value: Math.max(.12, blur / 10) };
  shader.uniforms.probeFresnel = { value: fresnel };
  const vertex = '#include <envmap_vertex>';
  const lookup = 'vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );';
  const reflect = 'vec3 reflectVec = vReflect;';
  const chunk = THREE.ShaderChunk.envmap_fragment;
  if (!chunk.includes(lookup) || !chunk.includes(reflect)) throw new Error('probes: three changed envmap_fragment');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vProbeWorld;\nvarying vec3 vProbeNormal;')
    .replace(vertex, `${vertex}
#ifdef USE_ENVMAP
  vProbeNormal = mat3( modelMatrix ) * normal;
  vProbeWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
#endif`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${PROBE_PARALLAX}\nuniform float probeBlur;\nuniform float probeRough;\nuniform float probeFresnel;\nuniform vec3 probeMetal;\nuniform float probeMetalShare;\nuniform float gloss;\nvarying vec3 vProbeNormal;`)
    .replace('#include <envmap_fragment>', chunk
      .replace(reflect, `vec3 probeView = normalize( vProbeWorld - cameraPosition );
		// Face normal from the screen-space derivatives of the world position, turned toward the viewer.
		vec3 probeN = normalize( cross( dFdx( vProbeWorld ), dFdy( vProbeWorld ) ) );
		if ( newLook > 0.5 && dot( vProbeNormal, vProbeNormal ) > 1e-6 ) probeN = normalize( vProbeNormal );
		probeN = dot( probeN, probeView ) > 0.0 ? - probeN : probeN;
		float probeFres = mix( 1.0, 0.04 + 0.96 * pow( max( 1.0 - abs( dot( probeView, probeN ) ), 0.0 ), 5.0 ), probeFresnel );
		vec3 reflectVec = probeParallax( reflect( probeView, probeN ) );
		// M-033: the torch on tiles and lacquer in act 3, uneven as a wall that was never wiped.
		if ( wet * torch * probeFresnel > 0.0 ) {
			vec3 smear = texture2D( grainMap, vGrain.xy * 0.31 + vGrain.z * 0.31, 2.0 ).rgb + texture2D( grainMap, vGrain.zy * 0.13, 1.0 ).rgb - 1.0;
			vec3 wetN = normalize( ( viewMatrix * vec4( probeN, 0.0 ) ).xyz + smear.r * vec3( 0.05, 0.05, 0.0 ) );
			outgoingLight += torchTint * torch * torchBeam * wet * 0.7 * torchShine( vTorch, wetN, clamp( probeRough * 2.0 + smear.r * 0.3, 0.22, 0.7 ) );
		}`)
      .replace(lookup, '// A slow phone (client/lighter.ts) drops the added shine of tiles and lacquer in acts 1-2; mirrors and metal stay.\n		vec4 envRaw = probeFresnel < 0.5 || probeMetalShare > 0.0 || gloss > 0.5 || newLook < 0.5 ? textureCube( envMap, envMapRotation * reflectVec, probeBlur ) : vec4( 0.0 );\n\t\tvec4 envColor = envRaw * probeFres;')
      .replace(/#endif\s*$/, '\toutgoingLight = mix( outgoingLight, envRaw.rgb * probeMetal, probeMetalShare * newLook );\n#endif\n'));
}

/** Phones: before each room's capture show only that room and the rooms behind its doors (null: show all again).
 *  The walls hide the rest anyway; skipping them cuts the 96 small renders' draws. */
export type ProbeShow = (room: RoomId | null) => void;

/** `old`: the lit rooms as act 3 shows them (M-040: acts 1-2 have another look), for the fuse. */
export type ProbeState = 'on' | 'off' | 'old';
/** `oldOff`: act 3's dark room: from its own spot (NEW_SPOT), and with the night behind the windows (M-033: metal and glass
 *  reflected the winter afternoon in the dark). */
export type ProbeSet = Record<'on' | 'off', THREE.Texture> & { old?: THREE.Texture; oldOff?: THREE.Texture };
export interface Probes {
  get(room: RoomId): ProbeSet | undefined;
  dispose(): void;
}

/** Render every room's probe for both switch states. `stage` puts the flat in one; the caller restores it.
 *  The materials must not reflect anything yet (no feedback, no studio light caught in the probes): baked ones at
 *  envMapIntensity 0. `environment` lights the unbaked parts (door leaves) in the lit state only; with the lights
 *  off they stay black in the probe, so nothing bright comes back through reflections. `background`: what the
 *  windows show (daylight). */
export function renderProbes(renderer: THREE.WebGLRenderer, root: THREE.Object3D, ids: RoomId[],
  stage: (state: ProbeState, night?: boolean) => void, environment?: THREE.Texture, background = new THREE.Color(0),
  tools: ProbeTools = WEBGL_PROBE_TOOLS, show?: ProbeShow): Probes {
  const size = tools.size ?? PROBE_SIZE;
  // With PMREM one capture target is filtered into a new one per probe; without, every probe keeps its own target.
  const shared = tools.pmrem ? tools.cubeTarget(size) : undefined;
  const camera = new THREE.CubeCamera(.05, 40, (shared ?? tools.cubeTarget(size)) as THREE.WebGLCubeRenderTarget);
  const first = camera.renderTarget;
  let used = false;
  const pmrem = tools.pmrem?.(renderer);
  const scene = new THREE.Scene();
  scene.background = background;
  const parent = root.parent;
  scene.add(root);
  const maps = new Map<RoomId, ProbeSet>();
  const targets: THREE.RenderTarget[] = [];
  try {
  for (const step of oldLook() ? ['on', 'off'] as const : ['on', 'off', 'old', 'oldOff'] as const) {
    const some = ids, state = step === 'oldOff' ? 'off' : step;
    if (!some.length) continue;
    stage(state, step === 'oldOff');
    scene.background = step === 'oldOff' ? MIDNIGHT : background;
    // Door leaves and frames at the strength the game draws them (M-025 step 1).
    scene.environmentIntensity = fill().environment;
    scene.environment = state === 'off' ? null : environment ?? null;
    for (const room of some) {
      show?.(room);
      const [x, z] = spotOf(room, !oldLook() && (step === 'on' || step === 'off'));
      camera.position.set(x, PROBE_HEIGHT, z);
      camera.updateMatrixWorld(true);
      if (!shared) {
        camera.renderTarget = (used ? tools.cubeTarget(size) : first) as THREE.WebGLCubeRenderTarget;
        used = true;
      }
      camera.update(renderer, scene);
      const probe = pmrem ? pmrem.fromCubemap(camera.renderTarget.texture) : camera.renderTarget;
      targets.push(probe);  // disposing only .texture would leave its framebuffer behind
      probe.texture.name = `probe-${room}-${step}`;
      if (!maps.has(room)) maps.set(room, {} as ProbeSet);
      maps.get(room)![step] = probe.texture;
    }
  }
  } catch (error) {
    for (const t of targets) t.dispose();
    throw error;
  } finally {
    show?.(null);
    scene.remove(root);
    if (parent) parent.add(root);
    pmrem?.dispose();
    shared?.dispose();
  }
  return { get: (room) => maps.get(room), dispose() { for (const t of targets) t.dispose(); } };
}
