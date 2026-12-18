import { levelScreen, resultScreen } from '../shared/levels.ts';
import '../shared/lobby.css';
import './style.css';
import { startMonitor } from './monitor.ts';
import { app, avatar, logo } from '../shared/lobby.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { connect } from '../shared/connection.ts';
import { ro } from '../shared/strings.ro.ts';

app.innerHTML = `<section class="lobby">
  ${logo}
  <div class="columns">
    <div class="ticket">
      <canvas id="qr" role="img" aria-label="${ro.scan}"></canvas>
      <div><h2>${ro.code}</h2><strong id="code"></strong></div>
      <p>${ro.scan}<br><b id="url"></b></p>
    </div>
    <div class="team">
      <h2>${ro.team} <span id="count"></span></h2>
      <div id="roster"></div>
      <button id="start" class="primary" disabled>${ro.levels} &nbsp; →</button>
      <p id="message" role="status">${ro.errors.needTwo}</p>
    </div>
  </div>
</section>`;

function drawQr(matrix: string) {
  const canvas = lobby.querySelector<HTMLCanvasElement>('#qr')!;
  const rows = matrix.split('\n');
  const scale = 12;
  canvas.width = canvas.height = (rows.length + 8) * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#101b26';
  rows.forEach((row, y) => [...row].forEach((value, x) => {
    if (value === '1') ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
  }));
}

const lobby = app.firstElementChild!;
connect((socket) => {
  const start = document.querySelector<HTMLButtonElement>('#start')!;
  const message = document.querySelector('#message')!;
  let receive: ReturnType<typeof startMonitor> | undefined;
  const achievement = 'millennials.level1.cleared';
  let saved = false;
  try { saved = localStorage.getItem(achievement) === '1'; } catch { /* Room-only storage. */ }
  start.onclick = () => socket.emit('start', (result) => {
    if (!result.ok) message.textContent = ro.errors[result.error];
  });
  socket.on('welcome', (code, url, qr) => {
    if (saved) socket.emit('restore');
    lobby.querySelector('#code')!.textContent = code;
    lobby.querySelector('#url')!.textContent = url;
    drawQr(qr);
  });
  socket.on('state', (state) => {
    if (state.cleared && !saved) {
      saved = true;
      try { localStorage.setItem(achievement, '1'); } catch { /* Room-only storage. */ }
    }
    if (state.phase === 'playing') {
      if (!receive) receive = startMonitor(app, state);
      else receive.update(state);
      return;
    }
    receive?.dispose();
    receive = undefined;
    if (state.phase === 'won' || state.phase === 'lost') {
      app.replaceChildren(resultScreen(state));
      return;
    }
    if (state.phase === 'select') {
      app.replaceChildren(levelScreen(state));
      return;
    }
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    const count = state.players.filter((p) => p.connected).length;
    start.disabled = count < 2;
    message.textContent = count < 2 ? ro.errors.needTwo : '';
    document.querySelector('#count')!.textContent = count + ' / 4';
    document.querySelector('#roster')!.innerHTML = CHARACTERS.map((key) => {
      const player = state.players.find((p) => p.character === key);
      const status = player ? (player.connected ? key === state.leader ? ro.leader : ro.ready : ro.offline) : ro.empty;
      return `<div class="seat ${player?.connected ? 'ready' : ''}">${avatar(key)}
        <b>${ro.characters[key]}</b><span>${status}</span></div>`;
    }).join('');
  });
});
