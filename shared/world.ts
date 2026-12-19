import * as THREE from 'three';
import { CHARACTERS, COLORS, type Character } from './constants.ts';
import { buildApartment } from './level/blockout.ts';
import { TORCH, type ApartmentModel, type ThreeRenderer } from './level/model.ts';
import { DOOR_ROOMS, furniture, inRed, RED, roomAt, rooms, taps, type RoomId } from './level/apartment.ts';
import { createRedRoom } from './redroom.ts';
import { LURE } from './constants.ts';
import { pieceRoom, RADIUS } from './level/motion.ts';
import type { Snapshot } from './protocol.ts';
import { ro } from './strings.ro.ts';

const palette = { ...COLORS, sebi: '#ff406e' };
/** Grey a dropped player's character is blended toward. */
const OFFLINE = new THREE.Color('#8a919c');

/** What a room's camera can see: the room and every room behind one of its doors (walls hide the rest). */
export const SEEN_FROM = new Map<RoomId, ReadonlySet<RoomId>>(rooms.map(({ id }) => {
  const seen = new Set<RoomId>([id]);
  for (const sides of DOOR_ROOMS.values()) if (sides.includes(id)) for (const other of sides) seen.add(other);
  return [id, seen];
}));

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

/** Lure props: Sebi's clothes in a heap on the floor, and water running from a tap or a shower head. Simple shapes
 *  until the art pass; each keeps the room it is in, so a TV feed draws only its own. */
const CLOTH = ['#8d4fd1', '#f2efe6', '#2f6fb3', '#d94f4f'];
function clothesPile() {
  const group = new THREE.Group();
  CLOTH.forEach((color, i) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(.34 - i * .04, .035, .26 - i * .03),
      new THREE.MeshStandardMaterial({ color, roughness: .95 }));
    piece.position.set((i % 2 - .5) * .12, .02 + i * .03, (i > 1 ? .08 : -.06));
    piece.rotation.set((i - 1.5) * .08, i * 1.1, (1.5 - i) * .1);
    group.add(piece);
  });
  group.visible = false;
  return group;
}
/** Where the water leaves each fixture and how far it falls (metres); the model's own tap replaces `from` on attach. */
const STREAMS: Record<string, { node?: string; from: number; to: number; radius: number }> = {
  bathSink: { node: 'bath__bathSink_tap', from: 1.02, to: .84, radius: .012 },
  bathtub: { node: 'bath__bathtub_shower_head', from: 1.9, to: .12, radius: .07 },
  bath2Sink: { node: 'bath2__bath2Sink_tap', from: 1.02, to: .84, radius: .012 },
  bath2Shower: { from: 2.0, to: .05, radius: .09 },
};
function waterStream(id: string) {
  const { box } = furniture.find((piece) => piece.id === id)!;
  const { from, to, radius } = STREAMS[id];
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * .6, radius, 1, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: .62, depthWrite: false, side: THREE.DoubleSide }));
  mesh.scale.y = from - to;
  mesh.position.set(box.x + box.w / 2, (from + to) / 2, box.z + box.d / 2);
  mesh.visible = false;
  return mesh;
}

/** Sky seen through the windows of the realistic apartment. */
export const DAYLIGHT = '#d6e1ea';
/** The same windows once the power is cut: night. */
export const NIGHT = '#05080d';
const NIGHT_FOG = new THREE.Color(NIGHT), RED_FOG = new THREE.Color('#16040a');
const NOTHING: ReadonlySet<RoomId> = new Set();
/** Phone fog: off in acts 1–2 (far away), black and close in the horror act, so the torch beam ends in the dark. */
const FOG = { clear: [60, 90], horror: [1.2, 8.5] } as const;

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
  const piles = Array.from({ length: LURE.piles }, clothesPile);
  const pileRooms: (RoomId | undefined)[] = [];
  const streams = new Map(taps.map((piece) => [piece.id, { mesh: waterStream(piece.id), room: pieceRoom(piece.box), on: false }]));
  scene.add(...piles, ...[...streams.values()].map((stream) => stream.mesh));
  const locations = new Map<Character, RoomId>();
  const characters = new Map(CHARACTERS.map((key) => [key, actor(key)]));
  const sun = new THREE.DirectionalLight('#fff4de', 1.65);
  sun.position.set(3, 5, 2);
  const sky = new THREE.HemisphereLight('#fff6e3', '#debfbe', 1.95);
  scene.add(frame, ...leaves.values(), ...surfaces.values(), sun, sky);
  // Phones only. Set from the start (far away), so the flip moves two numbers and compiles nothing.
  const fog = security ? undefined : new THREE.Fog(NIGHT, ...FOG.clear);
  if (fog) scene.fog = fog;
  let horror = false;
  function setHorror(on: boolean) {
    horror = on;
    TORCH.value = on && !security && !spectator ? 1 : 0;
    // TV: the power is out, so what the bake does not cover (door leaves, frames) goes as dark as the rooms;
    // the people keep a faint glow of their own colour so the night cameras still show them.
    if (security) scene.environmentIntensity = on ? .1 : 1;
    if (fog) [fog.near, fog.far] = on && !spectator ? FOG.horror : FOG.clear;
    if (model) (scene.background as THREE.Color).set(on ? NIGHT : DAYLIGHT);
  }
  /** A ghost watches through the room cameras: no torch, no fog (the page grades the picture itself). */
  let spectator = false;
  function setSpectator(on: boolean) {
    spectator = on;
    setHorror(horror);
  }
  let model: ApartmentModel | undefined;
  let last: Snapshot | undefined;
  // Behind the red door (built from the loaded apartment; the blockout has no red room).
  let red: ReturnType<typeof createRedRoom> | undefined;
  let propRoom: RoomId | undefined;
  let wallGone = false;
  for (const { group, tag } of characters.values()) {
    tag.visible = !security;
    scene.add(group);
  }

  /** Swap the blockout for the realistic apartment once it has loaded (M-019). */
  function attach(loaded: ApartmentModel, environment?: THREE.Texture) {
    model = loaded;
    darkKey = undefined;
    windowKey = '';
    scene.remove(frame, ...leaves.values(), ...surfaces.values());
    for (const mesh of [frame, ...leaves.values(), ...surfaces.values()]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    scene.add(loaded.root);
    red = createRedRoom(loaded, !security);
    scene.add(red.holder, red.thermostat);
    // The water falls from the model's own tap or shower head, where it has one.
    for (const [id, { mesh }] of streams) {
      const node = STREAMS[id].node && loaded.root.getObjectByName(STREAMS[id].node!);
      if (!node) continue;
      const at = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
      const to = STREAMS[id].to;
      mesh.scale.y = Math.max(.1, at.y - to);
      mesh.position.set(at.x, (at.y + to) / 2, at.z);
    }
    if (environment) {
      // TV: the baked lightmaps carry the light; the environment only adds reflections and lights the actors.
      scene.environment = environment;
      sun.intensity = 0;
      sky.intensity = 0;
    }
    // Daylight behind the window glass (the bake is a winter afternoon); a dark background read as night.
    scene.background = new THREE.Color(horror ? NIGHT : DAYLIGHT);
    if (last) update(last);
  }

  let darkKey: string | undefined;
  let windowKey = '';
  function update(state: Snapshot, me?: Character) {
    last = state;
    if ((state.act === 3) !== horror) setHorror(state.act === 3);
    if (model) {
      // Re-walks every material: only when a switch actually changed something.
      const key = state.dark.join();
      if (key !== darkKey) { darkKey = key; model.setDark(state.dark); }
      const open = state.windows.join() + (state.act === 3 ? '|night' : '');
      if (open !== windowKey) { windowKey = open; model.setWindows(state.windows, state.act === 3); }
      for (const [id, leaf] of model.leaves) leaf.visible = state.closed.includes(id as RoomId);
    } else {
      for (const [id, surface] of surfaces) {
        surface.material.color.set(state.dark.includes(id) ? '#526588' : '#ffffff');
      }
      for (const [id, leaf] of leaves) leaf.visible = state.closed.includes(id);
    }
    piles.forEach((pile, i) => {
      const heap = state.clothes[i];
      pile.visible = !!heap;
      pileRooms[i] = heap && roomAt(heap);
      if (!heap) return;
      pile.position.set(heap.x, 0, heap.z);
      pile.rotation.y = heap.id * 2.4;
    });
    for (const [id, stream] of streams) stream.mesh.visible = stream.on = state.water.includes(id);
    if (red) {
      const at = red.update(state, me, performance.now());
      propRoom = at && roomAt(at);
      wallGone = !!state.red && state.red.thermostat !== 'wall' && state.red.thermostat !== 'hung';
    }
    const sebi = state.sebi;
    npcRoom = sebi ? roomAt(sebi) : undefined;
    npc.group.visible = !!sebi;
    if (sebi) {
      npc.group.position.set(sebi.x, 0, sebi.z);
      npc.group.rotation.y = sebi.yaw;
      npc.material.color.set(palette.sebi).multiplyScalar(state.dark.includes(npcRoom!) ? .4 : 1);
      npc.material.emissive.set(palette.sebi).multiplyScalar(horror && (security || spectator) ? .3 : 0);
    }
    locations.clear();
    for (const [id, { group, material, tag }] of characters) {
      const player = state.players.find((p) => p.character === id);
      // A phone that dropped mid-round leaves its character standing where it was, greyed (M-021): it never
      // vanishes from the cameras. Only hiding takes a character out of the picture.
      // A ghost is out of the picture: Sebi and the cameras no longer see them.
      group.visible = !!player && id !== me && !player.hidden && !player.ghost && (player.connected || state.phase === 'playing');
      if (!player || !group.visible) continue;
      locations.set(id, roomAt(player));
      group.position.set(player.x, 0, player.z);
      group.rotation.y = player.yaw;
      material.color.set(COLORS[id]).multiplyScalar(state.dark.includes(roomAt(player)) ? .28 : 1);
      material.emissive.set(COLORS[id]).multiplyScalar(horror && (security || spectator) ? .22 : 0);
      if (!player.connected) material.color.lerp(OFFLINE, .6);
      tag.material.color.set(player.connected ? '#ffffff' : '#9aa0a8');
    }
  }
  /** Compile every shader and upload every lightmap now, with all door leaves and rooms drawn, so the first
   *  closed door or switched-off light later in the round does not stall a frame (M-021). `compile`: the WebGPU
   *  wall draws every feed's pipeline once instead (its shaders depend on the feed's render pass). */
  async function prepare(renderer: ThreeRenderer, camera: THREE.Camera, target: THREE.RenderTarget | null,
    compile?: () => void | Promise<void>) {
    if (!model) return;
    const leavesShown = [...model.leaves.values()].map((leaf) => [leaf, leaf.visible] as const);
    for (const [leaf] of leavesShown) leaf.visible = true;
    for (const nodes of model.byRoom.values()) for (const node of nodes) node.visible = true;
    for (const { group } of characters.values()) group.visible = true;
    npc.group.visible = true;
    // Lure props too: the first dropped pile or running tap must not compile a shader mid-round.
    for (const pile of piles) pile.visible = true;
    for (const stream of streams.values()) stream.mesh.visible = true;
    if (red) red.holder.visible = red.thermostat.visible = true;
    for (const texture of model.lightmaps) renderer.initTexture(texture);
    if (compile) await compile();
    else {
      // Compile for the target the feeds draw into (no tone mapping, linear): the screen variant differs.
      // compile() runs synchronously inside compileAsync, so the target only has to be bound for the call.
      const gl = renderer as THREE.WebGLRenderer;
      const previous = gl.getRenderTarget();
      gl.setRenderTarget(target as THREE.WebGLRenderTarget | null);
      const compiled = gl.compileAsync(scene, camera);
      gl.setRenderTarget(previous);
      await compiled;
    }
    for (const [leaf, shown] of leavesShown) leaf.visible = shown;
    if (red) red.holder.visible = red.thermostat.visible = false;
    if (last) update(last);
  }
  function showRoom(id: RoomId) {
    // From the flip on, Andrei's camera is the red room's: nothing of the flat is in its picture.
    const behind = horror && id === RED.door;
    const seen = behind ? NOTHING : SEEN_FROM.get(id)!;
    if (model) for (const [room, nodes] of model.byRoom) for (const node of nodes) node.visible = seen.has(room);
    if (red) {
      red.holder.visible = behind;
      if (wallGone) for (const mesh of model!.thermostat) mesh.visible = false;
      red.thermostat.visible = propRoom !== undefined && (propRoom === id || seen.has(propRoom));
    }
    npc.group.visible = npcRoom === id;
    for (const [character, { group }] of characters) group.visible = locations.get(character) === id;
    piles.forEach((pile, i) => { pile.visible = pileRooms[i] !== undefined && seen.has(pileRooms[i]!); });
    for (const stream of streams.values()) stream.mesh.visible = stream.on && seen.has(stream.room);
  }
  /** Phones: the red room is only drawn for an eye that is inside it. */
  function view(eye: { x: number; z: number }) {
    if (red) red.holder.visible = horror && inRed(eye);
    if (fog) fog.color.copy(horror && inRed(eye) ? RED_FOG : NIGHT_FOG);
  }
  function dispose() {
    red?.dispose();
    TORCH.value = 0;
    model?.dispose();
    scene.environment?.dispose();
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh || node instanceof THREE.Sprite)) return;
      node.geometry.dispose();
      if (node instanceof THREE.Sprite) node.material.map?.dispose();
      for (const material of [node.material].flat()) material.dispose();
    });
  }
  return { scene, update, showRoom, attach, prepare, dispose, setSpectator, view, get model() { return model; },
    get redShapes() { return red?.shapes; } };
}
