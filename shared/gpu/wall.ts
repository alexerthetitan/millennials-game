// The TV's camera wall on WebGPU (M-021 step 5). Each of the eight feeds has its own render pipeline at the
// feed's size (one scene pass with depth, normals, metal/roughness and motion vectors; then GTAO, SSR and TRAA, per
// preset) into its own HDR target. One screen pipeline puts the eight targets on the screen (each tile with the
// camera grade and its own vignette), adds bloom over the whole picture, FXAA on low, and tone-maps (AgX, or ACES in act 3).
// Per-feed pipelines for what works in a camera's view space (AO, SSR, TAA never mix two feeds at a tile seam);
// bloom and the grade once on the screen: the eight copies of them cost more CPU than every scene draw (M-021
// profile: ~250 draws a frame, 160 of them effect passes). Feeds skipped by a half-rate preset keep last frame's
// picture in their target.
import * as THREE from 'three/webgpu';
import {
  acesFilmicToneMapping, agxToneMapping, float, fract, metalness, mix, mrt, normalView, output, packNormalToRGB, pass, rand, roughness, sample, saturation, step, texture,
  time, uniform, unpackRGBToNormal, uv, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { ao } from 'three/examples/jsm/tsl/display/GTAONode.js';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { ssr } from 'three/examples/jsm/tsl/display/SSRNode.js';
import { traa } from 'three/examples/jsm/tsl/display/TRAANode.js';
import { fxaa } from 'three/examples/jsm/tsl/display/FXAANode.js';
import { effectsOf, type Effects, type Quality } from '../quality.ts';
import { airLight } from './air.ts';
import { letGo } from './letgo.ts';
import { createStill } from './still.ts';
import { sharpTraa } from './traa.ts';
import { EXPOSURE, TONE } from '../level/look.ts';
import type { Air } from '../shafts.ts';

// TSL's typings track each node's GLSL type; this graph mixes texture, vec4 and effect nodes freely.
type AnyNode = any;

/** Same looks as the WebGL post (host/post.ts): AO only darkens what the bake missed (contact with actors and
 *  small props), bloom only on lamps and windows (linear HDR threshold). */
export const GPU_POST = {
  ao: { strength: .55, radius: .3 },
  ssr: { quality: .5, maxDistance: 3, thickness: .03, share: .5 },
  /** Over the whole screen at a quarter of its size: about the glow per tile the per-feed bloom had at half. */
  // M-025 step 4: .35 (was .15). The threshold keeps it on the lamps and the daylit windows only.
  // M-040: in acts 1-2 a soft one that starts at the sky behind the glass, so the window frames glow a little.
  bloom: { strength: .35, radius: .35, threshold: 2.4, scale: .25, newStrength: .14, newThreshold: 1.05 },
  /** Grade: a touch of saturation and a soft vignette, like a security camera's lens. */
  // M-040: hardly any in acts 1-2, whose colours are the reference pictures' (shared/gpu/wall.ts mixes by TONE).
  grade: { saturation: 1.05, vignette: .3, newSaturation: 1, newVignette: .1 },
  /** Unsharp-mask weight after TAA. */
  sharpen: .18,
  /** M-062, one view over a player's whole screen: a lamp is close and large there, so the wall's glow would veil the room;
   *  and what TAA softens is nearer to the eye. */
  eyes: { bloom: .035, sharpen: .32 },
  /** M-040, acts 1-2: the camera's grain, in steps of the shown picture (0…1): just enough to break the smooth walls. */
  grain: .014,
};

export async function createGpuRenderer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false });
  await renderer.init();
  // WebGPU missing: three falls back to its WebGL 2 backend; the caller decides whether to keep it.
  return renderer;
}

interface Feed {
  camera: THREE.PerspectiveCamera;
  target: THREE.RenderTarget;
  /** 1 / the target's size, for the sharpening taps. */
  texel: { value: THREE.Vector2 };
  /** With every effect of the preset: drawn for the focused feed (M-025 step 6). */
  pipeline: THREE.RenderPipeline;
  /** Without ambient occlusion and screen-space reflections: the seven feeds out of focus. The same pipeline as
   *  `pipeline` when the preset has neither. */
  cheap: THREE.RenderPipeline;
  plane: THREE.Mesh;
  /** The feed's scene pass, built once with every output any preset reads: a preset change rebuilds only the
   *  effects after it, never the scene's materials for a new output layout (that froze the TV for seconds on an
   *  auto step-down mid-round). WebGPU only runs on fast TVs (pickBackend), so the unused outputs on medium/low cost
   *  little. */
  scenePass: ReturnType<typeof pass>;
  /** Every effect node of the current graph that owns render targets or materials (RenderPipeline.dispose frees
   *  none). */
  owned: { dispose(): void }[];
  cheapOwned: { dispose(): void }[];
}

/** Every output the effects read: colour, view normals (GTAO, SSR), metal/roughness (SSR), motion (TRAA). */
function sceneOutputs() {
  // What one hardly sees (a torch's beam in the air) leaves the surface behind it as it was for the effects: with its own normals
  // over the wall's, the wall got a dark patch in the shape of the beam.
  // Steam (M-130, `userData.air`) never counts, however thick: it is drawn as a square, and the reflections showed the square.
  const solid: AnyNode = uniform(1).onObjectUpdate(({ material }: AnyNode) => material?.userData?.air ? 0 : 1);
  const there: AnyNode = (step as AnyNode)(.1, (output as AnyNode).a).mul(solid), seen = new THREE.BlendMode(THREE.NormalBlending);
  const of = (it: AnyNode): AnyNode => vec4(it, there);
  const outputs = mrt({ output, normal: of(packNormalToRGB(normalView)), metalrough: of(vec3(metalness, roughness, 0)), velocity: of((vec3 as AnyNode)(velocity, 0)) } as AnyNode);
  for (const name of ['normal', 'metalrough', 'velocity']) (outputs as AnyNode).setBlendMode(name, seen);
  return outputs;
}

export interface Region { x: number; y: number; w: number; h: number }

/** `eyes` (M-062): one full-screen view through a player's own eyes (eyes.ts), not a camera's footage: no lens, no grain, and act 3
 *  as bright as on the phones (no tone mapping there). `over`: what is drawn on the finished picture. */
export function createGpuWall(renderer: THREE.WebGPURenderer, scene: THREE.Scene, cameras: THREE.PerspectiveCamera[],
  eyes?: { over(seen: AnyNode): AnyNode }) {
  // M-146: the windows' light in the air is drawn here, not by the scene.
  const air = scene.userData.air as Air | undefined;
  if (air) air.walls++;
  const composite = new THREE.Scene();
  const screen = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const quad = new THREE.PlaneGeometry(1, 1);
  const sharpen = uniform(0);
  /** 1 with the camera grade (every preset; 0 only for ?fx= comparisons without `grade`). */
  const grade = uniform(1);
  /** M-040: 1 in acts 1-2, 0 in act 3 and with ?look=old. */
  const newLook: AnyNode = uniform(0).onRenderUpdate(() => TONE.value);
  // M-144: one for the whole wall, the warm-up too. three keeps built materials by this object's id: one per feed built every
  // material again for each camera, 20 s of the TV's loading.
  const outputs = sceneOutputs();
  const feeds: Feed[] = cameras.map((camera) => {
    const texel = uniform(new THREE.Vector2(1, 1));
    const target = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const material = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
    // Render-target textures are stored top-down on WebGPU: flip on the way to the screen. Each tile gets the
    // camera grade: a touch of saturation and a vignette around its own centre (uv is the tile's).
    // TAA leaves the picture soft at a feed's resolution (tile grout, fridge photos): a light 4-tap unsharp mask
    // gives the edges back, only on presets with TAA (`sharpen` 0 otherwise).
    const at = uv().flipY();
    const colour = texture(target.texture, at).rgb.mul(sharpen.mul(4).add(1)).sub(
      texture(target.texture, at.add(vec2(texel.x, 0))).rgb
        .add(texture(target.texture, at.sub(vec2(texel.x, 0))).rgb)
        .add(texture(target.texture, at.add(vec2(0, texel.y))).rgb)
        .add(texture(target.texture, at.sub(vec2(0, texel.y))).rgb).mul(sharpen)).max(0);
    const c = uv().sub(.5);
    const lens = float(1).sub(c.dot(c).mul(mix(float(GPU_POST.grade.vignette), GPU_POST.grade.newVignette, newLook)));
    material.colorNode = vec4(mix(colour, saturation(colour, mix(float(GPU_POST.grade.saturation), GPU_POST.grade.newSaturation, newLook)).mul(lens), grade), 1);
    const plane = new THREE.Mesh(quad, material);
    plane.frustumCulled = false;
    composite.add(plane);
    const scenePass = pass(scene, camera);
    scenePass.setMRT(outputs);
    const empty = new THREE.RenderPipeline(renderer);
    return { camera, target, texel, plane, scenePass, pipeline: empty, cheap: empty, owned: [], cheapOwned: [] };
  });
  let effects: Effects | undefined;
  /** M-147: the furniture in each camera's picture from a recording. A player's own eyes move all the time: not there. */
  const still = eyes ? undefined : createStill(renderer, scene);
  /** M-077: a round left while its shaders compile still asks for its first draw (world.prepare): that would build the freed
   *  effects again and hold the round in memory. */
  let freed = false;
  // While a feed draws, the renderer reports the feed's size as its drawing buffer: every effect node (pass,
  // TRAA history, GTAO, SSR, bloom, screenUV) sizes itself from that, and they must all match the feed's target
  // (TRAA copied a 640x360 depth into a 1920x1080 history otherwise). The canvas itself is never resized.
  const drawingBufferSize = renderer.getDrawingBufferSize.bind(renderer);
  let feedSize: Region | null = null;
  renderer.getDrawingBufferSize = (target: THREE.Vector2) =>
    feedSize ? target.set(feedSize.w, feedSize.h) : drawingBufferSize(target);

  /** Free a feed's graph: its pass, effect nodes and the render-to-texture copies they made. */
  function release(feed: Feed) {
    for (const node of [...feed.owned, ...feed.cheapOwned]) { node.dispose(); letGo(node); }
    feed.owned = [];
    feed.cheapOwned = [];
    if (feed.cheap !== feed.pipeline) feed.cheap.dispose();
    feed.pipeline.dispose();
  }

  function build(feed: Feed, fx: Effects) {
    release(feed);
    [feed.pipeline, feed.owned] = graph(feed, fx);
    if (fx.ao || fx.ssr) [feed.cheap, feed.cheapOwned] = graph(feed, { ...fx, ao: false, ssr: false });
    else feed.cheap = feed.pipeline;
  }

  /** One effect graph over the feed's scene pass. */
  function graph(feed: Feed, fx: Effects): [THREE.RenderPipeline, { dispose(): void }[]] {
    const { camera, scenePass } = feed;
    const owned: { dispose(): void }[] = [];
    const colour = scenePass.getTextureNode('output');
    const depth = scenePass.getTextureNode('depth');
    let normal: AnyNode;
    if (fx.ao || fx.ssr) {
      const encoded = scenePass.getTextureNode('normal');
      normal = sample((uv) => unpackRGBToNormal(encoded.sample(uv)));
    }
    let result: AnyNode = colour;
    if (fx.ssr) {
      const mr = scenePass.getTextureNode('metalrough');
      const reflections = ssr(colour, depth, normal, { metalnessNode: mr.r, roughnessNode: mr.g,
        reflectNonMetals: true, camera });
      owned.push(reflections);
      reflections.resolutionScale = .5;
      reflections.quality.value = GPU_POST.ssr.quality;
      reflections.maxDistance.value = GPU_POST.ssr.maxDistance;
      reflections.thickness.value = GPU_POST.ssr.thickness;
      // SSRNode's colour is already weighted (Fresnel, distance falloff); its alpha is the ray length, not a
      // blend weight. Added on top of the probe reflections, at a share: the probes already reflect the room.
      result = vec4(result.rgb.add(reflections.rgb.mul(GPU_POST.ssr.share)), 1);
    }
    if (fx.ao) {
      const occlusion = ao(depth, normal, camera);
      owned.push(occlusion);
      occlusion.resolutionScale = .5;
      occlusion.radius.value = GPU_POST.ao.radius;
      const a = mix(float(1), occlusion.getTextureNode().r, GPU_POST.ao.strength);
      result = vec4(result.rgb.mul(a), 1);
    }
    if (air) result = vec4(result.rgb.add(airLight(air, camera, depth)), 1);
    if (fx.taa) {
      const resolved: AnyNode = (eyes ? sharpTraa : traa as AnyNode)(result, depth, scenePass.getTextureNode('velocity'), camera);
      owned.push(resolved);
      // traa() copies a non-texture input into its own render-to-texture node.
      if ((resolved.beautyNode as AnyNode).isRTTNode) owned.push(resolved.beautyNode);
      result = resolved;
    }
    const pipeline = new THREE.RenderPipeline(renderer, result);
    // Linear HDR into the feed's target; tone mapping and sRGB happen once, on the screen pass.
    pipeline.outputColorTransform = false;
    return [pipeline, owned];
  }

  /** Sizes, tile positions and (when the preset changed) the effect graphs. `width`/`height`: the screen's. */
  let regions: readonly Region[] = [];
  // The screen: the eight tiles, then bloom / FXAA per preset, then tone mapping and sRGB.
  let screenPipeline = new THREE.RenderPipeline(renderer);
  let screenOwned: { dispose(): void }[] = [];
  /** The glow's numbers for this act (uniforms). */
  let retune = () => {};
  function buildScreen(fx: Effects) {
    for (const node of screenOwned) { node.dispose(); letGo(node); }
    screenPipeline.dispose();
    retune = () => {};
    const tiles = pass(composite, screen);
    const owned: { dispose(): void }[] = [tiles];
    let result: AnyNode = tiles.getTextureNode('output');
    if (fx.bloom) {
      const { strength, radius, threshold, scale, newStrength, newThreshold } = GPU_POST.bloom;
      const glow: AnyNode = bloom(result, strength, radius, threshold);
      retune = () => {
        glow.strength.value = TONE.value ? eyes ? GPU_POST.eyes.bloom : newStrength : strength;
        glow.threshold.value = TONE.value ? newThreshold : threshold;
      };
      glow.setResolutionScale(scale);
      owned.push(glow);
      result = result.add(glow);
    }
    if (fx.fxaa) {
      // FXAA finds edges by luminance; low has no TAA (and no MSAA with WebGPU post here).
      const smoothed: AnyNode = fxaa(result);
      owned.push(smoothed);
      if (smoothed.textureNode.isRTTNode) owned.push(smoothed.textureNode);
      result = smoothed;
    }
    screenOwned = owned;
    // Tone mapping here, not RenderPipeline's own step: AgX at the reference's exposure in acts 1-2, ACES as before in
    // act 3 (tone.ts does the same on WebGL). Both are in the shader, a uniform picks.
    const light: AnyNode = (vec4 as AnyNode)(result).toVar();
    const shown: AnyNode = (mix as AnyNode)(eyes ? light.rgb.clamp() : acesFilmicToneMapping(light.rgb, float(1)), agxToneMapping(light.rgb, float(EXPOSURE)), newLook);
    const seen: AnyNode = (vec4 as AnyNode)(shown, 1).renderOutput(THREE.NoToneMapping, THREE.SRGBColorSpace).toVar();
    const grain: AnyNode = (rand as AnyNode)(uv().add(fract(time.mul(7.3)))).sub(.5).mul(GPU_POST.grain).mul(newLook).mul(grade);
    screenPipeline = new THREE.RenderPipeline(renderer, (vec4 as AnyNode)(eyes ? eyes.over(seen.rgb) : seen.rgb.add(grain), 1));
    screenPipeline.outputColorTransform = false;
  }
  /** `solo`: only this feed is on the screen; the others keep their pictures. */
  function configure(quality: Quality, list: readonly Region[], width: number, height: number, solo?: number) {
    const fx = effectsOf(quality.name, location.search);
    const rebuild = !effects || JSON.stringify(fx) !== JSON.stringify(effects);
    effects = fx;
    sharpen.value = fx.taa ? eyes ? GPU_POST.eyes.sharpen : GPU_POST.sharpen : 0;
    grade.value = fx.grade && !eyes ? 1 : 0;
    screen.right = width;
    screen.top = height;
    screen.updateProjectionMatrix();
    regions = list;
    feeds.forEach((feed, i) => {
      const { x, y, w, h } = list[i];
      feed.target.setSize(w, h);
      feed.texel.value.set(1 / w, 1 / h);
      feed.plane.position.set(x + w / 2, y + h / 2, 0);
      feed.plane.scale.set(w, h, 1);
      feed.plane.updateMatrixWorld();
      // M-037: the win scene is one feed over the whole screen; the others have no tile then.
      feed.plane.visible = solo === undefined ? w > 1 : i === solo;
      if (rebuild) build(feed, fx);
    });
    if (rebuild) buildScreen(fx);
  }

  /** Render feed `index` into its target (the caller has shown that feed's rooms). `focus` false: the cheap graph. */
  function draw(index: number, focus = true) {
    if (freed) return;
    const feed = feeds[index];
    feedSize = regions[index];
    still?.begin(feed.camera);
    try {
      renderer.setRenderTarget(feed.target);
      (focus ? feed.pipeline : feed.cheap).render();
    } finally {
      still?.end();
      feedSize = null;
      // TRAA jitters the camera and clears it after the render; an exception in between must not leave it.
      feed.camera.clearViewOffset();
    }
  }

  /** Compile every scene material before the round, with frustum culling off so one camera sees everything:
   *  shader builds and GPU pipelines are cached per material and output layout, not per camera (each feed's first
   *  frame then only binds them, under the loading bar). The caller shows everything that can appear
   *  (world.prepare) and keeps the animation loop paused: the pass binds its target and outputs on the renderer
   *  across the awaits. */
  async function warm() {
    if (freed) return;
    const culled: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    const p = pass(scene, feeds[0].camera);
    p.setMRT(outputs);
    // The feeds' own pictures, in their order: a pass with others has other materials.
    for (const { name } of feeds[0].scenePass.renderTarget.textures) p.getTexture(name);
    try {
      // compileAsync reads the drawing-buffer size synchronously, before its first await.
      feedSize = regions[0];
      let compiled: Promise<void>;
      try { compiled = p.compileAsync(renderer); } finally { feedSize = null; }
      await compiled;
    } finally {
      // PassNode.compileAsync restores the renderer's target and outputs only after its await, not on a throw.
      renderer.setRenderTarget(null);
      renderer.setMRT(null);
      p.dispose();
      for (const o of culled) o.frustumCulled = true;
    }
  }

  /** The eight targets onto the screen. */
  function present() {
    if (freed) return;
    renderer.setRenderTarget(null);
    retune();
    screenPipeline.render();
  }

  function dispose() {
    if (air && !freed) air.walls--;
    freed = true;
    still?.dispose();
    renderer.getDrawingBufferSize = drawingBufferSize;
    for (const node of screenOwned) { node.dispose(); letGo(node); }
    screenPipeline.dispose();
    for (const feed of feeds) {
      release(feed);
      feed.scenePass.dispose();
      feed.target.dispose();
      (feed.plane.material as THREE.Material).dispose();
      letGo(feed.plane);
    }
    quad.dispose();
  }

  /** A feed's depth, as its last drawing left it. */
  const depth = (index: number): AnyNode => feeds[index].scenePass.getTextureNode('depth');

  return { depth, configure, draw, present, warm, dispose, still };
}
