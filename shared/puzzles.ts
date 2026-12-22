// M-042: what the floors' puzzles look like. Built when the flat loads and only shown or moved later. The TV and the
// phones draw the same things; what one phone alone knows (tell) is drawn on that phone only.
import * as THREE from 'three';
import { PUZZLE } from './constants.ts';
import type { RoomId } from './level/apartment.ts';
import { NIGHT_TV, solid } from './lowpoly.ts';
import type { PuzzleView, SecretView, Snapshot } from './protocol.ts';
import { prop } from './redroom.ts';

export function createPuzzles(phone: boolean) {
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

  // ── Toys: little plush unicorns, all alike ─────────────────────────────────────────────────────────────────────
  const legs = [[-.05, -.03], [-.05, .03], [.05, -.03], [.05, .03]].map(([x, z]) =>
    ({ at: [x, .025, z] as [number, number, number], size: [.03, .05, .03] as [number, number, number], color: '#ffd9f0' }));
  const toys = keep(new THREE.InstancedMesh(solid([
    { at: [0, .085, 0], size: [.17, .08, .09], color: '#ffffff' }, { at: [.09, .16, 0], size: [.09, .085, .075], color: '#ffffff' },
    { at: [.1, .235, 0], size: [.018, .08, .018], color: '#ffd23c' }, { at: [.045, .165, 0], size: [.035, .12, .06], color: '#c86bff' },
    { at: [-.1, .09, 0], size: [.04, .1, .04], color: '#ff8fd0' }, ...legs]), matter({ vertexColors: true }, .3), PUZZLE.toys));
  // What the guide alone sees: a red ring under each toy that squeaks. Its own light: it reads in the dark.
  const rings = phone ? keep(new THREE.InstancedMesh(new THREE.RingGeometry(.13, .2, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ff2a3c', transparent: true, opacity: .9, depthWrite: false }), PUZZLE.toys)) : undefined;
  for (const mesh of [toys, rings]) if (mesh) { mesh.frustumCulled = false; group.add(mesh); }

  let puzzle: PuzzleView | undefined, secret: SecretView | null = null, laid = '', marked = '';
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function lay() {
    if (puzzle?.kind !== 'toys') return;
    const spots = puzzle.toys, key = spots.join();
    if (key !== laid) {
      laid = key;
      for (let i = 0; i < PUZZLE.toys; i++) {
        at.set(spots[i * 2] / 100, spots[i * 2] === undefined ? -9 : 0, (spots[i * 2 + 1] ?? 0) / 100);
        if (spots[i * 2] === undefined) at.x = 0;
        toys.setMatrixAt(i, matrix.compose(at, turn.setFromAxisAngle(up, i * 2.4), one));
      }
      toys.instanceMatrix.needsUpdate = true;
    }
    const loud = secret?.kind === 'toys' ? secret.squeaky : [], mark = key + '|' + loud.join();
    if (!rings || mark === marked) return;
    marked = mark;
    turn.identity();
    loud.forEach((i, n) => rings.setMatrixAt(n, matrix.compose(at.set(spots[i * 2] / 100, .02, spots[i * 2 + 1] / 100), turn, one)));
    rings.count = loud.length;
    rings.instanceMatrix.needsUpdate = true;
  }

  function update(state: Snapshot) {
    puzzle = state.stairs?.puzzle;
    lay();
  }
  /** What this phone alone knows. */
  function tell(view: SecretView | null) { secret = view; lay(); }
  /** `seen`: the rooms in this camera's picture (undefined: the phone, everything). */
  function show(seen: ReadonlySet<RoomId> | undefined) {
    toys.visible = puzzle?.kind === 'toys' && (!seen || seen.has('hall'));
    if (rings) rings.visible = toys.visible && secret?.kind === 'toys';
  }
  function dispose() {
    for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); if (mesh instanceof THREE.InstancedMesh) mesh.dispose(); }
  }
  return { group, textures, update, tell, show, dispose };
}
