// M-050: dresses the flat as the climb's floors: Sebi's own things in other cloth and paint, pictures and stains laid on
// his walls and floors, a few small things. All of it is built once, when the flat loads, and only shown and hidden after
// that: nothing of the flat itself is changed, so the real one is back as soon as a floor is put away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rooms, type RoomId } from '../level/apartment.ts';
import type { ApartmentModel, Skin } from '../level/model.ts';
import type { Floor } from '../level/stairs.ts';
import { PICTURE, STAINS, type PictureId, type StainId } from './pictures.ts';
import { GORE } from './gore-data.ts';
import { build, type Part } from './shapes.ts';
import { cling, inLight, lit, outside, tiled, type Patch, type V } from './surface.ts';

/** The climb's floors, and M-033: the flat itself in act 3, and the red room (in Sebi's room's coordinates). */
export type Theme = Floor['id'] | 'home' | 'red';
/** A layer no camera looks at: the flat's own mesh waits there while another one stands in for it. */
export const PUT_AWAY = 30;

/** Where a thing takes its light: this point of the surfaces called `on` (the room's floor when not given). */
export interface Lamp { at: V; on?: RegExp; normal?: V }
export interface Stained extends Omit<Patch, 'w' | 'h' | 'part'> { id: StainId; on: RegExp; size?: number; gain?: number; glow?: number; /** Left to right. */ flip?: boolean; tint?: string }

const FLOOR = /^floor_/;

export type GoreId = keyof typeof GORE;
/** One piece of the gore set standing at `at` (its lowest point), `turn` about the upright. */
export interface GorePiece { room: RoomId; id: GoreId; at: V; turn?: number; size?: number }
/** A piece's numbers (gore-data.ts) as a geometry. */
export function goreShape(id: GoreId) {
  const { corners, triangles, data } = GORE[id], raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
  const uv = corners * 6, index = uv + corners * 4, normal = index + triangles * 6;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(raw, 0, corners * 3), (v) => v / 32767), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(raw, uv, corners * 2), (v) => v / 65535), 2));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(raw, normal, corners * 3), (v) => v / 127), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw, index, triangles * 3), 1));
  return g;
}

/** `wet`: the bumps and the roughness of the blood atlas. */
export function createDresser(model: ApartmentModel, texture: (id: PictureId) => THREE.Texture, wet?: Skin['wet'], goreWet?: Skin['wet']) {
  const group = new THREE.Group();
  group.name = 'decor';
  const geometries: THREE.BufferGeometry[] = [], holders = new Map<Theme, Map<RoomId, THREE.Group>>();
  /** The stand-ins: `mesh` hangs under the real `from`, so it moves with a drawer and shows with its room. */
  const swaps: { theme: Theme; from: THREE.Mesh; mesh?: THREE.Mesh }[] = [];
  const found = new Map<RoomId, ReturnType<ApartmentModel['surfaces']>>();
  /** What lies in a room, by material, until finish() makes one mesh of each kind. */
  const piles = new Map<string, { theme: Theme; room: RoomId; skin: Skin; from?: THREE.Material; order: number; parts: THREE.BufferGeometry[] }>();

  function on(room: RoomId, names: RegExp) {
    if (!found.has(room)) found.set(room, model.surfaces(room));
    const meshes = found.get(room)!.filter(({ name }) => names.test(name)).map(({ mesh }) => mesh);
    if (!meshes.length) console.warn(`decor: no ${names} in ${room}`);
    return meshes;
  }
  const keep = <T extends THREE.BufferGeometry>(g: T) => { geometries.push(g); return g; };
  function holder(theme: Theme, room: RoomId) {
    if (!holders.has(theme)) holders.set(theme, new Map(rooms.map(({ id }) => {
      const parts = new THREE.Group();
      parts.name = `floor-${theme}`;
      parts.visible = false;
      group.add(parts);
      return [id, parts] as const;
    })));
    return holders.get(theme)!.get(room)!;
  }
  function pile(theme: Theme, room: RoomId, key: string, skin: Skin, order: number, part: THREE.BufferGeometry, from?: THREE.Material) {
    const id = [theme, room, key, order].join();
    if (!piles.has(id)) piles.set(id, { theme, room, skin, from, order, parts: [] });
    piles.get(id)!.parts.push(part);
  }

  /** One floor's hands. */
  function floor(theme: Theme) {
    /** The light at a point, for a thing or a picture standing in it. */
    function light(room: RoomId, { at, on: names = FLOOR, normal }: Lamp) {
      const spot = lit(on(room, names), at, normal);
      if (!spot) console.warn(`decor: nothing under ${at} in ${room}`);
      return spot;
    }
    /** Sebi's own things called `names` in other cloth. `cut`: how the new picture lies on them; `from`: their light,
     *  where the lightmap under them is dark. */
    function swap(room: RoomId, names: RegExp, skin: Skin & { picture?: PictureId }, cut?: (mesh: THREE.Mesh) => THREE.BufferGeometry, from?: Lamp) {
      const { picture, ...rest } = skin, coats = new Map<THREE.Material, THREE.Material>(), spot = from && light(room, from);
      for (const mesh of on(room, names)) {
        const own = mesh.material as THREE.Material;
        if (!coats.has(own)) coats.set(own, model.coat(room, picture ? { map: texture(picture), ...rest } : rest, own));
        let geometry = mesh.geometry as THREE.BufferGeometry;
        if (cut) geometry = keep(cut(mesh));
        if (spot) geometry = keep(inLight(cut ? geometry : geometry.clone(), spot.uv1));
        const stand = new THREE.Mesh(geometry, coats.get(own));
        stand.matrixAutoUpdate = false;
        stand.visible = false;
        mesh.add(stand);
        swaps.push({ theme, from: mesh, mesh: stand });
      }
    }
    return {
      swap, light,
      /** The same with a picture tiled over them, at its own size or `scale` times that. */
      paper(room: RoomId, names: RegExp, picture: PictureId, skin: Skin = {}, scale = 1, from?: Lamp) {
        const { wide, high } = PICTURE[picture];
        swap(room, names, { picture, ...skin }, (mesh) => tiled(mesh, wide * scale, high * scale), from);
      },
      /** What of Sebi's things called `names` has its middle in one of `boxes` is not there (M-087: parts of merged meshes). */
      without(room: RoomId, names: RegExp, boxes: readonly { box: THREE.Box3; mesh?: RegExp }[]) {
        for (const from of on(room, names)) {
          const mine = boxes.filter((b) => !b.mesh || b.mesh.test(from.name)).map((b) => b.box), rest = mine.length ? outside(from, mine) : undefined;
          if (!rest) continue;
          // In the thing's own material: nothing new to light.
          const mesh = rest.index!.count ? new THREE.Mesh(keep(rest), from.material) : undefined;
          if (mesh) { mesh.matrixAutoUpdate = false; mesh.visible = false; from.add(mesh); }
          swaps.push({ theme, from, mesh });
        }
      },
      gone(room: RoomId, names: RegExp) { for (const from of on(room, names)) swaps.push({ theme, from }); },
      /** A picture on the surfaces called `names`, in their light. 'own': more of what is there. */
      lay(room: RoomId, names: RegExp, map: THREE.Texture | 'own', patch: Patch, skin: Skin = {}, order = 1) {
        const meshes = on(room, names), own = map === 'own', sheet = cling(meshes, own ? { ...patch, part: 'own' } : patch);
        if (!sheet) { console.warn(`decor: nothing at ${patch.at} in ${room}`); return; }
        pile(theme, room, [own ? map : map.uuid, skin.color, skin.tint, skin.gain, skin.glow, skin.roughness].join('|'), { ...own ? {} : { map }, decal: true, ...skin }, order, sheet, own ? meshes[0].material as THREE.Material : undefined);
      },
      /** Blood runs brighter than its picture (`gain`, `glow`): act 3's rooms are dark. */
      stain(room: RoomId, { id, on: names, size = 1, gain, glow, flip, tint, ...patch }: Stained) {
        const { atlas, part, wide, high } = STAINS[id];
        const blood = atlas === 'blood';
        this.lay(room, names, texture(atlas), { ...patch, w: wide * size, h: high * size, part: flip ? [part[2], part[1], part[0], part[3]] : part }, { roughness: blood && !wet ? .3 : .9, gain, glow, color: tint, wet: blood ? wet : undefined }, blood ? 2 : 1);
      },
      /** A flat picture that hangs by itself, all of it in one light. */
      hang(room: RoomId, map: THREE.Texture, { at, normal, w, h, part = [0, 0, 1, 1] }: Patch, from: Lamp, skin: Skin = {}) {
        const spot = light(room, from);
        if (!spot || part === 'own') return;
        const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setXY(i, part[0] + (part[2] - part[0]) * uv.getX(i), part[1] + (part[3] - part[1]) * uv.getY(i));
        g.rotateY(Math.atan2(normal[0], normal[2])).translate(...at as [number, number, number]);
        pile(theme, room, 'hang' + map.uuid, { map, ...skin }, 0, inLight(g, spot.uv1));
      },
      /** A round of lace, or any see-through picture, lying at `at` on what `from` names. */
      doily(room: RoomId, map: THREE.Texture, at: V, size: number, from: Lamp) {
        const spot = light(room, from);
        if (spot) pile(theme, room, 'doily', { map, decal: true }, 1, inLight(new THREE.PlaneGeometry(size, size).toNonIndexed().rotateX(-Math.PI / 2).translate(...at as [number, number, number]), spot.uv1));
      },
      /** One more of `mesh`: its geometry `g` (about its own middle) at another place. */
      copy(room: RoomId, mesh: THREE.Mesh, g: THREE.BufferGeometry, at: V, turn: number, from: Lamp, gain = 1) {
        const spot = light(room, from);
        if (spot) pile(theme, room, 'copy' + mesh.uuid, { gain }, 0, inLight(g.clone().rotateY(turn).translate(...at as [number, number, number]), spot.uv1), mesh.material as THREE.Material);
      },
      /** M-033: a piece of the gore set. */
      gore({ room, id, at, turn = 0, size = 1 }: GorePiece, gain: number, glow?: number) {
        const spot = light(room, { at });
        if (spot) pile(theme, room, 'gore', { map: texture('gore'), wet: goreWet, gain, glow, roughness: 1 }, 0,
          inLight(goreShape(id).scale(size, size, size).rotateY(turn).translate(at[0], at[1] + .006, at[2]), spot.uv1));
      },
      /** A model that may still be on its way, in a mesh of its own: `made` calls `lit` after every change of its shape. */
      stand(room: RoomId, at: V, made: (lit: (g: THREE.BufferGeometry) => void) => THREE.BufferGeometry, { turn = 0, from = { at }, gain = 1.25 }: { turn?: number; from?: Lamp; gain?: number } = {}) {
        const spot = light(room, from);
        if (!spot) return;
        const mesh = new THREE.Mesh(keep(made((g) => inLight(g, spot.uv1))), model.coat(room, { vertexColors: true, gain, roughness: .85 }));
        mesh.position.set(...at as [number, number, number]);
        mesh.rotation.y = turn;
        holder(theme, room).add(mesh);
      },
      /** Small solid things, together one mesh a room: `turn` about the upright, in the light of `from`. */
      put(room: RoomId, at: V, parts: readonly Part[], { turn = 0, from = { at }, gain = 1.25 }: { turn?: number; from?: Lamp; gain?: number } = {}) {
        const spot = light(room, from);
        if (!spot) return;
        for (const shiny of [true, false]) {
          const some = parts.filter((part) => !!part.look === shiny);
          if (some.length) pile(theme, room, 'thing' + shiny + gain, { vertexColors: true, gain, roughness: shiny ? .3 : .85 }, 0,
            inLight(build(some).rotateY(turn).translate(...at as [number, number, number]), spot.uv1));
        }
      },
    };
  }

  /** After the last piece: one mesh per room and material, lit as the flat is now. */
  function finish() {
    for (const { theme, room, skin, from, order, parts } of piles.values()) {
      const mesh = new THREE.Mesh(keep(parts.length > 1 ? mergeGeometries(parts)! : parts[0]), model.coat(room, skin, from));
      if (parts.length > 1) for (const part of parts) part.dispose();
      mesh.renderOrder = order;
      holder(theme, room).add(mesh);
    }
    piles.clear();
    model.relight();
  }

  let worn: Theme | 'all' | undefined;
  /** The floor's own things in, everything else as at home. */
  function wear(theme: Theme | undefined) {
    if (theme === worn) return;
    worn = theme;
    for (const { from, mesh } of swaps) { from.layers.set(0); if (mesh) mesh.visible = false; }
    if (theme) for (const swap of swaps) if (swap.theme === theme) { swap.from.layers.set(PUT_AWAY); if (swap.mesh) swap.mesh.visible = true; }
  }
  /** `seen`: the rooms in this camera's picture (undefined: a phone, everything). */
  function show(seen: ReadonlySet<RoomId> | undefined) {
    for (const [theme, byRoom] of holders) if (theme !== 'red') for (const [room, parts] of byRoom) parts.visible = theme === worn && (!seen || seen.has(room));
  }
  /** Everything at once, for the shaders; the next wear() puts it right. */
  function prepare() {
    worn = 'all';
    for (const { from, mesh } of swaps) { from.layers.set(0); if (mesh) mesh.visible = true; }
  }
  function dispose() { for (const g of geometries) g.dispose(); }
  return { group, on, floor, holder, finish, wear, show, prepare, dispose, get worn() { return worn; } };
}
export type Dresser = ReturnType<typeof createDresser>;
export type Hands = ReturnType<Dresser['floor']>;
