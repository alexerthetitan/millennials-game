// M-040 A4: what the windows show in acts 1 and 2: Xer's photo of the blocks across the street, far away.
// One sheet just outside every window frame; each pixel looks the photo up by the direction it is seen in, so the view
// stays put while the camera moves (no parallax, like something 60 m away) and one small picture serves every window,
// on the TV and on the phones. ?look=old hides the sheets and shows the plain sky colour as before; act 3 has the same
// street by night (M-033), from the same camera.
import * as THREE from 'three';
import { LIGHT } from './lighting.ts';

export const VIEW_PICTURE = new URL('./window/day.jpg', import.meta.url).href;
export const NIGHT_PICTURE = new URL('./window/night.jpg', import.meta.url).href;
/** `width`, `height`: tangent of the photo's half angles; `horizon`: how far up the picture eye level is; `west`: the
 *  bedrooms look at another part of it, mirrored; `gain`: its white under the reference pictures' exposure. */
export const VIEW = { width: Math.tan(34 * Math.PI / 180), height: Math.tan(34 * Math.PI / 180) * 9 / 16, horizon: .37, west: .3, gain: 1.7, night: .5 };
/** 1: the street by night. A number: the flip changes no material. */
export const VIEW_NIGHT = { value: 0 };
/** M-152: snow falls between here and the blocks, in three depths, and frost grows on the panes from their edges.
 *  `layers`: flakes a radian, how fast they fall (radians a second), their size in their cell, how solid, and how far away (metres: the
 *  nearer ones move with the eye). `day`, `night`: their colour. */
export const SNOW = {
  layers: [[42, .1, .13, .5, 14], [21, .17, .11, .7, 7], [10, .29, .085, .85, 3.5]],
  day: [1.65, 1.68, 1.72], night: [.13, .145, .17],
} as const;
/** `from`: degrees, no frost above the first, all of it below the second; `reach`: how far in from the edge, the least and the most;
 *  `most`: how much of the view it hides. */
export const PANE = { from: [22, 15], reach: [.02, .3], most: .8, day: [.95, 1, 1.07], night: [.04, .05, .068] } as const;
/** How cold the panes are, 0 to 1; seconds for the snow. Numbers: nothing compiles. */
export const PANE_COLD = { value: 0 };
export const SNOW_TIME = { get value() { return performance.now() / 1000 % 3600; } };
export const paneCold = (temperature: number) => Math.min(1, Math.max(0, (PANE.from[0] - temperature) / (PANE.from[0] - PANE.from[1])));

const f = (n: number) => n.toFixed(5);
/** GLSL: the photo's place for a direction. Steep looks up and down are squeezed in, so its rim is never crossed. */
const LOOKUP = `vec2 viewUv( vec3 d ) {
  float side = d.x < 0.0 ? - 1.0 : 1.0;
  float across = atan( d.z * side, max( abs( d.x ), 1e-4 ) ) / ${f(2 * VIEW.width)};
  float up = d.y / max( length( d.xz ), 1e-4 ) / ${f(2 * VIEW.height)};
  float v = up < 0.0 ? ${f(VIEW.horizon)} * exp( up / ${f(VIEW.horizon)} )
    : 1.0 - ${f(1 - VIEW.horizon)} * exp( - up / ${f(1 - VIEW.horizon)} );
  return vec2( 0.5 + across + ( side < 0.0 ? ${f(VIEW.west)} : 0.0 ), v );
}`;

const v3 = (v: readonly number[]) => `vec3( ${v.map(f).join(', ')} )`;
/** GLSL: the weather over the view's colour. `d`: the way one looks, `at`: the place on the pane, `pane`: 0 to 1 over the window. */
const WEATHER = `float snowHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float snowNoise( vec2 p ) {
  vec2 i = floor( p ), u = fract( p ); u = u * u * ( 3.0 - 2.0 * u );
  return mix( mix( snowHash( i ), snowHash( i + vec2( 1, 0 ) ), u.x ), mix( snowHash( i + vec2( 0, 1 ) ), snowHash( i + vec2( 1, 1 ) ), u.x ), u.y );
}
float snowLayer( vec2 a, float cells, float fall, float size ) {
  vec2 p = a * cells; p.x += 0.3 * sin( snowTime * 0.6 + a.y * 5.0 );
  float column = floor( p.x ); p.y += snowTime * fall * cells * ( 0.8 + 0.4 * snowHash( vec2( column, 3.0 ) ) ) + 9.0 * snowHash( vec2( column, 7.0 ) );
  vec2 c = vec2( column, floor( p.y ) ), o = 0.25 + 0.5 * vec2( snowHash( c + 11.0 ), snowHash( c + 29.0 ) );
  return step( 0.4, snowHash( c ) ) * ( 1.0 - smoothstep( size * 0.3, size, length( fract( p ) - o ) ) );
}
vec3 weather( vec3 view, vec3 d, vec3 at, vec2 pane, float night ) {
  float side = d.x < 0.0 ? - 1.0 : 1.0, flakes = 0.0;
  vec2 a = vec2( atan( d.z * side, max( abs( d.x ), 1e-4 ) ), d.y / max( length( d.xz ), 1e-4 ) ), eye = vec2( cameraPosition.z * side, cameraPosition.y );
${SNOW.layers.map(([cells, fall, size, solid, far], i) => `  flakes = max( flakes, ${f(solid)} * snowLayer( a + eye / ${f(far)} + ${f(i * 3.7)}, ${f(cells)}, ${f(fall)}, ${f(size)} ) );`).join('\n')}
  view = mix( view, mix( ${v3(SNOW.day)}, ${v3(SNOW.night)}, night ), flakes );
  float edge = min( min( pane.x, 1.0 - pane.x ) * 1.3, min( pane.y, ( 1.0 - pane.y ) * 1.8 ) ), reach = mix( ${f(PANE.reach[0])}, ${f(PANE.reach[1])}, paneCold );
  float grain = 0.5 * snowNoise( at.zy * 9.0 ) + 0.3 * snowNoise( vec2( at.z + at.y, at.z - at.y ) * vec2( 60.0, 14.0 ) ) + 0.2 * snowNoise( at.zy * 130.0 );
  float frost = paneCold * ( 1.0 - smoothstep( reach * 0.25, reach, edge + ( grain - 0.5 ) * reach * 1.3 ) ) * ( 0.6 + 0.4 * grain );
  return mix( view, mix( ${v3(PANE.day)}, ${v3(PANE.night)}, night ), ${f(PANE.most)} * frost );
}`;

/** The photo, or undefined when it does not load (the windows show the plain sky then). */
export async function loadView(picture = VIEW_PICTURE) {
  try {
    const texture = await new THREE.TextureLoader().loadAsync(picture);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.MirroredRepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  } catch {
    return undefined;
  }
}

/** WebGL (phones and the TV's fallback). The WebGPU wall has its own (shared/gpu/kit.ts). */
export function viewMaterial(map: THREE.Texture, night = map): THREE.Material {
  const material = new THREE.MeshBasicMaterial({ map, fog: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { nightMap: { value: night }, isNight: VIEW_NIGHT, snowTime: SNOW_TIME, paneCold: PANE_COLD, snowOn: LIGHT.snow });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vViewAt;\nvarying vec2 vPane;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvViewAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvPane = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vViewAt;\nuniform sampler2D nightMap;\nuniform float isNight;\nvarying vec2 vPane;\nuniform float snowTime;\nuniform float paneCold;\nuniform float snowOn;\n${LOOKUP}\n${WEATHER}`)
      .replace('#include <map_fragment>', `vec2 viewAt = viewUv( vViewAt - cameraPosition );
	diffuseColor.rgb = isNight > 0.5 ? texture2D( nightMap, viewAt ).rgb * ${f(VIEW.night)} : texture2D( map, viewAt ).rgb * ${f(VIEW.gain)};
	if ( snowOn > 0.0 ) diffuseColor.rgb = weather( diffuseColor.rgb, vViewAt - cameraPosition, vViewAt, vPane, isNight );`);
  };
  material.customProgramCacheKey = () => 'm152-view';
  return material;
}

/** The sheets for these window frames (world boxes) of a flat whose middle is at `middle`: on the frame's outer face,
 *  facing in. */
export function viewSheets(frames: readonly THREE.Box3[], middle: number, material: THREE.Material) {
  const at: number[] = [], uv: number[] = [], index: number[] = [];
  for (const { min, max } of frames) {
    const east = (min.x + max.x) / 2 > middle;
    const x = east ? max.x : min.x;
    const base = at.length / 3;
    at.push(x, min.y, min.z, x, min.y, max.z, x, max.y, max.z, x, max.y, min.z);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(...(east ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => base + i));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'window_view';
  mesh.matrixAutoUpdate = false;
  return mesh;
}
