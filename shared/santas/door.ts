// M-127: the building's door, on the half-landing under floor 0, and the wall over the cellar's steps beside it. The look is the
// film's: a green metal door with panes, the blocks across the street behind them. M-192: until the film the Santas stand behind the glass and play,
// dark before the street lamp (waiting.ts); after it nobody does.
import * as THREE from 'three';
import { LANDING, WALL_HEIGHT, WELL } from '../level/apartment.ts';
import { solid } from '../lowpoly.ts';
import { STREET } from './story.ts';
import { createWaiting } from './waiting.ts';

type Ctx = CanvasRenderingContext2D;
interface Kit {
  put(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, ry?: number): THREE.Mesh;
  paint(options: THREE.MeshBasicMaterialParameters, by?: { value: number }): THREE.Material;
  picture(w: number, h: number, draw: (c: Ctx) => void): THREE.Texture;
  /** The stairs' own wall, and how wide its picture is (m). */
  wall: { look: THREE.Material; wide: number };
}

function night(c: Ctx) {
  c.fillStyle = '#0a1226'; c.fillRect(0, 0, 256, 448);
  c.fillStyle = '#070b16'; c.fillRect(20, 24, 216, 246);
  for (let row = 0; row < 7; row++) for (let i = 0; i < 6; i++) {
    const lit = (row * 7 + i * 5) % 11 === 0;
    c.fillStyle = lit ? (i % 2 ? '#c98f4a' : '#b9a06a') : '#0e1830';
    c.fillRect(34 + i * 33, 38 + row * 32, 17, 19);
  }
  c.fillStyle = '#5d6c88'; c.fillRect(0, 270, 256, 178);
  c.fillStyle = 'rgba(20,30,52,.45)'; c.fillRect(0, 270, 256, 26);
  // M-192: a street lamp, low behind the glass, and its light on the snow.
  const lamp = c.createRadialGradient(140, 150, 4, 140, 170, 190);
  lamp.addColorStop(0, 'rgba(255,214,150,.95)'); lamp.addColorStop(.2, 'rgba(236,170,96,.62)'); lamp.addColorStop(.6, 'rgba(150,104,70,.34)'); lamp.addColorStop(1, 'rgba(60,50,60,0)');
  c.fillStyle = lamp; c.fillRect(0, 0, 256, 448);
  c.fillStyle = 'rgba(214,226,244,.7)';
  for (let i = 0; i < 46; i++) c.fillRect(i * 83 % 256, i * 137 % 300, 2, 2);
}

export function createStreet({ put, paint, picture, wall }: Kit) {
  const group = new THREE.Group(), { x, y, z, w, h } = STREET, green = '#2f4038', dark = '#26342e';
  // `side` along the wall, from the door's middle; `out` from the wall.
  const bar = (side: number, up: number, wide: number, high: number, out = .03, deep = .06, color = green) => ({ at: [x - out, y + up, z + side] as [number, number, number], size: [deep, high, wide] as [number, number, number], color });
  const side = .3, split = -w / 2 + side, leaf = w / 2 - .06;
  /** The street has its own light: the stairs' lamp goes out, this does not. */
  const outside = { value: 1 };
  const pane = new THREE.PlaneGeometry(w - .06, h - .04);
  put(group, pane, paint({ map: picture(256, 448, night), side: THREE.FrontSide }, outside), x - .012, y + h / 2, z, -Math.PI / 2);
  put(group, solid([
    bar(-w / 2 + .03, h / 2, .06, h), bar(w / 2 - .03, h / 2, .06, h), bar(0, h - .03, w, .06), bar(split, h / 2, .06, h),
    // The narrow pane's foot; the leaf: its frame, the foot and the rail across.
    bar(-w / 2 + side / 2, .1, side, .2),
    bar(split + .08, h / 2, .1, h - .1, .045, .05, dark), bar(leaf - .04, h / 2, .1, h - .1, .045, .05, dark), bar((split + leaf) / 2, h - .11, leaf - split, .1, .045, .05, dark),
    bar((split + leaf) / 2, .16, leaf - split, .32, .045, .05, dark), bar((split + leaf) / 2, .98, leaf - split, .09, .045, .05, dark),
    // The handle.
    bar(split + .08, 1.12, .03, .34, .1, .03, '#b9b4a4'), bar(split + .08, .98, .03, .03, .085, .04, '#b9b4a4'), bar(split + .08, 1.26, .03, .03, .085, .04, '#b9b4a4'),
  ]), paint({ vertexColors: true, side: THREE.FrontSide }), 0, 0, 0);
  const waiting = createWaiting((options) => paint(options, outside), put);
  group.add(waiting.group);
  // M-192: the cellar's steps are behind a wall, painted like the others.
  const x1 = WELL.x + WELL.run, deep = LANDING.d / 2, wide = deep / wall.wide, shut = new THREE.BufferGeometry(), at: number[] = [], uvs: number[] = [];
  for (const [low, high, v0, v1] of [[0, WALL_HEIGHT, .01, .99], [WALL_HEIGHT, 2 * WELL.rise - .2, .9, .99]]) {
    // Towards the door, its end by the railing, and towards the steps.
    for (const [xa, za, xb, zb, u] of [[x1, WELL.middle, x1, LANDING.z, wide], [x1 - .08, WELL.middle, x1, WELL.middle, .06], [x1 - .08, LANDING.z, x1 - .08, WELL.middle, wide]]) {
      const corners = [[xa, y + low, za, 0, v0], [xb, y + low, zb, u, v0], [xb, y + high, zb, u, v1], [xa, y + high, za, 0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { at.push(...corners[k].slice(0, 3)); uvs.push(...corners[k].slice(3)); }
    }
  }
  shut.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shut.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shut.computeVertexNormals();
  put(group, shut, wall.look, 0, 0, 0);
  return { group, waiting, /** For the USE outline. */ shape: new THREE.BoxGeometry(.05, h, w).translate(x - .04, y + h / 2, z) };
}
