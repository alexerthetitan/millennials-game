// M-195: the drawn hints on the climb's floors, as both screens see them lie about. Up close a phone shows the big one (client/paper.ts).
import * as THREE from 'three';
import { PAPER, PAPER_IDS, papersOn, type PaperId } from './level/papers.ts';
import type { RoomId } from './level/apartment.ts';
import { NIGHT_TV } from './lowpoly.ts';
import { prop } from './redroom.ts';
import type { Snapshot } from './protocol.ts';

const ALL = new URL('./papers/all.webp', import.meta.url).href, COLS = 4, ROWS = 3;

/** One sheet, a little bent, with its own piece of the picture that holds them all. */
function leaf(id: PaperId) {
  const g = new THREE.PlaneGeometry(PAPER.w, PAPER.h, 6, 1), at = g.attributes.position, uv = g.attributes.uv, n = PAPER_IDS.indexOf(id);
  for (let i = 0; i < at.count; i++) {
    at.setZ(i, .012 * (at.getX(i) / (PAPER.w / 2)) ** 2);
    uv.setXY(i, (n % COLS + uv.getX(i)) / COLS, 1 - (Math.floor(n / COLS) + 1 - uv.getY(i)) / ROWS);
  }
  return g;
}

export function createPapers(phone: boolean) {
  const group = new THREE.Group(), blank = new THREE.DataTexture(new Uint8Array([214, 203, 180, 255]), 1, 1);
  group.name = 'papers';
  blank.colorSpace = THREE.SRGBColorSpace;
  blank.needsUpdate = true;
  const map = typeof document !== 'undefined' && document.body ? new THREE.Texture() : blank;
  // Light enough to be noticed in a dark flat, by the torch like everything else.
  const material = prop({ map, side: THREE.DoubleSide }, phone, .5);
  if (!phone) material.color.multiplyScalar(NIGHT_TV * 1.5);
  const loading = map === blank ? Promise.resolve() : new THREE.ImageLoader().loadAsync(ALL).then((image) => { map.image = image; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }, () => {});
  map.colorSpace = THREE.SRGBColorSpace;
  const sheets = new Map(PAPER_IDS.map((id) => {
    const mesh = new THREE.Mesh(leaf(id), material);
    mesh.rotation.order = 'YXZ';
    group.add(mesh);
    return [id, mesh];
  }));
  let floor: number | undefined, here = new Map<PaperId, RoomId>();
  function lay(on: number | undefined) {
    here = new Map(papersOn(on).map((p) => {
      const mesh = sheets.get(p.id)!;
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.set(-p.lean, Math.atan2(p.normal.x, p.normal.z), p.turn);
      mesh.updateMatrixWorld();
      return [p.id, p.room];
    }));
  }
  return {
    group, loading, textures: [map] as THREE.Texture[],
    update(state: Snapshot) {
      const on = state.phase === 'playing' ? state.stairs?.floor : undefined;
      if (on === floor) return;
      floor = on;
      lay(on);
    },
    show(seen: ReadonlySet<RoomId> | undefined) { for (const [id, mesh] of sheets) { const room = here.get(id); mesh.visible = !!room && (!seen || seen.has(room)); } },
    /** What USE outlines: the sheets where they lie, thick enough for their bend. */
    shapes(): [string, THREE.BufferGeometry][] {
      return [1, 2, 3, 4].flatMap((on) => papersOn(on).map((p) => {
        const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-p.lean, Math.atan2(p.normal.x, p.normal.z), p.turn, 'YXZ')).setPosition(p.x, p.y, p.z);
        return ['paper:' + p.id, new THREE.BoxGeometry(PAPER.w, PAPER.h, .03).translate(0, 0, .006).applyMatrix4(turned)] as [string, THREE.BufferGeometry];
      }));
    },
    dispose() { for (const mesh of sheets.values()) mesh.geometry.dispose(); material.dispose(); blank.dispose(); },
  };
}
