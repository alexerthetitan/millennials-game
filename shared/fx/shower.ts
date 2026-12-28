// M-176: what makes the running shower of Baia 2 seen from the door: a film of water in the tray, drops where it lands,
// a wet wall and a little steam. Fixed geometry, moved by the shaders; the pictures are the ones the water already has.
import * as THREE from 'three';
import { ROUND } from '../constants.ts';
import { wetness } from './level.ts';
import { LIGHT, type lighting } from './light.ts';
import { mist, plane } from './steam.ts';
import type { Fx } from './textures.ts';

/** The tray's floor inside its rounded rim, the height of the film on it, and the tiles behind (tools/rooms/bath2/build.py). */
const TRAY = { x0: 5.93, x1: 6.615, z0: 11.415, z1: 12.025, round: .07, film: .102, rim: .149 }, WALL = 12.106;

type Shared = ReturnType<typeof lighting> & { map: { value: THREE.Texture }; sky: { value: THREE.Texture } };
type Pool = (uniforms: Shared & Record<string, { value: unknown }>) => THREE.Material;

/** Steam shows more in a cold flat: 1 at 16 °C and below, .45 once it is warm. */
export const steamAt = (temperature: number) => 1 - .55 * THREE.MathUtils.clamp((temperature - 16) / (ROUND.target - 16), 0, 1);

function film(hit: THREE.Vector2) {
  const { x0, x1, z0, z1, round: r } = TRAY, s = new THREE.Shape();
  // Drawn around the place the water lands, so that it can spread from there.
  const [l, t, w, h] = [x0 - hit.x, hit.y - z1, x1 - x0, z1 - z0];
  s.moveTo(l + r, t).lineTo(l + w - r, t).quadraticCurveTo(l + w, t, l + w, t + r).lineTo(l + w, t + h - r)
    .quadraticCurveTo(l + w, t + h, l + w - r, t + h).lineTo(l + r, t + h).quadraticCurveTo(l, t + h, l, t + h - r)
    .lineTo(l, t + r).quadraticCurveTo(l, t, l + r, t);
  return new THREE.ShapeGeometry(s, 4).rotateX(-Math.PI / 2);
}

function drops(count: number) {
  const one = new THREE.OctahedronGeometry(1), n = one.attributes.position.count;
  const position = new Float32Array(count * n * 3), seed = new Float32Array(count * n * 2);
  for (let i = 0; i < count; i++) {
    position.set(one.attributes.position.array, i * n * 3);
    for (let k = 0; k < n; k++) seed.set([(i * .618034) % 1, (i * .754878 + .13) % 1], (i * n + k) * 2);
  }
  one.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(position.slice(), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(seed, 2));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .08, 0), .28);
  return geometry;
}

export function shower(fx: Fx, u: Shared, pool: Pool, x: number, z: number) {
  const hit = new THREE.Vector2(x, z), wet = { value: 0 }, run = { value: 1 };
  const tray = new THREE.Mesh(film(hit), pool({ ...u, hit: { value: hit }, run, depth: { value: .14 }, black: { value: 0 },
    rim: { value: TRAY.rim - TRAY.film }, tub: { value: new THREE.Vector4(TRAY.x0, TRAY.z0, TRAY.x1, TRAY.z1) } }));
  tray.position.set(x, TRAY.film, z);
  tray.renderOrder = 2;

  const wallInputs = { ...u, amount: wet };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(.74, .72), fx.material?.('wet', wallInputs) ?? new THREE.ShaderMaterial({
    uniforms: wallInputs, vertexShader: plane, transparent: true, depthWrite: false, premultipliedAlpha: true,
    fragmentShader: LIGHT + /* glsl */ `
varying vec3 at; varying vec2 on; uniform sampler2D map; uniform float amount;
void main() {
  // Runs of water: the picture pulled long, sliding down.
  float a = texture2D(map, vec2(on.x * 1.3, on.y * .16 + time * .07)).a;
  float mask = amount * smoothstep(0., .25, min(on.x, 1. - on.x) + (a - .5) * .12) * (1. - smoothstep(.45, 1., on.y + (a - .5) * .35));
  float cover = mask * (.24 + .22 * a), glint = mask * a * a * a * .4;
  gl_FragColor = show((room + beamAt(at)) * (vec3(.20, .25, .27) * cover + vec3(.80, .92, 1.) * glint), cover + glint);
}` }));
  wall.rotation.y = Math.PI;
  wall.position.set(x, .15 + .36, WALL - .003);
  wall.renderOrder = 2;

  const splash = new THREE.Mesh(drops(fx.phone ? 18 : 30), fx.material?.('drops', u) ?? new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: /* glsl */ `uniform float time; varying vec3 at;
void main() {
  // Each drop leaves in its own direction, falls back within half a second and starts again.
  float t = fract(time * 2.1 + uv.y * 7.) * .46, way = uv.x * 6.2832, up = 1. + .9 * fract(uv.y * 5.7);
  float y = up * t - 4.9 * t * t, out_ = .02 + (.14 + .3 * fract(uv.x * 3.3)) * t;
  vec3 p = position * vec3(1., 1.5, 1.) * (.0035 + .003 * uv.y) * step(0., y) + vec3(cos(way) * out_, y, sin(way) * out_);
  vec4 w = modelMatrix * vec4(p, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: LIGHT + /* glsl */ `varying vec3 at;
void main() { gl_FragColor = show((room + beamAt(at)) * vec3(.86, .96, 1.) * .8, .8); }` }));
  splash.position.set(x, TRAY.film, z);
  splash.renderOrder = 3;

  const steam = mist(fx, u, .66, .95, [.015, -.09]);
  // Towards the door and the room's camera, a little in front of the stream.
  steam.mesh.position.set(x - .05, TRAY.film + .45, z - .12);
  steam.mesh.rotation.y = Math.PI + .35;

  const level = wetness();
  return { parts: [tray, wall, splash, steam.mesh], update(state: { tick: number; temperature: number }, on: boolean) {
    const now = wet.value = level(state.tick, on);
    splash.visible = on;
    tray.visible = wall.visible = now > 0;
    tray.scale.setScalar(Math.max(.01, Math.sqrt(now)));
    run.value = Number(on);
    steam.mesh.visible = now > 0;
    steam.inputs.amount.value = now * now * steamAt(state.temperature);
    return now > 0;
  } };
}
