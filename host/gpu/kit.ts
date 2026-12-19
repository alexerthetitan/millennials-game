// The TV's WebGPU kit (M-021 step 5): node materials for the realistic apartment and the probe capture tools,
// handed to shared/level/model.ts so the shared loader never imports three/webgpu (the phones load it too).
//   baked      lightmap for all diffuse light + reflections from its room's probe only, box-projected onto the
//              room's walls (the WebGL path does the same with onBeforeCompile in model.ts / probes.ts)
//   probeLit   unbaked parts (door leaves, pieces without a lightmap UV): diffuse light and reflections from a probe
// Probe swaps (light switches) only change a PMREMNode's texture: no shader rebuild mid-round.
import * as THREE from 'three/webgpu';
import {
  cameraWorldMatrix, materialLightMap, materialReference, normalView, pmremTexture, positionViewDirection, positionWorld,
  roughness, uniform, vec3,
} from 'three/tsl';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ThreeRenderer, TvKit } from '../../shared/level/model.ts';
import type { ProbeBox } from '../../shared/level/probes.ts';
import type { RoomLight } from '../../shared/level/look.ts';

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

class BakedMaterial extends THREE.MeshStandardNodeMaterial {
  probe: PMREM | null = null;
  box!: ProbeBox;
  light!: RoomLight;
  /** Rooms differ only in uniforms the lightmap node reads: keep their builds apart (they would share one). */
  customProgramCacheKey() {
    return super.customProgramCacheKey() + '|look:' + this.light.id;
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
