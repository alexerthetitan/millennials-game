import * as THREE from 'three';
import { TORCH_CONE, TORCH_TINT, torchUniforms } from '../level/look.ts';
import { TORCH } from '../level/model.ts';
import { roundNow } from '../pause.ts';

export function lighting() {
  return { ...torchUniforms(), torch: TORCH, tint: TORCH_TINT, time: { value: 0 }, room: { value: new THREE.Color() } };
}

export function illuminate(u: ReturnType<typeof lighting>, dark: boolean, security: boolean) {
  u.time.value = roundNow() * .001;
  u.room.value.setScalar(dark ? security ? .14 : .024 : .8);
}

// Convert the full colour before applying the premultiplied cover, including on a linear feed target.
export const LIGHT = TORCH_CONE + /* glsl */ `
uniform float time, torch;
uniform vec3 room, tint;
vec3 beamAt(vec3 at) {
  vec3 way = (viewMatrix * vec4(at, 1.)).xyz;
  float dist = length(way);
  return tint * torch * torchCone(way) / (1. + .2 * dist * dist) * mix(.42, 1., smoothstep(.3, 1.6, dist)) * 1.35;
}
vec4 show(vec3 colour, float cover) {
  vec3 rgb = linearToOutputTexel(vec4(max(colour, vec3(0.)) / max(cover, .001), 1.)).rgb;
  return vec4(rgb * cover, cover);
}
`;
