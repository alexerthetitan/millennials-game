// The gas bill as a letter out of its envelope: an A4 sheet that was folded in three. Its two folds stay in it, its ends
// curl, and it hangs by the hands that hold it. The shape follows from the picture's own numbers, like every pose here.
import * as THREE from 'three';
import { ro, win } from '../../shared/strings.ro.ts';

export const WIDTH = .24, HEIGHT = .34;
/** The folds: where, how far they reach to each side, and how much a flap leans to the print when nothing pulls at it. */
const FOLD = HEIGHT / 6, SOFT = .004, LEAN = .42;
const ACROSS = 14, STEPS = 1e-3;
/** Rows of the sheet: close together at the folds. */
const ROWS = [-1, -.9, -.78, -.66, -.54, -.44, -.385, -.36, -.345, -1 / 3, -.32, -.305, -.28, -.2, -.1, 0,
  .1, .2, .28, .305, .32, 1 / 3, .345, .36, .385, .44, .54, .66, .78, .9, 1].map((k) => k * HEIGHT / 2);

/** What the hands hold it by: its left edge, its right one (looking at the print). */
export interface Held { left?: number; right?: number }
/** Margins wide enough for two thumbs. */
const LEFT = 88, RIGHT = 752;

export function drawBill(c: CanvasRenderingContext2D) {
  const text = (s: string, x: number, y: number, size: number, weight = 400) => {
    c.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
    c.fillText(s, x, y);
  };
  c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, 840, 1188);
  c.fillStyle = '#e8b400'; c.fillRect(0, 0, 840, 190);
  c.fillStyle = '#1b1b1b';
  text(ro.bill, LEFT - 4, 118, 104, 900);
  text(win.bill.gas, LEFT, 168, 38);
  text(win.bill.client, LEFT, 262, 36);
  text(win.bill.temperature, LEFT, 312, 36);
  c.fillRect(LEFT, 350, RIGHT - LEFT, 4);
  win.bill.rows.forEach(([what, price], i) => {
    text(what, LEFT, 430 + i * 70, 44);
    c.textAlign = 'right';
    text(price, RIGHT, 430 + i * 70, 44);
    c.textAlign = 'left';
  });
  c.fillRect(LEFT, 690, RIGHT - LEFT, 4);
  text(win.bill.total, LEFT, 768, 50, 700);
  c.fillStyle = '#c8141e'; text(ro.amount, LEFT - 8, 970, 190, 900);
  c.fillStyle = '#1b1b1b'; text(win.bill.due, LEFT, 1060, 34);
  for (let x = LEFT; x < RIGHT; x += 7 + (x * 7 % 9)) c.fillRect(x, 1090, 3 + (x % 4), 64);
}
/** The fold's own line: worn paper with a thin shadow. `y` in pixels of the picture. */
function crease(c: CanvasRenderingContext2D, y: number, width: number, size: number) {
  const shade = c.createLinearGradient(0, y - 16 * size, 0, y + 16 * size);
  shade.addColorStop(0, 'rgba(60,50,35,0)'); shade.addColorStop(.46, 'rgba(60,50,35,.34)');
  shade.addColorStop(.54, 'rgba(60,50,35,.16)'); shade.addColorStop(1, 'rgba(60,50,35,0)');
  c.fillStyle = shade; c.fillRect(0, y - 16 * size, width, 32 * size);
  c.fillStyle = 'rgba(255,255,250,.55)'; c.fillRect(0, y - size, width, 2 * size);
}
export function drawFront(c: CanvasRenderingContext2D) {
  drawBill(c);
  for (const y of [396, 792]) crease(c, y, 840, 1);
}
/** The other side: blank, the print shows through a little (its picture is seen from behind, so mirrored). */
export function drawBack(c: CanvasRenderingContext2D) {
  c.save();
  c.scale(.5, .5);
  drawBill(c);
  c.restore();
  c.fillStyle = 'rgba(250,248,240,.93)'; c.fillRect(0, 0, 420, 594);
  for (const y of [198, 396]) crease(c, y, 420, .5);
}

export function createBill(front: THREE.Texture, back: THREE.Texture) {
  const sheet = new THREE.PlaneGeometry(WIDTH, HEIGHT, ACROSS, ROWS.length - 1);
  const at = sheet.attributes.position as THREE.BufferAttribute, uv = sheet.attributes.uv as THREE.BufferAttribute, normal = sheet.attributes.normal as THREE.BufferAttribute;
  const flat = Array.from({ length: at.count }, (_, i) => {
    const x = at.getX(i), y = ROWS[ROWS.length - 1 - Math.floor(i / (ACROSS + 1))];
    uv.setY(i, y / HEIGHT + .5);
    return [x, y] as const;
  });
  sheet.setAttribute('color', new THREE.BufferAttribute(new Float32Array(at.count * 3), 3));
  const colour = sheet.attributes.color as THREE.BufferAttribute;
  const paper = (map: THREE.Texture, side: THREE.Side) => new THREE.MeshBasicMaterial({ map, side, vertexColors: true, fog: false });
  const bill = new THREE.Mesh(sheet, paper(front, THREE.FrontSide));
  bill.castShadow = true;
  const behind = new THREE.Mesh(sheet, paper(back, THREE.BackSide));
  bill.add(behind);

  const down = new THREE.Vector3(), light = new THREE.Vector3(), n = new THREE.Vector3(), turn = new THREE.Quaternion();
  const height = new Map<number, readonly [number, number]>();
  /** Bends it to how it lies now (its own turn, in the world). `held`: by which edges, at what height of the sheet.
   *  `lean` 0..1: how much of its folds is left, `stir`: moving air or a shaking hand, about -1..1, `hang`: how far its free side
   *  has come down from the one hand. */
  function bend(held: Held, lean = 1, stir = 0, hang = 1) {
    turn.copy(bill.quaternion).invert();
    down.set(0, -1, 0).applyQuaternion(turn);
    light.set(.25, 1, .35).normalize().applyQuaternion(turn);
    const { left, right } = held, both = left !== undefined && right !== undefined, one = !both && (left ?? right) !== undefined;
    // A flap leans to the print by itself, its weight pulls it down, a stir moves it.
    const flap = (up: boolean) => LEAN * lean + down.z * .22 + stir * (up ? .05 : -.07);
    const tilt = (s: number) => {
      const far = Math.abs(s), k = THREE.MathUtils.smoothstep(far, FOLD - SOFT, FOLD + SOFT);
      // The ends curl back a little; the middle is not quite flat either.
      const curl = .16 * lean * THREE.MathUtils.smoothstep(far, FOLD + .03, HEIGHT / 2);
      return k * flap(s > 0) - curl;
    };
    // Along the sheet: every row's height and depth, summed up from the middle.
    height.clear();
    height.set(0, [0, 0]);
    for (const side of [1, -1]) {
      let y = 0, z = 0, s = 0;
      for (const row of ROWS.filter((r) => r * side > 0).sort((a, b) => (a - b) * side)) {
        const steps = Math.ceil((row * side - s) / STEPS), step = (row * side - s) / steps;
        for (let i = 0; i < steps; i++) { const a = tilt(side * (s + step / 2)); y += Math.cos(a) * step; z += Math.sin(a) * step; s += step; }
        height.set(row, [y * side, z]);
      }
    }
    flat.forEach(([x, y0], i) => {
      const [y, z] = height.get(y0)!;
      // Between two hands it bows away from the reader; from one hand its free side hangs.
      const bow = both ? (-.0055 + down.z * .003 + stir * .0015) * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0, .078)) : 0;
      const from = Math.max(0, one ? (left !== undefined ? x + WIDTH / 2 : WIDTH / 2 - x) - .06 : 0);
      const free = one ? (down.z * .9 - .55 + stir * .25) * from * from * hang : 0;
      at.setXYZ(i, x, y, z + bow + free);
    });
    at.needsUpdate = true;
    sheet.computeVertexNormals();
    for (let i = 0; i < at.count; i++) {
      // Soft light from above, the same paper on both sides.
      const facing = n.fromBufferAttribute(normal, i).dot(light), shade = Math.min(1, .7 + .32 * facing);
      colour.setXYZ(i, shade, shade * .985, shade * .95);
    }
    colour.needsUpdate = true;
  }
  bend({});
  return { bill, bend };
}
