import * as THREE from 'three';
import { CHARACTERS, COLORS, type Character } from './constants.ts';
import { buildApartment } from './level/blockout.ts';
import type { ApartmentModel } from './level/model.ts';
import { roomAt, type RoomId } from './level/apartment.ts';
import { RADIUS } from './level/motion.ts';
import type { Snapshot } from './protocol.ts';
import { ro } from './strings.ro.ts';

const palette = { ...COLORS, sebi: '#ff406e' };
/** Grey a dropped player's character is blended toward. */
const OFFLINE = new THREE.Color('#8a919c');

function actor(character: Character | 'sebi') {
  const group = new THREE.Group();
  // Standard, so the same actor reads right under the blockout's lights and the realistic apartment's environment.
  const material = new THREE.MeshStandardMaterial({ color: palette[character], roughness: .75 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(RADIUS, 1.26, 5, 10), material);
  body.position.y = .81;
  const label = document.createElement('canvas');
  label.width = 256;
  label.height = 72;
  const ctx = label.getContext('2d')!;
  ctx.fillStyle = palette[character];
  ctx.beginPath();
  ctx.roundRect(2, 2, 252, 68, 28);
  ctx.fill();
  ctx.strokeStyle = '#172337';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px system-ui';
  ctx.fillStyle = '#162435';
  ctx.fillText(character === 'sebi' ? ro.sebi : ro.characters[character], 128, 35);
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  tag.position.y = 1.84;
  tag.scale.set(.74, .21, 1);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(.24, .078, .08), new THREE.MeshBasicMaterial({ color: '#202a40' }));
  eyes.position.set(0, 1.43, -.15);
  group.add(body, tag, eyes);
  return { group, material, tag };
}

/** Sky seen through the windows of the realistic apartment. */
export const DAYLIGHT = '#d6e1ea';

export function createWorld(security = false) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#303e4d');
  const { frame, leaves, surfaces } = buildApartment();
  if (security) {
    // Mute the footage without reducing the legibility of UI and character colours.
    const color = new THREE.Color();
    for (const mesh of surfaces.values()) {
      const attr = mesh.geometry.getAttribute('color');
      for (let i = 0; i < attr.count; i++) {
        color.fromBufferAttribute(attr, i);
        const gray = color.r * .2126 + color.g * .7152 + color.b * .0722;
        attr.setXYZ(i, color.r * .79 + gray * .21, color.g * .79 + gray * .21, color.b * .79 + gray * .21);
      }
    }
  }
  const npc = actor('sebi');
  npc.group.scale.y = 1.12;
  npc.group.visible = false;
  scene.add(npc.group);
  let npcRoom: RoomId | undefined;
  const locations = new Map<Character, RoomId>();
  const characters = new Map(CHARACTERS.map((key) => [key, actor(key)]));
  const sun = new THREE.DirectionalLight('#fff4de', 1.65);
  sun.position.set(3, 5, 2);
  const sky = new THREE.HemisphereLight('#fff6e3', '#debfbe', 1.95);
  scene.add(frame, ...leaves.values(), ...surfaces.values(), sun, sky);
  let model: ApartmentModel | undefined;
  let last: Snapshot | undefined;
  for (const { group, tag } of characters.values()) {
    tag.visible = !security;
    scene.add(group);
  }

  /** Swap the blockout for the realistic apartment once it has loaded (M-019). */
  function attach(loaded: ApartmentModel, environment?: THREE.Texture) {
    model = loaded;
    scene.remove(frame, ...leaves.values(), ...surfaces.values());
    for (const mesh of [frame, ...leaves.values(), ...surfaces.values()]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    scene.add(loaded.root);
    if (environment) {
      // TV: the baked lightmaps carry the light; the environment only adds reflections and lights the actors.
      scene.environment = environment;
      sun.intensity = 0;
      sky.intensity = 0;
    }
    // Daylight behind the window glass (the bake is a winter afternoon); a dark background read as night.
    scene.background = new THREE.Color(DAYLIGHT);
    if (last) update(last);
  }

  function update(state: Snapshot, me?: Character) {
    last = state;
    if (model) {
      model.setDark(state.dark);
      for (const [id, leaf] of model.leaves) leaf.visible = state.closed.includes(id as RoomId);
    } else {
      for (const [id, surface] of surfaces) {
        surface.material.color.set(state.dark.includes(id) ? '#526588' : '#ffffff');
      }
      for (const [id, leaf] of leaves) leaf.visible = state.closed.includes(id);
    }
    const sebi = state.sebi;
    npcRoom = sebi ? roomAt(sebi) : undefined;
    npc.group.visible = !!sebi;
    if (sebi) {
      npc.group.position.set(sebi.x, 0, sebi.z);
      npc.group.rotation.y = sebi.yaw;
      npc.material.color.set(palette.sebi).multiplyScalar(state.dark.includes(npcRoom!) ? .4 : 1);
    }
    locations.clear();
    for (const [id, { group, material }] of characters) {
      const player = state.players.find((p) => p.character === id);
      // A phone that dropped mid-round leaves its character standing where it was, greyed (M-021): it never
      // vanishes from the cameras. Only hiding takes a character out of the picture.
      group.visible = !!player && id !== me && !player.hidden && (player.connected || state.phase === 'playing');
      if (!player || !group.visible) continue;
      locations.set(id, roomAt(player));
      group.position.set(player.x, 0, player.z);
      group.rotation.y = player.yaw;
      material.color.set(COLORS[id]).multiplyScalar(state.dark.includes(roomAt(player)) ? .28 : 1);
      if (!player.connected) material.color.lerp(OFFLINE, .6);
    }
  }
  function showRoom(id: RoomId) {
    npc.group.visible = npcRoom === id;
    for (const [character, { group }] of characters) group.visible = locations.get(character) === id;
  }
  function dispose() {
    model?.dispose();
    scene.environment?.dispose();
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh || node instanceof THREE.Sprite)) return;
      node.geometry.dispose();
      if (node instanceof THREE.Sprite) node.material.map?.dispose();
      node.material.dispose();
    });
  }
  return { scene, update, showRoom, attach, dispose, get model() { return model; } };
}
