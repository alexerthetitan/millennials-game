// M-118: the pictures of the story pieces, drawn here (the same on every screen: the numbers come from a fixed seed).
import { stairwell as text } from '../strings.ro.ts';

type Ctx = CanvasRenderingContext2D;
const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

/** A line as a child's hand draws it: never straight, pressed harder here and there. */
function crayon(c: Ctx, next: () => number) {
  const line = (points: readonly (readonly [number, number])[], color: string, wide = 7, wobble = 3) => {
    c.lineCap = c.lineJoin = 'round';
    for (let pass = 0; pass < 3; pass++) {
      c.strokeStyle = color; c.globalAlpha = .55; c.lineWidth = wide * (.6 + next() * .5);
      c.beginPath();
      points.forEach(([x, y], i) => {
        if (!i) { c.moveTo(x + (next() - .5) * wobble, y + (next() - .5) * wobble); return; }
        const [px, py] = points[i - 1], n = Math.max(1, Math.round(Math.hypot(x - px, y - py) / 22));
        for (let k = 1; k <= n; k++) c.lineTo(px + (x - px) * k / n + (next() - .5) * wobble, py + (y - py) * k / n + (next() - .5) * wobble);
      });
      c.stroke();
    }
    c.globalAlpha = 1;
  };
  /** Filled by going to and fro, leaving paper between the strokes. */
  const scribble = (x: number, y: number, w: number, h: number, color: string, step = 9, wide = 8) => {
    const points: [number, number][] = [];
    for (let k = 0; k * step <= h; k++) points.push([x + (k % 2 ? w : 0) + (next() - .5) * 7, y + k * step]);
    line(points, color, wide, 4);
  };
  const ring = (x: number, y: number, rx: number, ry: number, color: string, wide = 7) =>
    line(Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 23 * Math.PI * 2) * rx, y + Math.sin(i / 23 * Math.PI * 2) * ry] as const), color, wide, 3);
  return { line, scribble, ring };
}

export const DRAWING = { w: 640, h: 480 } as const;
/** The room: a window with snow, a radiator that is warm, a child with its toy. */
export function childRoom(c: Ctx) {
  const next = seeded(11), { line, scribble, ring } = crayon(c, next);
  c.fillStyle = '#f1e8d2'; c.fillRect(0, 0, 640, 480);
  for (let i = 0; i < 5000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.25)' : 'rgba(120,90,50,.07)'; c.fillRect(next() * 640, next() * 480, 2, 2); }
  c.fillStyle = 'rgba(120,90,50,.16)'; c.fillRect(318, 0, 3, 480); c.fillRect(0, 239, 640, 2);
  line([[14, 424], [626, 418]], '#7a5a34', 8);
  // The window, night and snow in it.
  scribble(66, 62, 118, 104, '#4a63b8', 8);
  line([[58, 54], [194, 56], [192, 174], [60, 172], [58, 54]], '#7a5a34', 9);
  line([[126, 56], [126, 172]], '#7a5a34', 6); line([[60, 114], [192, 114]], '#7a5a34', 6);
  for (const [x, y] of [[84, 82], [106, 146], [152, 78], [170, 140], [146, 98]] as const) { c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
  // The radiator, and its warmth.
  for (let i = 0; i < 6; i++) line([[336 + i * 24, 316], [336 + i * 24, 400]], '#c8622c', 13);
  line([[324, 316], [470, 314]], '#a8481c', 8); line([[324, 402], [470, 400]], '#a8481c', 8);
  for (const x of [350, 392, 434]) line([[x, 298], [x - 9, 282], [x + 7, 266], [x - 5, 250]], '#e8a02c', 6, 2);
  // The child: a dress, pigtails, a mouth turned down, a pink toy with a horn.
  line([[204, 372], [198, 420]], '#3a3a3a', 6); line([[228, 372], [234, 420]], '#3a3a3a', 6);
  scribble(186, 310, 60, 62, '#d9548f', 8, 9); line([[216, 304], [180, 376], [254, 376], [216, 304]], '#b23370', 6);
  line([[204, 324], [164, 346]], '#3a3a3a', 6); line([[230, 324], [264, 340]], '#3a3a3a', 6);
  c.fillStyle = '#f6d3b4'; c.beginPath(); c.arc(216, 278, 25, 0, 7); c.fill(); ring(216, 278, 26, 26, '#3a3a3a', 5);
  line([[196, 262], [178, 250], [172, 276]], '#7a4a1c', 9); line([[236, 262], [254, 250], [260, 276]], '#7a4a1c', 9); line([[194, 262], [216, 250], [238, 262]], '#7a4a1c', 9);
  for (const x of [207, 225]) { c.fillStyle = '#222'; c.beginPath(); c.arc(x, 275, 3.4, 0, 7); c.fill(); }
  line([[206, 293], [216, 287], [227, 293]], '#b3202a', 4, 1);
  scribble(138, 344, 30, 18, '#ee8fc0', 6, 7); line([[142, 362], [142, 376]], '#ee8fc0', 5); line([[164, 362], [164, 376]], '#ee8fc0', 5); line([[138, 344], [130, 326]], '#e8b92c', 5);
}
/** The man beside the radiator, on a sheet of his own: as high as the room, an empty head. M-109's red lamp may keep him for itself. */
export function tallMan(c: Ctx) {
  const next = seeded(29), { line, scribble, ring } = crayon(c, next), dark = '#1d1a22';
  c.clearRect(0, 0, 640, 480);
  for (const x of [530, 562]) line([[x, 290], [x + (x > 540 ? 6 : -6), 420]], dark, 15);
  scribble(510, 118, 72, 178, dark, 7, 12); scribble(516, 122, 60, 172, dark, 9, 10);
  // Arms down to the knees; one hand on the radiator.
  line([[516, 132], [486, 220], [462, 306]], dark, 13); line([[578, 132], [602, 230], [600, 344]], dark, 13);
  for (const [x, y, k] of [[462, 306, -1], [600, 344, 1]] as const) for (const d of [-9, -3, 3, 9]) line([[x, y], [x + d + k * 3, y + 24]], dark, 4, 2);
  c.fillStyle = '#f7f1e2'; c.beginPath(); c.ellipse(546, 66, 34, 46, 0, 0, 7); c.fill();
  ring(546, 66, 35, 47, dark, 8); ring(546, 66, 37, 48, dark, 6);
}

/** What a sheet of the cabinet holds: old tenants without faces, or this round's players. */
export interface Contract { year: string; faces: number }
export const CONTRACT = { w: 420, h: 594 } as const;
/** Where the photographs are on a sheet, by how many there are. */
export const photoSpots = (n: number) => Array.from({ length: n }, (_, i) => {
  const wide = n > 2 ? 150 : 162, x = n === 1 ? 210 - wide / 2 : 210 + (i % 2 ? 12 : -12 - wide), high = wide * 1.12;
  return { x, y: 92 + Math.floor(i / 2) * (high + 14), w: wide, h: high };
});
function form(c: Ctx, year: string, n: number, next: () => number, old: number) {
  c.fillStyle = `rgb(${244 - old * 22},${236 - old * 30},${214 - old * 42})`; c.fillRect(0, 0, 420, 594);
  for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.14)' : 'rgba(90,60,20,.06)'; c.fillRect(next() * 420, next() * 594, 2, 2); }
  c.strokeStyle = 'rgba(60,40,20,.5)'; c.lineWidth = 2; c.strokeRect(12, 12, 396, 570);
  c.fillStyle = '#2a211a'; c.textAlign = 'center'; c.font = '700 27px Georgia, "Times New Roman", serif'; c.fillText(text.contract, 210, 46);
  c.font = '700 26px Georgia, "Times New Roman", serif'; c.fillText(year, 210, 78);
  const below = 92 + Math.ceil(n / 2) * (n > 2 ? 182 : 196) + 16;
  c.fillStyle = 'rgba(50,40,34,.5)';
  for (let y = below; y < 520; y += 15) { let x = 34; while (x < 372) { const w = Math.min(386 - x, 14 + next() * 46); c.fillRect(x, y, w, 4); x += w + 8; } }
  // Two names nobody can read, and a round stamp.
  c.strokeStyle = '#23336e'; c.lineWidth = 3;
  for (const x of [50, 250]) { c.beginPath(); c.moveTo(x, 554); for (let k = 1; k < 12; k++) c.lineTo(x + k * 9, 554 + (next() - .5) * 26); c.stroke(); }
  c.strokeStyle = 'rgba(70,60,150,.55)'; c.lineWidth = 4; c.beginPath(); c.arc(210, 540, 30, 0, 7); c.stroke(); c.beginPath(); c.arc(210, 540, 20, 0, 7); c.stroke();
}
const clip = (c: Ctx, { x, y, w, h }: ReturnType<typeof photoSpots>[number], draw: () => void) => {
  c.save();
  c.fillStyle = '#f7f3e8'; c.fillRect(x - 6, y - 6, w + 12, h + 12);
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  draw();
  c.restore();
};
/** Somebody who rented the flat before: hair, shoulders, and where the face was, bare paper. */
export function oldContract(c: Ctx, { year, faces }: Contract, seed: number) {
  const next = seeded(seed * 97 + 5);
  form(c, year, faces, next, 1 - seed * .18);
  for (const spot of photoSpots(faces)) clip(c, spot, () => {
    const { x, y, w, h } = spot, cx = x + w / 2, cy = y + h * .42, long = next() > .5;
    c.fillStyle = '#a99a7e'; c.fillRect(x, y, w, h);
    c.fillStyle = '#33291f'; c.beginPath(); c.ellipse(cx, cy - h * .05, w * .27, h * .3, 0, 0, 7); c.fill();
    if (long) c.fillRect(cx - w * .27, cy - h * .05, w * .54, h * .36);
    c.fillStyle = '#5b4a38'; c.beginPath(); c.ellipse(cx, y + h * 1.04, w * .46, h * .32, 0, 0, 7); c.fill();
    c.fillStyle = '#c3ab86'; c.fillRect(cx - w * .08, cy + h * .16, w * .16, h * .16); c.beginPath(); c.ellipse(cx, cy, w * .2, h * .24, 0, 0, 7); c.fill();
    // Scratched with something sharp, again and again, down to the white of the paper.
    c.lineCap = 'round';
    for (let k = 0; k < 90; k++) {
      const a = (k % 3 ? .75 : -.7) + (next() - .5) * .7, r = w * (.14 + next() * .15), px = cx + (next() - .5) * w * .22, py = cy + (next() - .5) * h * .3;
      c.strokeStyle = k % 9 === 4 ? '#2b1c12' : '#fbf6ea'; c.lineWidth = 1.5 + next() * 3;
      c.beginPath(); c.moveTo(px - Math.cos(a) * r, py - Math.sin(a) * r); c.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); c.stroke();
    }
  });
}
/** Yours: new paper, the photographs whole. `faces`: the pictures that have come by now. */
export function newContract(c: Ctx, year: string, faces: readonly (CanvasImageSource | undefined)[]) {
  form(c, year, faces.length, seeded(77), 0);
  photoSpots(faces.length).forEach((spot, i) => clip(c, spot, () => {
    c.fillStyle = '#d9d4c8'; c.fillRect(spot.x, spot.y, spot.w, spot.h);
    // A passport photograph: square pictures, their middle.
    if (faces[i]) c.drawImage(faces[i], spot.x - (spot.h - spot.w) / 2, spot.y, spot.h, spot.h);
  }));
}

export const SMASHED = { w: 340, h: 240 } as const;
/** The thermostat's own face (redroom.ts dialFace), dead: cracked across, the last number still in the glass. */
export function smashedFace(c: Ctx) {
  const next = seeded(41);
  c.fillStyle = '#cfc8ba'; c.fillRect(0, 0, 340, 240);
  c.fillStyle = '#a79f90'; c.fillRect(0, 220, 340, 20);
  c.fillStyle = '#8d9a86'; c.fillRect(30, 30, 190, 104);
  c.fillStyle = '#161c14'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('19°', 125, 86);
  c.fillStyle = '#7b7467'; c.beginPath(); c.arc(272, 80, 38, 0, 7); c.fill();
  c.fillStyle = '#4c463d'; for (let k = 0; k < 4; k++) c.fillRect(40 + k * 44, 160, 28, 28);
  // Struck at its upper right corner: the shell is gone there, cracks run from it over the glass.
  c.fillStyle = '#15110f'; c.beginPath(); c.moveTo(236, 0); c.lineTo(250, 34); c.lineTo(228, 60); c.lineTo(268, 78); c.lineTo(262, 116); c.lineTo(306, 104); c.lineTo(340, 132); c.lineTo(340, 0); c.closePath(); c.fill();
  c.strokeStyle = '#b8742e'; c.lineWidth = 5; c.beginPath(); c.moveTo(276, 20); c.lineTo(312, 62); c.moveTo(300, 14); c.lineTo(290, 74); c.stroke();
  c.lineJoin = 'round';
  for (const [a, far] of [[2.5, 240], [2.85, 270], [3.15, 200], [2.2, 210], [1.8, 150]] as const) {
    let x = 242, y = 52;
    const points: [number, number][] = [[x, y]];
    for (let d = 0; d < far; d += 26) { const b = a + (next() - .5) * .9; x += Math.cos(b) * 26; y += Math.sin(b) * 26; points.push([x, y]); }
    for (const [color, wide, off] of [['rgba(255,255,255,.55)', 2, 2], ['#1a1613', 3.4, 0]] as const) {
      c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); points.forEach(([px, py], i) => { if (i) c.lineTo(px + off, py + off); else c.moveTo(px + off, py + off); }); c.stroke();
    }
  }
}
/** The wall round it: the pale patch where it hung with its two holes, and beside it what the hammer knocked off. */
export function struckWall(c: Ctx) {
  const next = seeded(53);
  c.clearRect(0, 0, 512, 384);
  c.fillStyle = 'rgba(30,22,16,.35)'; c.fillRect(66, 92, 176, 132);
  c.fillStyle = '#b9ae99'; c.fillRect(74, 100, 160, 116);
  for (const x of [104, 204]) { c.fillStyle = '#17110d'; c.beginPath(); c.arc(x, 120, 7, 0, 7); c.fill(); }
  /** Plaster knocked off in a ragged patch, the brick-grey under it, a shallow hollow; two or three hairline cracks from its edge
   *  (dark holes with cracks all round them looked like spiders). */
  const ragged = (x: number, y: number, r: number, fill: string) => {
    c.fillStyle = fill; c.beginPath();
    for (let i = 0; i < 17; i++) { const a = i / 17 * Math.PI * 2, d = r * (.72 + next() * .5); if (i) c.lineTo(x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d); else c.moveTo(x + d, y); }
    c.closePath(); c.fill();
  };
  const blow = (x: number, y: number, r: number, cracks: readonly number[]) => {
    for (const a of cracks) {
      let px = x + Math.cos(a) * r * .9, py = y + Math.sin(a) * r * .8;
      for (let k = 0; k < 5; k++) {
        c.strokeStyle = 'rgba(52,42,35,.8)'; c.lineWidth = 2.2 - k * .4; c.beginPath(); c.moveTo(px, py);
        const b = a + (next() - .5) * 1.5; px += Math.cos(b) * r * .32; py += Math.sin(b) * r * .32; c.lineTo(px, py); c.stroke();
      }
    }
    ragged(x + 2, y + 3, r * 1.12, 'rgba(38,30,25,.75)');
    ragged(x, y, r * 1.06, '#b3a896');
    ragged(x + 1, y + 1, r * .78, '#857a6c');
    for (let k = 0; k < 14; k++) { c.fillStyle = 'rgba(56,47,40,.11)'; c.beginPath(); c.arc(x - k * r * .008, y - k * r * .01, r * (.56 - k * .03), 0, 7); c.fill(); }
  };
  blow(352, 128, 58, [-.7, .5]); blow(292, 268, 40, [1.1, 2.7]); blow(424, 262, 26, [.3]);
}
