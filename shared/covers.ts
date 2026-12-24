// M-074: what is drawn close around a hidden player's eye, on their own phone only: a wardrobe's black sides, the two cloths of a gap, the
// boards and the edge of a bed. Plain unlit meshes, compiled with the rest (world.ts prepare()). M-080's curtains can use `gapOf`.
import * as THREE from 'three';
import type { Nook } from './level/hiding.ts';
import { canvas } from './redroom.ts';

export const plain = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ fog: false, ...o });
let seed = 5;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/** The inside of a door: dark boards, a little light on the edge that lets the room in (`right`: on that side). */
export const board = (rgb: readonly number[], right: boolean) => canvas(256, 1024, (c) => {
  c.fillStyle = `rgb(${rgb})`;
  c.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = `rgba(${random() < .5 ? '0,0,0' : '255,220,190'},${random() * .07})`;
    c.fillRect(random() * 256, random() * 900 - 100, 1 + random() * 2, 200 + random() * 700);
  }
  const g = c.createLinearGradient(right ? 0 : 256, 0, right ? 256 : 0, 0);
  for (const [at, a] of [[0, .98], [.6, .95], [.85, .84], [.96, .6], [1, .35]]) g.addColorStop(at, `rgba(0,0,0,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 1024);
});

/** Hanging cloth in folds. `edge`: lit on this side only (the side of the gap); else evenly, a garment on a rail. */
export function cloth(rgb: readonly number[], w: number, h: number, edge?: 'left' | 'right', gain = 1) {
  const g = new THREE.PlaneGeometry(w, h, edge ? 300 : 40, 30), p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + .5, v = p.getY(i) / h + .5, k = edge === 'left' ? 1 - u : edge ? u : 1, way = edge === 'left' ? -1 : 1;
    const a = u * w * 173 + Math.sin(v * 3 + (way > 0 ? 1 : 4)) * .8, fold = Math.sin(a) * .5 + Math.sin(a * 2.3 + 1) * .25;
    p.setZ(i, fold * .009 * (1.2 - v * .5));
    if (edge) p.setX(i, p.getX(i) + way * (Math.sin(v * 9 + (way > 0 ? 0 : 2)) * .01 - (v > .82 ? (v - .82) * .1 : 0)) * k);
    const light = (edge ? .02 + .42 * Math.max(0, 1 - (1 - k) * w / .13) ** 2 : .3 + .25 * v) * (.7 + .6 * fold) * gain;
    rgb.forEach((c, j) => { colour[i * 3 + j] = (c / 255) ** 2.2 * light * 1.6; });
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return new THREE.Mesh(g, plain({ vertexColors: true, side: THREE.DoubleSide }));
}

/** Wide enough for a head that turns after somebody beside the gap. */
const WIDTH = 1.5;
/** Two cloths with a gap between them, `apart` metres from its middle to each edge. */
export function gapOf(left: readonly number[], right: readonly number[]) {
  const group = new THREE.Group(), a = cloth(left, WIDTH, 1.9, 'right'), b = cloth(right, WIDTH, 1.9, 'left');
  group.add(a, b);
  return { group, part(apart: number) { a.position.x = -WIDTH / 2 - apart; b.position.x = WIDTH / 2 + apart; } };
}

const COATS = [[190, 105, 125], [80, 105, 140]] as const, PURPLE = [[128, 74, 170], [128, 74, 170]] as const;
/** From the gap's middle to its edges, and with the cloths held apart. */
const GAP = .027, PARTED = .55;

export interface Covers {
  group: THREE.Group;
  /** `on` 0…1: how far the cloths have closed (a bed's boards are there or not). `shut`: the gap is slammed. */
  show(nook: Nook | undefined, on: number, dim: number, shut?: boolean): void;
  prepare(): void;
}

export function createCovers(): Covers {
  const group = new THREE.Group(), coats = gapOf(...COATS), purple = gapOf(...PURPLE), roof = new THREE.Group();
  group.name = 'hiding-covers';
  const slats = canvas(512, 512, (c) => {
    c.fillStyle = '#0a0705';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6; i++) {
      const y = i * 86 + 10, g = c.createLinearGradient(0, y, 0, y + 58);
      g.addColorStop(0, '#2b2018');
      g.addColorStop(1, '#5a4330');
      c.fillStyle = g;
      c.fillRect(0, y, 512, 58);
    }
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, 'rgba(0,0,0,.9)');
    g.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  });
  const boards = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .8), plain({ map: slats, side: THREE.DoubleSide }));
  boards.rotation.x = Math.PI / 2;
  boards.position.set(0, .235, -.35);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(2.4, .1, .025), plain({ color: '#0c0907' }));
  edge.position.set(0, .24, .05);
  roof.add(boards, edge);
  group.add(coats.group, purple.group, roof);
  const materials = group.children.flatMap((g) => g.children).map((m) => (m as THREE.Mesh).material as THREE.MeshBasicMaterial), own = materials.map((m) => m.color.clone());
  return {
    group,
    show(nook, on, dim, shut = false) {
      const drape = nook?.kind !== 'cloth' ? undefined : nook.id === 'redCurtain' ? purple : coats;
      coats.group.visible = drape === coats && on > 0;
      purple.group.visible = drape === purple && on > 0;
      roof.visible = nook?.kind === 'under' && on > 0;
      if (!nook || !on) return;
      materials.forEach((m, i) => m.color.copy(own[i]).multiplyScalar(dim));
      const at = drape?.group ?? roof, out = nook.kind === 'under' ? nook.out + .14 : nook.out + nook.gap;
      at.position.set(nook.x + nook.side * Math.cos(nook.turn) + out * Math.sin(nook.turn), drape ? 1.15 : 0, nook.z - nook.side * Math.sin(nook.turn) + out * Math.cos(nook.turn));
      at.rotation.y = nook.turn;
      drape?.part(shut ? 0 : PARTED + (GAP - PARTED) * on);
    },
    prepare() { group.traverse((o) => { o.visible = true; }); },
  };
}
