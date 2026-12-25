// M-056: the four plush animals of floor 1, sewn in code: what each part is made of. Every toy is six pieces that move (body, head,
// two arms, two legs); a piece is one mesh with its shading in the vertex colours, as phones have no lights. Facing +z, feet on y 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlushKind } from '../level/plush.ts';

type V = [number, number, number];
/** `fur`: how long its hair is (metres); without it: cloth, glass or thread. `shine`: it has its own light on it. */
interface Bit { g: THREE.BufferGeometry; color: string; fur?: number; shine?: number }
/** The pieces that move and where each hangs from its body. */
export interface Pattern { body: Bit[]; head: Bit[]; arm: Bit[]; leg: Bit[] }
/** How far out of the head the eyes sit. */
const EYES_AT: Record<PlushKind, number> = { bear: .106, rabbit: .102, cat: .1, lamb: .121 };
/** The two eyes on the head's piece, in its own metres (M-109: they glow in the red light). */
export const eyesOf = (kind: PlushKind): V[] => {
  const far = EYES_AT[kind], other: V = kind === 'rabbit' ? [.062, .03, far + .013] : [.045, .108, far];
  return ([[-.045, .108, far], other] as V[]).map(([x, y, z]) => [x * K, y * K, z * K]);
};
export const JOINTS = { head: [0, .419, 0], arm: [.125, .3625, 0], leg: [.0775, .15, 0] } as const satisfies Record<string, V>;

const LOOK: Record<PlushKind, { main: string; second: string; bow: string; iris: string; fur: number }> = {
  rabbit: { main: '#e9dfe6', second: '#f29abd', bow: '#58bfb6', iris: '#c22a35', fur: .011 },
  bear: { main: '#e2558f', second: '#ffc2da', bow: '#7a4fd0', iris: '#d9861f', fur: .011 },
  cat: { main: '#58bfb6', second: '#f4efe2', bow: '#e2558f', iris: '#c9d23a', fur: .011 },
  lamb: { main: '#f3e3bd', second: '#6e5a52', bow: '#e2558f', iris: '#e0b020', fur: .018 },
};
const PINK = '#f29abd', THREAD = '#23131a', DARK = '#0a0708', SIDES = [-1, 1] as const;
const K = 1.25;

/** `fine`: the TV's, rounder. */
export function pattern(kind: PlushKind, fine: boolean): Pattern {
  const { main, second, bow, iris, fur } = LOOK[kind], round = fine ? 22 : 14;
  const ball = (r: number, at: V, size: V = [1, 1, 1], detail = round) => new THREE.SphereGeometry(r * K, detail, Math.round(detail * .7)).scale(...size).translate(at[0] * K, at[1] * K, at[2] * K);
  const thread = (points: V[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p).multiplyScalar(K))), points.length > 3 ? 16 : 4, r * K, fine ? 5 : 4);
  const hairy = (g: THREE.BufferGeometry, color = main): Bit => ({ g, color, fur }), plain = (g: THREE.BufferGeometry, color: string): Bit => ({ g, color });
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x * K, y * K, z * K);

  const body: Bit[] = [hairy(ball(.115, [0, .215, 0], [1, 1.18, .88])), hairy(ball(.085, [0, .205, .042], [.9, 1.1, .78]), second),
    // A bow under the chin, and the seam down the belly with its stitches.
    ...SIDES.map((k) => plain(ball(.03, [k * .035, .322, .1], [1.35, .85, .5], 10), bow)), plain(ball(.013, [0, .322, .113], undefined, 8), bow),
    plain(thread([[0, .295, .108], [.004, .22, .117], [0, .135, .103]], .002), THREAD),
    ...[0, 1, 2, 3, 4].map((i) => plain(thread([[-.013, .272 - i * .03, .113], [0, .274 - i * .03, .119], [.013, .273 - i * .03, .113]], .0018), THREAD))];
  const arm = [hairy(ball(.042, [0, -.075, 0], [1, 2.1, 1])), hairy(ball(.031, [0, -.15, .018], [1, .9, .75]), second)];
  const leg = [hairy(ball(.05, [0, -.045, 0], [1, 1.5, 1])), hairy(ball(.047, [0, -.088, .03], [1, .66, 1.45]), kind === 'lamb' ? second : main)];

  const head: Bit[] = [hairy(ball(.118, [0, .085, 0], [1.06, .96, .95]))];
  if (kind === 'bear') {
    head.push(hairy(ball(.052, [0, .058, .098], [1.15, .82, .8]), second));
    for (const k of SIDES) head.push(hairy(ball(.045, [k * .092, .178, -.005], [1, 1, .55])), hairy(ball(.028, [k * .092, .178, .016], [1, 1, .4]), second));
  } else if (kind === 'lamb') {
    head.push(plain(ball(.078, [0, .068, .062], [.95, 1.02, .78]), second), hairy(ball(.065, [0, .185, .03], [1.25, .7, 1])));
    for (const k of SIDES) head.push(plain(put(ball(.032, [0, 0, 0], [2.1, .8, .5]).rotateZ(-k * .45), k * .148, .098, .01), second));
  } else for (const k of SIDES) head.push(hairy(ball(.04, [k * .023, .053, .1], [1, .8, .7]), kind === 'cat' ? second : main));
  if (kind === 'cat') for (const k of SIDES) {
    const ear = (r: number, h: number, flat: number) => new THREE.ConeGeometry(r * K, h * K, fine ? 16 : 9, 3).scale(1, 1, flat).rotateZ(-k * .35);
    head.push(hairy(put(ear(.05, .1, .5), k * .083, .195, 0)), plain(put(ear(.028, .065, .35), k * .08, .188, .022), PINK));
  }
  if (kind === 'rabbit') for (const k of SIDES) {
    // One stands, the other is bent over.
    const up = (g: THREE.BufferGeometry) => put(g.rotateX(k > 0 ? .25 : 0).rotateZ(k > 0 ? -.5 : .1), k * .05, .17, -.01);
    head.push(hairy(up(ball(.036, [0, .1, 0], [1, 3.1, .5]))), plain(up(ball(.02, [0, .1, .014], [1, 3.7, .4])), second));
  }

  // Glass eyes: a dark rim, the iris, the pupil, a spark.
  const far = EYES_AT[kind], slit: V = kind === 'cat' ? [.45, 1.5, .62] : [1, 1, .62];
  const eye = (x: number, y: number, z: number, turn: number, down = 0, r = .021) => {
    const glass = (g: THREE.BufferGeometry, color: string, shine: number): Bit => ({ g: put(g.rotateX(down).rotateY(turn), x, y, z), color, shine });
    head.push(glass(ball(r * 1.14, [0, 0, 0], [1, 1, .5], 14), DARK, .9), glass(ball(r, [0, 0, 0], [1, 1, .62], 14), iris, 1.25),
      glass(ball(r * .55, [0, 0, r * .36], slit, 12), DARK, .9), glass(ball(r * .17, [r * .3, r * .38, r * .62], undefined, 6), '#ffffff', 1.6));
  };
  eye(-.045, .108, far, -.3);
  if (kind === 'rabbit') {
    // This one has come loose: the socket, the thread, and the eye at the end of it.
    head.push(plain(ball(.018, [.046, .11, far - .004], [1, 1, .4], 10), '#1a0c12'), plain(thread([[.046, .11, far + .004], [.052, .08, far + .018], [.061, .045, far + .016]], .0016), '#2a1a20'));
    eye(.062, .03, far + .013, 0, .5, .02);
  } else eye(.045, .108, far, .3);

  const nose = { bear: .142, rabbit: .132, cat: .128, lamb: .129 }[kind];
  head.push(plain(ball(.0145, [0, kind === 'bear' ? .08 : .073, nose], [1.3, .85, .8], 10), kind === 'bear' ? '#231318' : '#d0567f'));
  // The smile, too wide, with a stitch across it every centimetre.
  const smile = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i): V => [i * .0155, .028 + .026 * (i / 4) ** 2, nose + .004 - (i / 4) ** 2 * (kind === 'bear' ? .052 : .04)]);
  head.push(plain(thread(smile, .0028), THREAD));
  for (const [x, y, z] of smile.slice(1, 8)) head.push(plain(thread([[x - .001, y - .009, z + .001], [x, y, z + .005], [x + .001, y + .009, z]], .002), THREAD));
  return { body, head, arm, leg };
}

/** How many layers of hair the TV's large picture has. */
export const SHELLS = 5;
/** The bits as one mesh. `layer` 0: the skin under it, and everything that has no fur; 1 to SHELLS: that layer of hair, thinner and
 *  lighter towards its tips (the alpha of the colour lets fewer hairs of the fur picture through). */
function sheet(bits: readonly Bit[], layer: number) {
  const color = new THREE.Color(), n = new THREE.Vector3(), t = layer / SHELLS;
  return bits.flatMap(({ g, color: base, fur, shine }) => {
    if (layer && !fur) return [];
    const from = g.getAttribute('position'), normals = g.getAttribute('normal'), uvs = g.getAttribute('uv'), at = new Float32Array(from.count * 3), colors = new Float32Array(from.count * 4), uv = new Float32Array(from.count * 2);
    for (let i = 0; i < from.count; i++) {
      n.fromBufferAttribute(normals, i);
      // Out along the hair, which hangs a little.
      const out = (fur ?? 0) * t;
      at.set([from.getX(i) + n.x * out, from.getY(i) + n.y * out - out * t * .35, from.getZ(i) + n.z * out], i * 3);
      color.set(base).multiplyScalar((shine ?? Math.max(.3, .66 + .28 * n.y + .12 * n.z)) * (fur ? layer ? .7 + .42 * t : .8 : 1));
      colors.set([color.r, color.g, color.b, layer ? .5 / (.16 + .72 * t) : 1], i * 4);
      // Without fur: the one white spot of the picture.
      uv.set(fur ? [uvs.getX(i) * (fur > .015 ? 1 : 3), uvs.getY(i) * (fur > .015 ? .7 : 2)] : [.5 / 32, .5 / 32], i * 2);
    }
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', new THREE.BufferAttribute(at, 3));
    clean.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    clean.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    clean.setIndex(g.index);
    return [clean];
  });
}
/** A piece's mesh, and (the TV) all its hair as a second one. */
export function sew(bits: readonly Bit[], hair: boolean) {
  const skin = mergeGeometries(sheet(bits, 0))!;
  const coat = hair ? mergeGeometries(Array.from({ length: SHELLS }, (_, i) => sheet(bits, i + 1)).flat())! : undefined;
  for (const { g } of bits) g.dispose();
  return { skin, coat };
}

/** The fur, a tile: every pixel a hair, its length in the alpha, its shade in the grey. A white spot in the corner for what has none. */
export function furTexture() {
  const size = 128, data = new Uint8Array(size * size * 4);
  let seed = 77;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < size * size; i++) {
    const spot = i % size < 8 && Math.floor(i / size) < 8, long = random(), g = spot ? 255 : 150 + 105 * (.35 + .65 * long) * (.8 + .2 * random());
    data.set([g, g, g, spot ? 255 : 255 * long], i * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
