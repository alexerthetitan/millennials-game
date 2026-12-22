// The TV's WebGPU kit (M-021 step 5): node materials for the realistic apartment and the probe capture tools,
// handed to shared/level/model.ts so the shared loader never imports three/webgpu (the phones load it too).
//   baked      lightmap for all diffuse light + reflections from its room's probe only, box-projected onto the
//              room's walls (the WebGL path does the same with onBeforeCompile in model.ts / probes.ts)
//   probeLit   unbaked parts (door leaves, pieces without a lightmap UV): diffuse light and reflections from a probe
// Probe swaps (light switches) only change a PMREMNode's texture: no shader rebuild mid-round.
import * as THREE from 'three/webgpu';
import {
  cameraWorldMatrix, materialLightMap, materialReference, normalView, pmremTexture, positionViewDirection, positionWorld,
  atan, cameraPosition, dot, float, mix, roughness, texture, uniform, vec2, vec3,
} from 'three/tsl';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { KEY_SHADE, type ThreeRenderer, type TvKit } from '../../shared/level/model.ts';
import type { ProbeBox } from '../../shared/level/probes.ts';
import { VIEW } from '../../shared/level/view.ts';
import { TONE, type RoomLight } from '../../shared/level/look.ts';

type Builder = { context: Record<string, unknown> };
type PMREM = ReturnType<typeof pmremTexture>;
// TSL's typings track GLSL types per node; this mixes a material reference into vector maths.
type AnyNode = any;

/** Reflections only: the environment's diffuse term goes into a throwaway variable (the lightmap is the diffuse
 *  light of a baked surface; the probe's irradiance on top lit floors twice). */
class RadianceOnly extends THREE.EnvironmentNode {
  setup(builder: THREE.NodeBuilder) {
    const context = (builder as unknown as Builder).context;
    const irradiance = context.iblIrradiance;
    context.iblIrradiance = vec3(0).toVar();
    try {
      return super.setup(builder as any);
    } finally {
      context.iblIrradiance = irradiance;
    }
  }
}

/** World-space direction from the probe to where this fragment's reflection ray leaves the room box (box
 *  projection), so reflections line up with the walls. Same as the WebGL path (PROBE_PARALLAX in probes.ts applied
 *  after three's own roughness bend): the mirror direction is bent toward the normal by roughness^4 first, so matte
 *  surfaces sample the probe around their normal, not the walls and windows along the mirror ray. */
function boxProjected(box: ProbeBox) {
  const probe = uniform(box.position), lo = uniform(box.min), hi = uniform(box.max);
  const mirror = positionViewDirection.negate().reflect(normalView);
  const r = roughness.pow4().mix(mirror, normalView).normalize().transformDirection(cameraWorldMatrix);
  // No division by an exact zero component: |r| at least 1e-5, keeping its sign (sign(0) counts as +).
  const d = r.abs().max(1e-5).mul(r.sign().add(.5).sign());
  const far = hi.sub(positionWorld).div(d).max(lo.sub(positionWorld).div(d));
  const t = far.x.min(far.y).min(far.z).max(0);
  return positionWorld.add(r.mul(t)).sub(probe).normalize();
}

/** M-040, acts 1-2: the bake has the lamp's light already, so the key light only takes light away from a baked surface
 *  where something that moves stands in it (the WebGL path does the same: model.ts keyShades). In the old picture it
 *  adds its light, as before. `newLook` is a uniform: the flip compiles nothing. */
class ShadedByKey extends THREE.PhysicalLightingModel {
  shade: AnyNode = null;
  direct(data: AnyNode, builder: AnyNode) {
    const { lightNode, lightDirection } = data;
    const newLook: AnyNode = uniform(0).onRenderUpdate(() => TONE.value);
    if (lightNode?.baseColorNode) {
      const mean = (c: AnyNode) => dot(c, vec3(1 / 3));
      // The key's colour with and without its shadow. `lightColor` has the shadow in it already (0 in the middle of
      // one), so the cone and the distance are worked out again from the colour without it.
      const seen: AnyNode = mean(lightNode.colorNode).div(mean(lightNode.baseColorNode).max(1e-5)).clamp(0, 1);
      const own = lightNode.colorNode;
      lightNode.colorNode = lightNode.baseColorNode;
      const full = mean(lightNode.setupDirect(builder).lightColor);
      lightNode.colorNode = own;
      const at = full.mul(normalView.dot(lightDirection).clamp());
      const share = at.div(at.add(KEY_SHADE.half)).mul(KEY_SHADE.most);
      this.shade = float(1).sub(share.mul(newLook).mul(seen.oneMinus())).toVar();
    }
    // Its highlight stays (the lamp's reflection on a floor); its diffuse light is in the bake.
    const { directDiffuse } = data.reflectedLight, before = directDiffuse.toVar();
    super.direct(data, builder);
    directDiffuse.assign(mix(directDiffuse, before, newLook));
  }
  indirectDiffuse(builder: AnyNode) {
    super.indirectDiffuse(builder);
    if (this.shade) builder.context.reflectedLight.indirectDiffuse.mulAssign(this.shade);
  }
}

class BakedMaterial extends THREE.MeshStandardNodeMaterial {
  probe: PMREM | null = null;
  box!: ProbeBox;
  light!: RoomLight;
  /** Rooms differ only in uniforms the lightmap node reads: keep their builds apart (they would share one). */
  customProgramCacheKey() {
    return super.customProgramCacheKey() + '|look:' + this.light.id;
  }
  setupLightingModel() {
    return new ShadedByKey();
  }
  setupEnvironment() {
    return this.probe ? new RadianceOnly(this.probe) : null;
  }
  /** M-025 step 1: the lightmap through the room's curve (look.ts), as on the phones and the WebGL path. The
   *  uniforms follow the shared values every render: the flip changes numbers, not the pipeline. */
  setupLightMap(builder: THREE.NodeBuilder): THREE.Node {
    if (!(builder as unknown as { material: THREE.Material & { lightMap?: unknown } }).material.lightMap) return null as unknown as THREE.Node;
    const light = this.light;
    const curve = uniform(1).onRenderUpdate(() => light.curve.value);
    const tint = uniform(new THREE.Color(1, 1, 1)).onRenderUpdate(() => light.tint.value);
    const intensity: AnyNode = materialReference('lightMapIntensity', 'float');
    const texel: AnyNode = (materialLightMap as AnyNode).div(intensity).max(0);
    return new THREE.IrradianceNode(texel.pow(vec3(curve)).mul(tint).mul(intensity));
  }
}

class ProbeLitMaterial extends THREE.MeshStandardNodeMaterial {
  probe: PMREM | null = null;
  setupEnvironment(builder: THREE.NodeBuilder) {
    return this.probe ? new THREE.EnvironmentNode(this.probe) : super.setupEnvironment(builder);
  }
}

/** The source's standard properties (colour, maps, lightmap, emission...) onto a node material. */
function copyStandard<T extends THREE.MeshStandardNodeMaterial>(target: T, source: THREE.MeshStandardMaterial) {
  THREE.MeshStandardMaterial.prototype.copy.call(target as unknown as THREE.MeshStandardMaterial, source);
  return target;
}

/** three's light nodes update their colour, intensity and cone once per frame; the wall moves its one key light
 *  (shared/level/keylight.ts) to another room before each feed's render, so this one updates per render. */
class FeedSpotLightNode extends THREE.SpotLightNode {
  constructor(light: THREE.SpotLight) {
    super(light);
    this.updateType = 'render';
  }
}
export function perFeedLight(light: THREE.SpotLight) {
  (light as unknown as { _lightNode: unknown })._lightNode = FeedSpotLightNode;
}

export const gpuKit: TvKit = {
  baked(source, box, light) {
    const material = copyStandard(new BakedMaterial(), source);
    material.box = box;
    material.light = light;
    return material as unknown as THREE.MeshStandardMaterial;
  },
  // The same lookup as view.ts's GLSL.
  view(map) {
    const material = new THREE.MeshBasicNodeMaterial({ fog: false });
    const d: AnyNode = positionWorld.sub(cameraPosition);
    const west: AnyNode = d.x.lessThan(0);
    const side: AnyNode = west.select(float(-1), float(1));
    const across = atan(d.z.mul(side), d.x.abs().max(1e-4)).div(2 * VIEW.width);
    const up = d.y.div(d.xz.length().max(1e-4)).div(2 * VIEW.height);
    const h = VIEW.horizon;
    const v = up.lessThan(0).select(up.div(h).exp().mul(h), up.div(h - 1).exp().mul(h - 1).add(1));
    material.colorNode = texture(map, vec2(across.add(.5).add(west.select(float(VIEW.west), float(0))), v)).rgb.mul(VIEW.gain);
    return material;
  },
  probeLit(source) {
    return copyStandard(new ProbeLitMaterial(), source) as unknown as THREE.MeshStandardMaterial;
  },
  setProbe(material, texture) {
    const m = material as unknown as BakedMaterial | ProbeLitMaterial;
    if (!(m instanceof BakedMaterial || m instanceof ProbeLitMaterial)) return;
    if (m.probe) { m.probe.value = texture; return; }
    // First probe: the environment node is built once (at load, before the shaders are compiled).
    m.probe = m instanceof BakedMaterial
      ? pmremTexture(texture, boxProjected(m.box))
      : pmremTexture(texture);
    m.needsUpdate = true;
  },
  environment(renderer: ThreeRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer as THREE.WebGPURenderer);
    const texture = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    pmrem.dispose();
    return texture;
  },
  tools: {
    cubeTarget: (size) => new THREE.CubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }),
    pmrem: (renderer) => new THREE.PMREMGenerator(renderer as THREE.WebGPURenderer),
  },
};
