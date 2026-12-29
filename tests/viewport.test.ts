import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controls, ro } from '../shared/strings.ro.ts';

const css = readFileSync('client/style.css', 'utf8');
const play = readFileSync('client/play.ts', 'utf8');
function rule(selector: string) {
  return css.split(selector + ' {')[1].split('}')[0];
}

for (const [w, h, notch, bottom] of [[932, 430, 59, 21], [844, 390, 47, 21], [667, 375, 0, 0]]) {
  test('edge-to-edge play layout contract ' + w + 'x' + h, () => {
    const app = rule('.in-game #app');
    assert.match(app, /inset: 0;/);
    assert.match(app, /width: 100dvw;/);
    assert.match(app, /height: 100dvh;/);
    assert.doesNotMatch(app, /aspect-ratio|padding|margin/);
    assert.match(rule('.play canvas'), /width: 100%; height: 100%/);
    assert.match(play, /renderer.setSize\(w, h, false\);\s*camera.aspect = w \/ h/);
    for (const [selector, side, vertical] of [
      ['#stick','left','bottom'], ['#use','right','bottom'],
    ]) {
      const block = rule(selector);
      for (const key of [side, vertical]) {
        assert.ok(block.includes('var(--' + key + ')'));
        assert.ok(css.includes('--' + key + ': env(safe-area-inset-' + key));
      }
    }
    const edge = Number(css.match(/--edge: ([\d.]+)cqh/)![1]) * h / 100;
    const stick = Number(rule('#stick').match(/width: (\d+)cqh/)![1]) * h / 100;
    assert.ok(notch + edge + stick < w / 2);
    assert.ok(bottom + edge + stick < h / 2);
    assert.ok(notch + edge + w * .28 < w / 2);
  });
}
test('Romanian copy uses comma-below characters', () => {
  assert.equal(controls.use, 'USE');
  assert.equal(controls.heat, 'Pornește căldura de la termostat');
  assert.equal(controls.hold, 'HOLD');
  assert.doesNotMatch(readFileSync('shared/strings.ro.ts', 'utf8'), /[\u015e\u015f\u0162\u0163]/);
});

test('phone launch metadata prefers fullscreen with a standalone fallback', () => {
  const manifest = JSON.parse(readFileSync('client/public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.name, 'Millennials: The Game');
  assert.equal(manifest.display, 'fullscreen');
  assert.deepEqual(manifest.display_override, ['fullscreen', 'standalone']);
  assert.equal(manifest.orientation, 'landscape');
  const html = readFileSync('client/index.html', 'utf8');
  for (const mark of ['viewport-fit=cover', 'apple-mobile-web-app-capable" content="yes', 'black-translucent', '/manifest.webmanifest']) {
    assert.ok(html.includes(mark));
  }
});

test('all launch icons have their advertised PNG dimensions', () => {
  const manifest = JSON.parse(readFileSync('client/public/manifest.webmanifest','utf8'));
  for (const [file, size] of [['/favicon.png',32], ['/apple-touch-icon.png',180],
    ...manifest.icons.map((icon: {src: string; sizes: string}) => [icon.src, parseInt(icon.sizes)])]) {
    const bytes = readFileSync('client/public' + file);
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [size, size]);
  }
});

test('Apple install guidance always starts with Safari, including embedded scanners', () => {
  const install = readFileSync('client/install.ts', 'utf8');
  assert.match(install, /\[ro.openSafari, share \+ ro.safariMenu, ro.safariScroll, ro.safariApp\]/);
  assert.equal(ro.openSafari, 'Deschide în Safari');
  assert.match(ro.safariMenu, /….*Partajează/);
  assert.match(ro.safariScroll, /Adaugă pe ecranul principal.*Editează acțiunile/);
  assert.match(ro.safariApp, /Deschide ca aplicație web.*Adaugă/);
});

// M-024 step 5: the ghost panel (#spirit: ◀ ▶, knock, ping) brings its own buttons; the living keep one action.
test('play has a single action, no reticle and no target label, and a top temperature gauge', () => {
  // The phone HUD has one action button; the ghost panel and the laptop's Esc menu (M-023) are counted apart.
  const menu = play.match(/<div id="menu"[\s\S]*?<\/div>/)![0];
  const living = play.replace(/<div id="spirit"[\s\S]*?\n    <\/div>/, '').replace(menu, '');
  assert.equal(living.match(/<button /g)?.length, 3, 'the phone HUD: USE, THROW with the thermostat in the ending (M-115a), and the goal to read again (M-196)');
  assert.match(living, /<button id="ask"[^>]* hidden>/);
  assert.match(living, /<button id="throw"[^>]* hidden>/, 'gone until then');
  assert.match(living, /<button id="use"/);
  assert.equal(menu.match(/<button /g)?.length, 1, 'the laptop menu: resume');
  assert.equal(play.match(/<div id="spirit"[\s\S]*?\n    <\/div>/)![0].match(/<button /g)?.length, 5, 'the ghost panel');
  assert.match(play, /id="use" disabled/);
  assert.doesNotMatch(play, /id="target"/, 'M-018 replaced the action label with an outline');
  assert.match(play, /createOutline\(targetShapes\(\), look3d\?\.rim\)/);
  assert.doesNotMatch(play, /reticle/);
  assert.match(rule('.temperature'), /left: 50%/);
  assert.match(rule('.temperature'), /var\(--top\)/);
});
