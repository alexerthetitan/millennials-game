import { ro } from '../shared/strings.ro.ts';

interface InstallPrompt extends Event { prompt(): Promise<void> }

export function setupInstall(container: HTMLElement) {
  const button = document.createElement('button');
  button.id = 'install';
  button.innerHTML = `<img src="/apple-touch-icon.png" alt="">${ro.install}`;
  container.append(button);
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const share = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path d="M8 9H4v13h16V9h-4M12 15V2m-5 5 5-5 5 5"/></svg>`;
  const sheet = document.createElement('dialog');
  const steps = apple
    ? [ro.openSafari, share + ro.safariMenu, ro.safariScroll, ro.safariApp]
    : [ro.menu, ro.install, ro.confirmInstall];
  sheet.innerHTML = `<h2>${ro.install}</h2><ol>
    ${steps.map((step) => `<li>${step}</li>`).join('')}</ol>
    <form method="dialog"><button class="primary">${ro.close}</button></form>`;
  container.append(sheet);
  const mode = matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
  let installed = !!Reflect.get(navigator, 'standalone');
  let prompt: InstallPrompt | undefined;
  function refresh() { button.hidden = installed || mode.matches; }
  refresh();
  mode.addEventListener('change', refresh);
  window.addEventListener('appinstalled', () => { installed = true; refresh(); });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event as InstallPrompt;
  });
  button.onclick = async () => {
    const native = prompt;
    prompt = undefined;
    if (native) {
      try { await native.prompt(); return; } catch { /* Show the manual path. */ }
    }
    sheet.showModal();
  };
}
