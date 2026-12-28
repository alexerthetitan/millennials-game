// M-160. The live leaf shuts as usual. On impact its two splintered edges
// swing out onto opposite jambs, leaving the middle free for the rush.
import * as THREE from 'three';
import { hinges } from '../../shared/level/swing.ts';
import type { Stage } from '../snatch/scene.ts';

export function brokenDoor(s: Stage) {
  const h = hinges.get('andrei')!, leaf = s.scene.getObjectByName('swing__andrei')!;
  const wreck = new THREE.Group();
  s.root.add(wreck);
  const paint = new THREE.MeshStandardMaterial({ color: '#ab1017', roughness: .8, emissive: '#340006' });
  const wood = new THREE.MeshStandardMaterial({ color: '#c08c5b', roughness: .95 });
  // Split with the grain, interrupted by short cross-grain fractures.
  const edge = [[0, 0], [.32, -.017], [.28, .009], [.74, .024], [.78, .008],
    [.97, .012], [1.01, -.067], [1.17, -.083], [1.09, -.049], [1.14, -.018],
    [1.29, .021], [1.24, .047], [1.62, .035], [1.7, .011], [1.68, -.012], [2.04, 0]];
  const panels = [-1, 1].map((side) => {
    const profile = new THREE.Shape();
    profile.moveTo(0, 0);
    edge.forEach(([height, offset]) => profile.lineTo(side * h.length / 2 + offset, height));
    profile.lineTo(0, 2.04);
    profile.closePath();
    const board = new THREE.ExtrudeGeometry(profile, { depth: .042, bevelEnabled: false });
    board.translate(0, 0, -.021);
    board.rotateY(-Math.PI / 2);
    const panel = new THREE.Mesh(board, [paint, wood]);
    panel.position.set(h.x + .115, .008, h.z + (side < 0 ? h.length : 0));
    panel.name = 'red-door-panel';
    panel.castShadow = true;
    wreck.add(panel);
    return { panel, side };
  });
  const chips = Array.from({ length: 28 }, (_, i) => {
    const radius = .006 + (i * 11 % 17) * .0014;
    const length = .024 + .15 * ((i * 7 % 13) / 12) ** 2;
    const splinter = new THREE.ConeGeometry(radius, length, 3 + i % 3);
    splinter.rotateZ(Math.PI / 2);
    const chip = new THREE.Mesh(splinter, i % 3 ? wood : paint);
    wreck.add(chip);
    const y = .4 + (i * 13 % 28) * .052, vy = (i % 6 - 2) * .46;
    const stop = (vy + Math.sqrt(vy * vy + 19.62 * y)) / 9.81;
    return { chip, radius, y, vy, stop, vx: .34 + i % 5 * .25, vz: Math.sin(i * 43) * 1.65 };
  });
  return (u: number) => {
    leaf.visible = u < 0;
    wreck.visible = !leaf.visible;
    if (!wreck.visible) return;
    for (const { panel, side } of panels) {
      const k = Math.min(1, (u + .021) / (side > 0 ? .22 : .26));
      panel.rotation.y = side * (1 - (1 - k) ** 2) * 2.99;
    }
    for (const { chip, radius, y, vy, stop, vx, vz } of chips) {
      const t = Math.min(stop, u);
      chip.position.set(h.x + .12 + vx * t, radius * .8 + y + vy * t - 4.905 * t * t, h.z + h.length / 2 + vz * t);
      chip.rotation.set(0, t * 11 * vz, (1 - t / stop) * 2 * Math.PI);
    }
  };
}
