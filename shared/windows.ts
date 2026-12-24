// M-094: the two windows Sebi airs the flat with, on every screen. Open, their two sashes stand into the room; a player's USE shuts them.
// The server only says which windows are open (`windows`): how far they stand, and who they stop at, is a matter of the picture.
import * as THREE from 'three';
import { RADIUS } from './level/motion.ts';
import type { Snapshot } from './protocol.ts';

/** `angles`: how far the sashes stand open, north and south, radians. Seconds: the kitchen's blind up, the sashes open, shut again. */
export const AIRING = {
  angles: { living: [1.2, 1.45], kitchen: [.6, 1.35] } as Readonly<Record<string, readonly [number, number]>>, // The kitchen's north one stands right before the TV's camera.
  blind: .7, open: 1.1, shut: .45,
  /** The wind moves them this much, radians. */
  sway: .035,
  /** Pushed further than this a sash meets what stands beside the window (living room: the wardrobe). */
  most: 2.25,
} as const;
/** The kitchen's zebra blind hangs before the sashes. It rolls up into its box; the box hangs `lift` higher than modelled, clear of them. */
const BLIND = { name: /^kitchen__decor__roller_blind/, box: 2.1995, low: 1.17, up: 2.255, lift: .04 } as const;
/** As tools/blender/shell.py builds them: outer frame, half the mullion, the sash's play in the frame. */
const FRAME = .065, MULLION = .04, PLAY = .003;
const AIRED = /^shell__(living|kitchen)__window\d+_(?:frame|glass)$/;
const SILL = /^shell__(kitchen)__window\d+_sill$/;
const smooth = THREE.MathUtils.smoothstep;

/** The meshes this moves: model.ts keeps them out of the merged ones. */
export const isAired = (name: string) => AIRED.test(name) || SILL.test(name) || BLIND.name.test(name);

/** How far a sash may stand with somebody at `along` (from its hinge, along the window) and `out` (into the room). `behind`: they came to
 *  stand between it and the window, so it gives way outwards. */
export function givesWay(goal: number, width: number, along: number, out: number, behind: boolean, girth: number = RADIUS + .05) {
  const far = Math.hypot(along, out);
  if (far > width + girth) return goal;
  const at = Math.atan2(out, along), half = Math.asin(Math.min(1, girth / far));
  return behind ? Math.min(AIRING.most, Math.max(goal, at + half)) : Math.max(0, Math.min(goal, at - half));
}

interface Sash { pivot: THREE.Group; sign: 1 | -1; hinge: number; width: number; angle: number; behind: Map<string, boolean> }
interface Pane { mesh: THREE.Mesh; whole: THREE.BufferGeometry; bare: THREE.BufferGeometry }
interface Aired { room: string; plane: number; inward: 1 | -1; sashes: Sash[]; panes: Pane[]; open: boolean; since: number; from: number[]; bare: boolean }

type Light = [number, number];
/** The place in the room's lightmap of the broadest face that looks along `to`. */
function lightOf(geometry: THREE.BufferGeometry, world: THREE.Matrix4, to: THREE.Vector3): Light | undefined {
  const uv = geometry.getAttribute('uv1'), at = geometry.getAttribute('position'), index = geometry.index;
  const corner = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), edge = new THREE.Vector3();
  let best = 0, light: Light | undefined;
  for (let i = 0; uv && i < (index ? index.count : at.count); i += 3) {
    const ids = [0, 1, 2].map((k) => index ? index.getX(i + k) : i + k);
    ids.forEach((id, k) => corner[k].fromBufferAttribute(at, id).applyMatrix4(world));
    n.subVectors(corner[1], corner[0]).cross(edge.subVectors(corner[2], corner[0]));
    const area = n.length();
    if (n.dot(to) > area * .95 && area > best) { best = area; light = [ids.reduce((sum, id) => sum + uv.getX(id), 0) / 3, ids.reduce((sum, id) => sum + uv.getY(id), 0) / 3]; }
  }
  return light;
}
/** What lay hidden in the bake (a sash's edges in its frame, the whole kitchen window behind its blind) is black there. Open it shows: it
 *  takes the baked light of a face that was in the open. `broad`: for the faces to the room and to the street, or they keep their own. */
function relight(part: THREE.BufferGeometry, world: THREE.Matrix4, edges: Light, broad?: Light) {
  const uv = part.getAttribute('uv1'), at = part.getAttribute('position'), index = part.index!;
  if (!uv) return;
  const own = new THREE.BufferAttribute(new Float32Array(uv.count * 2), 2);
  for (let i = 0; i < uv.count; i++) own.setXY(i, uv.getX(i), uv.getY(i));
  const corner = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), edge = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const ids = [0, 1, 2].map((k) => index.getX(i + k));
    ids.forEach((id, k) => corner[k].fromBufferAttribute(at, id).applyMatrix4(world));
    n.subVectors(corner[1], corner[0]).cross(edge.subVectors(corner[2], corner[0]));
    const light = Math.abs(n.x) < n.length() * .5 ? edges : broad;
    if (light) for (const id of ids) own.setXY(id, ...light);
  }
  part.setAttribute('uv1', own);
}

export function createWindows(root: THREE.Object3D) {
  const list: Aired[] = [], made: THREE.BufferGeometry[] = [];
  root.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh[]>(), cloth: { geometry: THREE.BufferGeometry; rest: Float32Array; world: THREE.Matrix4; back: THREE.Matrix4 }[] = [];
  const v = new THREE.Vector3(), sills = new Map<string, THREE.Mesh>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const name = AIRED.test(node.name) ? node.name : node.parent?.name ?? '', room = AIRED.exec(name)?.[1];
    const sill = SILL.exec(node.name)?.[1];
    if (sill) sills.set(sill, node);
    if (room) meshes.set(room, [...meshes.get(room) ?? [], node]);
    else if (BLIND.name.test(node.name) || BLIND.name.test(node.parent?.name ?? '')) {
      const old = node.geometry as THREE.BufferGeometry, from = old.getAttribute('position'), rest = new Float32Array(from.count * 3);
      for (let i = 0; i < from.count; i++) v.fromBufferAttribute(from, i).toArray(rest, i * 3);
      const geometry = old.clone();
      geometry.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
      geometry.computeBoundingSphere();
      geometry.boundingSphere!.radius += .1;
      for (const child of node.children) if (child instanceof THREE.Mesh && child.geometry === old) child.geometry = geometry;
      node.geometry = geometry;
      made.push(geometry);
      cloth.push({ geometry, rest, world: node.matrixWorld.clone(), back: node.matrixWorld.clone().invert() });
    }
  });
  const flat = new THREE.Box3().setFromObject(root), middle = (flat.min.x + flat.max.x) / 2;
  for (const [room, parts] of meshes) {
    // The frame's own box: the window lies along z, both of them in an east wall.
    const box = new THREE.Box3(), pvc = parts.filter((mesh) => !/glass/.test(mesh.name + mesh.parent?.name));
    for (const mesh of pvc) box.expandByObject(mesh, true);
    const inward = (box.min.x + box.max.x) / 2 > middle ? -1 : 1, centre = (box.min.z + box.max.z) / 2, half = (box.max.z - box.min.z) / 2;
    const width = half - FRAME - MULLION, low = box.min.y + FRAME + PLAY, high = box.max.y - FRAME - PLAY;
    const held = parts[0].parent!;
    // North, south: hinged at the outer ends.
    const hinges = [centre - half + FRAME, centre + half - FRAME], side = (p: THREE.Vector3) => {
      const s = p.z < centre ? 0 : 1, along = Math.abs(p.z - hinges[s]);
      return p.y > low && p.y < high && (s ? p.z < hinges[1] - PLAY : p.z > hinges[0] + PLAY) && along < width - PLAY ? s : -1;
    };
    const cut = parts.map((mesh) => {
      const whole = mesh.geometry as THREE.BufferGeometry, at = whole.getAttribute('position'), index = whole.index;
      const n = index ? index.count : at.count, piles: number[][] = [[], [], []], c = new THREE.Vector3();
      for (let i = 0; i < n; i += 3) {
        const tri = [0, 1, 2].map((k) => index ? index.getX(i + k) : i + k);
        c.set(0, 0, 0);
        for (const k of tri) c.add(v.fromBufferAttribute(at, k));
        piles[side(c.divideScalar(3).applyMatrix4(mesh.matrixWorld)) + 1].push(...tri);
      }
      // The same vertices, another choice of triangles.
      const [bare, north, south] = piles.map((pile) => {
        const part = new THREE.BufferGeometry();
        for (const [key, value] of Object.entries(whole.attributes)) part.setAttribute(key, value);
        // Nothing left of the glass: one speck, a draw of nothing makes WebGPU complain.
        part.setIndex(pile.length ? pile : [0, 0, 0]);
        made.push(part);
        return part;
      });
      const front = new THREE.Vector3(inward, 0, 0), sill = room === 'kitchen' && cloth.length ? sills.get(room) : undefined;
      const lit = sill && lightOf(sill.geometry, sill.matrixWorld, front), top = sill && lightOf(sill.geometry, sill.matrixWorld, new THREE.Vector3(0, 1, 0));
      if (lit && top) for (const part of [bare, north, south]) relight(part, mesh.matrixWorld, lit, top);
      else for (const leaf of [north, south]) { const own = lightOf(leaf, mesh.matrixWorld, front); if (own) relight(leaf, mesh.matrixWorld, own); }
      return { mesh, whole, bare, leaves: [north, south], pvc: pvc.includes(mesh) };
    });
    // The room face of the sashes, without their handles: the hinges are there.
    let plane = -Infinity;
    for (const { mesh, leaves, pvc } of cut) if (pvc && !/handle/.test((mesh.material as THREE.Material).name)) {
      const at = mesh.geometry.getAttribute('position'), index = leaves[0].index!;
      for (let i = 0; i < index.count; i++) plane = Math.max(plane, v.fromBufferAttribute(at, index.getX(i)).applyMatrix4(mesh.matrixWorld).x * inward);
    }
    if (!Number.isFinite(plane)) continue;
    plane *= inward;
    const sashes = hinges.map((hinge, i): Sash => {
      const pivot = new THREE.Group();
      pivot.name = `sash__${room}__${i}`;
      pivot.position.set(plane, 0, hinge);
      root.add(pivot);
      pivot.updateMatrixWorld(true);
      // Under the window's own node, so it is shown and hidden with it.
      held.attach(pivot);
      for (const { mesh, leaves } of cut) {
        if (!leaves[i].index!.count) continue;
        const leaf = new THREE.Mesh(leaves[i], mesh.material);
        leaf.castShadow = mesh.castShadow;
        leaf.receiveShadow = mesh.receiveShadow;
        leaf.renderOrder = mesh.renderOrder;
        leaf.layers.mask = mesh.layers.mask;
        leaf.applyMatrix4(mesh.matrixWorld);
        root.add(leaf);
        pivot.attach(leaf);
      }
      pivot.userData.home = pivot.quaternion.clone();
      pivot.visible = false;
      return { pivot, sign: i ? 1 : -1, hinge, width, angle: 0, behind: new Map() };
    });
    list.push({ room, plane, inward, sashes, panes: cut, open: false, since: -Infinity, from: [0, 0], bare: false });
  }

  const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  let rolled = -1;
  /** Shut they are the window as modelled, in one piece (the kitchen's only behind its blind: see relight()). */
  function show(w: Aired) {
    const bare = w.sashes.some((s) => s.angle > 0) || w.room === 'kitchen' && rolled > 0;
    if (bare !== w.bare) {
      w.bare = bare;
      for (const { mesh, whole, bare: frame } of w.panes) mesh.geometry = bare ? frame : whole;
      for (const s of w.sashes) s.pivot.visible = bare;
    }
    if (bare) for (const s of w.sashes) s.pivot.quaternion.copy(s.pivot.userData.home as THREE.Quaternion).multiply(turn.setFromAxisAngle(up, s.angle * s.sign * -w.inward));
  }
  function roll(k: number) {
    if (k === rolled) return;
    rolled = k;
    for (const { geometry, rest, world, back } of cloth) {
      const to = geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < to.count; i++) {
        v.fromArray(rest, i * 3).applyMatrix4(world);
        if (v.y < BLIND.box) v.y += (BLIND.up + (v.y - BLIND.low) * .02 - BLIND.lift - v.y) * k;
        v.y += BLIND.lift;
        v.applyMatrix4(back).toArray(to.array, i * 3);
      }
      to.needsUpdate = true;
    }
  }
  roll(0);
  let last: number | undefined, floor: number | undefined, up0 = 0;

  return {
    /** `now`: the round's clock, ms. */
    update(state: Pick<Snapshot, 'windows' | 'players' | 'sebi' | 'stairs'>, now: number) {
      const dt = last === undefined ? 0 : (now - last) / 1000, jump = last === undefined || dt > 1 || dt < 0 || state.stairs?.floor !== floor;
      last = now;
      floor = state.stairs?.floor;
      for (const w of list) {
        const open = state.windows.includes(w.room), blind = w.room === 'kitchen' && cloth.length > 0;
        if (open !== w.open || jump) {
          Object.assign(w, { open, since: jump ? -Infinity : now, from: w.sashes.map((s) => s.angle) });
          if (blind) up0 = Math.max(0, rolled);
        }
        const t = (now - w.since) / 1000;
        if (!open && !w.bare && !(blind && rolled > 0)) continue;
        const bodies = open ? [...state.players.filter((p) => !p.hidden && !p.ghost).map((p) => ({ id: p.character as string, x: p.x, z: p.z })),
          ...state.sebi && !state.sebi.away && !state.sebi.ceiling ? [{ id: 'sebi', x: state.sebi.x, z: state.sebi.z }] : []] : [];
        w.sashes.forEach((s, i) => {
          if (!open) { s.angle = w.from[i] * (1 - smooth(t, 0, AIRING.shut)); return; }
          const wind = Math.sin(now / 1000 * 1.1 + i * 2.1) * .6 + Math.sin(now / 1000 * 2.3 + i) * .4;
          const free = AIRING.angles[w.room][i] + wind * AIRING.sway;
          let goal = w.from[i] + (free - w.from[i]) * smooth(t - (blind ? AIRING.blind * .8 : 0), 0, AIRING.open), held = false;
          for (const at of bodies) {
            const along = (s.hinge - at.z) * s.sign, out = (at.x - w.plane) * w.inward;
            if (out <= 0 || Math.hypot(along, out) > s.width + .6) { s.behind.delete(at.id); continue; }
            // On which side of it they came.
            if (!s.behind.has(at.id) || s.angle < .15) s.behind.set(at.id, s.angle >= .15 && Math.atan2(out, along) < s.angle);
            // Past the end of its swing: it falls back behind them.
            if (s.behind.get(at.id) && Math.atan2(out, along) > AIRING.most) s.behind.set(at.id, false);
            const to = givesWay(goal, s.width, along, out, s.behind.get(at.id)!);
            held ||= to !== goal;
            goal = to;
          }
          // At once out of somebody's way, back at its own pace.
          s.angle = held && !jump && Math.abs(goal - free) > Math.abs(s.angle - free) || jump ? goal : THREE.MathUtils.clamp(goal, s.angle - 1.8 * dt, s.angle + 1.8 * dt);
        });
        // Up before the sashes come, down after they are home.
        if (blind) roll(open ? up0 + (1 - up0) * smooth(t, 0, AIRING.blind) : up0 * (1 - smooth(t - AIRING.shut, 0, AIRING.blind)));
        show(w);
      }
    },
    /** The outline of a USE target: the window as it stands open, in the flat's own space. */
    shape(room: string) {
      const w = list.find((it) => it.room === room);
      if (!w) return undefined;
      const was = w.sashes.map((s) => s.angle), at: number[] = [];
      w.sashes.forEach((s, i) => { s.angle = AIRING.angles[room][i]; });
      show(w);
      root.updateMatrixWorld(true);
      const add = (geometry: THREE.BufferGeometry, world: THREE.Matrix4) => {
        const p = geometry.getAttribute('position'), index = geometry.index!;
        for (let i = 0; i < index.count; i++) at.push(...v.fromBufferAttribute(p, index.getX(i)).applyMatrix4(world).toArray());
      };
      for (const { mesh, bare } of w.panes) add(bare, mesh.matrixWorld);
      for (const s of w.sashes) for (const leaf of s.pivot.children) add((leaf as THREE.Mesh).geometry, leaf.matrixWorld);
      w.sashes.forEach((s, i) => { s.angle = was[i]; });
      show(w);
      return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    },
    /** Drawn once ahead of the round (world.ts prepare()). */
    prepare() { for (const w of list) { for (const s of w.sashes) s.angle ||= 1e-4; show(w); } },
    /** Shut (the win scene). */
    still() { roll(0); for (const w of list) { for (const s of w.sashes) s.angle = 0; w.open = false; w.since = -Infinity; show(w); } },
    dispose() { for (const geometry of made) geometry.dispose(); },
    /** For the tests. */
    list,
  };
}
export type Windows = ReturnType<typeof createWindows>;
