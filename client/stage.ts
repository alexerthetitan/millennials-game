import { CHARACTERS } from '../shared/constants.ts';
// M-062: the flat of a laptop's WebGPU round, built and compiled on the loading screen. Its shaders take from ten seconds up
// the first time, and in the round the player would stand there blind for as long. play.ts takes the finished one; a laptop
// that comes back into a running round builds it there, behind a loading bar.
import { PerspectiveCamera } from 'three';
import type { Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import type { Eyes } from '../shared/gpu/eyes.ts';
import { startApartment } from '../shared/level/loading.ts';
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
