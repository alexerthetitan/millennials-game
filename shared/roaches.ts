// M-051, floor 3: the cockroaches on the digits and the rats after a wrong code, on both screens. The rules are in
// server/puzzles.ts (Lock); here everything follows from the snapshot and its tick, so every screen shows the same.
import * as THREE from 'three';
import { HZ, RATS } from './constants.ts';
import { darken, underneath } from './decor/critters.ts';
import { onStairs, roomAt, type Point, type RoomId } from './level/apartment.ts';
import { digitSpot } from './level/digits.ts';
import { throughWall } from './level/motion.ts';
import type { MistakeView, Player } from './protocol.ts';
import { poseAt, type AnimalKind, type Gait, type Real } from './real/models.ts';
import { prop } from './redroom.ts';

const COUNT = 64, SIZE = 3, GOLDEN = 2.39996;
/** Half the patch, and how far they run from it. */
const WIDE = .27, HIGH = .34, FLEE = .75;
const matrix = new THREE.Matrix4(), right = new THREE.Vector3(), up = new THREE.Vector3(), tall = new THREE.Vector3(), ahead = new THREE.Vector3(), at = new THREE.Vector3();

/** One mesh for each pose (poseAt()), and last the dark under them all. */
function animals(real: Real, kind: Exclude<AnimalKind, 'ratface'>, gait: Gait, count: number, material: THREE.Material, dark: THREE.Material) {
  return [...real.animal(kind, gait), underneath(kind)].map((geometry, i, all) => {
    const mesh = new THREE.InstancedMesh(geometry, i < all.length - 1 ? material : dark, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    return mesh;
  });
}
function add(meshes: readonly THREE.InstancedMesh[], pose: number, size: number) {
  right.crossVectors(up, ahead).normalize();
  matrix.makeBasis(right.multiplyScalar(size), tall.copy(up).multiplyScalar(size), ahead.multiplyScalar(size)).setPosition(at);
  for (const mesh of [meshes[pose], meshes[meshes.length - 1]]) mesh.setMatrixAt(mesh.count++, matrix);
}

/** After the last add(): a pose nobody wears costs no draw call. */
const sent = (meshes: readonly THREE.InstancedMesh[]) => { for (const mesh of meshes) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = mesh.visible; } };

/** The crawling patches: one for each digit. */
export function createPatches(phone: boolean, real: Real) {
  const group = new THREE.Group(), material = prop({ vertexColors: true }, phone, .5), dark = darken();
  material.color.multiplyScalar(phone ? .85 : .9);
  const patches = [0, 1, 2].map(() => {
    const own = new THREE.Group(), meshes = animals(real, 'roach', 'walk', COUNT, material, dark);
    // Over the digit's own paint.
    meshes[meshes.length - 1].renderOrder = 2;
    let drawn = true;
    for (const mesh of meshes) {
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.2);
      mesh.onBeforeRender = () => { drawn = true; };
      own.add(mesh);
    }
    group.add(own);
    return { own, meshes, room: undefined as RoomId | undefined, spot: undefined as number | undefined, gone: 0, seen() { const was = drawn; drawn = false; return was; } };
  });
  let last = 0;
  return {
    group,
    /** `t`: seconds. `list`: the rooms and how far off the digit they are (0 to 1). */
    update(list: readonly { room: RoomId; spot: number; gone: number }[], t: number) {
      const dt = Math.min(.25, Math.max(0, t - last));
      last = t;
      patches.forEach((patch, k) => {
        const now = list[k];
        if (now?.room !== patch.room || now?.spot !== patch.spot) {
          patch.room = now?.room;
          patch.spot = now?.spot;
          patch.gone = now?.gone ?? 0;
          if (now) { const { x, y, z, normal } = digitSpot(now); patch.own.position.set(x, y, z); patch.own.rotation.y = Math.atan2(normal.x, normal.z); }
        }
        if (!now) return;
        patch.gone += (now.gone - patch.gone) * Math.min(1, dt * 6);
        // Only a patch that a camera drew since the last time is worth moving (an empty one is not drawn at all).
        if (!patch.seen() && patch.meshes.some((mesh) => mesh.count)) return;
        for (const mesh of patch.meshes) mesh.count = 0;
        for (let i = 0; i < COUNT; i++) {
          const out = Math.sqrt((i + .5) / COUNT), turn = i * GOLDEN + k, pace = .55 + (i % 7) * .13, phase = t * pace + i * 1.7;
          // The outer ones run first; at the end they are in the cracks.
          const run = Math.max(0, Math.min(1, patch.gone * 1.5 - (1 - out) * .5)), far = run * run * (3 - 2 * run) * FLEE;
          if (run >= 1) continue;
          const wx = Math.cos(phase) * .035, wy = Math.sin(phase * 1.3 + i) * .035;
          up.set(0, 0, 1);
          at.set(Math.cos(turn) * (out * WIDE + far) + wx, Math.sin(turn) * (out * HIGH + far) + wy, .002 + (i % 3) * .002);
          if (run > .04 && now.gone >= patch.gone - .02) ahead.set(Math.cos(turn), Math.sin(turn), 0);
          else ahead.set(-Math.sin(phase), Math.cos(phase * 1.3 + i) * 1.3, 0);
          if (ahead.lengthSq() < 1e-4) ahead.set(0, 1, 0);
          ahead.normalize();
          // They crawl a little, stop, crawl on; the ones that flee run.
          const flees = run > .04, moving = flees || Math.sin(t * .7 + i * 2.1) > .1;
          add(patch.meshes, poseAt('roach', { moving, gone: t * (flees ? .5 : .1) + i * .037, time: t + i * .9 }), SIZE * (1 - run * .5));
        }
        sent(patch.meshes);
      });
    },
    show(on: boolean, seen: ReadonlySet<RoomId> | undefined) { for (const { own, room } of patches) own.visible = on && !!room && (!seen || seen.has(room)); },
    dispose() { for (const { meshes } of patches) for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose(); } material.dispose(); dark.dispose(); },
  };
}

/** What is left of every torch `t` seconds after a wrong code. `calm`: a plain fade. */
export function torchAfter(t: number, calm = false) {
  const end = RATS.darkTicks / HZ;
  if (t < 0 || t >= end) return 1;
  if (calm) return Math.max(0, 1 - t / .7, 1 - (end - t) / .7);
  if (t < .45) return [1, .25, .8, .1, .5, 0][Math.floor(t / .075)] ?? 0;
  return t > end - .3 ? [.5, .1, .7, .9][Math.floor((t - end + .3) / .075)] ?? 1 : 0;
}

interface Run { from: Point; by: Point; to: Point; room: RoomId; wait: number; speed: number }
/** How far it is from `p` to a wall in each of 24 directions, longest first. */
const rays = (p: Point) => Array.from({ length: 24 }, (_, i) => {
  const dx = Math.cos(i / 24 * Math.PI * 2), dz = Math.sin(i / 24 * Math.PI * 2);
  let far = 0;
  while (far < 4.5 && !throughWall(p, { x: p.x + dx * (far + .35), z: p.z + dz * (far + .35), w: 0, d: 0 })) far += .15;
  return { dx, dz, far };
}).sort((a, b) => b.far - a.far);
/** From the corners at whoever is in the flat, past their feet and away: the same runs on every screen. */
export function ratRuns(n: number, at: readonly Point[]): Run[] {
  let seed = n * 7919 + 13;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const who = at.filter((p) => !onStairs(p)).map((p) => ({ p, room: roomAt(p), ways: rays(p).filter((ray, i) => i < 3 || i < 8 && ray.far > 1.2) }));
  if (!who.length) return [];
  return Array.from({ length: RATS.count }, (_, i) => {
    const { p, room, ways } = who[i % who.length], way = ways[Math.floor(random() * ways.length)];
    // Out again another way, if there is one; else on past them.
    const others = ways.filter((o) => o.dx * way.dx + o.dz * way.dz < .2), away = others[Math.floor(random() * others.length)] ?? way;
    const side = (random() < .5 ? -1 : 1) * (.2 + random() * .12), end = (o: typeof way) => ({ x: p.x + o.dx * o.far + (random() - .5) * .2, z: p.z + o.dz * o.far + (random() - .5) * .2 });
    return { from: end(way), by: { x: p.x - way.dz * side, z: p.z + way.dx * side }, to: end(away), room, wait: .35 + random() * .9, speed: 2.2 + random() };
  });
}

/** The rats of a wrong code. */
export function createRats(phone: boolean, real: Real) {
  // Xer: with the light out they are as dark as the room, only the eyes show.
  const group = new THREE.Group(), material = prop({ vertexColors: true }, phone, .035), dark = darken(), eyes = new THREE.MeshBasicMaterial({ color: phone ? '#ff5a3c' : '#a02a1c' });
  material.color.multiplyScalar(phone ? 2.2 : 2);
  const meshes = animals(real, 'rat', 'run', RATS.count, material, dark), glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(.036, .009).translate(0, .056, .09), eyes, RATS.count);
  glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const mesh of [...meshes, glow]) { mesh.frustumCulled = false; group.add(mesh); }
  group.visible = false;
  let of: number | undefined, runs: Run[] = [], on = false;
  return {
    group,
    update(slip: MistakeView | undefined, players: readonly Player[], t: number, none: boolean) {
      const since = slip?.kind === 'lock' ? t - slip.tick / HZ : Infinity;
      on = since < RATS.darkTicks / HZ + 1 && !none;
      if (!on) { of = undefined; return; }
      if (of !== slip!.tick) { of = slip!.tick; runs = ratRuns(slip!.n, players.filter((p) => !p.ghost && p.connected).map((p) => ({ x: p.x, z: p.z }))); }
      for (const mesh of [...meshes, glow]) mesh.count = 0;
      up.set(0, 1, 0);
      for (const [i, { from, by, to, wait, speed }] of runs.entries()) {
        const first = Math.hypot(by.x - from.x, by.z - from.z), second = Math.hypot(to.x - by.x, to.z - by.z), gone = (since - wait) * speed;
        if (gone <= 0 || gone >= first + second) continue;
        const [a, b, k] = gone < first ? [from, by, gone / first] : [by, to, (gone - first) / (second || 1)];
        const sway = Math.sin(gone * 5 + i) * .03, dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz) || 1;
        at.set(a.x + dx * k - dz / far * sway, .002, a.z + dz * k + dx / far * sway);
        ahead.set(dx / far, 0, dz / far);
        add(meshes, poseAt('rat', { moving: true, gone: gone + i * .1, time: 0 }, 'run'), 1.35);
        glow.setMatrixAt(glow.count++, matrix);
      }
      sent([...meshes, glow]);
    },
    show(seen: ReadonlySet<RoomId> | undefined) { group.visible = on && (!seen || runs.some((run) => seen.has(run.room))); },
    dispose() { for (const mesh of [...meshes, glow]) { mesh.geometry.dispose(); mesh.dispose(); } material.dispose(); dark.dispose(); eyes.dispose(); },
  };
}
