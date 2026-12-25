// M-109, floor 1: the coloured lamp on both screens: the lamp, its light in the hall (level/look.ts LANTERN), the marks each colour brings
// out (level/lamp.ts), and the bathroom door's handle. The rules are in server/puzzles.ts (Lamp). Everything is made once under the
// loading bar; afterwards only numbers, positions and draw ranges change.
import * as THREE from 'three';
import { HZ, LAMP } from './constants.ts';
import { build, type Part } from './decor/shapes.ts';
import { doors, type RoomId } from './level/apartment.ts';
import { handlePlace, hoofPrints, LAMP_DOOR, lampSpot, palmPrints, type LampColour, type Print } from './level/lamp.ts';
import { onLayout } from './level/layout.ts';
import { flickerLevel, LANTERN } from './level/look.ts';
import type { PuzzleView, Snapshot } from './protocol.ts';
import { canvas, prop } from './redroom.ts';

type Ctx = CanvasRenderingContext2D;
type LampView = Extract<PuzzleView, { kind: 'lamp' }>;
/** `light`: what it throws on the hall; `glow`: the shade itself, and the marks. */
const COLOURS: Record<LampColour, { light: [number, number, number]; glow: string }> = {
  plain: { light: [.42, .31, .18], glow: '#e8b877' },
  yellow: { light: [1.5, .98, .1], glow: '#ffc21f' },
  blue: { light: [.12, .42, 2.3], glow: '#3f86ff' },
  red: { light: [1.9, .07, .05], glow: '#ff2a1c' },
};
/** The cameras' night grade lifts everything (host/style.css). */
const TV = .5;

/** A mark is bright in a soft dark shadow: it reads on parquet, on wallpaper and on a door. `trace` draws its line. */
const edged = (c: Ctx, trace: () => void, line = 0) => {
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); trace();
  c.shadowColor = '#000'; c.shadowBlur = 9;
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = line + 5; c.stroke();
  c.shadowBlur = 0;
  if (line) { c.strokeStyle = '#fff'; c.lineWidth = line; c.stroke(); } else { c.fillStyle = '#fff'; c.fill(); }
};
/** Worn: what did not touch the floor or the wall is missing, in blots and grain. The same every time. */
const worn = (c: Ctx, w: number, h: number, much: number) => {
  let seed = 9;
  const some = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < much * 26; i++) { c.fillStyle = `rgba(0,0,0,${.12 + some() * .4})`; c.beginPath(); c.ellipse(some() * w, some() * h, 2 + some() * 11, 1 + some() * 5, some() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < much * 420; i++) { c.fillStyle = `rgba(0,0,0,${.3 + some() * .6})`; const r = .6 + some() * 1.7; c.fillRect(some() * w, some() * h, r, r); }
  c.globalCompositeOperation = 'source-over';
};
const stroke = (c: Ctx, ...points: readonly (readonly [number, number])[]) => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
/** A small shod hoof, its toe up. */
function hoof(c: Ctx) {
  edged(c, () => { c.moveTo(38, 108); c.bezierCurveTo(20, 78, 24, 22, 64, 20); c.bezierCurveTo(104, 22, 108, 78, 90, 108); }, 19);
  c.fillStyle = '#000';
  for (const [x, y] of [[33, 80], [35, 50], [50, 28], [78, 28], [93, 50], [95, 80]]) c.fillRect(x - 2.5, y - 2.5, 5, 5);
  edged(c, () => { c.moveTo(64, 92); c.lineTo(52, 58); c.lineTo(64, 50); c.lineTo(76, 58); c.closePath(); });
  worn(c, 128, 128, 1);
}
/** A left hand whose fingers are too long, dragged down a little. */
function palm(c: Ctx) {
  edged(c, () => { for (const [x, y, X, Y] of [[44, 150, 22, 62], [58, 142, 48, 22], [74, 142, 78, 12], [90, 148, 106, 34], [96, 176, 122, 128]]) { c.moveTo(x, y); c.quadraticCurveTo((x + X) / 2 + 3, (y + Y) / 2, X, Y); } }, 13);
  edged(c, () => { c.moveTo(40, 150); c.bezierCurveTo(38, 190, 48, 214, 70, 214); c.bezierCurveTo(94, 214, 102, 186, 96, 150); c.bezierCurveTo(84, 134, 54, 134, 40, 150); c.closePath(); });
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 6;
  for (const x of [54, 70, 84]) stroke(c, [x, 214], [x - 1, 236 + x % 7 * 2]);
  // The joints and the hollow of the hand hardly touch.
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.5)';
  c.beginPath(); c.ellipse(68, 180, 13, 17, .3, 0, 7); c.fill();
  for (const [x, y, a] of [[31, 104, .3], [52, 82, .15], [76, 78, -.05], [99, 92, -.25], [112, 150, -.6]]) { c.beginPath(); c.ellipse(x, y, 9, 2.6, a, 0, 7); c.fill(); }
  c.globalCompositeOperation = 'source-over';
  worn(c, 144, 256, 2);
}
/** Wide open round the place of the handle, which is its pupil. */
function eye(c: Ctx) {
  edged(c, () => { c.moveTo(14, 96); c.bezierCurveTo(70, 22, 186, 22, 242, 96); c.bezierCurveTo(186, 170, 70, 170, 14, 96); c.closePath(); }, 11);
  edged(c, () => c.arc(128, 96, 43, 0, 7), 9);
  const ray = (a: number, y: number, from: readonly [number, number], to: readonly [number, number]) => stroke(c, [128 + Math.cos(a) * from[0], y + Math.sin(a) * from[1]], [128 + Math.cos(a) * to[0], y + Math.sin(a) * to[1]]);
  c.strokeStyle = '#fff'; c.lineWidth = 4;
  for (let i = 0; i < 14; i++) ray(i / 7 * Math.PI, 96, [25, 25], [36, 36]);
  c.lineWidth = 7;
  for (let i = 0; i < 7; i++) ray(Math.PI * (1.2 + i * .1), 104, [92, 72], [116, 98]);
  worn(c, 256, 192, 2);
}

const METAL = '#cdd0d4';
/** Rose, neck and lever, standing out along +z, the lever to -x. */
const handleParts = (): Part[] => {
  const round = (r: number, h: number, z: number) => new THREE.CylinderGeometry(r, r, h, 18).rotateX(Math.PI / 2).translate(0, 0, z);
  return [{ g: round(.026, .01, .005), color: METAL, look: 'metal' }, { g: round(.0095, .042, .03), color: METAL, look: 'metal' },
    { g: new THREE.CapsuleGeometry(.0095, .105, 5, 12).rotateZ(Math.PI / 2).translate(-.05, 0, .05), color: METAL, look: 'metal' }];
};
/** For the hand of whoever has it (client/hand.ts, which has lamps of its own). */
export function handleModel() {
  const model = new THREE.Group(), geometry = build(handleParts()), material = new THREE.MeshLambertMaterial({ vertexColors: true });
  model.add(new THREE.Mesh(geometry, material));
  model.scale.setScalar(.8);
  return { model, dispose() { geometry.dispose(); material.dispose(); } };
}
const lampParts = (): Part[] => {
  const turned = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 24);
  return [{ g: turned([[0, 0], [.075, 0], [.078, .012], [.06, .022], [.022, .034], [.014, .06], [.026, .09], [.028, .115], [.012, .15], [.009, .2], [.009, .23], [0, .23]]), color: '#8b6a3c', look: 'metal' }];
};
/** The bulb above the shelf. */
const BULB = .28;

/** `leaf`: the bathroom door's own, whose handle is gone. */
export function createLamp(phone: boolean, leaf?: THREE.Object3D) {
  const group = new THREE.Group(), textures: THREE.Texture[] = [], geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  group.name = 'lamp';
  const paint = (w: number, h: number, draw: (c: Ctx) => void) => { const t = canvas(w, h, draw); t.anisotropy = 4; textures.push(t); return t; };
  const put = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => { geometries.push(g); if (!materials.includes(m)) materials.push(m); const mesh = new THREE.Mesh(g, m); parent.add(mesh); return mesh; };
  const over = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 } as const;

  // The lamp: its foot, and a shade that is the colour itself.
  const lamp = new THREE.Group(), shade = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
  group.add(lamp);
  put(lamp, build(lampParts()), prop({ vertexColors: true }, phone, .35));
  put(lamp, new THREE.CylinderGeometry(.062, .115, .15, 28, 1, true).translate(0, .29, 0), shade);
  const hot = new THREE.MeshBasicMaterial({ fog: false });
  put(lamp, new THREE.SphereGeometry(.03, 12, 8).translate(0, BULB, 0), hot);

  // The marks: one mesh for each colour, a quad for each mark, filled in when the way is known.
  const marks = ([['yellow', paint(128, 128, hoof), .17, .17], ['blue', paint(144, 256, palm), .19, .338]] as const).map(([colour, map, w, h]) => {
    const g = new THREE.BufferGeometry(), at = new Float32Array(LAMP.prints * 12), uv = new Float32Array(LAMP.prints * 8), index: number[] = [];
    for (let i = 0; i < LAMP.prints; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    const material = new THREE.MeshBasicMaterial({ map, ...over }), mesh = put(group, g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    let laid: string | undefined, count = 0;
    const n = new THREE.Vector3(), tip = new THREE.Vector3(), side = new THREE.Vector3(), v = new THREE.Vector3();
    return { colour, mesh, material, get count() { return count; },
      lay(way: readonly number[]) {
        const key = way.join();
        if (key === laid) return;
        laid = key;
        const prints: Print[] = colour === 'yellow' ? hoofPrints(way) : palmPrints(way);
        count = prints.length;
        prints.forEach((p, i) => {
          n.set(...p.normal); tip.set(...p.tip).normalize(); side.crossVectors(tip, n);
          [[-1, 1], [-1, -1], [1, 1], [1, -1]].forEach(([a, b], k) => {
            v.set(p.x, p.y, p.z).addScaledVector(side, a * w / 2).addScaledVector(tip, b * h / 2).toArray(at, (i * 4 + k) * 3);
            uv.set([(a * (p.left ? 1 : -1) + 1) / 2, (b + 1) / 2], (i * 4 + k) * 2);
          });
        });
        g.getAttribute('position').needsUpdate = true;
        g.getAttribute('uv').needsUpdate = true;
      } };
  });

  // The door: a hole where the handle was, and the eye round it, clear of the door's frame.
  const place = new THREE.Group(), hole = put(place, new THREE.CircleGeometry(.021, 20), new THREE.MeshBasicMaterial({ color: '#050304', ...over }));
  const look = new THREE.MeshBasicMaterial({ map: paint(256, 192, eye), ...over }), sign = put(place, new THREE.PlaneGeometry(.36, .27).translate(0, 0, .036), look);
  hole.renderOrder = 3;
  sign.renderOrder = 2;
  group.add(place);
  const own: THREE.Object3D[] = [];
  leaf?.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && /metal/i.test(m.name)) own.push(o); });

  // The handle on the floor.
  const handle = put(group, build(handleParts()), prop({ vertexColors: true }, phone, .5));
  handle.rotation.set(-Math.PI / 2, 0, .5);
  handle.scale.setScalar(1.25);

  // What USE outlines (client/outline.ts), in the flat's own metres.
  const shapes = new Map<string, THREE.BufferGeometry>(), { box } = doors.find((d) => d.id === LAMP_DOOR)!;
  const shape = (key: string, g: THREE.BufferGeometry) => { shapes.set(key, g); return g; };
  const lampShape = shape('lamp:lamp', new THREE.CylinderGeometry(.075, .125, .38, 18)), rest = lampShape.getAttribute('position').clone() as THREE.BufferAttribute;
  const handleShape = shape('handle:handle', new THREE.BoxGeometry(.2, .05, .1)), still = handleShape.getAttribute('position').clone() as THREE.BufferAttribute;
  shape('fit:' + LAMP_DOOR, new THREE.BoxGeometry(box.w, 2.05, .05).translate(box.x + box.w / 2, 1.025, box.z + box.d / 2));
  const move = (g: THREE.BufferGeometry, from: THREE.BufferAttribute, x: number, y: number, z: number) => {
    const to = g.getAttribute('position');
    for (let i = 0; i < to.count; i++) to.setXYZ(i, from.getX(i) + x, from.getY(i) + y, from.getZ(i) + z);
    to.needsUpdate = true;
    g.computeBoundingSphere();
    g.computeBoundingBox();
    // The outline's hull follows (client/outline.ts).
    g.userData.at = [x, y, z];
  };
  let stale = true, lies = '';
  const off = onLayout(() => { stale = true; });
  function stand() {
    stale = false;
    const at = lampSpot(), to = handlePlace();
    lamp.position.set(at.x, at.y, at.z);
    LANTERN.at.value.set(at.x, at.y + BULB, at.z);
    move(lampShape, rest, at.x, at.y + .19, at.z);
    place.position.set(to.x, to.y, to.z);
  }

  let now: LampView | undefined, room: RoomId | undefined, shown = 0;
  const light = new THREE.Color();
  return {
    group, textures, shapes,
    /** `time`: the snapshots' ticks in seconds, made smooth. */
    update(state: Snapshot, time: number) {
      const puzzle = state.stairs?.puzzle;
      now = puzzle?.kind === 'lamp' ? puzzle : undefined;
      for (const mesh of own) mesh.visible = !now || !!now.open;
      if (!now) { LANTERN.colour.value.setRGB(0, 0, 0); return; }
      if (stale) stand();
      const colour = now.open ? 'plain' : now.colour, { light: rgb, glow } = COLOURS[colour];
      // Failing: in and out; who asked for no flashing sees it go dim.
      const level = now.flicker === undefined ? 1 : state.calm ? .4 : flickerLevel(time * 1000 * 1.7) * (Math.sin(time * 31) > -.2 ? 1 : .25), breath = 1 + .05 * Math.sin(time * 2.3);
      LANTERN.colour.value.copy(light.setRGB(...rgb).multiplyScalar(level * breath * (phone ? 1 : TV)));
      shade.color.set(glow).multiplyScalar((.25 + .75 * level) * (phone ? 1 : .8));
      hot.color.set('#fff4dc').multiplyScalar(level);
      shown = Math.max(0, Math.floor((time * HZ - now.since) / LAMP.printEvery) + 1);
      for (const mark of marks) {
        if (mark.colour !== colour || !now.way) continue;
        mark.lay(now.way);
        mark.mesh.geometry.setDrawRange(0, Math.min(shown, mark.count) * 6);
        mark.material.color.set(COLOURS[mark.colour].glow).multiplyScalar(level * (phone ? 1 : .75));
      }
      look.color.set(COLOURS.red.glow).multiplyScalar(level * (.8 + .2 * Math.sin(time * 4)));
      const { x, z } = now.handle, key = x + ' ' + z;
      room = now.handle.by ? undefined : now.handle.room;
      if (room && key !== lies) { lies = key; handle.position.set(x, .012, z); move(handleShape, still, x, .03, z); }
    },
    /** `seen`: the rooms in this camera's picture (undefined: the phone, everything). */
    show(seen: ReadonlySet<RoomId> | undefined) {
      const hall = !!now && (!seen || seen.has('hall')), on = !!now && !now.open;
      lamp.visible = hall;
      for (const { mesh, colour } of marks) mesh.visible = on && !!now!.way && now!.colour === colour && (hall || !!room && !!seen?.has(room));
      place.visible = hall && on;
      sign.visible = hall && on && now!.colour === 'red';
      handle.visible = on && !!room && (!seen || seen.has(room));
    },
    /** world.prepare(): the door's own handle too, though this floor hides it. */
    prepare() { for (const mesh of own) mesh.visible = true; },
    dispose() {
      off?.();
      LANTERN.colour.value.setRGB(0, 0, 0);
      for (const mesh of own) mesh.visible = true;
      for (const g of [...geometries, ...shapes.values()]) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
