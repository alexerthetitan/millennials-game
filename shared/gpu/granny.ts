// The WebGPU wall's side of shared/granny/light.ts (M-049): the same sum as node material.
import * as THREE from 'three/webgpu';
import { diffuseColor, dot, normalView, normalWorld, positionWorld, texture, uniform, uniformArray, vec4 } from 'three/tsl';
import { EYES, torchOnGranny } from './torch.ts';
import { GRANNY_LAMP, type GrannyKit } from '../granny/light.ts';

type AnyNode = any;
export const grannyKit: GrannyKit = (source, light) => {
  const material = new THREE.MeshStandardNodeMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(material as unknown as THREE.MeshStandardMaterial, source);
  // Her body's colours change with her (one map for another): the material's own map, every time it is drawn.
  if (source.map) material.colorNode = (texture(source.map) as AnyNode).onObjectUpdate(() => material.map).mul(vec4(uniform(material.color), 1));
  const at: AnyNode = (uniformArray as AnyNode)(light.at, 'vec3'), colour: AnyNode = (uniformArray as AnyNode)(light.colour, 'vec3');
  let sum: AnyNode = uniform(light.fill);
  for (let i = 0; i < 3; i++) {
    const way: AnyNode = at.element(i).sub(positionWorld), far: AnyNode = dot(way, way);
    sum = sum.add(colour.element(i).mul(dot(normalWorld, way.div(far.max(1e-4).sqrt())).add(GRANNY_LAMP.wrap).div(1 + GRANNY_LAMP.wrap).max(0)).div(far.mul(GRANNY_LAMP.fall).add(1)));
  }
  if (EYES.on) sum = sum.add(torchOnGranny(normalView));
  material.emissiveNode = diffuseColor.rgb.mul(sum) as AnyNode;
  return material as unknown as THREE.MeshStandardMaterial;
};
