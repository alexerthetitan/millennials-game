// M-173: the TV party. The caller keeps only the last death of each guest.
import * as THREE from 'three';
import type { Character } from '../constants.ts';

export type Injury = 'head' | 'leg' | 'arm' | 'eye';
export const INJURY = {
  bookcase: 'head', balcony: 'leg', stairs: 'arm', roachman: 'eye', // 6–9
  rail: 'leg', fridge: 'arm', ankle: 'leg', // 10–12
  bath2: 'head', hammer: 'arm', struggle: 'eye',
} as const satisfies Record<string, Injury>;
export type Death = keyof typeof INJURY;

// Measurements of the TV meshes in bone space, in mm. +Y runs down a limb.
// The three sections span the calf or forearm, including the clothes at full bend.
type Section = [x: number, z: number, across: number, deep: number];
interface Fit {
  arm: [Section, Section, Section];
  leg: [Section, Section, Section];
  // Bottom, top, centre, depth scale, then radii every 30 degrees from the forehead.
  head: [number, number, number, number, number[], number[]];
  // Centre on the closed lid, half width and half height.
  eye: [number, number, number, number, number];
}
const FIT: Record<Character, Fit> = {
  alex: {
    arm: [[-4, 0, 51, 56], [-7, -4, 49, 51], [-3, -2, 43, 41]],
    leg: [[3, 8, 84, 105], [3, 13, 89, 92], [-2, 12, 86, 85]],
    head: [95, 143, 26, 1.27, [94, 93, 86, 87, 94, 94, 92, 97, 98, 93, 89, 95], [80, 81, 78, 82, 90, 91, 82, 92, 95, 87, 80, 81]],
    eye: [33, 64, 123, 28, 21],
  },
  rada: {
    arm: [[-3, 0, 54, 57], [-4, -4, 50, 50], [-3, 0, 45, 44]],
    leg: [[12, 16, 70, 76], [10, 21, 66, 69], [7, 16, 53, 57]],
    head: [94, 125, 39, 1.24, [110, 110, 105, 107, 108, 108, 112, 111, 110, 107, 103, 106], [110, 110, 104, 109, 114, 115, 116, 117, 116, 112, 104, 105]],
    eye: [34, 77, 158, 27, 21],
  },
  marica: {
    arm: [[-2, -6, 74, 82], [-3, -6, 78, 77], [0, -2, 74, 72]],
    leg: [[7, 15, 85, 104], [6, 28, 85, 89], [2, 21, 86, 87]],
    head: [90, 143, 39, 1.26, [105, 104, 94, 91, 100, 101, 97, 105, 107, 98, 97, 106], [87, 87, 86, 89, 96, 97, 90, 100, 104, 97, 90, 89]],
    eye: [34, 55, 150, 31, 24],
  },
  klax: {
    arm: [[2, -5, 50, 54], [0, -5, 45, 45], [-5, 0, 41, 41]],
    leg: [[-5, -3, 88, 91], [3, 2, 90, 95], [4, 8, 96, 100]],
    head: [86, 131, 18, 1.3, [94, 91, 83, 79, 87, 88, 87, 95, 99, 93, 90, 95], [78, 76, 76, 77, 85, 86, 78, 91, 96, 91, 84, 82]],
    eye: [29, 56, 116, 26, 20],
  },
};

const { lerp } = THREE.MathUtils;
type Point = [number, number, number];
function surface(cols: number, rows: number, point: (u: number, v: number) => Point) {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, v = j / rows, a = j * (cols + 1) + i, b = a + cols + 1;
    pos.push(...point(u, v));
    uv.push(u, v);
    if (i < cols && j < rows) index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.scale(.001, .001, .001);
  geo.computeVertexNormals();
  return geo;
}

// Turn the ends in over the clothing. The last ring is hidden inside the limb.
function wrap(head: boolean, ring: (a: number, t: number, inset: number) => Point) {
  const rim = head ? .07 : .025;
  const edge = [[rim, .31], [0, .055], [rim, 0], [.12, 0], [.25, 0], [.38, 0], [.5, 0]];
  return surface(head ? 36 : 24, 12, (u, v) => {
    const [t, inset] = edge[Math.round(12 * Math.min(v, 1 - v))];
    return ring((u - .5) * 2 * Math.PI, v > .5 ? 1 - t : t, inset);
  });
}

function headband(who: Character) {
  const [low, high, z, depth, bottom, top] = FIT[who].head;
  return wrap(true, (a, t, inset) => {
    const at = (a * 6 / Math.PI + 12) % 12, i = Math.floor(at);
    const radius = (r: number[]) => lerp(r[i], r[(i + 1) % 12], at - i);
    const r = lerp(radius(bottom), radius(top), t) * (1 - inset);
    // Slip under the peak of Rada's cap. A slight slant on the others.
    const tilt = who === 'rada' ? -19 * Math.sin(a) ** 2 : 5 * Math.sin(a);
    return [r * Math.sin(a), lerp(low, high, t) + tilt, z + depth * r * Math.cos(a)];
  });
}

function plaster(who: Character, kind: 'arm' | 'leg', length: number) {
  const sections = FIT[who][kind];
  // End above the moving cuff of the shoe or the bend of the wrist.
  const end = kind === 'arm' ? .96 : who === 'klax' ? .79 : who === 'rada' ? .82 : .86;
  return wrap(false, (a, t, inset) => {
    if (kind === 'leg') a += Math.PI; // Keep the seam behind the calf.
    const i = t < .5 ? 0 : 1;
    const value = (k: number) => lerp(sections[i][k], sections[i + 1][k], t * 2 - i);
    const r = 1 - inset;
    return [value(0) + r * value(2) * Math.sin(a), length * lerp(.16, end, t), value(1) + r * value(3) * Math.cos(a)];
  });
}

// Depth relative to the shut lid, from cheek to brow. The pad follows the hollow
// beside the nose and rises a few mm in two soft rolls either side of the crease.
const LID = [
  [29, 14, 4, 0, -3, -4, -7, -12, -20],
  [23, 6, -2, -3, -4, -5, -8, -14, -23],
  [16, -1, -4, -1, 0, 0, -4, -11, -22],
  [14, 11, 9, 6, 4, 2, -2, -9, -24],
  [13, 12, 10, 7, 4, 0, -5, -14, -30],
];
function swelling(who: Character) {
  const [x, y, z, w, h] = FIT[who].eye;
  return surface(16, 12, (u, v) => {
    const i = Math.min(7, Math.floor(8 * u)), j = Math.min(3, Math.floor(4 * v));
    const at = (row: number[]) => lerp(row[i], row[i + 1], 8 * u - i);
    const depth = lerp(at(LID[j]), at(LID[j + 1]), 4 * v - j);
    const a = u * 2 - 1, b = v * 2 - 1, fold = b + .09 - .28 * a * a;
    const puff = Math.max(0, 1 - a * a - b * b) * (6 - 3 * Math.exp(-60 * fold * fold));
    return [x + a * w, y + b * h, z + depth + 1.5 + puff];
  });
}

function picture(kind: Injury) {
  // Geometry and lifecycle tests also run in Node without a DOM.
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'), eye = kind === 'eye', head = kind === 'head';
  const w = canvas.width = eye ? 128 : head ? 512 : 256, h = canvas.height = head ? 64 : 128;
  const c = canvas.getContext('2d')!;
  if (eye) {
    c.translate(64, 64);
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 63);
    shade.addColorStop(0, '#241634e8');
    shade.addColorStop(.4, '#41215bde');
    shade.addColorStop(.67, '#70438fb5');
    shade.addColorStop(1, '#93569600');
    c.fillStyle = shade; c.fillRect(-64, -64, 128, 128);
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(-37, 0); c.quadraticCurveTo(0, 12, 37, 0);
    c.strokeStyle = '#21152c'; c.lineWidth = 6; c.stroke();
  } else {
    c.fillStyle = '#faf9f3'; c.fillRect(0, 0, w, h);
    // Fine cotton weave, overlapping turns and a folded edge.
    c.fillStyle = '#999ead22';
    for (let x = 0; x < w; x += 3) c.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    for (let y = -24; y < h + 24; y += 24) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 24);
      c.strokeStyle = '#b8bec888'; c.lineWidth = 2; c.stroke();
      c.translate(0, 2); c.strokeStyle = 'white'; c.stroke(); c.translate(0, -2);
    }
    for (const y of [0, h - 10]) {
      c.fillStyle = '#c9cdd4'; c.fillRect(0, y, w, 10);
      c.fillStyle = '#fffefa'; c.fillRect(0, y + 1, w, 8);
    }
    if (head) {
      // Two strips of tape holding down the loose end.
      c.translate(w * .59, h / 2); c.rotate(.28);
      for (const x of [-10, 4]) {
        c.fillStyle = '#b9b4a9'; c.fillRect(x, -19, 9, 40);
        c.fillStyle = '#f2e7cd'; c.fillRect(x, -20, 8, 39);
      }
    } else {
      // A friend's quick smiley in blue ink, on the outside of the plaster.
      c.translate(kind === 'leg' ? 102 : 154, 60);
      c.rotate(Math.PI + (kind === 'leg' ? .22 : -.3));
      c.strokeStyle = '#426594'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.ellipse(0, 0, 15, 19, .17, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, 9, .35, 2.7); c.stroke();
      for (const x of [-5, 4]) { c.beginPath(); c.moveTo(x, -7); c.lineTo(x, -4); c.stroke(); }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const SHUT = { blink_L: 1 } as const, OPEN = {} as const;
export function createBandages(model: THREE.Object3D, who: Character) {
  const bone = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error('Bandages: missing ' + name + ' on ' + who);
    return found;
  };
  const head = bone('Head'), arm = bone('LeftLowerArm'), leg = bone('LeftLowerLeg');
  const wrist = bone('LeftHand').position.length() * 1000, ankle = bone('LeftFoot').position.length() * 1000;
  let active: Injury | undefined, mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  function show(next: Injury | undefined) {
    if (next === active) return;
    if (mesh) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh = undefined;
    }
    active = next;
    if (!next) return;
    const eye = next === 'eye';
    const geometry = eye ? swelling(who) : next === 'head' ? headband(who) : plaster(who, next, next === 'arm' ? wrist : ankle);
    mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      map: picture(next), roughness: .92, transparent: eye, depthWrite: !eye,
    }));
    mesh.name = 'Bandage_' + next;
    (next === 'arm' ? arm : next === 'leg' ? leg : head).add(mesh);
  }
  return {
    show,
    /** Pass as Body.feel's over on every frame, after any other expression. */
    get over(): Readonly<Record<string, number>> { return active === 'eye' ? SHUT : OPEN; },
    dispose() { show(undefined); },
  };
}
