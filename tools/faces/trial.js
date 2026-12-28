import { player, current } from './player.js';
import { studio } from './studio.js';

const track = await (await fetch('/shared/players/alex-rat.json')).json();
const rig = await studio();
const { count, fps, sample } = player(track);
for (const name of track.shapes) if (!rig.names.includes(name)) throw Error('Missing shape ' + name);
const game = current(rig, fps, count);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const button = document.querySelector('button'), slider = document.querySelector('input');
const output = document.querySelector('output'), speed = document.querySelector('select');
slider.max = count - 1;
let frame = -1, start = 0, running = false;

function draw(i) {
  if (i === frame) return;
  frame = i;
  slider.value = i;
  const time = (i / fps).toFixed(2) + ' s';
  output.textContent = time + ' · ' + (i + 1) + '/' + count;
  ctx.fillStyle = '#131c22';
  ctx.fillRect(0, 0, 1280, 720);
  const weights = [game[i], sample(i / fps).shapes];
  for (const [j, label] of ['GAME', 'ACTED'].entries()) {
    const x = j * 640;
    ctx.drawImage(rig.draw(weights[j]), x, 76);
    ctx.fillStyle = j ? '#83e7cb' : '#ffc29d';
    ctx.fillRect(x + 24, 21, 34, 34);
    ctx.fillStyle = '#131c22';
    ctx.font = 'bold 22px system-ui';
    ctx.fillText(j ? 'B' : 'A', x + 33, 46);
    ctx.fillStyle = '#f1f3f5';
    ctx.font = 'bold 21px system-ui';
    ctx.fillText(label, x + 75, 46);
  }
  ctx.fillStyle = '#aabac2';
  ctx.font = '17px system-ui';
  ctx.fillText('ALEX   /   WASHER', 462, 45);
  ctx.font = '18px monospace';
  ctx.fillText(time, 1186, 45);
  ctx.fillStyle = '#131c22';
  ctx.fillRect(639, 0, 2, 720);
  ctx.fillStyle = '#83e7cb';
  ctx.fillRect(0, 716, 1280 * (i + 1) / count, 4);
}

function tick(now) {
  if (!running) return;
  draw(Math.floor(Math.max(0, now - start) * fps * Number(speed.value) / 1000) % count);
  requestAnimationFrame(tick);
}
function anchor() { start = performance.now() - frame * 1000 / fps / Number(speed.value); }
function pause() { running = false; button.textContent = 'Play'; }
button.onclick = () => {
  if (running) return pause();
  running = true;
  button.textContent = 'Pause';
  anchor();
  requestAnimationFrame(tick);
};
slider.oninput = () => { pause(); draw(Number(slider.value)); };
speed.onchange = anchor;
draw(0);
pause();
slider.disabled = button.disabled = false;
if (new URLSearchParams(location.search).has('capture')) {
  window.capture = { count, fps, jpeg(i) { draw(i); return canvas.toDataURL('image/jpeg', .98).split(',')[1]; } };
} else button.click();
