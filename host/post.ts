// TV post-processing (M-019, preset 'high' only): the eight feeds are rendered into one HDR target with a depth
// texture, then three full-screen passes for the whole grid at once:
//   1. ambient occlusion from the depth buffer (screen space, 12 samples, radius in metres), multiplied in
//   2. subtle bloom (three's UnrealBloomPass) on the lamps and windows
//   3. ACES tone mapping + sRGB (three's OutputPass)
// Built-in SAO/GTAO passes re-render the scene with one camera; eight feeds share one depth texture here, and
// all feed cameras have the same fov/near/far, so one projection serves the AO maths.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export const AO = { radius: .35, strength: .6, samples: 16 };
// Threshold in linear HDR before tone mapping: lit walls stay below ~1.5, lamp shades and windows go well above.
export const BLOOM = { strength: .35, radius: .35, threshold: 2.4 };

const aoShader = {
  uniforms: {
    tColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    near: { value: .04 },
    far: { value: 25 },
    /** Pixels per metre at 1 m depth (feed height / (2 tan(fov/2))). */
    focal: { value: 300 },
    resolution: { value: new THREE.Vector2(1, 1) },
    radius: { value: AO.radius },
    strength: { value: AO.strength },
    tiles: { value: 3 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform float near, far, focal, radius, strength, tiles;
    uniform vec2 resolution;
    varying vec2 vUv;
    // The feeds sit in a 3x3 grid: keep every sample inside this pixel's own tile (no AO across seams).
    vec2 inTile(vec2 uv) {
      vec2 tile = floor(vUv * tiles) / tiles;
      vec2 margin = 1.0 / resolution;
      return clamp(uv, tile + margin, tile + 1.0 / tiles - margin);
    }
    float linear(float d) { return near * far / (far - d * (far - near)); }
    void main() {
      vec4 colour = texture2D(tColor, vUv);
      float raw = texture2D(tDepth, vUv).r;
      if (raw >= 1.0) { gl_FragColor = colour; return; }
      float z = linear(raw);
      // Disc radius in pixels for 'radius' metres at this depth, clamped so far walls stay cheap and clean.
      float px = clamp(radius * focal / z, 2.0, 48.0);
      float occluded = 0.0;
      float angle = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
      for (int i = 0; i < ${AO.samples}; i++) {
        float t = (float(i) + .5) / ${AO.samples}.0;
        float a = angle + float(i) * 2.39996;
        vec2 offset = vec2(cos(a), sin(a)) * px * sqrt(t) / resolution;
        float s = linear(texture2D(tDepth, inTile(vUv + offset)).r);
        float diff = z - s;
        // Closer neighbours within the radius occlude; much closer ones (another object in front) fade out.
        occluded += step(.02, diff) * smoothstep(radius * 2.5, radius * .5, diff);
      }
      float ao = 1.0 - strength * occluded / ${AO.samples}.0;
      gl_FragColor = vec4(colour.rgb * ao, colour.a);
    }`,
};

export function createPost(renderer: THREE.WebGLRenderer) {
  const options = { type: THREE.HalfFloatType, samples: 4 };
  const scene = new THREE.WebGLRenderTarget(1, 1, { ...options, depthTexture: new THREE.DepthTexture(1, 1) });
  const shaded = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const spare = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const ao = new THREE.ShaderMaterial({ ...aoShader, uniforms: THREE.UniformsUtils.clone(aoShader.uniforms),
    depthTest: false, depthWrite: false });
  const quad = new FullScreenQuad(ao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  const output = new OutputPass();
  output.renderToScreen = true;

  const size = new THREE.Vector2(1, 1);
  function setSize(width: number, height: number, camera: THREE.PerspectiveCamera, feedHeight: number) {
    size.set(width, height);
    scene.setSize(width, height);
    shaded.setSize(width, height);
    spare.setSize(width, height);
    bloom.setSize(width, height);
    ao.uniforms.resolution.value.set(width, height);
    lens(camera, feedHeight);
  }
  /** The camera the AO is worked out for. `tiles`: the wall's 3x3 grid, or 1 for one full-screen picture (M-037). */
  function lens(camera: THREE.PerspectiveCamera, feedHeight: number, tiles = 3) {
    ao.uniforms.tiles.value = tiles;
    ao.uniforms.near.value = camera.near;
    ao.uniforms.far.value = camera.far;
    ao.uniforms.focal.value = feedHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  /** Feeds render straight into `target` (each sets target.viewport / target.scissor; render()'s auto clear only
   *  clears that feed's tile), so a feed skipped this frame keeps last frame's picture. */
  function begin() {}

  /** `effects`: AO + bloom (high). Without, only tone mapping + sRGB to the screen (the half-rate presets). */
  function finish(effects = true) {
    renderer.setScissorTest(false);
    // The feeds left the viewport on the last tile; the full-screen passes cover the whole grid.
    renderer.setViewport(0, 0, size.x, size.y);
    if (effects) {
      ao.uniforms.tColor.value = scene.texture;
      ao.uniforms.tDepth.value = scene.depthTexture;
      renderer.setRenderTarget(shaded);
      quad.render(renderer);
      bloom.render(renderer, spare, shaded, 0, false);
      output.render(renderer, spare, shaded, 0, false); // renderToScreen: the write target is unused
    } else output.render(renderer, spare, scene, 0, false);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
  }

  function dispose() {
    scene.depthTexture?.dispose();
    for (const target of [scene, shaded, spare]) target.dispose();
    ao.dispose();
    quad.dispose();
    bloom.dispose();
    output.dispose();
  }
  return { begin, finish, setSize, lens, dispose, target: scene };
}
