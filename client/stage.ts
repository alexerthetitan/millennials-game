import { CHARACTERS } from '../shared/constants.ts';
// M-062: the flat of a laptop's WebGPU round, built and compiled on the loading screen. Its shaders take from ten seconds up
// the first time, and in the round the player would stand there blind for as long. play.ts takes the finished one; a laptop
// that comes back into a running round builds it there, behind a loading bar.
import { PerspectiveCamera, WebGLRenderer } from 'three';
import type { Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import type { Eyes } from '../shared/gpu/eyes.ts';
import { startApartment } from '../shared/level/loading.ts';
import { apartmentSources } from '../shared/level/sources.ts';
import { useTone } from '../shared/level/tone.ts';
import { createBlood } from './blood.ts';
import { createHand } from './hand.ts';
import { createSweater } from './sweater.ts';
import { createWorld } from '../shared/world.ts';
import { noGpu } from './graphics.ts';
import { createPeopleOutline, PEOPLE_LAYER } from './outline.ts';

export const NEAR = .035;
export const createCamera = () => new PerspectiveCamera(66, 1, NEAR, 24);
/** The drawing's pixels for each of the page's. */
export const fullRatio = () => Math.min(1.5, devicePixelRatio);

export function createStage(eyes: Eyes, state: Snapshot, me: Character) {
  /** The loading bar, for a round that is on before the stage is ready; the loading screen has its own. */
  const cover = document.createElement('div');
  cover.style.display = 'contents';
  const world = createWorld(false, CHARACTERS, true);
  const camera = createCamera(), look = eyes.look(world, camera, PEOPLE_LAYER);
  const people = createPeopleOutline((who) => world.bodyOf(who), look.rim);
  let gone = false, done = false;
  // The device does not come back: the same picture on WebGL, in the same seat.
  void eyes.lost?.then((info) => { if (!gone && info.reason !== 'destroyed') { noGpu(); location.reload(); } });
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  look.resize(Math.round(innerWidth * fullRatio()), Math.round(innerHeight * fullRatio()));
  world.update(state, me);
  const ready = startApartment('tv', eyes.renderer, world, cover, eyes.kit, async () => {
    if (gone) return;
    for (const player of state.players) if (player.character !== me) people.make(player.character);
    await look.prepare();
  }, { bar: false, cover: true, eyes: true, gone: () => gone }).then((model) => { done = true; return model; });
  // Whoever waits for it hears of a failure; a dropped one has nobody.
  ready.catch(() => {});
  return {
    eyes, cover, world, camera, look, people, ready,
    get done() { return done; },
    /** Whose round it was built for. */
    key: keyOf(state, me),
    /** One that never got into its round. (The round frees the parts itself.) */
    dispose() { gone = true; people.dispose(); look.dispose(); world.dispose(); },
    leave() { gone = true; },
  };
}
export type Stage = ReturnType<typeof createStage>;
const keyOf = (state: Snapshot, me: Character) => [me, ...state.players.map((p) => p.character).sort()].join();

let ahead: Stage | undefined;
/** On the loading screen: the one that is there already (back to the lobby and START again), or a new one. */
export function buildAhead(eyes: Eyes, state: Snapshot, me: Character) {
  if (ahead && ahead.eyes !== eyes || staleStage(state, me)) dropStage();
  return ahead ??= createStage(eyes, state, me);
}
/** Built for other players than these: it is of no use. */
export const staleStage = (state: Snapshot, me: Character) => !!ahead && ahead.key !== keyOf(state, me);
/** Only one of this renderer: an older one draws on a canvas nobody sees. */
export const hasStage = (eyes: Eyes) => ahead?.eyes === eyes;
export function takeStage(eyes: Eyes) {
  if (!hasStage(eyes)) dropStage();
  const it = ahead;
  ahead = undefined;
  return it;
}
export function dropStage() { ahead?.dispose(); ahead = undefined; }

// ── M-203: a phone's flat, the same way ──────────────────────────────────────────────────────────────────────────────
// Its rooms' reflections, its shaders and pictures took 4 to 15 s, and they were made in the round's first half minute: the
// phone froze again and again. Now on the loading screen, and after a death behind the losing screen.

/** The next frame; a page in the background has none. */
const breathe = () => new Promise<void>((next) => { const timer = setTimeout(done, 120), frame = requestAnimationFrame(done); function done() { clearTimeout(timer); cancelAnimationFrame(frame); next(); } });

/** `early`: nobody plays on this page yet, so whoever comes behind a round's first seconds (Adiță, Bunica) is brought in too.
 *  Throws where there is no WebGL. */
function createLightStage(state: Snapshot, me: Character, early: boolean) {
  const renderer = new WebGLRenderer({ antialias: true, stencil: true }); // stencil: the target outline mask
  useTone(renderer, 'none');
  renderer.setPixelRatio(fullRatio());
  renderer.setSize(innerWidth, innerHeight, false);
  const world = createWorld(false, CHARACTERS, false), camera = createCamera();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.layers.enable(PEOPLE_LAYER);
  const people = createPeopleOutline((who) => world.bodyOf(who));
  let buttons: Parameters<typeof createHand>[0] = () => [];
  const hand = createHand(() => buttons!()), wool = createSweater(), blood = createBlood();
  let gone = false, done = false, theirs = false, late: { adita: Promise<void> } | undefined;
  if (early) world.update(state, me);
  // Its memory was wanted elsewhere while nobody played: play() starts with a new one.
  const lost = (event: Event) => { event.preventDefault(); if (light?.renderer === renderer) dropLight(); };
  renderer.domElement.addEventListener('webglcontextlost', lost);
  /** Somebody who comes late: loaded, compiled and drawn once, a mesh a frame, by an eye that sees nothing else. */
  async function bring(coming: Promise<void>) {
    let on = true;
    const over = () => { on = false; };
    coming.then(over, over);
    const nowhere = new PerspectiveCamera(1, 1, .01, .02);
    nowhere.position.y = 900;
    nowhere.updateMatrixWorld();
    while (on && !gone && !theirs) {
      const guest = world.warm();
      if (guest) { world.scene.add(guest); renderer.render(world.scene, nowhere); guest.removeFromParent(); }
      await breathe();
    }
  }
  const ready = startApartment('phone', renderer, world, document.createElement('div'), undefined, async () => {
    if (gone) return;
    hand.compile(renderer);
    wool.compile(renderer);
    await blood.compile(renderer);
    if (gone) return;
    for (const player of state.players) if (player.character !== me) people.make(player.character);
    await world.prepare(renderer, camera, null);
  }, { bar: false, gone: () => gone }).then((model) => {
    // Its files did not come: the next one asks for them again.
    if (model) done = true; else if (light?.renderer === renderer) dropLight();
    return model;
  });
  /** A round that begins meanwhile brings them in itself. */
  const guests = ready.then(async (model) => {
    if (!model || !early || gone || theirs) return;
    const { transcoder } = apartmentSources('phone')!, adita = world.useAdita(renderer, transcoder, camera);
    late = { adita };
    await bring(adita);
    if (!gone && !theirs) await bring(world.useGranny(renderer, transcoder, camera).catch((error) => console.warn('granny: not on this phone, her chair stays empty', error)));
  });
  guests.catch(() => {});
  return {
    renderer, world, camera, people, hand, wool, blood, /** The flat. */ ready, /** And whoever comes late. */ guests, key: keyOf(state, me),
    get done() { return done; },
    /** Adiță's body, if it was brought in ahead (rejects as world.useAdita does). */
    get adita() { return late?.adita; },
    set buttons(it: NonNullable<Parameters<typeof createHand>[0]>) { buttons = it; },
    /** In its round: that frees the parts itself, and answers for its own graphics. */
    taken() { theirs = true; renderer.domElement.removeEventListener('webglcontextlost', lost); },
    leave() { gone = true; },
    dispose() {
      gone = true;
      this.taken();
      people.dispose(); hand.dispose(); wool.dispose(); blood.dispose(); world.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type LightStage = ReturnType<typeof createLightStage>;
let light: LightStage | undefined;
export function dropLight() { const it = light; light = undefined; it?.dispose(); }
/** On the loading screen, or behind the losing one: the one that is there already, or a new one. Undefined: no graphics here. */
export function buildLight(state: Snapshot, me: Character) {
  if (light && light.key !== keyOf(state, me)) dropLight();
  try { return light ??= createLightStage(state, me, true); } catch (error) { console.warn('graphics: nothing is built ahead', error); return undefined; }
}
/** Is one there for them? */
export const hasLight = (state: Snapshot, me: Character) => light?.key === keyOf(state, me);
/** For the round: what was built ahead, or a new one (a page that comes back into a running round). Throws where there is no WebGL. */
export function takeLight(state: Snapshot, me: Character) {
  if (!hasLight(state, me)) dropLight();
  const it = light ?? createLightStage(state, me, false);
  light = undefined;
  it.taken();
  return it;
}
