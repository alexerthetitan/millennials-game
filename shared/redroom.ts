// What is behind the red door (gameplay v2 §7): a copy of Sebi's room RED.dx metres east of the flat, with five
// things wrong in it, knee-high red fog and the thermostat in a block of ice on the dresser. The copy reuses the
// real room's meshes and materials (no new textures to download); the differences are small overlays drawn here.
// M-043: ten objects have a wrong version, all built at load; a round's draw only shows and hides them.
import { createWreck } from './wreck.ts';
import { ANVIL, FINALE, flying } from './finale.ts';
import * as THREE from 'three';
import { eyesKit } from './level/eyes.ts';
import { HZ, REDROOM } from './constants.ts';
import { BALCONY, RED, fromRed, mountPoint, mounts, type RoomId } from './level/apartment.ts';
import { dimOwnLight, ownLightKey, torchPatch, type ApartmentModel } from './level/model.ts';
import { eyesNight } from './level/look.ts';
import { hinges } from './level/swing.ts';
import { clues, redPoints, redSpots } from './level/red.ts';
import { TOP } from './level/stairs.ts';
import type { RedState, Snapshot } from './protocol.ts';

export function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** M-041: the wrong scrolls, left to right: a smiley painted in blood. TV and phone pictures. */
const SMILEYS = [
  [new URL('./redroom/smiley_scroll_1.jpg', import.meta.url).href, new URL('./redroom/smiley_scroll_1_phone.jpg', import.meta.url).href],
  [new URL('./redroom/smiley_scroll_2.jpg', import.meta.url).href, new URL('./redroom/smiley_scroll_2_phone.jpg', import.meta.url).href],
  [new URL('./redroom/smiley_scroll_3.jpg', import.meta.url).href, new URL('./redroom/smiley_scroll_3_phone.jpg', import.meta.url).href],
];

/** A scroll with Sebi's face: the stairwell's portrait, and here a scroll whose picture did not load. */
export function face(c: CanvasRenderingContext2D) {
  c.fillStyle = '#d9cfb4';
  c.fillRect(0, 0, 128, 288);
  c.fillStyle = '#5a1712';
  c.fillRect(0, 0, 128, 14);
  c.fillRect(0, 274, 128, 14);
  c.fillStyle = '#e8dccb';
  c.beginPath();
  c.ellipse(64, 138, 40, 54, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#17120f';
  c.beginPath();
  c.ellipse(64, 96, 43, 26, 0, Math.PI, 0);
  c.fill();
  for (const x of [46, 82]) {
    c.beginPath();
    c.ellipse(x, 130, 8, 11, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#17120f';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(64, 150, 26, .15 * Math.PI, .85 * Math.PI);
  c.stroke();
}

/** Black letters on the wall; the wrong ones end in a red LEAVE. */
const sign = (wrong: boolean) => (c: CanvasRenderingContext2D) => {
  c.textAlign = 'center';
  c.font = '700 54px Georgia, serif';
  c.fillStyle = '#15100d';
  c.fillText('LIVE', 128, 58);
  c.fillText('LAUGH', 128, 124);
  if (wrong) c.fillStyle = '#d0202a';
  c.fillText(wrong ? 'LEAVE' : 'LOVE', 128, 190);
};

/** An old photo of four friends, every face scratched out. */
function photo(c: CanvasRenderingContext2D) {
  c.fillStyle = '#c9b48c';
  c.fillRect(0, 0, 160, 220);
  c.fillStyle = '#a98f63';
  c.fillRect(0, 150, 160, 70);
  const people = [[46, 78, 21], [112, 70, 22], [38, 150, 23], [114, 148, 23]];
  for (const [x, y, r] of people) {
    c.fillStyle = '#33261b';
    c.beginPath();
    c.ellipse(x, y + r * 2.3, r * 1.45, r * 1.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e2cda6';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  // Scratches: the same strokes every time (no random: the picture must not change between screens).
  c.lineCap = 'round';
  for (const [x, y, r] of people) {
    for (let k = 0; k < 13; k++) {
      const a = k * 2.399 + x, b = a + 2.6 + .5 * Math.sin(k * 5);
      c.strokeStyle = k % 4 === 3 ? '#f7f1e4' : k % 4 === 1 ? '#8f1118' : '#120c08';
      c.lineWidth = k % 3 ? 4 : 6;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.2);
      c.lineTo(x + Math.cos(b) * r * 1.25, y + Math.sin(b) * r * 1.2);
      c.stroke();
    }
  }
}

/** Pale hand prints on cold glass, some dragged down. */
function hands(c: CanvasRenderingContext2D) {
  const hand = (x: number, y: number, size: number, turn: number, flip: number, drag: number) => {
    c.save();
    c.translate(x, y);
    if (drag) {
      // Fades out downwards, a strip at a time.
      for (let k = 0; k < 24; k++) {
        c.fillStyle = `rgba(226,236,238,${(.6 * (1 - k / 24)).toFixed(3)})`;
        c.fillRect(-size * .42, k * drag / 24, size * .84, drag / 24);
      }
    }
    c.rotate(turn);
    c.scale(flip * size / 100, size / 100);
    c.fillStyle = c.strokeStyle = 'rgba(232,241,243,.94)';
    c.beginPath();
    c.ellipse(0, 14, 40, 44, 0, 0, Math.PI * 2);
    c.fill();
    c.lineCap = 'round';
    for (const [fx, fy, tx, ty, w] of [[-28, -22, -40, -82, 17], [-9, -30, -13, -104, 18], [11, -30, 14, -100, 18], [29, -20, 39, -78, 16], [36, 22, 76, -14, 19]]) {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(fx, fy);
      c.lineTo(tx, ty);
      c.stroke();
    }
    c.restore();
  };
  hand(100, 150, 78, -.2, 1, 0);
  hand(236, 118, 80, .16, -1, 210);
  hand(392, 176, 76, .3, -1, 0);
  hand(170, 330, 74, -.32, 1, 150);
  hand(330, 372, 80, .08, -1, 120);
  hand(450, 400, 66, .5, -1, 0);
}

function clock(c: CanvasRenderingContext2D) {
  c.fillStyle = '#0a0000';
  c.fillRect(0, 0, 128, 56);
  c.fillStyle = '#ff2a1a';
  c.font = '700 44px ui-monospace, Menlo, monospace';
  c.textAlign = 'center';
  c.fillText('23:00', 64, 44, 118);
}

/** The TV in the copy: a camera picture of someone standing in this very room. */
function feed(c: CanvasRenderingContext2D) {
  c.fillStyle = '#0d1512';
  c.fillRect(0, 0, 256, 144);
  c.fillStyle = '#26382f';
  c.fillRect(0, 96, 256, 48);
  c.fillStyle = '#8fb39f';
  c.beginPath();
  c.arc(128, 58, 13, 0, Math.PI * 2);
  c.fill();
  c.fillRect(114, 72, 28, 46);
  c.fillStyle = 'rgba(0,0,0,.25)';
  for (let y = 0; y < 144; y += 4) c.fillRect(0, y, 256, 1);
  c.fillStyle = '#ff3a2a';
  c.beginPath();
  c.arc(18, 18, 6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#cfe3d8';
  c.font = '600 15px ui-monospace, Menlo, monospace';
  c.fillText('REC  CAM ???', 32, 23);
}

/** Lit only by the torch on phones (like the rest of the dark flat); a dim picture of itself on the TV. */
export function prop(options: THREE.MeshBasicMaterialParameters, phone: boolean, glow = .16) {
  const eyes = phone && eyesKit();
  if (eyes) return eyes.plain(options, () => glow * eyesNight('props'));
  const material = new THREE.MeshBasicMaterial(options);
  if (phone) {
    material.onBeforeCompile = (shader) => {
      torchPatch(shader);
      dimOwnLight(shader, { get value() { return glow * eyesNight('props'); } });
    };
    material.customProgramCacheKey = () => ownLightKey();
  } else material.color.multiplyScalar(.55);
  return material;
}

/** The triangles of `root` (world space, its own matrices applied) whose middle lies in `box`, taken out of the meshes
 *  they are in and returned as meshes of their own with the same materials: one object of a room whose meshes may be
 *  merged. The meshes under `root` get a new index; the geometry they shared with the real room is not touched. */
function carve(roots: THREE.Object3D[], box: THREE.Box3, made: THREE.BufferGeometry[]): THREE.Mesh[] {
  const parts: THREE.Mesh[] = [], v = new THREE.Vector3(), middle = new THREE.Vector3(), bounds = new THREE.Box3();
  const meshes: THREE.Mesh[] = [];
  for (const root of roots) root.traverse((node) => { if (node instanceof THREE.Mesh && !Array.isArray(node.material)) meshes.push(node); });
  for (const mesh of meshes) {
    const source = mesh.geometry as THREE.BufferGeometry;
    if (!source.boundingBox) source.computeBoundingBox();
    if (!bounds.copy(source.boundingBox!).applyMatrix4(mesh.matrixWorld).intersectsBox(box)) continue;
    const position = source.getAttribute('position'), index = source.index;
    const inside: number[] = [], rest: number[] = [];
    for (let t = 0, n = index ? index.count : position.count; t < n; t += 3) {
      const ids = [0, 1, 2].map((k) => index ? index.getX(t + k) : t + k);
      middle.set(0, 0, 0);
      for (const i of ids) middle.add(v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
      (box.containsPoint(middle.divideScalar(3)) ? inside : rest).push(...ids);
    }
    if (!inside.length) continue;
    const slots = new Map<number, number>();
    const order = inside.map((i) => { if (!slots.has(i)) slots.set(i, slots.size); return slots.get(i)!; });
    const part = new THREE.BufferGeometry(), normals = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    for (const [name, attribute] of Object.entries(source.attributes)) {
      const size = attribute.itemSize, out = new Float32Array(slots.size * size);
      for (const [from, to] of slots) {
        if (name === 'position' || name === 'normal') {
          v.fromBufferAttribute(attribute, from);
          if (name === 'position') v.applyMatrix4(mesh.matrixWorld); else v.applyMatrix3(normals).normalize();
          out.set([v.x, v.y, v.z], to * 3);
        } else for (let k = 0; k < size; k++) out[to * size + k] = attribute.getComponent(from, k);
      }
      part.setAttribute(name, new THREE.BufferAttribute(out, size));
    }
    part.setIndex(order);
    parts.push(new THREE.Mesh(part, mesh.material));
    made.push(part);
    if (rest.length) {
      const left = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(source.attributes)) left.setAttribute(name, attribute);
      left.setIndex(rest);
      mesh.geometry = left;
      made.push(left);
    } else if (roots.includes(mesh)) roots.splice(roots.indexOf(mesh), 1);
    else mesh.removeFromParent();
  }
  // The boxes are fixed: a piece moved in the F2 editor is not where they look.
  if (roots.length && !parts.length) console.warn('red room: nothing to take out at', box.min.toArray(), box.max.toArray());
  return parts;
}

/** Somebody under the blanket, on the door side of the bed (real-room coordinates): a height field over the duvet and
 *  the pillow. Phones have no lights, so its shading is in the vertex colours. */
function sleeper() {
  // Along the bed: z, half width, height over the duvet.
  const spine = [[.72, .1, .2], [.84, .17, .34], [.98, .17, .36], [1.08, .15, .27], [1.22, .27, .33], [1.45, .25, .27], [1.7, .24, .29],
    [1.95, .19, .2], [2.2, .16, .16], [2.33, .15, .25], [2.42, .11, .2]];
  const X = 3.3, top = .535, nx = 28, nz = 56, from = spine[0][0], to = spine[spine.length - 1][0];
  const at = (x: number, z: number) => {
    const i = Math.max(1, spine.findIndex((s) => s[0] >= z)), a = spine[i - 1], b = spine[i];
    const t = THREE.MathUtils.smoothstep(z, a[0], b[0]), w = a[1] + (b[1] - a[1]) * t, h = a[2] + (b[2] - a[2]) * t;
    // The blanket slopes down to the bed; legs: a valley between them; the end caps fall off over 6 cm; small folds across.
    const side = Math.min(1, Math.abs(x - X) / (w * 1.4)), legs = z > 1.8 ? .3 * Math.exp(-(((x - X) / .035) ** 2)) : 0;
    const cap = Math.min(1, Math.min(z - from, to - z) / .06);
    const fold = .008 * Math.sin(z * 34 + x * 11) + .006 * Math.sin(z * 71 - x * 23);
    return top - .02 + (h + fold) * (1 - side * side) ** 1.7 * (1 - legs) * Math.sqrt(Math.max(0, cap));
  };
  const positions: number[] = [], colours: number[] = [], index: number[] = [], normal = new THREE.Vector3(), light = new THREE.Vector3(.35, .8, .5).normalize();
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = X - .36 + .72 * i / nx, z = from + (to - from) * j / nz, y = at(x, z), e = .012;
      positions.push(x, y, z);
      normal.set(at(x - e, z) - at(x + e, z), 2 * e, at(x, Math.max(from, z - e)) - at(x, Math.min(to, z + e))).normalize();
      const lift = THREE.MathUtils.clamp((y - top) / .16, 0, 1);
      const shade = (.16 + .84 * Math.max(0, normal.dot(light)) ** 1.5) * (.62 + .38 * lift);
      colours.push(shade, shade * .98, shade * .94);
      if (i < nx && j < nz) {
        const k = j * (nx + 1) + i;
        index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  return geometry;
}

/** `small`: the phones' smaller pictures (M-062: a laptop sees by its torch like a phone, with the TV's pictures). */
export function createRedRoom(model: ApartmentModel, phone: boolean, small = phone) {
  const holder = new THREE.Group();
  holder.name = 'red';
  holder.visible = false;
  // Everything below is placed in the real room's coordinates and moved east as one.
  const shift = new THREE.Group();
  shift.position.x = RED.dx;
  holder.add(shift);
  const thermostats = new Set(model.thermostat);
  const copies: THREE.Object3D[] = [];
  for (const node of model.byRoom.get('sebi') ?? []) {
    if (thermostats.has(node as THREE.Mesh)) continue;
    const copy = node.clone(true);
    copy.visible = true;
    // No thermostat on this wall: it is in the ice.
    const gone: THREE.Object3D[] = [];
    copy.traverse((part) => { if (/thermostat/i.test(part.name)) gone.push(part); });
    for (const part of gone) part.removeFromParent();
    copy.updateMatrixWorld(true);
    copies.push(copy);
  }
  // M-043: the objects that change shape when they are wrong come out of the copy as meshes of their own.
  const cut: THREE.BufferGeometry[] = [];
  const take = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    carve(copies, new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)), cut);
  const realClock = take(3.79, .503, .56, 3.95, .66, .73);
  const realPagoda = take(4.63, 1.6615, 1.09, 4.785, 1.84, 1.25);
  // Not from the wall face (x .864) on: one of its triangles would come along. The pot's rim is in the box too: it stays.
  const realLeaves: THREE.Mesh[] = [];
  for (const part of take(.9, .345, 3.5, 1.72, 1.4, 4.44)) {
    part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox!.max.y < .5) shift.add(part);
    else realLeaves.push(part);
  }
  for (const copy of copies) shift.add(copy);
  const leaf = model.leaves.get('sebi')?.clone(true);
  if (leaf) {
    leaf.visible = true;
    shift.add(leaf);
  }
  // M-075: its balcony door stands open, always.
  const balcony = model.leaves.get(BALCONY)?.clone(true), hinge = hinges.get(BALCONY)!;
  if (balcony) {
    const pivot = new THREE.Group();
    pivot.position.set(hinge.x, 0, hinge.z);
    balcony.applyMatrix4(new THREE.Matrix4().makeTranslation(-hinge.x, 0, -hinge.z));
    pivot.rotation.y = Math.PI / 2;
    pivot.add(balcony);
    shift.add(pivot);
  }
  const made: (THREE.Mesh | THREE.LineSegments)[] = [];
  const add = <T extends THREE.Mesh | THREE.LineSegments>(mesh: T, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    shift.add(mesh);
    made.push(mesh);
    return mesh;
  };
  const plane = (w: number, h: number, material: THREE.Material) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);

  // M-043: each object's real and wrong look; update() shows one of the two.
  const looks = new Map<string, { real: THREE.Object3D[]; wrong: THREE.Object3D[] }>();
  const look = (id: string, wrong: THREE.Object3D[], real: THREE.Object3D[] = []) => {
    for (const object of real) if (!object.parent) shift.add(object);
    for (const object of wrong) object.visible = false;
    looks.set(id, { real, wrong });
  };

  // 1. The three scrolls over the bed: a smiley in blood on each (M-041).
  let disposed = false;
  const loading: Promise<void>[] = [];
  look('scrolls', [2.47, 2.89, 3.31].map((x, i) => {
    const scroll = prop({ map: canvas(128, 288, face) }, phone);
    scroll.polygonOffset = true;
    scroll.polygonOffsetFactor = scroll.polygonOffsetUnits = -4;
    if (typeof Image !== 'undefined') loading.push(new Promise((done) => {
      const image = new Image();
      image.onload = () => {
        if (!disposed) {
          const picture = new THREE.Texture(image);
          picture.colorSpace = THREE.SRGBColorSpace;
          picture.needsUpdate = true;
          scroll.map?.dispose();
          scroll.map = picture;
        }
        done();
      };
      image.onerror = () => done();
      image.src = SMILEYS[i][small ? 1 : 0];
    }));
    return add(plane(.36, .79, scroll), x, 1.665, .535);
  }));
  // 2. The bonsai on the shelf is dead: a dry husk over the leaves, bare twigs.
  const husk = prop({ color: '#3a281c' }, phone);
  const crown = add(new THREE.Mesh(new THREE.IcosahedronGeometry(.15, 0), husk), 1.18, 1.95, .71);
  crown.scale.set(1, .95, .7);
  look('bonsai', [crown, ...[[-.1, .16, .7], [.08, .2, -.5], [0, .24, .1]].map(([dx, dy, tilt]) => {
    const twig = add(new THREE.Mesh(new THREE.BoxGeometry(.012, .2, .012), husk), 1.18 + dx, 1.95 + dy, .71);
    twig.rotation.z = tilt;
    return twig;
  })]);
  // 3. His TV shows a camera picture of this room.
  const screen = add(plane(1.16, .7, new THREE.MeshBasicMaterial({ map: canvas(256, 144, feed) })), 2.735, 1.2, 4.595);
  screen.rotation.y = Math.PI;
  look('tv', [screen]);
  // 4. LIVE LAUGH LEAVE, on the wall by the door; LIVE LAUGH LOVE there in the real room and in an ordinary copy.
  const letters = (wrong: boolean) => {
    const mesh = add(plane(.62, .5, prop({ map: canvas(256, 208, sign(wrong)), transparent: true }, phone, .3)), 4.765, 1.95, 2.65);
    mesh.rotation.y = -Math.PI / 2;
    return mesh;
  };
  const love = letters(false);
  look('sign', [letters(true)], [love]);
  const loveAtHome = love.clone();
  loveAtHome.userData.room = 'sebi';
  // Before the stains that floor 3 of the climb has on this wall.
  loveAtHome.renderOrder = -1;
  model.root.add(loveAtHome);
  model.byRoom.get('sebi')?.push(loveAtHome);
  // 5. The clock on the nightstand is a digital one that says 23:00, in red.
  const digital = add(new THREE.Mesh(new THREE.BoxGeometry(.21, .1, .06), prop({ color: '#1a1615' }, phone)), 3.878, .556, .645);
  look('clock', [digital, add(plane(.2, .088, new THREE.MeshBasicMaterial({ map: canvas(128, 56, clock) })), 3.878, .556, .677)], realClock);
  // 6. The pagoda stands on its tip, a little larger so that it reads from the bed.
  const flip = new THREE.Group();
  for (const part of realPagoda) {
    const turned = new THREE.Mesh(part.geometry, part.material);
    turned.position.set(-4.718, -1.661, -1.17);
    flip.add(turned);
  }
  flip.rotation.x = Math.PI;
  flip.scale.setScalar(1.6);
  flip.position.set(4.7, 1.661 + .143 * 1.6, 1.17);
  shift.add(flip);
  look('pagoda', [flip], realPagoda);
  // 7. The lower shelf's picture is a photo with the faces scratched out. It leans on the wall like the frame.
  const print = add(plane(.172, .232, prop({ map: canvas(160, 220, photo) }, phone)), 4.753, 1.531, 1.98);
  print.rotation.set(-Math.atan2(.035, .26), -Math.PI / 2, 0, 'YXZ');
  look('frame', [print]);
  // 8. The big plant is black: its own leaves, hanging down, and some of them on the floor around the pot.
  const dead: THREE.Object3D[] = [];
  const soot = new Map<THREE.Material, THREE.Material>();
  for (const part of realLeaves) {
    const from = part.material as THREE.MeshBasicMaterial;
    const geometry = part.geometry.clone(), at = geometry.getAttribute('position');
    if (!soot.has(from)) soot.set(from, prop({ map: from.map, color: '#2b2320', alphaTest: from.alphaTest, side: THREE.DoubleSide }, phone));
    for (let i = 0; i < at.count; i++) {
      const dx = at.getX(i) - 1.25, dz = at.getZ(i) - 3.977, up = Math.max(0, at.getY(i) - .36), out = Math.hypot(dx, dz);
      at.setXYZ(i, 1.25 + dx * 1.02, .36 + up * .95 - Math.min(up, 1) * out * 2.1, 3.977 + dz * 1.02);
    }
    cut.push(geometry);
    const mesh = new THREE.Mesh(geometry, soot.get(from)!);
    shift.add(mesh);
    dead.push(mesh);
  }
  const fallen = prop({ color: '#191311', side: THREE.DoubleSide }, phone);
  const blade = new THREE.CircleGeometry(.055, 5);
  for (const [x, z, turn] of [[1.55, 3.86, .4], [1.62, 4.1, 1.9], [1.47, 3.66, 2.6], [1.3, 3.6, .9], [1.72, 3.9, 3.4]]) {
    const mesh = add(new THREE.Mesh(blade, fallen), x, .012, z);
    mesh.rotation.set(-Math.PI / 2, 0, turn);
    mesh.scale.y = .5;
    dead.push(mesh);
  }
  look('plant', dead, realLeaves);
  // 9. Somebody lies under the blanket.
  look('blanket', [add(new THREE.Mesh(sleeper(), prop({ color: phone ? '#e3e0d8' : '#5a5753', vertexColors: true }, phone)), 0, 0, 0)]);
  // 10. Hand prints on the inside of the balcony window.
  const prints = add(plane(.94, .9, prop({ map: canvas(512, 490, hands), transparent: true, depthWrite: false }, phone, .3)), .07, 1.6, 1.98);
  prints.rotation.y = Math.PI / 2;
  prints.renderOrder = 3;
  look('window', [prints]);

  // Knee-high red fog over the whole floor.
  // Low over the floor: seen from standing height it reads as a red glow on the floor, not a band across the room.
  const haze = add(plane(3.9, 4.3, new THREE.MeshBasicMaterial({ color: '#8a0d14', transparent: true, opacity: .2,
    depthWrite: false, side: THREE.DoubleSide })), 2.85, .07, 2.65);
  haze.rotation.x = -Math.PI / 2;
  haze.renderOrder = 2;

  // The ice block on the dresser, the cracks on its face, and the thermostat (which later travels: in a hand,
  // on the floor).
  const ice = fromRed(redPoints.ice);
  const block = add(new THREE.Mesh(new THREE.BoxGeometry(.38, .34, .3), new THREE.MeshBasicMaterial({ color: '#a9dcff',
    transparent: true, opacity: .5, depthWrite: false })), ice.x, .97, ice.z);
  block.renderOrder = 3;
  const lines: number[] = [];
  const zig = (x: number, y: number, steps: [number, number][]) => {
    for (const [dx, dy] of steps) {
      lines.push(x, y, 0, x + dx, y + dy, 0);
      x += dx;
      y += dy;
    }
  };
  const perCrack = 5;
  zig(-.17, .12, [[.06, -.05], [.03, .04], [.05, -.09], [.04, .03], [.05, -.06]]);
  zig(.16, .15, [[-.05, -.07], [.03, -.04], [-.07, -.05], [-.02, -.06], [-.06, -.03]]);
  zig(-.02, -.16, [[.03, .07], [-.05, .05], [.04, .06], [-.03, .05], [.05, .04]]);
  const cracks = add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',
    new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: '#ffffff' })), ice.x, .97, ice.z - .153);
  cracks.renderOrder = 4;
  cracks.geometry.setDrawRange(0, 0);

  // The thermostat itself: dark body, lit display. Not under `shift`: it leaves the red room.
  // M-026: its face is drawn (plastic body, display, dial) so it reads as a thermostat on any wall; the display is lit
  // while it is on. Two textures on one material: switching swaps the map, never the program.
  // M-115a: `cracks`: how often the hammer has hit it; `glow`: what it shines by itself on the TV, where it is lit like everything else.
  const dialFace = (lit: boolean, cracks = 0, glow = false) => canvas(136, 96, (c) => {
    c.fillStyle = '#ddd7cb';
    c.fillRect(0, 0, 136, 96);
    c.fillStyle = '#b9b2a4';
    c.fillRect(0, 88, 136, 8);
    c.fillStyle = lit ? '#ff8a1e' : '#2a2420';
    c.fillRect(14, 14, 70, 36);
    if (lit) {
      c.fillStyle = '#3a1a05';
      c.font = 'bold 26px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('23°', 49, 33);
    }
    c.fillStyle = '#8f887a';
    c.beginPath();
    c.arc(108, 32, 16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5d574c';
    for (let k = 0; k < 4; k++) c.fillRect(16 + k * 18, 64, 12, 12);
    // From where the hammer came down: rays, each broken twice, more of them with every blow.
    const rays = cracks * 5;
    for (let k = 0; k < rays; k++) {
      const way = k * 2.4 + .3, far = (22 + (k * 37 % 23)) * (.7 + cracks * .22);
      c.strokeStyle = k % 3 ? '#191410' : '#f6f1e6'; c.lineWidth = k % 3 ? 1.6 : .9;
      c.beginPath(); c.moveTo(60, 36);
      c.lineTo(60 + Math.cos(way) * far * .45, 36 + Math.sin(way) * far * .45);
      c.lineTo(60 + Math.cos(way + .28) * far * .75, 36 + Math.sin(way + .28) * far * .75);
      c.lineTo(60 + Math.cos(way - .1) * far, 36 + Math.sin(way - .1) * far); c.stroke();
    }
    if (cracks) { c.fillStyle = '#191410'; c.beginPath(); c.arc(60, 36, 2 + cracks * 1.5, 0, 7); c.fill(); }
    // All of it at a fifth, but for the display.
    if (glow) { const screen = c.getImageData(14, 14, 70, 36); c.fillStyle = 'rgba(0, 0, 0, .82)'; c.fillRect(0, 0, 136, 96); if (lit) c.putImageData(screen, 14, 14); }
  });
  const HITS = 4, pictures = (glow: boolean) => ({ on: Array.from({ length: HITS }, (_, n) => dialFace(true, n, glow)), off: Array.from({ length: HITS + 1 }, (_, n) => dialFace(false, n, glow)) });
  const faces = pictures(false), glows = phone ? undefined : pictures(true);
  const plastic = () => phone ? new THREE.MeshBasicMaterial({ color: '#c9c2b4' }) : new THREE.MeshStandardMaterial({ color: '#c9c2b4', roughness: .6, emissive: '#c9c2b4', emissiveIntensity: .06 });
  const front = phone ? new THREE.MeshBasicMaterial({ map: faces.on[0] }) : new THREE.MeshStandardMaterial({ map: faces.on[0], roughness: .6, emissive: '#ffffff', emissiveMap: glows!.on[0], emissiveIntensity: .8 });
  const thermostat = new THREE.Mesh(new THREE.BoxGeometry(.17, .12, .05), [
    ...Array.from({ length: 4 }, plastic),
    front, plastic(),
  ]);
  thermostat.visible = false;
  const struck = { hits: 0, at: -1e9 };
  const wreck = createWreck(faces.off[HITS], !phone);
  // A ghost's ping: a small mark over one object, for the living.
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: '#ffd21f',
    transparent: true, opacity: .9, depthTest: false }));
  mark.renderOrder = 6;
  mark.visible = false;
  holder.add(mark);

  // Outline shapes for USE targets, in world space, keyed like shapeKey() in highlight.ts.
  const shapes = new Map<string, THREE.BufferGeometry>();
  const moved = (key: string, dx: number) => {
    const geometry = model.shapes.get(key)?.clone();
    geometry?.translate(dx, 0, 0);
    return geometry;
  };
  for (const clue of clues) {
    const size = clue.id === 'scrolls' ? [1.24, .8, .06] : clue.id === 'tv' ? [1.2, .74, .08] : clue.id === 'sign' ? [.06, .5, .62]
      : clue.id === 'plant' ? [.5, 1, .5] : clue.id === 'blanket' ? [.62, .3, 1.3] : clue.id === 'window' ? [.04, .95, .9] : [.24, .26, .2];
    // The blanket is used at its foot end; its outline goes up to the pillow.
    shapes.set(`clue:${clue.id}`, new THREE.BoxGeometry(size[0], size[1], size[2])
      .translate(clue.x, clue.y, clue.id === 'blanket' ? 1.78 : clue.z));
  }
  shapes.set('take:thermostat', new THREE.BoxGeometry(.4, .36, .32).translate(redPoints.ice.x, .97, redPoints.ice.z));
  const door = moved('door:sebi:closed', RED.dx);
  if (door) shapes.set('exit:red', door);
  const bed = moved('hide:sebiBed', RED.dx);
  if (bed) shapes.set('hide:redBed', bed);
  const curtain = redSpots[1].box;
  shapes.set('hide:redCurtain', new THREE.BoxGeometry(curtain.w, 2.3, curtain.d)
    .translate(curtain.x + curtain.w / 2, 1.16, curtain.z + curtain.d / 2));
  const redDoor = model.shapes.get(`door:${RED.door}:closed`);
  if (redDoor) shapes.set(`red:${RED.door}`, redDoor.clone());
  const mount = model.shapes.get('thermostat:sebi');
  if (mount) shapes.set('hang:sebi', mount.clone());

  // The red door itself: Andrei's door leaf, repainted from the flip on. Its own materials change colour (the
  // leaves have one material set per door): no new material, so nothing compiles at the flip.
  let painted = false;

  let shown = -1;
  /** `eye`: the phone's own player (their thermostat-in-hand is not drawn, the HUD says it). `time` in ms. */
  function update(state: { act?: number; red?: RedState; sebi?: { x: number; z: number; yaw: number }; heat?: Snapshot['heat']; stairs?: Snapshot['stairs'];
    finale?: Snapshot['finale']; tick?: number; phase?: string; calm?: boolean; players: { character: string; x: number; z: number; yaw: number; carrying?: string; ghost?: boolean }[] },
  eye: string | undefined, time: number) {
    const red = state.red;
    if (!!red !== painted) {
      painted = !!red;
      model.paintDoor(RED.door, painted ? '#b3121c' : undefined);
    }
    // M-026: on a wall (before the flip, or hung again) it may hang in another room than Sebi's, or be in his hands.
    const stat = state.heat?.thermostat;
    const onWall = !red || red.thermostat === 'wall' || red.thermostat === 'hung';
    const elsewhere = onWall && !!stat && !stat.carried && stat.room !== 'sebi' && stat.room in mounts;
    const moving = onWall && !!stat?.carried;
    // M-051: on floor 23 it hangs on Sebi's wall again, until the last find.
    const last = red?.thermostat === 'hidden' && state.stairs?.floor === TOP;
    for (const mesh of model.thermostat) mesh.visible = last || onWall && !elsewhere && !moving;
    for (const [id, { real, wrong }] of looks) {
      const off = !!red?.drawn?.includes(id);
      for (const object of real) object.visible = !off;
      for (const object of wrong) object.visible = off;
    }
    const found = red?.found.length ?? 0;
    if (found !== shown) {
      shown = found;
      cracks.geometry.setDrawRange(0, Math.min(found, REDROOM.need) * perCrack * 2);
    }
    block.visible = !!red && found < REDROOM.need && red.thermostat === 'ice';
    // No cracks yet: nothing to draw (an empty draw is a GPU warning on the TV).
    cracks.visible = block.visible && found > 0;
    const place = red?.thermostat;
    const carrier = place === 'carried' ? state.players.find((p) => p.carrying === 'thermostat') : undefined;
    const hand = place === 'sebi' || moving ? state.sebi : carrier;
    thermostat.visible = place === 'ice' || place === 'floor' || place === 'table' || place === 'air' && !!state.finale?.air || elsewhere || !!hand && (place === 'sebi' || moving || carrier?.character !== eye);
    // M-115a: each blow leaves a crack and makes the light fail for a moment; the one that ends the round puts it out.
    const hits = state.finale?.blows ?? 0, broken = place === 'table' && !!red?.broken;
    if (hits !== struck.hits) { if (hits > struck.hits) struck.at = time; struck.hits = hits; }
    const since = time - struck.at, fails = place === 'table' && since < 900 && Math.sin(since * .021 + Math.sin(since * .009) * 3) > (state.calm ? 1 : -.1);
    const out = broken || fails || stat && !stat.on && onWall, n = broken ? HITS : Math.min(HITS - 1, hits), set = out ? 'off' : 'on';
    wreck.update(broken, time, !!state.calm);
    if (broken) thermostat.visible = false;
    front.map = faces[set][n];
    if (glows) (front as THREE.MeshStandardMaterial).emissiveMap = glows[set][n];
    if (elsewhere) {
      const at = mountPoint(stat.room as RoomId), n = mounts[stat.room as RoomId].normal;
      thermostat.position.set(at.x + n.x * .025, 1.45, at.z + n.z * .025);
      thermostat.rotation.set(0, Math.atan2(n.x, n.z), 0);
    } else if (place === 'ice') {
      thermostat.position.set(redPoints.ice.x, .97, redPoints.ice.z);
      thermostat.rotation.set(0, Math.PI, 0);
    } else if (place === 'table') {
      // M-115a: on its back under the hammer; every blow makes it jump.
      const since = state.finale?.next === undefined ? 1 : Math.max(0, ((state.finale.alone ? FINALE.soloBlowTicks : FINALE.blowTicks) - (state.finale.next - (state.tick ?? 0))) / HZ), jump = state.finale!.blows ? Math.max(0, 1 - since * 5) : 0;
      thermostat.position.set(ANVIL.x, ANVIL.y + .03 + .05 * jump, ANVIL.z);
      thermostat.rotation.set(-Math.PI / 2, .3 * jump, -Math.PI / 2 + .12 * (state.finale?.blows ?? 0));
    } else if (place === 'air' && state.finale?.air) {
      const at = flying(state.finale.air, state.tick ?? 0);
      thermostat.position.set(at.x, at.y, at.z);
      thermostat.rotation.set(time / 90, time / 160, 0);
    } else if (place === 'floor' && red?.at) {
      thermostat.position.set(red.at.x, .05 + .02 * Math.sin(time / 300), red.at.z);
      thermostat.rotation.set(-Math.PI / 2, 0, time / 900);
    } else if (hand) {
      thermostat.position.set(hand.x - Math.sin(hand.yaw) * .32, 1.05, hand.z - Math.cos(hand.yaw) * .32);
      thermostat.rotation.set(0, hand.yaw + Math.PI, 0);
    }
    const ping = red?.ping && clues.find((clue) => clue.id === red.ping!.id);
    const me = state.players.find((p) => p.character === eye);
    mark.visible = !!ping && !!eye && !me?.ghost;
    if (ping) mark.position.set(ping.x, ping.y + .3 + .04 * Math.sin(time / 200), ping.z);
    mark.rotation.y = time / 500;
    return thermostat.visible ? { x: thermostat.position.x, z: thermostat.position.z } : undefined;
  }

  function dispose() {
    disposed = true;
    for (const mesh of [...made, thermostat, mark]) {
      mesh.geometry.dispose();
      for (const material of [mesh.material].flat()) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    }
    for (const geometry of cut) geometry.dispose();
    wreck.dispose();
    for (const material of soot.values()) material.dispose();
    for (const all of [faces, glows]) if (all) for (const face of [...all.on, ...all.off]) face.dispose();
    if (painted) model.paintDoor(RED.door);
    for (const shape of shapes.values()) shape.dispose();
  }
  // The pictures of the wrong objects are uploaded at load too: a round's draw must not wait for one.
  return { holder, /** What hangs in here is placed in the real room's coordinates. */ inside: shift, thermostat, /** What his last blow leaves of it. */ wreck: wreck.group, shapes, update, dispose, pictures: Promise.all(loading),
    get textures() { return made.flatMap((mesh) => (mesh.material as THREE.MeshBasicMaterial).map ?? []); } };
}
