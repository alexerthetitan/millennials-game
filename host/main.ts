import '../shared/lobby.css';
import './style.css';
import { startMonitor } from './monitor.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { app, avatar, logo, title } from '../shared/lobby.ts';
import { CHARACTERS } from '../shared/constants.ts';
import { connect } from '../shared/connection.ts';
import { ro } from '../shared/strings.ro.ts';

app.innerHTML = `<section class="lobby">
  <header>${logo}<b>${ro.level} &nbsp; / &nbsp; ${ro.apartment}</b></header>
  ${title}
  <div class="columns">
    <div class="ticket">
      <canvas id="qr" role="img" aria-label="${ro.scan}"></canvas>
      <div><h2>${ro.code}</h2><strong id="code"></strong></div>
      <p>${ro.scan}<br><b id="url"></b></p>
    </div>
    <div class="team">
      <h2>${ro.team} <span id="count"></span></h2>
      <div id="roster"></div>
      <button id="start" class="primary" disabled>${ro.start} &nbsp; →</button>
      <p id="message" role="status">${ro.errors.needTwo}</p>
    </div>
  </div>
</section>`;

function drawQr(matrix: string) {
  const canvas = document.querySelector<HTMLCanvasElement>('#qr')!;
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

connect((socket) => {
  const start = document.querySelector<HTMLButtonElement>('#start')!;
  const message = document.querySelector('#message')!;
  let receive: ((state: Snapshot) => void) | undefined;
  start.onclick = () => socket.emit('start', (result) => {
    if (!result.ok) message.textContent = ro.errors[result.error];
  });
  socket.on('welcome', (code, url, qr) => {
    if (receive) return;
    document.querySelector('#code')!.textContent = code;
    document.querySelector('#url')!.textContent = url;
    drawQr(qr);
  });
  socket.on('state', (state) => {
    if (receive) {
      if (state.phase === 'lobby') location.reload();
      else receive(state);
      return;
    }
    if (state.phase === 'playing') {
      receive = startMonitor(app, state);
      return;
    }
    const count = state.players.filter((p) => p.connected).length;
    start.disabled = count < 2;
    message.textContent = count < 2 ? ro.errors.needTwo : '';
    document.querySelector('#count')!.textContent = count + ' / 4';
    document.querySelector('#roster')!.innerHTML = CHARACTERS.map((key) => {
      const player = state.players.find((p) => p.character === key);
      const status = player ? (player.connected ? ro.ready : ro.offline) : ro.empty;
      return `<div class="seat ${player?.connected ? 'ready' : ''}">${avatar(key)}
        <b>${ro.characters[key]}</b><span>${status}</span></div>`;
    }).join('');
  });
});
