// M-062: a player's torch as node code: the same sums as the phones' GLSL (level/model.ts torchPatch, byTorch, TORCH_SHINE), so a
// laptop sees as far in the dark as a phone. Only a player's page turns it on (`EYES.on`, before any material is made): the TV's
// materials do not have it at all.
import * as THREE from 'three/webgpu';
import { diffuseColor, float, lights, mix, normalView, normalViewGeometry, positionView, roughness, smoothstep, uniform, vec3 } from 'three/tsl';
import { AFTERGLOW, TORCH } from '../level/model.ts';
import { TORCH_TINT, WET } from '../level/look.ts';

type AnyNode = any;
/** `flat`: the lights the baked flat takes: the key light alone, not the fill that is for people and things. */
export const EYES = { on: false, flat: lights([]) as unknown as THREE.LightsNode };

const now = (it: { value: number }): AnyNode => uniform(0).onRenderUpdate(() => it.value);
const tint = (): AnyNode => uniform(new THREE.Color()).onRenderUpdate(() => TORCH_TINT.value);
/** How much of the beam gets there. */
export function beam(near = true): AnyNode {
  const far: AnyNode = positionView.length(), axis: AnyNode = positionView.z.negate().div(far.max(1e-4));
  const lit = smoothstep(.78, .96, axis).div(far.mul(far).mul(.2).add(1));
  return near ? lit.mul(mix(float(.42), 1, smoothstep(.3, 1.6, far))) : lit;
}
/** TORCH_SHINE. */
function shine(rough: AnyNode): AnyNode {
  const v: AnyNode = positionView.negate().normalize(), l: AnyNode = vec3(.16, -.2, .05).sub(positionView).normalize(), h = l.add(v).normalize(), n: AnyNode = normalView;
  const a = rough.mul(rough).max(.012), a2 = a.mul(a), nh = n.dot(h).clamp(), lh = l.dot(h).clamp();
  const d = nh.mul(nh).mul(a2.sub(1)).add(1), fresnel = lh.oneMinus().pow(5).mul(.96).add(.04);
  return a2.mul(1.35).div(d.mul(d).max(1e-7)).mul(fresnel).div(lh.mul(lh).max(.1).mul(4).mul(rough.add(.5))).mul(n.dot(l).clamp()).min(1.6);
}
/** What the torch adds to a surface. `lit`: a lit material, with relief and a shine; else a flat picture. */
export function torchLight(lit: boolean): AnyNode {
  const torch = now(TORCH), wet = now(WET), far: AnyNode = positionView.length(), on = beam().toVar();
  let light: AnyNode = torch.mul(on.mul(wet.mul(-.4).add(1.35)).add(wet.mul(.035).div(far.mul(far).mul(.5).add(1))))
    .add(now(AFTERGLOW).mul(smoothstep(.3, 1.9, far).oneMinus())).mul(diffuseColor.rgb);
  if (lit) {
    const to: AnyNode = positionView.negate().normalize();
    const relief = (normalView as AnyNode).dot(to).add(.3).div((normalViewGeometry as AnyNode).dot(to).max(0).add(.3)).clamp(.6, 1.4);
    light = light.mul(relief).add(torch.mul(on).mul(wet).mul(.7).mul(smoothstep(.4, .62, roughness).oneMinus()).mul(shine((roughness as AnyNode).mul(2).clamp(.22, .7))));
  }
  return light.mul(tint());
}
/** The torch on wet skin and blood (person.ts soakedShader). `where`: how wet. */
export const torchOnWet = (where: AnyNode): AnyNode => tint().mul(now(TORCH)).mul(beam(false)).mul(where).mul(shine(roughness));
/** The torch on Bunica (granny/light.ts), softer than on a wall; on Sebi the same, `level` strong. */
export function torchOnGranny(normal: AnyNode, level: AnyNode = .8): AnyNode {
  const far: AnyNode = positionView.length();
  return tint().mul(now(TORCH)).mul(beam(false)).mul(mix(float(.35), 1, smoothstep(.3, 1.8, far))).mul(level).mul(normal.dot(positionView.negate().normalize()).add(.3).div(1.3).max(0));
}
