import { outlet } from './fx/water.ts';
import { roundNow } from './pause.ts';
import { hook } from './hooks.ts';
import * as THREE from 'three';
import { CHARACTERS, COLORS, HZ, LOCKUP, type Character } from './constants.ts';
import { buildApartment } from './level/blockout.ts';
import { AFTERGLOW, TORCH, type ApartmentModel, type ThreeRenderer } from './level/model.ts';
import { CASE_DOWN, CHAIR_DOWN, CURTAIN_TORN, SHOVED, TABLE_SHOVED, DOOR_ROOMS, FRIDGE_DOWN, furniture, holeOf, inRed, onStairs, RED, RED_BROKEN, roomAt, rooms, stairHeight, taps, WALL_HEIGHT, walls, WELL, type Rect, type RoomId } from './level/apartment.ts';
import { createRedRoom, prop } from './redroom.ts';
import type { Lying } from './redbed.ts';
import { createStairwell } from './stairwell.ts';
import { feastHeight } from './santas/after.ts';
import { createFeastBodies } from './santas/bodies.ts';
import { heightOn, SEARCHED, TOP } from './level/stairs.ts';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { eyesKit, MIRROR } from './level/eyes.ts';
import { CATCH_SLAP, LURE, SLAP } from './constants.ts';
import { onCase, pieceRoom, RADIUS, spotRoom } from './level/motion.ts';
import type { Snapshot } from './protocol.ts';
import { offCameras, SIGN_ROOMS } from './haunt.ts';
import { CAMERA, feeds, feedView } from './level/cameras.ts';
import { AIR, AMBIENT, BEAM, BEAMS, CAMERA_LIT, dayFog, lampsOn, eyesNight, fill, setWatching, NIGHT_STUDIO, FOG, HAZE, WET, flicker, flickerLevel, setCameras, setCleanFloor, setLook, setOldLook, setTheme, STEADY_DIM, TONE, SOAKED_NOW, steadiness, watched } from './level/look.ts';
import { GLOSS_ON, PERSON, seenFrom, STUDIO_ON } from './characters/person.ts';
import type { Double } from './sebi/double.ts';
import { createHouse } from './house.ts';
import { createKeyLight, GHOST_LIGHT, HOLD } from './level/keylight.ts';
import { createHeaters } from './heaters.ts';
import { createProps } from './props.ts';
import { createCovers, type Covers } from './covers.ts';
import { CURTAINS, fromNook, nookOf, type Nook } from './level/hiding.ts';
import { createWardrobes, type Wardrobes } from './wardrobes.ts';
import { createCurtains, type Curtains } from './curtains.ts';
import { createWindows, type Windows } from './windows.ts';
import { createDust } from './dust.ts';
import { coldAir, createBreath } from './breath.ts';
import { PANE_COLD, paneCold } from './level/view.ts';
import { LIGHT, setLighting } from './level/lighting.ts';
import { createShafts, SHAFTS } from './shafts.ts';
import { createPile, HEAP_DIM } from './clothes/pile.ts';
import { loadClothes } from './clothes/models.ts';
import { createTvs } from './tvs.ts';
import { createPc } from './pc.ts';
import { createSebiActor, type SebiActor } from './sebi/actor.ts';
import { createPlayerActor, GHOST_LEAK, LIFT, type PlayerActor, type PlayerSight } from './players/actor.ts';
import { createAnkleClips, createBookClips, createCatchClips, createFeastClips, createFriendClips, createRoachClips, createRailClips, createSlapClips, createStairsClips } from './players/slaps.ts';
import { createAside, freeOf, createCatching, over } from './players/catching.ts';
import { createEarHold } from './players/earhold.ts';
import { after, createEarWalk } from './players/earwalk.ts';
import { hammerOf, nailing } from './players/moves.ts';
import { dropShades } from './players/parts.ts';
import { createHammering } from './players/hammering.ts';
import { createSaxing } from './players/saxing.ts';
import { CHAIR_FELL, CHAIR_LIES, chairSettles, createWrestling } from './players/wrestling.ts';
import { createBathing } from './players/bathing.ts';
import { createSlippers } from './players/slippers.ts';
import { createBilling } from './players/billing.ts';
import { fists, leafAt } from './act1/bath.ts';
import { createRugLight } from './act2/rug.ts';
import { createShouldered } from './players/shouldered.ts';
import { createDoorBodies } from './act2/bodies.ts';
import { ankleGrip, createAnkleBodies, inHand } from './act5/ankle.ts';
import { act5 } from './act5/stage.ts';
import { createGather } from './characters/gather.ts';
import { createRoachBodies, createRoachMan } from './roachman/bodies.ts';
import { roachChase } from './roachman/stage.ts';
import { createRaceBodies } from './act2/racing.ts';
import { createStairsBodies } from './act4/stairs.ts';
import { act4 } from './act4/stage.ts';
import { createRailBodies, createRailDress } from './rail/bodies.ts';
import { railChase } from './rail/stage.ts';
import { createBalconyBodies } from './balcony/bodies.ts';
import { createOutside } from './balcony/outside.ts';
import { CARTON } from './level/items.ts';
import { outsideOf, STACK } from './balcony/stage.ts';
import { createBookcase, LIES } from './act3/bookcase.ts';
import { createWreck } from './act3/case.ts';
import { createFridgeBodies } from './act5/fridge/bodies.ts';
import { DOWN, LAID, LIES as LIES_AT, OPEN } from './act5/fridge/fall.ts';
import { createFridge } from './act5/fridge/prop.ts';
import { atFridge } from './act5/fridge/stage.ts';
import { createBurstBodies } from './reddoor/bodies.ts';
import { createHole, createLastBodies } from './last/bodies.ts';
import { fridgeOpen, hasFallen, inFridge, lastOne } from './last/scene.ts';
import { createBrokenDoor, leafAngle } from './reddoor/door.ts';
import { bursting } from './reddoor/scene.ts';
import { act2, clothAt, COFFEE_TABLE, goesIn, hisEyes, seenHiding, SWEPT, sweptOff, tableAt } from './act2/stage.ts';
import { shotOf, type Shot } from './moment.ts';
import { createHandlamps, TORCH_DOWN } from './players/handlamp.ts';
import { createFeelings } from './players/moods.ts';
import { createSlapping } from './players/slapping.ts';
import { atDoor, DOOR_ID, doorYaw } from './door.ts';
import { boxInSight, inFlat, pictureOf, sightsOf } from './level/behindwalls.ts';
import { cornersOf, mirrorPart } from './level/mirrorpart.ts';
import type { Holding } from './players/door/holding.ts';
import { crushed, PC_SEAT, seatById, TOPPLES } from './level/seats.ts';
import { createSeatBack } from './seat-back.ts';
import { createSeating } from './players/seating.ts';
import { createTurning } from './players/turning.ts';
import { friendIn, inSight, lastFriend, LIE_CLIP, lying, placesFor, THRIFT, type Friend } from './friends.ts';
import { playerLoader } from './players/rig.ts';
import { createDoors, type Doors } from './doors.ts';
import { createSill } from './sill.ts';
import { createReactions } from './reactions.ts';
import { airOf, beamOf, createTorchlight, shines } from './torchlight.ts';
import { loadAdita, type Adita } from './adita/model.ts';
import { filmBody, filmLit, flowTick, inWay, SQUAT, VERMIN } from './vermin.ts';
import { createCritters, type Critters } from './vermin/scene.ts';
import { createWasher } from './vermin/washer.ts';
import { unseen } from './granny/attack.ts';
import { friendSeen } from './friendplace.ts';
import { createFriend, createFriendShoe } from './friend.ts';
import { leftOut } from './moment.ts';
import { createAct1Props } from './act1/props.ts';
import { telling, untold } from './granny/story.ts';
import { loadGranny, type Granny } from './granny/model.ts';
import { liftLine, mouthAt } from './adita/story.ts';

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
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(.24, .078, .08), new THREE.MeshBasicMaterial({ color: '#202a40' }));
  eyes.position.set(0, 1.43, -.15);
  group.add(body, eyes);
  return { group, material, parts: [body, eyes] as THREE.Object3D[], body: [body] };
}

/** Where the water leaves each fixture and how far it falls (metres); the model's own tap replaces `from` on attach. */
const STREAMS: Record<string, { node?: string; from: number; to: number; radius: number; /** The end of its spout in the model (the model's own nodes are merged by the time it could be asked). */ at?: { x: number; z: number } }> = {
  bathSink: { node: 'bath__bathSink_tap', from: 1.02, to: .84, radius: .012 },
  bathtub: { from: .67, to: .17, radius: .015, at: { x: 5.112, z: 1.45 } },
  bath2Sink: { node: 'bath2__bath2Sink_tap', from: 1.02, to: .84, radius: .012 },
  bath2Shower: { from: 2.0, to: .05, radius: .09 },
};
/** Water running from a tap or a shower head: a simple shape. */
function waterStream(id: string) {
  const { box } = furniture.find((piece) => piece.id === id)!;
  const { from, to, radius, at = { x: box.x + box.w / 2, z: box.z + box.d / 2 } } = STREAMS[id];
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * .6, radius, 1, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#c4ecff', transparent: true, opacity: .75, depthWrite: false, side: THREE.DoubleSide }));
  mesh.scale.y = from - to;
  mesh.position.set(at.x, (from + to) / 2, at.z);
  mesh.visible = false;
  return mesh;
}

/** Sky seen through the windows of the realistic apartment. */
export const DAYLIGHT = '#d6e1ea';
/** The same windows once the power is cut: night. */
export const NIGHT = '#05080d';
/** WebGPU TV: the daylight behind the glass in HDR, over the bloom threshold (step 4: the windows glow a little,
 *  like a camera looking into the light). Phones have no bloom and keep the plain colour. */
export const SKY_GAIN = 3.4;
/** M-040, acts 1-2, both screens: the sky in the reference pictures, under their exposure. */
export const DAY_GAIN = 1.5;
const BEHIND = '#2a2a2a';
const NIGHT_FOG = new THREE.Color(NIGHT), RED_FOG = new THREE.Color('#16040a');
const feedOf = new Map(feeds.map((feed) => [feed.id, feed]));
const NOTHING: ReadonlySet<RoomId> = new Set(), HALL: ReadonlySet<RoomId> = new Set(['hall']);
/** M-110: how bright the others' torches are on what they light up, and how high they are held. */
const SHINE = { level: .9, high: .95 } as const;
/** M-055: how bright the outline is that a dead torch leaves. */
const GLOW = .11;

/** The phones' mirror. `reflect` gets its drawing of the scene, to show and hide things for it. */
function webglMirror(shape: THREE.BufferGeometry, size: number, reflect: (draw: () => void) => void, cull: (eye: THREE.Camera) => void) {
  const glass = new Reflector(shape, { textureWidth: size, textureHeight: size / 2, clipBias: .003, color: MIRROR.tint, multisample: 0 });
  // The picture is the whole mirrored view sampled by projection, so it takes the screen's shape (long side `size`),
  // not the glass's.
  const draw = glass.onBeforeRender, target = glass.getRenderTarget(), screen = new THREE.Vector2();
  // Its camera is a copy of the eye's, with all its layers: the outlines' layer is not for the mirror (client/outline.ts).
  const eyeIn = glass.getReflectionCamera as (camera: THREE.Camera) => THREE.Camera;
  glass.getReflectionCamera = ((camera: THREE.Camera) => { const own = eyeIn.call(glass, camera); own.layers.set(0); return own; }) as typeof glass.getReflectionCamera;
  const corners = cornersOf(shape);
  glass.onBeforeRender = function (...args) {
    args[0].getDrawingBufferSize(screen);
    const long = Math.max(screen.x, screen.y, 1);
    const tw = Math.max(64, Math.round(size * screen.x / long)), th = Math.max(64, Math.round(size * screen.y / long));
    if (target.width !== tw || target.height !== th) target.setSize(tw, th);
    // M-203: only the part of the picture the glass shows is drawn, pixel for pixel the same: what lies outside it is culled.
    const gl = args[0], render = gl.render;
    gl.render = (what, eye) => {
      const part = mirrorPart(corners, glass.matrixWorld, eye, tw, th);
      if (part) {
        target.viewport.set(part.x, part.y, part.w, part.h);
        target.scissor.copy(target.viewport);
        target.scissorTest = true;
        gl.setRenderTarget(target);
        eye.projectionMatrix.premultiply(part.crop);
      }
      cull(eye);
      try { render.call(gl, what, eye); } finally {
        target.viewport.set(0, 0, tw, th);
        target.scissor.set(0, 0, tw, th);
        target.scissorTest = false;
      }
    };
    try { reflect(() => draw.apply(glass, args)); } finally { gl.render = render; }
  };
  return { glass, target, free: () => glass.dispose() };
}

/** M-203: how far a body reaches from where it stands, on the plan (metres). */
const BODY = 1.3;
/** M-191: what he does while he pays nobody any mind. */
const WALKS_BY: ReadonlySet<string> = new Set(['Routine', 'Carry', 'Relocate', 'GoToThermostat', 'Leave']);
/** M-115a: how high they jump (metres), and for how long (seconds). */
const JUMP = { bowls: .03, plates: .014, for: .16 };

/** `security`: the camera wall (muted footage, one room a feed, no torch of one's own). `cast`: who plays, so their models load
 *  with the flat (whoever comes later loads when they appear). `detailed` (M-062): the TV's files and lit materials; a laptop
 *  player has them too, seen as a phone sees: with a torch, mirrors and the phones' fog. */
export function createWorld(security = false, cast: readonly Character[] = [], detailed = security) {
  STUDIO_ON.value = security ? 1 : PERSON.near;
  const files = detailed ? 'tv' : 'phone';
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
  let sebiModel: SebiActor | undefined, prepared = false;
  // M-038: the players' models, each in its own capsule's group once it has loaded.
  const models = new Map<Character, PlayerActor>();
  // M-058: the slaps, their clips once useSlaps() was called.
  const seating = createSeating(), turning = createTurning();
  const slapClips = createSlapClips(), slapping = createSlapping(slapClips.clip);
  let slaps = false;
  // M-069: what their faces show.
  const feelings = createFeelings();
  // M-061: and Sebi's, once useCatches() was called.
  let noCatch: (() => void) | undefined;
  const catchClips = createCatchClips(() => noCatch?.()), catching = createCatching(catchClips.clip), aside = createAside(), earWalk = createEarWalk(catchClips.clip), earHold = createEarHold(catchClips.clip), wrestling = createWrestling(catchClips.clip), struggling = createShouldered(catchClips.clip), bathing = createBathing(catchClips.clip), slippers = createSlippers(catchClips.clip), billing = createBilling(catchClips.clip), doorBodies = createDoorBodies(catchClips.clip), raceBodies = createRaceBodies(catchClips.clip), balconyBodies = createBalconyBodies(catchClips.clip);
  // M-145: the bookcase's, and what it does to the room.
  const nape = new THREE.Vector3(), drift = new THREE.Vector3();
  const bookClips = createBookClips(), bookcase = createBookcase((who, name) => (name.startsWith('Book') ? bookClips : catchClips).clip(who, name));
  let lining: number | undefined, redLeant = false;
  let wreck: ReturnType<typeof createWreck> | undefined, bookLeaf: number | undefined;
  const ankleClips = createAnkleClips(), ankleBodies = createAnkleBodies(ankleClips.clip);
  /** M-165: whose trouser leg is taken together in his fist, and what does it. */
  let grasped = false, gathered: { who: Character; rig: object; set: (much: number) => void } | undefined;
  const friendClips = createFriendClips();
  /** M-200, phones: the friends who sit or lie, and when each was last moved. */
  const calm = new Set<Character>(), moved = new Map<Character, number>();
  const stairsClips = createStairsClips(), stairsBodies = createStairsBodies(stairsClips.clip);
  const feastClips = createFeastClips(), feastBodies = createFeastBodies(feastClips.clip);
  const railClips = createRailClips(), railBodies = createRailBodies(railClips.clip), railDress = createRailDress();
  // M-167: the tall man of cockroaches.
  // M-198: a friend's part in it: the torch's clip is the roach man's, the others came with the catches.
  const friends = createFriend((who, name) => (name === 'RoachLight' ? roachClips : catchClips).clip(who, name)), friendShoe = createFriendShoe();
  const roachClips = createRoachClips(), roachBodies = createRoachBodies((who, name) => roachClips.clip(who, name) ?? catchClips.clip(who, name)), roachMan = createRoachMan(!security);
  scene.add(roachMan.group);
  // M-169: chase 11, and the fridge that goes over in it.
  const fridgeBodies = createFridgeBodies();
  // M-160: the red door's scene, and the door in two.
  const burstBodies = createBurstBodies(), lastBodies = createLastBodies(), holes = CHARACTERS.map((who) => ({ id: holeOf(who), mesh: createHole(who) }));
  let redLeaf: ReturnType<typeof createBrokenDoor> | undefined;
  let fridge: ReturnType<typeof createFridge> | undefined;
  // M-072: the crate, the plank and the hammer of the one who nails the barricade.
  const hammering = createHammering(), saxing = createSaxing(), handlamps = createHandlamps(CHARACTERS);
  let enlist: ((who: Character) => void) | undefined;
  let onModel: ((who: Character, group: THREE.Group) => void) | undefined;
  const held = new THREE.Vector3();
  /** M-115a: the TV shows a film camera's picture (moment.ts): everybody is lit by its light alone, without the camera wall's lift. */
  /** `posed`: a filmed scene has a player's screen (`look`, before `view`): no breath of their own hangs before it. */
  let filmed = false, posed = false, atWasher: Character | undefined;
  /** M-115a: the thermostat in the hand that closed on it, as it lay in it then; `at`: since when it goes over between both. */
  const wrestled = { at: -1e9, grips: false, held: new THREE.Matrix4(), now: new THREE.Matrix4(), off: new THREE.Vector3(), turn: new THREE.Quaternion(), size: new THREE.Vector3() };
  /** M-117: that camera. */
  let filming: Shot | undefined;
  const heaps = Array.from({ length: LURE.piles }, createPile), piles = heaps.map(({ group }) => group);
  const pileRooms: (RoomId | undefined)[] = [];
  let dimCloth: THREE.MeshStandardMaterial | undefined;
  const streams = new Map(taps.map((piece) => [piece.id, outlet(piece.id, pieceRoom(piece.box), waterStream(piece.id), security)]));
  scene.add(...piles, ...[...streams.values()].map((stream) => stream.mesh));
  const locations = new Map<Character, RoomId>();
  const characters = new Map(CHARACTERS.map((key) => [key, actor(key)]));
  // M-025 step 1: less flat fill light (was 1.65 / 1.95): the actors get shape from the key light (step 3).
  const sun = new THREE.DirectionalLight('#fff4de', AMBIENT.sun);
  sun.position.set(3, 5, 2);
  const sky = new THREE.HemisphereLight('#fff6e3', '#debfbe', AMBIENT.sky);
  setCameras(security);
  // Whoever ended the last round as a ghost is alive again.
  setWatching(false);
  setLook(false, []);
  /** The fill light for what is not baked, for this act (look.ts). A TV's flat brings its own environment instead. */
  let studio = false;
  function refill() {
    const { sun: a, sky: b, environment } = fill();
    // A laptop player (M-062): the studio by day, as on the TV; the phones' sun and sky at night, not both at once.
    const day = detailed && !security && !!scene.environment && !horror;
    if (!studio) { const left = eyesNight('people'); sun.intensity = day ? 0 : a * left; sky.intensity = day ? 0 : b * left; }
    // TV: the power is out, so what the bake does not cover (door leaves, frames) goes as dark as the rooms;
    // the people keep a faint glow of their own colour so the night cameras still show them.
    if (detailed) scene.environmentIntensity = horror ? security ? AMBIENT.horrorEnvironment : NIGHT_STUDIO : environment;
  }
  /** M-033 B: the second Sebi of the scares, and where he is drawn now: in the mirrors alone, everywhere (a phone's), or in one feed of
   *  the TV, there instead of the real one. */
  // While they compile, a phone already draws: they are far under the floor then.
  const BELOW = -50;
  let double: Double | undefined, doubled: 'mirror' | 'seen' | RoomId | undefined;
  function showDouble(where?: typeof doubled) {
    if (!double || where === doubled) return double;
    doubled = where;
    if (where) scene.add(double.root); else double.root.removeFromParent();
    double.root.visible = where === 'seen';
    return double;
  }
  /** M-033 B: the black silhouette: his shape again, in one flat black that no lamp, torch or haze touches. */
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, transparent: true });
  let shade: Double | undefined, shaded: 'mirror' | 'seen' | RoomId | undefined;
  /** `level`: 1 is there, 0 is not. */
  function showShade(where?: typeof shaded, level = 1) {
    black.opacity = level;
    if (!shade || where === shaded) return shade;
    shaded = where;
    if (where) scene.add(shade.root); else shade.root.removeFromParent();
    shade.root.visible = where === 'seen';
    return shade;
  }
  // M-025 step 3: one shadow-casting key light, moved to the room being drawn (keylight.ts).
  const lamp = createKeyLight(scene, !detailed);
  /** M-077: takes this round's dev hooks off the page again. */
  const hooks: (() => void)[] = [];
  // Dev test hook: the key light of this page (TV or phone).
  if (import.meta.env?.DEV) hooks.push(hook('__key', lamp));
  if (import.meta.env?.DEV) hooks.push(hook('__look', (on: boolean) => { setOldLook(on); setHorror(horror); if (last) update(last); }));
  /** M-115b: everybody at the door (players/door/holding.ts), fetched when the ending begins. */
  let holding: Holding | undefined, asked = false, emptied = false, bracing = false, shutFor: number | undefined;
  function holdDoor(state: Snapshot) {
    if (state.finale && !asked) {
      asked = true;
      import('./players/door/holding.ts').then(({ createHolding }) => { holding = createHolding((who) => models.get(who)?.rig); })
        .catch((error: unknown) => { asked = false; console.warn('the door: no motions', error); });
    }
    const moment = state.moment?.kind === 'door' ? state.moment : undefined;
    holding?.update(moment, state.tick, roundNow());
    if (bracing !== !!moment) { bracing = !!moment; beam(); }
    // It is shut in the first picture already: they lean on it, it does not swing through them.
    if (moment && moment.since !== shutFor) swings.set(DOOR_ID, 0);
    shutFor = moment?.since;
    swings.lean(DOOR_ID, holding?.gap || undefined);
    // M-130: the bathroom's leaf is the scene's while somebody hides behind it.
    swings.lean('bath', state.moment?.kind === 'chase' && state.moment.id === 'bath' ? leafAt(state.moment, state.tick) : undefined);
    if (model && (emptied || moment)) { emptied = !!moment; for (const node of model.dresser) node.visible = !emptied; }
  }
  /** From the side and above their heads: every hand has its shadow on the wood, every shoe on the floor. */
  function doorLamp() {
    const from = atDoor(-1.2, 2.5), to = atDoor(.1, .2);
    lamp.hold([from.x, 1.85, from.z], [to.x, .85, to.z]);
  }
  let darkRooms: readonly string[] = [];
  /** The switched-off rooms the flat's materials show now. */
  let darkKey: string | undefined;
  scene.add(frame, ...leaves.values(), ...surfaces.values(), sun, sky);
  let horror = false;
  refill();
  // Fog on every page from the start, so the flip and each room only move numbers and compile nothing (step 5).
  const fog = new THREE.Fog(NIGHT, ...dayFog(security ? 'tv' : 'phone'));
  scene.fog = fog;
  const hazes = new Map(rooms.map(({ id }) => [id, new THREE.Color(HAZE[id])]));
  /** Fog for the room being drawn (TV feed) or the eye's room (phone). */
  function fogFor(room: RoomId | undefined, red = false) {
    const [near, far] = spectator && !security ? FOG.none : horror ? (security ? FOG.tv : FOG.phone).horror : dayFog(security ? 'tv' : 'phone');
    fog.near = near;
    fog.far = far;
    // A switched-off room sinks into the dark, not into its lit haze.
    fog.color.copy(horror ? red ? RED_FOG : NIGHT_FOG : room && !darkRooms.includes(room) ? hazes.get(room)! : NIGHT_FOG);
  }
  /** What the windows show: daylight (HDR on the TV) or night. M-040, acts 1-2: the photo of the blocks (view.ts); the
   *  background is a dark grey then, for the slits a camera on the wall sees past. */
  const outside = (colour: THREE.Color, night: boolean) => {
    const photo = night ? WET.value > 0 : TONE.value > 0;
    if (model?.showView(photo, night) && photo) return colour.set(night ? NIGHT : BEHIND);
    return night ? colour.set(NIGHT) : colour.set(DAYLIGHT).multiplyScalar(TONE.value ? DAY_GAIN : skyGain);
  };
  /** WebGPU TV only: three's WebGL bloom spreads a bright window into a haze over the room (tester-4). */
  let skyGain = 1;
  function setSkyGain(gain: number) {
    skyGain = gain;
    if (model) outside(scene.background as THREE.Color, horror);
  }
  /** M-049: what is left of the torch while Bunica changes. */
  let failing = 1;
  /** M-110: the part of it that is everybody's. */
  let blackout = 1;
  /** M-033 B: what a scare leaves of the torch. */
  let dimmed = 1, dimmer = 1;
  function setDim(level: number) { if (level !== dimmed) { dimmed = level; beam(); } }
  /** And the silhouette, as it goes. */
  function setShadeDim(level: number) { if (level !== dimmer) { dimmer = level; beam(); } }
  /** M-055: the light that drives him off, and the dark after it. */
  const torchlight = createTorchlight(), sill = security ? undefined : createSill(scene);
  let ray = { beam: 1, glow: 0 };
  function beam() {
    const on = horror && !security && !spectator;
    TORCH.value = on ? eyesNight('torch') * failing * (bracing ? HOLD.eye : ray.beam) * dimmed * dimmer : 0;
    AFTERGLOW.value = on && !bracing ? ray.glow * GLOW : 0;
  }
  /** M-110: the torch in each hand that is drawn, once the bodies stand, and on a player's page what the others' light up, as far
   *  as the wall in front of each; one's own is the beam above. The cameras have the light of whoever is in the room (showRoom). */
  function shine(state: Snapshot, bodies: ReadonlyMap<Character, { x: number; z: number; yaw: number }>, me?: Character, scene?: { victim: Character; torch?: { by?: Character; level: number; x: number; z: number; to: THREE.Vector3 } }) {
    BEAM.count.value = 0;
    const puzzle = state.stairs?.puzzle;
    const helping = scene?.torch?.by && friendIn(state, scene.torch.by);
    for (const it of helping ? [...state.players, helping] : state.players) {
      const body = bodies.get(it.character), rig = models.get(it.character)?.rig, n = BEAM.count.value;
      // (In a chase no cone at all, it would lie over the two; the light stays. M-115a: both hands on the thermostat, M-115b: or behind them, on the door; its cone would lie over Sebi in the picture.)
      const on = horror && body && shines(it) && state.moment?.who !== it.character && state.moment?.kind !== 'door';
      if (rig && body && scene?.torch && (scene.torch.by ?? scene.victim) === it.character) {
        // M-167: in their fist, on the man of cockroaches.
        const { level, to, ...here } = scene.torch; rig.root.updateWorldMatrix(true, true);
        handlamps.follow(it.character, rig, { turn: 0, to, level, busy: false, air: ({ x, z }, far, wide) => airOf(here, { x, z, yaw: Math.atan2(x - to.x, z - to.z) }, state.closed, far, wide) }); continue;
      }
      if (!on) { if (rig) handlamps.follow(it.character, rig); continue; }
      const at = { x: body.x, z: body.z, yaw: it.character === me ? body.yaw : it.yaw }, { reach, area, leaves } = beamOf(at, state.closed);
      // (Hers go out for whoever is in her room, on the cameras too.)
      const level = Math.min(blackout, roomAt(at) === 'living' ? stairs?.parlour.torch ?? 1 : 1) * (stairs?.parlour.dropped(it.character) ?? 1);
      if (rig) handlamps.follow(it.character, rig, state.moment?.kind === 'chase' ? undefined : { turn: at.yaw - body.yaw, air: ({ x, z }, far, wide) => airOf(body, { x, z, yaw: at.yaw }, state.closed, far, wide), level, busy: !!it.carrying || rig.hammering > 0 || rig.saxing > 0 || saxing.holds(rig) || hammerOf(state.red) === it.character || puzzle?.kind === 'adverts' && puzzle.aerial.by === it.character });
      if (security || state.phase !== 'playing' || n === BEAMS || it.character === me) continue;
      BEAM.at.value[n].set(at.x, SHINE.high + heightOn(at, state.stairs, it.character) + onCase(at, state.closed), at.z, SHINE.level * level);
      BEAM.to.value[n].set(-Math.sin(at.yaw) * Math.cos(TORCH_DOWN), -Math.sin(TORCH_DOWN), -Math.cos(at.yaw) * Math.cos(TORCH_DOWN), reach);
      BEAM.area.value[n].set(...area);
      BEAM.side.value[n] = leaves ? .5 : 0;
      BEAM.count.value = n + 1;
    }
  }
  function setHorror(on: boolean) {
    horror = on;
    // Every baked surface's lightmap curve and the tone mapping (look.ts): uniforms only.
    setLook(on);
    beam();
    refill();
    // The next update walks the flat's materials again: a door leaf's own light depends on the look.
    darkKey = undefined;
    lamp.pools(darkRooms, on);
    fogFor(eyeRoom);
    if (model) outside(scene.background as THREE.Color, on);
  }
  /** A ghost watches through the room cameras: no torch, no fog (the page grades the picture itself). */
  let spectator = false;
  function setSpectator(on: boolean) {
    spectator = on;
    if (!security) setWatching(on);
    setHorror(horror);
  }
  let model: ApartmentModel | undefined;
  let last: Snapshot | undefined;
  /** The leaves that swing: the blockout's until the flat has loaded. */
  let swings: Doors = createDoors(leaves, scene);
  // Behind the red door (built from the loaded apartment; the blockout has no red room).
  let red: ReturnType<typeof createRedRoom> | undefined;
  /** M-129. */
  let washer: ReturnType<typeof createWasher> | undefined, critters: Critters | undefined;
  // M-032: outside the front door, and the floors' looks.
  let stairs: ReturnType<typeof createStairwell> | undefined;
  let propRoom: RoomId | undefined;
  // Phones: the bathroom mirrors really reflect (each only while the eye is in its bathroom).
  const mirrors: { room: RoomId; glass: THREE.Mesh; ends: [THREE.Vector3, THREE.Vector3]; /** WebGL only. */ target?: THREE.WebGLRenderTarget; free(): void }[] = [];
  let eyeRoom: RoomId | undefined;
  let self: THREE.Object3D | undefined, lobe: readonly [number, number, number] | undefined;
  const ear = new THREE.Vector3();
  /** Where this phone's own player stands and looks right now (predicted, not the snapshot). */
  let eyePose: { x: number; y: number; z: number; yaw: number; pitch?: number } | undefined;
  // Dev test hook: where the glass of this phone's mirrors is.
  if (import.meta.env?.DEV) hooks.push(hook('__world', { scene, view, cull, uncull, double: showDouble, shade: showShade, mirrors: () => mirrors.map(({ room, glass }) => {
    const box = new THREE.Box3().setFromObject(glass), way = new THREE.Vector3(0, 0, 1).applyQuaternion(glass.quaternion);
    return { room, min: box.min.toArray(), max: box.max.toArray(), way: way.toArray() };
  }) }));
  // M-026: radiators the shell lacks, valve knobs, the warm glow of an open one, Sebi's tape on the thermostat.
  const heat = createHeaters();
  scene.add(heat.group);
  const props = createProps(files);
  scene.add(props.group);
  // M-112: the house's own events.
  const house = createHouse(), lens = feeds.find((feed) => feed.id === 'living')!;
  scene.add(house.group);
  // M-110: what the items do.
  const reactions = createReactions(), handsAt = new THREE.Vector3(), brow = new THREE.Vector3();
  scene.add(reactions.group);
  // M-130: the bill, the blanket, the slipper.
  const comedy = createAct1Props();
  let palm: THREE.Object3D | undefined, soles: THREE.Object3D[] | undefined;
  scene.add(comedy.group, friendShoe.mesh);
  const palms = new Map<Character, THREE.Object3D[]>();
  /** Both hands of a player's body, once it has them. */
  function handsOf(who: Character) {
    let hands = palms.get(who);
    if (!hands?.length) palms.set(who, hands = ['LeftHand', 'RightHand'].flatMap((name) => characters.get(who)!.group.getObjectByName(name) ?? []));
    return hands.length === 2 ? hands : undefined;
  }
  // M-146
  const shafts = createShafts(security);
  scene.add(shafts.group);
  scene.userData.air = shafts.air;
  const dust = security ? undefined : createDust();
  if (dust) scene.add(dust.mesh);
  const breath = security ? undefined : createBreath();
  if (breath) scene.add(breath.mesh);
  if (import.meta.env?.DEV) hooks.push(hook('__air', (on: boolean) => { AIR.value = on ? 1 : 0; }));
  if (import.meta.env?.DEV) hooks.push(hook('__light', setLighting));
  // M-074: the doors of the hiding places, and what is close around the own phone's eye in one.
  let wardrobes: Wardrobes | undefined, curtains: Curtains | undefined, airing: Windows | undefined, beyond: ReturnType<typeof createOutside>, den: { id?: string; calm?: boolean; shut?: boolean } | undefined;
  const headAt = new THREE.Vector3();
  let covers: Covers | undefined, inside: string | undefined;
  // M-027 step 6: the TVs in the flat play a muted loop while on and in view.
  const tvs = createTvs(security);
  scene.add(tvs.group);
  const pc = createPc();
  /** M-073: a chair under the table comes out with who sits on it, as fast as they get there. */
  const pulls = new Map<string, number>();
  let pulledAt = 0;
  const shift = new THREE.Matrix4();
  let stools: THREE.Object3D[] | undefined;
  const stoolsOf = (root: THREE.Object3D) => { const found: THREE.Object3D[] = []; root.traverse((it) => { if (String(it.userData.furniture).startsWith('kitchenStoolWest')) found.push(it); }); return found; };
  /** A phone cuts to the film with the newest snapshot, a moment before the pictures get there: it says so itself. */
  let cleared = false;
  const clearStools = (on: boolean, under: readonly string[] = [], door = on) => {
    if (!model) return;
    for (const chair of stools ??= stoolsOf(model.root)) chair.visible = !on && !under.some((id) => String(chair.userData.furniture).startsWith(id));
    // The kitchen's door stands open with its dark side to the camera: a black strip down the picture's edge.
    swings.clear('kitchen', door);
  };
  function pullChairs(state: Snapshot) {
    // M-115a: the one behind whoever pulls would stand before their legs in the film camera's picture.
    const shot = shotOf(state, state.tick, security);
    // (M-197: nor between him and whoever is under the table; there the door stays.)
    const film = !!shot?.key.startsWith('hammer') || shot?.key.startsWith('fridge') || shot?.key === 'last:catches' || cleared;
    clearStools(film || /^last:(table|found|pull|bursts|takes)$/.test(shot?.key ?? ''), crushed(state.closed), film);
    const now = performance.now(), step = Math.min(.1, (now - pulledAt) / 1000) / .35;
    pulledAt = now;
    for (const [id, chair] of model!.chairs) {
      const seat = seatById(id), was = pulls.get(id) ?? 0, to = state.players.some((p) => p.seat === id) ? 1 : 0, k = to ? Math.min(1, was + step) : Math.max(0, was - step);
      if (id === COFFEE_TABLE) { shove(state, chair); continue; }
      if (id === CARTON) { stack(state, chair); continue; }
      if (!seat?.pull || k === was) continue;
      pulls.set(id, k);
      const by = seat.pull * k * k * (3 - 2 * k);
      chair.matrix.copy(chair.userData.home as THREE.Matrix4).multiply(shift.makeTranslation(Math.sin(seat.yaw) * by, 0, Math.cos(seat.yaw) * by));
      chair.updateMatrixWorld(true);
    }
  }
  /** M-164: the balcony's boxes the other way round, as long as its chase is on. */
  let stacked = false;
  function stack(state: Snapshot, boxes: THREE.Object3D) {
    const on = state.phase === 'playing' && outsideOf(state.moment);
    if (on === stacked) return;
    stacked = on;
    boxes.matrix.copy(boxes.userData.home as THREE.Matrix4);
    if (on) boxes.matrix.multiply(shift.makeRotationY(Math.PI).setPosition(STACK.x, 0, STACK.z));
    boxes.updateMatrixWorld(true);
  }
  /** M-131: the coffee table in Sebi's way; there it stays, and what lay on it beside it. */
  let shoved = 0, fallen = 0;
  const rugLight = createRugLight(scene);
  function shove(state: Snapshot, table: THREE.Object3D) {
    const { x, z } = state.moment?.kind === 'chase' && state.phase === 'playing' && state.moment.id === 'race' ? tableAt(state.moment, raceBodies.tick(state, roundNow())) : state.closed.includes(TABLE_SHOVED) ? SHOVED : { x: 0, z: 0 };
    const off = z ? state.moment?.kind === 'chase' && state.moment.id === 'race' ? sweptOff(state.moment, raceBodies.tick(state, roundNow())) : { ...SWEPT, down: 1 } : undefined;
    putTable(table, x, z, off);
  }
  function putTable(table: THREE.Object3D, x: number, z: number, off?: { far: number; aside: number; down: number }) {
    if (shoved === z && fallen === (off?.down ?? 0)) return;
    shoved = z; fallen = off?.down ?? 0;
    rugLight(z > .25);
    table.matrix.copy(table.userData.home as THREE.Matrix4).multiply(shift.makeTranslation(x, 0, z));
    table.updateMatrixWorld(true);
    // Mugs and papers: over the edge before him, onto their side, and on the floor.
    for (const it of table.children) if (/^living__decor__/.test(it.name)) {
      const home = (it.userData.home ??= it.matrix.clone()) as THREE.Matrix4;
      const tall = (it.userData.tall ??= new THREE.Box3().setFromObject(it).getSize(new THREE.Vector3()).y > .07) as boolean;
      it.matrixAutoUpdate = false;
      it.matrix.copy(home);
      if (off?.far) {
        const at = new THREE.Vector3().setFromMatrixPosition(home).applyMatrix4(table.matrixWorld), rolls = tall ? Math.min(1, off.down / .3) * 1.45 : 0;
        const world = new THREE.Matrix4().makeTranslation(at.x + off.aside, Math.max(.04, at.y - off.down), at.z - off.far).multiply(new THREE.Matrix4().makeRotationX(-rolls)).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
        it.matrix.premultiply(table.matrixWorld).premultiply(world).premultiply(new THREE.Matrix4().copy(table.matrixWorld).invert());
      }
    }
    table.updateMatrixWorld(true);
  }
  /** M-115a: the chair he goes over, out of its place as long as the film camera is there, and for good once it lies (M-115c). `spot`: metres and radians from there; none: back. */
  let toppled: THREE.Object3D | undefined, settled = false;
  const chairBox = new THREE.Box3(), chairSize = new THREE.Vector3(), chairMid = new THREE.Vector3();
  function topple(spot?: { x: number; z: number; turn: number; tip: number }) {
    if (!spot) { if (toppled) { toppled.matrix.copy(toppled.userData.home as THREE.Matrix4); toppled.updateMatrixWorld(true); pulls.delete(TOPPLES); toppled = undefined; } return; }
    const chair = toppled ?? model?.chairs.get(TOPPLES);
    if (!chair) return;
    const home = chair.userData.home as THREE.Matrix4;
    if (!toppled) {
      toppled = chair;
      chair.matrix.copy(home); chair.updateMatrixWorld(true);
      chairBox.setFromObject(chair); chairBox.getSize(chairSize); chairBox.getCenter(chairMid);
    }
    // Round its foot on the side it goes over (away from him, under the table), and the lowest corner stays on the floor.
    const lie = Math.max(0, Math.sin(spot.tip)), half = chairSize.x / 2;
    chair.matrix.copy(home).multiply(shift.makeTranslation(chairMid.x + spot.x, half * lie, chairMid.z + spot.z)).multiply(shift.makeRotationY(spot.turn))
      .multiply(shift.makeRotationZ(-spot.tip)).multiply(shift.makeTranslation(-chairMid.x, 0, -chairMid.z));
    chair.updateMatrixWorld(true);
  }
  /** M-115a: the bowls and the plates jump once as he hits the floor: seconds since then. */
  let jumping = false;
  function jump(since?: number) {
    const on = since !== undefined && since < JUMP.for;
    if (!on && !jumping) return;
    jumping = on;
    model?.jumpers.forEach((it) => {
      const k = on ? since / JUMP.for : 0, high = 4 * k * (1 - k) * (it.userData.bowls ? JUMP.bowls : JUMP.plates);
      it.matrix.copy(it.userData.home as THREE.Matrix4).multiply(shift.makeTranslation(0, high, 0));
      it.updateMatrixWorld(true);
    });
  }
  /** M-125: the back of the gaming chair, not in the picture of who sits on it. */
  let seatBack: ReturnType<typeof createSeatBack> | undefined;
  let wallGone = false;
  for (const { group } of characters.values()) {
    scene.add(group);
    lamp.caster(group);
  }
  lamp.caster(npc.group);
  for (const pile of piles) lamp.caster(pile);

  /** Swap the blockout for the realistic apartment once it has loaded (M-019). */
  function attach(loaded: ApartmentModel, environment?: THREE.Texture) {
    model = loaded;
    darkKey = undefined;
    scene.remove(frame, ...surfaces.values());
    for (const leaf of leaves.values()) leaf.parent?.removeFromParent();
    for (const mesh of [frame, ...leaves.values(), ...surfaces.values()]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    scene.add(loaded.root);
    fridge = loaded.fridge && createFridge(loaded.fridge);
    if (!security) {
      const seat = seatById(PC_SEAT);
      loaded.root.updateMatrixWorld(true);
      let chair: THREE.Object3D | undefined;
      loaded.root.traverse((node) => { if (!chair && node.userData?.furniture === PC_SEAT) chair = node; });
      if (seat && chair) seatBack = createSeatBack(chair, seat);
    }
    red = createRedRoom(loaded, !security, !detailed);
    scene.add(red.holder, red.thermostat, red.wreck, red.redKey);
    stairs = createStairwell(loaded, !security, !detailed);
    scene.add(stairs.group);
    if (stairs.crawlers) scene.add(stairs.crawlers.group);
    red.inside.add(stairs.redDecor);
    // M-030 step 7: after the red copy (it copies Sebi's room shut), the pieces' own parts swing and slide.
    // M-129: before its porthole gets its hinge. The red room and the stairwell copy the flat above: not the hall's machine.
    washer = createWasher(loaded.root, loaded.openParts?.find((p) => p.id === VERMIN.washer)?.node, !security);
    critters = createCritters(!security, stairs.real);
    scene.add(washer.group, critters.group);
    props.attach(loaded);
    // After the red copy and the stairwell (they take Sebi's and the front door's leaf as modelled).
    swings = createDoors(loaded.leaves, loaded.root);
    for (const { mesh } of holes) swings.hang('kitchen', mesh);
    const redOne = loaded.leaves.get(RED.door);
    redLeaf = redOne && createBrokenDoor(redOne, prop({ color: '#7d6750', vertexColors: true, side: THREE.DoubleSide }, !security));
    wreck = loaded.bookcase && createWreck(scene, loaded.bookcase, !security);
    wardrobes = createWardrobes(loaded.root);
    curtains = createCurtains(loaded.root);
    airing = createWindows(loaded.root);
    beyond = createOutside(loaded.root, loaded.views?.at(-1));
    for (const { room } of airing.list) {
      const key = `window:${room}`, shape = airing.shape(room);
      if (shape) { loaded.shapes.get(key)?.dispose(); loaded.shapes.set(key, shape); }
    }
    if (!security && !covers) scene.add((covers = createCovers()).group);
    lamp.caster(red.thermostat);
    lamp.caster(red.wreck);
    lamp.locate(loaded.root);
    // The red room is a copy of Sebi's: it receives too, or its materials would need a second pipeline at the flip.
    if (detailed) { lamp.receiver(loaded.root); lamp.receiver(red.holder); }
    if (!security) {
      for (const { room, box, arch } of loaded.mirrors) {
        const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
        // The glass is thin along the wall's normal; it faces into its room.
        const alongX = size.x < size.z;
        // It faces the side where its own room is, out of its wall (the hall's divider end has the hall on both
        // hands, and roomAt counts the wall block as hall: a step out that lands in a wall is the back).
        const step = (s: number) => (alongX ? { x: centre.x + s * .3, z: centre.z } : { x: centre.x, z: centre.z + s * .3 });
        const open = (s: number) => roomAt(step(s)) === room
          && !walls.some((b) => step(s).x >= b.x && step(s).x <= b.x + b.w && step(s).z >= b.z && step(s).z <= b.z + b.d);
        const inward = open(1) ? 1 : -1;
        const w = alongX ? size.z : size.x, h = size.y;
        // An arched mirror gets an arched reflection: straight sides, a half circle on top.
        const outline = new THREE.Shape().moveTo(-w / 2, -h / 2).lineTo(w / 2, -h / 2).lineTo(w / 2, h / 2 - w / 2)
          .absarc(0, h / 2 - w / 2, w / 2, 0, Math.PI, false).lineTo(-w / 2, -h / 2);
        // The player sees themselves: their own body is drawn for the mirror's picture only.
        const reflect = (draw: () => void) => {
          if (self) self.visible = true;
          // M-056: the plush animals are not in it: behind somebody's back they walk, and here it would be seen.
          stairs?.reflect(false);
          shafts.reflect(false);
          // M-033 B: nor is he, except in here.
          const him = doubled === 'mirror' ? double : undefined, wet = SOAKED_NOW.value;
          // As small as he is in there, the torch on his damp face is a white blot: his eyes have to show.
          if (him) { him.root.visible = true; SOAKED_NOW.value = 0; }
          if (shade && shaded === 'mirror') shade.root.visible = true;
          // M-140: his arm as everybody else sees it, not as it is put for this eye.
          const back = npc.group.visible ? sebiModel?.mirrored() : undefined;
          draw();
          back?.();
          if (shade && shaded === 'mirror') shade.root.visible = false;
          if (him) { him.root.visible = false; SOAKED_NOW.value = wet; }
          stairs?.reflect(true);
          shafts.reflect(true);
          if (self) self.visible = false;
        };
        const shape = arch ? new THREE.ShapeGeometry(outline, 16) : new THREE.PlaneGeometry(w, h), own = eyesKit()?.mirror(shape, reflect);
        const { glass, target, free } = own ? { glass: own.glass, target: undefined, free: own.dispose } : webglMirror(shape, detailed ? MIRROR.laptop : MIRROR.phone, reflect, (eye) => { if (culling) cull(eye, room); });
        glass.position.copy(centre);
        glass.position[alongX ? 'x' : 'z'] += inward * .012;
        glass.rotation.y = alongX ? inward * Math.PI / 2 : inward > 0 ? 0 : Math.PI;
        // First of all in the picture: whoever is drawn after it has their own bones again (`mirrored`).
        glass.renderOrder = -1;
        glass.visible = false;
        const end = (s: number) => centre.clone().setComponent(alongX ? 2 : 0, centre.getComponent(alongX ? 2 : 0) + s * w / 2);
        mirrors.push({ room, glass, ends: [end(-1), end(1)], target, free });
        scene.add(glass);
      }
    }
    tvs.attach(loaded.root);
    pc.attach(loaded.root);
    // The water falls from the model's own tap or shower head, where it has one.
    for (const [id, stream] of streams) {
      if (stream.attach(loaded.fx)) continue;
      const { mesh } = stream;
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
      // A laptop player has the phones' sun and sky at night (refill); its flat does not take them (model.ts, `eyes`).
      studio = security;
      refill();
      if (studio) sun.intensity = sky.intensity = 0;
    }
    // Daylight behind the window glass (the bake is a winter afternoon); a dark background read as night.
    scene.background = outside(new THREE.Color(), horror);
    if (last) update(last);
  }

  /** The key light (acts 1–2, a lit room) hangs under the ceiling: how much colour a head at `y` keeps next to it.
   *  `rest`: the light that is not the lamp's (a face under it sees mostly that), so nobody goes dark there. */
  function nearLamp(at: { x: number; z: number }, y: number, room: RoomId, dark: boolean, rest = 0) {
    const lampAt = !horror && !dark ? lamp.lampAt(room) : undefined;
    if (!lampAt) return 1;
    const close = 1.4 ** 2 / Math.max(.01, (at.x - lampAt.x) ** 2 + (y - lampAt.y) ** 2 + (at.z - lampAt.z) ** 2);
    return Math.max(.2, Math.min(1, (1 + rest) / (close + rest)));
  }
  /** `eye`: M-106, where this phone's player sees from in her grip. */
  function update(given: Snapshot, me?: Character, eye?: { x: number; y: number; z: number }, beat = given.tick) {
    // M-130: a chase that waits for a phone stands still between two ticks as well.
    if (given.moment?.kind === 'chase' && given.moment.waits) beat = given.tick;
    // M-129: the TV, while it shows the washing machine's film. Nobody else is in a film: their own page goes on.
    const washing = security && !!shotOf(given, given.tick, true)?.key.startsWith('washer:');
    const state = last = washing ? filmLit(given) : given;
    stairs?.parlour.loose();
    darkRooms = state.dark;
    if ((state.act === 3) !== horror) setHorror(state.act === 3);
    if (model) {
      // Re-walks every material: only when a switch actually changed something.
      const key = state.dark.join() + '|' + WET.value;
      if (key !== darkKey) { darkKey = key; setLook(horror, state.dark); model.setDark(state.dark); lamp.pools(state.dark, horror); if (horror) outside(scene.background as THREE.Color, true); }
    } else {
      for (const [id, surface] of surfaces) {
        surface.material.color.set(state.dark.includes(id) ? '#526588' : '#ffffff');
      }
    }
    // M-197: the kitchen's door has fallen shut behind them as that picture begins: it would swing past the lens.
    if (state.moment?.kind === 'chase' && state.moment.id === 'fridge' && state.moment.part === 'place' && state.tick - state.moment.at < 3) swings.set('kitchen', 0);
    // M-130: his fists on the bathroom door.
    if (state.moment?.kind === 'chase' && state.moment.id === 'bath' && state.moment.stand) { const since = beat - state.moment.at; if (state.moment.part === 'handle' && since < 3) swings.set(state.moment.stand.room, 0); if (!state.moment.waits && fists(state.moment, since).some((n) => since - n < 1)) swings.knock(state.moment.stand.room, roundNow()); }
    holdDoor(state);
    const breaks = burstBodies.time(state, roundNow()), leaf = breaks === undefined ? undefined : leafAngle(breaks);
    if (breaks !== undefined || redLeant) { swings.lean(RED.door, leaf ?? 0); redLeant = !!leaf; }
    swings.update(state, roundNow(), washing);
    // After the hinges: its halves hang on this one as if it were shut.
    redLeaf?.update(breaks, state.closed.includes(RED_BROKEN));
    wardrobes?.update(state, roundNow(), den, security ? undefined : me);
    if (inside) wardrobes?.inside(inside);
    const chase = state.moment?.kind === 'chase' ? state.moment : undefined;
    airing?.update(state, roundNow(), me && !security && !spectator && eyePose ? { character: me, x: eyePose.x, z: eyePose.z } : undefined);
    dimCloth?.color.setScalar(HEAP_DIM[security ? 'tv' : 'phone'][state.act === 3 ? 'horror' : 'off']);
    heaps.forEach((heap, i) => {
      const at = state.clothes[i], room = pileRooms[i] = at && roomAt(at);
      heap.lay(at, state.act === 3 || !!room && state.dark.includes(room), at && onCase(at, state.closed));
    });
    starring = state.moment?.who;
    aiding = state.moment?.kind === 'chase' ? friendSeen(state.moment) : undefined;
    if (model?.chairs?.size) pullChairs(state);
    seatBack?.show(spectator || !eyePose ? 1 : seatBack.height(eyePose));
    for (const [id, stream] of streams) stream.mesh.visible = stream.on = stream.update(state, state.water.includes(id));
    heat.update(state, roundNow());
    house.update(state, roundNow(), sebiModel, eyePose && !security && !spectator ? { x: eyePose.x, y: 1.6, z: eyePose.z } : { x: lens.x, y: CAMERA.height, z: lens.z });
    props.update(state, roundNow(), raceBodies.tick(state, roundNow()), washing);
    tvs.update(state, horror);
    // M-200: a friend plays there too; a phone paints that only where it can be seen.
    const plays = !state.pc && !state.smashed?.includes('marica') && (security || eyeRoom === 'gaming' || eyeRoom === 'hall') && CHARACTERS.find((who) => friendIn(state, who)?.seat === PC_SEAT);
    pc.update(plays ? { ...state, pc: { by: plays, more: false } } : state);
    const alive = me && !security && !spectator ? eyePose ?? state.players.find((p) => p.character === me) : undefined;
    stairs?.pieces.ride(props.drawer(SEARCHED));
    stairs?.update(state, roundNow(), alive);
    drunkUpdate(state, alive ? me : undefined);
    // Before the bed: its blanket is shaped for this picture's camera.
    filming = security ? shotOf(state, state.tick, true) : undefined;
    filmed = !!filming;
    const shot = security && !filmed ? undefined : shotOf(state, state.tick, security);
    GLOSS_ON.value = shot ? 0 : LIGHT.gloss.value;
    PANE_COLD.value = paneCold(state.temperature);
    if (red) {
      const at = red.update(state, me, roundNow());
      propRoom = at && roomAt(at);
      layBed(state, me, performance.now());
      const stat = state.heat?.thermostat;
      // Off Sebi's wall: behind the red door, in someone's hands, or (M-026) taped to another room's wall.
      // M-051: on floor 23 it hangs there again.
      wallGone = !(state.red?.thermostat === 'hidden' && state.stairs?.floor === TOP)
        && (!!state.red && state.red.thermostat !== 'wall' && state.red.thermostat !== 'hung' || !!stat && (stat.carried || !!stat.by || !!stat.at || stat.room !== 'sebi'));
    }
    const sebi = state.sebi;
    // M-026: in the horror act the cameras lose him during a hunt (the TV only; the phones still see him).
    const lostOnCameras = security && horror && offCameras(sebi);
    // M-166: in the chase on the stairs he is there, wherever his own rounds have got to.
    const gone = !!sebi?.away && state.stairs?.fell === undefined && !(state.moment?.kind === 'chase' && (act4(state.moment) || railChase(state.moment)));
    // (M-167: nor in the chase he has no part in: a camera's own list would have him back.)
    npcRoom = sebi && !gone && !lostOnCameras && !washing && !(state.moment?.kind === 'chase' && roachChase(state.moment)) ? roomAt(sebi) : undefined;
    // M-081: right behind the locked door of Baia 2 his head came through the leaf: whoever wakes up in there faces it.
    const boxed = !!alive && !!state.lockup?.shut && state.closed.includes(LOCKUP.room) && roomAt(alive) === LOCKUP.room && npcRoom !== LOCKUP.room;
    // M-131: and not while the picture is what he himself sees.
    npc.group.visible = !!sebi && !gone && !lostOnCameras && !boxed && !(state.moment?.kind === 'chase' && hisEyes(state.moment)) && state.moment?.kind !== 'door';
    // M-026: the signs of a hunt: the lights of the room he stands in flicker (or go dim, M-036).
    const signs = sebi?.cycle?.phase === 'signs' ? sebi.way ? SIGN_ROOMS[sebi.way] : roomAt(sebi) : undefined;
    // M-049: Bunica's lamp fails: for that second it goes before his signs.
    const hers = stairs?.parlour.lamp;
    // And the torch with it, in her room and at its door.
    // M-106: in her grip the torch is in a hand that has something else to do: her candle is the light.
    blackout = Math.min(stairs?.torch ?? 1, eyeRoom === 'living' || eyeRoom === 'hall' ? stairs?.parlour.torch ?? 1 : 1);
    const left = blackout * (eye && stairs ? stairs.parlour.dropped(me) : 1);
    if (left !== failing) { failing = left; beam(); }
    const mine = me && state.players.find((p) => p.character === me);
    if (mine && !security) {
      const lit = torchlight(state, mine, eyePose ?? mine, roundNow());
      if (lit.beam !== ray.beam || lit.glow !== ray.glow) { ray = lit; beam(); }
      sill?.update(state, mine.ghost ? undefined : mine, roundNow());
    }
    if (hers !== undefined) flicker('living', hers);
    // M-115b: the TV's and a ghost's own night light of his room stays low: the lamp at the door is the picture's.
    else if ((security || spectator) && state.moment?.kind === 'door') flicker('sebi', HOLD.room);
    else flicker(signs, signs ? flickerLevel(roundNow(), state.calm && STEADY_DIM.room) : 1);
    const drawnAt = (who: Character) => who === me && eyePose || state.players.find((p) => p.character === who);
    // (M-200: and for whoever nobody plays: they may come to help.)
    if (noCatch && state.phase === 'playing') for (const who of ['sebi' as const, ...CHARACTERS]) catchClips.want(who);
    if (noCatch && state.phase === 'playing' && (state.act === 3 || state.temperature >= 15)) for (const who of ['sebi' as const, ...state.players.map((p) => p.character)]) bookClips.want(who);
    // M-072: by the ear, and whatever led to it over that until it has faded.
    filmed = security && !!shotOf(state, state.tick, true);
    const attack = catching(state, roundNow(), drawnAt), led = earWalk(state, roundNow(), drawnAt, attack);
    // M-166: asked for on the way up, so that they are there before he is.
    if (state.phase === 'playing' && state.stairs) for (const who of ['sebi' as const, ...state.players.map((p) => p.character)]) { stairsClips.want(who); railClips.want(who); }
    if (state.phase === 'playing' && state.act === 3) for (const who of [...state.players.map((p) => p.character), lastFriend(state.players.map((p) => p.character))]) if (who) { fridgeBodies.want(who); lastBodies.want(who); }
    // M-197: the finale with the thermostat in hand.
    const drawnToo = (who: Character) => drawnAt(who) ?? friendIn(state, who), handed = lastBodies.update(state, roundNow(), drawnToo);
    for (const { id, mesh } of holes) mesh.visible = state.closed.includes(id);
    const tipped = fridgeBodies.update(state, roundNow(), drawnToo), leans = tipped ?? (lastOne(state.moment) ? hasFallen(state.moment) ? { leaf: LAID, tilt: LIES_AT } : { leaf: OPEN * fridgeOpen(state.moment, flowTick(state.tick, roundNow())), tilt: 0 } : undefined) ?? (state.closed.includes(FRIDGE_DOWN) ? DOWN : undefined);
    props.lean(leans && { open: leans.leaf / OPEN, tilt: leans.tilt });
    fridge?.(leans?.tilt);
    if (state.phase === 'playing' && state.act === 3 && !state.stairs) for (const { character } of state.players) burstBodies.want(character);
    const bursts = burstBodies.update(state, roundNow(), drawnAt);
    // (For the server he is away until it is over: here he is in the hall, or every camera leaves him out.)
    if (bursting(state.moment)) { npc.group.visible = !!bursts?.out; npcRoom = bursts?.out ? 'hall' : undefined; }
    if (state.phase === 'playing' && state.act === 3) { roachMan.want(); for (const who of CHARACTERS) roachClips.want(who); }
    const roaches = roachBodies(state, roundNow(), drawnAt);
    roachMan.update(roaches);
    if (roaches) npc.group.visible = false;
    if (state.phase === 'playing' && state.act === 3) for (const who of ['sebi' as const, ...state.players.map((p) => p.character)]) ankleClips.want(who);
    const ankle = ankleBodies(state, roundNow(), drawnAt);
    if (state.phase === 'playing' && state.act === 3 && state.stairs?.floor === 0) feastClips.want('sebi');
    const wrestle = wrestling(state, roundNow(), drawnAt), rail = railBodies(state, roundNow(), drawnAt), struggle = bursts ?? handed ?? rail ?? feastBodies(state, roundNow()) ?? stairsBodies(state, roundNow(), drawnAt) ?? tipped ?? ankle ?? struggling(state, roundNow(), drawnAt) ?? bathing(state, drawnAt, beat) ?? slippers(state, drawnAt, beat) ?? billing(state, drawnAt, beat) ?? doorBodies(state, roundNow(), drawnAt) ?? raceBodies(state, roundNow(), drawnAt) ?? bookcase(state, roundNow(), drawnAt) ?? balconyBodies(state, roundNow(), drawnAt), had = [struggle, attack, led, wrestle];
    // M-140: past an open leaf he keeps to one side.
    const off = sebi && !sebi.ceiling && !onStairs(sebi) ? aside(sebi, state.closed, roundNow()) : undefined, share = off ? freeOf(had) : 0;
    const grips = me && !security && !spectator ? earHold.update(state, roundNow(), me, eyePose, attack, led, off && { x: off.x * share, z: off.z * share }, () => lobe) : undefined;
    const leads = me && !security && !spectator ? earHold.lower(state, roundNow(), me, eyePose, led, () => lobe) : led;
    const smack = struggle ?? grips ?? (attack && leads ? after(leads, attack) : attack ?? leads ?? wrestle);
    beyond?.update(state, balconyBodies.t(roundNow()));
    const fallen = bookcase.wreck();
    // What fell stays so; while the scene goes on it has its own.
    wreck?.(!fallen.tilt && state.closed.includes(CASE_DOWN) ? LIES : fallen);
    // (Their hands are on the leaf: it stands where they have it.)
    if (bookLeaf !== fallen.door) { if (fallen.door === undefined) { swings.lean('gaming', undefined); swings.set('gaming', state.closed.includes('gaming') ? 0 : 1); } else swings.lean('gaming', Math.max(.001, fallen.door)); bookLeaf = fallen.door; }
    // After the bodies: he has the cloth in his hand.
    curtains?.update(state, roundNow(), den?.id, chase && clothAt(chase, doorBodies.tearing()), state.closed.includes(CURTAIN_TORN));
    const struck = shotOf(state, state.tick, security)?.key.startsWith('hammer');
    const chairDown = state.closed.includes(CHAIR_DOWN);
    // M-115d: a page that comes in later has it in its last place at once; any other sees it go there never.
    if (!chairDown || struck) settled = false;
    else if (!settled) settled = chairSettles(sebi, toppled && !security ? eyePose ?? state.players.find((p) => p.character === me) : undefined);
    topple(chairDown ? settled ? CHAIR_LIES : CHAIR_FELL : struck ? wrestle?.chair : undefined);
    jump(wrestle?.knock);
    // M-129: the washing machine's film, and whoever brushes the cockroaches off.
    const mineToo = !security && !spectator && !!me && state.vermin?.film?.who === me;
    critters?.update(state, roundNow(), washing, mineToo && eyePose ? { x: eyePose.x, y: eyePose.y, z: eyePose.z, yaw: eyePose.yaw, pitch: eyePose.pitch ?? 0 } : undefined);
    const itch = critters?.pose(state, catchClips.clip, drawnAt), film = washing ? state.vermin?.film : undefined;
    atWasher = film?.who;
    // M-115a: on the table until it is in their hands.
    if (wrestle?.place && state.red?.thermostat === 'table' && red) {
      red.thermostat.position.set(wrestle.place.x, wrestle.place.y, wrestle.place.z);
      red.thermostat.rotation.set(-Math.PI / 2, 0, wrestle.place.turn);
      if (!wrestle.grips) wrestled.grips = false;
    }
    if (sebi) {
      // M-029 step 4 (§8): on the ceiling, upside down, a slight sway (no cling animation: a static pose).
      const up = !!sebi.ceiling;
      npc.group.position.set(sebi.x, up ? WALL_HEIGHT - .02 : (sebi.feast ? feastHeight(sebi, sebi.feast.leg) : stairHeight(sebi)) + (state.moment?.kind === 'chase' && act2(state.moment) ? 0 : onCase((smack?.victim && drawnAt(smack.victim)) ?? sebi, state.closed)), sebi.z);
      if (bursts || state.stairs?.fell !== undefined) npc.group.position.y = 0;
      npc.group.rotation.set(up ? Math.PI : 0, up ? sebi.yaw + Math.PI : sebi.yaw, up ? .05 * Math.sin(roundNow() / 700) : 0, 'YXZ');
      const free = off ? freeOf(grips ? [grips] : had) : 0;
      if (off) { npc.group.position.x += off.x * free; npc.group.position.z += off.z * free; }
      if (smack) { npc.group.position.x += smack.sebi.x; npc.group.position.z += smack.sebi.z; npc.group.rotation.y += smack.sebi.turn; }
      npc.material.color.set(palette.sebi).multiplyScalar(state.dark.includes(npcRoom!) ? .4 : 1);
      npc.material.emissive.set(palette.sebi).multiplyScalar(horror && (security || spectator) ? .3 : 0);
      // M-031: the final model, once loaded (the capsule meanwhile, and for good if it fails).
      // The key light (acts 1–2, a lit room) is a physical spot at the ceiling lamp: his head passes 0.3–0.7 m from
      // it. Inverse square from 1.4 m in, so up close he keeps the brightness he has at 1.4 m (never under .2).
      // (M-130: in the bathroom's open door the hall's light is on him.)
      const dark = state.dark.includes(npcRoom!) && !(leak(state, npcRoom) && !state.closed.includes('bath'));
      const near = npcRoom ? nearLamp(sebi, up ? WALL_HEIGHT - .45 : 1.6, npcRoom, dark) : 1;
      const self = me && state.players.find((p) => p.character === me);
      sebiModel?.update(state, dark, roundNow(), near, smack?.sebi, filmed, wrestle?.dropped, security && outsideOf(state.moment) ? .45 : undefined,
        // M-191: on his errands he walks past, and through, whoever stands in the hall: not seen from the inside either. Never while he hunts, holds or looks for them.
        state.act < 3 && WALKS_BY.has(sebi.state) && self && eyePose && !security && !spectator && !shot && !state.moment && !self.ghost && !self.held && !self.hidden ? seenFrom({ x: eyePose.x, y: 0, z: eyePose.z }, { x: npc.group.position.x, y: 0, z: npc.group.position.z }) : 1);
      // The thermostat he carries sits in the model's hands (the red room's code puts it in front of the capsule).
      if (sebiModel?.carrying && red?.thermostat.visible && sebiModel.holdPoint(held)) {
        red.thermostat.position.set(held.x, held.y, held.z);
      }
    }
    // M-110: what has just got him, and what he holds.
    const drawn = !!sebi && npc.group.visible && sebiModel?.ready;
    reactions.update(state, roundNow(), drawn ? { head: sebiModel!.headPoint(brow), hands: sebiModel!.holdPoint(handsAt), has: sebiModel!.has, yaw: sebi.yaw } : undefined);
    locations.clear();
    const duo = state.moment?.kind === 'chase' && (act2(state.moment) || act4(state.moment) || railChase(state.moment) || act5(state.moment) || roachChase(state.moment) || atFridge(state.moment)) ? state.moment : undefined;
    const bodies = new Map<Character, { x: number; z: number; yaw: number }>();
    const own = me && state.players.find((p) => p.character === me);
    self = me && own && eyeRoom && mirrors.some((mirror) => mirror.room === eyeRoom) && !own.hidden && !own.ghost
      ? characters.get(me)!.group : undefined;
    // M-187: a player's own eyes, never a film's or a scene's camera: who stands there dissolves.
    const stairsY = (at: { x: number; z: number }, id: Character) => heightOn(at, state.stairs, id);
    const eyesAt = me && own && eyePose && !security && !spectator && !shot && !state.moment && !own.ghost ? { x: eyePose.x, y: stairsY(eyePose, me), z: eyePose.z } : undefined;
    const now = roundNow();
    if (slaps && state.players.length > 1) for (const { character } of state.players) slapClips.want(character);
    const hands = slapping.update(state, now, drawnAt), helps = friends(state, roundNow());
    // (As the round has it: the film's lamps going out again frighten nobody.)
    feelings.update(given);
    // M-129: whoever stands before the lens while another brushes is left out of the picture.
    const onThem = filming?.key === 'brush' ? filming : undefined;
    const away = [...unseen(state, me, security), ...security ? untold(state) : [], ...leftOut(state), ...onThem ? state.players.filter((p) => p.character !== state.vermin!.brush!.who && inWay(p, onThem)).map((p) => p.character) : []], tale = security && (filmed || !!telling(state));
    for (const [id, { group, material }] of characters) {
      // M-200: or a friend nobody plays.
      const friend = friendIn(state, id), player = state.players.find((p) => p.character === id) ?? friend;
      if (player) enlist?.(id);
      if (friend?.lies) friendClips.want(id);
      // A phone that dropped mid-round leaves its character standing where it was, greyed (M-021): it never
      // vanishes from the cameras. Only hiding takes a character out of the picture.
      // A ghost is out of the picture: Sebi and the cameras no longer see them.
      // M-131: act 2's chases are filmed with the two of them only: whoever stands around would be in the camera's way. (M-184: every one of them, `leftOut`.)
      group.visible = !!player && id !== me && (!player.hidden || !!duo && seenHiding(duo)) && !player.ghost && !away.includes(id) && (player.connected || state.phase === 'playing') && !(duo && !player.flees && !duo.cast?.includes(id) && (duo.who !== id && friendSeen(duo) !== id || goesIn(duo)))
        // M-184: right before the lens they are out of the picture on a phone as on the TV (`stage`, below).
        && !(shot && player?.flees && helps?.who !== id && Math.hypot(player.x - shot.x, player.z - shot.z) < .75);
      // (Never a capsule on the sofa, nor somebody standing in the bed.)
      if (friend && (!models.get(id)?.rig || friend.lies && !friendClips.clip(id, LIE_CLIP))) group.visible = false;
      // On a phone: nor behind a wall, and where they sit or lie they cast nothing.
      if (friend && eyesAt && !inSight(eyesAt, friend)) group.visible = false;
      if (friend && !security && (friend.seat || friend.lies)) calm.add(id); else calm.delete(id);
      // M-169: whoever dies in it stays until the picture is over, not a moment less.
      if (player?.ghost && tipped?.victim === id) group.visible = id !== me;
      // M-129: nobody but them is in that film.
      // (While the picture is inside the drum they squat where its camera is.)
      if (film) { const t = (flowTick(state.tick, roundNow()) - film.since) / HZ; group.visible = id === film.who && filmBody(t); }
      // Never drawn for its own phone, but the bathroom mirror shows it: keep it where the player stands.
      if (player && id === me) {
        const at = eyePose ?? player;
        group.position.set(at.x, heightOn(at, state.stairs, id) + onCase(at, state.closed), at.z);
        group.rotation.y = at.yaw;
        material.color.set(COLORS[id]).multiplyScalar(state.dark.includes(roomAt(player)) ? .28 : 1);
        if (group === self) { embody(player, at); bodies.set(id, at); }
        // M-140: their left ear as the mirrors have it: his hand there goes to it.
        const head = group === self && smack?.victim === id ? models.get(id)?.rig?.root.getObjectByName('Head') : undefined;
        if (head) { head.updateWorldMatrix(true, false); head.localToWorld(ear.set(.08, .07, .01)); }
        lobe = head ? [ear.x, ear.y, ear.z] : undefined;
      }
      if (!player || !group.visible) { if (group !== self) { models.get(id)?.rest(); saxing.drop(models.get(id)?.rig); } seating.drop(id); turning.drop(id); continue; }
      // (M-197: where the picture has them.)
      locations.set(id, handed && (handed.victim === id || handed.others.has(id)) ? handed.room : roomAt(player));
      const spot = { ...seating.at(player, player, now) };
      const held = holding?.place(id);
      if (held) Object.assign(spot, atDoor(held.x, held.seated ? .55 : .2), { yaw: doorYaw(), still: true });
      group.position.set(spot.x, heightOn(spot, state.stairs, id) + (duo ? 0 : onCase(spot, state.closed)), spot.z);
      if (!held) spot.yaw += turning.at(player, spot.yaw, now);
      group.rotation.y = spot.yaw;
      material.color.set(COLORS[id]).multiplyScalar(state.dark.includes(roomAt(player)) ? .28 : 1);
      material.emissive.set(COLORS[id]).multiplyScalar(horror && (security || spectator) ? .22 : 0);
      if (!player.connected) material.color.lerp(OFFLINE, .6);
      embody(player, spot);
      bodies.set(id, spot);
    }
    // M-130: once both bodies stand, for what they hold.
    const chased = state.moment?.kind === 'chase' && state.phase === 'playing' ? state.moment.who : undefined;
    comedy.update(state, drawn ? palm ??= npc.group.getObjectByName('RightMiddleIntermediate') ?? npc.group.getObjectByName('RightHand') : undefined, drawn ? soles ??= ['LeftFoot', 'RightFoot'].flatMap((name) => npc.group.getObjectByName(name) ?? []) : [], beat, chased && characters.get(chased)!.group.visible ? handsOf(chased) : undefined, chased && state.moment?.kind === 'chase' && state.moment.id === 'bath' ? characters.get(chased)!.group.getObjectByName('Head') : undefined, HEAP_DIM[security ? 'tv' : 'phone'][state.act === 3 ? 'horror' : 'off']);
    friendShoe.update(state, roundNow(), helps && characters.get(helps.who)?.group.getObjectByName('RightHand'), npc.group.getObjectByName('Head'));
    // M-128: his hand round their arm, once both bodies stand.
    if (!ankle && !rail && smack?.clasp && smack.victim && sebi && npc.group.visible && characters.get(smack.victim)!.group.visible) {
      const theirs = models.get(smack.victim)?.rig;
      if (theirs) sebiModel?.clasp({ bones: theirs.bones, meshes: theirs.meshes, side: 'Left' }, smack.clasp);
    }
    // M-145: her jacket, in the one shot that looks up into it (painted anew in every picture: rig.ts paint).
    if (lining !== undefined) for (const { name, material } of models.get('marica')?.rig?.meshes ?? []) if (name === 'Marica_Jacket') {
      const { color, emissive } = material as THREE.MeshStandardMaterial;
      color.multiplyScalar(lining); emissive.multiplyScalar(lining);
    }
    // M-145: they hang on his shoulder: where it is now, with whatever plays on him.
    if (smack?.rides && smack.victim && npc.group.visible && characters.get(smack.victim)!.group.visible) {
      const hips = models.get(smack.victim)?.rig?.bones.Hips, { at: [x, y, z], weight } = smack.rides, on = sebiModel?.shoulder(nape);
      if (hips?.parent && on) {
        on.sub(drift.set(x, y + npc.group.position.y, z)).multiplyScalar(weight);
        hips.updateWorldMatrix(true, false);
        hips.position.copy(hips.parent.worldToLocal(drift.setFromMatrixPosition(hips.matrixWorld).add(on)));
      }
    }
    // M-168: his hand on their leg, and the thermostat.
    railDress(rail, rail?.victim && models.get(rail.victim)?.rig, npc.group.visible ? sebiModel?.clasp : undefined, red?.thermostat);
    // M-165: held by the ankle: the cloth goes together, then his fingers close on it; and where the thermostat is.
    if (ankle?.victim) {
      const theirs = models.get(ankle.victim)?.rig;
      if (theirs && gathered?.rig !== theirs) { gathered?.set(0); gathered = { who: ankle.victim, rig: theirs, set: createGather(theirs.bones, theirs.meshes, 'Right').set }; }
      // (His hand measures the leg once, as it first comes near: then the cloth has to be together already, or the fingers close on the wide tube.)
      const grasps = !!ankle.clasp && !!theirs && npc.group.visible;
      gathered?.set(grasps && !grasped ? 1 : ankle.gathers);
      if (theirs && grasps) sebiModel?.clasp({ bones: theirs.bones, meshes: theirs.meshes, side: 'Right', limb: ['LowerLeg', 'Foot'] }, { ...ankle.clasp!, ...ankleGrip(theirs.bones, theirs.meshes) });
      if (grasps && !grasped) gathered?.set(ankle.gathers);
      grasped = grasps;
      if (red && theirs) {
        const { hand, x, y, z, turn } = ankle.stat;
        red.thermostat.position.set(x, y, z); red.thermostat.rotation.set(-Math.PI / 2, 0, turn);
        if (hand > 0) inHand(red.thermostat, theirs.bones, hand);
      }
    } else if (gathered) { gathered.set(0); gathered = undefined; grasped = false; }
    // M-160: between his hands and theirs, and gone with him.
    if (red && bursting(state.moment)) {
      red.thermostat.visible = !!bursts?.stat;
      if (bursts?.stat) { red.thermostat.position.fromArray(bursts.stat.at); red.thermostat.quaternion.fromArray(bursts.stat.turn); }
    }
    // M-197: in whose hands it is, or on its way.
    if (red && handed) {
      red.thermostat.visible = !!handed.stat;
      if (handed.stat) propRoom = handed.stat.at[0] > 8.42 ? 'kitchen' : 'hall';
      if (handed.stat) { red.thermostat.position.fromArray(handed.stat.at); red.thermostat.quaternion.fromArray(handed.stat.turn); }
    }
    // It is in there while they push, and as it goes over.
    if (red && tipped && !handed) { const { at, turn } = inFridge(tipped.tilt); red.thermostat.visible = true; propRoom = 'kitchen'; red.thermostat.position.fromArray(at); red.thermostat.quaternion.fromArray(turn); }
    const smith = hammerOf(state.red);
    hammering.carry(smith, smith && smith !== me ? models.get(smith)?.rig : undefined);
    // M-106: her hand on somebody's throat, once both bodies stand.
    stairs?.parlour.seize(state.players, (who) => { const { group } = characters.get(who)!; return group.visible ? models.get(who)?.rig : undefined; }, eye, me);
    shine(state, bodies, me, roaches);
    if (film) npc.group.visible = false;
    const itchy = state.vermin?.brush?.who, crawled = itchy && characters.get(itchy)!.group;
    if (crawled) crawled.updateMatrixWorld(true);
    critters?.crawlOver(state, crawled && crawled.visible && itchy !== me ? models.get(itchy)?.rig?.bones : undefined);
    if (roaches) { const { group } = characters.get(roaches.victim)!; if (group.visible) { group.updateMatrixWorld(true); roachMan.crawl(roaches, models.get(roaches.victim)?.rig?.bones); } }
    /** M-038: the model does what the snapshot says. */
    function embody(player: Snapshot['players'][number], at: { x: number; z: number; yaw: number; still?: boolean }) {
      const actor = models.get(player.character);
      if (!actor?.rig) return;
      if (calm.has(player.character)) {
        const near = !!eyesAt && Math.hypot(at.x - eyesAt.x, at.z - eyesAt.z) < THRIFT.close;
        if (now - (moved.get(player.character) ?? -Infinity) < (near ? THRIFT.near : THRIFT.far)) return;
        moved.set(player.character, now);
      }
      const room = roomAt(at), dark = state.dark.includes(room);
      const door = holding?.place(player.character), wood = door && atDoor(door.x, 0);
      if (door) holding!.gaze(player.character);
      // M-165: the scene says where the thermostat is; arms that carry would keep the filmed pose off them.
      const slap: PlayerSight['slap'] = door ? { clip: holding!.clip(player.character)!, t: 0, weight: 1, x: wood!.x - at.x, z: wood!.z - at.z, turn: 0, whole: true } : roaches?.caught && roaches.victim === player.character ? roaches.caught : helps?.who === player.character ? helps.pose : itch?.who === player.character ? itch.pose : bursts?.others.has(player.character) ? bursts.others.get(player.character) : (handed ?? tipped)?.others.has(player.character) ? (handed ?? tipped)!.others.get(player.character) : smack?.caught && smack.victim === player.character ? over(hands.get(player.character), smack.caught) : (player as Friend).lies ? lying(friendClips.clip(player.character, LIE_CLIP), now) : hands.get(player.character);
      actor.update((ankle ?? rail)?.victim === player.character || bursts?.victim === player.character || helps?.who === player.character || handed || tipped ? { ...player, carrying: undefined } : player, state, { at, dark, leak: !dark ? 0 : horror && spectator && !door && !shot ? GHOST_LEAK : leak(state, room), near: nearLamp(at, actor.rig.height - .15, room, dark, 2),
        glow: security ? tale ? LIFT.scene : horror ? state.moment?.kind === 'chase' ? LIFT.film : LIFT.horror : LIFT.day * (dark ? .45 : 1) : horror && spectator ? door ? LIFT.film : shot ? LIFT.scene : LIFT.ghost : 0,
        ...(shot ? { fill: LIFT.fill, lens: shot } : {}), grey: player.connected ? undefined : OFFLINE, feeling: door ? holding!.feeling(player.character) : feelings.of(player, state),
        slap, seen: !eyesAt || slap || player.character === me ? 1 : seenFrom(eyesAt, { x: at.x, y: stairsY(at, player.character), z: at.z }) }, now);
      hammering.follow(player.character, actor.rig, at, nailing(player, state), now, undefined, state.closed);
      saxing.follow(player.character, actor.rig, !!player.items?.includes('saxofon'), now);
      // M-115a: from the table it goes where the hand goes that has closed on it, and only then between both.
      // A page that was not there when it closed, or a player who has let go of it: as it is carried or lies.
      const lay = state.red?.thermostat === 'table', hand = red && (wrestle?.grips && wrestle.victim === player.character && (lay || wrestled.grips && player.carrying === 'thermostat') || wrestled.grips && player.carrying === 'thermostat') && player.character !== me ? actor.rig.root.getObjectByName('RightHand') : undefined;
      if (hand) {
        hand.updateWorldMatrix(true, false);
        if (!wrestled.grips) { red!.thermostat.updateWorldMatrix(true, false); wrestled.held.copy(hand.matrixWorld).invert().multiply(red!.thermostat.matrixWorld); wrestled.grips = true; }
        if (wrestle?.grips) wrestled.at = now;
        wrestled.now.multiplyMatrices(hand.matrixWorld, wrestled.held).decompose(wrestled.off, wrestled.turn, wrestled.size);
      }
      // The thermostat they carry sits between their hands (the red room's code puts it in front of the capsule).
      const rest = hand ? 1 - THREE.MathUtils.smoothstep(now - wrestled.at, 0, 400) : 0;
      if (player.carrying === 'thermostat' && !tipped && player.character !== me && red?.thermostat.visible && actor.rig.holdPoint(held)) red.thermostat.position.copy(held);
      if (rest) { red!.thermostat.position.lerp(wrestled.off, rest); red!.thermostat.quaternion.slerp(wrestled.turn, rest); } else if (hand) wrestled.grips = false;
    }
  }
  /** Compile every shader and upload every lightmap now, with all door leaves and rooms drawn, so the first
   *  closed door or switched-off light later in the round does not stall a frame (M-021). `compile`: the WebGPU
   *  wall draws every feed's pipeline once instead (its shaders depend on the feed's render pass). */
  async function prepare(renderer: ThreeRenderer, camera: THREE.Camera, target: THREE.RenderTarget | null,
    compile?: () => void | Promise<void>, draw?: () => void | Promise<void>) {
    if (!model) return;
    await red?.pictures;
    await stairs?.pictures;
    if (disposed) return;
    const leavesShown = [...model.leaves.values()].map((leaf) => [leaf, leaf.visible] as const);
    for (const [leaf] of leavesShown) leaf.visible = true;
    for (const nodes of model.byRoom.values()) for (const node of nodes) node.visible = true;
    for (const { group } of characters.values()) group.visible = true;
    npc.group.visible = true;
    if (double) { showDouble('seen'); double.pose('stand'); double.stand(npc.group.position.x, BELOW, npc.group.position.z, 0); }
    if (shade) { showShade('seen'); shade.pose('stand'); shade.stand(npc.group.position.x, BELOW, npc.group.position.z, 0); }
    // Lure props too: the first dropped pile or running tap must not compile a shader mid-round.
    for (const heap of heaps) heap.showAll();
    for (const stream of streams.values()) stream.warm();
    if (model.fx) for (const map of [model.fx.water, model.fx.frost]) renderer.initTexture(map);
    // M-027: the TV screens and every furniture prop (open insides, leaves, lids, boards, puddle, tags, icons).
    tvs.prepare();
    pc.prepare();
    house.prepare(sebiModel);
    props.group.traverse((o) => { o.visible = true; });
    wardrobes?.prepare();
    airing?.prepare();
    beyond?.prepare();
    covers?.prepare();
    // M-043: with the real and the wrong look of every object.
    if (red) { red.holder.traverse((node) => { node.visible = true; }); red.thermostat.visible = red.wreck.visible = true; }
    stairs?.prepare();
    critters?.prepare();
    if (redLeaf) redLeaf.group.visible = true;
    if (washer) washer.group.visible = true;
    for (const texture of [...stairs?.textures ?? [], ...red?.textures ?? []]) renderer.initTexture(texture);
    // M-072: they hang in nobody's hand yet.
    saxing.fill();
    for (const part of [...hammering.parts, ...saxing.parts, ...handlamps.parts]) { part.visible = true; scene.add(part); }
    reactions.prepare();
    comedy.prepare();
    // The night: by day a phone has none, and they are to be drawn once before the flip.
    shafts.show(true, 1);
    if (sill) sill.group.visible = true;
    for (const { glass } of mirrors) glass.visible = true;
    // The phone's shadow catcher and lamp pools too (also in the mirrors' variant).
    if (lamp.catcher) lamp.catcher.visible = true;
    lamp.pools([], false);
    for (const texture of model.lightmaps) renderer.initTexture(texture);
    model.showView(true);
    for (const texture of model.views) renderer.initTexture(texture);
    // M-031: the possessed look's maps too (the flip swaps them in).
    for (const texture of sebiModel?.textures ?? []) renderer.initTexture(texture);
    // Shadows on from the first compile: turning them on later would recompile every lit material.
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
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
      if (mirrors[0]?.target) {
        // The mirror draws the scene into its own target: another shader variant of every material.
        gl.setRenderTarget(mirrors[0].target);
        const mirrored = gl.compileAsync(scene, camera);
        gl.setRenderTarget(previous);
        await mirrored;
      }
    }
    // The key light's shadow pass is not part of compile(): draw one real frame with every caster in its view
    // (frustum culling off), so the first player, pile or thermostat under a lamp mid-round compiles nothing.
    // The WebGPU wall draws a feed (`draw`); WebGL renders into the feeds' target.
    if (renderer.shadowMap) {
      const casters = [...[...characters.values()].map(({ group }) => group), npc.group, ...piles, ...red ? [red.thermostat, red.wreck] : []];
      const culled: THREE.Object3D[] = [];
      for (const caster of casters) lamp.caster(caster);
      // Again: update() ran while the shaders compiled and hid this phone's own player, whose maps the mirror needs.
      for (const { group } of characters.values()) group.visible = true;
      for (const heap of heaps) heap.showAll();
      for (const stream of streams.values()) stream.warm(culled);
      // The red room too (30 m east, out of every camera's view until the flip): its props are drawn for real
      // here, or the WebGPU TV builds their pipelines at the flip (M-024/M-025 testers: 3 of them).
      for (const object of [...casters, ...red ? [red.holder] : [], ...stairs ? [stairs.group] : []]) {
        object.traverse((node) => { if (node.frustumCulled) { culled.push(node); node.frustumCulled = false; } });
      }
      // An empty draw range (the cracks before the first find) would be an empty draw, a GPU warning: one segment.
      const empty: THREE.BufferGeometry[] = [];
      if (red) red.holder.traverse((node) => {
        node.visible = true;
        const geometry = (node as THREE.Mesh).geometry;
        if (geometry?.drawRange.count === 0) { empty.push(geometry); geometry.setDrawRange(0, 2); }
      });
      if (lamp.catcher) lamp.catcher.visible = true;
      lamp.aim('living');
      scene.updateMatrixWorld();
      if (draw) await draw();
      else {
        const gl = renderer as THREE.WebGLRenderer;
        const previous = gl.getRenderTarget();
        gl.setRenderTarget(target as THREE.WebGLRenderTarget | null);
        gl.render(scene, camera);
        gl.setRenderTarget(previous);
      }
      for (const node of culled) node.frustumCulled = true;
      for (const geometry of empty) geometry.setDrawRange(0, 0);
      lamp.aim(undefined);
    }
    showDouble();
    showShade();
    hammering.away();
    saxing.away();
    handlamps.away();
    for (const [leaf, shown] of leavesShown) leaf.visible = shown;
    if (red) red.holder.visible = red.thermostat.visible = red.wreck.visible = false;
    for (const { glass } of mirrors) glass.visible = false;
    lamp.pools(darkRooms, horror);
    outside(scene.background as THREE.Color, horror);
    if (last) update(last);
    stairs?.rest();
    beyond?.rest();
    prepared = true;
  }
  /** M-130: the dark bathroom in its chase: how much of its light somebody in there still has: the hall's, under the door, and more once that
   *  is flung open. */
  function leak(state: Snapshot, room: RoomId | undefined) {
    if (room !== 'bath' || horror || state.moment?.kind !== 'chase' || state.moment.id !== 'bath' || state.dark.includes('hall')) return 0;
    return state.closed.includes(room) ? .24 : .45;
  }
  /** `eye`: nobody who stands right in front of it is in its picture (M-052). `fine`: the wall's best picture (M-056): its torch casts. */
  /** M-115a: whose moment it is. */
  let starring: Character | undefined;
  /** M-198: and their friend, while they help. */
  let aiding: Character | undefined;
  function showRoom(id: RoomId, eye?: { x: number; y: number; z: number }, fine = false) {
    const shot = filmed && eye && 'tx' in eye ? eye as Shot : undefined;
    // From the flip on, Andrei's camera is the red room's: nothing of the flat is in its picture.
    // (M-199: but a film camera that stands in Andrei's own room, where he has caught somebody, sees that one.)
    const own = !!shot && id === RED.door && !stairs?.climbing && !inRed(shot) && roomAt(shot) === id, behind = horror && id === RED.door && !own, out = behind && !!stairs?.climbing;
    // M-032: during the climb it is the stairwell's, looking in through the open front door.
    // M-164: from out in the air, through the window, only the room itself (the phones: view()).
    const seen = out ? HALL : behind ? NOTHING : eye && eye.x < 0 && outsideOf(last?.moment) ? new Set([id]) : SEEN_FROM.get(id)!;
    fogFor(id);
    // M-115a: at night people in a lit room are lit too.
    if (security && detailed && horror) scene.environmentIntensity = lampsOn(behind ? 'sebi' : id) ? CAMERA_LIT.people : AMBIENT.horrorEnvironment;
    lamp.aim(behind ? undefined : id, !horror && !darkRooms.includes(id));
    // M-033: in act 3 the torch of whoever is in the room, one a camera.
    const bearer = WET.value && !out && last?.players.find((p) => !p.hidden && !p.ghost && p.connected && !p.blind && (behind ? inRed(p) : !inRed(p) && roomAt(p) === id));
    // The red room is lit as Sebi's, whose copy it is.
    if (security && !out && watched(behind ? 'sebi' : id)) lamp.watch(feedView(feedOf.get(id)!, own ? 1 : 3), CAMERA.height, steadiness(behind ? 'sebi' : id));
    // M-117: from inside a beam its cones are stripes over the whole picture.
    if (eye && behind && !out) handlamps.clear();
    // (M-115a: a film camera has its own light, whoever has a torch: his would be in nobody's face.)
    // And only once it is night: before the flip the room's own lamp lights the picture (film() gives nothing then, and would put it out).
    if (shot && WET.value) lamp.film(shot, failing); else if (bearer) lamp.torch(bearer, failing, fine);
    // M-115b: a ghost's phone at the door has no film light: a lamp of its own.
    if (!shot && last?.moment?.kind === 'door' && eye && id === 'sebi') doorLamp();
    // (Her evening's light, not a film camera's at night: that one has its own.)
    if (security && eye && id === 'living' && stairs && !(shot && WET.value)) lamp.night(stairs.parlour.torch, stairs.parlour.candle.at, stairs.parlour.candle.level);
    // Only what stands in the lit room casts (walls do not stop the key light).
    piles.forEach((pile, i) => lamp.caster(pile, pileRooms[i] === id));
    if (red) lamp.caster(red.thermostat, propRoom === id);
    if (model) for (const [room, nodes] of model.byRoom) for (const node of nodes) node.visible = seen.has(room);
    if (model && emptied) for (const node of model.dresser) node.visible = false;
    if (red) {
      red.holder.visible = behind && !out;
      if (wallGone) for (const mesh of model!.thermostat) mesh.visible = false;
      red.thermostat.visible = propRoom !== undefined && (propRoom === id || seen.has(propRoom));
    }
    // M-131: a chase's camera looks through doors: who stands in the next room is in its picture too.
    // M-140: and in a doorway, by the ear, one of the two is in the next room.
    const pair = shot?.key.startsWith('grab') ? last?.sebi?.grab?.who ?? last?.sebi?.flung?.who : undefined;
    const near = (room?: RoomId) => room === id || !!eye && last?.moment?.kind === 'chase' && !!room && seen.has(room);
    npc.group.visible = (near(npcRoom) || !!pair && !!npcRoom && seen.has(npcRoom)) && doubled !== id && !(last?.moment?.kind === 'chase' && hisEyes(last.moment));
    if (double && doubled) double.root.visible = doubled === id;
    if (shade && shaded) shade.root.visible = shaded === id;
    // Whoever is right before a film camera is out of its picture, but not the one it films. (M-197: under the table the picture is what they see.)
    const underTable = shot?.key === 'last:table' || shot?.key === 'last:found';
    for (const [character, { group }] of characters) {
      // (M-129: in the washing machine's film they are drawn at the machine, not where they stood when they opened it.)
      const at = character === atWasher ? SQUAT : group.position;
      group.visible = (near(locations.get(character)) || character === pair && locations.has(character)) && !(underTable && character === starring) && !(eye && character !== starring && character !== aiding && !lastOne(last?.moment) && Math.hypot(at.x - eye.x, at.z - eye.z) < .75 && !(shot?.key === 'brush' && character === last?.vermin?.brush?.who));
    }
    // M-117: the camera at the foot of the bed creeps past whoever is in there: their shadow lay on the wall until they stood too near to be drawn.
    if (security && horror) for (const { group } of characters.values()) lamp.caster(group, shot?.key !== 'red:sits');
    piles.forEach((pile, i) => { pile.visible = pileRooms[i] !== undefined && seen.has(pileRooms[i]!); });
    for (const stream of streams.values()) stream.mesh.visible = stream.on && seen.has(stream.room);
    props.show(seen);
    reactions.show(seen);
    comedy.show(seen);
    // (M-130: a chase by day is filmed close at a window: in the full light in the air whoever stands there was as pale as a ghost.)
    shafts.show(horror, !security ? .6 : last?.moment?.kind === 'chase' && !horror ? SHAFTS.filmed : 1, out || behind || horror && !watched(id) ? NOTHING : seen, airing?.rolled);
    swings.show(seen);
    stairs?.show(seen, out || id === 'hall');
    critters?.show(seen);
    if (washer) washer.group.visible = seen.has('hall');
  }
  /** M-074: the own phone's hiding place (client/hideaway.ts): `cover` 0…1 is how much is drawn around the eye, `shut`: the crack is slammed. */
  function hide(nook: Nook | undefined, cover = 0, more: { spot?: string; calm?: boolean; shut?: boolean } = {}) {
    inside = cover && nook?.kind === 'doors' ? nook.id : undefined;
    den = { id: more.spot, calm: more.calm, shut: more.shut };
    wardrobes?.inside(inside);
    curtains?.inside(cover ? nook?.id : undefined);
    const curtain = nook && CURTAINS[nook.id] ? spotRoom.get(nook.id) : undefined;
    covers?.show(nook, cover, horror ? .35 : curtain && darkRooms.includes(curtain) ? .45 : 1, more.shut);
    if (cover && nook?.id === 'bathCurtain') {
      // Between his feet and his head: in act 3 he bends far forward.
      const sebi = last?.sebi, feet = npc.group.position, at = sebiModel?.headPoint(headAt) ?? headAt.copy(feet).setY(1.62);
      covers?.beyond(sebi && !sebi.away && !sebi.ceiling && npcRoom === 'bath' ? { x: (at.x + feet.x) / 2, z: (at.z + feet.z) / 2, tall: Math.max(1.45, at.y + .19) } : undefined, fromNook(nook, nook.side, nook.out), nook.turn);
    }
  }
  /** M-164, phones: what is not drawn while the eye is out in the air: every room but the one behind the window. */
  let unseenOutside: THREE.Object3D[] | undefined;
  function fromOutside(on: boolean) {
    if (on === !!unseenOutside) return;
    for (const node of unseenOutside ?? []) node.visible = true;
    unseenOutside = on && model ? [...model.byRoom].flatMap(([room, nodes]) => room === 'sebi' ? [] : nodes.filter((node) => node.visible)) : undefined;
    for (const node of unseenOutside ?? []) node.visible = false;
  }
  /** M-203: what stands behind the walls is left out of a phone's picture: out of sight between cull() and uncull(), and in between out of
   *  the mirror's, which has an eye of its own (`into`: the room it looks into). Nothing changes in what is seen (behindwalls.ts). */
  let culling = false;
  const culled: THREE.Object3D[] = [], plans = new WeakMap<THREE.Object3D, Rect>(), extent = new THREE.Box3();
  /** Where a part of the flat stands on the plan. Whatever moves (a chair, the fridge, a drawer) may be anywhere in its room. */
  function planOf(node: THREE.Object3D, room: RoomId) {
    let plan = plans.get(node);
    if (plan) return plan;
    node.updateWorldMatrix(true, true);
    extent.setFromObject(node);
    let moves = false;
    const moving = new Set<THREE.Object3D>([...model!.chairs.values(), ...model!.jumpers, ...model!.dresser, ...model!.openParts.map((part) => part.node), ...[model!.bookcase, model!.fridge].flatMap((it) => it ?? [])]);
    node.traverse((part) => { moves ||= moving.has(part); });
    for (let up = node.parent; up; up = up.parent) moves ||= moving.has(up);
    if (moves || extent.isEmpty()) for (const area of rooms.find((it) => it.id === room)!.areas) {
      extent.expandByPoint(new THREE.Vector3(area.x, 0, area.z)); extent.expandByPoint(new THREE.Vector3(area.x + area.w, 0, area.z + area.d));
    }
    plan = { x: extent.min.x, z: extent.min.z, w: extent.max.x - extent.min.x, d: extent.max.z - extent.min.z };
    plans.set(node, plan);
    return plan;
  }
  function uncull() { culling = false; for (const node of culled.splice(0)) node.visible = true; }
  function cull(eye: THREE.Camera, into?: RoomId) {
    uncull();
    eye.updateMatrixWorld();
    const at = { x: eye.matrixWorld.elements[12], z: eye.matrixWorld.elements[14] };
    if (!model || !into && (!inFlat(at) || inRed(at) || onStairs(at))) return;
    culling = true;
    const sights = sightsOf(at, into ?? roomAt(at), pictureOf(eye), (door) => door !== RED.door && swings.shut(door));
    const leave = (node: THREE.Object3D) => { if (node.visible) { node.visible = false; culled.push(node); } };
    for (const [room, nodes] of model.byRoom) for (const node of nodes) if (node.visible && !boxInSight(sights, at, planOf(node, room))) leave(node);
    // In a scene a body may be far from where its player stands.
    if (last?.moment) return;
    for (const group of [npc.group, ...[...characters.values()].map((it) => it.group)]) {
      if (group.visible && !onStairs(group.position) && !inRed(group.position) && !boxInSight(sights, at, { x: group.position.x - BODY, z: group.position.z - BODY, w: 2 * BODY, d: 2 * BODY })) leave(group);
    }
  }
  /** Phones: the red room is only drawn for an eye that is inside it. */
  function view(eye: { x: number; y?: number; z: number }, yaw?: number, pitch?: number) {
    eyePose = yaw === undefined ? undefined : { x: eye.x, y: eye.y ?? 1.53, z: eye.z, yaw, pitch };
    if (red) red.holder.visible = horror && inRed(eye);
    fromOutside(eye.x < 0 && outsideOf(last?.moment));
    eyeRoom = roomAt(eye);
    lamp.aim(inRed(eye) ? undefined : eyeRoom, !horror && !!eyeRoom && !darkRooms.includes(eyeRoom));
    // A ghost sees by the camera's own light, as the wall does (M-078): the room and who is in it, from the same side.
    if (spectator && WET.value && eyeRoom && !inRed(eye) && darkRooms.includes(eyeRoom)) lamp.watch(feedOf.get(eyeRoom)!, CAMERA.height, GHOST_LIGHT * steadiness(eyeRoom));
    if (last?.moment?.kind === 'door' && eyeRoom === 'sebi') doorLamp();
    // Only what stands in the lit room casts (walls do not stop the key light).
    for (const [character, { group }] of characters) lamp.caster(group, locations.get(character) === eyeRoom && (THRIFT.shadow || !calm.has(character)) || group === self);
    lamp.caster(npc.group, npcRoom === eyeRoom);
    piles.forEach((pile, i) => lamp.caster(pile, pileRooms[i] === eyeRoom));
    if (red) lamp.caster(red.thermostat, propRoom === eyeRoom);
    // M-080: behind the cloths around the eye nobody sees one, and it draws the whole scene again. Nor from behind it (the hall goes on there).
    const before = ({ position: at, rotation }: THREE.Object3D) => Math.sin(rotation.y) * (eye.x - at.x) + Math.cos(rotation.y) * (eye.z - at.z) > 0;
    for (const { room, glass, ends } of mirrors) glass.visible = room === eyeRoom && before(glass) && !onStairs(eye) && !covers?.hides(eye, ...ends);
    fogFor(eyeRoom, inRed(eye));
    shafts.show(horror, .6, inRed(eye) || last?.stairs ? NOTHING : undefined, airing?.rolled);
    if (yaw !== undefined) dust?.look({ x: eye.x, y: eye.y ?? 1.53, z: eye.z }, yaw, pitch ?? 0, TORCH.value, horror, performance.now(), shafts.air.walls > 0, shafts.at(eyeRoom));
    else if (dust) dust.mesh.visible = false;
    if (yaw !== undefined && last?.phase === 'playing' && !last.stairs && !posed) breath?.look({ x: eye.x, y: eye.y ?? 1.53, z: eye.z }, yaw, pitch ?? 0, TORCH.value, horror || darkRooms.includes(eyeRoom) ? 0 : 1, coldAir(last.temperature), performance.now(), shafts.air.walls > 0);
    else if (breath) breath.mesh.visible = false;
  }
  /** M-031: load Sebi's final model into his group (the world keeps the capsule until it is in). */
  function useSebi(profile: 'tv' | 'phone', renderer: ThreeRenderer, transcoder: string) {
    // A world left while its flat was loading (back to the lobby, a replay) gets no model (it would never be freed).
    if (disposed) return Promise.resolve();
    if (sebiModel) return sebiModel.loaded;
    // The camera wall lifts him a little out of dim rooms (M-031 image review); the phones see him as lit.
    sebiModel = createSebiActor(npc.group, npc.parts, profile, transcoder, renderer, { lift: security ? .16 : 0, came() {
      // The key light's caster list was made from the capsule's meshes.
      lamp.recast(npc.group);
      double ??= sebiModel!.double();
      shade ??= sebiModel!.double(black);
      // Came after prepare() (M-101): the possessed look's pictures go up now, not at the flip.
      if (prepared) for (const texture of sebiModel!.textures) renderer.initTexture(texture);
    } });
    return sebiModel.loaded;
  }
  /** M-059: the heaps instead of the coloured boxes; the boxes stay if a file fails. */
  async function useClothes(profile: 'tv' | 'phone') {
    const clothes = await loadClothes(profile);
    if (!clothes || disposed) return;
    dimCloth = clothes.material.clone();
    for (const heap of heaps) {
      heap.dress(clothes, dimCloth);
      lamp.recast(heap.group);
    }
    if (last) update(last);
  }
  /** M-038: load the players' models into their groups. Settles once everybody of the cast has theirs or keeps the
   *  capsule for now. */
  function usePlayers(profile: 'tv' | 'phone', renderer: ThreeRenderer, transcoder: string) {
    if (disposed) return Promise.resolve();
    if (!enlist) {
      const loader = playerLoader(profile, renderer, transcoder);
      enlist = (who) => {
        if (disposed || models.has(who)) return;
        const { group, parts } = characters.get(who)!;
        models.set(who, createPlayerActor(who, group, parts, () => loader.load(who), () => {
          // The key light's caster list was made from the capsule's meshes.
          lamp.recast(group);
          onModel?.(who, group);
        }));
      };
      for (const who of new Set([...cast, ...last?.players.map((p) => p.character) ?? []])) enlist(who);
      // M-200: how one of them lies comes with their body.
      for (const [who, place] of last ? placesFor(last.players.map((p) => p.character)) : []) if (place === 'bed') friendClips.want(who);
    }
    if (import.meta.env?.DEV) hooks.push(hook('__players', models));
    const bodies = playerLoader(profile, renderer, transcoder);
    bedding = () => {
      if (!red) return;
      // M-182: he lies there himself, as one more of him (his own group is away meanwhile).
      const him = () => {
        const one = sebiModel?.standIn();
        if (!one) throw new Error('no Sebi yet');
        const root = new THREE.Group();
        root.add(one.model);
        return { root, light: one.model.userData.light as Lying['light'], dispose: one.dispose };
      };
      red.bed.use(async (who) => who === 'sebi' ? him() : bodies.load(who), (texture) => renderer.initTexture(texture));
      red.bed.fetch(profile);
      bedding = undefined;
    };
    return Promise.all([...models.values()].map((actor) => actor.loaded)).then(() => {});
  }
  /** M-117: the one in the red room's bed has a model of its own. */
  let bedding: (() => void) | undefined;
  const bedEye = new THREE.Vector3(), bedGuest = new THREE.Vector3();
  function layBed(state: Snapshot, me: Character | undefined, now: number) {
    if (!red || !state.red || state.phase !== 'playing') return;
    bedding?.();
    // The camera: the phone's own eye, the TV's film camera (this picture's, not the last one's: the blanket is shaped for it, and jumped at
    // each cut), else Andrei's camera, which is the red room's.
    const watching = security || spectator;
    const at = watching ? (filming?.feed === RED.door ? filming : undefined) ?? { ...feedView(feedOf.get(RED.door)!, 3), y: CAMERA.height } : eyePose && { ...eyePose, y: 1.6 };
    const guest = state.red.inside && state.players.find((p) => p.character === state.red!.inside), own = !security && guest && guest.character === me ? eyePose : undefined;
    if (at) bedEye.set(at.x - RED.dx, at.y, at.z);
    if (guest) bedGuest.set((own ?? guest).x - RED.dx, 1.6, (own ?? guest).z);
    red.bed.update(state.red.bed, watching || !!at && inRed(at), bedEye, guest ? bedGuest : undefined, now);
  }
  /** M-037: the round is over and won: everything but the flat and its lights is put away, for the win scene, which
   *  draws from here on (no update() or showRoom() after this). Undefined when the flat or Sebi's model is missing.
   *  Only numbers change: the lights are the round's own, so nothing compiles. */
  function strike() {
    // (No film picture follows a round lost to the hammer: the door leaf it hid is back for the scene.)
    swings.clear('kitchen', false);
    const sebi = model && sebiModel?.release();
    return model && sebi ? { sebi, ...clear(model) } : undefined;
  }
  /** M-123: the same for the losing scene, but the round's own things only wait: `back()`, and the next update() draws the round again. */
  function lend() {
    // (No film picture follows a round lost to the hammer: the door leaf it hid is back for the scene.)
    swings.clear('kitchen', false);
    const sebi = model && sebiModel?.lend();
    if (!model || !sebi) return undefined;
    const shown = new Map(scene.children.map((child) => [child, child.visible])), colour = sun.color.clone(), from = sun.position.clone();
    const { distance, decay, penumbra } = lamp.light;
    return { possess: sebi.possess, ...clear(model), back() {
      sebi.back();
      for (const [child, visible] of shown) child.visible = visible;
      sun.color.copy(colour);
      sun.position.copy(from);
      sun.updateMatrixWorld();
      Object.assign(lamp.light, { distance, decay, penumbra });
      // The look of the rooms, their lamps and the light through the windows: all set again.
      setHorror(horror);
    } };
  }
  /** Everything but the flat and its lights is put away. */
  function clear(flat: ApartmentModel) {
    const living = SEEN_FROM.get('living')!, table = flat.chairs.get(COFFEE_TABLE);
    // The films of the end are made for the table in its place; the round's next update() moves it again.
    if (table) putTable(table, 0, 0);
    const stay = new Set<THREE.Object3D>([flat.root, lamp.light, lamp.light.target, sun, sky]);
    for (const child of scene.children) if (!stay.has(child)) child.visible = false;
    shafts.show(horror, 1, NOTHING);
    for (const [room, nodes] of flat.byRoom) for (const node of nodes) node.visible = living.has(room);
    for (const id of swings.ids) swings.set(id, 0);
    swings.show(living);
    wardrobes?.still();
    curtains?.still();
    airing?.still();
    tvs.stop();
    outside(scene.background as THREE.Color, true);
    flat.showView(false);
    [fog.near, fog.far] = FOG.none;
    flicker(undefined, 1);
    // A little light from the camera's side, on faces the ceiling lamp leaves in the shade.
    sun.color.set('#ffe2c0');
    sun.position.set(0, .8, 2.4);
    sun.updateMatrixWorld();
    // Not as a torch left it (M-033).
    lamp.aim(undefined);
    const own = { distance: lamp.light.distance, decay: lamp.light.decay, penumbra: lamp.light.penumbra };
    const all = rooms.map((room) => room.id);
    /** Which of the lights below is on. */
    let was = '';
    const change = (to: string) => to !== was && !!(was = to);
    return {
      /** M-159: what the picture shows: what is seen from room `id`; from the hall also the landing, behind the front door. */
      room(id: RoomId) {
        const seen = SEEN_FROM.get(id)!, out = id === 'hall';
        for (const [room, nodes] of flat.byRoom) for (const node of nodes) node.visible = seen.has(room);
        swings.show(seen);
        if (!stairs) return;
        stairs.group.visible = out;
        stairs.show(seen, out);
        // Without the round's last theme, which show() puts on again.
        stairs.bare();
        stairs.landing.visible = out;
      },
      /** M-159: a door of the flat, or the front door, this far open (0 to 1). */
      leaf(id: RoomId | 'front', share: number) { if (id === 'front') stairs?.swing(share); else swings.set(id, share); },
      /** M-159: the key light, for a film that aims it itself. */
      key: lamp.light,
      /** M-159: every lamp off but room `lit`'s: the dark act's look (`horror`) or a plain night. */
      dim(horror: boolean, lit?: RoomId) {
        if (!change(`dim ${horror} ${lit}`)) return;
        const dark = all.filter((id) => id !== lit);
        stairs?.bare();
        setTheme(undefined);
        setCleanFloor(false);
        setLook(horror, dark, true);
        flat.setDark(dark);
        outside(scene.background as THREE.Color, true);
        sun.intensity = 0;
        lamp.aim(undefined);
        scene.environmentIntensity = horror ? AMBIENT.horrorEnvironment : .06;
        lamp.light.shadow.autoUpdate = true;
      },
      door(shut: boolean) { swings.set('living', shut ? 0 : 1); },
      /** M-083, the losing scene: how far that door stands open, 0 to 1. */
      swing(share: number) { swings.set('living', share); },
      /** M-083: a second Sebi in his rest pose, whom nothing of the round moves (standIn); free him with dispose(). */
      twin: () => sebiModel?.standIn(),
      /** M-083: midnight with every lamp off, or a grey morning. Not together with lights(). */
      hour(night: boolean) {
        if (!change(night ? 'night' : 'morning')) return;
        const dark = night ? all : [];
        // A round that ended on the stairs left its floor's things and colours.
        stairs?.bare();
        setTheme(undefined);
        setCleanFloor(false);
        setLook(false, dark, night);
        flat.setDark(dark);
        outside(scene.background as THREE.Color, night);
        scene.environmentIntensity = night ? .035 : fill().environment;
        sun.intensity = 0;
        Object.assign(lamp.light, own);
        lamp.aim(night ? undefined : 'living', !night);
      },
      /** M-083: how much of the studio's light is left on things. */
      studio(level: number) { scene.environmentIntensity = level; },
      /** The lamps on, or act 3's dark with the key light as a torch of `torch` candela from the camera's side
       *  (or `from` there, `at` that). */
      lights(dark: boolean, torch: number, from?: THREE.Vector3, at?: THREE.Vector3) {
        if (change(dark ? 'dark' : 'lit')) {
          setLook(dark, dark ? all : [], false);
          flat.setDark(dark ? all : []);
          scene.environmentIntensity = dark ? AMBIENT.horrorEnvironment : fill().environment;
          sun.intensity = dark ? 0 : .3;
          Object.assign(lamp.light, own);
          lamp.aim('living', !dark);
          if (dark) {
            Object.assign(lamp.light, { distance: 9, decay: 1.2, penumbra: .6, angle: .42 });
            lamp.light.color.set('#cfe0ff');
            lamp.light.position.set(8.9, 1, 4.3);
            lamp.light.target.position.set(8.6, 1.5, 1.5);
            lamp.light.shadow.autoUpdate = true;
          }
        }
        if (dark) lamp.light.intensity = torch;
        if (dark && from && at) { lamp.light.position.copy(from); lamp.light.target.position.copy(at); lamp.light.updateMatrixWorld(); lamp.light.target.updateMatrixWorld(); }
      },
    };
  }
  /** M-076: the flat before the round, for the opening scene: everybody of the round is away, the flat stays as it is.
   *  `room(id)` before each picture; `back()` gives the round its people again. Undefined when the flat or Sebi's model is missing. */
  function borrow() {
    const sebi = model && sebiModel?.standIn();
    if (!sebi) return undefined;
    return {
      sebi,
      room(id: RoomId) {
        showRoom(id, undefined, true);
        for (const { group } of characters.values()) group.visible = false;
        npc.group.visible = false;
        // He is alone in there.
        swings.set('sebi', 0);
        [fog.near, fog.far] = FOG.none;
      },
      /** M-095: a door of the flat, or the front door, this far open (0 to 1). */
      door(id: RoomId | 'front', share: number) { if (id === 'front') stairs?.swing(share); else swings.set(id, share); },
      thermostat: () => red?.thermostat,
      back() { sebi.dispose(); swings.set('sebi', 1); lamp.aim(undefined); if (last) update(last); },
    };
  }
  // ── M-039: Adiță, the drunk on the stairs ─────────────────────────────────────────────────────────────────────────
  let drunk: Adita | undefined;
  /** The landing he is on. */
  const drunkAt = new THREE.Group();
  /** Who came behind the round and is not drawn yet: a mesh at a time, far under the floor, so nothing of them compiles or
   *  uploads when they are first seen. One after the other. */
  interface Late { root: THREE.Object3D; parts: THREE.Object3D[]; shown: Map<THREE.Object3D, boolean>; drawn: number; place: () => void; done: () => void }
  const late: Late[] = [];
  const cellar = new THREE.Group();
  cellar.position.y = -40;
  async function draw(it: { root: THREE.Object3D; textures: THREE.Texture[] }, parts: THREE.Object3D[], place: () => void, renderer: ThreeRenderer, camera?: THREE.Camera) {
    for (const texture of it.textures) renderer.initTexture(texture);
    const shown = new Map(parts.map((part) => [part, part.visible]));
    if (camera) {
      // Compiled on its own: another one may be in the cellar now.
      const alone = new THREE.Group();
      alone.add(it.root);
      for (const part of parts) part.visible = true;
      await (renderer as THREE.WebGLRenderer).compileAsync(alone, camera, scene);
      alone.remove(it.root);
    }
    if (disposed) return;
    for (const part of parts) part.frustumCulled = false;
    await new Promise<void>((done) => { late.push({ root: it.root, parts, shown, drawn: 0, place, done }); });
  }
  /** Load him behind the round and draw him once (warm()). Resolves when he can stand on the landing. */
  async function useAdita(renderer: ThreeRenderer, transcoder: string, camera?: THREE.Camera) {
    if (disposed || coming || !stairs) throw new Error('adita: no stairs to put him on');
    const him = await loadAdita(files, renderer, transcoder, security ? 'tv' : 'phone');
    if (disposed) { him.dispose(); throw new Error('adita: the round is over'); }
    him.update('floor', { t: 0, mouth: 0, lamp: 1 });
    coming = him;
    await draw(him, him.meshes, () => { him.root.visible = false; drunk = him; stairs!.landing.add(drunkAt); drunkAt.add(him.root); }, renderer, camera);
  }
  let coming: Adita | undefined, granny: Granny | undefined, fetching = false;
  /** M-049: the same for Bunica, into her armchair. */
  async function useGranny(renderer: ThreeRenderer, transcoder: string, camera?: THREE.Camera) {
    if (disposed || granny || fetching || !stairs) return;
    fetching = true;
    const her = granny = await loadGranny(files, renderer, transcoder).finally(() => { fetching = false; });
    if (disposed) { her.dispose(); return; }
    // Both of them: whichever comes first, nothing is new then.
    for (const possessed of [true, false]) { her.pose([{ clip: 'SitIdle', time: 0, weight: 1 }], 0); her.face(possessed, 1, 0); }
    await draw(her, her.parts, () => stairs!.parlour.seat(her), renderer, camera);
  }
  /** Once a frame: what to add to the scene for this frame's draw, or nothing. */
  function warm(): THREE.Object3D | undefined {
    const it = late[0];
    if (!it) return undefined;
    if (!it.drawn) cellar.add(it.root);
    // Four frames each: a feed of the camera wall may be drawn every second frame only.
    const turn = Math.floor(it.drawn++ / 4);
    if (turn < it.parts.length) {
      it.parts.forEach((part, i) => { part.visible = i === turn; });
      for (let o = it.parts[turn].parent; o && o !== cellar; o = o.parent) o.visible = true;
      return cellar;
    }
    for (const part of it.parts) { part.visible = it.shown.get(part)!; part.frustumCulled = true; }
    late.shift();
    it.place();
    it.done();
    return undefined;
  }
  function drunkUpdate(state: Snapshot, self?: Character) {
    if (!drunk) return;
    // M-102: whoever is still on the near side of the half-landing has him where he was; for everybody else he has moved on.
    const walk = state.stairs?.walk, behind = !!walk?.turned && !!self && walk.under.includes(self);
    const view = behind ? walk.adita : state.stairs?.adita, lift = behind ? walk.lift : state.stairs?.lift, clock = stairs!.clock;
    drunkAt.position.y = behind ? (walk.way === 'up' ? -1 : 1) * WELL.storey : 0;
    // M-052: on the last landing he is in the lift from the start, behind its doors.
    drunk.root.visible = !!lift || !!view && view.place !== 'above' && view.place !== 'far' && view.place !== 'inside';
    // M-166: he is not in that chase: he would lie where they run.
    if (state.moment?.kind === 'chase' && (act4(state.moment) || railChase(state.moment))) drunk.root.visible = false;
    if (!drunk.root.visible) return;
    if (lift) {
      const t = lift.from === undefined ? 0 : Math.max(0, clock - lift.from / HZ), said = liftLine(t);
      drunk.scene({ t, lamp: stairs!.lamp, cabin: stairs!.cabin, mouth: said ? mouthAt(said.id, said.since) : 0 });
      return;
    }
    const { line } = view!;
    drunk.update(view!.place, { t: clock - view!.since / HZ, lamp: stairs!.lamp,
      mouth: line ? mouthAt(line.id, clock - line.tick / HZ) : 0 });
  }
  let disposed = false;
  function dispose() {
    disposed = true;
    for (const off of hooks.splice(0)) off();
    coming?.dispose();
    coming = drunk = undefined;
    // After the parlour's own dispose, or never seated at all.
    granny?.dispose();
    for (const it of late.splice(0)) it.done();
    sebiModel?.dispose();
    hammering.dispose();
    saxing.dispose();
    handlamps.dispose();
    reactions.dispose();
    comedy.dispose();
    shafts.dispose();
    dust?.dispose();
    breath?.dispose();
    for (const actor of models.values()) actor.dispose();
    lamp.dispose();
    double?.dispose();
    shade?.dispose();
    black.dispose();
    heat.dispose();
    props.dispose();
    for (const heap of heaps) heap.dispose();
    tvs.dispose();
    pc.dispose();
    seatBack?.dispose();
    house.dispose();
    red?.dispose();
    stairs?.dispose();
    critters?.dispose();
    roachMan.dispose();
    washer?.dispose();
    curtains?.dispose();
    airing?.dispose();
    beyond?.dispose();
    for (const { free } of mirrors) free();
    TORCH.value = AFTERGLOW.value = BEAM.count.value = 0;
    dropShades();
    model?.dispose();
    scene.environment?.dispose();
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh || node instanceof THREE.Sprite)) return;
      node.geometry.dispose();
      if (node instanceof THREE.Sprite) node.material.map?.dispose();
      for (const material of [node.material].flat()) material.dispose();
    });
  }
  return { /** M-115a: the thermostat in this phone's own hand, before the camera; `up`: about to be thrown. */
    inHand(camera: THREE.Object3D, up: boolean) {
      const it = red?.thermostat;
      if (!it) return;
      it.visible = true;
      it.position.set(up ? .1 : .2, up ? -.1 : -.16, -.5).applyQuaternion(camera.quaternion).add(camera.position);
      it.quaternion.copy(camera.quaternion);
    },
    /** M-058: fetch the slaps' clips now (behind the round); may this one slap that one on this screen? */
    /** M-115b: where the scene at the door is, between two ticks: its camera goes by it. */
    get reel() { return holding?.tick; },
    /** M-145: what the shot of this picture asks for (moment.ts). */
    look(shot?: { lining?: number }) { lining = shot?.lining; posed = !!shot; },
    useSlaps() { slaps = SLAP.on; }, slapReady: slapClips.ready,
    /** M-061: and those of Sebi's; `failed`: they are not coming. */
    useCatches(failed: () => void) { if (CATCH_SLAP.on) noCatch = failed; },
    /** M-177: before the update of the first frame from another camera. */
    cut() { for (const actor of models.values()) actor.cut(); },
    clearStools(on: boolean) { if (on === cleared) return; cleared = on; if (on) clearStools(true); },
    scene, hide, nook: (id: string) => wardrobes?.nook(id) ?? nookOf(id), update, showRoom, strike, lend, /** M-123: the TVs in the flat off, until the next update(). */ hush() { tvs.stop(); }, borrow, attach, prepare, undress() { stairs?.bare(); }, dispose, setSpectator, view, cull, uncull, setSkyGain, get model() { return model; },
    /** M-106: her head, in the flat. */
    grannyHead(to: THREE.Vector3) { return granny?.bones.Head.getWorldPosition(to); },
    useAdita, useGranny, warm, get redShapes() { return red?.shapes; }, get stairShapes() { return stairs?.shapes; }, get plush() { return stairs?.plush; }, get crawlers() { return stairs?.crawlers; }, useSebi, get sebi() { return sebiModel; }, /** M-140: he has this phone's player by the ear. */ get ear() { return earHold.now; }, usePlayers, useClothes,
    /** M-038: a player's model came in (perhaps after prepare(), on a slow connection). */
    set onModel(f: (who: Character, group: THREE.Group) => void) { onModel = f; },
    /** M-038: the meshes that show a player now: the model's, or the capsule. */
    bodyOf(who: Character): readonly THREE.Mesh[] { return models.get(who)?.rig?.meshes ?? characters.get(who)!.body; }, heatShapes: heat.shapes, propShapes: props.shapes, tvShapes: tvs.shapes,
    /** M-100: an open drawer's outline is out with it. */
    outlineOf(key: string, open?: boolean) { return open && props.shapes.has(key + ':out') ? key + ':out' : key; }, setDim, double: showDouble, setShadeDim, shade: showShade, keyLight: lamp.light };
}
