// M-056: the plush animals on both screens. Everything is made once with the stairwell, under the loading bar, and only moved,
// shown and hidden after that. A pose follows from the snapshot alone: an animal that does not change there does not move here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLUSH_KINDS, PLUSH_SEAT, PLUSH_SIZE } from '../level/plush.ts';
import { roomAt, type RoomId } from '../level/apartment.ts';
import type { Intent, PlushAnimal, Snapshot } from '../protocol.ts';
import type { Real } from '../real/models.ts';
import { canvas, prop } from '../redroom.ts';
import { createGaze } from './gaze.ts';

/** Where each piece that moves hangs from the body, metres. */
const JOINTS = { head: [0, .419, 0], arm: [.125, .3625, 0], leg: [.0775, .15, 0] } as const;

/** How far out of the head the eyes sit (tools/animals/plush.py). */
const EYES_AT = { bear: .13, rabbit: .127, cat: .125, lamb: .136 } as const;
/** The two eyes in the head's own metres (M-109: they glow in the red light); one of the rabbit's hangs out. */
const eyesOf = (kind: typeof PLUSH_KINDS[number]): [number, number, number][] => [[-.056, .134, EYES_AT[kind]], kind === 'rabbit' ? [.079, .04, EYES_AT[kind] + .027] : [.056, .134, EYES_AT[kind]]];

/** Radians of its waddle for a metre walked; how low it sits with its seat on the sofa's. */
const PACE = 12.5, SEATED = .1;
/** Phones: what is seen of them beside the torch. The TV: their night colours. */
const GLOW = .1, TV = .3;

/** How each piece is turned. */
interface Stance { roll: number; pitch: number; up: number; legs: [number, number]; arms: [number, number]; splay: number; turn: number; nod: number; tilt: number }
export function stanceOf(a: PlushAnimal): Stance {
  const lean = (a.lean ?? 0) * PLUSH_SIZE.lean, head = { turn: a.turn, nod: -a.nod };
  if (a.pose === 'sit') return { roll: 0, pitch: -.1, up: PLUSH_SEAT.y - SEATED, legs: [-1.42, -1.42], arms: [-.55, -.55], splay: .16, tilt: 0, ...head };
  if (a.pose !== 'walk') return { roll: lean, pitch: 0, up: 0, legs: [0, 0], arms: [0, 0], splay: 0, tilt: -lean * .4, ...head };
  const s = Math.sin(a.step * PACE), c = Math.cos(a.step * PACE);
  return { roll: s * .16, pitch: 0, up: (1 - Math.abs(c)) * .02, legs: [-s * .7, s * .7], arms: [s * .5, -s * .5], splay: 0, tilt: -s * .1, ...head };
}

/** A soft dark disc under their feet, darkest in the middle. */
function blob() {
  const disc = new THREE.CircleGeometry(.26, 20).rotateX(-Math.PI / 2), n = disc.getAttribute('position').count;
  disc.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => i === 3 ? .75 : 0), 4));
  return new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
}

export function createPlushes(phone: boolean, real: Real) {
  const group = new THREE.Group(), gaze = createGaze();
  group.name = 'plush';
  const skin = prop({ vertexColors: true }, phone, GLOW);
  if (!phone) skin.color.setScalar(TV);
  const geometries: THREE.BufferGeometry[] = [], under = blob();
  // M-109: in the lamp's red their eyes burn, through the dark: a hot point in a soft light, seen from the front.
  const ember = canvas(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 31);
    for (const [at, colour] of [[0, '#ffe2b8'], [.14, '#ff5a2c'], [.34, 'rgba(255,24,10,.55)'], [1, 'rgba(255,0,0,0)']] as const) g.addColorStop(at, colour);
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const burning = new THREE.MeshBasicMaterial({ map: ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  let red = false;
  const toys = PLUSH_KINDS.map((kind) => {
    const root = new THREE.Group(), trunk = new THREE.Group();
    root.name = 'plush-' + kind;
    root.rotation.order = 'YXZ';
    trunk.rotation.order = 'XZY';
    root.add(trunk);
    const hang = (g: THREE.BufferGeometry, at: readonly [number, number, number] = [0, 0, 0]) => {
      const piece = new THREE.Group();
      piece.position.set(...at);
      piece.rotation.order = 'YXZ';
      piece.add(new THREE.Mesh(g, skin));
      trunk.add(piece);
      return piece;
    };
    // M-105: real ones; a plain lump of the right size until they are here.
    const sewn = { body: real.piece(kind, 'body', [0, .26, 0, .13, .16, .11, '#8a7a6c']), head: real.piece(kind, 'head', [0, .11, 0, .13, .13, .12, '#8a7a6c']),
      arm: real.piece(kind, 'arm', [0, -.09, 0, .045, .11, .045, '#8a7a6c']), leg: real.piece(kind, 'leg', [0, -.06, .03, .055, .09, .08, '#8a7a6c']) };
    geometries.push(...Object.values(sewn));
    hang(sewn.body);
    const shadow = new THREE.Mesh(under.geometry, under.material);
    shadow.position.y = .012;
    shadow.renderOrder = 1;
    shadow.userData.noCast = true;
    root.add(shadow);
    root.visible = false;
    group.add(root);
    const crown = hang(sewn.head, JOINTS.head), spots = eyesOf(kind).map(([x, y, z]) => new THREE.PlaneGeometry(.17, .17).translate(x, y, z + .02));
    const eyes = new THREE.Mesh(mergeGeometries(spots)!, burning);
    for (const g of spots) g.dispose();
    geometries.push(eyes.geometry);
    eyes.userData.noCast = true;
    eyes.renderOrder = 3;
    crown.add(eyes);
    const pair = (piece: THREE.BufferGeometry, [x, y, z]: readonly [number, number, number]) => [-1, 1].map((k) => hang(piece, [k * x, y, z]));
    return { root, trunk, shadow, head: crown, eyes, arms: pair(sewn.arm, JOINTS.arm), legs: pair(sewn.leg, JOINTS.leg),
      now: undefined as { at: PlushAnimal; stance: Stance } | undefined, room: undefined as RoomId | undefined };
  });
  let last = 0;

  /** `eye`: this phone's player; undefined on the TV and for a ghost. */
  function update(state: Snapshot, eye: (Intent & { pitch?: number }) | undefined, now: number) {
    const animals = gaze.look(state.stairs?.plush?.animals, eye, state.closed, now), dt = Math.min(.1, (now - last) / 1000);
    last = now;
    const puzzle = state.stairs?.puzzle;
    red = puzzle?.kind === 'lamp' && puzzle.colour === 'red' && !puzzle.open;
    burning.color.setScalar(.82 + .18 * Math.sin(now / 340));
    toys.forEach((toy, i) => {
      const at = animals?.[i];
      toy.root.visible = !!at;
      toy.room = at && roomAt(at);
      if (!at) { toy.now = undefined; return; }
      const to = stanceOf(at), was = toy.now;
      // On the TV one pose flows into the next. A phone has no picture of that: what it shows stands.
      if (!eye && was && Math.hypot(was.at.x - at.x, was.at.z - at.z) < .3) {
        const k = 1 - Math.exp(-dt * 12), mix = (a: number, b: number) => a + (b - a) * k;
        for (const key of ['roll', 'pitch', 'up', 'splay', 'turn', 'nod', 'tilt'] as const) to[key] = mix(was.stance[key], to[key]);
        for (const key of ['legs', 'arms'] as const) to[key] = [mix(was.stance[key][0], to[key][0]), mix(was.stance[key][1], to[key][1])];
      }
      toy.now = { at, stance: to };
      toy.root.position.set(at.x, 0, at.z);
      toy.root.rotation.y = at.yaw;
      toy.trunk.position.y = to.up;
      toy.trunk.rotation.set(to.pitch, 0, to.roll);
      toy.head.rotation.set(to.nod, to.turn, to.tilt);
      [-1, 1].forEach((k, j) => { toy.legs[j].rotation.set(to.legs[j], k * to.splay, 0); toy.arms[j].rotation.set(to.arms[j], 0, k * .22); });
      // The sofa has its own.
      toy.shadow.visible = at.pose !== 'sit';
    });
  }
  /** `seen`: the rooms in this picture (undefined: a phone, all). */
  function show(seen: ReadonlySet<RoomId> | undefined) {
    for (const { root, room, eyes } of toys) {
      eyes.visible = red;
      root.visible = !!room && (!seen || seen.has(room));
    }
  }
  return { group, textures: [ember], update, show, /** What this screen shows (tests, the steps behind a player). */ get shown() { return toys.map((toy) => toy.now?.at); },
    dispose() {
      for (const g of geometries) g.dispose();
      under.geometry.dispose();
      under.material.dispose();
      burning.dispose();
      skin.dispose();
    } };
}
