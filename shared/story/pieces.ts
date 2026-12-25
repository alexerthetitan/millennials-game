// M-118: what the floors of the climb tell, one piece each, without a word: the child's drawing on floor 1, the contracts in the
// Proprietara's cabinet on floor 2, the smashed thermostat on floor 3. Built when the flat loads, only shown later.
import * as THREE from 'three';
import { FACES } from '../brand/faces.ts';
import type { Character } from '../constants.ts';
import { roomAt, type Point, type RoomId } from '../level/apartment.ts';
import { containerById, frontPoint } from '../level/items.ts';
import { floorOf, SEARCHED, type Floor } from '../level/stairs.ts';
import { NIGHT_TV, solid } from '../lowpoly.ts';
import type { Snapshot } from '../protocol.ts';
import { canvas, prop } from '../redroom.ts';
import { childRoom, CONTRACT, DRAWING, newContract, oldContract, smashedFace, SMASHED, struckWall, tallMan } from './drawings.ts';

/** Where they hang, on the hall's east wall: the drawing at a child's height, inside the front door; the thermostat across from the
 *  padlock, where the blood's hands reach for it. `y`: the middle. */
export const PIECES = {
  drawing: { x: 8.348, y: 1.2, z: 9.35, w: .56, h: .42, normal: { x: -1, z: 0 } },
  thermostat: { x: 8.348, y: 1.45, z: 7.55, w: .24, h: .17, normal: { x: -1, z: 0 } },
} as const;
/** The old contracts, the oldest at the bottom; the newest one is the players' own. */
const OLD = [{ year: '1984', faces: 1 }, { year: '1997', faces: 2 }, { year: '2011', faces: 3 }] as const, NEW = '2026';
/** One sheet, metres (a little under A5), and how the four lie: along the open drawer from its middle, and turned. The drawer is
 *  .59 m wide (M-100): each lies over the edge of the older one, the players' own on top. */
export const SHEET = { w: .17, h: .241 };
export const LIE = [{ along: -.198, turn: .06 }, { along: -.064, turn: -.05 }, { along: .068, turn: .05 }, { along: .198, turn: -.04 }] as const;

/** A drawer that is open: how far out its things have ridden, and the height they lie at. */
export interface Drawer { x: number; z: number; top: number; open: number }

export function createPieces(phone: boolean) {
  const group = new THREE.Group(), textures: THREE.Texture[] = [], materials: THREE.Material[] = [], shapes: THREE.BufferGeometry[] = [];
  group.name = 'story';
  const picture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const t = canvas(w, h, draw); t.anisotropy = 4; textures.push(t); return t; };
  /** Found by the torch on phones; a dim picture of itself on the TV. */
  const matter = (options: THREE.MeshBasicMaterialParameters, glow: number) => {
    const material = prop(options, phone, glow);
    if (!phone) material.color.multiplyScalar(NIGHT_TV * 1.8);
    materials.push(material);
    return material;
  };
  const put = (parent: THREE.Object3D, shape: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    shapes.push(shape);
    parent.add(mesh);
    return mesh;
  };
  const over = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 } as const;
  const place = (id: Floor['id'], at?: Point & { y: number; normal: Point }) => {
    const holder = new THREE.Group();
    holder.visible = false;
    group.add(holder);
    if (at) { holder.position.set(at.x, at.y, at.z); holder.rotation.y = Math.atan2(at.normal.x, at.normal.z); }
    return { id, holder, room: at ? roomAt({ x: at.x + at.normal.x * .3, z: at.z + at.normal.z * .3 }) : containerById(SEARCHED)?.room };
  };

  // ── Floor 1: +z out of the wall ───────────────────────────────────────────────────────────────────────────────
  const { drawing: D, thermostat: T } = PIECES;
  const drawn = place('unicorn', D), sheet = new THREE.Group();
  sheet.rotation.z = .05;
  drawn.holder.add(sheet);
  put(sheet, new THREE.PlaneGeometry(D.w, D.h), matter({ map: picture(DRAWING.w, DRAWING.h, childRoom) }, .3), 0, 0, .012);
  const man = put(sheet, new THREE.PlaneGeometry(D.w, D.h), matter({ map: picture(DRAWING.w, DRAWING.h, tallMan), ...over }, .3), 0, 0, .013);
  man.renderOrder = 1;
  put(sheet, solid([-1, 1].map((k) => ({ at: [k * D.w * .43, D.h * .47, .015] as [number, number, number], size: [.07, .035, .002] as [number, number, number], color: '#b9a77a' }))), matter({ vertexColors: true }, .3));

  // ── Floor 2: in the drawer, once it is open ────────────────────────────────────────────────────────────────────
  const papers = place('bunica'), page = new THREE.PlaneGeometry(SHEET.w, SHEET.h).rotateX(-Math.PI / 2);
  const yours = picture(CONTRACT.w, CONTRACT.h, () => {}), sheets = LIE.map((_, i) => {
    const map = i < OLD.length ? picture(CONTRACT.w, CONTRACT.h, (c) => oldContract(c, OLD[i], i + 1)) : yours;
    return put(papers.holder, page, matter({ map, side: THREE.DoubleSide }, .3));
  });
  const faces = new Map<Character, HTMLImageElement>();
  let named = '';
  /** This round's players on the last one; again when a photograph has come. */
  function sign(who: readonly Character[]) {
    const key = who.map((c) => c + (faces.get(c)?.complete ? '+' : '')).join();
    if (key === named) return;
    named = key;
    if (typeof Image !== 'undefined') for (const c of who) if (!faces.has(c)) { const image = new Image(); image.src = FACES[c]; faces.set(c, image); }
    newContract((yours.image as HTMLCanvasElement).getContext('2d')!, NEW, who.map((c) => { const image = faces.get(c); return image?.complete && image.naturalWidth ? image : undefined; }));
    yours.needsUpdate = true;
  }

  // ── Floor 3 ────────────────────────────────────────────────────────────────────────────────────────────────────
  const struck = place('gore', T);
  put(struck.holder, new THREE.PlaneGeometry(.8, .6), matter({ map: picture(512, 384, struckWall), ...over }, .35), .16, .02, .006).renderOrder = 1;
  // It hangs by its wires from the upper hole, turned, its face cracked.
  const box = new THREE.Group();
  box.position.set(-.012, -.05, .045);
  box.rotation.set(.16, -.12, -.36);
  struck.holder.add(box);
  put(box, new THREE.BoxGeometry(T.w, T.h, .05), matter({ color: '#8f887a' }, .35));
  put(box, new THREE.PlaneGeometry(T.w, T.h), matter({ map: picture(SMASHED.w, SMASHED.h, smashedFace) }, .4), 0, 0, .0262);
  const wire = (color: string, from: [number, number, number], mid: [number, number, number], to: [number, number, number]) =>
    put(struck.holder, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, to].map((v) => new THREE.Vector3(...v))), 10, .0035, 5), matter({ color }, .35));
  wire('#a5301f', [-.1, .1, .004], [-.12, .13, .05], [-.07, .05, .03]);
  wire('#2c5fa8', [.055, .1, .004], [.07, .15, .06], [.03, .03, .03]);
  // Its pieces on the floor under it.
  put(struck.holder, solid([[-.18, .16, .3, .05], [.02, .22, 1.1, .032], [.13, .12, 2, .04], [-.05, .34, .6, .024], [.24, .27, 2.6, .028], [-.3, .3, 1.7, .02]].map(([x, z, tilt, size], i) =>
    ({ at: [x, .008 - T.y, z] as [number, number, number], size: [size, .012, size * .7] as [number, number, number], color: i % 3 === 1 ? '#8d9a86' : '#cfc8ba', tilt: tilt * .08 }))), matter({ vertexColors: true }, .35));

  const all = [drawn, papers, struck];
  let floor: Floor['id'] | undefined, drawer: Drawer | undefined;
  return {
    group, textures, man,
    /** Where the cabinet's things are now (props.ts); undefined while it is shut. */
    ride(at: Drawer | undefined) { drawer = at; },
    update(state: Snapshot) {
      floor = state.phase === 'playing' && state.stairs ? floorOf(state.stairs.floor)?.id : undefined;
      // The man beside the radiator is there in the coloured lamp's red only (M-109).
      const lamp = state.stairs?.puzzle;
      man.visible = lamp?.kind === 'lamp' && lamp.colour === 'red' && !lamp.open;
      if (floor !== 'bunica') return;
      sign(state.participants ?? []);
      const c = containerById(SEARCHED);
      if (!c || !drawer) return;
      const n = c.front, at = frontPoint(c);
      // From the left of whoever stands before it; its writing upright for them.
      papers.holder.position.set(at.x + drawer.x, drawer.top, at.z + drawer.z);
      papers.holder.rotation.y = Math.atan2(n.x, n.z);
      sheets.forEach((mesh, i) => { mesh.position.set(LIE[i].along, .012 + i * .004, -.115); mesh.rotation.y = LIE[i].turn; });
    },
    show(seen: ReadonlySet<RoomId> | undefined) {
      for (const { id, holder, room } of all) holder.visible = id === floor && (id !== 'bunica' || !!drawer) && (!seen || !!room && seen.has(room));
    },
    /** Nobody climbs any more: its pictures leave the graphics memory (they come back by themselves). */
    release() { for (const texture of textures) texture.dispose(); },
    dispose() { for (const it of [...shapes, ...materials]) it.dispose(); },
  };
}
