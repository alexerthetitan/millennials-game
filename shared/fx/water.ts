// Water in the tub and from the taps. From glsl-studies (MIT): the Fresnel and the ring term of liquids/12, the caustic
// lace of fn-209 (baked). One texture, two looks at it on phones, and the room's own reflection picture.
import * as THREE from 'three';
import { probeBox } from '../level/probes.ts';
import type { RoomId } from '../level/apartment.ts';
import { TOP } from '../level/stairs.ts';
import { TUB, tubLevel } from './level.ts';
import { shower } from './shower.ts';
import type { Snapshot } from '../protocol.ts';
import { illuminate, lighting, LIGHT } from './light.ts';
import type { Fx } from './textures.ts';

type WaterState = Pick<Snapshot, 'tick' | 'dark' | 'stairs' | 'water' | 'tub' | 'temperature'>;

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
  // M-176: wider than a real spout, so that it is seen from the door.
  bath2Shower: [6.30, .992, 11.936, .102, .017],
};

// Start with the blockout stream. Only replace it when both the study and its room probe are available.
export function outlet(id: string, room: RoomId, original: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, security: boolean) {
  let loaded: ReturnType<typeof runningWater>;
  return {
    room, on: false,
    get mesh(): THREE.Object3D { return loaded?.mesh ?? original; },
    attach(fx?: Fx) {
      loaded = fx && runningWater(fx, id, room, security);
      if (!loaded) return false;
      loaded.mesh.visible = false;
      original.parent?.add(loaded.mesh);
      original.removeFromParent();
      original.geometry.dispose();
      original.material.dispose();
      return true;
    },
    update(state: WaterState, on: boolean) { return loaded?.update(state, on) ?? on; },
    warm(culled?: THREE.Object3D[]) {
      this.mesh.traverse((part) => {
        part.visible = true;
        if (culled && part.frustumCulled) { culled.push(part); part.frustumCulled = false; }
      });
    },
  };
}

export function runningWater(fx: Fx, id: string, room: RoomId, security: boolean) {
  const sky = fx.probe(room);
  if (!sky) return;
  const [x, y, z, bottom, radius] = mouths[id];
  const box = probeBox(room);
  const u = { ...lighting(), map: { value: fx.water }, sky: { value: sky }, low: { value: box.min },
    high: { value: box.max }, eyeAt: { value: box.position }, size: { value: new THREE.Vector2(radius, y - bottom) }, thick: { value: id === 'bath2Shower' ? 1 : 0 } };
  const geometry = new THREE.CylinderGeometry(1, 1, 1, fx.phone ? 8 : 14, fx.phone ? 8 : 16, true).translate(0, -.5, 0);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (bottom - y) / 2, 0), (y - bottom) / 2 + .02);
  const material = fx.material?.('stream', u) ?? new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: /* glsl */ `uniform float time; uniform vec2 size; varying vec3 at, way; varying vec2 on;
void main() { float down = -position.y * size.y;
  float r = size.x * (.62 + .38 * exp(-down * 9.)) * (1. + .16 * sin(down * 62. - time * 26. + 2. * position.x) * smoothstep(.04, .22, down)) + size.x * .35 * smoothstep(.94, 1., -position.y);
  vec3 p = vec3(position.x * r + .0016 * sin(time * 9. - down * 14.) * down * 3., -down, position.z * r);
  way = normalize(vec3(normal.x, 0., normal.z)); on = vec2(atan(position.z, position.x) * .16, down);
  vec4 w = modelMatrix * vec4(p, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: LIGHT + REFLECT + /* glsl */ `varying vec3 at, way; varying vec2 on; uniform sampler2D map; uniform float thick;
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
  float body = thick * (.22 + .3 * a.a); colour += vec3(.66, .86, .96) * lit * body; cover += body;
  gl_FragColor = show(colour, clamp(cover, 0., 1.));
}` });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 3;
  const extra = id === TUB ? surface(fx, u) : id === 'bath2Shower' ? shower(fx, u, (inputs) => pool(fx, inputs), x, z) : undefined;
  const group = new THREE.Group();
  group.add(mesh);
  if (extra) group.add(...extra.parts);
  return { mesh: group, update(state: WaterState, on: boolean) {
    const wet = extra?.update(state, on) ?? false;
    mesh.visible = on;
    if (on || wet) {
      illuminate(u, state.dark.includes(room), security);
      u.sky.value = fx.probe(room) ?? sky;
    }
    return on || wet;
  } };
}

type Water = ReturnType<typeof lighting> & {
  map: { value: THREE.Texture }; sky: { value: THREE.Texture }; size: { value: THREE.Vector2 };
};

const world = 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

/** Water lying in something: the tub, the shower's tray. */
function pool(fx: Fx, uniforms: Record<string, { value: unknown }>) {
  return fx.material?.('bath', uniforms) ?? new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, defines: fx.phone ? { PHONE: 1 } : {},
    vertexShader: world, fragmentShader: LIGHT + REFLECT + /* glsl */ `
varying vec3 at; uniform sampler2D map; uniform vec2 hit; uniform float run, depth, black, rim; uniform vec4 tub;
// First the tub's own white side above the water, then the room.
vec3 seen(vec3 from, vec3 r) { vec2 d = mix(r.xz, vec2(1e-4), step(abs(r.xz), vec2(1e-4))), t = max((tub.zw - from.xz) / d, (tub.xy - from.xz) / d);
  float up = r.y * min(t.x, t.y); vec3 hit = from + r * min(t.x, t.y);
  return mix(vec3(.62, .62, .60) * (room + beamAt(hit)), mirrored(from, r), smoothstep(rim - .012, rim + .012, up)); }
void main() {
  vec2 p = at.xz; float slow = mix(1., .35, black);
  vec4 a = texture2D(map, p * 1.1 + vec2(.021, .013) * time * slow);
  vec2 s = a.xy - .5;
  s += texture2D(map, p.yx * mix(1.9, .8, black) - vec2(.017, .026) * time * slow).yx - .5;
  s *= mix(.16 + .22 * run, .060, black);
  // Rings from where the water falls in; black water breathes by itself.
  vec2 off = p - hit; float d = length(off);
  s += run * .42 * off / max(d, .01) * cos(d * 95. - time * 15.) * exp(-4.5 * d) * smoothstep(.0, .05, d);
  s += black * .07 * off / max(d, .01) * cos(d * 26. - time * 1.7) * exp(-1.6 * d);
  vec3 n = normalize(vec3(-s.x, 1., -s.y)), v = normalize(cameraPosition - at);
  float face = clamp(dot(n, v), 0., 1.), fresnel = mix(.05, .075, black) + .95 * pow(1. - face, 5.);
  vec3 light = room + beamAt(at);
  float thick = depth / max(.35, v.y), cover = mix(1. - exp(-1.2 * thick), .97, black);
  vec3 body = mix(vec3(.40, .62, .62), vec3(.004, .005, .007), black) * light;
#ifndef PHONE
  vec2 q = (p - v.xz / max(.35, v.y) * depth * .6) * 1.5 + s * .16; float lace = min(texture2D(map, q + time * .012).b, texture2D(map, q.yx * 1.1 - time * .015).b + .25);
#else
  float lace = a.b;
#endif
  vec3 colour = body * cover + (1. - black) * vec3(.85, 1., .97) * light * lace * lace * .055 * (1. - fresnel);
  float foam = run * (1. - smoothstep(.0, .10, d + (a.a - .5) * .07)) * (.45 + .55 * a.a);
  colour = colour * (1. - fresnel) + seen(at, reflect(-v, n)) * fresnel * mix(1., 1.6, black);
  // The lens of the torch itself, where a ripple turns to the eye.
  colour += torch * pow(clamp(dot(n, normalize(v + vec3(0., .55, 0.))), 0., 1.), 260.) * vec3(.8, .85, .9);
  colour = mix(colour, vec3(.92, .97, 1.) * light, foam * .75);
  gl_FragColor = show(colour, 1. - (1. - cover) * (1. - fresnel) * (1. - foam * .75));
}` });
}

function surface(fx: Fx, water: Water) {
  const box = { x: 4.98, z: 1.14, w: 1.66, d: .63 };
  const [x, y, z, bottom] = mouths.bathtub;
  const uniforms = { ...water, hit: { value: new THREE.Vector2(x, z) }, run: { value: 1 }, depth: { value: .2 },
    rim: { value: .15 }, tub: { value: new THREE.Vector4(box.x, box.z, box.x + box.w, box.z + box.d) }, black: { value: 0 } };
  const material = pool(fx, uniforms);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(box.w, box.d).rotateX(-Math.PI / 2).translate(box.x + box.w / 2, 0, box.z + box.d / 2), material);
  mesh.renderOrder = 2;
  return { parts: [mesh], update(state: WaterState, on: boolean) {
    const top = state.stairs?.floor === TOP;
    // The existing find still owns the model underneath, its outline and the fire after USE.
    const black = top && !!state.stairs?.odd?.includes('tub');
    const height = top ? 0 : tubLevel(state);
    mesh.visible = black || height > 0;
    mesh.position.y = black ? .546 : bottom + height;
    water.size.value.y = y - mesh.position.y;
    uniforms.run.value = on && !black ? 1 : 0;
    uniforms.depth.value = mesh.position.y - bottom;
    uniforms.rim.value = .55 - mesh.position.y;
    uniforms.black.value = Number(black);
    return mesh.visible;
  } };
}
