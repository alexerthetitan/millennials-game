// M-040 A4: what the windows show in acts 1 and 2: Xer's photo of the blocks across the street, far away.
// One sheet just outside every window frame; each pixel looks the photo up by the direction it is seen in, so the view
// stays put while the camera moves (no parallax, like something 60 m away) and one small picture serves every window,
// on the TV and on the phones. Act 3 and ?look=old hide the sheets and show the plain sky colour as before.
import * as THREE from 'three';

export const VIEW_PICTURE = new URL('./window/day.jpg', import.meta.url).href;
/** `width`, `height`: tangent of the photo's half angles; `horizon`: how far up the picture eye level is; `west`: the
 *  bedrooms look at another part of it, mirrored; `gain`: its white under the reference pictures' exposure. */
export const VIEW = { width: Math.tan(34 * Math.PI / 180), height: Math.tan(34 * Math.PI / 180) * 9 / 16, horizon: .37, west: .3, gain: 1.7 };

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

/** The photo, or undefined when it does not load (the windows show the plain sky then). */
export async function loadView() {
  try {
    const texture = await new THREE.TextureLoader().loadAsync(VIEW_PICTURE);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.MirroredRepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  } catch {
    return undefined;
  }
}

/** WebGL (phones and the TV's fallback). The WebGPU wall has its own (host/gpu/kit.ts). */
export function viewMaterial(map: THREE.Texture): THREE.Material {
  const material = new THREE.MeshBasicMaterial({ map, fog: false });
  material.color.setScalar(VIEW.gain);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vViewAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvViewAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vViewAt;\n${LOOKUP}`)
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, viewUv( vViewAt - cameraPosition ) );');
  };
  material.customProgramCacheKey = () => 'm040-view';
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
