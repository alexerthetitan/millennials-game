// M-050: the few new things on the stair floors, built from round shapes. Phones have no lights, so the shading is in
// the vertex colours; the room's lightmap does the rest.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** `look`: glass and enamel shine; `metal`: a painted reflection, bright and dark bands by the way it faces. */
export interface Part { g: THREE.BufferGeometry; color: string; look?: 'shiny' | 'metal' }
type P = [number, number, number];

const ball = (r: number, at: P, size: P = [1, 1, 1], detail = 16) => new THREE.SphereGeometry(r, detail, Math.round(detail * .7)).scale(...size).translate(...at);
const box = (size: P, at: P, r = .015) => new RoundedBoxGeometry(...size, 2, Math.min(r, ...size.map((n) => n * .49))).translate(...at);
const rod = (top: number, bottom: number, high: number, at: P, sides = 16) => new THREE.CylinderGeometry(top, bottom, high, sides).translate(...at);
const cone = (r: number, high: number, at: P, sides = 12) => new THREE.ConeGeometry(r, high, sides).translate(...at);

function shade(look: Part['look'], n: THREE.Vector3) {
  if (look !== 'metal') return Math.max(.25, .62 + .3 * n.y + .1 * n.x);
  const t = n.y * .8 + n.z * .35 + n.x * .25;
  return .5 + .32 * t + .5 * Math.exp(-(((t - .45) / .16) ** 2)) - .22 * Math.exp(-(((t + .1) / .2) ** 2));
}
/** The parts as one mesh with its colours: position, normal, colour. */
export function build(parts: readonly Part[]) {
  const color = new THREE.Color(), n = new THREE.Vector3();
  const flat = parts.map(({ g, color: base, look }) => {
    const out = g.index ? g.toNonIndexed() : g, normal = out.getAttribute('normal'), colors = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) color.set(base).multiplyScalar(shade(look, n.fromBufferAttribute(normal, i))).toArray(colors, i * 3);
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', out.getAttribute('position'));
    clean.setAttribute('normal', normal);
    clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return clean;
  });
  return mergeGeometries(flat)!;
}

const WHITE = '#f6f1f4', HORN = '#ffc83c', RAINBOW = ['#ff7aa8', '#ffb566', '#ffe07a', '#8fdca8', '#86c5ff', '#b99aff'];
/** Sits like a guest, facing +z; its seat is y 0. */
export const plushUnicorn = (): Part[] => [
  { g: ball(.19, [0, .2, 0], [1, 1.1, .95]), color: WHITE }, { g: ball(.13, [0, .5, .03], [1, 1, 1.05]), color: WHITE }, { g: ball(.075, [0, .46, .15], [1.05, .8, 1]), color: '#ffd5e6' },
  { g: cone(.03, .17, [0, 0, 0]).rotateX(.25).translate(0, .69, .07), color: HORN },
  ...[-1, 1].flatMap((k): Part[] => [{ g: ball(.065, [k * .13, .07, .2], [1, 1, 1.9]), color: WHITE }, { g: ball(.05, [k * .2, .24, .08], [1, 2, 1]), color: WHITE },
    { g: ball(.016, [k * .055, .53, .15], undefined, 8), color: '#1c1420' }, { g: cone(.035, .09, [k * .085, .64, 0], 8), color: WHITE }]),
  ...RAINBOW.map((color, i) => ({ g: ball(.05, [0, .62 - i * .075, -.1 - Math.sin(i) * .02], [1.1, 1, 1], 12), color })),
];
export const horn = (size: number, at: P): Part => ({ g: cone(size * .2, size, [0, 0, 0], 10).translate(...at), color: HORN });

/** Little flags on strings from wall to wall: `strings` places along z, `from` and `to` in x. */
export function bunting(from: number, to: number, strings: readonly number[], y = 2.55): Part[] {
  const cloth = ['#ff8fbf', '#ffd27a', '#a9e0b8', '#9ccaff', '#c5a8ff'], each = 6;
  return strings.flatMap((z, row) => {
    const sag = (t: number) => y - .2 * Math.sin(t * Math.PI), x = (t: number) => from + (to - from) * t;
    const line = new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map((t) => new THREE.Vector3(x(t), sag(t), z)));
    return [{ g: new THREE.TubeGeometry(line, 8, .003, 4), color: '#f3e9ee' }, ...Array.from({ length: each }, (_, i): Part => {
      const t = (i + .5) / each, flag = new THREE.Shape([new THREE.Vector2(-.075, 0), new THREE.Vector2(.075, 0), new THREE.Vector2(0, -.17)]);
      return { g: new THREE.ExtrudeGeometry(flag, { depth: .004, bevelEnabled: false }).translate(x(t), sag(t), z), color: cloth[(i + row) % cloth.length] };
    })];
  });
}

/** Every Romanian television had one: blown glass, 35 cm, its nose to -x. */
export function glassFish(): Part[] {
  const tail = (k: number) => cone(.07, .16, [0, 0, 0], 14).scale(1, 1, .3).rotateZ(Math.PI / 2 + k).translate(.2, .15 + k * .1, 0);
  const green = '#2f8f7c', orange = '#e58a2c';
  return [{ g: ball(.1, [0, .14, 0], [1.45, .75, .5], 20), color: green }, { g: ball(.075, [-.05, .15, 0], [1.4, .7, .62], 20), color: orange }, { g: tail(.6), color: green }, { g: tail(-.6), color: green },
    { g: cone(.05, .12, [0, 0, 0], 14).scale(1.4, 1, .3).translate(0, .25, 0), color: orange }, { g: rod(.03, .07, .05, [0, .03, 0]), color: '#cfe8e0' }, { g: ball(.014, [-.1, .17, .05], undefined, 8), color: '#111111' },
  ].map((part) => ({ ...part, look: 'shiny' as const }));
}

/** A jar of pickles, 15 cm times `size`. */
export const jar = (at: P, color: string, size = 1): Part[] => [
  { g: rod(.052 * size, .055 * size, .15 * size, [at[0], at[1] + .075 * size, at[2]], 14), color, look: 'shiny' },
  { g: rod(.046 * size, .046 * size, .022 * size, [at[0], at[1] + .162 * size, at[2]], 14), color: '#c9a24a' }];

/** Three pillows, the big one below. */
export function pillows(): Part[] {
  const pillow = (w: number, h: number, d: number, y: number) => {
    const g = new THREE.SphereGeometry(.5, 24, 14), p = g.getAttribute('position'), square = (v: number) => Math.sign(v) * Math.abs(v * 2) ** .45 / 2;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, square(p.getX(i)) * w, p.getY(i) * h, square(p.getZ(i)) * d);
    g.computeVertexNormals();
    return g.translate(0, y, 0);
  };
  return [{ g: pillow(.72, .2, .5, .06), color: '#f3ecdc' }, { g: pillow(.58, .18, .42, .2), color: '#e9d3cf' }, { g: pillow(.44, .16, .33, .33), color: '#f3ecdc' }];
}

/** An old black sewing machine, 36 cm, its needle to -x, seen from +z. */
export function sewingMachine(): Part[] {
  const black = '#17130f', gold = '#c9a24a';
  return [{ g: box([.36, .05, .17], [0, .025, 0]), color: black, look: 'shiny' }, { g: box([.08, .24, .11], [.12, .15, 0], .03), color: black, look: 'shiny' }, { g: box([.32, .08, .1], [0, .26, 0], .035), color: black, look: 'shiny' },
    { g: box([.07, .13, .09], [-.13, .2, 0], .02), color: black, look: 'shiny' }, { g: rod(.004, .004, .09, [-.13, .1, 0], 6), color: '#d8d8d8', look: 'metal' },
    { g: new THREE.TorusGeometry(.065, .012, 8, 22).rotateY(Math.PI / 2).translate(.18, .22, 0), color: gold, look: 'metal' }, { g: box([.2, .012, .004], [0, .265, .053], .002), color: '#d8b04a' }];
}
export const yarn = (): Part[] => ([['#b3463c', -.02, .02], ['#d9a441', .14, .1], ['#4f7a5b', .02, .2]] as const)
  .map(([color, x, z]) => ({ g: ball(.062, [x, .06, z], undefined, 12), color }));

/** A blue enamel basin with water. */
export const basin = (): Part[] => [
  { g: new THREE.LatheGeometry([[0, 0], [.2, 0], [.27, .16], [.3, .165], [.3, .175], [.265, .17], [.195, .012], [0, .012]].map(([x, y]) => new THREE.Vector2(x, y)), 26), color: '#4d86b8', look: 'shiny' },
  { g: new THREE.CircleGeometry(.24, 22).rotateX(-Math.PI / 2).translate(0, .11, 0), color: '#dfe9ec', look: 'shiny' }];

/** Washing on a rail along x: it hangs from y 0. */
export function laundry(): Part[] {
  const cloth = (w: number, h: number, x: number, phase: number) => {
    const g = new THREE.PlaneGeometry(w, h, 18, 6), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const down = .5 - p.getY(i) / h;
      p.setXYZ(i, p.getX(i) * (.94 + .06 * down), p.getY(i) - h / 2, .02 * Math.sin(p.getX(i) * 34 + phase) * (.1 + down));
    }
    g.computeVertexNormals();
    // Both sides: a phone draws the front only, and so does the shading.
    const back = g.clone().rotateY(Math.PI).translate(0, 0, -.004);
    return [g, back].map((side) => side.translate(x, 0, 0));
  };
  return ([[.34, .7, 0, 0, '#efe7d8'], [.15, .42, -.33, 2, '#7d5a4c'], [.15, .42, -.52, 3, '#7d5a4c'], [.24, .5, .3, 1, '#c98a94']] as const)
    .flatMap(([w, h, x, phase, color]) => cloth(w, h, x, phase).map((g) => ({ g, color })));
}

/** The brown plush sofa of the last landing, about its middle on the floor, facing -z. `cloth` tiles every 60 cm. */
export function plushSofa(): { cloth: THREE.BufferGeometry; wood: THREE.BufferGeometry } {
  const cloth: Part[] = [{ g: box([2.06, .2, .8], [0, .2, 0], .04), color: '#ffffff' }], wood: Part[] = [];
  for (const k of [-1, 1]) {
    cloth.push({ g: box([.93, .15, .68], [k * .47, .345, -.05], .055), color: '#ffffff' });
    cloth.push({ g: box([.93, .46, .18], [0, 0, 0], .07).rotateX(.16).translate(k * .47, .62, .27), color: '#ffffff' });
    cloth.push({ g: box([.15, .5, .82], [k * 1.02, .35, 0], .06), color: '#ffffff' });
    wood.push({ g: box([.17, .04, .84], [k * 1.02, .61, 0], .018), color: '#4a2d1b' });
    for (const z of [-.33, .33]) wood.push({ g: rod(.025, .018, .1, [k * .95, .05, z], 10), color: '#3b2415' });
  }
  const g = build(cloth), p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    uv.set([(x > y && x > z ? p.getZ(i) : p.getX(i)) / .6, (y > x && y > z ? p.getZ(i) : p.getY(i)) / .6], i * 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { cloth: g, wood: build(wood) };
}

/** A combination padlock hanging in its hasp, seen from +z; the body's middle is the origin, 6 cm high. `dials`: the
 *  three number rings, the picture going once round each (ten digits, upwards). */
export function padlock(): { body: THREE.BufferGeometry; dials: THREE.BufferGeometry } {
  const brass = '#c8963c', steel = '#dfe3e8', iron = '#7d8286', dark = '#26282b';
  const arch = [new THREE.Vector3(-.021, .02, 0), new THREE.Vector3(-.021, .045, 0)];
  for (let i = 0; i <= 8; i++) arch.push(new THREE.Vector3(.021 * Math.cos(Math.PI - i * Math.PI / 8), .048 + .021 * Math.sin(i * Math.PI / 8), 0));
  arch.push(new THREE.Vector3(.021, .02, 0));
  const body = build([
    { g: box([.064, .062, .026], [0, 0, 0], .008), color: brass, look: 'metal' }, { g: box([.066, .006, .028], [0, .022, 0], .002), color: dark }, { g: box([.05, .02, .003], [0, -.004, .013], .001), color: dark },
    { g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch, false, 'catmullrom', .2), 32, .0048, 10), color: steel, look: 'metal' },
    // The strap across the two drawers, its screws, the staple.
    { g: box([.13, .026, .004], [0, .05, -.016], .0018), color: iron, look: 'metal' },
    ...[-.055, -.036, .036, .055].map((x): Part => ({ g: new THREE.CylinderGeometry(.0042, .0046, .003, 10).rotateX(Math.PI / 2).translate(x, .05, -.0125), color: dark })),
    { g: new THREE.TorusGeometry(.011, .0032, 8, 18).rotateY(Math.PI / 2).translate(0, .058, -.007), color: iron, look: 'metal' }]);
  const dials = mergeGeometries([4, 0, 7].map((digit, i) => {
    const g = new THREE.CylinderGeometry(.0105, .0105, .0115, 30, 1, true).toNonIndexed(), uv = g.getAttribute('uv');
    // Laid on its side the ring's own way round runs up the front. `digit` faces the front.
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k), uv.getX(k) + digit / 10);
    return g.rotateZ(Math.PI / 2).translate((i - 1) * .0145, -.004, .008);
  }))!;
  const n = dials.getAttribute('normal'), shades = new Float32Array(n.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) shades.fill(Math.max(.15, .35 + .65 * v.fromBufferAttribute(n, i).z), i * 3, i * 3 + 3);
  dials.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  return { body, dials };
}
