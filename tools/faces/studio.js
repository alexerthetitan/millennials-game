// Fixed comparison rig. The TV mesh stays in its bind pose for both takes.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OWN } from '../../shared/characters/face.ts';

/** M-163: Sebi's own face shapes; the four players have OWN. */
const SEBI = ['brows_scared', 'brows_up', 'brows_angry', 'brows_down', 'eyes_wide', 'scared_mouth', 'snarl', 'smile_big', 'smile_calm', 'smile', 'frown', 'horror_stare',
  'viseme_A', 'viseme_B', 'viseme_C', 'viseme_D', 'viseme_E', 'viseme_F', 'viseme_G', 'viseme_H', 'blink_L', 'blink_R'];

export async function studio(who = 'alex') {
  const own = who === 'sebi' ? SEBI : OWN;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(640, 640);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const textures = new KTX2Loader().setTranscoderPath('/node_modules/three/examples/jsm/libs/basis/')
    .detectSupport(renderer);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(textures);
  const { scene: model } = await loader.loadAsync(who === 'sebi' ? '/shared/sebi/tv/sebi.glb' : `/shared/players/tv/${who}.glb`);
  textures.dispose();
  const scene = new T.Scene();
  scene.add(model);
  scene.background = new T.Color('#243039');
  const env = new RoomEnvironment(), pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, .04).texture;
  scene.environmentIntensity = .34;
  env.dispose();
  pmrem.dispose();

  const slots = new Map();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    for (const name of own) {
      const i = mesh.morphTargetDictionary?.[name];
      if (i === undefined) continue;
      if (!slots.has(name)) slots.set(name, []);
      slots.get(name).push([mesh.morphTargetInfluences, i]);
    }
  });
  const eyes = new T.Box3();
  model.updateMatrixWorld(true);
  for (const name of who === 'sebi' ? ['Sebi_Eye_L', 'Sebi_Eye_R'] : [who[0].toUpperCase() + who.slice(1) + '_Eyes']) eyes.expandByObject(model.getObjectByName(name), true);
  const eye = eyes.getCenter(new T.Vector3());
  const camera = new T.PerspectiveCamera(23, 1, .05, 4);
  camera.position.copy(eye).add(new T.Vector3(0, -.024, .79));
  camera.lookAt(eye.x, eye.y - .012, eye.z);
  function light(color, strength, x, y, z) {
    const lamp = new T.DirectionalLight(color, strength);
    lamp.target.position.copy(eye);
    lamp.position.copy(eye).add(new T.Vector3(x, y, z));
    scene.add(lamp, lamp.target);
    return lamp;
  }
  renderer.shadowMap.enabled = true;
  const key = light('#ffe5cb', 2.35, -.85, .82, 1.25);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { left: -.22, right: .22, bottom: -.22, top: .22, near: .2, far: 3 });
  key.shadow.normalBias = .00055;
  key.shadow.bias = -.00012;
  light('#bedbff', .74, 1.1, .15, .95);
  light('#bedfff', 2.4, .75, .68, -1.05);

  function draw(weights) {
    // Includes the eye and mouth submeshes. Leave clothes and every other channel alone.
    for (const [name, targets] of slots) {
      for (const [array, i] of targets) array[i] = weights[name] ?? 0;
    }
    renderer.render(scene, camera);
    return renderer.domElement;
  }
  const read = () => Object.fromEntries([...slots].map(([name, [[array, i]]]) => [name, array[i]]));
  return { model, draw, read, names: [...slots.keys()] };
}
