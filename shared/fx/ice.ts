// The block of ice around the thermostat, frost on glass and walls, and cold steam. From glsl-studies (MIT): the crystals
// of materials/09 (baked, one texture), the Fresnel and the inner cracks after ice/13.
import * as THREE from 'three';
import { LIGHT, illuminate, lighting } from './light.ts';
import type { Fx } from './textures.ts';

/** A box that has melted a little: round edges, no flat side. */
function lump(w: number, h: number, d: number, n: number) {
  const g = new THREE.BoxGeometry(w, h, d, n, n, n), p = g.getAttribute('position'), v = new THREE.Vector3(), q = new THREE.Vector3(), seen = new Map<string, number[]>();
  const r = .045, wave = (x: number, y: number, z: number) => Math.sin(x * 21 + y * 9) * Math.sin(y * 17 - z * 13 + 1) + .6 * Math.sin(z * 31 + x * 27 + 2) * Math.sin(y * 29 + x * 11);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    q.set(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r * .3, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
    const out = v.clone().sub(q);
    if (out.lengthSq() > 1e-9) v.copy(q).addScaledVector(out.normalize(), r + .007 * wave(v.x, v.y, v.z));
    // Wider at the foot, where the melt froze again.
    const foot = 1 + .10 * Math.max(0, -v.y / h - .28) * 4;
    v.x *= foot; v.z *= foot;
    p.setXYZ(i, v.x, Math.max(-h / 2, v.y), v.z);
  }
  g.deleteAttribute('uv');
  // One smooth skin over the box's seams.
  g.computeVertexNormals();
  const normal = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(4)).join(); (seen.get(key) ?? seen.set(key, []).get(key)!).push(i); }
  for (const same of seen.values()) { v.set(0, 0, 0); for (const i of same) v.add(q.fromBufferAttribute(normal, i)); v.normalize(); for (const i of same) normal.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

function block(fx: Fx, shared: ReturnType<typeof lighting>) {
  const { frost: map, phone } = fx;
  const uniforms = { ...shared, map: { value: map }, cracks: { value: 0 } };
  const mesh = new THREE.Mesh(lump(.38, .34, .3, phone ? 7 : 14), fx.material?.('ice', uniforms) ?? new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, defines: phone ? { PHONE: 1 } : {},
    vertexShader: 'varying vec3 own, at, n, ownWay; void main() { own = position; vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; n = normalize(mat3(modelMatrix) * normal); ownWay = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: LIGHT + /* glsl */ `varying vec3 own, at, n, ownWay; uniform sampler2D map; uniform float cracks;
// A crack is a bent sheet inside the ice: where the look goes through it, it shines like a broken face.
vec2 sheet(vec3 way, vec3 up, float off, float seed) {
  float denom = dot(way, up);
  float t = (off - dot(own, up)) / (abs(denom) < .0001 ? .0001 : denom); vec3 q = own + way * t;
  float inside = step(0., t) * step(abs(q.x), .185) * step(abs(q.y), .165) * step(abs(q.z), .145);
  vec4 a = texture2D(map, vec2(dot(q, vec3(1.7, .6, .9)), dot(q, vec3(-.5, 1.9, .8))) + seed);
  float ragged = (1. - smoothstep(.30, .62, length(q.xy + vec2(seed * .2 - .1, .02)) * 3.4 + (a.a - .5) * .5));
  return vec2(inside * ragged * (.30 + .9 * pow(a.a, 2.)), (1. - smoothstep(.0012, .0045, abs(dot(own, up) - off + (a.x - .5) * .018))));
}
void main() {
  vec3 v = normalize(cameraPosition - at), way = normalize(ownWay), side = abs(n);
  vec2 uv = side.y > max(side.x, side.z) ? own.xz : side.x > side.z ? own.zy : own.xy;
  vec4 a = texture2D(map, uv * 1.25 + .31);
  vec3 m = normalize(n + .55 * vec3(a.x - .5, a.y - .5, a.x - a.y) * a.b);
  float face = clamp(dot(m, v), 0., 1.), rim = pow(1. - clamp(dot(n, v), 0., 1.), 2.4);
  // Clear around the thermostat's face, frosted towards the edges and the foot: the display must read.
  float away = length((own.xy + way.xy * .1) * vec2(1., 1.15));
  float frost = smoothstep(.085, .20, away + (.5 - a.a) * .10) * (.35 + .65 * a.b);
  vec3 lit = room + beamAt(at);
  vec3 deep = vec3(.20, .46, .60), pale = vec3(.80, .92, 1.);
  float milk = (1. - smoothstep(-.19, .02, own.y)) * .5 + smoothstep(.10, .24, length(own * vec3(1., 1., .6))) * .22;
  // Its faces throw back soft patches of the room, broken where the skin is uneven.
  vec3 back = reflect(-v, m); float patch_ = smoothstep(.15, .75, back.y) * .30 + smoothstep(.80, .95, abs(back.x)) * .35;
  milk *= smoothstep(.05, .13, away); frost *= .75;
  float cover = .20 + .55 * rim + .42 * frost + .55 * milk + .25 * patch_;
  vec3 colour = (deep * (.17 + .30 * rim + .30 * milk) + pale * (.36 * frost + .50 * rim + .30 * milk + .28 * patch_)) * lit;
#ifndef PHONE
  // Bubbles and veils deeper in.
  vec4 b = texture2D(map, (uv + way.xy * .09) * 3.1); float veil = pow(b.a, 3.) * smoothstep(.07, .16, away) * .35; colour += pale * veil * lit; cover += veil * .5;
#endif
  vec2 c = vec2(0.);
  if (cracks > .5) c = max(c, sheet(way, normalize(vec3(.55, .80, .25)), .035, .13));
  if (cracks > 1.5) c = max(c, sheet(way, normalize(vec3(-.75, .55, .35)), -.02, .57));
  if (cracks > 2.5) c = max(c, sheet(way, normalize(vec3(.2, -.5, .85)), .03, .81));
  float broken = clamp(c.x * .55 + c.y * .9, 0., 1.) * mix(.12, 1., smoothstep(.06, .10, away));
  colour += vec3(.88, .97, 1.) * lit * broken; cover += broken * .7;
  float shine = pow(clamp(dot(m, normalize(v + vec3(.15, .35, 0.))), 0., 1.), 90.);
  colour += lit * shine * vec3(.95, 1., 1.) * .8;
  // Intersect this sight line with the actual dial plane, including at a steep angle.
  vec2 dial = own.xy + way.xy * ((-.025 - own.z) / max(.001, way.z));
  vec2 outside = abs(dial) - vec2(.083, .058);
  float mask = mix(.055, 1., smoothstep(0., .032, max(outside.x, outside.y)));
  gl_FragColor = show(colour * mask, clamp(cover, 0., .93) * mask);
}` }));
  mesh.renderOrder = 3;
  return { mesh, uniforms };
}


// A patch on the dresser and a shallow bank of mist below the dial.
const plane = /* glsl */ `
varying vec3 at; varying vec2 on;
void main() {
  on = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  at = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function frozen(fx: Fx, security: boolean) {
  const shared = lighting();
  const ice = block(fx, shared);
  const frostInputs = { ...shared, map: { value: fx.frost } };
  const frost = new THREE.Mesh(new THREE.PlaneGeometry(.62, .36), fx.material?.('frost', frostInputs) ?? new THREE.ShaderMaterial({
    uniforms: frostInputs,
    vertexShader: plane, transparent: true, depthWrite: false, premultipliedAlpha: true,
    fragmentShader: LIGHT + /* glsl */ `
varying vec3 at; varying vec2 on; uniform sampler2D map;
void main() {
  vec4 a = texture2D(map, on * vec2(.62, .36) * .95);
  float r = length(on - .5) * 2.;
  float here = smoothstep(0., .14, 1.25 - r - (a.a - .3) * .55) * (1. - smoothstep(.8, 1., r));
  vec3 v = normalize(cameraPosition - at);
  vec3 k = normalize(vec3((a.r - .5) * 1.5, 1., (.5 - a.g) * 1.5));
  float spark = pow(clamp(dot(k, normalize(v + vec3(.1, .45, .1))), 0., 1.), 60.);
  float ice = a.b * here;
  gl_FragColor = show((room + beamAt(at)) * (vec3(.58, .74, .86) * .85 + vec3(.95, 1., 1.) * spark * .55) * ice, ice * .8);
}`,
  }));
  frost.rotation.x = -Math.PI / 2;
  frost.renderOrder = 2;
  const steamInputs = { ...shared, map: { value: fx.water } };
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(.61, .22), fx.material?.('steam', steamInputs) ?? new THREE.ShaderMaterial({
    uniforms: steamInputs,
    vertexShader: plane, transparent: true, depthWrite: false, premultipliedAlpha: true,
    fragmentShader: LIGHT + /* glsl */ `
varying vec3 at; varying vec2 on; uniform sampler2D map;
void main() {
  vec2 p = on * vec2(.61, .22) * .34;
  float mask = smoothstep(0., .30, min(on.x, 1. - on.x)) * smoothstep(0., .18, on.y) * (1. - smoothstep(.65, 1., on.y));
  float a = texture2D(map, p + vec2(.02, .05) * time, 2.).a;
  float cover = .48 * mask * smoothstep(-.15, 1.05, a) * smoothstep(.25, .8, distance(at, cameraPosition));
  gl_FragColor = show(vec3(.74, .85, .93) * (room * 1.1 + beamAt(at) * .75) * cover, cover);
}`,
  }));
  steam.rotation.y = Math.PI;
  steam.renderOrder = 4;
  return { block: ice.mesh, frost, steam, update(visible: boolean, hits: number, dark: boolean) {
    ice.mesh.visible = frost.visible = steam.visible = visible;
    if (!visible) return;
    illuminate(shared, dark, security);
    ice.uniforms.cracks.value = hits;
  } };
}
