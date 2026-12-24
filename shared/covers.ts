// M-074: what is drawn close around a hidden player's eye, on their own phone only: a wardrobe's black sides, the two cloths of a gap, the
// boards and the edge of a bed. Plain unlit meshes, compiled with the rest (world.ts prepare()). M-080: the shower curtain and Sebi's
// balcony curtain from behind, and Sebi's shape on the thin one.
import * as THREE from 'three';
import { toNook, type Nook } from './level/hiding.ts';
import { eyesKit } from './level/eyes.ts';
import { canvas } from './redroom.ts';

export const plain = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ fog: false, ...o });
let seed = 5;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/** The inside of a door: dark boards, a little light on the edge that lets the room in (`right`: on that side). */
export const board = (rgb: readonly number[], right: boolean) => canvas(256, 1024, (c) => {
  c.fillStyle = `rgb(${rgb})`;
  c.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = `rgba(${random() < .5 ? '0,0,0' : '255,220,190'},${random() * .07})`;
    c.fillRect(random() * 256, random() * 900 - 100, 1 + random() * 2, 200 + random() * 700);
  }
  const g = c.createLinearGradient(right ? 0 : 256, 0, right ? 256 : 0, 0);
  for (const [at, a] of [[0, .98], [.6, .95], [.85, .84], [.96, .6], [1, .35]]) g.addColorStop(at, `rgba(0,0,0,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 1024);
});

/** Hanging cloth in folds. `edge`: lit on this side only (the side of the gap); else evenly, a garment on a rail. */
export function cloth(rgb: readonly number[], w: number, h: number, edge?: 'left' | 'right', gain = 1) {
  const g = new THREE.PlaneGeometry(w, h, edge ? 300 : 40, 30), p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + .5, v = p.getY(i) / h + .5, k = edge === 'left' ? 1 - u : edge ? u : 1, way = edge === 'left' ? -1 : 1;
    const a = u * w * 173 + Math.sin(v * 3 + (way > 0 ? 1 : 4)) * .8, fold = Math.sin(a) * .5 + Math.sin(a * 2.3 + 1) * .25;
    p.setZ(i, fold * .009 * (1.2 - v * .5));
    if (edge) p.setX(i, p.getX(i) + way * (Math.sin(v * 9 + (way > 0 ? 0 : 2)) * .01 - (v > .82 ? (v - .82) * .1 : 0)) * k);
    const light = (edge ? .02 + .42 * Math.max(0, 1 - (1 - k) * w / .13) ** 2 : .3 + .25 * v) * (.7 + .6 * fold) * gain;
    rgb.forEach((c, j) => { colour[i * 3 + j] = (c / 255) ** 2.2 * light * 1.6; });
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return new THREE.Mesh(g, plain({ vertexColors: true, side: THREE.DoubleSide }));
}

/** Wide enough for a head that turns after somebody beside the gap. */
const WIDTH = 1.5;
/** Two cloths with a gap between them, `apart` metres from its middle to each edge. */
export function gapOf(left: readonly number[], right: readonly number[]) {
  const group = new THREE.Group(), a = cloth(left, WIDTH, 1.9, 'right'), b = cloth(right, WIDTH, 1.9, 'left');
  group.add(a, b);
  return { group, part(apart: number) { a.position.x = -WIDTH / 2 - apart; b.position.x = WIDTH / 2 + apart; } };
}

/** Sebi beyond the thin cloth: his place on the floor, his height, how dark he is and how soft his edge; the cloth's way out (x, z).
 *  gpu/eyes.ts does the same sum for the laptop. */
export interface Silhouette { him: THREE.Vector3; way: THREE.Vector2; strength: number; soft: number }
/** Parts of his height: the middle and half the height of the head, the neck and the body; metres: half their width, their round corners. */
export const SHAPE = [[.945, .088, .069, .085], [.87, .06, .06, .02], [.61, .245, .25, .13]] as const;
const f3 = (n: number) => n.toFixed(4);
function thinCloth(options: THREE.MeshBasicMaterialParameters, s: Silhouette) {
  const material = plain(options), uniforms = { him: { value: s.him }, way: { value: s.way }, shade: { value: new THREE.Vector2() } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCloth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCloth; uniform vec3 him; uniform vec2 way; uniform vec2 shade;
float part( vec2 p, float middle, float wide, float high, float r ) { vec2 d = vec2( p.x - wide, abs( p.y - middle ) - high ) + r; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ) - r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 ray = vCloth - cameraPosition; float far = dot( him.xz - cameraPosition.xz, way ), t = far / max( 0.02, dot( ray.xz, way ) );
  vec2 at = cameraPosition.xz + ray.xz * t - him.xz, p = vec2( abs( at.x * way.y - at.y * way.x ), cameraPosition.y + ray.y * t );
  float d = min( ${SHAPE.map(([m, w, h, r]) => `part( p, him.y * ${f3(m)}, ${f3(w)}, him.y * ${f3(h)}, ${f3(r)} )`).reduce((a, b) => `min( ${a}, ${b} )`)}, 9.0 );
  diffuseColor.rgb *= 1.0 - shade.x * ( 1.0 - smoothstep( - shade.y, shade.y, d ) ); }`);
  };
  material.customProgramCacheKey = () => 'm080-thin';
  return { material, set() { uniforms.shade.value.set(s.strength, s.soft); } };
}

/** A curtain from behind: two halves in deep folds, the trial's own numbers (Xer, 2026-12-23). `thin`: the light comes through it. */
function drape(rgb: readonly number[], shape?: Silhouette) {
  const H = 1.9, middle = 1.15, group = new THREE.Group(), smooth = THREE.MathUtils.smoothstep;
  const weave = canvas(256, 256, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
      for (const [w, h] of [[1, 256], [256, 1]]) { c.fillStyle = `rgba(0,0,0,${.03 + random() * .1})`; c.fillRect(w === 1 ? i : 0, w === 1 ? 0 : i, w, h); }
    }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(22, 28);
  const options = { map: weave, vertexColors: true, side: THREE.DoubleSide }, thin = shape && !eyesKit() ? thinCloth(options, shape) : undefined;
  const material = thin?.material ?? (shape && eyesKit()?.cloth(options, shape)) ?? plain(options);
  const halves = [0, 1].map((n) => {
    const g = new THREE.PlaneGeometry(WIDTH, H, 420, 30), p = g.attributes.position, colour = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      // Metres from the far end and up, and 1 at the gap.
      const x = p.getX(i) + WIDTH / 2, y = p.getY(i) + middle, k = n ? 1 - x / WIDTH : x / WIDTH;
      const a = x * 179 + Math.sin(y * 2.6 + n * 3) * 1.6 + Math.sin(x * 13.7 + n) * 2.6;
      const fold = Math.sin(a) * .5 + Math.sin(a * 1.9 + 1 + y) * .2 + Math.sin(a * .37 + n + y * .8) * .34, edge = Math.max(0, 1 - (1 - k) * WIDTH / .133) ** 2;
      p.setZ(i, fold * .011);
      p.setX(i, p.getX(i) + (n ? -1 : 1) * (Math.sin(y * 11 + n * 2) * .006 + Math.sin(y * 27 + n) * .002) * k);
      const light = Math.max(.002, shape ? (.27 + .2 * fold + .1 * edge) * (.72 + .28 * smooth(y, .3, 1.9)) : (.016 + .15 * edge) * (.7 + .85 * fold));
      rgb.forEach((c, j) => { colour[i * 3 + j] = c * light; });
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    return new THREE.Mesh(g, material);
  });
  group.add(...halves);
  return { group, thin, part(apart: number) { halves.forEach((m, n) => { m.position.x = (n ? 1 : -1) * (WIDTH / 2 + apart); }); } };
}

const COATS = [[190, 105, 125], [80, 105, 140]] as const, PURPLE = [[128, 74, 170], [128, 74, 170]] as const;
/** From the gap's middle to its edges, and with the cloths held apart. */
const GAP = .027, PARTED = .55, CURTAIN_GAP = .035;

export interface Covers {
  group: THREE.Group;
  /** `on` 0…1: how far the cloths have closed (a bed's boards are there or not). `shut`: the gap is slammed. */
  show(nook: Nook | undefined, on: number, dim: number, shut?: boolean): void;
  /** Sebi in the bathroom, for his shape on the shower curtain: his feet, the top of his head, the eye. */
  beyond(sebi: { x: number; z: number; tall: number } | undefined, eye: { x: number; z: number }, turn: number): void;
  /** Nothing of what stands between `a` and `b` shows through the gap: a mirror there need not be drawn. */
  hides(eye: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): boolean;
  prepare(): void;
}

export function createCovers(): Covers {
  const group = new THREE.Group(), coats = gapOf(...COATS), purple = gapOf(...PURPLE), roof = new THREE.Group();
  const shape: Silhouette = { him: new THREE.Vector3(0, 1.8, 0), way: new THREE.Vector2(0, 1), strength: 0, soft: .05 };
  const bath = drape([1, .95, .87], shape), velvet = drape([.36, .13, .24]), drapes = { redCurtain: purple, bathCurtain: bath, sebiCurtain: velvet } as Record<string, { group: THREE.Group; part(apart: number): void }>;
  group.name = 'hiding-covers';
  const slats = canvas(512, 512, (c) => {
    c.fillStyle = '#0a0705';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6; i++) {
      const y = i * 86 + 10, g = c.createLinearGradient(0, y, 0, y + 58);
      g.addColorStop(0, '#2b2018');
      g.addColorStop(1, '#5a4330');
      c.fillStyle = g;
      c.fillRect(0, y, 512, 58);
    }
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, 'rgba(0,0,0,.9)');
    g.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  });
  const boards = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .8), plain({ map: slats, side: THREE.DoubleSide }));
  boards.rotation.x = Math.PI / 2;
  boards.position.set(0, .235, -.35);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(2.4, .1, .025), plain({ color: '#0c0907' }));
  edge.position.set(0, .24, .05);
  roof.add(boards, edge);
  group.add(coats.group, purple.group, bath.group, velvet.group, roof);
  const materials = [...new Set(group.children.flatMap((g) => g.children).map((m) => (m as THREE.Mesh).material as THREE.MeshBasicMaterial))], own = materials.map((m) => m.color.clone());
  let closed: { x: number; z: number; turn: number; half: number } | undefined;
  return {
    group,
    show(nook, on, dim, shut = false) {
      closed = undefined;
      const drape = nook?.kind !== 'cloth' ? undefined : drapes[nook.id] ?? coats;
      for (const one of [coats, purple, bath, velvet]) one.group.visible = drape === one && on > 0;
      roof.visible = nook?.kind === 'under' && on > 0;
      if (!nook || !on) return;
      materials.forEach((m, i) => m.color.copy(own[i]).multiplyScalar(dim));
      const at = drape?.group ?? roof, out = nook.kind === 'under' ? nook.out + .14 : nook.out + nook.gap;
      at.position.set(nook.x + nook.side * Math.cos(nook.turn) + out * Math.sin(nook.turn), drape ? 1.15 : 0, nook.z - nook.side * Math.sin(nook.turn) + out * Math.cos(nook.turn));
      at.rotation.y = nook.turn;
      const half = shut ? 0 : PARTED + ((drape === bath || drape === velvet ? CURTAIN_GAP : GAP) - PARTED) * on;
      drape?.part(half);
      // Their edges swing by 1 or 2 cm.
      if (drape) closed = { x: at.position.x, z: at.position.z, turn: nook.turn, half: half + .025 };
    },
    hides(eye, a, b) {
      if (!closed) return false;
      const from = toNook(closed, eye), half = closed.half;
      if (from.out > -.02) return false;
      const sides = [a, b].map((p) => {
        const to = toNook(closed!, p);
        return to.out <= 0 ? Math.sign(to.side) * Infinity : from.side + (to.side - from.side) * -from.out / (to.out - from.out);
      });
      return sides.every((s) => s < -half) || sides.every((s) => s > half);
    },
    beyond(sebi, eye, turn) {
      shape.way.set(Math.sin(turn), Math.cos(turn));
      const far = sebi ? (sebi.x - eye.x) * shape.way.x + (sebi.z - eye.z) * shape.way.y : 0;
      shape.strength = sebi ? .8 * THREE.MathUtils.smoothstep(far, .1, .18) * (1 - THREE.MathUtils.smoothstep(far, .9, 2.3)) : 0;
      shape.soft = .03 + .06 * Math.max(0, far - .5);
      if (sebi) shape.him.set(sebi.x, sebi.tall, sebi.z);
      bath.thin?.set();
    },
    prepare() { group.traverse((o) => { o.visible = true; }); },
  };
}
