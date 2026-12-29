// M-037: the win scene's people, loaded while the round is still on: one model at a time, at a low priority, then
// drawn once each far under the floor so their shaders and textures are on the GPU before the win needs them. M-083: the same
// people play the losing scene (host/losing/): whichever way the round ends, one of the two is ready.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ADITA_SEED, eyesOf, ownShapes, prefetchAdita } from '../../shared/adita/model.ts';
import { BROWS, createFace } from '../../shared/characters/face.ts';
import { createNeck } from '../../shared/characters/neck.ts';
import { holdThroat } from '../../shared/characters/throat.ts';
import { CHARACTERS, type Character } from '../../shared/constants.ts';
import { dress } from '../../shared/characters/person.ts';
import { moveClips, withMoves } from '../../shared/characters/moves.ts';
import { prefetchPlayer } from '../../shared/players/models.ts';
import { WIN_MOODS } from '../../shared/players/moods.ts';
import { isInside, outfit } from '../../shared/players/parts.ts';
import { createDriver } from '../../shared/sebi/driver.ts';
import { lipsync } from '../../shared/sebi/rig.ts';
import { createProps as createLossProps, noseOf, type LossProps } from '../losing/props.ts';
import { dropScore as dropLossScore, loadScore as loadLossScore } from '../losing/score.ts';
import { createFire, type Fire } from './fire.ts';
import { createParty, type Party } from './party.ts';
import { createProps, type SceneProps } from './props.ts';
import { Puppet } from './puppet.ts';
import { loadScore } from './score.ts';
import { freshEnding, LIGHTS_AT } from './timeline.ts';
import { loadWake, type Wake } from './wake.ts';

type Sync = Awaited<ReturnType<typeof lipsync>>;
/** M-159: the filmed motion of the new beginning (tools/moves/ending.mjs), only for this scene. */
type Filmed = Character | 'sebi' | 'adita' | 'bring';
const FILMED: Record<Filmed, string> = {
  sebi: new URL('./moves/sebi.glb', import.meta.url).href, alex: new URL('./moves/alex.glb', import.meta.url).href, rada: new URL('./moves/rada.glb', import.meta.url).href,
  marica: new URL('./moves/marica.glb', import.meta.url).href, klax: new URL('./moves/klax.glb', import.meta.url).href,
  // M-204: Adiță's own, and the two of them (tools/moves/party).
  adita: new URL('./moves/adita.glb', import.meta.url).href, bring: new URL('./moves/bring.glb', import.meta.url).href,
};
/** The camera wall's frames between two things drawn ahead, and how many frames each is drawn (a feed may be drawn
 *  every second frame only). */
const EVERY = 12, FRAMES = 2, HANDFUL = 40;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export type Cast = ReturnType<typeof createCast>;
export function createCast(renderer: object, transcoder: string) {
  const players = new Map<Character, Puppet>();
  const wanted = new Set<Character>();
  /** M-204: friends nobody plays, for the win only: after the others, and a lost round never waits for them. `missed`: not to be had. */
  const guests = new Set<Character>(), missed = new Set<Character>();
  const missing = () => [...wanted, ...guests].find((who) => !players.has(who) && !missed.has(who));
  /** M-076: their clips for the opening scene: the round's (moves.ts). The win scene was made on the models' own. */
  const clips = new Map<Character, THREE.AnimationClip[]>();
  /** M-076: only what the opening scene needs, until rest(). */
  let held = false;
  let adita: Puppet | undefined, props: SceneProps | undefined, sync: Sync | undefined;
  /** M-083: the losing scene's things, his possessed mouth, and where each nose is (its icicles). */
  let loss: LossProps | undefined, low: Sync | undefined;
  const noses = new Map<Character, THREE.Vector3>();
  /** M-159: the party and everybody's filmed clips, when the win begins with them. */
  const fresh = freshEnding(), filmed = new Map<Filmed, THREE.AnimationClip[]>();
  /** M-204: Adiță's eyes: open at the party, shut wherever he is passed out. */
  let lids: ReturnType<typeof eyesOf> | undefined;
  let party: Party | undefined, fire: Fire | undefined;
  async function film(loader: GLTFLoader, who: Filmed) {
    // Without one the win plays its video; the losing scene does not need them.
    if (fresh && !filmed.has(who)) try { filmed.set(who, (await loader.loadAsync(FILMED[who])).animations); } catch (error) { if (!gone) console.warn('win scene: no filmed motion, the video will play', error); }
  }
  let gone = false, failed = false, busy = false;
  /** Not drawn yet: a mesh of a model at a time, the small things by the handful. */
  const cold: { things: THREE.Object3D[]; who?: Character }[] = [];
  /** M-045: Adiță for the scene after the credits comes last, and nothing waits for him. `late`: his meshes not drawn yet,
   *  the ones with two looks twice. */
  let wake: Wake | undefined, wakeFailed = false, showingLate = false;
  const late: { mesh: THREE.Object3D; scare: boolean }[] = [];
  // Drawn ahead here: under the floor, out of every camera's sight.
  const cellar = new THREE.Group();
  cellar.position.y = -40;
  let frame = 0, shown: THREE.Object3D[] | undefined, whose: Character | undefined;

  /** Without `who`: Adiță, who comes to the party on Sebi's shoulder (M-204) and is passed out on the floor in the morning: on his back, floor at 0, head toward -z. */
  async function load(loader: GLTFLoader, bytes: Promise<ArrayBuffer>, who?: Character) {
    const asleep = !who;
    const gltf = await loader.parseAsync(await bytes, '');
    if (asleep) {
      // The scare's pair goes; without the party so does the open one: his eyes are shut.
      lids = eyesOf(gltf.scene);
      for (const eyes of ['Adita_EyesScare', ...fresh ? [] : ['Adita_Eyes']]) { const mesh = gltf.scene.getObjectByName(eyes) as THREE.Mesh; mesh.removeFromParent(); mesh.geometry.dispose(); }
    }
    // In the rest pose still.
    const throat = who && holdThroat(gltf.scene, who), nape = who && createNeck(gltf.scene);
    const follow = createDriver(gltf.scene), settle = () => { nape?.(); throat?.(); follow(); }, face = who ? createFace(gltf.scene, CHARACTERS.indexOf(who) + 1, BROWS[who]) : fresh ? createFace(gltf.scene, ADITA_SEED) : undefined;
    outfit(gltf.scene);
    // M-083: with room for frost, less of it on Adiță.
    dress(gltf.scene, undefined, asleep ? .7 : 1);
    const puppet = new Puppet(gltf.scene, gltf.animations);
    puppet.clothes = settle;
    if (who) noses.set(who, noseOf(puppet));
    puppet.face = face;
    if (asleep && fresh) ownShapes(puppet.meshes);
    puppet.settle = (t) => {
      settle();
      // (Asleep his face is at rest; at the party before.ts has it.)
      if (asleep) return;
      face?.setMood(WIN_MOODS[t < LIGHTS_AT ? 'dark' : 'party']);
      face?.at(t);
    };
    for (const mesh of puppet.meshes) {
      // The skinned bounds lag the pose.
      mesh.frustumCulled = false;
      mesh.castShadow = !isInside(mesh);
      cold.push({ things: [mesh], who });
    }
    if (gone) { puppet.dispose(); throw new Error('the round is over'); }
    cellar.add(puppet.root);
    puppet.root.updateMatrixWorld(true);
    return puppet;
  }
  /** Small things, drawn ahead by the handful. */
  function lay(things: THREE.Object3D) {
    const small: THREE.Object3D[] = [];
    things.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) { o.frustumCulled = false; small.push(o); } });
    for (let i = 0; i < small.length; i += HANDFUL) cold.push({ things: small.slice(i, i + HANDFUL) });
    cellar.add(things);
  }
  async function words() {
    const all = await lipsync('normal');
    if (!all.D1 || !all.L24) throw new Error('no lip sync');
    return all;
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
  const textures = () => new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer as THREE.WebGLRenderer);
  async function player(loader: GLTFLoader, who: Character) {
    const puppet = await load(loader, prefetchPlayer(who, 'tv'), who);
    // Once per page: the round reads the same ones.
    const moves = await moveClips(who);
    if (gone) { puppet.dispose(); return; }
    clips.set(who, moves);
    players.set(who, puppet);
  }
  async function run() {
    busy = true;
    const ktx2 = textures();
    try {
      const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
      if (!props) {
        props = createProps();
        lay(props.root);
        loss = createLossProps();
        lay(loss.root);
      }
      sync ??= await words();
      low ??= await lipsync('horror');
      if (fresh && !party) {
        party = createParty();
        lay(party.root);
        lay(party.flask);
        fire = createFire();
        lay(fire.root);
      }
      for (const it of ['sebi', 'adita', 'bring'] as const) await film(loader, it);
      for (const who of players.keys()) await film(loader, who);
      await loadScore();
      if (gone) return;
      await loadLossScore();
      adita ??= await load(loader, prefetchAdita('tv'));
      for (;;) {
        const next = missing();
        if (!next || gone) break;
        // A breath between two models: each one's parsing is a long task on the page that draws the cameras.
        await wait(400);
        try { await player(loader, next); } catch (error) {
          if (wanted.has(next) || gone) throw error;
          missed.add(next);
          console.warn('win scene: a friend is missing, the video will play', error);
          continue;
        }
        await film(loader, next);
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
    /** Who plays; whoever is missing is fetched, and after them `others`, who are only in the win. */
    want(who: readonly Character[], others: readonly Character[] = []) {
      for (const character of who) wanted.add(character);
      for (const character of others) guests.add(character);
      if (!gone && !failed && !busy && !held && (!props || !adita || missing())) void run();
    },
    /** M-076: the players at once, behind the loading screen, for the opening scene; the win scene's own things wait for rest(). `late`: the round has begun, whoever is missing waits too. */
    async hurry(who: readonly Character[], late: () => boolean) {
      held = true;
      const ktx2 = textures();
      try {
        const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
        sync ??= await words();
        for (const character of who) {
          if (late()) return;
          wanted.add(character);
          if (!players.has(character)) await player(loader, character);
        }
      } finally { ktx2.dispose(); }
    },
    /** For the opening scene; `back` when it is over. */
    people() {
      return { sync: sync!, players: new Map([...players].map(([who, puppet]) => [who, { puppet, clips: withMoves(puppet.own, clips.get(who) ?? []) }])),
        back(root: THREE.Object3D) { cellar.add(root); root.visible = true; } };
    },
    /** M-076: the round is on. `drawn`: the opening scene has shown them, nothing of theirs is new to the GPU. */
    rest(drawn: boolean) {
      if (drawn) cold.length = 0;
      held = false;
      this.want([]);
    },
    /** Everybody in `who` is here and drawn once. `win`: with the new beginning's motion too. */
    ready(who: readonly Character[], win = true) {
      return !gone && !!adita && !!props && !!sync && !!low && !cold.some((it) => !it.who || who.includes(it.who)) && (!shown || showingLate || !!whose && !who.includes(whose)) && who.length > 0 && who.every((c) => players.has(c) && (!win || !fresh || [c, 'sebi', 'adita', 'bring'].every((it) => filmed.has(it as Filmed))));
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
        } else ({ things: shown, who: whose } = cold.shift()!);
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
      if (party) stage.add(party.root, party.flask, fire!.root);
      stage.traverse((o) => { o.visible = true; });
      lids?.('closed');
      /** M-159: for the new beginning, or nothing. */
      const before = party && { party, fire: fire!, lids: lids!, sebi: [...filmed.get('sebi')!, ...filmed.get('bring')!.filter((it) => /^(Brings|SetsDown)$/.test(it.name))], adita: [...filmed.get('adita')!, ...filmed.get('bring')!], clips: new Map([...players].map(([who, puppet]) => [who, [...withMoves(puppet.own, clips.get(who) ?? []), ...filmed.get(who) ?? []]])) };
      return { stage, players, adita: adita!, props: props!, sync: sync!, wake: him, before };
    },
    /** M-083: the same for the losing scene; the win scene's own things stay behind. */
    mourn() {
      const stage = new THREE.Group();
      stage.add(loss!.root, adita!.root);
      for (const puppet of players.values()) stage.add(puppet.root);
      stage.traverse((o) => { o.visible = true; });
      lids?.('closed');
      const back = () => { for (const root of [loss!.root, adita!.root, ...[...players.values()].map((puppet) => puppet.root)]) { cellar.add(root); root.visible = true; } stage.removeFromParent(); };
      return { stage, /** M-123: the round goes on, and may be lost again. */ back, adita: adita!, props: loss!, noses, sync: { normal: sync!, horror: low! },
        players: new Map([...players].map(([who, puppet]) => [who, { puppet, clips: withMoves(puppet.own, clips.get(who) ?? []) }])) };
    },
    dispose() {
      gone = true;
      dropLossScore();
      loss?.dispose();
      props?.dispose();
      party?.dispose();
      fire?.dispose();
      adita?.dispose();
      wake?.dispose();
      late.length = 0;
      for (const puppet of players.values()) puppet.dispose();
      players.clear();
      cold.length = 0;
    },
  };
}
