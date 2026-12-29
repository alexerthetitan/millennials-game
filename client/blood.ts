// M-033 B: blood on the screen of whoever Sebi catches from 16 °C on, on that phone alone. It slaps over the whole picture, runs down in
// uneven drips, and stays at the edges with veins that swell with the heartbeat until he lets go. Real splatter pictures (gore/, see-
// through as they are), one full-screen pass over the flat and under the HUD (which is DOM), like the sweater's.
import { BufferAttribute, BufferGeometry, Camera, CustomBlending, GLSL3, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, Scene, Texture, TextureLoader, Vector2, WebGLRenderer } from 'three';
import type { Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';

const picture = {
  hits: [new URL('./gore/catch_hit_1.webp', import.meta.url).href, new URL('./gore/catch_hit_2.webp', import.meta.url).href, new URL('./gore/catch_hit_3.webp', import.meta.url).href],
  edges: [new URL('./gore/catch_edge_1.webp', import.meta.url).href, new URL('./gore/catch_edge_2.webp', import.meta.url).href],
  veins: new URL('./gore/catch_veins.webp', import.meta.url).href,
} as const;

/** Seconds. `beat`: one heartbeat. */
export const BLOOD = { hit: .3, run: 2, fade: .5, calm: .4, flash: .22, shake: .28, beat: 1.15 } as const;

/** What the snapshots say about a catch in the horror act: `caught` between these two (by the ear, or for good at once: they were not
 *  locked in), and whether he holds them now. */
export function grabbed(before: Snapshot | undefined, now: Snapshot, me: Character) {
  const mine = now.players.find((p) => p.character === me), was = before?.players.find((p) => p.character === me);
  const held = now.phase === 'playing' && now.act === 3 && mine?.held === 'ear';
  const caught = !!was && before!.phase === 'playing' && now.phase === 'playing' && now.act === 3 && now.tick - before!.tick <= 3
    && (held && was.held !== 'ear' || !!mine?.ghost && !was.ghost && was.locked !== 'in'
      // M-067: his attack comes before it.
      && (!was.held || was.held === 'slap' && !!before!.sebi?.slap?.strike));
  return { caught, held };
}

const ease = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** The picture `t` seconds after the hit, let go `gone` seconds ago. All 0 to 1: how much of the splash is there, how far it has run
 *  down, the edges, the flash, the swell of the veins, and all of it. */
/** `close`: it closes in from the edges, without the splash. */
export function bloodAt(t: number, gone: number | undefined, calm: boolean, close = false) {
  const start = calm ? BLOOD.calm : BLOOD.hit, beat = (t % BLOOD.beat) / BLOOD.beat;
  return {
    splash: close ? 0 : calm ? ease(0, BLOOD.calm, t) : ease(-.02, .05, t),
    run: Math.max(0, Math.min(1, (t - start) / BLOOD.run)),
    edge: close ? ease(0, .7, t) : ease(start * .6, start + 1, t),
    flash: calm || close ? 0 : Math.max(0, 1 - t / BLOOD.flash),
    // Up in a third of a beat, down in the rest: slow and small, never a blink.
    swell: calm ? .5 : ease(0, .34, beat) * (1 - ease(.34, 1, beat)),
    all: gone === undefined ? 1 : Math.max(0, Math.min(1, 1 - gone / BLOOD.fade)),
  };
}

const vertexShader = /* glsl */`
in vec3 position;
void main() { gl_Position = vec4(position, 1.); }`;
const fragmentShader = /* glsl */`
precision highp float;
uniform sampler2D hitMap, edgeMap, veinMap;
uniform vec2 res, flip; uniform float splash, run, edge, flash, swell, all, seed, shut, lid, veil;
out vec4 color;
float h1(float x) { return fract(sin(x * 127.1 + seed) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
// Outside the picture there is nothing: what has run down leaves the top clean.
vec4 blood(sampler2D map, vec2 at) { vec4 c = texture(map, vec2(at.x, 1. - at.y)); c *= step(0., at.y); return vec4(c.rgb * c.a, c.a); }
void main() {
  // M-081: nothing to see.
  if (max(max(shut, lid), veil) >= 1.) { color = vec4(0., 0., 0., 1.); return; }
  vec2 uv = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res;             // y down
  // 2:1 pictures, cover.
  float wide = res.x / res.y / 2.;
  vec2 at = (uv - .5) * (wide > 1. ? vec2(1., 1. / wide) : vec2(wide, 1.)) + .5;
  vec2 mid = (uv - .5) * 2.;
  float rim = length(mid * vec2(.92, 1.)), open = smoothstep(.55, 1.05, rim);
  vec4 c = vec4(0.);
  if (all * splash * (1. - run) > 0.) {
    vec2 p = at;
    p.x = mix(p.x, 1. - p.x, flip.x);
    // It lands a little larger than it settles.
    p = (p - .5) * mix(.86, 1., splash) + .5;
    // Every few centimetres it runs at its own speed; the fast ones pull a tail behind them.
    float lane = n1(p.x * 26.) * .6 + n1(p.x * 71. + 9.) * .4, down = run * run * .12 + run * (.05 + .62 * pow(lane, 2.4));
    vec4 top = vec4(0.);
    for (int i = 0; i < 5; i++) { vec4 s = blood(hitMap, p - vec2(0., down * (.4 + .15 * float(i)))); if (s.a > top.a) top = s; }
    // It thins from the middle outwards, the thin parts first.
    float left = 1. - smoothstep(0., 1., run * 1.25 - open * .35);
    left *= mix(1., smoothstep(.0, .5, top.a - run * .75 + .25), run);
    c = top * splash * left;
  }
  if (all * edge > 0.) {
    vec2 p = at, v = at;
    p.x = mix(p.x, 1. - p.x, flip.y);
    v = (v - .5) * (1. - .022 * swell) + .5;
    vec4 e = blood(edgeMap, p - vec2(0., (1. - edge) * -.03)) * edge;
    vec4 veins = blood(veinMap, v) * edge * (.62 + .38 * swell);
    float red = smoothstep(.62, 1.35, rim) * edge * (.34 + .22 * swell);
    c = over(over(c, veins), over(e, vec4(vec3(.23, .0, .012) * red, red)));
  }
  float f = flash * flash * .55;
  c = over(vec4(vec3(.62, .015, .02) * f, f), c);
  color = c * all;
  // M-081: the black closes in from the edges; the eyelids from above and below.
  if (max(max(shut, lid), veil) > 0.) {
    float ring = smoothstep(1.7 - 2.3 * shut, 2.2 - 2.3 * shut, length(mid * vec2(.8, 1.)));
    float slit = 1.75 * (1. - lid) * (1. - .22 * mid.x * mid.x) - .08, eye = lid > 0. ? smoothstep(slit - .28, slit + .08, abs(mid.y)) : 0.;
    float black = max(max(ring, eye), max(veil, smoothstep(.55, 1., shut)));
    color = over(vec4(vec3(.012, 0., .001) * (1. - shut) * black, black), color);
  }
}`;

let last = -1;
export function createBlood() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const loader = new TextureLoader(), blank = new Texture();
  const load = (url: string) => loader.loadAsync(url).then((map) => { map.generateMipmaps = false; map.minFilter = LinearFilter; return map; });
  let hits: Texture[] = [], edges: Texture[] = [], veins: Texture | undefined, gone = false;
  const uniforms = { hitMap: { value: blank }, edgeMap: { value: blank }, veinMap: { value: blank }, res: { value: new Vector2() }, flip: { value: new Vector2() }, seed: { value: 0 },
    splash: { value: 0 }, run: { value: 0 }, edge: { value: 0 }, flash: { value: 0 }, swell: { value: 0 }, all: { value: 0 }, shut: { value: 0 }, lid: { value: 0 }, veil: { value: 0 } };
  const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false,
    transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new Scene(), camera = new Camera();
  scene.add(mesh);
  let wounds = 0, on: number | undefined, off: number | undefined, soft = false, closing = false;
  const pictures = Promise.all([Promise.all(picture.hits.map(load)), Promise.all(picture.edges.map(load)), load(picture.veins)]).then(([a, b, c]) => {
    if (gone) { for (const map of [...a, ...b, c]) map.dispose(); return; }
    [hits, edges, veins] = [a, b, c];
    uniforms.hitMap.value = a[0];
    uniforms.edgeMap.value = b[0];
    uniforms.veinMap.value = c;
  }).catch((error) => console.warn('blood: no pictures, catches stay clean', error));
  return {
    /** He has them. `calm`: it fades in, no flash. */
    hit(now: number, calm: boolean) {
      if (!veins) return;
      // Never the same splash twice in a row, mirrored at random (never upside down: it runs down).
      let i = Math.floor(Math.random() * hits.length);
      if (i === last) i = (i + 1 + Math.floor(Math.random() * (hits.length - 1))) % hits.length;
      last = i;
      uniforms.hitMap.value = hits[i];
      uniforms.edgeMap.value = edges[Math.floor(Math.random() * edges.length)];
      uniforms.flip.value.set(Math.round(Math.random()), Math.round(Math.random()));
      uniforms.seed.value = Math.random() * 50;
      on = now;
      off = undefined;
      soft = calm;
      closing = false;
    },
    /** M-033 B: only the edges, before the last face. */
    close(now: number, calm: boolean) { this.hit(now, calm); closing = true; },
    /** M-199: what stays of it for good: the edges, wider the second time, and then they beat. */
    set wounds(n: number) { wounds = n; },
    /** Let go (or a ghost): it fades. */
    release(now: number) { if (on !== undefined) off ??= now; },
    /** At once: a connection that was gone, another round. */
    clear() { on = off = undefined; wounds = 0; },
    get shown() { return on !== undefined; },
    /** Radians on top of the look: a short shake with the hit. */
    shake(now: number) {
      const t = on === undefined || soft || closing ? BLOOD.shake : (now - on) / 1000, k = t >= 0 && t < BLOOD.shake ? (1 - t / BLOOD.shake) ** 2 * .035 : 0;
      return { pitch: k * Math.sin(t * 71), roll: k * Math.cos(t * 58) };
    },
    /** `dark`: M-081, the black over it, in the same pass. */
    draw(renderer: WebGLRenderer, now: number, dark: { shut: number; lid: number; veil: number } = { shut: 0, lid: 0, veil: 0 }) {
      // `hit` may lie ahead: his face is first.
      const look = on === undefined || now < on ? undefined : bloodAt((now - on) / 1000, off === undefined ? undefined : (now - off) / 1000, soft, closing);
      if (look && look.all <= 0) on = off = undefined;
      const stays = wounds > 1 ? .85 : wounds ? .5 : 0;
      if (!(look && look.all > 0) && !stays && !dark.shut && !dark.lid && !dark.veil) return;
      if (look) for (const name of ['splash', 'run', 'edge', 'flash', 'swell'] as const) uniforms[name].value = look[name];
      uniforms.all.value = Math.max(0, look?.all ?? 0);
      // Under a new splash the old edges are not seen; as that one goes they are what is left of it.
      if (stays && (look?.all ?? 0) < 1) {
        const all = look?.all ?? 0, beat = now / 1000 % BLOOD.beat / BLOOD.beat;
        for (const name of ['splash', 'flash'] as const) uniforms[name].value = look ? look[name] * all : 0;
        uniforms.run.value = look?.run ?? 1;
        uniforms.edge.value = stays + ((look?.edge ?? 0) - stays) * all;
        uniforms.swell.value = look?.swell ?? (wounds < 2 ? 0 : soft ? .5 : ease(0, .34, beat) * (1 - ease(.34, 1, beat)));
        uniforms.all.value = 1;
      }
      uniforms.shut.value = dark.shut;
      uniforms.lid.value = dark.lid;
      uniforms.veil.value = dark.veil;
      renderer.getDrawingBufferSize(uniforms.res.value);
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = clear;
    },
    /** Its shader and pictures, behind the loading. */
    async compile(renderer: WebGLRenderer) {
      renderer.compile(scene, camera);
      // One that hangs does not hold up the flat's shaders.
      await Promise.race([pictures, new Promise((done) => setTimeout(done, 4000))]);
      if (gone) return;
      for (const map of [...hits, ...edges, ...veins ? [veins] : []]) renderer.initTexture(map);
    },
    dispose() { gone = true; on = undefined; geometry.dispose(); material.dispose(); for (const map of [...hits, ...edges, ...veins ? [veins] : []]) map.dispose(); },
  };
}
