// M-037: what the win scene has besides the flat and the people: the bill, the flying €, the tears, the confetti, the
// Zzz and the empty bottles. Everything is built once and only moved and shown.
import * as THREE from 'three';
import { COLORS } from '../../shared/constants.ts';
import { ro, win } from '../../shared/strings.ro.ts';

/** A fixed pseudo-random number 0..1 per thing and use: the same picture on every win. */
export function rnd(i: number, k = 0) {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawn(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The gas bill, an A4 sheet. */
function drawBill(c: CanvasRenderingContext2D) {
  const text = (s: string, x: number, y: number, size: number, weight = 400) => {
    c.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
    c.fillText(s, x, y);
  };
  c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, 840, 1188);
  c.fillStyle = '#e8b400'; c.fillRect(0, 0, 840, 190);
  c.fillStyle = '#1b1b1b';
  text(ro.bill, 50, 118, 104, 900);
  text(win.bill.gas, 54, 168, 38);
  text(win.bill.client, 54, 262, 36);
  text(win.bill.temperature, 54, 312, 36);
  c.fillRect(54, 350, 732, 4);
  win.bill.rows.forEach(([what, price], i) => {
    text(what, 54, 430 + i * 70, 44);
    c.textAlign = 'right';
    text(price, 786, 430 + i * 70, 44);
    c.textAlign = 'left';
  });
  c.fillRect(54, 690, 732, 4);
  text(win.bill.total, 54, 780, 50, 700);
  c.fillStyle = '#c8141e'; text(ro.amount, 46, 970, 190, 900);
  c.fillStyle = '#1b1b1b'; text(win.bill.due, 54, 1060, 34);
  for (let x = 54; x < 786; x += 7 + (x * 7 % 9)) c.fillRect(x, 1090, 3 + (x % 4), 64);
}
function glyph(sign: string, colour: string, edge: string, italic: boolean) {
  return drawn(128, 128, (c) => {
    c.font = `${italic ? 'italic ' : ''}900 ${italic ? 110 : 116}px Arial, Helvetica, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 12;
    c.strokeStyle = edge; c.strokeText(sign, 64, 68);
    c.fillStyle = colour; c.fillText(sign, 64, 68);
  });
}

/** x, z, turn, lying on its side. The last numbers: out of Adiță's way once everybody leaves (M-045). */
const BOTTLES = [[8.62, 2.78, 0, false], [8.7, 3.02, .6, true], [10.62, 2.92, 2.4, true, 7.72, 2.5], [10.9, 3.3, 0, false, 7.6, 2.2],
  [9.0, 3.95, 1.2, true]] as const;

export type SceneProps = ReturnType<typeof createProps>;
export function createProps() {
  const root = new THREE.Group();
  const basic = (colour: THREE.ColorRepresentation, more: THREE.MeshBasicMaterialParameters = {}) =>
    new THREE.MeshBasicMaterial({ color: colour, fog: false, ...more });

  const sheet = new THREE.PlaneGeometry(.24, .34);
  const bill = new THREE.Mesh(sheet, basic('#d8d4cc', { map: drawn(840, 1188, drawBill) }));
  bill.castShadow = true;
  const back = new THREE.Mesh(sheet, basic('#b9b5aa'));
  back.rotation.y = Math.PI;
  back.position.z = -.001;
  bill.add(back);
  root.add(bill);

  const sprites = (count: number, map: THREE.Texture) => Array.from({ length: count }, () => {
    // Its own material each: they fade and turn on their own.
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
    root.add(sprite);
    return sprite;
  });
  const euros = sprites(34, glyph(ro.euro, '#ffd21f', '#4a3200', false));
  const zs = sprites(4, glyph('Z', '#ffffff', '#10141c', true));

  const drop = new THREE.SphereGeometry(.011, 8, 6), water = basic('#9fdcff');
  const tears = Array.from({ length: 36 }, () => new THREE.Mesh(drop, water));
  const strip = new THREE.PlaneGeometry(.03, .045);
  const papers = Object.values(COLORS).map((colour) => basic(colour, { side: THREE.DoubleSide }));
  const confetti = Array.from({ length: 130 }, (_, i) => new THREE.Mesh(strip, papers[i % papers.length]));
  root.add(...tears, ...confetti);

  const glass = new THREE.MeshStandardMaterial({ color: '#2f7a35', roughness: .15, envMapIntensity: 1.5 });
  const label = new THREE.MeshStandardMaterial({ color: '#f1ead6', roughness: .8 });
  const profile = [[0, 0], [.034, 0], [.034, .15], [.014, .2], [.013, .255], [0, .255]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.LatheGeometry(profile, 20), band = new THREE.CylinderGeometry(.0348, .0348, .07, 20, 1, true);
  const bottles = BOTTLES.map(([x, z, turn, lying]) => {
    const bottle = new THREE.Group();
    const g = new THREE.Mesh(body, glass), l = new THREE.Mesh(band, label);
    g.castShadow = true;
    l.position.y = .085;
    bottle.add(g, l);
    bottle.position.set(x, lying ? .055 : .02, z);
    bottle.rotation.set(lying ? Math.PI / 2 : 0, lying ? turn : 0, lying ? turn : 0, 'YXZ');
    root.add(bottle);
    return bottle;
  });
  const loose = [...euros, ...zs, ...tears, ...confetti];
  return {
    root, bill, euros, zs, tears, confetti,
    /** Everything that flies away again, out of the picture: each frame shows what it needs. */
    clear() { for (const o of loose) o.visible = false; },
    /** The bottles where the party left them, or two of them out of Adiță's way. */
    aside(on: boolean) {
      BOTTLES.forEach(([x, z, , , x2 = x, z2 = z], i) => { bottles[i].position.x = on ? x2 : x; bottles[i].position.z = on ? z2 : z; });
    },
    dispose() {
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
        o.geometry.dispose();
        (o.material as THREE.MeshBasicMaterial).map?.dispose();
        o.material.dispose();
      });
    },
  };
}
