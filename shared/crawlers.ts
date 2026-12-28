// M-105 (Xer): on floor 3 the cockroaches sometimes run across a player's own face, and a rat on their shoulder puts its head into a
// corner of the picture. Drawn with the flat, right before the eye; what decides when is client/crawl.ts. Nothing in the game changes.
import * as THREE from 'three';
import { poseBetween, type AnimalKind, type Real } from './real/models.ts';
import { prop } from './redroom.ts';

/** The picture is laid out `far` metres before the eye and drawn `near` times as far and as large, before anything of the flat. */
const FAR = .2, NEARER = .4;
const LOOK = { roach: { size: 2, speed: .2 }, rat: { size: 1.75 } } as const;
export const MOST = 3;
/** Seconds: the rat comes, stays, is gone. */
export const PEEK = { come: .7, stay: 2.6, go: .3 } as const;
type P = readonly [x: number, y: number];
export interface Crawl { from: P; by: P; to: P; wait: number; /** Where on the way it stops for a moment, and how long. */ stop: number; rest: number; speed: number }

/** Across the picture from one edge to another, beside its middle. `wide`: its width to its height. In halves of its height. */
export function crawls(count: number, wide: number, random: () => number): Crawl[] {
  const side = Math.floor(random() * 4);
  return Array.from({ length: count }, (_, i) => {
    const edge = (k: number): P => { const along = (random() - .5) * 1.3; return k % 4 === 0 ? [-wide - .35, along] : k % 4 === 1 ? [along * wide, 1.35] : k % 4 === 2 ? [wide + .35, along] : [along * wide, -1.35]; };
    const turn = random() * Math.PI * 2, off = .25 + random() * .4;
    return { from: edge(side), by: [Math.cos(turn) * off * wide, Math.sin(turn) * off], to: edge(side + 1 + Math.floor(random() * 3)), wait: i * (.35 + random() * .5), stop: .35 + random() * .3, rest: random() < .6 ? .3 + random() * .5 : 0, speed: LOOK.roach.speed * (.85 + random() * .5) };
  });
}
/** A bend through its middle point. */
const bend = ({ from, by, to }: Crawl, k: number): P => {
  const m = [0, 1].map((c) => 2 * by[c] - (from[c] + to[c]) / 2);
  return [0, 1].map((c) => (1 - k) ** 2 * from[c] + 2 * k * (1 - k) * m[c] + k * k * to[c]) as unknown as P;
};

/** One animal whose movement flows from each pose into the next: this close, the herds' steps would show. */
function animal(real: Real, kind: AnimalKind, material: THREE.Material) {
  const poses = real.animal(kind), geometry = new THREE.BufferGeometry(), mesh = new THREE.Mesh(geometry, material);
  let of: THREE.BufferAttribute | undefined;
  mesh.frustumCulled = false;
  const place = (n: number) => poses[n].getAttribute('position') as THREE.BufferAttribute;
  /** Its file has come (or the stand-in is all there is yet). */
  function dress() {
    if (of === place(0)) return;
    of = place(0);
    geometry.dispose();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(of.array), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', poses[0].getAttribute('color'));
    geometry.setIndex(poses[0].index);
  }
  dress();
  return {
    mesh, dress,
    pose(step: Parameters<typeof poseBetween>[1]) {
      dress();
      const [a, b, k] = poseBetween(kind, step), from = place(a).array, to = place(b).array, now = geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < now.array.length; i++) now.array[i] = from[i] + (to[i] - from[i]) * k;
      now.needsUpdate = true;
    },
    dispose() { for (const pose of poses) pose.dispose(); geometry.dispose(); },
  };
}

export function createCrawlers(real: Real) {
  const group = new THREE.Group(), skin = prop({ vertexColors: true }, true, .55), fur = prop({ vertexColors: true }, true, .4);
  skin.color.multiplyScalar(1.5);
  fur.color.multiplyScalar(1.7);
  const roaches = Array.from({ length: MOST }, () => animal(real, 'roach', skin)), rat = animal(real, 'rat', fur);
  const right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3(), at = new THREE.Vector3(), basis = new THREE.Matrix4();
  group.name = 'crawlers';
  group.visible = false;
  for (const { mesh } of [...roaches, rat]) { mesh.matrixAutoUpdate = false; group.add(mesh); }
  let paths: (Crawl | undefined)[] = [], peek = 0, side = 1, since = 0, on = false;
  /** M-129: where each was in the last picture, and those that have been brushed off: from where, which way, since when. */
  const seen: ({ x: number; y: number; k: number } | undefined)[] = [], flung: ({ x: number; y: number; k: number; vx: number; vy: number; at: number } | undefined)[] = [];
  /** `ahead` and `up` are set: a right-handed animal of `size` at `at`. */
  function put(mesh: THREE.Mesh, size: number) {
    ahead.normalize();
    right.crossVectors(up, ahead).normalize();
    up.crossVectors(ahead, right);
    const s = size * NEARER;
    mesh.matrix.copy(basis.makeBasis(right.multiplyScalar(s), up.multiplyScalar(s), ahead.multiplyScalar(s)).setPosition(at.multiplyScalar(NEARER)));
    mesh.visible = true;
  }
  return {
    group,
    get on() { return on; },
    /** `now`: seconds, the clock of frame(). `wide`: the picture's width to its height. */
    roaches(count: number, now: number, wide: number, random = Math.random) { paths = crawls(Math.min(MOST, count), wide, random); seen.length = flung.length = 0; peek = 0; since = now; on = true; },
    /** M-129: as many as this on their way: whichever is gone, another follows. */
    keep(count: number, now: number, wide: number, random = Math.random) {
      if (!on || peek) { this.roaches(count, now, wide, random); return; }
      let some = roaches.filter((_, i) => paths[i] && !flung[i]).length;
      for (let i = 0; i < MOST && some < count; i++) if (!paths[i]) { paths[i] = { ...crawls(1, wide, random)[0], wait: now - since }; some++; }
    },
    /** M-129: the one nearest the middle of the picture flies off, or all of them. False: none is in it yet. */
    fling(all: boolean, now: number, wide: number, random = Math.random) {
      const there = roaches.flatMap((_, i) => { const at = seen[i]; return paths[i] && !flung[i] && at && Math.abs(at.x) < wide * .92 && Math.abs(at.y) < .92 ? [{ i, at }] : []; }).sort((a, b) => Math.hypot(a.at.x / wide, a.at.y) - Math.hypot(b.at.x / wide, b.at.y));
      for (const { i, at } of all ? there : there.slice(0, 1)) {
        const turn = Math.atan2(at.y, at.x) + (random() - .5) * .8, fast = 5.5 + random() * 1.5;
        flung[i] = { ...at, vx: Math.cos(turn) * fast, vy: Math.sin(turn) * fast, at: now };
      }
      // Whoever was still outside, or half in at the edge, turns back.
      if (all) roaches.forEach((_, i) => { if (paths[i] && !flung[i]) { const at = seen[i], away = at && Math.hypot(at.x, at.y) || 1; if (at) flung[i] = { ...at, vx: at.x / away * 4, vy: at.y / away * 4, at: now }; else paths[i] = undefined; } });
      return there.length > 0;
    },
    /** From the lower left (-1) or right (1) corner. */
    rat(from: -1 | 1, now: number) { paths = []; peek = 1; side = from; since = now; on = true; },
    stop() { on = false; },
    /** Before the picture is drawn, the camera where it will be. */
    frame(camera: THREE.PerspectiveCamera, now: number) {
      group.visible = on;
      if (!on) return;
      const t = now - since, high = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * FAR;
      group.position.copy(camera.position);
      group.quaternion.copy(camera.quaternion);
      let left = 0;
      roaches.forEach(({ mesh, pose }, i) => {
        const path = paths[i];
        mesh.visible = false;
        if (!path) { seen[i] = flung[i] = undefined; return; }
        const off = flung[i];
        if (off) {
          const s = now - off.at, x = off.x + off.vx * s, y = off.y + off.vy * s;
          if (Math.abs(x) > camera.aspect + .5 || Math.abs(y) > 1.5) { paths[i] = seen[i] = flung[i] = undefined; return; }
          left++;
          const [ax, ay] = bend(path, off.k + .01), [bx, by] = bend(path, off.k), spin = (off.vx > 0 ? -1 : 1) * s * 13;
          ahead.set(ax - bx, ay - by, 0).normalize().applyAxisAngle(up.set(0, 0, 1), spin);
          up.set(Math.sin(s * 9) * .7, .3, Math.cos(s * 9)).normalize();
          at.set(x * high, y * high, -FAR);
          pose({ moving: true, gone: s * .5, time: t + i });
          put(mesh, LOOK.roach.size);
          return;
        }
        const long = high * (Math.hypot(path.by[0] - path.from[0], path.by[1] - path.from[1]) + Math.hypot(path.to[0] - path.by[0], path.to[1] - path.by[1])), whole = long / path.speed, run = t - path.wait, halt = whole * path.stop;
        const moving = run < halt || run > halt + path.rest, k = (run < halt ? run : Math.max(halt, run - path.rest)) / whole;
        if (k >= 1) { paths[i] = seen[i] = undefined; return; }
        left++;
        if (run <= 0) return;
        const [x, y] = bend(path, k), [ax, ay] = bend(path, k + .01), sway = Math.sin(k * 19 + i * 2) * .16;
        seen[i] = { x, y, k };
        ahead.set(ax - x, ay - y, 0).normalize();
        ahead.applyAxisAngle(up.set(0, 0, 1), sway);
        // Its back to the eye, tipped a little: that is what one knows it by.
        up.set(Math.sin(k * 7 + i) * .25, .3, 1).normalize();
        at.set(x * high, y * high, -FAR);
        pose({ moving, gone: k * long / LOOK.roach.size, time: t + i });
        put(mesh, LOOK.roach.size);
      });
      rat.mesh.visible = false;
      const gone = t - PEEK.come - PEEK.stay;
      if (peek && gone < PEEK.go) {
        left++;
        const ease = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
        // A little, a look, then all of its head.
        const out = Math.max(.45 * ease(t / .35), ease((t - .45) / (PEEK.come - .3))) * (1 - ease(gone / PEEK.go)), wide = high * camera.aspect;
        // It sniffs about, then turns to the face beside it.
        const look = ease((t - 1.6) / .35), nod = Math.sin(t * 5.3) * .05 + Math.sin(t * 2.1) * .07;
        ahead.set(-side * (.85 - .3 * look), .16 + nod, .28 + .5 * look + Math.sin(t * 1.7) * .1).normalize();
        up.set(side * .12, 1, .1);
        // Where its nose is.
        at.set(side * (wide * 1.02 + .06 - out * (.06 + wide * .4)), -high * (.66 + .16 * look + .5 * (1 - out)), -FAR * 1.05).addScaledVector(ahead, -.112 * LOOK.rat.size);
        at.y -= .031 * LOOK.rat.size;
        rat.pose({ moving: false, gone: 0, time: t });
        put(rat.mesh, LOOK.rat.size);
      }
      if (!left) group.visible = on = false;
    },
    /** world.prepare(): in the picture once, to compile and upload. */
    prepare() { group.visible = true; for (const { mesh, dress } of [...roaches, rat]) { dress(); mesh.visible = true; } },
    dispose() { for (const one of [...roaches, rat]) one.dispose(); skin.dispose(); fur.dispose(); },
  };
}
export type Crawlers = ReturnType<typeof createCrawlers>;
