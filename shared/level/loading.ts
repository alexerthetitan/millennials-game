// Loads the realistic apartment in the background and swaps it in; the blockout stays playable meanwhile,
// and stays for good if the packed files are missing or fail to load. A thin progress bar shows the download.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { controls } from '../strings.ro.ts';
import { loadApartment, type ApartmentModel, type Profile } from './model.ts';
import { apartmentSources } from './sources.ts';
import { DAYLIGHT } from '../world.ts';

interface Attachable { attach(model: ApartmentModel, environment?: THREE.Texture): void }

export function startApartment(profile: Profile, renderer: THREE.WebGLRenderer, world: Attachable, host: HTMLElement) {
  const sources = apartmentSources(profile);
  if (!sources) return Promise.resolve(undefined);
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
  host.append(bar);
  return loadApartment(profile, sources, renderer, (done) => {
    fill.style.width = `${Math.round(done * 100)}%`;
    bar.setAttribute('aria-valuenow', String(Math.round(done * 100)));
  }).then((model) => {
    let environment: THREE.Texture | undefined;
    if (profile === 'tv') {
      const pmrem = new THREE.PMREMGenerator(renderer);
      environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
      pmrem.dispose();
      model.useProbes(renderer, environment, new THREE.Color(DAYLIGHT));  // M-021: per-room reflections from the baked rooms themselves
    }
    world.attach(model, environment);
    return model;
  }, (error: unknown) => {
    console.warn('apartment: keeping the blockout', error);
    return undefined;
  }).finally(() => bar.remove());
}
