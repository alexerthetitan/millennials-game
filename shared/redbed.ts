// M-117: the red room's bed: one of the players' characters under a blanket, possessed (shared/possessed.ts says how far it is). The
// film is baked (tools/redbed): a body motion for each of the four and one blanket for all; only the head is live (bedlook.ts), and the
// back's turn with it: it follows whoever is in there. Everything is placed in the real room's coordinates.
import * as THREE from 'three';
import { CHARACTERS, type Character } from './constants.ts';
import { FILM, type BedView } from './possessed.ts';
import { AGAIN_MS } from './fetch-model.ts';
import { prefetchPlayer, type PlayerProfile } from './players/models.ts';
import type { PlayerRig } from './players/rig.ts';
import { prop } from './redroom.ts';
import { createFingers, createLook } from './bedlook.ts';
import { createDriver } from './sebi/driver.ts';

const FILE = new URL('./redbed/film.bin', import.meta.url).href;

export interface RedFilm {
  fps: number; frames: number; nx: number; nz: number; shapes: number; bones: string[]; who: Character[];
  mean: Float32Array; size: Float32Array; weights: Float32Array; hips: Float32Array[]; turns: Int16Array[]; basis: Int8Array;
}
/** The file as tools/redbed/pack.py writes it. */
export function readFilm(bytes: ArrayBuffer): RedFilm {
  const length = new DataView(bytes).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length))) as Omit<RedFilm, 'mean'>;
  let at = 4 + length;
  const floats = (n: number) => { const it = new Float32Array(bytes, at, n); at += n * 4; return it; };
  const points = head.nx * head.nz * 3, { frames, shapes, bones, who } = head;
  const mean = floats(points), size = floats(shapes), weights = floats(frames * shapes), hips = who.map(() => floats(frames * 3));
  const turns = who.map(() => { const it = new Int16Array(bytes, at, frames * bones.length * 4); at += it.byteLength; return it; });
  return { ...head, mean, size, weights, hips, turns, basis: new Int8Array(bytes, at, shapes * points) };
}

/** Greyed like the dead, white eyes. */
const PALE = new THREE.Color('#8f9aa0'), WHITE = '#e9e6da', CLOTH = '#8f887b';
/** M-161: the blanket from the bill's chase (M-130, `wool` in shared/act1/props.ts): its check, over CLOTH. One check is eight points of the cloth wide, three of them dark. */
const PLAID = (() => {
  const base = new THREE.Color(CLOTH), over = (r: number, g: number, b: number) => { const c = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); return [c.r / base.r, c.g / base.g, c.b / base.b] as const; };
  const both = over(92, 34, 30), one = over(150, 62, 46), none = over(214, 178, 128);
  return (i: number, j: number) => { const a = i % 8 < 3, b = j % 8 < 3; return a && b ? both : a || b ? one : none; };
})();
const PLAIN = [1, 1, 1] as const;
/** The head (bedlook.ts): how fast it follows (per second), and from when on. */
const LOOK = { rate: 1.6, from: FILM.out + 2, whole: FILM.sat } as const;
/** The blanket stands this much nearer to the eye than it is: a knee under it never comes through. */
const NEARER = .06;
/** While it is still all under it, until these seconds of the film: more of that, and the body sunk this far into the mattress, so that no
 *  hem and no elbow comes through a fold. */
const UNDER = { more: .08, sunk: .08, whole: 8.8, gone: 10 } as const;
/** The hands leave the thighs, and hang: seconds of the film. */
const HANDS = { off: 18, down: 18.9 } as const;
/** Behind the server's clock by this rate (per second): its steps are smoothed away. */
const FOLLOW = 5;

/** What lies there: a player's own model, or (M-182) one more Sebi. */
export type Lying = Pick<PlayerRig, 'root' | 'light' | 'dispose'> & Partial<Pick<PlayerRig, 'paint'>>;
type Who = BedView['who'];
/** Whose film he plays: his bones are named and stand like theirs. */
const AS_HIM: Character = 'rada';

/** `phone`: lit by the torch alone; else the camera wall, which lifts it out of the dark a little. */
export function createRedBed(phone: boolean) {
  const group = new THREE.Group();
  group.name = 'red-bed';
  let film: RedFilm | undefined, asked = false, disposed = false;
  let load: ((who: Who) => Promise<Lying>) | undefined, texture: ((it: THREE.Texture) => void) | undefined;
  /** The body that lies there, and the one on its way. */
  let body: { who: Who; rig: Lying; frame: THREE.Object3D; bones: Record<string, THREE.Object3D>; settle: () => void; look: ReturnType<typeof createLook>; curl: (much: number) => void; trousers: [number[], number][]; later: THREE.Texture[] } | undefined;
  let coming: Who | undefined, again = 0, tries = 0;
  const cloth = prop({ color: CLOTH, vertexColors: true, side: THREE.DoubleSide }, phone), eyes = prop({ color: phone ? WHITE : '#ffffff' }, phone);
  let sheet: THREE.Mesh<THREE.BufferGeometry, THREE.Material> | undefined, still = new Float32Array(0);
  let shown = 0, drawn = -1, last = 0;
  // Compiled with the room (world.ts prepare): one triangle of the blanket's kind and one of the eyes'.
  const first = [cloth, eyes].map((material) => {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(9), 3));
    geometry.setIndex([0, 1, 2]);
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  });
  const gaze = new THREE.Vector3(0, 0, 1);
  const q = new THREE.Quaternion(), r = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), to = new THREE.Vector3(), from = new THREE.Vector3();

  /** From the flip on: the files, so that nobody waits for them inside. */
  function fetchAll(profile: PlayerProfile) {
    if (asked) return;
    asked = true;
    fetchFilm(0);
    for (const who of CHARACTERS) void prefetchPlayer(who, profile).catch(() => {});
  }
  function fetchFilm(n: number) {
    void fetch(FILE).then((it) => it.ok ? it.arrayBuffer() : Promise.reject(new Error(String(it.status)))).then((bytes) => {
      if (disposed) return;
      film = readFilm(bytes);
      weave(film);
    }).catch(() => { setTimeout(() => { if (!disposed) fetchFilm(n + 1); }, AGAIN_MS[n] ?? AGAIN_MS.at(-1)); });
  }
  function weave({ nx, nz }: RedFilm) {
    const geometry = new THREE.BufferGeometry(), index: number[] = [];
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) { const k = i * nz + j; index.push(k, k + 1, k + nz, k + 1, k + nz + 1, k + nz); }
    for (const name of ['position', 'color', 'normal']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(nx * nz * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    still = new Float32Array(nx * nz * 3);
    sheet = new THREE.Mesh(geometry, cloth);
    sheet.frustumCulled = false;
    sheet.userData.noCast = true;
    group.add(sheet);
  }
  async function dressed(who: Who) {
    if (!load || coming === who || body?.who === who || performance.now() < again) return;
    coming = who;
    try {
      const rig = await load(who);
      if (disposed || coming !== who) { rig.dispose(); return; }
      body?.rig.dispose();
      const frame = rig.root.children[0], bones: Record<string, THREE.Object3D> = {}, later: THREE.Texture[] = [], trousers: [number[], number][] = [];
      // As its file has it: the film is in the model's own space, its front to +z.
      frame.quaternion.identity();
      frame.updateMatrixWorld(true);
      const settle = createDriver(frame);
      rig.light.at('sebi', 3.5, 1.5, true, 9);
      rig.paint?.(1, phone ? .02 : .07, PALE);
      frame.traverse((o) => {
        if ((o as THREE.Bone).isBone) bones[o.name] = o;
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.frustumCulled = false;
        mesh.userData.noCast = true;
        for (const [name, i] of Object.entries(mesh.morphTargetDictionary ?? {})) if (name.startsWith('hip_')) trousers.push([mesh.morphTargetInfluences!, i]);
        const material = [mesh.material].flat()[0] as THREE.MeshStandardMaterial;
        // (His own eyes, and his pictures are up since the flip.)
        if (who === 'sebi') return;
        if (/Eye/.test(material.name)) mesh.material = eyes;
        else for (const map of [material.map, material.normalMap, material.roughnessMap]) if (map && !later.includes(map)) later.push(map);
      });
      body = { who, rig, frame, bones, settle, look: createLook(bones), curl: createFingers(bones), trousers, later };
      drawn = -1;
      tries = again = 0;
    } catch {
      // The bed is empty until then, and the room works without it.
      again = performance.now() + (AGAIN_MS[tries++] ?? AGAIN_MS.at(-1)!);
    } finally { if (coming === who) coming = undefined; }
  }

  function pose(t: number, share: number, dt: number) {
    if (!film || !body) return;
    const { bones: names, fps, frames, who } = film, k = who.indexOf(body.who === 'sebi' ? AS_HIM : body.who), at = Math.max(0, Math.min(frames - 1.001, t * fps)), a = Math.floor(at), w = at - a;
    const turns = film.turns[k], hips = film.hips[k], stride = names.length * 4;
    names.forEach((name, i) => {
      const bone = body!.bones[name], o = a * stride + i * 4;
      if (!bone) return;
      q.set(turns[o], turns[o + 1], turns[o + 2], turns[o + 3]).normalize();
      r.set(turns[o + stride], turns[o + stride + 1], turns[o + stride + 2], turns[o + stride + 3]).normalize();
      bone.quaternion.copy(q.slerp(r, w));
    });
    const h = a * 3;
    body.bones.Hips.position.set(hips[h] * (1 - w) + hips[h + 3] * w, hips[h + 1] * (1 - w) + hips[h + 4] * w, hips[h + 2] * (1 - w) + hips[h + 5] * w);
    const free = THREE.MathUtils.smoothstep(t, UNDER.whole, UNDER.gone);
    body.bones.Hips.position.y -= UNDER.sunk * (1 - free);
    // Flat only while they lie on the thighs.
    body.curl(1 - THREE.MathUtils.smoothstep(t, FILM.sat - .4, FILM.sat + .4) * (1 - THREE.MathUtils.smoothstep(t, HANDS.off, HANDS.down)));
    body.frame.updateMatrixWorld(true);
    body.look.turn(gaze, share, dt);
    body.settle();
    // Pressed flat under the blanket: what the driver gives the lap of somebody seated would stand through it.
    if (free < 1) for (const [much, i] of body.trousers) much[i] *= free;
  }
  function spread(t: number) {
    const { nx, nz, shapes, mean, size, weights, basis, fps, frames } = film!, count = nx * nz * 3;
    const at = Math.max(0, Math.min(frames - 1.001, t * fps)), a = Math.floor(at), w = at - a, o = a * shapes;
    still.set(mean);
    for (let s = 0; s < shapes; s++) {
      const much = (weights[o + s] * (1 - w) + weights[o + shapes + s] * w) * size[s] / 127;
      if (Math.abs(much) < 1e-6) continue;
      for (let i = 0, b = s * count; i < count; i++) still[i] += much * basis[b + i];
    }
  }
  /** Breath, the light on the folds as seen from `eye`, and a little nearer to it. */
  function shade(t: number, now: number, eye: THREE.Vector3, theirs: boolean) {
    const { nz } = film!;
    const { position, normal, color } = sheet!.geometry.attributes as Record<string, THREE.BufferAttribute>, p = position.array as Float32Array;
    p.set(still);
    const breath = Math.max(0, 1 - Math.max(0, t - 4) / 2) * (.5 + .5 * Math.sin(now / 1000 * 1.6)) * .012;
    if (breath) for (let i = 0; i < p.length; i += 3) if (p[i + 1] > .6) p[i + 1] += breath * Math.exp(-(((p[i + 2] - 1.1) / .25) ** 2));
    sheet!.geometry.computeVertexNormals();
    const nearer = NEARER + UNDER.more * (1 - THREE.MathUtils.smoothstep(t, UNDER.whole, UNDER.gone));
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      n.copy(eye).sub(v);
      from.copy(n).normalize();
      n.y += .5;
      const l = .13 + .87 * Math.abs(n.normalize().dot(to.fromBufferAttribute(normal, i))) ** 1.4;
      const [r, g, b] = theirs ? PLAID(Math.floor(i / nz), i % nz) : PLAIN;
      color.setXYZ(i, l * r, l * .98 * g, l * .94 * b);
      v.addScaledVector(from, nearer);
      position.setXYZ(i, v.x, v.y, v.z);
    }
    position.needsUpdate = color.needsUpdate = normal.needsUpdate = true;
  }

  return {
    group,
    /** Its own copy of a player's model: somebody of the same looks may stand in the room. */
    use(loader: (who: Who) => Promise<Lying>, upload: (it: THREE.Texture) => void) { load = loader; texture = upload; },
    fetch: fetchAll,
    /** `wanted`: this screen sees the room. `eye`, `visitor`: the camera, and the eyes of who is in there, in the red room's own place
     *  less RED.dx. */
    update(view: BedView | undefined, wanted: boolean, eye: THREE.Vector3, visitor: THREE.Vector3 | undefined, now: number) {
      const dt = Math.min(.1, (now - last) / 1000);
      last = now;
      // Nobody in there any more: an empty bed until the next one comes.
      if (!view) {
        if (body) body.rig.root.visible = false;
        if (sheet) sheet.visible = false;
        shown = 0;
        return;
      }
      if (!wanted) return;
      void dressed(view.who);
      if (!film || !sheet) return;
      sheet.visible = true;
      // Somebody else's visit, or a page that has just come: there at once.
      const goal = view.t;
      if (goal < shown - .5 || goal > shown + 4 && !view.up) shown = goal;
      shown += (goal - shown) * Math.min(1, dt * FOLLOW);
      if (Math.abs(goal - shown) < .004) shown = goal;
      const there = !!body && body.who === view.who;
      if (body && body.rig.root.parent !== group) group.add(body.rig.root);
      if (body) {
        body.rig.root.visible = there;
        // One picture a frame goes up while it still lies there.
        const next = body.later.pop();
        if (next) texture?.(next);
      }
      if (drawn !== shown) spread(shown);
      if (there) {
        const share = THREE.MathUtils.smoothstep(shown, LOOK.from, LOOK.whole);
        if (visitor) { to.copy(visitor).sub(body!.bones.Head.getWorldPosition(v).sub(group.getWorldPosition(from))).normalize(); gaze.lerp(to, Math.min(1, dt * LOOK.rate)).normalize(); }
        pose(shown, share, dt);
      }
      drawn = shown;
      shade(shown, now, eye, !!view.blanket);
    },
    dispose() {
      disposed = true;
      body?.rig.dispose();
      sheet?.geometry.dispose();
      for (const { geometry } of first) geometry.dispose();
      cloth.dispose();
      eyes.dispose();
    },
    get ready() { return !!film && !!body; },
    get shown() { return shown; },
  };
}
