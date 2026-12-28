// From the repo root: vite, then /tools/bandages/. Add ?gl for WebGL.
// ?party loads the extra clips when M-159's host/win/moves is present.
import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Body } from '../../host/opening/body.ts';
import { Puppet } from '../../host/win/puppet.ts';
import { CHARACTERS } from '../../shared/constants.ts';
import { createFace } from '../../shared/characters/face.ts';
import { moveClips, withMoves } from '../../shared/characters/moves.ts';
import { createBandages, type Injury } from '../../shared/players/bandages.ts';
import { prefetchPlayer } from '../../shared/players/models.ts';
import { outfit } from '../../shared/players/parts.ts';
import { createDriver } from '../../shared/sebi/driver.ts';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!, area = document.querySelector('main')!;
const output = document.querySelector('output')!, clip = document.querySelector('select')!;
const turn = document.querySelector<HTMLInputElement>('input[type=range]')!, detail = document.querySelector<HTMLInputElement>('#detail')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const options = { canvas, antialias: true };
const renderer = params.has('gl') ? new THREE.WebGLRenderer(options) : new WebGPURenderer(options);
if (renderer instanceof WebGPURenderer) await renderer.init();
const textures = new KTX2Loader().setTranscoderPath('/host/public/basis/').detectSupport(renderer);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(textures);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 12);
const scene = new THREE.Scene();
renderer.setClearColor(0x344256);
renderer.autoClear = false;
const key = new THREE.DirectionalLight('#fff5e4', 1.95);
key.position.set(3, 5, 5);
scene.add(key, new THREE.HemisphereLight('#fffaff', '#dfedff', 1.65));

const players = await Promise.all(CHARACTERS.map(async (who, i) => {
  const { scene: model, animations } = await loader.parseAsync(await prefetchPlayer(who, 'tv'), '');
  const moves = withMoves(animations, await moveClips(who));
  if (params.has('party')) {
    const party = await loader.loadAsync('/host/win/moves/' + who + '.glb');
    moves.push(...party.animations);
    if (!i) for (const motion of party.animations) clip.add(new Option(motion.name));
  }
  const settle = createDriver(model), face = createFace(model, i + 1);
  outfit(model);
  const puppet = new Puppet(model, animations);
  puppet.face = face;
  for (const mesh of puppet.meshes) mesh.frustumCulled = false;
  const body = new Body(puppet, moves, settle);
  scene.add(body.root);
  return { body, bandages: createBandages(body.root, who) };
}));
textures.dispose();

let injury: Injury | undefined, playing = true, time = 0, last = performance.now();
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-kind]');
for (const button of buttons) button.onclick = () => {
  injury = button.dataset.kind as Injury || undefined;
  for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
  for (const player of players) player.bandages.show(injury);
};
buttons[1].click();
pause.onclick = () => { playing = !playing; pause.textContent = playing ? 'Pause' : 'Play'; };
clip.onchange = () => { time = 0; };
output.value = renderer instanceof WebGPURenderer && 'isWebGPUBackend' in renderer.backend ? 'WebGPU' : 'WebGL';

function frame(now: number) {
  if (playing) time += Math.min(.1, (now - last) / 1000);
  last = now;
  const width = area.clientWidth, height = area.clientHeight, cell = width / 4;
  if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
  const size = detail.checked ? injury === 'leg' ? .78 : injury === 'arm' ? .56 : .32 : 2.1;
  camera.top = Math.max(size, (detail.checked ? size : 1.17) * height / cell) / 2;
  camera.right = camera.top * cell / height;
  camera.bottom = -camera.top; camera.left = -camera.right;
  camera.updateProjectionMatrix();
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, width, height);
  renderer.clear();
  renderer.setScissorTest(true);
  for (const [i, { body, bandages }] of players.entries()) {
    body.root.rotation.y = THREE.MathUtils.degToRad(turn.valueAsNumber);
    body.pose(clip.value, time);
    bandages.settle();
    body.feel('happy', time, { over: bandages.over });
    body.done();
    const at = new THREE.Vector3(0, .95, 0);
    if (detail.checked) {
      if (injury === 'leg') at.lerpVectors(body.spot('LeftLowerLeg'), body.spot('LeftFoot'), .55);
      else if (injury === 'arm') at.lerpVectors(body.spot('LeftLowerArm'), body.spot('LeftHand'), .8);
      else {
        at.copy(body.spot('Head')).addScaledVector(body.ahead(), .055);
        at.y += .067;
      }
    }
    camera.position.copy(at).z += 4;
    for (const other of players) other.body.root.visible = other.body === body;
    renderer.setViewport(i * cell, 0, cell, height);
    renderer.setScissor(i * cell, 0, cell, height);
    renderer.render(scene, camera);
  }
}
// One pose per renderer frame. WebGPU shares a skeleton update across the four views.
void renderer.setAnimationLoop(frame);
