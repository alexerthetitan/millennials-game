import * as THREE from 'three';
import { enabled } from './flame.ts';
import type { RoomId } from '../level/apartment.ts';
import type { FxMaterial } from './nodes.ts';

/** The baked data pictures: colour on the left half, the fourth channel on the right. One RGBA texture that tiles. */
async function packed(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), n = image.height;
  const c = new OffscreenCanvas(n * 2, n).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0);
  const rgb = c.getImageData(0, 0, n, n).data, a = c.getImageData(n, 0, n, n).data, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const from = ((n - 1 - y) * n + x) * 4;
    const to = (y * n + x) * 4;
    data[to] = rgb[from];
    data[to + 1] = rgb[from + 1];
    data[to + 2] = rgb[from + 2];
    data[to + 3] = a[from];
  }
  image.close();
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 2;
  map.needsUpdate = true;
  return map;
}

export interface Fx {
  material?: FxMaterial;
  phone: boolean;
  water: THREE.Texture;
  frost: THREE.Texture;
  probe(room: RoomId): THREE.Texture | undefined;
  dispose(): void;
}

/** Part of loadApartment, including the phone's preload. A missing study keeps the original visuals. */
export async function loadFx(profile: 'phone' | 'tv', material: FxMaterial | undefined, probe: Fx['probe']): Promise<Fx | undefined> {
  if (!enabled()) return;
  const phone = profile === 'phone';
  const [water, frost] = await Promise.allSettled([
    packed(phone ? new URL('./textures/water-phone.webp', import.meta.url).href : new URL('./textures/water.webp', import.meta.url).href),
    packed(phone ? new URL('./textures/frost-phone.webp', import.meta.url).href : new URL('./textures/frost.webp', import.meta.url).href),
  ]);
  if (water.status === 'rejected' || frost.status === 'rejected') {
    for (const result of [water, frost]) {
      if (result.status === 'fulfilled') result.value.dispose();
      else console.warn('Using the original water and ice', result.reason);
    }
    return;
  }
  water.value.userData.credits = [
    new URL('./textures/NOTICES.md?no-inline', import.meta.url).href,
    new URL('./textures/LICENSE-glsl-studies.txt?no-inline', import.meta.url).href,
  ];
  return {
    material, phone, water: water.value, frost: frost.value, probe,
    dispose() { water.value.dispose(); frost.value.dispose(); },
  };
}
