import '../shared/lobby.css';
import './style.css';
import { play } from './play.ts';
import { app, avatar, logo, title } from '../shared/lobby.ts';
import { CHARACTERS, COLORS, type Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { connect } from '../shared/connection.ts';
import { ro } from '../shared/strings.ro.ts';

const rotation = document.createElement('div');
rotation.id = 'rotate';
rotation.innerHTML = `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="5"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="14" y="37" width="68" height="39" rx="8"/><path d="M22 51v11M24 25C34 7 61 6 73 24M72 12l2 13-13 1"/>
  </svg><strong>${ro.rotate}</strong>`;
document.body.append(rotation);

async function landscape() {
  try {
    await document.documentElement.requestFullscreen();
  } catch { /* Safari and embedded browsers can decline fullscreen. */ }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock(mode: 'landscape'): Promise<void> };
    await orientation.lock('landscape');
  } catch { /* The portrait overlay remains the fallback. */ }
}

app.innerHTML = `<section class="phone">${logo}${title}<div id="panel"></div><p role="alert" id="error"></p></section>`;
const panel = document.querySelector('#panel')!;
const error = document.querySelector('#error')!;

connect((socket) => {
  let code = sessionStorage.getItem('room') ?? '';
  let me: Character | null = null;
  let receive: ((state: Snapshot) => void) | undefined;

  function showForm() {
    panel.innerHTML = `<form><label for="code">${ro.code}</label>
      <input id="code" maxlength="4" autocapitalize="characters" spellcheck="false" autocomplete="off">
      <button class="primary" disabled>${ro.join} &nbsp; →</button><p>${ro.wifi}</p></form>`;
    const input = panel.querySelector('input')!;
    input.oninput = () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '');
      panel.querySelector('button')!.disabled = input.value.length !== 4;
    };
    panel.querySelector('form')!.onsubmit = (event) => {
      event.preventDefault();
      input.blur();
      void landscape();
      join(input.value);
    };
  }

  function join(value: string) {
    socket.emit('join', value, sessionStorage.getItem('token-' + value), (result) => {
      if (!result.ok) {
        if (receive) { sessionStorage.removeItem('room'); location.reload(); return; }
        code = '';
        sessionStorage.removeItem('room');
        showForm();
        error.textContent = ro.errors[result.error];
        return;
      }
      me = result.character;
      code = value;
      sessionStorage.setItem('room', code);
      sessionStorage.setItem('token-' + code, result.token);
      error.textContent = '';
    });
  }

  function choose(state: Snapshot) {
    panel.innerHTML = `<h2>${ro.choose}</h2><div class="choices"></div>`;
    for (const key of CHARACTERS) {
      const button = document.createElement('button');
      button.disabled = state.players.some((player) => player.character === key);
      button.innerHTML = avatar(key) + ro.characters[key] + (button.disabled ? `<small>${ro.takenLabel}</small>` : '');
      button.onclick = () => socket.emit('pick', key, (result) => {
        if (result.ok) me = key;
        error.textContent = result.ok ? '' : ro.errors[result.error];
      });
      panel.querySelector('.choices')!.append(button);
    }
  }

  socket.on('connect', () => code ? join(code) : showForm());
  socket.on('state', (state) => {
    if (!code) return;
    if (receive) { receive(state); return; }
    if (state.phase === 'playing') {
      if (me) receive = play(app, socket, me, state);
      else app.innerHTML = `<h1>${ro.errors.started}</h1>`;
    } else if (me) {
      panel.innerHTML = `<div class="mine" style="background:${COLORS[me]}">${avatar(me)}
        <h2>${ro.characters[me]}</h2></div><p>${ro.waiting}</p>`;
    } else choose(state);
  });
});
