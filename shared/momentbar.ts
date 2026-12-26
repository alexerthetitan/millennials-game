// M-115a: what lies over the film camera of a moment (shared/moment.ts): the black bands of a film, and the bar they and Sebi pull at.
// On a player's page the whole page is the button.
import './moment.css';
import type { ChaseView } from './chases.ts';
import type { MomentKind, MomentView } from './moment.ts';

/** `tap`: a player's page: one tap (false: it could not be sent), and the word on the button for each kind (`key`: the laptop's). */
export function createMomentBar(host: HTMLElement, tap?: { words: Record<MomentKind, string>; key?: string; tap(): boolean }) {
  const box = document.createElement('div');
  box.className = 'moment';
  box.hidden = true;
  box.innerHTML = '<i class="black"></i><i class="band"></i><i class="band"></i><div class="pull"><div class="bar"><i></i></div></div>';
  const pull = box.querySelector<HTMLElement>('.pull')!, fill = box.querySelector<HTMLElement>('.bar i')!;
  let button: HTMLElement | undefined;
  if (tap) {
    button = document.createElement('b');
    if (tap.key) button.dataset.key = tap.key;
    pull.append(button);
    box.classList.add('mine');
    box.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); hit(); });
  }
  host.append(box);
  let open = false, quiet = false, thrust: number | undefined, last = -1;
  function hit() {
    if (!open || !tap) return;
    if (tap.tap() && !quiet) button!.animate([{ transform: 'scale(.86)' }, { transform: 'scale(1)' }], { duration: 110 });
  }
  return {
    /** A tap by the keyboard. */
    hit,
    /** Every frame. `film`: the film camera is on. (M-129: brushing them off is in the normal picture, with no bands.) */
    frame(any: MomentView | ChaseView | undefined, film: boolean) {
      // M-128: a chase has a picture and bands too, and its own buttons (chasebar.ts).
      const it = any?.kind === 'chase' ? undefined : any;
      const own = it?.kind === 'brush' && !film, shown = film || own;
      if (box.hidden === shown) box.hidden = !shown;
      if (box.classList.contains('own') !== own) box.classList.toggle('own', own);
      open = !!it && !it.end;
      if (pull.hidden === !!it) pull.hidden = !it;
      if (it && button && button.textContent !== tap!.words[it.kind]) button.textContent = tap!.words[it.kind];
      // M-115b: he listens: no button, and the bar steps back. Lost, the picture goes black, and comes back with the next try.
      quiet = !!it?.door && !it.end && it.door.quiet.at(-1)?.to === undefined && it.door.quiet.length > 0;
      box.classList.toggle('quiet', quiet);
      box.classList.toggle('fall', !!it?.door && !!it.end && !it.end.won);
      if (!it) { thrust = undefined; last = -1; return; }
      if (it.bar !== last) fill.style.transform = `scaleX(${last = it.bar})`;
      box.classList.toggle('won', !!it.end?.won);
      box.classList.toggle('lost', !!it.end && !it.end.won);
      const push = it.door ? it.door.blows.at(-1)?.tick : it.thrust;
      if (push !== thrust) {
        thrust = push;
        if (thrust !== undefined) fill.parentElement!.animate([{ transform: 'translateX(-1.2%)' }, { transform: 'translateX(1%)' }, { transform: 'none' }], { duration: 180 });
      }
    },
    dispose() { box.remove(); },
  };
}
