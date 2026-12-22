// M-054: before 16 °C Sebi pulls a sweater over your head: the hem drops over the eyes, the inside of it with the light
// coming through the stitches, the neck hole slides down, and the collar stays at the bottom of the view while you are
// slowed. One full-screen triangle over the flat and under the HUD (which is DOM), blended on what is there: no picture
// files, no second look at the room. Ported from the lead's preview (Task 54 files/sweater.frag).
import { GLSL3, Mesh, BufferAttribute, BufferGeometry, Camera, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, Scene, Vector2, WebGLRenderer } from 'three';

/** The preview's clock runs this much faster: over the head in 1.5 s. It slides off in `OFF` ms. */
const PACE = 1.35, OFF = 550;
/** Where the collar has settled, for a page that comes back in the middle of it (s of the shader's clock). */
const WORN = 6;

const vertexShader = /* glsl */`
in vec3 position;
void main() { gl_Position = vec4(position, 1.); }`;

const fragmentShader = /* glsl */`
precision highp float;
uniform vec2 res; uniform float t, off;
out vec4 color;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
// 3x5 digits "23" and a zigzag, one stitch per pixel: the pattern of the wool.
float digit(vec2 c, float d) {
  if (c.x < 0. || c.x > 2. || c.y < 0. || c.y > 4.) return 0.;
  if (mod(c.y, 2.) < .5) return 1.;
  if (c.y < 2.) return step(1.5, c.x);
  return d < 2.5 ? step(c.x, .5) : step(1.5, c.x);
}
vec3 yarn(vec2 cell) {
  vec3 red = vec3(.62, .075, .085), cream = vec3(.93, .86, .72), navy = vec3(.07, .10, .21);
  float y = mod(cell.y, 26.), x = cell.x;
  if (y < 2.) return cream;
  if (y < 7.) { float z = abs(mod(x, 8.) - 4.); return abs(y - 2.5 - z) < 1.1 ? cream : navy; }
  if (y < 9.) return cream;
  if (y >= 13. && y < 18.) { float m = mod(x, 14.); float d = digit(vec2(m - 2., y - 13.), 2.) + digit(vec2(m - 6., y - 13.), 3.);
    if (m > 9.5 && m < 11.5 && y < 15.) d = 1.; return d > .5 ? cream : red; }
  if (y >= 22. && mod(x + y, 2.) < .5 && y < 24.) return cream;
  return red;
}
// Stocking stitch: two leaning strands per cell. xyz: colour lit; w: how thin the wool is there (light comes through).
vec4 knit(vec2 q, float thin) {
  float col = floor(q.x), fx = fract(q.x), side = fx < .5 ? 1. : -1., lx = (fx < .5 ? fx : 1. - fx) * 2.;
  float yy = q.y + lx * .62 - .3, row = floor(yy);
  vec2 cell = vec2(col, row);
  float ax = (lx - .5) * 1.08, ay = fract(yy) - .5, r = length(vec2(ax, ay * .98));
  float hgt = sqrt(max(0., 1. - pow(r / .56, 2.)));
  float ply = .5 + .5 * sin((ay * 1.5 + ax * side * .9) * 26.);
  float fuzz = n2(q * 19.) * .5 + n2(q * 43.) * .5;
  vec3 c = yarn(cell) * (.86 + .28 * h1(cell));
  c *= (.34 + .62 * hgt - ax * .22 * side - ay * .42) * (.80 + .24 * ply) * (.78 + .44 * fuzz);
  return vec4(c, (1. - smoothstep(.0, .55, hgt)) * thin);
}
void main() {
  vec2 uv = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res;             // y down
  vec2 s = vec2((uv.x - .5) * res.x / res.y, uv.y);                         // x centred, in screen heights
  float tug = sin(t * 17.) * exp(-pow((t - .95) / .45, 2.)) * .022;         // the head being shaken
  // 1. the hem drops over the eyes 2. inside 3. the neck hole slides down over them
  float hem = mix(-.35, 1.6, smoothstep(.05, .50, t)) + .10 * s.x * s.x + .02 * sin(s.x * 7. + t * 9.);
  float inside = smoothstep(.35, .55, t), out_ = smoothstep(1.25, 2.0, t);
  float settle = 1. + .05 * sin((t - 2.) * 13.) * exp(-max(0., t - 2.) * 5.) * step(2., t);
  // the hole: an ellipse, from a slit above the screen to wider than it; it ends as a collar along the bottom edge
  vec2 cen = vec2(.05 * (1. - out_) + tug, mix(-.42, .18, out_));
  vec2 rad = vec2(mix(.10, 1.16, pow(out_, 1.4)), mix(.05, .70, out_)) * settle + vec2(.95, .75) * off;
  vec2 d = (s - cen) / rad;
  float ang = atan(d.y, d.x), wob = .012 * sin(ang * 5. + t * 3.) + .006 * sin(ang * 11. - t * 5.);
  float dist = (length(d) * (1. + wob) - 1.) * min(rad.x, rad.y);           // from the hole's rim (+ = wool)
  float hemD = hem - s.y;                                                   // + = wool above the hem
  bool hole = t >= 1.2;
  // fluff in front of the eyes just after
  float flu = 0.;
  if (t > 1.45 && t < 4.) for (int i = 0; i < 9; i++) {
    float fi = float(i), t0 = t - 1.45 - .03 * fi;
    if (t0 <= 0. || t0 >= 2.2) continue;
    vec2 p = vec2((h1(vec2(fi, 1.)) - .5) * 1.7 + .05 * sin(t0 * 3. + fi), .12 + h1(vec2(fi, 2.)) * .45 + t0 * (.13 + .12 * h1(vec2(fi, 3.))));
    vec2 q = s - p; float a = t0 * 2. + fi; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.y += q.x * q.x * 14.;
    flu = max(flu, (1. - smoothstep(.0018, .0040, abs(q.y))) * (1. - smoothstep(.018, .026, abs(q.x))) * (1. - smoothstep(1.5, 2.2, t0)));
  }
  // nothing of it here: most of the screen, for as long as the collar is on
  if (flu <= 0. && (hole ? dist < -.23 : hemD < -.17)) discard;
  // stray hairs of wool at the edges
  float hair = (n2(vec2(ang * 70., t * .6)) - .5) * .020 + (n2(vec2(ang * 190., 3.)) - .5) * .014;
  float m = smoothstep(-.004, .004, hemD + (n2(vec2(s.x * 60., 1.)) - .5) * .02) * (hole ? smoothstep(-.004, .004, dist + hair) : 1.);
  // shade of the wool on the room
  float shade = .55 * (1. - off) * (hole ? smoothstep(.22, .0, -dist) : smoothstep(.16, .0, -hemD));
  vec3 wool = vec3(0.);
  if (m > 0.) {
    float colW = mix(.05, .150, out_), band = hole ? 1. - smoothstep(colW * .94, colW, dist) : 0.;
    if (band < 1.) {
      // the wool's own coordinates: it slides down over the face, stretched over the nose in the middle
      float slide = (t < .5 ? hem : 1.6 + (t - .5) * .55) + tug * 2.;
      float nose = exp(-dot(s - vec2(.0, .52), s - vec2(.0, .52)) * 5.) * inside * (1. - out_);
      vec2 w = vec2(s.x * (1. - .30 * nose) + .03 * sin(s.y * 5. + t * 6.) * inside, (s.y - slide) * (1. - .22 * nose));
      vec4 k = knit(vec2(w.x * 17. + 40., w.y * 19.04 + 80.), .35 + 1.1 * nose + .35 * inside);
      float fold = .62 + .62 * n2(vec2(s.x * 3. + t * .6, s.y * 1.3 - t * 1.3));
      // inside it is dark and warm; the room only glows through the stitches
      wool = k.rgb * fold * mix(1.12, .50, inside * (1. - out_)) + vec3(.62, .40, .24) * k.a * inside * (1. - out_ * .8) * .9;
      float bandH = (1. - smoothstep(.13, .14, hemD)) * (1. - inside);
      wool = mix(wool, vec3(.60, .07, .08) * (.22 + .85 * pow(abs(sin(s.x * 34.)), .7)) * (.45 + .7 * sin(clamp(hemD / .14, 0., 1.) * 3.1416)), bandH);
    }
    // the collar: ribs across the edge
    float ribs = abs(sin(ang * mix(18., 46., out_))), roll = sin(clamp(dist / colW, 0., 1.) * 3.1416);
    vec3 rib = vec3(.60, .07, .08) * (.22 + .85 * pow(ribs, .7)) * (.40 + .75 * roll) * (.8 + .3 * n2(vec2(ang * 60., dist * 120.))) * mix(.55, 1.1, out_);
    wool = mix(wool, rib, band * smoothstep(1.2, 1.3, t));
  }
  float f = flu * .85;
  color = vec4(mix(wool * m, vec3(.80, .20, .18), f), mix(m + (1. - m) * shade, 1., f));
}`;

export function createSweater() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const uniforms = { res: { value: new Vector2() }, t: { value: 0 }, off: { value: 0 } };
  const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false,
    transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new Scene(), camera = new Camera();
  scene.add(mesh);
  let on: number | undefined, going: number | undefined;
  return {
    /** `worn`: it is on already (a page that came back). */
    wear(now: number, worn = false) { on = worn ? now - WORN * 1000 / PACE : now; going = undefined; },
    /** The slow is over: it slides off. */
    shed(now: number) { if (on !== undefined) going ??= now; },
    /** Nobody is looking through these eyes any more (a ghost). */
    drop() { on = going = undefined; },
    get shown() { return on !== undefined; },
    draw(renderer: WebGLRenderer, now: number) {
      if (on === undefined) return;
      const off = going === undefined ? 0 : (now - going) / OFF;
      if (off >= 1) { on = going = undefined; return; }
      uniforms.t.value = Math.max(0, now - on) / 1000 * PACE;
      uniforms.off.value = off * off;
      renderer.getDrawingBufferSize(uniforms.res.value);
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = clear;
    },
    /** Its shader, behind the loading. */
    compile(renderer: WebGLRenderer) { renderer.compile(scene, camera); },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
