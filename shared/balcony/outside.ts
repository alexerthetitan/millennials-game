// M-164: what the balcony's chase needs that the flat has not: Sebi's window with a pane that slides, the wall of the house around it and
// down to the street. Only the chase shows any of it. A sketch: plain wall, plain windows.
import * as THREE from 'three';
import type { Snapshot } from '../protocol.ts';
import { contactShadow, disposeShadow } from '../sebi/body.ts';
import { TALL } from './bodies.ts';
import { outsideOf, paneAt } from './stage.ts';

const WINDOW = /^shell__sebi__window\d+_(?:frame|glass)$/;
/** The meshes this moves: model.ts keeps them out of the merged ones. */
export const slides = (name: string) => WINDOW.test(name);
/** As tools/blender/shell.py builds it. */
const FRAME = .065, MULLION = .04, PLAY = .003;
/** Metres between two floors, and how far down the street is. */
const STOREY = 2.9, STREET = -13.6;

/** `street`: the picture outside the windows by night, the flat's own. */
export function createOutside(root: THREE.Object3D, street?: THREE.Texture) {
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
  const wall = new THREE.MeshStandardMaterial({ color: '#6f6a62', roughness: 1 }), dark = new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: .3 }), lit = new THREE.MeshBasicMaterial({ color: '#6b4a22', fog: false }), frame = new THREE.MeshStandardMaterial({ color: '#b9b7b0', roughness: .7 });
  made.push(wall, dark, lit, frame);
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
  // The street across, by night, all around: the windows' photo, laid so that every way a camera here looks there is some of it, and wider
  // than the windows have it. The lens sees 24 m far (client/stage.ts), so it is near; the cameras are close enough to its middle.
  const sky = new THREE.MeshBasicMaterial({ color: '#000000', fog: false, side: THREE.DoubleSide, vertexColors: true }), dome = new THREE.BufferGeometry(), at: number[] = [], uv: number[] = [], faces: number[] = [], shade: number[] = [], ACROSS = 48, UP = 28;
  for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) {
    const side = -1.85 + 3.7 * i / ACROSS, up = -1.5 + 2.6 * j / UP;
    at.push(-18 * Math.cos(up) * Math.cos(side), 18 * Math.sin(up), 18 * Math.cos(up) * Math.sin(side));
    uv.push(.85 - .4 * side, up < 0 ? .37 * Math.exp(up * 1.6) : 1 - .63 * Math.exp(-up * 1.4));
    // Dark further down: the lamp's orange on the ground, drawn out there, looked like fire.
    const dim = up < -.25 ? 1 - .82 * Math.min(1, (-.25 - up) / .4) : 1;
    shade.push(dim, dim, dim);
    if (i < ACROSS && j < UP) { const k = j * (ACROSS + 1) + i; faces.push(k, k + 1, k + ACROSS + 1, k + 1, k + ACROSS + 2, k + ACROSS + 1); }
  }
  dome.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); dome.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); dome.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); dome.setIndex(faces); dome.computeVertexNormals();
  const night = new THREE.Mesh(dome, sky);
  night.position.set(-.4, 1.5, 1.4); house.add(night); made.push(sky, dome);
  if (street) { sky.map = street; sky.color.setScalar(.75); }
  house.traverse((o) => { o.userData.noCast = true; });
  root.add(house);
  // Under the hand they hold on the wall behind the boxes.
  const touch = contactShadow();
  touch.rotation.set(0, -Math.PI / 2, 0); touch.scale.set(.26, .34, 1); touch.visible = false; root.add(touch);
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
      const hides = it?.part === 'down' ? t > .4 : it?.part === 'low' || it?.part === 'lowLeaves' || it?.part === 'found', back = it?.part === 'found' ? Math.max(0, Math.min(1, (t - .3) / .4)) : 0;
      touch.visible = hides;
      if (it && hides) touch.position.set(.861, .8 * TALL[it.who] - .02 - .14 * back, 3.79 + .16 * back);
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
    dispose() { disposeShadow(touch); for (const { mesh, whole } of panes) mesh.geometry = whole; for (const it of made) it.dispose(); },
  };
}
