import { resultScreen } from '../shared/levels.ts';
import '../shared/lobby.css';
import './style.css';
import { setupInstall } from './install.ts';
import { play } from './play.ts';
import { helpButton, helpSheet, type Sheet } from './help.ts';
import { device, force, forced, watchInput } from './device.ts';
import { app, avatar, logo } from '../shared/lobby.ts';
import { CHARACTERS, COLORS, type Character } from '../shared/constants.ts';
import type { Snapshot } from '../shared/protocol.ts';
import { connect } from '../shared/connection.ts';
import { ro } from '../shared/strings.ro.ts';
import { useLayout } from '../shared/level/layout.ts';

app.innerHTML = `<section class="phone">${logo}<div id="panel"></div><p role="alert" id="error"></p></section>`;
setupInstall(app.querySelector('.phone')!);
const panel = document.querySelector('#panel')!;
const error = document.querySelector('#error')!;

const lobby = app.firstElementChild!;
// localStorage survives closing the tab or the Home Screen app, so a relaunch rejoins the same seat.
const saved = {
  room: () => localStorage.getItem('room') ?? '',
  token: (room: string) => localStorage.getItem('token-' + room),
  keep(room: string, token: string) {
    for (const key of Object.keys(localStorage)) if (key.startsWith('token-') && key !== 'token-' + room) localStorage.removeItem(key);
    localStorage.setItem('room', room);
    localStorage.setItem('token-' + room, token);
  },
  forget() { localStorage.removeItem('room'); },
};
connect((socket) => {
  let code = saved.room();
  let me: Character | null = null;
  let receive: ReturnType<typeof play> | undefined;
  let relabel = () => {};
  // What the player really uses decides the layout, until the round starts.
  watchInput(() => { relabel(); if (code) socket.emit('device', device()); });
  function showForm() {
    panel.innerHTML = `<form><label for="code">${ro.code}</label>
      <input id="code" maxlength="4" autocapitalize="characters" spellcheck="false" autocomplete="off">
      <button class="primary" disabled>${ro.join} &nbsp; →</button><p>${ro.wifi}</p>
      <button type="button" class="device"></button></form>`;
    const toggle = panel.querySelector<HTMLButtonElement>('.device')!;
    const label = () => {
      toggle.textContent = ro.device.label + ': ' + ro.device[device()] + (forced() ? '' : ' (' + ro.device.auto + ')');
    };
    // One switch, three positions: automatic → the other one → back to automatic.
    toggle.onclick = () => {
      force(forced() ? undefined : device() === 'phone' ? 'desktop' : 'phone');
      label();
    };
    relabel = label;
    label();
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

  function join(value: string, remembered = false) {
    socket.emit('join', value, saved.token(value), (result) => {
      if (!result.ok) {
        saved.forget();
        if (receive) { location.reload(); return; }
        if (!app.contains(lobby)) app.replaceChildren(lobby);
        code = '';
        showForm();
        // A remembered code from an old server is not the player's mistake.
        error.textContent = remembered && result.error === 'wrongCode' ? '' : ro.errors[result.error];
        return;
      }
      me = result.character;
      code = value;
      socket.emit('device', device());
      saved.keep(code, result.token);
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

  // M-030 step 4: "Ieși din cameră". The lobby frees the character at once (the server forgets the seat); in a round the
  // seat waits as for a dropped phone, and the saved token brings the player back to it with the same code.
  function quit() {
    socket.emit('quit');
    receive?.dispose();
    receive = undefined;
    saved.forget();
    code = '';
    me = null;
    lobbyHelp?.close();
    lobbyButton.hidden = true;
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    showForm();
  }
  // The lobby's own menu (how to play, controls, leave), once joined.
  let lobbyHelp: Sheet | undefined;
  const lobbyButton = helpButton(() => {
    lobbyHelp ??= helpSheet(lobby as HTMLElement, { desktop: device() === 'desktop', inRound: false, onQuit: quit });
    lobbyHelp.open();
  });
  lobbyButton.classList.add('lobby-help');
  lobbyButton.hidden = true;
  lobby.append(lobbyButton);

  socket.on('connect', () => code ? join(code, true) : showForm());
  // The furniture layout (M-025) comes first on connection. A new one saved mid-round (the TV's F2 editor, dev only):
  // this phone's flat was built with the old one, so the page starts again (it rejoins the same seat).
  socket.on('layout', (layout) => {
    if (useLayout(layout) && receive) location.reload();
  });
  // The TV is in the F2 editor: the round stands still.
  const pause = document.createElement('p');
  pause.className = 'paused';
  pause.textContent = ro.paused;
  Object.assign(pause.style, { position: 'fixed', left: '50%', top: '40%', transform: 'translate(-50%, -50%)', zIndex: '50',
    margin: '0', padding: '10px 16px', borderRadius: '12px', background: '#162435e6', color: '#fff8df',
    font: '700 16px system-ui', pointerEvents: 'none', display: 'none' });
  document.body.append(pause);
  socket.on('state', (state) => {
    pause.style.display = state.paused ? '' : 'none';
    if (!code) return;
    if (state.phase === 'playing') {
      if (!me) { app.innerHTML = `<h1>${ro.errors.started}</h1>`; return; }
      if (!receive) {
        socket.emit('device', device());
        lobbyHelp?.close();
        receive = play(app, socket, me, state, device(), quit);
      } else receive.update(state);
      return;
    }
    receive?.dispose(state.phase === 'won' ? state : undefined);
    receive = undefined;
    if (state.phase === 'won' || state.phase === 'lost') {
      app.replaceChildren(resultScreen(state));
      return;
    }
    if (!app.contains(lobby)) app.replaceChildren(lobby);
    lobbyButton.hidden = false;
    if (!me) {
      if (state.phase === 'lobby') choose(state);
      else panel.textContent = ro.waiting;
      return;
    }
    panel.innerHTML = `<div class="mine" style="background:${COLORS[me]}">${avatar(me)}
      <h2>${ro.characters[me]}</h2></div><p>${ro.waiting}</p>`;
  });
});
