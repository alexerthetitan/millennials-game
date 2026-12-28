// M-159: he burns in the light like a vampire: cracks that glow in his skin and holes that smoulder in his clothes, a second picture over
// his own (nothing of his materials changes), and the smoke and embers that come off him. Smoke and embers are one mesh each; where a
// puff was born is read from where he was then, so it stays behind him when he moves.
import * as THREE from 'three';
import type { Body } from '../opening/body.ts';
import { drawn, rnd } from './props.ts';

/** Smoke is of two kinds: soot, which only takes light away from what is behind it, and a paler haze over it (the later puffs). To the
 *  TV's effects both are nearly see-through (`THIN`): from a tenth on they would take each puff for a surface of its own and cut its outline
 *  into the wall's shade (shared/gpu/wall.ts sceneOutputs). */
const SOOT = 130, PUFFS = 330, THIN = .098, SPARKS = 70, SIZE = 1024;
/** Where it comes off him, and how much: his shoulders, head and hands most. */
const FROM = ['LeftUpperArm', 'RightUpperArm', 'Head', 'LeftHand', 'RightHand', 'LeftLowerArm', 'RightLowerArm', 'UpperChest', 'LeftUpperArm', 'RightUpperArm', 'LeftLowerLeg', 'RightLowerLeg'] as const;
const { smoothstep: ss, lerp } = THREE.MathUtils;

/** `draw` at a place and wherever it comes in again over an edge: the picture goes on without a seam when it repeats. */
function round(x: number, y: number, r: number, draw: (x: number, y: number) => void) {
  for (const i of [-SIZE, 0, SIZE]) for (const k of [-SIZE, 0, SIZE]) if (x + i > -r && x + i < SIZE + r && y + k > -r && y + k < SIZE + r) draw(x + i, y + k);
}
function lines(c: CanvasRenderingContext2D, count: number, wide: number, long: number) {
  c.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    let x = rnd(i, 1) * SIZE, y = rnd(i, 2) * SIZE, a = rnd(i, 3) * 7;
    const way: [number, number][] = [[x, y]];
    for (let k = 0; k < 9; k++) { a += (rnd(i * 9 + k, 4) - .5) * 1.9; x += Math.cos(a) * long; y += Math.sin(a) * long; way.push([x, y]); }
    for (const [w, colour] of [[9, 'rgba(18,6,3,.55)'], [5.5, 'rgba(255,60,0,.35)'], [2.2, '#ff6a14'], [.9, '#ffe0a0']] as const) {
      c.strokeStyle = colour; c.lineWidth = w * wide;
      c.beginPath(); way.forEach(([px, py], n) => { if (n) c.lineTo(px, py); else c.moveTo(px, py); }); c.stroke();
    }
  }
}
function blots(c: CanvasRenderingContext2D, count: number, least: number, most: number, seed: number, rings: readonly (readonly [number, string])[]) {
  for (let i = 0; i < count; i++) {
    const x = rnd(i, seed) * SIZE, y = rnd(i, seed + 1) * SIZE, r = lerp(least, most, rnd(i, seed + 2) ** 2);
    round(x, y, r, (x, y) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      for (const [at, colour] of rings) g.addColorStop(at, colour);
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  }
}
/** Burnt through, no two alike: torn edges that still glow, here more, there less. */
function holes(c: CanvasRenderingContext2D, count: number) {
  c.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    const r = lerp(7, 38, rnd(i, 32) ** 2.2), long = lerp(.55, 1.5, rnd(i, 33)), turn = rnd(i, 34) * 6;
    const rim: [number, number][] = Array.from({ length: 26 }, (_, k) => {
      const a = k / 26 * Math.PI * 2, far = r * (.62 + .5 * rnd(i * 26 + k, 35) + .3 * Math.sin(a * 2 + i) + .18 * Math.sin(a * 5 + i * 3)), u = Math.cos(a) * far * long, v = Math.sin(a) * far;
      return [u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)];
    });
    round(rnd(i, 30) * SIZE, rnd(i, 31) * SIZE, r * 2.5, (x, y) => {
      const path = (from: number, count: number) => { c.beginPath(); for (let k = 0; k <= count; k++) { const [px, py] = rim[(from + k) % 26]; if (k) c.lineTo(x + px, y + py); else c.moveTo(x + px, y + py); } };
      path(0, 26); c.strokeStyle = 'rgba(16,8,5,.7)'; c.lineWidth = 12; c.stroke(); c.fillStyle = 'rgba(7,4,3,.97)'; c.fill();
      const from = Math.floor(rnd(i, 36) * 26), length = 9 + Math.floor(rnd(i, 37) * 15);
      for (const [w, colour] of [[6, 'rgba(255,50,0,.4)'], [2.6, '#ff5c10'], [1, '#ffc060']] as const) { path(from, length); c.strokeStyle = colour; c.lineWidth = w; c.stroke(); }
    });
  }
}
/** Metres of cloth its picture covers, and the three ways it is laid on him: from the front and the back, from the sides, from above. */
const COVERS = .95, LAID = [[0, 1, 2], [2, 1, 0], [0, 2, 1]] as const;
/** The shape of `mesh` three times, each with the picture laid on by the place on the body as it stands at rest, and seen only where it
 *  looks that way: nothing ends at a seam of the clothes' own texture. `body` is at rest. */
function laid(mesh: THREE.SkinnedMesh) {
  const { geometry } = mesh, { count } = geometry.attributes.position, index = geometry.index!, spots: THREE.Vector3[] = [], same: number[] = [], known = new Map<string, number>(), out: THREE.Vector3[] = [];
  mesh.skeleton.update();
  for (let i = 0; i < count; i++) {
    const p = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), key = p.toArray().map((v) => Math.round(v * 2000)).join();
    spots.push(p); out.push(new THREE.Vector3());
    if (!known.has(key)) known.set(key, i);
    same.push(known.get(key)!);
  }
  const u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let f = 0; f < index.count; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(f + k));
    u.subVectors(spots[b], spots[a]).cross(v.subVectors(spots[c], spots[a]));
    for (const i of [a, b, c]) out[same[i]].add(u);
  }
  for (const it of out) it.normalize();
  return LAID.map(([across, up, facing], n) => {
    const uv = new Float32Array(count * 2), seen = new Float32Array(count * 4).fill(1);
    for (let i = 0; i < count; i++) {
      const p = spots[i], way = out[same[i]].getComponent(facing);
      uv.set([p.getComponent(across) / COVERS + n * .37 + (way < 0 ? .5 : 0), p.getComponent(up) / COVERS + n * .23], i * 2);
      seen[i * 4 + 3] = ss(Math.abs(way), .35, .62);
    }
    const it = new THREE.BufferGeometry();
    Object.assign(it.attributes, geometry.attributes); it.morphAttributes = geometry.morphAttributes; it.morphTargetsRelative = geometry.morphTargetsRelative;
    it.setIndex(index); it.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); it.setAttribute('color', new THREE.BufferAttribute(seen, 4));
    return it;
  });
}
const picture = (draw: (c: CanvasRenderingContext2D) => void) => { const it = drawn(SIZE, SIZE, draw); it.flipY = false; return it; };

/** `count` quads that face the camera, with a colour and an opacity each. */
function quads(count: number, map: THREE.Texture, look: THREE.MeshBasicMaterialParameters) {
  const geometry = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(count * 12), 3), tint = new THREE.BufferAttribute(new Float32Array(count * 16), 4);
  const uv = new Float32Array(count * 8), index: number[] = [];
  for (let i = 0; i < count; i++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)); }
  at.setUsage(THREE.DynamicDrawUsage); tint.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', at); geometry.setAttribute('color', tint); geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, fog: false, ...look }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), p = new THREE.Vector3();
  return {
    mesh,
    facing(camera: THREE.Camera) { camera.updateMatrixWorld(); camera.matrixWorld.extractBasis(x, y, z); },
    put(i: number, where: THREE.Vector3, size: number, turn: number, r: number, g: number, b: number, a: number) {
      const cos = Math.cos(turn) * size / 2, sin = Math.sin(turn) * size / 2;
      ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([u, v], k) => {
        p.copy(where).addScaledVector(x, u * cos - v * sin).addScaledVector(y, u * sin + v * cos);
        at.setXYZ(i * 4 + k, p.x, p.y, p.z); tint.setXYZW(i * 4 + k, r, g, b, a);
      });
    },
    sent() { at.needsUpdate = tint.needsUpdate = true; },
  };
}

export type Fire = ReturnType<typeof createFire>;
export function createFire() {
  const root = new THREE.Group();
  // White everywhere, only the opacity has the shape: a canvas would darken the thin edge.
  const soft = (size: number, how: (x: number, y: number, r: number) => number, solid = false) => {
    const data = new Uint8Array(size * size * 4).fill(255);
    for (let i = 0; i < size * size; i++) { const x = (i % size + .5) / size * 2 - 1, y = (Math.floor(i / size) + .5) / size * 2 - 1; const k = 255 * Math.max(0, how(x, y, Math.hypot(x, y))); if (solid) data.fill(k, i * 4, i * 4 + 3); else data[i * 4 + 3] = k; }
    const it = new THREE.DataTexture(data, size, size);
    it.magFilter = it.minFilter = THREE.LinearFilter;
    it.needsUpdate = true;
    return it;
  };
  // Not a ball: lumps.
  const lumps = (x: number, y: number, r: number) => (1 - ss(r, .15, .97)) * (.62 + .22 * Math.sin(x * 5 + 2 * Math.sin(y * 4)) + .16 * Math.sin(y * 9 + 3 * Math.sin(x * 6 + 1)));
  const spark = soft(24, (_x, _y, r) => 1 - ss(r, .2, .95));
  const smoke = quads(PUFFS - SOOT, soft(96, lumps), {}), embers = quads(SPARKS, spark, { blending: THREE.AdditiveBlending });
  // What is behind it, less its colour.
  const soot = quads(SOOT, soft(96, lumps, true), { opacity: .05, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  root.add(soot.mesh, smoke.mesh, embers.mesh);
  const over = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const skin = over(picture((c) => {
    blots(c, 90, 40, 150, 10, [[0, 'rgba(22,8,5,.8)'], [.55, 'rgba(34,12,7,.55)'], [1, 'rgba(34,12,7,0)']]);
    lines(c, 420, 1, 13);
  })), cloth = over(picture((c) => {
    blots(c, 60, 30, 120, 20, [[0, 'rgba(14,9,7,.95)'], [.5, 'rgba(18,10,7,.85)'], [1, 'rgba(30,16,10,0)']]);
    holes(c, 85);
  }));
  cloth.vertexColors = true;
  cloth.map!.wrapS = cloth.map!.wrapT = THREE.RepeatWrapping;
  const worn: THREE.Mesh[] = [];
  /** Where he was, not longer ago than the oldest puff. */
  let past: { t: number; spots: THREE.Vector3[] }[] = [];
  const where = new THREE.Vector3();
  /** Where `bone` was at `then`; before the first picture he moved by `way`. */
  function was(bone: number, then: number, way: THREE.Vector3) {
    const it = past.findLast((one) => one.t <= then) ?? past[0];
    where.copy(it.spots[bone]);
    return then < past[0].t ? where.addScaledVector(way, then - past[0].t) : where;
  }
  return {
    root,
    /** The second picture over his skin and clothes: the same shapes on the same bones. */
    wear(body: Body) {
      const { root: him } = body, p = him.position.clone(), q = him.quaternion.clone();
      body.relax();
      him.position.set(0, 0, 0); him.quaternion.identity(); him.updateMatrixWorld(true);
      for (const mesh of [...body.puppet.meshes] as THREE.SkinnedMesh[]) {
        const name = (mesh.material as THREE.Material).name, material = /^(SV3_Head|SV3_Face|M13_Hands_Tripo|Hands_B)$/.test(name) ? skin : name === 'M12_Linen_Body' ? cloth : undefined;
        if (!material || !mesh.isSkinnedMesh) continue;
        for (const geometry of material === cloth ? laid(mesh) : [mesh.geometry]) {
          const it = new THREE.SkinnedMesh(geometry, material);
          it.position.copy(mesh.position); it.quaternion.copy(mesh.quaternion); it.scale.copy(mesh.scale);
          it.bind(mesh.skeleton, mesh.bindMatrix);
          it.morphTargetInfluences = mesh.morphTargetInfluences;
          it.morphTargetDictionary = mesh.morphTargetDictionary;
          it.frustumCulled = false;
          it.renderOrder = 2;
          mesh.parent!.add(it);
          worn.push(it);
        }
      }
      him.position.copy(p); him.quaternion.copy(q); him.updateMatrixWorld(true);
    },
    /** Second `t`: he has burnt since `since`. `cut`: a new picture began then, he was somewhere else before; `way`: how fast he goes; `thick`: how much smoke hides. */
    at(t: number, body: Body, camera: THREE.Camera, { since, cut, way, thick }: { since: number; cut: number; way: THREE.Vector3; thick: number }) {
      root.visible = true;
      const burnt = ss(t, since, since + 1.5), breath = .85 + .15 * Math.sin(t * 5.1) * Math.sin(t * 3.3);
      for (const it of worn) it.visible = true;
      skin.opacity = cloth.opacity = burnt;
      skin.color.setScalar(2.2 * breath); cloth.color.setScalar(2 * breath);
      const last = past.at(-1);
      // A jump of the clock, or a new picture: what he left behind is not in it.
      if (last && (t < last.t || t - last.t > .4 || last.t < cut && t >= cut)) past = [];
      past.push({ t, spots: FROM.map((bone) => body.spot(bone)) });
      while (past[0].t < t - 2.2) past.shift();
      soot.facing(camera); smoke.facing(camera); embers.facing(camera);
      // None right before the lens.
      const near = (p: THREE.Vector3, none: number, all: number) => ss(p.distanceTo(camera.position), none, all);
      for (let i = 0; i < PUFFS; i++) {
        const life = 1.2 + rnd(i, 50) * .8, age = (t + rnd(i, 51) * life) % life, born = t - age, k = age / life, n = Math.round(born / life * 7 + i);
        const p = was(i % FROM.length, born, way);
        // It rises, slower and wider, and leans to one side.
        p.x += (rnd(n, 52) - .5) * .16 + Math.sin(age * 2.3 + i) * .07 * k; p.z += (rnd(n, 53) - .5) * .16 + Math.cos(age * 1.9 + i) * .07 * k;
        p.y += .04 + .75 * age - .13 * age * age;
        const size = lerp(.12, .55, Math.sqrt(k)) * (.8 + rnd(i, 55) * .5), turn = rnd(i, 56) * 6 + age * .5;
        const there = thick * near(p, .8, 2) * ss(k, 0, .12) * (1 - ss(k, .35, 1)) * ss(born, since, since + 1);
        // Soot takes the blue first; the haze is lit by him while it is young.
        if (i < SOOT) soot.put(i, p, size, turn, .5 * there, .56 * there, .62 * there, 1);
        else { const lit = Math.max(0, 1 - k * 3), grey = lerp(.08, .22, rnd(i, 54)); smoke.put(i - SOOT, p, size, turn, grey + lit * .5, grey * .9 + lit * .17, grey * .82 + lit * .03, THIN * there); }
      }
      for (let i = 0; i < SPARKS; i++) {
        const life = .7 + rnd(i, 70) * .8, age = (t + rnd(i, 71) * life) % life, born = t - age, k = age / life;
        const p = was(i * 5 % FROM.length, born, way);
        p.x += (rnd(i, 72) - .5) * .3 + Math.sin(age * 7 + i) * .05; p.z += (rnd(i, 73) - .5) * .3 + Math.cos(age * 6 + i) * .05; p.y += (.6 + rnd(i, 74) * .8) * age;
        const hot = 2.2 * (1 - k * .7);
        embers.put(i, p, .012 + rnd(i, 75) * .016, 0, hot, hot * .27, hot * .03, near(p, .7, 1.4) * (1 - ss(k, .6, 1)) * ss(born, since + .2, since + 1.4));
      }
      soot.sent(); smoke.sent(); embers.sent();
    },
    out() { root.visible = false; for (const it of worn) it.visible = false; past = []; },
    dispose() {
      for (const it of worn) { it.removeFromParent(); if (it.material === cloth) it.geometry.dispose(); }
      worn.length = 0;
      for (const material of [skin, cloth]) { material.map!.dispose(); material.dispose(); }
      for (const { mesh } of [soot, smoke, embers]) { mesh.geometry.dispose(); mesh.material.map!.dispose(); mesh.material.dispose(); }
    },
  };
}
