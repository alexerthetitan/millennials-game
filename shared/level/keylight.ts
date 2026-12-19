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

export interface Key {
  /** Model node of the room's main ceiling lamp; none: the middle of the room's largest area. */
  lamp?: string;
  colour: string;
  /** Candela (three's physical spot light: decay 2). */
  intensity: number;
  /** Half-angle of the cone, degrees. */
  angle: number;
}

const warm = '#ffc48a';
/** Per room. The lamps of the bake are warm; the bathrooms' are whiter (tiles, a strip light). */
export const KEYS: Record<RoomId, Key> = {
  living: { lamp: 'living__decor__ceiling_lamp', colour: warm, intensity: 7, angle: 62 },
  kitchen: { lamp: 'kitchen__decor__pendant_lamp_0', colour: '#ffd2a0', intensity: 6, angle: 60 },
  bath: { lamp: 'bath__decor__ceiling_lamp', colour: '#ffe4c8', intensity: 5, angle: 66 },
  bath2: { colour: '#fff0dc', intensity: 4, angle: 66 },
  sebi: { lamp: 'sebi__decor__ceiling_lamp', colour: warm, intensity: 7, angle: 62 },
  andrei: { lamp: 'andrei__decor__ceiling_spots', colour: warm, intensity: 8, angle: 62 },
  gaming: { lamp: 'gaming__decor__ceilingLamp', colour: warm, intensity: 8, angle: 62 },
  hall: { colour: '#ffcc90', intensity: 7, angle: 70 },
};
/** One 1024 map, PCF with a soft radius (three r187 removed PCFSoftShadowMap; PCF + radius replaced it). */
/** `reach`: the light's distance, also its shadow camera's far plane (three sets far = distance): short, so it
 *  hardly reaches the next room through a wall (walls do not cast). */
export const SHADOW = { size: 1024, radius: 4, bias: -.0004, normalBias: .025, near: .15, reach: 4.5,
  /** Phones: how dark the shadow on the floor catcher is. */
  catcher: .38 } as const;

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
    }
  }
  /** Light the room `id`, or nothing (`on` false: a dark room or the horror act). Only numbers change. */
  function aim(id: RoomId | undefined, on = true) {
    const key = id && on ? placed.get(id) : undefined;
    light.intensity = key ? key.intensity * scale : 0;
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
  return {
    light, catcher, locate, aim,
    set scale(value: number) { scale = value; },
    /** Things that move cast: every mesh under `object`. */
    caster(object: THREE.Object3D, on = true) {
      let list = meshes.get(object);
      if (!list) {
        list = [];
        object.traverse((node) => { if ((node as THREE.Mesh).isMesh) list!.push(node); });
        meshes.set(object, list);
      }
      for (const mesh of list) mesh.castShadow = on;
    },
    dispose() { light.dispose(); catcher?.geometry.dispose(); catcher?.material.dispose(); },
    /** TV: the flat's lit materials take the light and the shadows. */
    receiver(root: THREE.Object3D) {
      root.traverse((node) => { if ((node as THREE.Mesh).isMesh) node.receiveShadow = true; });
    },
  };
}
