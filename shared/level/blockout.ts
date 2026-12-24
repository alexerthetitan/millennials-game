import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { doors, furniture, roomAt, rooms, walls, WALL_HEIGHT, type Piece, type Rect, type RoomId } from './apartment.ts';
import { hideSpots } from './motion.ts';

const cube = new BoxGeometry().toNonIndexed();
const pos = cube.getAttribute('position');
const normal = cube.getAttribute('normal');
const white = '#fff2d6';
const wood = '#975638';
const trim = '#663d32';
const enamel = '#e3f2ea';
const ink = '#232941';

// Vertex colours give every face a fixed shade. Each room uses one static draw call.
class Batch {
  vertices: number[] = [];
  colors: number[] = [];

  box(x: number, y: number, z: number, w: number, h: number, d: number, tint: string) {
    const color = new Color(tint);
    for (let i = 0; i < pos.count; i++) {
      const light = .77 + normal.getY(i) * .23 - normal.getX(i) * .11 + normal.getZ(i) * .06;
      this.vertices.push(x + (pos.getX(i) + .5) * w, y + (pos.getY(i) + .5) * h, z + (pos.getZ(i) + .5) * d);
      this.colors.push(color.r * light, color.g * light, color.b * light);
    }
  }

  slab(r: Rect, y: number, height: number, color: string) {
    this.box(r.x, y, r.z, r.w, height, r.d, color);
  }

  mesh() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.vertices, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
  }
}

function piece(batch: Batch, item: Piece, accent: string) {
  const { box: { x, z, w, d }, height: h, kind } = item;
  function box(u: number, y: number, v: number, width: number, height: number, depth: number, color: string) {
    batch.box(x + w * u, y, z + d * v, width * w, height, depth * d, color);
  }
  if (item.solid) batch.box(x - .025, .001, z - .025, w + .05, .002, d + .05, '#805f50');
  switch (kind) {
    case 'rug':
      box(0, 0, 0, 1, h, 1, '#ba6350');
      box(.08, h, .02, .84, .004, .96, '#eda95c');
      break;
    case 'sofa':
      box(0, .08, 0, 1, .32, 1, '#236c74');
      box(0, .38, 0, .27, h - .38, 1, '#419692');
      for (let i = 0; i < 3; i++) box(.26, .4, .085 + i * .28, .71, .15, .269, '#5cb7ab');
      for (const end of [0, .92]) box(.1, .4, end, .9, .3, .08, '#35948f');
      box(.29, .55, .13, .16, .37, .22, '#ffc45b');
      box(.29, .55, .67, .16, .37, .22, '#f08052');
      break;
    case 'table':
    case 'desk':
    case 'chair':
      for (const u of [.05, .84]) for (const v of [.05, .84]) {
        box(u, 0, v, .11, kind === 'chair' ? .43 : h - .08, .11, trim);
      }
      if (kind === 'chair') {
        box(0, .4, 0, 1, .09, 1, accent);
        box(0, .49, .85, 1, h - .49, .15, accent);
      } else {
        box(0, h - .08, 0, 1, .08, 1, '#e1a564');
        if (kind === 'desk') {
          box(.49, h, .11, .04, .15, .09, ink);
          box(.3, h + .14, .08, .4, .36, .12, ink);
          box(.32, h + .16, .2, .36, .32, .01, '#678ccc');
          box(.34, h, .56, .34, .03, .26, ink);
        }
      }
      break;
    case 'bed': {
      // Headboard on the short side against the wall: left for the long single beds, top for Sebi's 160.
      box(0, .09, 0, 1, h - .25, 1, trim);
      box(.01, h - .16, .01, .98, .16, .98, white);
      if (w > d) {
        box(0, .03, 0, .04, .89, 1, wood);
        box(.06, h, .2, .14, .12, .6, white);
        box(.28, h, 0, .72, .09, 1, accent);
      } else {
        box(0, .03, 0, 1, .89, .045, wood);
        for (const u of [.1, .55]) box(u, h, .06, .35, .13, .14, white);
        box(0, h, .28, 1, .09, .72, accent);
      }
      break;
    }
    case 'tv':
      box(0, .08, 0, 1, h - .08, 1, wood);
      box(.12, h, .45, .2, .13, .1, ink);
      box(0, h + .1, .163, .15, .86, .674, ink);
      box(-.01, h + .15, .186, .01, .76, .628, '#274762');
      box(-.022, h + .35, .37, .012, .36, .26, '#ff8955');
      box(-.025, h + .38, .43, .005, .3, .14, '#ffc969');
      break;
    case 'thermostat':
      box(0, 1.33, 0, 1, h, 1, '#df4839');
      box(-.02, 1.38, .15, .02, .11, .7, ink);
      break;
    case 'toilet':
    case 'sink':
    case 'tub':
    case 'shower':
    case 'washer':
      box(0, 0, 0, 1, h, 1, enamel);
      if (kind === 'sink' || kind === 'tub' || kind === 'shower' || h < .5) {
        box(.06, h, .12, .88, .01, .76, '#8fc6d4');
        box(.09, h + .01, .19, .82, .01, .62, '#c2ddda');
      }
      if (kind === 'washer') box(.19, .17, .99, .62, .53, .02, ink);
      break;
    case 'fridge':
      box(0, 0, 0, 1, h, 1, '#e9eef0');
      box(.99, h * .62, .1, .02, .02, .8, '#9aa6ab');
      break;
    case 'bench':
      box(0, 0, 0, 1, h, 1, '#a97c52');
      box(0, h, 0, 1, .06, 1, '#c9b38f');
      break;
    case 'plant':
      box(.2, 0, .2, .6, .3, .6, '#c96f4a');
      box(0, .3, 0, 1, h - .3, 1, '#4f8a3c');
      break;
    case 'counter':
      box(.02, 0, .02, .96, h - .07, .96, accent);
      box(0, h - .07, 0, 1, .07, 1, white);
      break;
    default:
      box(0, 0, 0, 1, h - .07, 1, wood);
      box(-.01, h - .07, -.01, 1.02, .07, 1.02, '#cb8552');
      for (const u of [0, .97]) {
        box(u - .005, .02, .49, .04, h - .09, .02, trim);
        for (const v of [.39, .59]) box(u - .025, h * .49, v, .07, .09, .035, '#ffc863');
      }
  }
}

function floor(batch: Batch, area: Rect, tiles: boolean) {
  const { x, z, w, d } = area;
  const colors = tiles ? ['#a4ced0', '#badbd5'] : ['#d59b67', '#e4ae78', '#dca46f', '#e9b880'];
  batch.slab(area, -.055, .05, tiles ? '#ecf1db' : '#96694e');
  const step = tiles ? .45 : .24;
  const length = tiles ? step : 1.35;
  for (let j = 0; j * step < d - .001; j++) {
    const offset = tiles ? 0 : (j % 3) * .45;
    for (let i = 0; i * length - offset < w - .001; i++) {
      const left = Math.max(0, i * length - offset);
      const right = Math.min(w, (i + 1) * length - offset);
      batch.box(x + left, -.01, z + j * step, right - left - .005, .01,
        Math.min(step, d - j * step) - .005, colors[(i + 3 * j) % colors.length]);
    }
  }
}

function lightSwitch(batch: Batch, { x, z }: { x: number; z: number }) {
  batch.box(x - .045, 1.15, z - .045, .09, .145, .09, ink);
  batch.box(x - .05, 1.18, z - .05, .1, .085, .1, '#ffe25a');
}

function doorFrame(batch: Batch, r: Rect) {
  const flat = r.w > r.d;
  const { x, z, w, d } = r;
  batch.box(x - .024, 2.08, z - .024, w + .048, .09, d + .048, trim);
  for (const end of [0, 1]) {
    batch.box(x + (flat ? end * w : 0) - .02, 0, z + (flat ? 0 : end * d) - .02,
      flat ? .045 : .095, 2.08, flat ? .095 : .045, trim);
  }
}

function doorLeaf(batch: Batch, r: Rect) {
  const flat = r.w > r.d;
  const { x, z, w, d } = r;
  batch.slab(r, 0, 2.08, wood);
  batch.box(x + (flat ? w * .74 : -.04), .96, z + (flat ? -.04 : d * .74),
    flat ? .1 : .13, .06, flat ? .13 : .1, '#ffcb68');
}

/** The visible shape of every USE target, for its silhouette outline: the same boxes the world draws.
 *  Keys come from `shapeKey` (shared/highlight.ts); a door has one shape open (its frame) and one closed (its leaf). */
export function targetShapes() {
  const shapes = new Map<string, BufferGeometry>();
  const add = (key: string, draw: (batch: Batch) => void) => {
    const batch = new Batch();
    draw(batch);
    const mesh = batch.mesh();
    mesh.material.dispose();
    shapes.set(key, mesh.geometry);
  };
  for (const room of rooms) add(`light:${room.id}`, (b) => lightSwitch(b, room.switch));
  for (const door of doors) {
    add(`door:${door.id}:open`, (b) => doorFrame(b, door.box));
    add(`door:${door.id}:closed`, (b) => doorLeaf(b, door.box));
  }
  for (const item of furniture) {
    if (item.hidden) continue;
    const key = item.kind === 'thermostat' ? 'thermostat:sebi' : item.kind === 'bed' || item.kind === 'wardrobe' ? `hide:${item.id}` : '';
    if (!key) continue;
    // Without the floor shadow: outline the piece, not its footprint.
    add(key, (b) => piece(b, { ...item, solid: false }, '#ffffff'));
  }
  // M-080: the two curtains, as boxes until the model is there.
  for (const spot of hideSpots) if (spot.kind === 'curtain') add(`hide:${spot.id}`, (b) => b.slab(spot.box, .3, 1.7, '#ffffff'));
  return shapes;
}

export function buildApartment() {
  const groups = new Map(rooms.map((room) => [room.id, new Batch()]));
  const batch = (id: RoomId) => groups.get(id)!;
  const frame = new Batch();
  const leaves = new Map<string, ReturnType<Batch['mesh']>>();
  for (const room of rooms) {
    const group = batch(room.id);
    for (const area of room.areas) {
      floor(group, area, room.id.startsWith('bath') || room.id === 'kitchen');
      group.slab(area, WALL_HEIGHT, .04, '#fff3de');
    }
    lightSwitch(group, room.switch);
  }
  for (const r of walls) {
    frame.slab(r, 0, WALL_HEIGHT, '#f4ddbc');
    const horizontal = r.w > r.d;
    // Split the painted faces where a long structural wall spans several rooms.
    const length = horizontal ? r.w : r.d;
    for (const side of [-1, 1]) {
      const wall = (horizontal ? r.z : r.x) + (side < 0 ? -.004 : (horizontal ? r.d : r.w));
      for (let start = 0; start < length; start += .25) {
        const span = Math.min(.25, length - start);
        const x = horizontal ? r.x + start : wall;
        const z = horizontal ? wall : r.z + start;
        const which = roomAt({ x: x + (horizontal ? span / 2 : side * .01), z: z + (horizontal ? side * .01 : span / 2) });
        const group = batch(which);
        const color = rooms.find((room) => room.id === which)!.color;
        const strip = (y: number, height: number, hex: string) =>
          group.box(x, y, z, horizontal ? span : .004, height, horizontal ? .004 : span, hex);
        strip(0, .11, trim);
        strip(.11, .83, color);
        strip(.94, .05, white);
        strip(.99, 1.56, new Color(color).lerp(new Color(white), .69).getStyle());
        strip(2.55, .05, white);
      }
    }
  }
  for (const item of furniture) {
    if (item.hidden) continue;
    const { x, z, w, d } = item.box;
    const id = roomAt({ x: x + w / 2, z: z + d / 2 });
    piece(batch(id), item, rooms.find((room) => room.id === id)!.color);
  }
  for (const { id, box: r } of doors) {
    frame.slab(r, 2.13, WALL_HEIGHT - 2.13, '#f6debb');
    doorFrame(frame, r);
    const panel = new Batch();
    doorLeaf(panel, r);
    leaves.set(id, panel.mesh());
  }
  return { frame: frame.mesh(), leaves, surfaces: new Map([...groups].map(([id, group]) => [id, group.mesh()])) };
}
