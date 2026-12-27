// Water in the tub and from the taps. From glsl-studies (MIT): the Fresnel and the ring term of liquids/12, the caustic
// lace of fn-209 (baked). One texture, two looks at it on phones, and the room's own reflection picture.
import * as THREE from 'three';
import { probeBox } from '../level/probes.ts';
import type { RoomId } from '../level/apartment.ts';
import type { Snapshot } from '../protocol.ts';
import { illuminate, lighting, LIGHT } from './light.ts';
import type { Fx } from './textures.ts';

const REFLECT = /* glsl */ `
uniform samplerCube sky; uniform vec3 low, high, eyeAt;
// The room in the water: where the ray meets its walls, and the torch's circle on them.
vec3 mirrored(vec3 from, vec3 r) { vec3 d = mix(r, vec3(1e-4), step(abs(r), vec3(1e-4))), t = max((high - from) / d, (low - from) / d);
  vec3 hit = from + r * min(min(t.x, t.y), t.z); return textureCube(sky, hit - eyeAt).rgb * (room + beamAt(hit)); }`;

// The centres of tap meshes are not their outlets. The mobile pack merges some of them.
export const mouths: Record<string, [number, number, number, number, number]> = {
  // x, height, z, bottom, radius
  bathtub: [5.112, .685, 1.45, .16, .013],
  bathSink: [6.53, .925, 2.51, .70, .0085],
  bath2Sink: [5.55, .992, 11.891, .74, .0085],
  bath2Shower: [6.30, .992, 11.936, .09, .01],
};

export function runningWater(fx: Fx, id: string, room: RoomId, security: boolean) {
  const sky = fx.probe(room);
  if (!sky) return;
  const [x, y, z, bottom, radius] = mouths[id];
  const box = probeBox(room);
  const u = { ...lighting(), map: { value: fx.water }, sky: { value: sky }, low: { value: box.min },
    high: { value: box.max }, eyeAt: { value: box.position }, size: { value: new THREE.Vector2(radius, y - bottom) } };
  const geometry = new THREE.CylinderGeometry(1, 1, 1, fx.phone ? 8 : 14, fx.phone ? 8 : 16, true).translate(0, -.5, 0);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (bottom - y) / 2, 0), (y - bottom) / 2 + .02);
  const material = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: /* glsl */ `uniform float time; uniform vec2 size; varying vec3 at, way; varying vec2 on;
void main() { float down = -position.y * size.y;
  float r = size.x * (.62 + .38 * exp(-down * 9.)) * (1. + .16 * sin(down * 62. - time * 26. + 2. * position.x) * smoothstep(.04, .22, down)) + size.x * .35 * smoothstep(.94, 1., -position.y);
  vec3 p = vec3(position.x * r + .0016 * sin(time * 9. - down * 14.) * down * 3., -down, position.z * r);
  way = normalize(vec3(normal.x, 0., normal.z)); on = vec2(atan(position.z, position.x) * .16, down);
  vec4 w = modelMatrix * vec4(p, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: LIGHT + REFLECT + /* glsl */ `varying vec3 at, way; varying vec2 on; uniform sampler2D map;
void main() { vec3 v = normalize(cameraPosition - at);
  vec4 a = texture2D(map, vec2(on.x * 2.2, on.y * .55 - time * 1.35));
  vec3 n = normalize(way + vec3(0., (a.y - .5) * .9, 0.) + (a.x - .5) * .8 * cross(way, vec3(0., 1., 0.)));
  float face = clamp(dot(n, v), 0., 1.), edge = pow(1. - face, 2.2);
  vec3 lit = room + beamAt(at);
  // Edges bend the dark and the light of the room into thin lines; the middle lets it through.
  float glint = pow(clamp(dot(n, normalize(v + vec3(.35, .5, -.2))), 0., 1.), 26.);
  vec3 colour = mirrored(at, reflect(-v, n)) * (.10 + .80 * edge) + lit * (vec3(.80, .90, .95) * (.06 + .45 * a.a * a.a) + .9 * glint);
  float cover = .12 + .45 * edge + .34 * a.a * a.a + .4 * glint;
  colour -= vec3(.10, .08, .07) * lit * smoothstep(.45, .75, edge) * (1. - smoothstep(.75, 1., edge));
  gl_FragColor = show(colour, clamp(cover, 0., 1.));
}` });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 3;
  return { mesh, update(state: Snapshot, on: boolean) {
    if (on) {
      illuminate(u, state.dark.includes(room), security);
      u.sky.value = fx.probe(room) ?? sky;
    }
    return on;
  } };
}
