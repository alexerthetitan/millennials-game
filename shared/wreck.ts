// M-115a: the thermostat after his last blow: the lid in two, the board under it, bits over the table, and for half a second sparks.
import * as THREE from 'three';
import { ANVIL } from './finale.ts';

const SPARKS = 14, LASTS = .7;

/** `face`: the picture of its front, dark and cracked. `lit`: the TV, where it stands in the room's light; phones draw flat colours. */
export function createWreck(face: THREE.Texture, lit: boolean) {
  const group = new THREE.Group(), materials: THREE.Material[] = [], geometries: THREE.BufferGeometry[] = [];
  const paint = (color: string, map?: THREE.Texture) => {
    const m = lit ? new THREE.MeshStandardMaterial({ color, map: map ?? null, roughness: .6, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ color, map: map ?? null, side: THREE.DoubleSide });
    materials.push(m);
    return m;
  };
  const shell = paint('#c9c2b4'), inside = paint('#2a2622'), board = paint('#1f6a3c'), copper = paint('#c98a3a'), wire = paint('#b3201c'), front = paint('#ffffff', face);
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = mesh.receiveShadow = lit;
    group.add(mesh);
    return mesh;
  };
  // The tray it sat in, crushed on one side, and what was in it.
  put(new THREE.BoxGeometry(.12, .022, .17), [shell, shell, inside, shell, shell, shell], 0, .012, 0, 0, .25, .06);
  put(new THREE.BoxGeometry(.095, .008, .14), board, .004, .028, .006, .05, .4, .12);
  for (const [x, z] of [[-.02, -.04], [.025, .01], [-.01, .045]]) put(new THREE.BoxGeometry(.02, .016, .024), copper, x, .04, z, .1, .5, .1);
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .03, .05], [.05, .1, .08], [.1, .06, .13], [.13, .006, .1]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 14, .003, 5), wire, 0, 0, 0);
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .03, -.04], [-.04, .09, -.07], [-.09, .05, -.06]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 12, .003, 5), copper, 0, 0, 0);
  // The lid, broken across: one half stands up against the tray, the other lies thrown off it.
  const half = (from: number, to: number) => {
    const shape = new THREE.Shape([[from, -.06], [to - .012, -.06], [to + .01, -.02], [to - .008, .015], [to + .006, .06], [from, .06]].map(([x, y]) => new THREE.Vector2(x, y)));
    const it = new THREE.ExtrudeGeometry(shape, { depth: .007, bevelEnabled: false }), at = it.getAttribute('position'), uv = it.getAttribute('uv');
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / .17 + .5, at.getY(i) / .12 + .5);
    return it.translate(-(from + to) / 2, 0, 0);
  };
  put(half(-.085, .005), [front, shell], -.035, .06, -.075, -.75, .5, .25);
  put(half(-.03, .085), [front, shell], .25, .012, .06, -Math.PI / 2 + .09, 0, .9);
  // The dial and splinters: on the table, whose edge is a hand's width behind it, and clear of the bowls.
  put(new THREE.CylinderGeometry(.02, .02, .012, 16), inside, .12, .008, .17);
  for (const [x, z, size, turn] of [[-.1, .02, .028, .4], [-.09, -.1, .02, 1.9], [.11, .04, .03, 2.7], [.36, .1, .022, .9], [-.05, -.16, .03, 3.4], [.17, -.06, .02, 5], [.33, -.03, .024, 2.2]])
    put(new THREE.ConeGeometry(size, .01, 3), shell, x, .006, z, 0, turn, .12);
  // Sparks: thrown up and out, down again.
  const hot = new THREE.MeshBasicMaterial({ color: '#ffd27a' }), bit = new THREE.BoxGeometry(.004, .004, .03), flying = Array.from({ length: SPARKS }, (_, k) => {
    const mesh = new THREE.Mesh(bit, hot), way = k * 2.4, out = .5 + (k * 37 % 10) / 12;
    group.add(mesh);
    return { mesh, x: Math.cos(way) * out, z: Math.sin(way) * out, y: 1 + (k * 53 % 10) / 9 };
  });
  materials.push(hot); geometries.push(bit);
  group.visible = false;
  let since: number | undefined;
  return { group,
    /** `on`: it is in pieces. `time`: ms. `calm`: no sparks. */
    update(on: boolean, time: number, calm: boolean) {
      group.visible = on;
      if (!on) { since = undefined; return; }
      since ??= time;
      group.position.set(ANVIL.x, ANVIL.y, ANVIL.z);
      const t = (time - since) / 1000;
      for (const { mesh, x, y, z } of flying) {
        const high = .04 + y * t - 4.9 * t * t;
        mesh.visible = !calm && t < LASTS && high > 0;
        if (!mesh.visible) continue;
        mesh.position.set(x * t, high, z * t);
        mesh.rotation.set(Math.atan2(9.8 * t - y, Math.hypot(x, z)), Math.atan2(x, z), 0);
      }
    },
    dispose() { for (const g of geometries) g.dispose(); for (const m of materials) m.dispose(); },
  };
}
