// M-051, floor 23: four of its seven wrong things (the three flat ones are in stairwell.ts), how any of them breaks when it is
// found, and the glow of a hint. What is wrong is in ANOMALIES (shared/level/stairs.ts), what is left of it in the snapshot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HZ, LAST } from './constants.ts';
import { WALL_HEIGHT, type RoomId } from './level/apartment.ts';
import { ANOMALIES, TOP, type Anomaly } from './level/stairs.ts';
import { ball, NIGHT_TV, solid } from './lowpoly.ts';
import { canvas, prop } from './redroom.ts';
import type { Snapshot } from './protocol.ts';

type Ctx = CanvasRenderingContext2D;
type V = [number, number, number];
/** An upright cylinder with a fixed shade: brighter on top. */
function drum(at: V, r: number, h: number, color: string, top = r) {
  const g = new THREE.CylinderGeometry(top, r, h, 18).toNonIndexed(), p = g.getAttribute('position'), n = g.getAttribute('normal'), colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(color).multiplyScalar(n.getY(i) > .5 ? 1 : .68 + .16 * n.getX(i)).toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return g.translate(...at);
}
const bare = (g: THREE.BufferGeometry) => { const loose = g.index ? g.toNonIndexed() : g; loose.deleteAttribute('uv'); loose.deleteAttribute('normal'); return loose; };

/** Two pale feet side by side, the toes to +z, trouser legs above them. */
function feet() {
  const parts: Parameters<typeof ball>[0] = [], legs: Parameters<typeof solid>[0] = [];
  for (const s of [-1, 1]) {
    parts.push({ at: [s * .1, .045, .05], size: [.045, .038, .1], color: '#d9b8a6' }, { at: [s * .1, .06, -.03], size: [.042, .06, .05], color: '#cfa996' });
    for (let i = 0; i < 5; i++) parts.push({ at: [s * (.072 + i * .015), .03, .148 - i * .009], size: [.0105 - i * .001, .0125 - i * .001, .02], color: '#e2c3b2' });
    legs.push({ at: [s * .1, .19, -.045], size: [.105, .16, .1], color: '#2b2f3a' });
  }
  return mergeGeometries([bare(ball(parts)), bare(solid(legs))])!;
}
/** A gaming chair on its five feet, upright; it is hung upside down. */
function chair() {
  const red = '#c4212b', black = '#26262c', parts: Parameters<typeof solid>[0] = [
    { at: [0, .5, 0], size: [.5, .1, .5], color: black }, { at: [0, .56, .02], size: [.3, .04, .42], color: red },
    { at: [0, .95, -.23], size: [.46, .8, .09], color: black }, { at: [0, .92, -.175], size: [.2, .66, .03], color: red },
    { at: [0, 1.36, -.2], size: [.28, .13, .1], color: red }, { at: [-.27, 1.02, -.2], size: [.06, .5, .13], color: red }, { at: [.27, 1.02, -.2], size: [.06, .5, .13], color: red },
    ...[-1, 1].flatMap((s) => [{ at: [s * .3, .66, .02] as V, size: [.07, .03, .28] as V, color: black }, { at: [s * .3, .58, 0] as V, size: [.03, .16, .05] as V, color: '#55555c' }])];
  const star: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) star.push(bare(solid([{ at: [.15, .07, 0], size: [.3, .035, .05], color: '#3a3a42' }, { at: [.29, .03, 0], size: [.05, .06, .04], color: '#141418' }]).rotateY(i / 5 * Math.PI * 2)));
  return mergeGeometries([bare(solid(parts)), drum([0, .27, 0], .028, .4, '#7c7c86'), ...star])!;
}
const CANDLES = [0, 1, 2, 3, 4].map((i) => ({ x: Math.cos(i / 5 * Math.PI * 2) * .085, z: Math.sin(i / 5 * Math.PI * 2) * .085 }));
function cake() {
  return mergeGeometries([drum([0, .01, 0], .19, .02, '#e8e4dc'), drum([0, .08, 0], .15, .12, '#5b3322'), drum([0, .15, 0], .153, .03, '#fff1f2', .148),
    ...Array.from({ length: 12 }, (_, i) => bare(ball([{ at: [Math.cos(i / 12 * 6.283) * .14, .17, Math.sin(i / 12 * 6.283) * .14], size: [.017, .017, .017], color: i % 2 ? '#ffffff' : '#e0263c' }]))),
    ...CANDLES.map(({ x, z }, i) => drum([x, .2, z], .008, .08, ['#5aa9ff', '#ffd23c', '#ff8fd0', '#5bd68a', '#c86bff'][i]))])!;
}
/** Black, with the shine of something thicker than water. */
function water(c: Ctx) {
  c.fillStyle = '#050607'; c.fillRect(0, 0, 256, 112);
  for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(150,170,185,${.1 + i % 3 * .07})`; c.lineWidth = 1 + i % 2; c.beginPath(); c.ellipse(70 + i * 13, 50 + i * 37 % 26, 16 + i * 9, 5 + i * 3.2, .1, .4 + i, 2.6 + i); c.stroke(); }
}
function crack(c: Ctx) {
  let seed = 23;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    let x = 128, y = 128, turn = i / 11 * Math.PI * 2 + random() * .4;
    c.strokeStyle = '#ffffff';
    for (let k = 0; k < 9; k++) {
      const to = [x + Math.cos(turn) * 15, y + Math.sin(turn) * 15];
      c.lineWidth = 7 * (1 - k / 10); c.beginPath(); c.moveTo(x, y); c.lineTo(to[0], to[1]); c.stroke();
      if (k % 3 === 1) { const side = turn + (random() < .5 ? -1 : 1) * .9; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(side) * 22, y + Math.sin(side) * 22); c.stroke(); }
      [x, y] = to; turn += (random() - .5) * .8;
    }
  }
}
function halo(c: Ctx) { for (let r = 64; r > 0; r--) { c.fillStyle = 'rgba(255,214,90,.03)'; c.beginPath(); c.arc(64, 64, r, 0, 7); c.fill(); } }

const SHARDS = 16;
export function createWrong(phone: boolean) {
  const group = new THREE.Group(), textures: THREE.Texture[] = [], made: THREE.Mesh[] = [];
  group.name = 'floor-23';
  const picture = (w: number, h: number, draw: (c: Ctx) => void) => { const t = canvas(w, h, draw); textures.push(t); return t; };
  const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => { const mesh = new THREE.Mesh(geometry, material); parent.add(mesh); made.push(mesh); return mesh; };
  const dim = (material: THREE.MeshBasicMaterial, by = 1) => { if (!phone) material.color.multiplyScalar(NIGHT_TV * by); return material; };
  const place = (id: Anomaly['id']) => ANOMALIES.find((a) => a.id === id)!;
  const look = dim(prop({ vertexColors: true }, phone, .3), 2.4);
  const things = new Map<string, { node: THREE.Object3D; room: RoomId }>();
  const add = (id: Anomaly['id'], y: number, build: (node: THREE.Group) => void) => {
    const a = place(id), node = new THREE.Group();
    node.position.set(a.x, y, a.z);
    node.rotation.y = Math.atan2(a.normal.x, a.normal.z);
    build(node);
    group.add(node);
    things.set(id, { node, room: a.room });
  };
  add('tub', .46, (node) => { put(node, new THREE.PlaneGeometry(1.52, .56).rotateX(-Math.PI / 2).translate(0, 0, -.27), dim(prop({ map: picture(256, 112, water) }, phone, .5), 6));
    // Black on black at night: on the TV the wet rim shines around it.
    if (!phone) put(node, solid([-1, 1].flatMap((k) => [{ at: [0, .1, -.27 + k * .3], size: [1.62, .02, .035], color: '#8fa3ad' }, { at: [k * .8, .1, -.27], size: [.035, .02, .6], color: '#8fa3ad' }])), look);
    put(node, solid([{ at: [.35, .035, .1], size: [.05, .2, .012], color: '#0a0b0c' }, { at: [-.2, .0, .1], size: [.03, .27, .012], color: '#0a0b0c' }, { at: [-.27, .05, .1], size: [.02, .15, .012], color: '#0a0b0c' }]), look); });
  add('feet', 0, (node) => { put(node, feet(), look); });
  add('chair', WALL_HEIGHT, (node) => { const mesh = put(node, chair(), look); mesh.rotation.x = Math.PI; });
  const flames: THREE.Mesh[] = [], fire = dim(new THREE.MeshBasicMaterial({ color: '#ffc24a' }), 3.4);
  add('cake', .86, (node) => { put(node, cake(), look); for (const { x, z } of CANDLES) { const flame = put(node, new THREE.SphereGeometry(.011, 6, 5).scale(1, 2.1, 1), fire); flame.position.set(x, .263, z); flames.push(flame); } });

  // Breaking: white cracks over it, then pieces that fall.
  const cracks = dim(new THREE.MeshBasicMaterial({ map: picture(256, 256, crack), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }), 3);
  const split = put(group, new THREE.PlaneGeometry(1, 1), cracks);
  split.renderOrder = 4;
  const glass = dim(new THREE.MeshBasicMaterial({ color: '#dff4ff', side: THREE.DoubleSide }), 2.4), shard = new THREE.BufferGeometry();
  shard.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .5, -.3, 0, .05, .6, 0], 3));
  const pieces = new THREE.InstancedMesh(shard, glass, SHARDS);
  pieces.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pieces.frustumCulled = false;
  group.add(pieces);
  // The glow: a soft light around it and a small mark above, for the TV too.
  const shine = dim(new THREE.SpriteMaterial({ map: picture(128, 128, halo), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }) as never, 3) as unknown as THREE.SpriteMaterial;
  const aura = new THREE.Sprite(shine), pin = put(group, new THREE.OctahedronGeometry(.06), dim(new THREE.MeshBasicMaterial({ color: '#ffd21f' }), 3.4));
  aura.renderOrder = 3;
  group.add(aura);

  let on = false, odd: readonly string[] = [], broken: { a: Anomaly; t: number } | undefined, lit: Anomaly | undefined;
  const dummy = new THREE.Object3D();
  return {
    group, textures,
    /** The USE outline around one of the four. */
    shape(a: Anomaly) {
      if (a.id === 'chair') return new THREE.BoxGeometry(.6, 1.42, .6).translate(a.x, WALL_HEIGHT - .71, a.z);
      if (a.id === 'tub') return new THREE.BoxGeometry(1.62, .03, .66).translate(a.x, .48, a.z - .27);
      return a.id === 'feet' ? new THREE.BoxGeometry(.24, .26, .34).translate(a.x + .05, .13, a.z) : new THREE.CylinderGeometry(.2, .2, .28, 16).translate(a.x, a.y, a.z);
    },
    update(state: Snapshot, time: number) {
      const s = state.stairs;
      on = s?.floor === TOP;
      if (!on) { odd = []; broken = lit = undefined; return; }
      odd = s!.odd ?? [];
      const t = s!.find ? time - s!.find.tick / HZ : Infinity;
      broken = t < LAST.breakTicks / HZ ? { a: place(s!.find!.id as Anomaly['id']), t: Math.max(0, t) } : undefined;
      lit = s!.glow && place(s!.glow.id as Anomaly['id']);
      for (const [i, flame] of flames.entries()) flame.scale.set(1, .85 + .25 * Math.sin(time * 9 + i * 2), 1);
      if (broken) {
        const { a, t: since } = broken, big = Math.max(a.w, a.h, .5) * 1.25;
        split.position.set(a.x + a.normal.x * .12, a.y, a.z + a.normal.z * .12);
        split.rotation.y = Math.atan2(a.normal.x, a.normal.z);
        split.scale.setScalar(big * Math.min(1, .25 + since * 3));
        cracks.opacity = since < .4 ? 1 : Math.max(0, 1 - (since - .4) / .35);
        for (let i = 0; i < SHARDS; i++) {
          const k = Math.max(0, since - .3), turn = i * 2.4, out = (.3 + i % 5 * .14) * k * 1.6, x = Math.cos(turn) * (a.w * .3 + out), rise = Math.sin(turn) * a.h * .3 + k * (.5 - i % 3 * .3) - 3.4 * k * k;
          dummy.position.set(a.x + a.normal.x * (.1 + out * .6) + a.normal.z * x, Math.max(.02, a.y + rise), a.z + a.normal.z * (.1 + out * .6) - a.normal.x * x);
          dummy.rotation.set(k * (3 + i), k * (5 - i % 4) + i, i);
          dummy.scale.setScalar(since < .3 ? 0 : (.05 + i % 4 * .025) * Math.max(0, 1 - k / .9));
          dummy.updateMatrix();
          pieces.setMatrixAt(i, dummy.matrix);
        }
        pieces.instanceMatrix.needsUpdate = true;
      }
      if (lit) {
        const beat = .8 + .2 * Math.sin(time * 4);
        aura.position.set(lit.x + lit.normal.x * .1, lit.y, lit.z + lit.normal.z * .1);
        aura.scale.setScalar((Math.max(lit.w, lit.h) + .7) * beat);
        pin.position.set(lit.x + lit.normal.x * .12, Math.min(WALL_HEIGHT - .15, lit.y + lit.h / 2 + .2 + .04 * Math.sin(time * 5)), lit.z + lit.normal.z * .12);
        pin.rotation.y = time * 2;
      }
    },
    /** Found a moment ago: still there while the cracks run over it. */
    breaking: (id: string) => broken?.a.id === id && broken.t < .4,
    show(seen: ReadonlySet<RoomId> | undefined) {
      const drawn = (room: RoomId) => on && (!seen || seen.has(room));
      // A found one is still there while the cracks run over it.
      for (const [id, { node, room }] of things) node.visible = drawn(room) && (odd.includes(id) || broken?.a.id === id && broken.t < .4);
      split.visible = pieces.visible = !!broken && drawn(broken.a.room);
      aura.visible = pin.visible = !!lit && drawn(lit.room);
    },
    dispose() { for (const mesh of made) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); } shard.dispose(); pieces.dispose(); glass.dispose(); shine.dispose(); },
  };
}
