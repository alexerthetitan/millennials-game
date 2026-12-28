// M-169: what one sees in the open fridge while the chase plays: a lit box with shelves and food, painted (from the side the bare light read as a window).
import * as THREE from 'three';

export function paintInside(): THREE.Texture {
  const W = 256, H = 420, canvas = document.createElement('canvas'), c = canvas.getContext('2d')!; canvas.width = W; canvas.height = H;
  const box = (x: number, y: number, w: number, h: number, fill: string, r = 3) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  box(0, 0, W, H, '#4c5559', 0);
  // The back wall, lit from the top, and the sides darker round it.
  const back = c.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#a9b3b3'); back.addColorStop(.5, '#7d888a'); back.addColorStop(1, '#596366'); c.fillStyle = back; c.fillRect(24, 16, W - 48, H - 32);
  box(W / 2 - 22, 18, 44, 10, '#e9ecdf');
  // What stands on a shelf, with its shadow; the shelf's edge before it.
  const shelf = (y: number, things: [x: number, w: number, h: number, colour: string, lid?: string][]) => {
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(10, y + 6, W - 20, 26);
    for (const [x, w, h, colour, lid] of things) { box(x + 5, y - h + 3, w, h, 'rgba(0,0,0,.3)'); box(x, y - h, w, h, colour, 5); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 3, y - h + 5, 3, h - 10); if (lid) box(x + w * .2, y - h - 7, w * .6, 9, lid, 2); }
    box(8, y, W - 16, 7, '#c3cccb', 1);
  };
  shelf(112, [[28, 24, 62, '#d8d6cb', '#5b6878'], [60, 34, 34, '#74504a', '#c9c4b4'], [104, 60, 26, '#b9a56f'], [176, 22, 58, '#4d5748', '#8f8662'], [204, 22, 58, '#4d5748', '#8f8662']]);
  shelf(212, [[30, 74, 40, '#a9a294'], [114, 40, 48, '#877353', '#6f4a44'], [164, 58, 30, '#7c8f96']]);
  shelf(306, [[36, 44, 40, '#8a5a3a', '#d2ccbd'], [92, 80, 24, '#b8b2a4'], [184, 36, 52, '#7d5a50', '#d9d4c6']]);
  box(22, 326, W - 44, 72, '#8b9898', 6); box(30, 334, W - 60, 56, '#666d66', 5); box(W / 2 - 26, 338, 52, 7, '#d0d6d4');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture;
}
