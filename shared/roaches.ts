// M-051, floor 3: the cockroaches on the digits and the rats after a wrong code, on both screens. The rules are in
// server/puzzles.ts (Lock); here everything follows from the snapshot and its tick, so every screen shows the same.
import * as THREE from 'three';
import { HZ, RATS } from './constants.ts';
import { rat, roach } from './decor/critters.ts';
import { onStairs, roomAt, type Point, type RoomId } from './level/apartment.ts';
import { digitSpot } from './level/digits.ts';
import { throughWall } from './level/motion.ts';
import type { MistakeView, Player } from './protocol.ts';
import { prop } from './redroom.ts';

const COUNT = 64, SIZE = 3, GOLDEN = 2.39996;
/** Half the patch, and how far they run from it. */
const WIDE = .27, HIGH = .34, FLEE = .75;
const matrix = new THREE.Matrix4(), right = new THREE.Vector3(), up = new THREE.Vector3(), tall = new THREE.Vector3(), ahead = new THREE.Vector3(), at = new THREE.Vector3();

function animals(shape: (pose: 0 | 1) => THREE.BufferGeometry, count: number, material: THREE.Material) {
  return ([0, 1] as const).map((pose) => {
    const mesh = new THREE.InstancedMesh(shape(pose), material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    return mesh;
  });
}
function add(mesh: THREE.InstancedMesh, size: number) {
  right.crossVectors(up, ahead).normalize();
  matrix.makeBasis(right.multiplyScalar(size), tall.copy(up).multiplyScalar(size), ahead.multiplyScalar(size)).setPosition(at);
  mesh.setMatrixAt(mesh.count++, matrix);
}

/** The crawling patches: one for each digit. */
export function createPatches(phone: boolean) {
  const group = new THREE.Group(), material = prop({ vertexColors: true }, phone, .5);
  material.color.multiplyScalar(phone ? 1.3 : 1.1);
  const patches = [0, 1, 2].map(() => {
    const own = new THREE.Group(), meshes = animals(roach, COUNT, material);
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
        const [a, b] = patch.meshes;
        if (!patch.seen() && a.count + b.count) return;
        a.count = b.count = 0;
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
          add((Math.floor(t * (6 + run * 14) + i) % 2 ? a : b), SIZE * (1 - run * .5));
        }
        for (const mesh of patch.meshes) mesh.instanceMatrix.needsUpdate = true;
      });
    },
    show(on: boolean, seen: ReadonlySet<RoomId> | undefined) { for (const { own, room } of patches) own.visible = on && !!room && (!seen || seen.has(room)); },
    dispose() { for (const { meshes } of patches) for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose(); } material.dispose(); },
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
export function createRats(phone: boolean) {
  const group = new THREE.Group(), material = prop({ vertexColors: true }, phone, .5), eyes = new THREE.MeshBasicMaterial({ color: phone ? '#ff5a3c' : '#a02a1c' });
  material.color.multiplyScalar(phone ? 2.2 : 2);
  const meshes = animals(rat, RATS.count, material), glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(.036, .009).translate(0, .056, .09), eyes, RATS.count);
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
        at.set(a.x + dx * k - dz / far * sway, .002 + Math.abs(Math.sin(gone * 9)) * .02, a.z + dz * k + dx / far * sway);
        ahead.set(dx / far, 0, dz / far);
        const mesh = meshes[Math.floor(gone * 7 + i) % 2];
        add(mesh, 1.35);
        glow.setMatrixAt(glow.count++, matrix);
      }
      for (const mesh of [...meshes, glow]) mesh.instanceMatrix.needsUpdate = true;
    },
    show(seen: ReadonlySet<RoomId> | undefined) { group.visible = on && (!seen || runs.some((run) => seen.has(run.room))); },
    dispose() { for (const mesh of [...meshes, glow]) { mesh.geometry.dispose(); mesh.dispose(); } material.dispose(); eyes.dispose(); },
  };
}
