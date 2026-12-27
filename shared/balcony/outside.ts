// M-164: what the balcony's chase needs that the flat has not: Sebi's window with a pane that slides, the wall of the house around it and
// down to the street. Only the chase shows any of it. A sketch: plain wall, plain windows.
import * as THREE from 'three';
import type { Snapshot } from '../protocol.ts';
import { outsideOf, paneAt } from './stage.ts';

const WINDOW = /^shell__sebi__window\d+_(?:frame|glass)$/;
/** The meshes this moves: model.ts keeps them out of the merged ones. */
export const slides = (name: string) => WINDOW.test(name);
/** As tools/blender/shell.py builds it. */
const FRAME = .065, MULLION = .04, PLAY = .003;
/** Metres between two floors, and how far down the street is. */
const STOREY = 2.9, STREET = -13.6;

export function createOutside(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const panes: { mesh: THREE.Mesh; whole: THREE.BufferGeometry; bare: THREE.BufferGeometry; leaf: THREE.Mesh }[] = [], made: { dispose(): void }[] = [], box = new THREE.Box3(), v = new THREE.Vector3(), found: THREE.Mesh[] = [];
  root.traverse((node) => { if (node instanceof THREE.Mesh && (slides(node.name) || slides(node.parent?.name ?? ''))) { found.push(node); box.expandByObject(node, true); } });
  const sheet = root.getObjectByName('window_view') as THREE.Mesh | undefined;
  if (!found.length) return undefined;
  const middle = (box.min.z + box.max.z) / 2, home = new THREE.Vector3();
  for (const mesh of found) {
    const whole = mesh.geometry as THREE.BufferGeometry, at = whole.getAttribute('position'), index = whole.index, n = index ? index.count : at.count, piles: number[][] = [[], []], c = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      const tri = [0, 1, 2].map((k) => index ? index.getX(i + k) : i + k);
      c.set(0, 0, 0);
      for (const k of tri) c.add(v.fromBufferAttribute(at, k));
      c.divideScalar(3).applyMatrix4(mesh.matrixWorld);
      const pane = c.y > box.min.y + FRAME + PLAY && c.y < box.max.y - FRAME - PLAY && c.z > box.min.z + FRAME + PLAY && c.z < middle - MULLION - PLAY;
      piles[+pane].push(...tri);
    }
    const [bare, moved] = piles.map((pile) => {
      const part = new THREE.BufferGeometry();
      for (const [key, value] of Object.entries(whole.attributes)) part.setAttribute(key, value);
      part.setIndex(pile.length ? pile : [0, 0, 0]);
      made.push(part);
      return part;
    });
    const leaf = new THREE.Mesh(moved, mesh.material);
    leaf.name = 'balcony_pane'; leaf.renderOrder = mesh.renderOrder; leaf.visible = false;
    mesh.add(leaf);
    panes.push({ mesh, whole, bare, leaf });
  }
  // The house: the wall around this one window, the same window on the floors below, and the street.
  const house = new THREE.Group();
  house.name = 'balcony_outside'; house.visible = false;
  const wall = new THREE.MeshStandardMaterial({ color: '#6f6a62', roughness: 1 }), dark = new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: .3 }), lit = new THREE.MeshBasicMaterial({ color: '#6b4a22', fog: false }), frame = new THREE.MeshStandardMaterial({ color: '#b9b7b0', roughness: .7 }), street = new THREE.MeshBasicMaterial({ color: '#0d1016', fog: false });
  made.push(wall, dark, lit, frame, street);
  /** Seen from the west. */
  const face = (z0: number, z1: number, y0: number, y1: number, x: number, material: THREE.Material) => {
    const geometry = new THREE.PlaneGeometry(z1 - z0, y1 - y0), mesh = new THREE.Mesh(geometry, material);
    made.push(geometry);
    mesh.rotation.y = -Math.PI / 2; mesh.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
    house.add(mesh);
  };
  const { min, max } = box, west = -.022;
  face(-9, 16, STREET, min.y, west, wall); face(-9, 16, max.y, 9, west, wall); face(-9, min.z, min.y, max.y, west, wall); face(max.z, 16, min.y, max.y, west, wall);
  for (let floor = 1; floor <= 4; floor++) for (const [k, z] of [-6.5, min.z, 7.6].entries()) {
    const y = min.y - floor * STOREY, w = max.z - min.z;
    face(z - .06, z + w + .06, y - .06, y + max.y - min.y + .06, west - .004, frame);
    for (const half of [0, 1]) face(z + .03 + half * w / 2, z + w / 2 - .03 + half * w / 2, y + .03, y + max.y - min.y - .03, west - .008, floor === 3 && k === 1 ? lit : dark);
  }
  // The lens sees 24 m far (client/stage.ts) and the street is further: all of it is drawn nearer and as much smaller, about where the
  // cameras are, which looks the same from there.
  const below = new THREE.Group(), near = .45, lens = new THREE.Vector3(-1.1, 1.56, -.26);
  below.scale.setScalar(near); below.position.copy(lens).multiplyScalar(1 - near); house.add(below);
  const ground = new THREE.PlaneGeometry(60, 60), road = new THREE.Mesh(ground, street);
  road.rotation.x = -Math.PI / 2; road.position.set(-29.9, STREET, 3); made.push(ground);
  below.add(road);
  // What tells how far down it is: the lamps' light on the ground, cars along the kerb.
  const tone = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), cars = new THREE.MeshBasicMaterial({ color: '#1c222c', fog: false }), body = new THREE.BoxGeometry(1.8, 1.35, 4.2);
  made.push(tone, cars, body);
  for (const z of [-7, 6, 19, 32]) {
    const disc = new THREE.CircleGeometry(5.5, 32), n = disc.getAttribute('position').count, colors = new Float32Array(n * 3), pool = new THREE.Mesh(disc, tone), rim = new THREE.Color('#0d1016'), heart = new THREE.Color('#b98a4a');
    for (let i = 0; i < n; i++) (i ? rim : heart).toArray(colors, i * 3);
    disc.setAttribute('color', new THREE.BufferAttribute(colors, 3)); made.push(disc);
    pool.rotation.x = -Math.PI / 2; pool.position.set(-6.5, STREET + .02, z); below.add(pool);
  }
  for (const z of [-4, 1.2, 8.5, 13.6, 20, 26]) { const car = new THREE.Mesh(body, cars); car.position.set(-4.4, STREET + .7, z); below.add(car); }
  // The street across, as the windows have it: looked up by its direction, so any shell around does.
  if (sheet) { const dome = new THREE.SphereGeometry(48, 32, 16), sky = new THREE.Mesh(dome, sheet.material); (sky.geometry as THREE.BufferGeometry).scale(-1, 1, 1); sky.position.set(-1, 0, 2); made.push(dome); below.add(sky); }
  house.traverse((o) => { o.userData.noCast = true; });
  root.add(house);
  let on = false, seen = false;
  return {
    /** `t`: seconds into the part, as the bodies have it. */
    update(state: Snapshot, t: number) {
      const it = state.phase === 'playing' && state.moment?.kind === 'chase' && outsideOf(state.moment) ? state.moment : undefined;
      if (!it && !on) return;
      if (!!it !== on) {
        on = !!it;
        house.visible = on;
        if (sheet) { if (on) seen = sheet.visible; sheet.visible = on ? false : seen; }
        for (const { mesh, whole, bare, leaf } of panes) { mesh.geometry = on ? bare : whole; leaf.visible = on; }
      }
      // Off its rail first, then along before the other one.
      const by = it ? paneAt(it.part, t) : 0, out = .05 * Math.min(1, by / .06);
      for (const { mesh, leaf } of panes) {
        home.setFromMatrixPosition(mesh.matrixWorld);
        leaf.position.copy(mesh.worldToLocal(v.set(home.x + out, home.y, home.z + by)));
      }
    },
    /** With everything shown once, ahead of the round. */
    prepare() { house.visible = true; },
    rest() { house.visible = on; },
    dispose() { for (const { mesh, whole } of panes) mesh.geometry = whole; for (const it of made) it.dispose(); },
  };
}
