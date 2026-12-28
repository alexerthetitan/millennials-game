// M-065. The MIT study was baked offline. Keep the same sprite, wick and candle light.
import * as THREE from 'three';

export const enabled = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('fx') !== 'none';

const urls = {
  phone: new URL('./textures/flame-phone.webp', import.meta.url).href,
  tv: new URL('./textures/flame.webp', import.meta.url).href,
};

export async function flameMap(profile: keyof typeof urls) {
  if (!enabled()) return;
  try {
    const map = await new THREE.TextureLoader().loadAsync(urls[profile]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    map.repeat.set(1 / 8, 1 / 4);
    return map;
  } catch (error) {
    console.warn('Using the painted candle', error);
  }
}

export function dressFlame(flame: THREE.Sprite) {
  const map = flame.material.map!;
  flame.center.set(.5, .085);
  flame.scale.set(.046 * 1.12, .046 * 1.68, 1);
  const soft = document.createElement('canvas');
  soft.width = soft.height = 128;
  const c = soft.getContext('2d')!, gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 16; i++) {
    const k = (1 - i / 16) ** 2.6;
    gradient.addColorStop(i / 16, `rgb(${70 * k},${29 * k},${8 * k})`);
  }
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  const glow = new THREE.CanvasTexture(soft);
  const halo = new THREE.Sprite(flame.material.clone());
  halo.material.map = glow;
  halo.scale.setScalar(.22);
  return {
    halo, glow,
    wick(level: number) {
      flame.position.y -= .012;
      halo.position.copy(flame.position).y += .02;
      flame.scale.y = .046 * 1.68 * (.62 + .38 * level);
      flame.material.color.setScalar(.8 + .25 * level);
      halo.material.color.setScalar(level * level);
    },
    frame(t: number) {
      const n = Math.floor(t * 17) % 32;
      map.offset.set(n % 8 / 8, 1 - (Math.floor(n / 8) + 1) / 4);
    },
    dispose() { glow.dispose(); halo.material.dispose(); },
  };
}
