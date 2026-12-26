import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { cpuProbe, effectsOf, GPU_PROBE_MS, pickBackend } from '../shared/quality.ts';

const root = new URL('..', import.meta.url).pathname;

function sources(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'dist') return [];
    return statSync(join(root, path)).isDirectory() ? sources(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

test('phones never load three/webgpu: only shared/gpu/ imports it for real, and that folder is only ever loaded on demand', () => {
  for (const file of [...sources('client'), ...sources('host'), ...sources('shared')].filter((name) => !name.startsWith('shared/gpu/'))) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const line of text.split('\n').filter((l) => l.includes("'three/webgpu'") || l.includes("'three/tsl'"))) {
      assert.match(line, /^import type /, `${file}: ${line}`);
    }
    // M-062: the laptops share the TV's WebGPU code: `import('…/gpu/…')`, never at the top of a file.
    for (const line of text.split('\n').filter((l) => /\bfrom '[^']*\/gpu\//.test(l))) assert.match(line, /^import type /, `${file}: ${line}`);
  }
});

test('the TV picks WebGPU lazily, with the WebGL 2 path as the fallback', () => {
  const monitor = readFileSync(join(root, 'host/monitor.ts'), 'utf8');
  assert.ok(/import\('\.\.\/shared\/gpu\/wall\.ts'\)/.test(monitor) && /import\('\.\.\/shared\/gpu\/kit\.ts'\)/.test(monitor), 'dynamic imports');
  assert.ok(!/^import .*gpu\//m.test(monitor), 'no static import of the WebGPU code');
  assert.ok(monitor.includes('isWebGPUBackend'), "three's own WebGL backend inside WebGPURenderer is refused");
});

test('presets: high has every effect, medium and low get cheaper, each keeps some anti-aliasing', () => {
  const high = effectsOf('high', ''), medium = effectsOf('medium', ''), low = effectsOf('low', '');
  assert.deepEqual(high, { ao: true, ssr: true, bloom: true, taa: true, fxaa: false, grade: true });
  assert.ok(!medium.ao && !medium.ssr && medium.taa, 'medium: no AO/SSR, still TAA');
  assert.ok(!low.ao && !low.ssr && !low.bloom && !low.taa && low.fxaa, 'low: FXAA only');
  for (const fx of [high, medium, low]) assert.ok(fx.taa !== fx.fxaa, 'exactly one AA');
  assert.deepEqual(effectsOf('high', '?fx=ao,bloom'), { ao: true, ssr: false, bloom: true, taa: false, fxaa: false, grade: false });
});

test('renderer choice: WebGPU only for a fast TV on auto/high; WebGL for medium/low, slow CPUs, no WebGPU', () => {
  const fast = () => GPU_PROBE_MS / 2, slow = () => GPU_PROBE_MS * 2;
  assert.equal(pickBackend('', true, fast), 'webgpu');
  assert.equal(pickBackend('?quality=high', true, fast), 'webgpu');
  assert.equal(pickBackend('', true, slow), 'webgl');
  assert.equal(pickBackend('', false, fast), 'webgl');
  assert.equal(pickBackend('?quality=medium', true, fast), 'webgl');
  assert.equal(pickBackend('?quality=low', true, fast), 'webgl');
  assert.equal(pickBackend('?renderer=webgl', true, fast), 'webgl');
  assert.equal(pickBackend('?renderer=webgpu&quality=low', true, slow), 'webgpu');
  let probed = 0;
  pickBackend('?quality=medium', true, () => { probed++; return 0; });
  assert.equal(probed, 0, 'no probe when the choice is already made');
  // The probe scales with the CPU: a clock twice as slow reads twice the time.
  let t = 0;
  const one = cpuProbe(() => t++), two = cpuProbe(() => (t += 2));
  assert.ok(one > 0 && two === one * 2);
});

test('M-144: one output object for all cameras and the warm-up, with the same pictures: else three builds every material per camera', () => {
  const wall = readFileSync(new URL('../shared/gpu/wall.ts', import.meta.url), 'utf8');
  assert.equal(wall.match(/= sceneOutputs\(\)/g)?.length, 1);
  assert.deepEqual(wall.match(/\w+\.setMRT\((?!null)\w+/g), ['scenePass.setMRT(outputs', 'p.setMRT(outputs']);
  assert.match(wall, /p\.setMRT\(outputs\);\s+\/\/.*\s+for .*scenePass\.renderTarget\.textures\) p\.getTexture\(name\)/);
});
