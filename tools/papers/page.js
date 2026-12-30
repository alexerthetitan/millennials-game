// M-195: the wax crayons, and the ten drawings. Runs in the page draw.mjs opens; every drawing is 1000 × 750.
const W = 1000, H = 750, NS = 'http://www.w3.org/2000/svg';
const C = { black: '#26232b', grey: '#77757f', pale: '#b9b4b0', brown: '#7a4a2a', red: '#d2232c', orange: '#ee7a22', yellow: '#f4bd14', green: '#3d9444', blue: '#2560c4', sky: '#62a9e0', pink: '#e8679b', skin: '#eeae83', purple: '#7a479f' };
let c, seed = 1, grain, M = [1, 0, 0];
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** The tooth of the paper: wax catches on it, so every stroke has the same holes in the same place. */
function tooth() {
  const n = new Float32Array(W * H);
  for (let i = 0; i < n.length; i++) n[i] = random();
  const out = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; out[i] = (n[i] * 2 + n[i - 1] + n[i + 1] + n[i - W] + n[i + W]) / 6; }
  return out;
}
/** Everything drawn in `draw` moved to (x, y) and scaled. */
function at(x, y, s, draw) { const was = M; M = [was[0] * s, was[1] + x * was[0], was[2] + y * was[0]]; draw(); M = was; }
const put = (x, y) => [x * M[0] + M[1], y * M[0] + M[2]];
function dab(x, y, w, press) {
  for (let k = Math.ceil(w * 1.15); k--;) {
    const a = random() * 6.283, r = Math.sqrt(random()) * w / 2, px = x + Math.cos(a) * r | 0, py = y + Math.sin(a) * r | 0;
    if (px < 0 || py < 0 || px >= W || py >= H || grain[py * W + px] > press) continue;
    c.fillRect(px, py, 1.7, 1.7);
  }
}
/** A line of crayon along an SVG path; the hand trembles a little. */
function S(d, colour = 'black', w = 9, press = .62) {
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d);
  const long = p.getTotalLength(), f = random() * 9, g = random() * 9;
  c.fillStyle = C[colour] ?? colour; c.globalAlpha = .62;
  let before;
  for (let l = 0; l <= long; l += 1.1 / M[0]) {
    const q = p.getPointAtLength(l), [x, y] = put(q.x, q.y);
    const k = l * M[0], dx = Math.sin(k / 31 + f) * 1.7 + Math.sin(k / 11 + g) * .7, dy = Math.cos(k / 27 + g) * 1.7 + Math.sin(k / 13 + f) * .7;
    before = [x + dx, y + dy];
    dab(...before, w * (1 + .13 * Math.sin(k / 43 + g)), press + .05 * Math.sin(k / 57 + f));
  }
  c.globalAlpha = 1;
}
/** Coloured in, to and fro, not quite to the edge and here and there over it. */
function F(d, colour, { angle = -.7, w = 13, gap = 8.5, press = .54, back = true } = {}) {
  const p = new Path2D(d), test = document.createElement('canvas').getContext('2d'), box = document.createElementNS(NS, 'path');
  box.setAttribute('d', d);
  let a = Infinity, b = Infinity, e = -Infinity, f = -Infinity;
  const long = box.getTotalLength();
  for (let l = 0; l <= long; l += 4) { const q = box.getPointAtLength(l); a = Math.min(a, q.x); b = Math.min(b, q.y); e = Math.max(e, q.x); f = Math.max(f, q.y); }
  const mx = (a + e) / 2, my = (b + f) / 2, r = Math.hypot(e - a, f - b) / 2 + 5, ux = Math.cos(angle), uy = Math.sin(angle), step = 1.5 / M[0];
  c.fillStyle = C[colour] ?? colour; c.globalAlpha = .55;
  for (let o = -r; o <= r; o += gap / M[0] * (.8 + random() * .4)) {
    const bend = (random() - .5) * 7, over = random() * 5;
    for (let l = -r; l <= r; l += step) {
      const n = o + Math.sin(l / r * 1.5) * bend / M[0], x = mx + ux * l - uy * n, y = my + uy * l + ux * n;
      if (!test.isPointInPath(p, x, y) && !test.isPointInPath(p, x - ux * over / M[0], y - uy * over / M[0])) continue;
      dab(...put(x, y), w, press);
    }
  }
  c.globalAlpha = 1;
  if (back) F(d, colour, { angle: angle + .5, w, gap: gap * 1.9, press: press - .06, back: false });
}
const O = (x, y, r, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 1 ${2 * r} 0a${r} ${q} 0 1 1 ${-2 * r} 0`;
const R = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const dot = (x, y, r = 5, colour = 'black') => { c.fillStyle = C[colour]; c.globalAlpha = .8; for (let i = 0; i < 6; i++) dab(...put(x, y), r * 2 * M[0], .85); c.globalAlpha = 1; };

// ── What comes back in them ──
/** The child who drew them: pigtails and a red dress. `arms`: two paths from her shoulders. `mood`: 1 glad, 0 flat, -1 afraid. */
function girl({ arms = ['M-20 78L-62 112', 'M20 78L62 112'], mood = 1, look = 0, legs = 'M-14 150L-18 200h-16M14 150L18 200h16' } = {}) {
  S(legs, 'black', 8);
  F('M0 58L-46 152H46Z', 'red'); S('M0 56L-47 153H47Z', 'red', 8);
  for (const a of arms) S(a, 'skin', 11, .75);
  F(O(0, 20, 34), 'skin', { press: .5 }); S(O(0, 20, 35), 'brown', 6);
  S('M-34 8C-20-26 20-26 34 8', 'brown', 14, .75); S('M-36 6C-62-6-66 26-58 46', 'brown', 13, .72); S('M36 6C62-6 66 26 58 46', 'brown', 13, .72);
  dot(-12 + look * 6, 16, 4.5); dot(12 + look * 6, 16, 4.5);
  S(mood > 0 ? 'M-14 32Q0 48 14 32' : mood < 0 ? O(0, 38, 7, 8) : 'M-11 36H11', mood < 0 ? 'black' : 'red', 6, .75);
}
/** Her grandmother in the green armchair. */
function gran({ laugh = false } = {}) {
  F('M-120 40C-130-90 130-90 120 40V190H-120Z', 'green', { gap: 11 }); S('M-120 190V40C-130-92 130-92 120 40V190Z', 'green', 9);
  F('M-62 70C-40 40 40 40 62 70L78 190H-78Z', 'purple'); S('M-62 72C-40 40 40 40 62 72L78 192H-78Z', 'purple', 8);
  S('M-150 190V104C-150 78-100 78-100 104V190ZM150 190V104C150 78 100 78 100 104V190Z', 'green', 9); F('M-150 190V104C-150 78-100 78-100 104V190Z', 'green'); F('M150 190V104C150 78 100 78 100 104V190Z', 'green');
  F(O(0, -6, 50, 47), 'skin', { press: .5 }); S(O(0, -6, 51, 48), 'brown', 6);
  F('M-54-10C-60-74 60-74 54-10C30-44-30-44-54-10Z', 'grey'); S(O(0, -72, 23, 20), 'grey', 11); S('M-54-8C-60-72 60-72 54-8', 'grey', 9);
  if (laugh) {
    S('M-32-10Q-20-26-8-10M8-10Q20-26 32-10', 'black', 7, .8);
    F('M-28 6H28Q22 40 0 40Q-22 40-28 6Z', 'red', { press: .7 }); S('M-28 6H28Q22 40 0 40Q-22 40-28 6Z', 'black', 6, .7);
    S('M-44 4l-9 16M44 4l9 16', 'sky', 8, .75);
  } else {
    S(O(-19, -6, 17) + O(19, -6, 17) + 'M-2-6h4', 'black', 7, .8); dot(-10, -4, 6.5); dot(28, -4, 6.5);
    S('M-34-32L-6-24M34-32L6-24', 'black', 7, .8); S('M-14 26H16', 'black', 7, .8);
  }
}
/** Her television. `turn`: how the aerial stands (-1 to 1). */
function set({ clear = true, half = false, turn = 0 } = {}) {
  S('M-70 88L-84 132M70 88L84 132', 'brown', 11);
  F(R(-112, -72, 224, 160), 'brown', { gap: 10 }); S(R(-112, -72, 224, 160), 'brown', 10, .75);
  c.globalAlpha = 1; c.fillStyle = '#efe8d8'; { const [x, y] = put(-94, -56); c.fillRect(x, y, 146 * M[0], 126 * M[0]); }
  if (clear || half) {
    F(R(-92, 32, 142, 36), 'green', { angle: .1 }); F(R(-92, -54, 142, 84), 'sky', { press: .36, back: false, angle: 0 });
    F(O(-22, -10, 21), 'yellow', { press: .8 }); S('M-22-42v-8M-52-10h-10M8-10h10M-44-32l-7-7M0-32l7-7M-44 12l-7 7M0 12l7 7', 'yellow', 7, .8);
    S('M26 44V16', 'green', 6); S(O(26, 8, 9), 'red', 8, .75);
  }
  if (!clear) for (let i = 0; i < (half ? 9 : 26); i++) { const y = -52 + random() * 118, x = -90 + random() * 30; S(`M${x} ${y}l14 -9l12 13l15 -15l13 14l14 -10l12 12l${half ? 6 : 16} -9`, i % 3 ? 'grey' : 'black', 5, .56); }
  S(R(-94, -56, 146, 126), 'black', 8);
  S(O(82, -26, 12), 'black', 6); S(O(82, 14, 12), 'black', 6); S('M66 48h32M66 60h32', 'black', 5);
  S(`M0-74L${-52 + turn * 62} ${-168 + Math.abs(turn) * 14}M0-74L${52 + turn * 62} ${-168 + Math.abs(turn) * 14}`, 'black', 8, .8);
  dot(-52 + turn * 62, -168 + Math.abs(turn) * 14, 7); dot(52 + turn * 62, -168 + Math.abs(turn) * 14, 7);
}
const key = (x, y, s = 1) => at(x, y, s, () => { S(O(0, 0, 17), 'yellow', 10, .85); S('M17 0H66M50 0V17M64 0V17', 'yellow', 10, .85); S(O(0, 0, 24), 'orange', 3, .5); });
const floor = (y = 640, colour = 'brown') => S(`M40 ${y}Q300 ${y - 7} 520 ${y + 3}T962 ${y - 2}`, colour, 9);
const split = () => S('M502 60Q494 240 505 400T499 700', 'pale', 8, .6);
/** The lamp of floor 1: its light in one colour. */
function lamp(colour) {
  F('M-20-10L-180 210H180L20-10Z', colour, { press: .27, back: false, gap: 12, angle: 1.3 });
  S('M0 0V96', 'black', 16, .75); F('M-30 96H30L40 128H-40Z', 'brown'); S('M-30 96H30L40 128H-40Z', 'black', 7); S('M-120 134H120M-96 134V286M96 134V286', 'brown', 10, .75);
  F('M-40-70H40L70 6H-70Z', colour, { press: .72 }); S('M-40-70H40L70 6H-70Z', 'black', 8, .75);
}
/** A shut door; where its handle is: `none`, a hole. */
function door({ none = false } = {}) {
  F(R(-80, -170, 160, 330), 'brown', { gap: 12 }); S(R(-82, -172, 164, 334), 'brown', 11, .75); S(R(-54, -146, 108, 110) + R(-54, 26, 108, 104), 'black', 5, .5);
  if (none) { c.globalAlpha = 1; dot(52, -6, 13); S(O(52, -6, 24), 'red', 7, .8); } else handle(52, -6, .8);
}
/** A door handle: its long plate with the keyhole, and the lever. */
const handle = (x, y, s = 1) => at(x, y, s, () => {
  const plate = 'M-13-30Q0-42 13-30V40Q0 52-13 40Z', lever = 'M-6-20H-66Q-78-18-74-6H-6Z';
  F(plate, 'yellow', { press: .85, w: 9 }); S(plate, 'black', 6, .85); dot(0, 26, 4); F(lever, 'yellow', { press: .85, w: 9 }); S(lever, 'black', 6, .85);
});
const hoof = (x, y, a) => { const k = Math.cos(a), s = Math.sin(a), q = (u, v) => `${(x + u * k - v * s).toFixed(1)} ${(y + u * s + v * k).toFixed(1)}`; S(`M${q(-11, 15)}C${q(-26, -22)} ${q(26, -22)} ${q(11, 15)}`, 'orange', 11, .8); };
const hand = (x, y, s = 1) => at(x, y, s, () => { F(O(0, 10, 17, 19), 'blue', { press: .7 }); S('M-14 0L-24-24M-5-6L-9-36M5-6L9-36M14 0L25-22M16 14L34 4', 'blue', 11, .8); });
function plush(x, y, s, colour) {
  at(x, y, s, () => {
    F(O(0, 60, 42, 48), colour); S(O(0, 60, 43, 49), colour, 8); F(O(0, 0, 36), colour); S(O(0, 0, 37), colour, 8); S(O(-30, -32, 13) + O(30, -32, 13), colour, 11);
    S('M-38 46L-72 14M38 46L72 14M-20 104V124M20 104V124', colour, 15, .7);
    dot(-13, -5, 7.5, 'red'); dot(13, -5, 7.5, 'red'); S(O(-13, -5, 12) + O(13, -5, 12), 'black', 4, .8); S('M-18 17l7 8l7-8l7 8l7-8l7 8', 'black', 6, .85);
  });
}
const roach = (x, y, a = 0, s = 1) => { const k = Math.cos(a) * s, n = Math.sin(a) * s, q = (u, v) => `${(x + u * k - v * n).toFixed(1)} ${(y + u * n + v * k).toFixed(1)}`;
  S(`M${q(-15, 0)}L${q(15, 0)}`, 'brown', 17 * s, .85); S(`M${q(14, -2)}L${q(34, -13)}M${q(14, 2)}L${q(34, 13)}M${q(-8, -6)}L${q(-16, -20)}M${q(2, -6)}L${q(2, -22)}M${q(-8, 6)}L${q(-16, 20)}M${q(2, 6)}L${q(2, 22)}`, 'black', 4, .85); };
const ask = (x, y, s = 1, colour = 'red') => at(x, y, s, () => { S('M-22-24C-24-62 30-62 26-24C22 0 0-2 0 24', colour, 13, .85); dot(0, 48, 8, colour); });
const dots = (x, y, n, colour = 'red') => { for (let i = 0; i < n; i++) dot(x + (i - (n - 1) / 2) * 31, y, 11.5, colour); };
const arrow = (d, tip, colour = 'red') => { S(d, colour, 10, .8); S(tip, colour, 10, .8); };
/** A room for the "what is wrong" sheet. */
function room(wrong) {
  S(R(-205, -190, 410, 420), 'black', 9); S('M-205 120H205', 'brown', 8);
  F(R(-160, -140, 110, 120), 'sky', { press: .4, back: false }); S(R(-160, -140, 110, 120) + 'M-105-140V-20M-160-80H-50', 'brown', 8);
  S('M0 176V96H150V176', 'brown', 12, .75); S('M-14 94H164', 'brown', 14, .78);
  const vase = (flip) => { F(`M-22 0L-15 ${-52 * flip}H15L22 0Z`, 'blue'); S(`M-22 0L-15 ${-52 * flip}H15L22 0Z`, 'blue', 7); S(`M-4 ${-54 * flip}L-18 ${-92 * flip}M4 ${-54 * flip}L18 ${-98 * flip}`, 'green', 7); S(O(-20, -98 * flip, 9) + O(20, -104 * flip, 9), 'red', 9, .8); };
  if (wrong) at(76, -184, 1, () => vase(-1)); else at(76, 88, 1, () => vase(1));
}

/** In the order of shared/level/papers.ts. `old`: how dirty the sheet is, 0 to 1. */
const PAPERS = {
  yellow: { old: .15, draw() {
    at(210, 300, 1.2, () => lamp('yellow')); at(815, 392, 1.42, () => door({ none: true })); floor(650);
    [[318, 590, 1.9], [372, 566, 1.75], [430, 594, 1.6], [486, 572, 1.5], [544, 602, 1.5], [598, 578, 1.45], [648, 606, 1.4]].forEach((h) => hoof(...h));
    at(505, 300, 1.05, () => ask(0, 0));
  } },
  blue: { old: .2, draw() {
    at(195, 300, 1.2, () => lamp('blue')); floor(650);
    [[370, 250], [455, 330], [540, 245], [625, 320], [705, 240]].forEach(([x, y]) => hand(x, y, 1.05));
    S('M770 90V560', 'black', 10); arrow('M735 380C750 440 780 500 838 548', 'M806 552L842 552L838 516');
    handle(920, 588, 1.15); S(O(888, 592, 84, 74), 'red', 7, .7);
  } },
  red: { old: .3, draw() {
    at(170, 285, 1.1, () => lamp('red')); at(800, 392, 1.4, () => door({ none: true })); floor(650);
    at(610, 398, 1.15, () => girl({ arms: ['M-20 78L-52 116', 'M20 78L92 28'], mood: -1, look: 1 })); handle(768, 432, .8);
    plush(340, 480, .95, 'pink'); plush(462, 520, .7, 'purple');
  } },
  aerial: { old: .1, draw() {
    split(); floor();
    // The knob, big, with the way it turns; and what comes of it.
    at(170, 455, 1.18, () => set({ clear: false })); at(412, 408, 1.1, () => girl({ arms: ['M-20 78L-122 6', 'M20 78L48 116'], mood: 0, look: -1 }));
    at(668, 455, 1.18, () => set()); at(910, 408, 1.1, () => girl({ arms: ['M-20 78L-122 6', 'M20 78L62 40'], mood: 1, look: -1 }));
    for (const [x, a] of [[250, -.9], [750, .5]]) at(x, 150, 1, () => { F(O(0, 0, 58), 'yellow', { press: .8 }); S(O(0, 0, 59), 'black', 9, .85); S(`M0 0L${Math.sin(a) * 46} ${-Math.cos(a) * 46}`, 'black', 13, .9); });
    arrow('M160 178C150 70 320 30 344 138', 'M320 116L346 144L366 112');
    S('M262 424Q270 300 256 214', 'red', 5, .6); S('M760 424Q768 300 754 214', 'red', 5, .6);
  } },
  alone: { old: .15, draw() {
    split(); floor();
    at(165, 470, 1.12, () => set({ turn: 0 })); at(410, 408, 1.1, () => girl({ arms: ['M-20 78L-56 40', 'M20 78L60 44'], look: 1, legs: 'M-14 150L-40 190h14M14 150L34 200h16' }));
    S('M330 640q12 -16 24 0M362 652q12 -16 24 0', 'grey', 6);
    at(650, 470, 1.12, () => set({ clear: false, half: true, turn: .55 })); S('M716 236q16-16 30 2M734 212q16-16 30 2', 'red', 7, .8);
    at(905, 408, 1.1, () => girl({ arms: ['M-20 78L-66 22', 'M20 78L60 20'], mood: -1, look: -1, legs: 'M-14 150L-50 178l-10 14M14 150L30 200h16' }));
    for (const [x, part] of [[410, 'M0 0V-38'], [905, 'M0 0V-38M0 0L30 22']]) at(x, 205, 1.25, () => { if (x > 500) F('M0 0V-42A42 42 0 1 1-36 21Z', 'red', { press: .5 }); else F('M0 0V-42A42 42 0 0 1 36-21Z', 'yellow', { press: .8 }); S(O(0, 0, 44), 'black', 8, .8); S(part, 'black', 7, .85); });
  } },
  laugh: { old: .2, draw() {
    split(); floor(670);
    at(178, 452, .98, () => gran({ laugh: true })); at(674, 452, .98, () => gran());
    for (const [x, y, s] of [[70, 140, 1], [190, 92, 1.25], [330, 130, 1.05]]) at(x, y, s, () => S('M-34-26V26M-34 0H-6M-6-26V26M8 26L26-26L44 26M14 8H38', 'orange', 10, .85));
    at(425, 462, 1.02, () => girl({ arms: ['M-20 78L-66 92', 'M20 78L-62 102'], look: -1 })); S('M196 566Q276 596 356 560', 'red', 9, .9); S('M356 560Q346 590 330 604', 'red', 9, .9); at(322, 618, 1, () => { S('M0 0V-6', 'red', 8); }); key(262, 622, 1.05);
    at(930, 462, 1.02, () => girl({ arms: ['M-20 78Q-46 104-16 120', 'M20 78Q46 104 16 120'], mood: 0, look: -1 })); S('M692 566Q742 580 752 604Q764 628 790 632', 'red', 9, .9); key(806, 636, .9);
  } },
  torch: { old: .75, draw() {
    F(R(520, 60, 430, 560), 'grey', { press: .4, gap: 12 }); S(R(520, 60, 430, 560), 'black', 9);
    F('M262 418L700 190L770 440Z', 'yellow', { press: .5, gap: 10, angle: -.2 }); F(O(738, 312, 112, 128), 'yellow', { press: .78 });
    floor(655, 'black');
    at(165, 420, 1.15, () => girl({ arms: ['M-20 78L-48 118', 'M20 78L62 28'], mood: -1, look: 1 })); S('M226 446L268 424', 'black', 30, .8);
    at(738, 316, 1.75, () => ask(0, 0));
    [[590, 130, 3.6], [660, 108, 4.2], [880, 120, 5.4], [905, 240, 6.1], [900, 400, .5], [860, 505, .9], [720, 540, 1.5], [590, 520, 2.4], [560, 420, 3.2], [800, 575, 1.2], [640, 585, 2], [565, 250, 3.4]].forEach(([x, y, a]) => roach(x, y, a, 1.05));
  } },
  dots: { old: .85, draw() {
    [[165, 1], [500, 3], [835, 2]].forEach(([x, n], i) => { F(R(x - 110, 60, 220, 200), 'grey', { press: .33, gap: 13, back: false }); S(R(x - 110, 60, 220, 200), 'black', 8); at(x, 138, 1.1, () => ask(0, 0, 1, 'black')); dots(x, 232, n); roach(x + 82, 90 + i * 22, i * 2, .8); });
    F(R(250, 470, 500, 190), 'orange', { press: .6 }); S('M340 466C340 330 660 330 660 466', 'grey', 26, .8); S(R(250, 470, 500, 190), 'black', 10, .8);
    [345, 500, 655].forEach((x, i) => { c.globalAlpha = 1; c.fillStyle = '#efe6d0'; c.fillRect(x - 52, 500, 104, 92); S(R(x - 52, 500, 104, 92), 'black', 8); dots(x, 626, i + 1); });
    S('M165 276C165 400 330 380 343 490', 'red', 7, .7); S('M500 276C470 380 700 400 657 490', 'red', 7, .7); S('M835 276C830 420 520 350 502 490', 'red', 7, .7);
  } },
  wrong: { old: .5, draw() {
    at(252, 340, 1.1, () => room(false)); at(748, 340, 1.1, () => room(true));
    S('M738 178C740 96 930 92 926 190C922 296 742 292 738 178', 'red', 13, .85); S('M770 98C800 80 890 78 922 128', 'red', 11, .8);
    at(500, 636, .5, () => ask(0, 0, 1.6));
  } },
  holds: { old: .6, draw() {
    F(R(395, 175, 210, 250), 'pale', { press: .6 }); S(R(395, 175, 210, 250), 'black', 10, .8); S(R(430, 205, 140, 70), 'black', 7); S('M452 222h26v18h-26v18h26M502 222h28v36h-28M506 240h24', 'red', 8, .85);
    S('M470 330h.1M530 330h.1', 'black', 16, .9); S('M462 382Q500 352 538 382', 'black', 8, .85);
    // What still holds it, and what no longer does.
    S('M395 210C320 170 260 180 205 150M395 380C330 430 280 470 210 500', 'red', 9, .85); S('M605 380C670 430 730 460 792 508', 'red', 9, .85);
    S('M605 210C640 196 660 176 676 180', 'grey', 8, .7); S('M742 150C760 140 780 138 806 132', 'grey', 8, .7);
    for (const [x, y, done] of [[150, 135, 0], [155, 525, 0], [848, 540, 0], [862, 122, 1]]) { S(O(x, y, 58), done ? 'grey' : 'red', 10, .8); if (done) S(`M${x - 30} ${y}L${x - 6} ${y + 26}L${x + 40} ${y - 34}`, 'green', 14, .85); else ask(x, y, .72); }
    at(500, 478, .98, () => girl({ arms: ['M-20 78L-46-44', 'M20 78L46-44'], mood: 0 })); floor(684);
  } },
};
/** The sheet itself: a leaf of a drawing block, folded once, dirtier the higher up it lay. */
function leaf(old) {
  c.globalAlpha = 1; c.fillStyle = '#f4ecdb'; c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  for (let i = 0; i < W * H; i++) { const v = (grain[i] - .5) * 26; for (let k = 0; k < 3; k++) img.data[i * 4 + k] += v; }
  c.putImageData(img, 0, 0);
}
function wear(old) {
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = 1;
  const edge = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 640); edge.addColorStop(0, 'rgba(150,110,60,0)'); edge.addColorStop(1, `rgba(120,80,40,${.16 + old * .42})`); c.fillStyle = edge; c.fillRect(0, 0, W, H);
  const blot = (x, y, r) => { const p = new Path2D(), q = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283, d = r * (.72 + random() * .4); return [x + Math.cos(a) * d * 1.2, y + Math.sin(a) * d * .85]; });
    q.forEach(([u, v], i) => { const [m, n] = q[(i + 1) % 16]; p.quadraticCurveTo(u, v, (u + m) / 2, (v + n) / 2); }); return p; };
  c.filter = 'blur(2px)';
  for (let i = 0; i < old * 9; i++) { const x = random() * W, y = random() > .5 ? random() * 90 : H - random() * 90, r = 20 + random() * 80, g = c.createRadialGradient(x, y, r * .2, x, y, r); g.addColorStop(0, `rgba(110,70,35,${.12 + .2 * old})`); g.addColorStop(.86, `rgba(100,60,30,${.16 + .2 * old})`); g.addColorStop(1, 'rgba(110,70,35,0)'); c.fillStyle = g; c.fill(blot(x, y, r)); }
  c.filter = 'none'; c.fillStyle = 'rgba(90,70,50,.22)'; c.fillRect(498, 0, 3, H); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(501, 0, 2, H);
}
window.names = Object.keys(PAPERS);
window.paint = (name) => {
  const el = document.createElement('canvas'); el.width = W; el.height = H; c = el.getContext('2d');
  seed = 77 + window.names.indexOf(name) * 1013; grain = tooth(); M = [1, 0, 0];
  leaf(PAPERS[name].old); PAPERS[name].draw(); wear(PAPERS[name].old);
  return el;
};
window.sheet = (cols, w) => {
  const h = w * .75, all = window.names, el = document.createElement('canvas'); el.width = cols * w; el.height = Math.ceil(all.length / cols) * h;
  const g = el.getContext('2d'); g.imageSmoothingQuality = 'high';
  all.forEach((n, i) => g.drawImage(window.paint(n), i % cols * w, Math.floor(i / cols) * h, w, h));
  return el;
};
