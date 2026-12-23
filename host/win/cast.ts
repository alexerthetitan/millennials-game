// M-037: the win scene's people, loaded while the round is still on: one model at a time, at a low priority, then
// drawn once each far under the floor so their shaders and textures are on the GPU before the win needs them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { eyesOf, prefetchAdita } from '../../shared/adita/model.ts';
import { createFace } from '../../shared/characters/face.ts';
import { CHARACTERS, type Character } from '../../shared/constants.ts';
import { dress } from '../../shared/characters/person.ts';
import { prefetchPlayer } from '../../shared/players/models.ts';
import { WIN_MOODS } from '../../shared/players/moods.ts';
import { isInside, outfit } from '../../shared/players/parts.ts';
import { createDriver } from '../../shared/sebi/driver.ts';
import { lipsync } from '../../shared/sebi/rig.ts';
import { createProps, type SceneProps } from './props.ts';
import { Puppet } from './puppet.ts';
import { loadScore } from './score.ts';
import { LIGHTS_AT } from './timeline.ts';
import { loadWake, type Wake } from './wake.ts';

type Sync = Awaited<ReturnType<typeof lipsync>>;
/** The camera wall's frames between two things drawn ahead, and how many frames each is drawn (a feed may be drawn
 *  every second frame only). */
const EVERY = 12, FRAMES = 2, HANDFUL = 40;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export type Cast = ReturnType<typeof createCast>;
export function createCast(renderer: object, transcoder: string) {
  const players = new Map<Character, Puppet>();
  const wanted = new Set<Character>();
  let adita: Puppet | undefined, props: SceneProps | undefined, sync: Sync | undefined;
  let gone = false, failed = false, busy = false;
  /** Not drawn yet: a mesh of a model at a time, the small things by the handful. */
  const cold: THREE.Object3D[][] = [];
  /** M-045: Adiță for the scene after the credits comes last, and nothing waits for him. `late`: his meshes not drawn yet,
   *  the ones with two looks twice. */
  let wake: Wake | undefined, wakeFailed = false, showingLate = false;
  const late: { mesh: THREE.Object3D; scare: boolean }[] = [];
  // Drawn ahead here: under the floor, out of every camera's sight.
  const cellar = new THREE.Group();
  cellar.position.y = -40;
  let frame = 0, shown: THREE.Object3D[] | undefined;

  /** Without `who`: Adiță, passed out on the floor (nobody invited him): on his back, floor at 0, head toward -z. */
  async function load(loader: GLTFLoader, bytes: Promise<ArrayBuffer>, who?: Character) {
    const asleep = !who;
    const gltf = await loader.parseAsync(await bytes, '');
    if (asleep) {
      // His eyes are shut: the other two pairs go.
      eyesOf(gltf.scene)('closed');
      for (const eyes of ['Adita_Eyes', 'Adita_EyesScare']) { const mesh = gltf.scene.getObjectByName(eyes) as THREE.Mesh; mesh.removeFromParent(); mesh.geometry.dispose(); }
    }
    // In the rest pose still.
    const settle = createDriver(gltf.scene), face = who && createFace(gltf.scene, CHARACTERS.indexOf(who) + 1);
    outfit(gltf.scene);
    dress(gltf.scene);
    const puppet = new Puppet(gltf.scene, gltf.animations);
    puppet.settle = (t) => {
      settle();
      face?.setMood(WIN_MOODS[t < LIGHTS_AT ? 'dark' : 'party']);
      face?.at(t);
    };
    for (const mesh of puppet.meshes) {
      // The skinned bounds lag the pose.
      mesh.frustumCulled = false;
      mesh.castShadow = !isInside(mesh);
      cold.push([mesh]);
    }
    if (gone) { puppet.dispose(); throw new Error('the round is over'); }
    cellar.add(puppet.root);
    puppet.root.updateMatrixWorld(true);
    return puppet;
  }
  async function loadLast(loader: GLTFLoader, ktx2: KTX2Loader) {
    await wait(400);
    try {
      const him = await loadWake(loader, ktx2);
      if (gone) { him.dispose(); return; }
      wake = him;
      late.push(...him.puppet.meshes.map((mesh) => ({ mesh, scare: false })), ...him.twofold.map((mesh) => ({ mesh, scare: true })));
      cellar.add(him.puppet.root);
      him.puppet.root.updateMatrixWorld(true);
    } catch (error) {
      wakeFailed = true;
      if (!gone) console.warn('win scene: nothing after the credits', error);
    }
  }
  /** He can wake up: here, and drawn once in both looks. */
  const wakeReady = () => !!wake && !late.length && !(shown && showingLate);
  async function run() {
    busy = true;
    const ktx2 = new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer as THREE.WebGLRenderer);
    try {
      const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
      if (!props) {
        props = createProps();
        const small: THREE.Object3D[] = [];
        props.root.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) { o.frustumCulled = false; small.push(o); } });
        for (let i = 0; i < small.length; i += HANDFUL) cold.push(small.slice(i, i + HANDFUL));
        cellar.add(props.root);
      }
      const all = await lipsync('normal');
      if (!all.D1 || !all.L24) throw new Error('no lip sync');
      sync = all;
      await loadScore();
      adita ??= await load(loader, prefetchAdita('tv'));
      for (;;) {
        const next = [...wanted].find((who) => !players.has(who));
        if (!next || gone) break;
        // A breath between two models: each one's parsing is a long task on the page that draws the cameras.
        await wait(400);
        players.set(next, await load(loader, prefetchPlayer(next, 'tv'), next));
      }
      if (!wake && !wakeFailed && !gone) await loadLast(loader, ktx2);
    } catch (error) {
      // The video plays instead.
      if (!gone) { failed = true; console.warn('win scene: not ready, the video will play', error); }
    } finally {
      ktx2.dispose();
      busy = false;
    }
  }

  return {
    /** Who plays; whoever is missing is fetched. */
    want(who: readonly Character[]) {
      for (const character of who) wanted.add(character);
      if (!gone && !failed && !busy && (!props || !adita || [...wanted].some((c) => !players.has(c)))) void run();
    },
    /** Everybody in `who` is here and drawn once. */
    ready(who: readonly Character[]) {
      return !gone && !!adita && !!props && !!sync && !cold.length && (!shown || showingLate) && who.length > 0 && who.every((c) => players.has(c));
    },
    /** M-045: 'ready' when the scene after the credits can follow. */
    get after() { return wakeFailed ? 'none' : wakeReady() ? 'ready' : 'loading'; },
    /** Once a frame while the wall draws: the group to add to the scene for this frame, or nothing. */
    warm(): THREE.Object3D | undefined {
      if (!shown) {
        if (!cold.length && !late.length || ++frame < EVERY) return undefined;
        showingLate = !cold.length;
        if (showingLate) {
          const { mesh, scare } = late.shift()!;
          wake!.look(scare);
          shown = [mesh];
        } else shown = cold.shift()!;
        cellar.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) o.visible = false; });
        for (const one of shown) for (let o: THREE.Object3D | null = one; o; o = o.parent) o.visible = true;
        frame = 0;
      } else if (++frame >= FRAMES) {
        shown = undefined;
        frame = 0;
        return undefined;
      }
      return cellar;
    },
    /** The people and things for the scene, visible again; the cast still frees them. */
    take() {
      const stage = new THREE.Group();
      stage.add(props!.root, adita!.root);
      for (const puppet of players.values()) stage.add(puppet.root);
      const him = wakeReady() ? wake : undefined;
      if (him) stage.add(him.puppet.root);
      stage.traverse((o) => { o.visible = true; });
      return { stage, players, adita: adita!, props: props!, sync: sync!, wake: him };
    },
    dispose() {
      gone = true;
      props?.dispose();
      adita?.dispose();
      wake?.dispose();
      late.length = 0;
      for (const puppet of players.values()) puppet.dispose();
      players.clear();
      cold.length = 0;
    },
  };
}
