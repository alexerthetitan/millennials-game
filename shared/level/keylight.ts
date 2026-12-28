// M-025 step 3 (cheap real-time shadows) and the TV's half of step 4 (a warm, focused pool of light): ONE spot light,
// moved to the room being drawn. Each room's key hangs under its main ceiling lamp (the room's middle where the lamp
// is on a wall or missing) and points down. It lights and shades what moves (players, Sebi, clothes piles, the
// carried thermostat) on top of the bake, and only those cast shadows: the bake already holds the flat's own.
// TV: the flat's lit materials receive its light and the shadows, so it also leaves a warm pool under the lamp.
// Phones draw the flat unlit (MeshBasic + lightmaps): a shadow catcher on the floor takes the shadows there.
// The light never leaves the scene and never stops casting: a dark room, the horror act or a room without a key only
// set numbers (intensity 0, the catcher's opacity 0), so nothing ever compiles a shader at the flip.
// The TV moves it before each feed (WebGPU renders a light's shadow map once per camera and frame, WebGL once per
// render call, so each feed gets its own); a phone keeps it in the room its eye is in.
import * as THREE from 'three';
import { rooms, WALL_HEIGHT, type RoomId } from './apartment.ts';
import { KELVIN, kelvin } from './kelvin.ts';
import { LIGHT } from './lighting.ts';
import { BOUNCE, fill, TONE, TORCH_ANGLE, WET } from './look.ts';

export interface Key {
  /** Model node of the room's main ceiling lamp; none: the middle of the room's largest area. */
  lamp?: string;
  colour: string;
  /** Candela (three's physical spot light: decay 2). */
  intensity: number;
  /** Half-angle of the cone, degrees. */
  angle: number;
}

/** Per room. The lamps of the bake are warm; the bathrooms' are whiter (tiles, a strip light). */
export const KEYS: Record<RoomId, Key> = {
  living: { lamp: 'living__decor__ceiling_lamp', colour: kelvin(KELVIN.living), intensity: 7, angle: 62 },
  kitchen: { lamp: 'kitchen__decor__pendant_lamp_0', colour: kelvin(KELVIN.kitchen), intensity: 6, angle: 60 },
  bath: { lamp: 'bath__decor__ceiling_lamp', colour: kelvin(KELVIN.bath), intensity: 5, angle: 66 },
  bath2: { colour: kelvin(KELVIN.bath2), intensity: 4, angle: 66 },
  sebi: { lamp: 'sebi__decor__ceiling_lamp', colour: kelvin(KELVIN.sebi), intensity: 7, angle: 62 },
  andrei: { lamp: 'andrei__decor__ceiling_spots', colour: kelvin(KELVIN.andrei), intensity: 8, angle: 62 },
  gaming: { lamp: 'gaming__decor__ceilingLamp', colour: kelvin(KELVIN.gaming), intensity: 8, angle: 62 },
  hall: { colour: kelvin(KELVIN.hall), intensity: 7, angle: 70 },
};
/** Phones (step 4): the warm pool a lamp leaves on the floor, as an additive glow (the phones' flat is unlit, so the
 *  key light cannot draw it there). `strength`: added light at the middle; `spread`: radius per metre of height. */
export const POOL = { strength: .2, spread: .75, y: .026 } as const;

/** A soft round spot, white in the middle to nothing at the edge (a DataTexture: no canvas needed). */
function roundGlow(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2);
      const v = Math.round(255 * Math.max(0, 1 - d) ** 1.6);
      data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One 1024 map, PCF with a soft radius (three r187 removed PCFSoftShadowMap; PCF + radius replaced it). */
/** `reach`: the light's distance, also its shadow camera's far plane (three sets far = distance): short, so it
 *  hardly reaches the next room through a wall (walls do not cast). */
export const SHADOW = { size: 1024, radius: 4, bias: -.0004, normalBias: .025, near: .15, reach: 4.5,
  /** Phones: how dark the shadow on the floor catcher is. */
  catcher: .38 } as const;

/** M-033, the TV in act 3: the torch of a player in the room, from their hand: candela, half-angle, how far it reaches. Its
 *  shadows only on the feed in focus. */
export const TORCHES = { colour: '#fff3e0', intensity: 1.3, angle: 32, penumbra: .85, decay: 1.1, reach: 6.5, hand: 1.28, /** M-148: how much of the wide spill its shadows cover: all but the weakest rim. */ focus: .72, ahead: .3, side: .17, down: .3, bounce: .075 } as const;

/** M-078, the TV in act 3: the weak light of the night cameras themselves, so that an empty room still shows its doors and its
 *  furniture: BOUNCE of this level from `back` metres behind the camera and `up` over it (far off: near and far get almost the
 *  same). `torch`: how much of it stays where a player's torch lights the room. */
export const NIGHT_LIGHT = { level: .8, back: 4, up: 1.5, torch: .7 };
/** The same on a ghost's page, which looks through those cameras without the wall's night grade: this many times as much. */
export const GHOST_LIGHT = 1.2;

/** M-119: from the living room's window towards its door. `walls`, `candle`: BOUNCE of this level from there, or from her candle. */
export const MOON = { colour: '#a9c1ee', intensity: .36, angle: 50, from: [11.7, 2.3, 1.9], to: [8.4, .7, 3.6], walls: .3, candle: .11 } as const;

/** M-115b. `walls`: BOUNCE of this level from there. `eye`: a phone draws the flat by the torch at its camera: so much of it. `room`: of
 *  the TV's own light over his room. */
export const HOLD = { colour: '#ffe4c4', intensity: 3, angle: 23, reach: 9, decay: 1.6, walls: .06, eye: .5, room: .15 };
type Point3 = readonly [number, number, number];

/** M-115a, a film camera's picture on the TV: the torch as the phones have it in that picture, from beside and over the camera, so
 *  that faces have a lit and a dark side. `bounce`: what the room gets of it. `full`: nearer than
 *  this to what it looks at (metres), the lamp gives so much less that a face stays as bright as from there. */
export const FILM = { full: 1.35, intensity: 2.1, angle: 33, side: .7, up: .5, back: .35, reach: 5, bounce: .1 } as const;

interface Placed { at: THREE.Vector3; colour: THREE.Color; intensity: number; angle: number;
  /** The room's floor (bounds of its areas): the phone's catcher covers only this. */
  floor: { x: number; z: number; w: number; d: number } }

export function createKeyLight(scene: THREE.Scene, phone: boolean) {
  const light = new THREE.SpotLight('#ffffff', 0, SHADOW.reach, THREE.MathUtils.degToRad(62), .6, 2);
  light.castShadow = true;
  light.shadow.mapSize.set(SHADOW.size, SHADOW.size);
  light.shadow.radius = SHADOW.radius;
  light.shadow.bias = SHADOW.bias;
  light.shadow.normalBias = SHADOW.normalBias;
  light.shadow.camera.near = SHADOW.near;
  light.name = 'key-light';
  scene.add(light, light.target);
  let catcher: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial> | undefined;
  if (phone) {
    const material = new THREE.ShadowMaterial({ opacity: 0, depthWrite: false, polygonOffset: true,
      polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    catcher.rotation.x = -Math.PI / 2;
    catcher.receiveShadow = true;
    catcher.renderOrder = 1;
    catcher.name = 'key-shadow-catcher';
    scene.add(catcher);
  }
  const placed = new Map<RoomId, Placed>();
  // Phones: one pool per room, always drawn (opacity 0 when off: no program ever changes).
  const pools = new Map<RoomId, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  const glow = phone ? roundGlow() : undefined;
  const disc = new THREE.PlaneGeometry(1, 1);
  /** Each caster's meshes, found once (casters switch on and off every frame). Casters never change shape. */
  const meshes = new WeakMap<THREE.Object3D, THREE.Object3D[]>();
  /** Dev only: scales every key (tests compare 0 and 1 on the same page). */
  let scale = 1;
  function locate(root: THREE.Object3D) {
    placed.clear();
    const bounds = new THREE.Box3();
    for (const room of rooms) {
      const key = KEYS[room.id];
      const node = key.lamp ? root.getObjectByName(key.lamp) : undefined;
      let at: THREE.Vector3;
      // A lamp merged into its room's batch leaves an empty group behind: then the room's middle.
      if (node) bounds.setFromObject(node);
      if (node && !bounds.isEmpty()) {
        at = bounds.getCenter(new THREE.Vector3());
        at.y = Math.min(bounds.min.y - .08, WALL_HEIGHT - .2);
      } else {
        const area = room.areas.reduce((a, b) => (a.w * a.d >= b.w * b.d ? a : b));
        at = new THREE.Vector3(area.x + area.w / 2, WALL_HEIGHT - .2, area.z + area.d / 2);
      }
      const x0 = Math.min(...room.areas.map((a) => a.x)), z0 = Math.min(...room.areas.map((a) => a.z));
      const x1 = Math.max(...room.areas.map((a) => a.x + a.w)), z1 = Math.max(...room.areas.map((a) => a.z + a.d));
      placed.set(room.id, { at, colour: new THREE.Color(key.colour), intensity: key.intensity,
        angle: THREE.MathUtils.degToRad(key.angle), floor: { x: x0, z: z0, w: x1 - x0, d: z1 - z0 } });
      if (glow) {
        let pool = pools.get(room.id);
        if (!pool) {
          pool = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
          pool.material.color.set(key.colour).multiplyScalar(POOL.strength);
          pool.rotation.x = -Math.PI / 2;
          // Before the shadow catcher: a shadow under the lamp darkens the pool too.
          pool.renderOrder = .5;
          pool.name = `key-pool-${room.id}`;
          pools.set(room.id, pool);
          scene.add(pool);
        }
        // Never wider than the floor under it: walls do not stop it, and the next room's floor is in view from there.
        const r = 2 * POOL.spread * at.y;
        const area = room.areas.find((a) => at.x >= a.x && at.x <= a.x + a.w && at.z >= a.z && at.z <= a.z + a.d)
          ?? room.areas[0];
        pool.scale.set(Math.min(r, 2 * Math.min(at.x - area.x, area.x + area.w - at.x)),
          Math.min(r, 2 * Math.min(at.z - area.z, area.z + area.d - at.z)), 1);
        pool.position.set(at.x, POOL.y, at.z);
        pool.updateMatrixWorld();
      }
    }
  }
  /** Light the room `id`, or nothing (`on` false: a dark room or the horror act). Only numbers change. */
  function aim(id: RoomId | undefined, on = true) {
    BOUNCE.level.value = 0;
    if (held) { held = false; light.shadow.focus = 1; Object.assign(light, { distance: SHADOW.reach, decay: 2, penumbra: .6 }); light.shadow.intensity = 1; }
    const key = id && on ? placed.get(id) : undefined;
    light.intensity = key ? key.intensity * scale * fill().key : 0;
    // Off: no shadow map renders and no catcher draws. Neither is part of a program or pipeline key.
    light.shadow.autoUpdate = !!key;
    if (catcher) {
      catcher.material.opacity = key ? SHADOW.catcher : 0;
      catcher.visible = !!key;
      if (key) {
        // The aimed room's floor only (over the rugs; furniture standing on it still hides it): a shadow never
        // lands in the next room through a wall.
        const { x, z, w, d } = key.floor;
        catcher.scale.set(w, d, 1);
        catcher.position.set(x + w / 2, .022, z + d / 2);
        catcher.updateMatrixWorld();
      }
    }
    if (!key) return;
    light.color.copy(key.colour);
    light.angle = key.angle;
    light.position.copy(key.at);
    light.target.position.set(key.at.x, 0, key.at.z);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
  }
  let held = false;
  /** M-078, act 3 on the TV: the camera's own night light over the room `eye` looks into, `gain` times. After `aim()`. */
  function watch(eye: { x: number; z: number; tx: number; tz: number }, height: number, gain: number) {
    const { level, back, up } = NIGHT_LIGHT, dx = eye.tx - eye.x, dz = eye.tz - eye.z, far = Math.hypot(dx, dz);
    BOUNCE.level.value = level * gain;
    BOUNCE.at.value.set(eye.x - dx / far * back, height + up, eye.z - dz / far * back);
  }
  /** Act 3: the light as the torch in the hand of somebody at `at`, `gain` times its strength. */
  function torch(at: { x: number; z: number; yaw: number }, gain: number, shadows: boolean) {
    const { intensity, angle, penumbra, decay, reach, hand, ahead, side, down, bounce } = TORCHES;
    const dx = -Math.sin(at.yaw), dz = -Math.cos(at.yaw);
    held = true;
    light.color.set(TORCHES.colour);
    const form = LIGHT.torch.value > 0;
    light.shadow.focus = form ? TORCHES.focus : 1;
    Object.assign(light, { distance: reach, decay, penumbra, angle: form ? TORCH_ANGLE : THREE.MathUtils.degToRad(angle), intensity: intensity * gain * scale * WET.value });
    // One light for both: the camera's own stays, unless there is none.
    if (BOUNCE.level.value) BOUNCE.level.value *= NIGHT_LIGHT.torch;
    else {
      BOUNCE.level.value = bounce * gain * WET.value;
      BOUNCE.at.value.set(at.x + dx * 1.4, hand - down * 1.4, at.z + dz * 1.4);
    }
    light.shadow.autoUpdate = shadows && light.intensity > 0;
    light.shadow.intensity = shadows ? 1 : 0;
    light.position.set(at.x + dx * ahead - dz * side, hand, at.z + dz * ahead + dx * side);
    light.target.position.set(at.x + dx * 3, hand - down * 3, at.z + dz * 3);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
  }
  /** M-115a: after `aim()` and `watch()`, in place of `torch()`: no hand in the picture has one. */
  function film(shot: { x: number; y: number; z: number; tx: number; ty: number; tz: number; light?: number }, gain: number) {
    const { angle, side, up, back, reach, bounce, full } = FILM, dx = shot.tx - shot.x, dz = shot.tz - shot.z, far = Math.hypot(dx, dz) || 1;
    const intensity = FILM.intensity * (shot.light ?? 1) * Math.min(1, ((Math.hypot(far, shot.ty - shot.y) + back) / (full + back)) ** 2);
    held = true;
    light.color.set(TORCHES.colour);
    Object.assign(light, { distance: reach, decay: TORCHES.decay, penumbra: TORCHES.penumbra, angle: THREE.MathUtils.degToRad(angle), intensity: intensity * gain * scale * WET.value });
    light.shadow.autoUpdate = light.intensity > 0;
    light.shadow.intensity = 1;
    light.position.set(shot.x - (dx * back + dz * side) / far, shot.y + up, shot.z - (dz * back - dx * side) / far);
    light.target.position.set(shot.tx, shot.ty, shot.tz);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    BOUNCE.level.value = bounce * gain * WET.value;
    BOUNCE.at.value.copy(light.position);
  }
  /** M-119, the TV's scene in Proprietara's living room: the night through the window on everybody (`gain`: 0 while they must not see), and
   *  on the walls her candle, once it burns. After `aim()`. */
  function night(gain: number, candle: { x: number; y: number; z: number } | undefined, flame: number) {
    held = true;
    light.color.set(MOON.colour);
    Object.assign(light, { distance: 0, decay: 0, penumbra: 1, angle: THREE.MathUtils.degToRad(MOON.angle), intensity: MOON.intensity * gain * scale });
    light.shadow.autoUpdate = light.intensity > 0;
    light.shadow.intensity = 1;
    light.position.set(...MOON.from);
    light.target.position.set(...MOON.to);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    const lit = candle && flame > 0;
    BOUNCE.level.value = lit ? MOON.candle * flame : MOON.walls * gain;
    if (lit) BOUNCE.at.value.set(candle.x, candle.y, candle.z); else BOUNCE.at.value.set(...MOON.from);
  }
  /** M-115b: the door at the end: a warm lamp low on the floor behind the camera, on everybody at the door; their shadows on the wood, and a little
   *  of it on the walls. After `aim()`. */
  function hold(from: Point3, to: Point3) {
    held = true;
    light.color.set(HOLD.colour);
    Object.assign(light, { distance: HOLD.reach, decay: HOLD.decay, penumbra: 1, angle: THREE.MathUtils.degToRad(HOLD.angle), intensity: HOLD.intensity * scale });
    light.shadow.autoUpdate = light.intensity > 0;
    light.shadow.intensity = .7;
    light.position.set(...from);
    light.target.position.set(...to);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    if (catcher) { catcher.material.opacity = 0; catcher.visible = false; }
    BOUNCE.level.value = HOLD.walls;
    BOUNCE.at.value.set(...from);
  }
  return {
    light, catcher, locate, aim, watch, torch, film, night, hold,
    /** Where room `id`'s key light hangs (its lamp), once the flat is located. */
    lampAt(id: RoomId) { return placed.get(id)?.at; },
    /** Phones: the pools of the rooms whose lamp is on (none in the horror act). */
    pools(dark: readonly string[], horror: boolean) {
      for (const [room, pool] of pools) {
        // M-040: the bake has the lamp's own light on the floor.
        pool.material.opacity = TONE.value || horror || dark.includes(room) ? 0 : 1;
        // Not drawn while off (visibility is not part of the program; prepare compiled it shown).
        pool.visible = pool.material.opacity > 0;
      }
    },
    set scale(value: number) { scale = value; },
    /** Things that move cast: every mesh under `object`. */
    caster(object: THREE.Object3D, on = true) {
      let list = meshes.get(object);
      if (!list) {
        list = [];
        // `noCast`: a mesh that never casts (Sebi's contact disc, his mouth's insides).
        object.traverse((node) => { if ((node as THREE.Mesh).isMesh && !node.userData.noCast) list!.push(node); });
        meshes.set(object, list);
      }
      for (const mesh of list) mesh.castShadow = on;
    },
    /** The meshes under `object` changed (Sebi's model replaced the capsule): list them again next time. */
    recast(object: THREE.Object3D) { meshes.delete(object); },
    dispose() {
      light.dispose();
      catcher?.geometry.dispose();
      catcher?.material.dispose();
      disc.dispose();
      glow?.dispose();
      for (const pool of pools.values()) pool.material.dispose();
    },
    /** TV: the flat's lit materials take the light and the shadows. */
    receiver(root: THREE.Object3D) {
      root.traverse((node) => { if ((node as THREE.Mesh).isMesh) node.receiveShadow = true; });
    },
  };
}
