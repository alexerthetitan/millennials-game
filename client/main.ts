import { resultScreen } from '../shared/levels.ts';
import '../shared/lobby.css';
import './style.css';
import { setupInstall } from './install.ts';
import { play } from './play.ts';
import { app, avatar, logo } from '../shared/lobby.ts';
import { CHARACTERS, COLORS, type Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { connect } from '../shared/connection.ts';
import { ro } from '../shared/strings.ro.ts';

app.innerHTML = `<section class="phone">${logo}<div id="panel"></div><p role="alert" id="error"></p></section>`;
setupInstall(app.querySelector('.phone')!);
const panel = document.querySelector('#panel')!;
const error = document.querySelector('#error')!;

const lobby = app.firstElementChild!;
connect((socket) => {
  let code = sessionStorage.getItem('room') ?? '';
  let me: Character | null = null;
  let receive: ReturnType<typeof play> | undefined;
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
      join(input.value);
    };
  }

  function join(value: string) {
    socket.emit('join', value, sessionStorage.getItem('token-' + value), (result) => {
      if (!result.ok) {
        if (receive) { sessionStorage.removeItem('room'); location.reload(); return; }
        if (!app.contains(lobby)) app.replaceChildren(lobby);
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
    if (state.phase === 'playing') {
      if (!me) { app.innerHTML = `<h1>${ro.errors.started}</h1>`; return; }
      if (!receive) {
        receive = play(app, socket, me, state);
      } else receive.update(state);
      return;
    }
    receive?.dispose();
    receive = undefined;
    if (state.phase === 'won' || state.phase === 'lost') {
      app.replaceChildren(resultScreen(state));
      return;
    }
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    if (!me) {
      if (state.phase === 'lobby') choose(state);
      else panel.textContent = ro.waiting;
      return;
    }
    panel.innerHTML = `<div class="mine" style="background:${COLORS[me]}">${avatar(me)}
      <h2>${ro.characters[me]}</h2></div><p>${ro.waiting}</p>`;
  });
});
