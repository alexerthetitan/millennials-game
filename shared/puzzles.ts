// M-042: what the floors' puzzles look like. Built when the flat loads and only shown or moved later. The TV and the
// phones draw the same things (M-051: nobody knows more than the others).
import * as THREE from 'three';
import { HZ } from './constants.ts';
import type { RoomId } from './level/apartment.ts';
import { createCarved } from './carved.ts';
import { digitSpot } from './level/digits.ts';
import { createParlour } from './granny/parlour.ts';
import { containerById, frontPoint } from './level/items.ts';
import { PADLOCK } from './level/stairs.ts';
import { dialNumbers, type PictureId } from './decor/pictures.ts';
import { padlock as padlockShape } from './decor/shapes.ts';
import { NIGHT_TV } from './lowpoly.ts';
import type { PuzzleView, Snapshot } from './protocol.ts';
import { prop } from './redroom.ts';
import { createLamp } from './lamp.ts';
import type { Real } from './real/models.ts';
import { createPatches, createRats, torchAfter } from './roaches.ts';

export { DIGIT, digitSpot } from './level/digits.ts';

/** `picture`: the floors' pictures (decor.ts). `bathDoor`: the leaf that has no handle on floor 1. */
export function createPuzzles(phone: boolean, picture: (id: PictureId) => THREE.Texture, real: Real, bathDoor?: THREE.Object3D) {
  const group = new THREE.Group();
  group.name = 'puzzles';
  const textures: THREE.Texture[] = [];
  const made: THREE.Mesh[] = [];
  const keep = <T extends THREE.Mesh>(mesh: T) => { made.push(mesh); return mesh; };
  /** Lit by the phone's torch like the rest of the dark flat; a dim picture of itself on the TV. */
  const matter = (options: THREE.MeshBasicMaterialParameters, glow: number) => {
    const material = prop(options, phone, glow);
    if (!phone) material.color.multiplyScalar(NIGHT_TV);
    return material;
  };

  // ── The coloured lamp (M-109) ──────────────────────────────────────────────────────────────
  const lamp = createLamp(phone, bathDoor);
  group.add(lamp.group);
  textures.push(...lamp.textures);

  // ── Bunica, her armchair and her TV (M-049) ───────────────────────────────────────────────────────────────────
  const parlour = createParlour(phone, picture);
  group.add(parlour.group);
  textures.push(...parlour.textures);
  const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = keep(new THREE.Mesh(geometry, material));
    parent.add(mesh);
    return mesh;
  };
  // ── The padlock on its cupboard, and the digits on the walls ────────────────────────────────────────
  const cupboard = containerById(PADLOCK), padlock = new THREE.Group(), { body, dials } = padlockShape(), numbers = dialNumbers();
  numbers.wrapT = THREE.RepeatWrapping;
  textures.push(numbers);
  group.add(padlock);
  put(padlock, body, matter({ vertexColors: true }, .3));
  put(padlock, dials, matter({ map: numbers, vertexColors: true }, .3));
  // Its strap lies across the two doors, just off them.
  if (cupboard) { const at = frontPoint(cupboard); padlock.position.set(at.x + .03, .62, at.z); padlock.rotation.y = Math.PI / 2; padlock.scale.setScalar(1.55); }
  const carved = createCarved(phone, NIGHT_TV);
  group.add(carved.group);
  textures.push(...carved.textures);
  /** The digits that can be read. */
  const bare = () => puzzle?.kind === 'lock' ? puzzle.digits.filter((d) => d.digit !== undefined) : [];

  // ── The cockroaches on them, and the rats (M-051) ─────────────────────────────────────────────────────────────
  const patches = createPatches(phone, real), rats = createRats(phone, real);
  group.add(patches.group, rats.group);

  let puzzle: PuzzleView | undefined, torch = 1;
  /** `time`: the snapshots' ticks in seconds, made smooth. */
  function update(state: Snapshot, time = state.tick / HZ) {
    puzzle = state.stairs?.puzzle;
    lamp.update(state, time);
    carved.update(bare().map((d) => ({ digit: d.digit!, place: d.place!, ...digitSpot(d) })), time);
    patches.update(puzzle?.kind === 'lock' ? puzzle.digits : [], time);
    const slip = state.stairs?.mistake;
    rats.update(slip, state.players, time, !!state.noScares || !!slip?.alone);
    torch = slip?.kind === 'lock' ? torchAfter(time - slip.tick / HZ, state.calm) : 1;
    parlour.update(state);
  }
  /** `seen`: the rooms in this camera's picture (undefined: the phone, everything). */
  function show(seen: ReadonlySet<RoomId> | undefined) {
    lamp.show(seen);
    parlour.show(seen);
    padlock.visible = puzzle?.kind === 'lock' && !puzzle.open && (!seen || seen.has('hall'));
    patches.show(puzzle?.kind === 'lock', seen);
    rats.show(seen);
    carved.show((place) => { const room = bare().find((d) => d.place === place)?.room; return !!room && (!seen || seen.has(room)); });
  }
  function dispose() {
    parlour.dispose();
    lamp.dispose();
    patches.dispose();
    rats.dispose();
    carved.dispose();
    for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
  }
  return { group, parlour, textures, /** What USE outlines. */ shapes: lamp.shapes, prepare: lamp.prepare, /** What is left of every torch: they go out on a wrong code. */ get torch() { return torch; }, update, show, dispose };
}
