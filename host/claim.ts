// M-205: only one machine is the TV. A page opened on another one while a TV is open waits here, and the TV says so in a corner.
import type { Connection } from '../shared/connection.ts';
import { ro } from '../shared/strings.ro.ts';

export function claims(socket: Connection) {
  const text = ro.claim;
  const wait = document.createElement('div'), ask = document.createElement('div');
  wait.className = 'claim';
  ask.className = 'claim-ask glass';
  ask.setAttribute('role', 'alert');
  const line = document.createElement('p'), buttons = document.createElement('div');
  let address = '';
  const button = (label: string, ok: boolean) => {
    const it = document.createElement('button');
    it.type = 'button';
    it.className = 'tape';
    it.textContent = label;
    it.onclick = () => { ask.remove(); socket.emit('admit', address, ok); };
    return it;
  };
  buttons.append(button(text.allow, true), button(text.deny, false));
  ask.append(line, buttons);
  socket.on('claim', (answer) => {
    if (answer === 'yes') { location.reload(); return; }
    wait.textContent = answer === 'no' ? text.no : text.wait;
    document.body.append(wait);
  });
  socket.on('asks', (one) => {
    if (one === null) { ask.remove(); return; }
    address = one;
    line.textContent = text.asks(one);
    document.body.append(ask);
  });
  // The server was started again, or this page is the TV after all.
  socket.on('welcome', () => wait.remove());
}
