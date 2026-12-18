export function menuKey(key: string, current: number, count: number) {
  if (key === 'Escape') return 'back';
  if (!count) return;
  if (key === 'Enter') return 'activate';
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current + count - 1) % count;
}

export function menuControls(root: HTMLElement, back: () => void) {
  const buttons = () => [...root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  window.addEventListener('keydown', (event) => {
    if (root.querySelector('.cinematic')) return;
    if (root.querySelector('.monitor') && event.key !== 'Escape') return;
    const list = buttons();
    const current = Math.max(0, list.findIndex((b) => b === document.activeElement));
    const action = menuKey(event.key, current, list.length);
    if (action === undefined) return;
    event.preventDefault();
    if (event.repeat && typeof action !== 'number') return;
    if (action === 'back') back();
    else if (action === 'activate') list[current].click();
    else list[action].focus();
  });
  return (index = 0) => {
    const list = buttons();
    (list[index] ?? list[0])?.focus({ preventScroll: true });
  };
}
