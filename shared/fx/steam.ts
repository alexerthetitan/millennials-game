import * as THREE from 'three';
import { LIGHT, lighting } from './light.ts';
import type { Fx } from './textures.ts';

export const plane = /* glsl */ `
varying vec3 at; varying vec2 on;
void main() {
  on = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  at = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** A bank of mist on one plane. `flow`: how the picture slides (down for the ice, up for hot water). */
export function mist(fx: Fx, shared: ReturnType<typeof lighting>, w: number, h: number, flow: [number, number]) {
  const inputs = { ...shared, map: { value: fx.water }, amount: { value: 1 }, patch_: { value: new THREE.Vector2(w, h).multiplyScalar(.34) },
    flow: { value: new THREE.Vector2(...flow) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fx.material?.('steam', inputs) ?? new THREE.ShaderMaterial({
    uniforms: inputs,
    vertexShader: plane, transparent: true, depthWrite: false, premultipliedAlpha: true,
    fragmentShader: LIGHT + /* glsl */ `
varying vec3 at; varying vec2 on; uniform sampler2D map; uniform float amount; uniform vec2 patch_, flow;
void main() {
  vec2 p = on * patch_;
  float mask = smoothstep(0., .30, min(on.x, 1. - on.x)) * smoothstep(0., .18, on.y) * (1. - smoothstep(.65, 1., on.y));
  float a = texture2D(map, p + flow * time, 2.).a;
  float cover = .48 * amount * mask * smoothstep(-.15, 1.05, a) * smoothstep(.25, .8, distance(at, cameraPosition));
  gl_FragColor = show(vec3(.74, .85, .93) * (room * 1.1 + beamAt(at) * .75) * cover, cover);
}`,
  }));
  mesh.renderOrder = 4;
  return { mesh, inputs };
}
