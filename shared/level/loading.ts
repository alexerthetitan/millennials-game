// Loads the realistic apartment in the background and swaps it in; the blockout stays playable meanwhile,
// and stays for good if the packed files are missing or fail to load. A thin progress bar shows the download.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { controls } from '../strings.ro.ts';
import { loadApartment, takePreloaded, type ApartmentModel, type Profile, type ThreeRenderer, type TvKit } from './model.ts';
import { apartmentSources } from './sources.ts';
import { DAYLIGHT } from '../world.ts';

/** How long the round's start waits for Sebi's model after the flat is in. */
const SEBI_WAIT_MS = 10000;

interface Attachable {
  attach(model: ApartmentModel, environment?: THREE.Texture): void;
  useSebi?(profile: Profile, renderer: ThreeRenderer, transcoder: string): Promise<void>;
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
  Object.assign(bar.style, { position: 'absolute', left: '50%', bottom: '4%', transform: 'translateX(-50%)',
    width: 'min(60%, 520px)', padding: '6px 10px', borderRadius: '10px', background: '#162435d9', color: '#fff8df',
    font: '600 13px system-ui', zIndex: '20', pointerEvents: 'none' });
  const fill = bar.querySelector('i')!;
  Object.assign(fill.style, { display: 'block', height: '6px', marginTop: '5px', borderRadius: '3px',
    background: '#ffda51', width: '0%', transition: 'width .2s' });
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
    // M-031: Sebi's model before the shaders are compiled, so his are too; a stalled download does not hold the round
    // (the capsule plays on, the model comes in when it arrives).
    await Promise.race([world.useSebi?.(profile, renderer, sources.transcoder),
      new Promise((done) => setTimeout(done, SEBI_WAIT_MS))]);
    if (prepare) {
      try { await prepare(); } catch (error) { console.warn('apartment: prepare failed', error); }
    }
    return model;
  }, (error: unknown) => {
    console.warn('apartment: keeping the blockout', error);
    return undefined;
  }).finally(() => bar.remove());
}
