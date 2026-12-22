// Loads the realistic apartment in the background and swaps it in; the blockout stays playable meanwhile,
// and stays for good if the packed files are missing or fail to load. A thin progress bar shows the download.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { controls } from '../strings.ro.ts';
import { loadApartment, takePreloaded, type ApartmentModel, type Profile, type ThreeRenderer, type TvKit } from './model.ts';
import { apartmentSources } from './sources.ts';
import { DAYLIGHT } from '../world.ts';

/** How long the round's start waits for Sebi's and the players' models after the flat is in. */
const MODELS_WAIT_MS = 10000;

interface Attachable {
  attach(model: ApartmentModel, environment?: THREE.Texture): void;
  useSebi?(profile: Profile, renderer: ThreeRenderer, transcoder: string): Promise<void>;
  usePlayers?(profile: Profile, renderer: ThreeRenderer, transcoder: string): Promise<void>;
  useClothes?(profile: Profile): Promise<void>;
}

/** `prepare`: run once the model is attached, before the loading bar goes (the TV compiles its shaders and draws
 *  its first full frame there, so the freeze is behind the bar, not in the round). `bar: false` (phones, M-030
 *  step 11): no bar over the round's HUD; the loading screen showed the progress, and loaded the flat ahead. */
export function startApartment(profile: Profile, renderer: ThreeRenderer, world: Attachable, host: HTMLElement,
  kit?: TvKit, prepare?: () => Promise<void>, { bar: showBar = true } = {}) {
  const sources = apartmentSources(profile);
  if (!sources) return Promise.resolve(undefined);
  const preloaded = takePreloaded(sources);
  const bar = document.createElement('div');
  bar.className = 'apartment-loading';
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', controls.loadingApartment);
  bar.innerHTML = `<span>${controls.loadingApartment}</span><i></i>`;
  const fill = bar.querySelector('i')!;
  if (showBar && !preloaded) host.append(bar);
  const progress = (done: number) => {
    fill.style.width = `${Math.round(done * 100)}%`;
    bar.setAttribute('aria-valuenow', String(Math.round(done * 100)));
  };
  const load = () => loadApartment(profile, sources, renderer, progress, kit);
  return (preloaded ? preloaded.catch(load) : load()).then(async (model) => {
    let environment: THREE.Texture | undefined;
    if (profile === 'tv') {
      if (kit) environment = kit.environment(renderer);
      else {
        const pmrem = new THREE.PMREMGenerator(renderer as THREE.WebGLRenderer);
        environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
        pmrem.dispose();
      }
    }
    // M-021: per-room reflections from the baked rooms themselves (phones: glossy surfaces only, step 6).
    model.useProbes(renderer, environment, new THREE.Color(DAYLIGHT));
    world.attach(model, environment);
    // M-031, M-038: Sebi's model, the players' and his clothes (M-059) before the shaders are compiled, so theirs are too; a stalled
    // download does not hold the round (the capsules play on, a model comes in when it arrives).
    await Promise.race([Promise.all([world.useSebi?.(profile, renderer, sources.transcoder),
      world.usePlayers?.(profile, renderer, sources.transcoder), world.useClothes?.(profile)]), new Promise((done) => setTimeout(done, MODELS_WAIT_MS))]);
    if (prepare) {
      try { await prepare(); } catch (error) { console.warn('apartment: prepare failed', error); }
    }
    return model;
  }, (error: unknown) => {
    console.warn('apartment: keeping the blockout', error);
    return undefined;
  }).finally(() => bar.remove());
}
