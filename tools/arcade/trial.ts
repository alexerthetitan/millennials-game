// M-125, the trial on its own: the retro game to play (WASD, arrows or a finger as the stick), and window.at() for the pictures and the
// clip (tools/arcade/film.mjs). No server.
import layout from '../../public/levels/apartment-layout.json';
import { parseLayout, useLayout } from '../../shared/level/layout.ts';
import { p } from '../../shared/level/apartment.ts';
import { Arcade } from '../../shared/arcade/game.ts';
import { gauges, painter, peopleOf, signs, type Figure } from '../../shared/arcade/draw.ts';
import { H, middle, piece, W } from '../../shared/arcade/flat.ts';
import { arcadeSound } from '../../shared/arcade/sound.ts';
import { drawHint, drawScare, HINT, SCARE } from '../../shared/arcade/scare.ts';

useLayout(parseLayout(layout));
const make = () => document.createElement('canvas');
const canvas = document.querySelector<HTMLCanvasElement>('#c')!, small = Object.assign(make(), { width: W, height: H }), pixels = small.getContext('2d', { willReadFrequently: true })!, paint = painter(make);
const film = new URLSearchParams(location.search).has('film');
canvas.width = 1920; canvas.height = 1080;
const ctx = canvas.getContext('2d')!;
let game = new Arcade();
function show() {
  paint(pixels, { time: game.time, people: peopleOf(game), open: game.open });
  gauges(pixels, game);
  signs(pixels, game);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
}
const chair = middle(piece('gamingChair').box);
/** The players of the clip, somewhere in the real flat. */
const cast = (t: number): Figure[] => {
  const walk = Math.min(1, Math.max(0, (t - .6) / 2.4)), rada = p(548, 690 - 150 * walk);
  return [{ who: 'marica', x: chair.x + .1, z: chair.z + .1, way: 'right', sits: true }, { who: 'alex', ...p(690, 492), way: 'left' }, { who: 'rada', ...rada, way: 'up', step: walk > 0 && walk < 1 ? 1 + Math.floor(t * 5) % 2 : 0 }, { who: 'klax', ...p(725, 300), way: t % 3 < 1.6 ? 'down' : 'left' }];
};
const DT = 1 / 60;
Object.assign(window, {
  SCARE, HINT,
  /** Plays on with the bot for so long and shows it; gives back what was heard and when. */
  play(seconds: number) { const heard: [number, string][] = []; for (let i = 0; i < Math.round(seconds / DT); i++) { game.tick(DT, game.bot()); for (const s of game.sounds.splice(0)) heard.push([game.time, s]); } show(); return { heard, time: game.time, degrees: game.degrees, open: game.open.size, under: game.under, mood: game.sebi.mood, level: game.level }; },
  again() { game = new Arcade(); },
  hint(t: number) { drawHint(ctx, canvas.width, canvas.height, small, t); },
  scare(t: number) { drawScare(ctx, canvas.width, canvas.height, small, paint, t, { people: cast(t), victim: 0 }, t + 40); },
});
if (!film) {
  const sound = arcadeSound();
  sound.preload();
  // A browser lets a page be heard only after the first key or tap.
  for (const type of ['keydown', 'pointerdown'] as const) addEventListener(type, () => { void sound.tune(); }, { once: true });
  const keys = new Set<string>(), stick = { x: 0, y: 0 };
  let from: { id: number; x: number; y: number } | undefined, last = performance.now();
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('pointerdown', (e) => { from = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', (e) => { if (from?.id !== e.pointerId) return; const x = (e.clientX - from.x) / 50, y = (e.clientY - from.y) / 50, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, (e) => { if (from?.id === e.pointerId) { from = undefined; stick.x = stick.y = 0; } });
  const down = (...codes: string[]) => codes.some((c) => keys.has(c)) ? 1 : 0;
  const frame = (now: number) => {
    const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), y = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp');
    for (let left = Math.min(.1, (now - last) / 1000); left > 0; left -= DT) game.tick(Math.min(DT, left), x || y ? { x, y } : stick);
    for (const it of game.sounds.splice(0)) void sound.hear(it);
    last = now;
    show();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
