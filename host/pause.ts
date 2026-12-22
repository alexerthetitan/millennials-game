import { pause as text } from '../shared/strings.ro.ts';

/** M-046: the TV's panel while the round is paused: go on (focused), or end the round. It takes the keyboard while it is
 *  up, and lies over everything, Adiță's black too. */
export function pausePanel(resume: () => void, end: () => void) {
  let panel: HTMLElement | undefined;
  function keys(event: KeyboardEvent) {
    if (!panel || !['Escape', 'Enter', ' ', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    const [go, stop] = panel.querySelectorAll('button');
    if (event.key === 'Escape') resume();
    else if (event.key === 'Enter' || event.key === ' ') (document.activeElement === stop ? stop : go).click();
    else (document.activeElement === stop ? go : stop).focus();
  }
  function close() {
    panel?.remove();
    panel = undefined;
    removeEventListener('keydown', keys, true);
  }
  return (on: boolean, horror: boolean) => {
    if (!on) { if (panel) close(); return; }
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'pause';
      panel.innerHTML = `<section class="glass" role="dialog" aria-modal="true" aria-label="${text.title}"><h2>${text.title}</h2>
        <button class="tape">${text.go}</button><button class="end">${text.end}</button></section>`;
      const [go, stop] = panel.querySelectorAll('button');
      go.onclick = resume;
      stop.onclick = end;
      document.body.append(panel);
      addEventListener('keydown', keys, true);
      go.focus();
    }
    panel.classList.toggle('horror', horror);
  };
}
