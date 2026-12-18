import { COLORS, type Character } from './constants.ts';
import { ro } from './strings.ro.ts';

document.title = ro.title;
export const app = document.querySelector<HTMLElement>('#app')!;

export function avatar(key: Character) {
  const extras = {
    alex: '<path d="M7 29h10m13 0h5m13 0h8M16 26h14v9H16zM35 26h14v9H35z" fill="#e1fbff" stroke-width="3"/>',
    rada: '<path d="M9 22h46L52 18C47 1 17 1 12 18Z" fill="#ffd658"/><path d="M27 15V4h10v11" fill="#fff5c3"/>',
    marica: '<path d="M9 35V26a23 23 0 0 1 46 0v9"/><rect x="4" y="26" width="9" height="16" rx="4" fill="white"/><rect x="51" y="26" width="9" height="16" rx="4" fill="white"/>',
    klax: '<path d="M9 23h46l-6 10H37l-5-7-5 7H15Z" fill="#162435"/><path d="m18 27 3-3m19 4 4-4" stroke="white" stroke-width="2"/>',
  };
  return `<svg aria-hidden="true" viewBox="0 0 64 64" class="avatar" fill="none" stroke="#162435" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
    <rect x="11" y="7" width="42" height="53" rx="21" fill="${COLORS[key]}"/>
    <path d="M21 19q3-5 9-5" stroke="white" opacity=".65"/>
    ${extras[key]}
    ${key === 'klax' ? '' : '<path d="M23 29v3m18-3v3"/>'}
    <path d="M27 41q5 5 10 0"/></svg>`;
}

export const logo = `<div class="brand"><svg viewBox="0 0 54 46" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M5 22h44v15H5zM10 40v3m33-3v3M15 22v15m12-15v15m12-15v15M15 15c5-6-5-6 0-12m12 12c5-6-5-6 0-12m12 12c5-6-5-6 0-12"/></svg>${ro.brand}</div>`;
export const title = `<h1>${ro.title}</h1>`;
