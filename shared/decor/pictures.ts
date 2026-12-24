// M-050: the pictures of the stair floors: files (the TV's, the phone's), the blood and grime atlases, a few cloths drawn here.
import { canvas } from '../redroom.ts';

export type Files = readonly [tv: string, phone: string];
/** `wide` and `high` in metres (a wallpaper: one tile); `plain`: what stands in for it until it has loaded. */
/** `data`: numbers, not colours. */
export interface Picture { files: Files; plain: string; wide: number; high: number; data?: boolean }

export const PICTURE = {
  persian: { files: [new URL('../stairwell/persian_rug.webp', import.meta.url).href, new URL('../stairwell/persian_rug_phone.webp', import.meta.url).href], plain: '#7a2a26', wide: 2.8, high: 1.89 },
  serai: { files: [new URL('../stairwell/rapirea_din_serai.webp', import.meta.url).href, new URL('../stairwell/rapirea_din_serai_phone.webp', import.meta.url).href], plain: '#5a3a30', wide: 1.65, high: 1.108 },
  // After Gerard van Honthorst, Adoration of the Shepherds, 1622 (public domain).
  nativity: { files: [new URL('../stairwell/nativity_rug.webp', import.meta.url).href, new URL('../stairwell/nativity_rug_phone.webp', import.meta.url).href], plain: '#5a2a20', wide: 1.5, high: 1.015 },
  doily: { files: [new URL('../stairwell/doily.webp', import.meta.url).href, new URL('../stairwell/doily_phone.webp', import.meta.url).href], plain: '#e9e0cc', wide: 1, high: 1 },
  poster: { files: [new URL('../stairwell/unicorn_poster.webp', import.meta.url).href, new URL('../stairwell/unicorn_poster_phone.webp', import.meta.url).href], plain: '#f0b8dc', wide: .62, high: .82 },
  roses: { files: [new URL('../stairwell/wallpaper_bunica.webp', import.meta.url).href, new URL('../stairwell/wallpaper_bunica_phone.webp', import.meta.url).href], plain: '#e8d9b4', wide: .75, high: .75 },
  unicorns: { files: [new URL('../stairwell/wallpaper_unicorn.webp', import.meta.url).href, new URL('../stairwell/wallpaper_unicorn_phone.webp', import.meta.url).href], plain: '#f0c8d0', wide: 1, high: .85 },
  fur: { files: [new URL('../stairwell/rug_fur.webp', import.meta.url).href, new URL('../stairwell/rug_fur_phone.webp', import.meta.url).href], plain: '#c8c8c8', wide: .7, high: .7 },
  peeling: { files: [new URL('../stairwell/peeling_wall.webp', import.meta.url).href, new URL('../stairwell/peeling_wall_phone.webp', import.meta.url).href], plain: '#8a7f80', wide: 1.5, high: 1.5 },
  bandage: { files: [new URL('../stairwell/bandage.webp', import.meta.url).href, new URL('../stairwell/bandage_phone.webp', import.meta.url).href], plain: '#7a4a3a', wide: 1, high: 1 },
  smiley: { files: [new URL('../redroom/smiley_scroll_2.jpg', import.meta.url).href, new URL('../redroom/smiley_scroll_2_phone.jpg', import.meta.url).href], plain: '#d8cbb0', wide: .5, high: .9 },
  bunica1: { files: [new URL('../stairwell/bunica_photo_1.jpg', import.meta.url).href, new URL('../stairwell/bunica_photo_1_phone.jpg', import.meta.url).href], plain: '#c9a878', wide: 1, high: 1 },
  bunica2: { files: [new URL('../stairwell/bunica_photo_2.jpg', import.meta.url).href, new URL('../stairwell/bunica_photo_2_phone.jpg', import.meta.url).href], plain: '#c9a878', wide: 1, high: 1 },
  bunica3: { files: [new URL('../stairwell/bunica_photo_3.jpg', import.meta.url).href, new URL('../stairwell/bunica_photo_3_phone.jpg', import.meta.url).href], plain: '#c9a878', wide: 1, high: 1 },
  bunica4: { files: [new URL('../stairwell/bunica_photo_4.jpg', import.meta.url).href, new URL('../stairwell/bunica_photo_4_phone.jpg', import.meta.url).href], plain: '#a8a49c', wide: 1, high: 1 },
  bunica5: { files: [new URL('../stairwell/bunica_photo_5.jpg', import.meta.url).href, new URL('../stairwell/bunica_photo_5_phone.jpg', import.meta.url).href], plain: '#c9a878', wide: 1, high: 1 },
  blood: { files: [new URL('../stairwell/blood_atlas.webp', import.meta.url).href, new URL('../stairwell/blood_atlas_phone.webp', import.meta.url).href], plain: 'transparent', wide: 1, high: 1 },
  // M-033: how wet the blood is. The phone's one picture has bumps in red and green and roughness in blue; the TV has two.
  bumps: { files: [new URL('../stairwell/blood_bumps.webp', import.meta.url).href, new URL('../stairwell/blood_wet_phone.webp', import.meta.url).href], plain: '#8080c0', wide: 1, high: 1, data: true },
  rough: { files: [new URL('../stairwell/blood_rough.webp', import.meta.url).href, ''], plain: '#808080', wide: 1, high: 1, data: true },
  // The gore set's one atlas (tools/blender/gore_set.py), the same three ways.
  gore: { files: [new URL('../stairwell/gore.webp', import.meta.url).href, new URL('../stairwell/gore_phone.webp', import.meta.url).href], plain: '#2a0806', wide: 1, high: 1 },
  goreBumps: { files: [new URL('../stairwell/gore_bumps.webp', import.meta.url).href, new URL('../stairwell/gore_wet_phone.webp', import.meta.url).href], plain: '#8080c0', wide: 1, high: 1, data: true },
  goreRough: { files: [new URL('../stairwell/gore_rough.webp', import.meta.url).href, ''], plain: '#808080', wide: 1, high: 1, data: true },
  // M-087, the Proprietara's things: cloth, lace, woods and the television's panel; the glass of her fish (tools/parlour).
  parlour: { files: [new URL('../stairwell/parlour.webp', import.meta.url).href, new URL('../stairwell/parlour_phone.webp', import.meta.url).href], plain: '#6b4327', wide: 1, high: 1 },
  fish: { files: [new URL('../stairwell/glass_fish.webp', import.meta.url).href, new URL('../stairwell/glass_fish_phone.webp', import.meta.url).href], plain: '#7f86b8', wide: 1, high: 1 },
  grime: { files: [new URL('../stairwell/grime_atlas.webp', import.meta.url).href, new URL('../stairwell/grime_atlas_phone.webp', import.meta.url).href], plain: 'transparent', wide: 1, high: 1 },
} as const satisfies Record<string, Picture>;
export type PictureId = keyof typeof PICTURE;

/** One stain of an atlas: its part of the picture (left, bottom, right, top) and its true size in metres. */
export interface Stain { atlas: 'blood' | 'grime'; part: readonly [number, number, number, number]; wide: number; high: number }
const stain = (atlas: Stain['atlas'], wide: number, high: number, ...part: [number, number, number, number]): Stain => ({ atlas, part, wide, high });
/** Blood and grime by the names in the texture pack (its whole list: M-033 paints with them too). */
export const STAINS = {
  blood_pool_1: stain('blood', .75, .683, .63086, .75, .89697, .99219), blood_pool_2: stain('blood', .6, .405, .2959, .22363, .53906, .3877),
  blood_splatter_1: stain('blood', .9, .896, .00781, .39551, .24658, .6333), blood_splatter_2: stain('blood', .9, .818, .72412, .41943, .95947, .6333),
  blood_splatter_3: stain('blood', .657, .7, .25439, .40234, .47119, .6333), blood_splatter_4: stain('blood', .8, .764, .479, .40674, .71631, .6333),
  blood_drag_1: stain('blood', 1.5, .449, .00781, .02881, .50586, .17773), blood_drag_2: stain('blood', 1, .244, .51367, .06299, .98438, .17773),
  blood_hand_1: stain('blood', .16, .19, .00781, .18555, .17822, .3877), blood_hand_2: stain('blood', .13, .19, .45312, .74463, .62305, .99219), blood_hand_3: stain('blood', .084, .14, .18604, .21777, .28809, .3877),
  blood_drip_1: stain('blood', .711, .8, .16211, .67334, .44531, .99219), blood_drip_2: stain('blood', .146, .35, .00781, .64111, .1543, .99219),
  soaked_1: stain('grime', .188, .25, .31445, .70166, .5332, .99219), soaked_2: stain('grime', .242, .28, .54102, .70166, .79248, .99219),
  soaked_3: stain('grime', .25, .245, .00781, .69922, .30664, .99219), soaked_4: stain('grime', .287, .3, .00781, .18848, .20605, .39551),
  mould_1: stain('grime', .668, .7, .74512, .43408, .99072, .69141), mould_corner: stain('grime', .769, .8, .23877, .4043, .51465, .69141),
  mould_band: stain('grime', 1.2, .645, .42627, .23193, .73047, .39551), mould_spots: stain('grime', .6, .581, .21387, .19727, .41846, .39551),
  rust_run: stain('grime', .349, .45, .00781, .40332, .23096, .69141), leak_ring: stain('grime', .9, .619, .73828, .23926, .96533, .39551),
  dirt_run: stain('grime', .492, .6, .52246, .4292, .7373, .69141), dirt_edge: stain('grime', 1.4, .585, .00781, .04639, .3291, .18066),
} as const;
export type StainId = keyof typeof STAINS;

// ── Cloths, drawn (the same on every screen: the numbers come from a fixed seed) ─────────────────────────────────────
const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** Granny squares: a crocheted throw. */
export const throwCloth = () => canvas(512, 512, (c) => {
  const wool = ['#b3463c', '#d9a441', '#4f7a5b', '#3f6187', '#e7dcc3'], next = seeded(5);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let ring = 0; ring < 4; ring++) {
    const s = 128 - ring * 30;
    c.fillStyle = ring ? wool[(x * 3 + y * 5 + ring * 2) % 5] : '#2a211d';
    c.fillRect(x * 128 + (128 - s) / 2, y * 128 + (128 - s) / 2, s, s);
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.16)'; c.fillRect(next() * 512, next() * 512, 3, 1.5); }
});
/** Checked oilcloth. */
export const oilcloth = () => canvas(256, 256, (c) => {
  c.fillStyle = '#efe6cf'; c.fillRect(0, 0, 256, 256);
  c.fillStyle = 'rgba(178,58,48,.55)';
  for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 32, 256); c.fillRect(0, i * 64, 256, 32); }
});
/** A crocheted lid cover. */
export const crochet = () => canvas(256, 256, (c) => {
  c.fillStyle = '#c8923a'; c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    c.fillStyle = (x + y) % 2 ? 'rgba(90,50,10,.4)' : 'rgba(255,235,180,.25)';
    c.beginPath(); c.ellipse(x * 8 + 4, y * 8 + 4, 3, 4, .5, 0, 7); c.fill();
  }
});
/** The brown plush of every sofa of the eighties. */
export const plushCloth = () => canvas(256, 256, (c) => {
  c.fillStyle = '#6d4a2c'; c.fillRect(0, 0, 256, 256);
  const drop = (color: string, x: number, y: number, w: number, h: number, turn: number) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, w, h, turn, 0, 7); c.fill(); };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const px = x * 32 + y % 2 * 16, py = y * 32;
    drop('#8d5f34', px + 8, py + 16, 7.5, 11, .5); drop('#a9773f', px + 10, py + 15, 3.5, 6.5, .5); drop('#4f3420', px + 21, py + 7, 3, 6, -.6);
  }
  const next = seeded(9);
  for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(255,230,190,.09)' : 'rgba(0,0,0,.13)'; c.fillRect(next() * 256, next() * 256, 1, 2); }
});
/** The digits round a dial, 0 at the bottom, upright when it faces you. */
export const dialNumbers = () => canvas(48, 480, (c) => {
  c.fillStyle = '#e6e7e8'; c.fillRect(0, 0, 48, 480);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 40px Arial, sans-serif';
  for (let i = 0; i < 10; i++) { c.fillStyle = '#111'; c.fillText(String(i), 24, 480 - i * 48 - 22); c.fillStyle = '#8f9396'; c.fillRect(0, i * 48 - 1, 48, 3); }
});
