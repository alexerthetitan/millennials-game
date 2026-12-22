import type { Connection } from '../shared/connection.ts';
import type { LectureView } from '../shared/protocol.ts';
import { lecture as text, poll } from '../shared/strings.ro.ts';

/** The private lecture overlay. The server decides every stage; the phone only shows it and sends a choice. */
export function lectureScreen(root: HTMLElement, socket: Connection) {
  const panel = document.createElement('section');
  panel.id = 'lecture';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-live', 'polite');
  root.append(panel);
  let shown = '';
  let timer: HTMLElement | undefined;
  // M-028: what the others voted, live under the two answers.
  let advice: HTMLElement | undefined;
  const split = (view: LectureView) => view.advice && view.advice[0] + view.advice[1] ? poll.split(view.advice[0], view.advice[1]) : poll.splitNone;
  let grumbling: ReturnType<typeof setInterval> | undefined;

  function button(label: string, choice: number, kind = '') {
    const element = document.createElement('button');
    element.textContent = label;
    element.className = kind;
    element.dataset.key = choice ? 'B' : 'A';
    element.onclick = () => {
      for (const b of panel.querySelectorAll('button')) b.disabled = true;
      socket.emit('answer', choice);
    };
    return element;
  }

  function show(view: LectureView | null) {
    // Rebuild only when the stage or take changes; the countdown ticks in place so a tap is never lost.
    const key = view ? view.stage + ':' + view.index : '';
    if (key === shown) {
      if (timer && view?.seconds !== undefined) timer.textContent = text.seconds(view.seconds);
      if (advice && view) advice.textContent = split(view);
      return;
    }
    shown = key;
    timer = advice = undefined;
    clearInterval(grumbling);
    panel.hidden = !view || view.stage === 'done';
    panel.dataset.stage = view?.stage ?? '';
    panel.replaceChildren();
    if (!view || view.stage === 'done') return;
    const card = document.createElement('div');
    card.className = 'card';
    panel.append(card);
    const line = (tag: string, value: string, className = '') => {
      const element = document.createElement(tag);
      element.textContent = value;
      if (className) element.className = className;
      card.append(element);
      return element;
    };
    // Set before the first screen: the midnight lecture is a paper sheet from its "coming" stage on.
    panel.classList.toggle('midnight', !!view.midnight);
    if (view.stage === 'coming') { line('h2', text.coming, 'coming'); return; }
    if (view.stage === 'result' || view.stage === 'stuck') {
      line('header', text.midnight(view.total, view.total));
      line('h2', text.score(view.score ?? 0, view.total), 'score');
      line('p', view.stage === 'stuck' ? text.stuck : text[!view.outcome || view.outcome === 'sitcom' ? 'ghost' : view.outcome],
        view.outcome === 'ghost' || view.outcome === 'chance' ? 'wrong' : 'right');
      if (view.seconds !== undefined) timer = line('small', text.seconds(view.seconds), 'timer');
      return;
    }
    // The topic is its own element: the midnight sheet circles it in red.
    const head = line('header', (view.midnight ? text.midnight : text.title)(view.index + 1, view.total) + ' · ');
    const topic = document.createElement('span');
    topic.className = 'topic';
    topic.textContent = view.topic;
    head.append(topic);
    line('h2', view.take, 'take');
    if (view.seconds !== undefined) timer = line('small', text.seconds(view.seconds), 'timer');
    const row = document.createElement('div');
    row.className = 'choices';
    if (view.stage === 'pick') {
      line('p', text.pick, 'prompt');
      row.append(button(view.answers[0], 0, 'a'), button(view.answers[1], 1, 'b'));
      card.append(row);
      advice = line('p', split(view), 'advice');
    } else if (view.stage === 'right') {
      line('p', text.right, 'right');
    } else if (view.stage === 'miss') {
      line('p', text.miss, 'wrong');
    } else if (view.stage === 'full' || view.stage === 'verdict') {
      line('p', text.wrong, 'wrong');
      line('blockquote', view.fullTake ?? '');
      if (view.stage === 'verdict') {
        line('p', text.verdict, 'prompt');
        row.append(button(text.agree, 0, 'agree'), button(text.disagree, 1, 'disagree'));
      }
    } else if (view.stage === 'grumble') {
      line('p', text.grumble, 'wrong');
      const noise = line('p', text.sounds[0], 'grumble');
      let i = 0;
      grumbling = setInterval(() => { noise.textContent = text.sounds[++i % text.sounds.length]; }, 420);
    }
    if (row.childElementCount && view.stage !== 'pick') card.append(row);
  }

  return {
    show,
    /** M-046: after a pause: an answer tapped as it began was not taken, so it can be given again. */
    wake() { for (const b of panel.querySelectorAll('button')) b.disabled = false; },
    dispose() { clearInterval(grumbling); panel.remove(); },
  };
}
