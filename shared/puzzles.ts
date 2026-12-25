// M-042: what the floors' puzzles look like. Built when the flat loads and only shown or moved later. The TV and the
// phones draw the same things (M-051: nobody knows more than the others).
import * as THREE from 'three';
import { HZ } from './constants.ts';
import type { RoomId } from './level/apartment.ts';
import { DIGIT, digitSpot } from './level/digits.ts';
import { createParlour } from './granny/parlour.ts';
import { containerById, frontPoint } from './level/items.ts';
import { PADLOCK } from './level/stairs.ts';
import { dialNumbers, type PictureId } from './decor/pictures.ts';
import { padlock as padlockShape } from './decor/shapes.ts';
import { NIGHT_TV } from './lowpoly.ts';
import type { PuzzleView, Snapshot } from './protocol.ts';
import { canvas, prop } from './redroom.ts';
import { createLamp } from './lamp.ts';
import { createPatches, createRats, torchAfter } from './roaches.ts';

export { DIGIT, digitSpot } from './level/digits.ts';

/** `picture`: the floors' pictures (decor.ts). `bathDoor`: the leaf that has no handle on floor 1. */
export function createPuzzles(phone: boolean, picture: (id: PictureId) => THREE.Texture, bathDoor?: THREE.Object3D) {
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
  const digits = [1, 2, 3].map(() => {
    const map = canvas(192, 256, () => {});
    textures.push(map);
    return { map, room: undefined as RoomId | undefined, mesh: put(group, new THREE.PlaneGeometry(DIGIT.w, DIGIT.h),
      matter({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }, .5)) };
  });
  for (const { mesh } of digits) mesh.renderOrder = 1;
  let written = '';
  /** Pale chalk with a dark edge: it reads on the wallpaper and on the red stains, close up and across a room. */
  function write() {
    const mine = puzzle?.kind === 'lock' ? puzzle.digits.filter((d) => d.digit !== undefined) : [], key = JSON.stringify(mine);
    if (key === written) return;
    written = key;
    digits.forEach((spot, i) => {
      const d = mine[i];
      spot.room = d?.room;
      if (!d) return;
      const c = (spot.map.image as HTMLCanvasElement).getContext('2d')!;
      c.clearRect(0, 0, 192, 256);
      c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#150406'; c.fillStyle = '#fff4d8';
      c.font = '900 200px system-ui, sans-serif'; c.lineWidth = 26;
      c.strokeText(String(d.digit), 96, 176); c.fillText(String(d.digit), 96, 176);
      for (let k = 0; k < d.place!; k++) {
        c.beginPath(); c.arc(96 + (k - (d.place! - 1) / 2) * 46, 226, 13, 0, 7); c.lineWidth = 14; c.stroke(); c.fill();
      }
      spot.map.needsUpdate = true;
      const { x, y, z, normal } = digitSpot(d.room);
      spot.mesh.position.set(x, y, z);
      spot.mesh.rotation.y = Math.atan2(normal.x, normal.z);
    });
  }

  // ── The cockroaches on them, and the rats (M-051) ─────────────────────────────────────────────────────────────
  const patches = createPatches(phone), rats = createRats(phone);
  group.add(patches.group, rats.group);

  let puzzle: PuzzleView | undefined, torch = 1;
  /** `time`: the snapshots' ticks in seconds, made smooth. */
  function update(state: Snapshot, time = state.tick / HZ) {
    puzzle = state.stairs?.puzzle;
    lamp.update(state, time);
    write();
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
    for (const { mesh, room } of digits) mesh.visible = puzzle?.kind === 'lock' && !!room && (!seen || seen.has(room));
  }
  function dispose() {
    parlour.dispose();
    lamp.dispose();
    patches.dispose();
    rats.dispose();
    for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
  }
  return { group, parlour, textures, /** What USE outlines. */ shapes: lamp.shapes, prepare: lamp.prepare, /** What is left of every torch: they go out on a wrong code. */ get torch() { return torch; }, update, show, dispose };
}
