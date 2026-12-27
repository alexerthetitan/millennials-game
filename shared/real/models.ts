// M-105: the real-looking animals, toys and wrong things (tools/animals makes them): one file for each thing and screen, fetched by
// its address, so that a screen loads only its own. A plain shape of the same size stands in until its file is there, and stays if it
// never comes: a wrong thing of floor 23 must be there to be found.
import * as THREE from 'three';
import { keepTrying } from '../fetch-model.ts';
import { ratPose } from './ratgait.ts';
import { roachPose } from './roachgait.ts';
import { skinner, type Animal } from './skin.ts';

/** TV and laptop, phone. */
export const FILES = {
  rat: [new URL('./tv/rat.json', import.meta.url).href, new URL('./phone/rat.json', import.meta.url).href],
  ratface: [new URL('./tv/ratface.json', import.meta.url).href, new URL('./phone/ratface.json', import.meta.url).href],
  roach: [new URL('./tv/roach.json', import.meta.url).href, new URL('./phone/roach.json', import.meta.url).href],
  bear: [new URL('./tv/bear.json', import.meta.url).href, new URL('./phone/bear.json', import.meta.url).href],
  rabbit: [new URL('./tv/rabbit.json', import.meta.url).href, new URL('./phone/rabbit.json', import.meta.url).href],
  cat: [new URL('./tv/cat.json', import.meta.url).href, new URL('./phone/cat.json', import.meta.url).href],
  lamb: [new URL('./tv/lamb.json', import.meta.url).href, new URL('./phone/lamb.json', import.meta.url).href],
  unicorn: [new URL('./tv/unicorn.json', import.meta.url).href, new URL('./phone/unicorn.json', import.meta.url).href],
  feet: [new URL('./tv/feet.json', import.meta.url).href, new URL('./phone/feet.json', import.meta.url).href],
  tub: [new URL('./tv/tub.json', import.meta.url).href, new URL('./phone/tub.json', import.meta.url).href],
  cake: [new URL('./tv/cake.json', import.meta.url).href, new URL('./phone/cake.json', import.meta.url).href],
  flame: [new URL('./tv/flame.json', import.meta.url).href, new URL('./phone/flame.json', import.meta.url).href],
  knob: [new URL('./tv/door_knob.json', import.meta.url).href, new URL('./phone/door_knob.json', import.meta.url).href],
} as const;
export const DOOR_PICTURE = [new URL('./tv/door.jpg', import.meta.url).href, new URL('./phone/door.jpg', import.meta.url).href] as const;
export type RealId = keyof typeof FILES;

/** A piece as its file has it: int16 positions, int8 normals, uint8 sRGB colours, all in base64. */
export interface Packed { n: number; pos: string; nor: string; col: string; idx: string }
export type File = Partial<Animal> & { [screen in 'tv' | 'phone']?: Record<string, Packed> };
export const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
export function colours({ n, col }: Packed) {
  const from = new Uint8Array(bytes(col)), to = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) c.setRGB(from[i * 3] / 255, from[i * 3 + 1] / 255, from[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(to, i * 3);
  return new THREE.BufferAttribute(to, 3);
}
/** 1/250 cm in, metres out. */
export function unpack(d: Packed) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(d.pos)), (x) => x / 25000), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(d.nor)), 3, true));
  g.setAttribute('color', colours(d));
  g.setIndex(new THREE.BufferAttribute(d.n > 65535 ? new Uint32Array(bytes(d.idx)) : new Uint16Array(bytes(d.idx)), 1));
  return g;
}

/** Poses in a stride and in a rest; metres of ground a stride covers, seconds a rest's movement takes. */
const STRIDE = 8, REST = { rat: 12, ratface: 12, roach: 8 }, GROUND = { rat: .0887, ratface: .0887, roach: .0323, run: .291 }, TIME = { rat: 1.7, ratface: 1.7, roach: 1.5 };
/** 'ratface': the rat with the head it has in somebody's face (M-129), on the same bones. */
export type AnimalKind = 'rat' | 'ratface' | 'roach';
/** 'run': the rats of a wrong code gallop, and never rest. */
export type Gait = 'walk' | 'run';
export const poseCount = (kind: AnimalKind, gait: Gait) => STRIDE + (gait === 'walk' ? REST[kind] : 0);
export function poses(kind: AnimalKind, data: Animal, gait: Gait) {
  const skin = skinner(data, .01), rat = kind !== 'roach';
  return Array.from({ length: poseCount(kind, gait) }, (_, i) => skin(i < STRIDE ? rat ? ratPose(data, gait, i / STRIDE) : roachPose(data, 'run', i / STRIDE)
    : rat ? ratPose(data, 'sniff', (i - STRIDE) / REST[kind]) : roachPose(data, 'still', (i - STRIDE) / REST.roach)));
}
const turn = (x: number, n: number) => Math.floor((x - Math.floor(x)) * n) % n;
/** Which pose: by the ground covered while it moves, by the clock while it rests. */
export const poseAt = (kind: AnimalKind, { moving, gone, time }: { moving: boolean; gone: number; time: number }, gait: Gait = 'walk') =>
  moving || gait === 'run' ? turn(gone / (gait === 'run' ? GROUND.run : GROUND[kind]), STRIDE) : STRIDE + turn(time / TIME[kind], REST[kind]);

/** The same between two poses: from, to, and how far (0 to 1). */
export function poseBetween(kind: AnimalKind, { moving, gone, time }: { moving: boolean; gone: number; time: number }): [number, number, number] {
  const n = moving ? STRIDE : REST[kind], at = moving ? gone / GROUND[kind] : time / TIME[kind], step = (at - Math.floor(at)) * n, i = Math.floor(step) % n, base = moving ? 0 : STRIDE;
  return [base + i, base + (i + 1) % n, step - Math.floor(step)];
}

/** What stands in: the middle and the half size, metres. */
type Lump = readonly [x: number, y: number, z: number, w: number, h: number, d: number, colour: string];
const LUMP: Record<AnimalKind, Lump> = { rat: [0, .03, 0, .025, .025, .08, '#4a3f38'], ratface: [0, .03, 0, .025, .025, .08, '#4a3f38'], roach: [0, .004, 0, .007, .003, .015, '#3a1a0c'] };
function lump([x, y, z, w, h, d, colour]: Lump) {
  const g = new THREE.SphereGeometry(1, 10, 7).scale(w, h, d).translate(x, y, z), n = g.getAttribute('position').count, c = new THREE.Color(colour);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3));
  return g;
}
/** `to` becomes the shape of `from` and shares its numbers. */
function become(to: THREE.BufferGeometry, from: THREE.BufferGeometry) {
  to.dispose();
  for (const name of ['position', 'normal', 'color']) to.setAttribute(name, from.getAttribute(name));
  to.setIndex(from.index);
  to.computeBoundingBox();
  to.computeBoundingSphere();
}

export function createReal(small: boolean) {
  const screen = small ? 'phone' : 'tv', files = new Map<RealId, Promise<void>>(), waiting = new Map<RealId, ((file: File) => void)[]>();
  let gone = false;
  function want(id: RealId, came: (file: File) => void) {
    waiting.set(id, [...waiting.get(id) ?? [], came]);
    // Node (tests, sims) has no page to draw on.
    if (files.has(id) || typeof document === 'undefined' || typeof Image === 'undefined') return;
    files.set(id, keepTrying(`real ${id}`, async () => {
      const response = await fetch(FILES[id][small ? 1 : 0], { signal: AbortSignal.timeout(180_000) });
      if (!response.ok) throw new Error(`${response.status}`);
      return await response.json() as File;
    }, (file) => { if (!gone) for (const use of waiting.get(id)!) use(file); waiting.delete(id); }, () => gone));
  }
  const strides = new Map<string, THREE.BufferGeometry[]>();
  return {
    small,
    /** One piece of a thing. `then`: after each change of its shape. */
    piece(id: Exclude<RealId, AnimalKind>, part: string, stand: Lump, then: (g: THREE.BufferGeometry) => void = () => {}) {
      const g = lump(stand);
      then(g);
      want(id, (file) => { const it = unpack(file[screen]![part]); become(g, it); it.dispose(); then(g); });
      return g;
    },
    /** An animal's poses, for poseAt(): own geometries that share their numbers, so each herd can add its light. */
    animal(kind: AnimalKind, gait: Gait = 'walk') {
      const mine = Array.from({ length: poseCount(kind, gait) }, () => lump(LUMP[kind]));
      want(kind, (file) => {
        const key = kind + gait;
        if (!strides.has(key)) strides.set(key, poses(kind, { bones: file.bones!, mesh: file[screen] as unknown as Animal['mesh'] }, gait));
        strides.get(key)!.forEach((from, i) => become(mine[i], from));
      });
      return mine;
    },
    /** Settles when every file has come or has failed once. */
    get loaded() { return [...files.values()]; },
    dispose() { gone = true; waiting.clear(); strides.clear(); },
  };
}
export type Real = ReturnType<typeof createReal>;
