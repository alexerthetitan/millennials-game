// M-147: what stands still is drawn from a recording. A camera's picture has some 200 draws, two thirds of them furniture nobody touched,
// and three works out every number of every one of them for every camera and frame (motion vectors among the outputs, wall.ts, make it).
// Here each camera has one list of draws the graphics chip keeps (a WebGPU render bundle) with what stands still in its picture. The rest
// (people, doors, what is see-through, a lamp that changes) is drawn as before.
// Nobody has to say what is still or when to record again: every draw looks at what three would have drawn, and
//  - a thing is still once it has stood for STILL draws; a thing that moved is never recorded again;
//  - the list is recorded again when a thing is shown, hidden or added, a material, texture or light changed, or the camera moved;
//  - a camera whose list keeps changing (a film shot) is drawn as before for a while.
// One rule for new materials: a number that changes by itself (onRenderUpdate) must be `live`/`shared`/`sharedBy`. One that is not makes its
// mesh be drawn as before. An onObjectUpdate may only read the mesh's material; for anything else set `mesh.userData.noRecord`.
// It hooks into three 0.187's renderer (_renderBundle, the drawing pipeline's project and isCulled): look here at an update.
import * as THREE from 'three/webgpu';
import { renderGroup, uniform } from 'three/tsl';
import { SPEED } from '../speed.ts';

type Any = any;

/** A number that may change from render to render: one for all objects, so it goes up once a render and not once an object. */
export const live = (first: unknown, read: () => unknown): Any => (uniform as Any)(first).setGroup(renderGroup).onRenderUpdate(read);
/** The same node every time it is asked for. */
export const shared = (first: unknown, read: () => unknown) => { let node: Any; return (): Any => node ??= live(first, read); };
/** One node for each owner (a room's light, a door): surfaces of one room then share one block of numbers. */
export const sharedBy = <T extends object>(first: () => unknown, read: (of: T) => unknown) => {
  const nodes = new WeakMap<T, Any>();
  return (of: T): Any => { let node = nodes.get(of); if (!node) nodes.set(of, node = live(first(), () => read(of))); return node; };
};

/** Draws a thing must have stood before it is recorded. */
const STILL = 20;
/** A camera's list is recorded for a slightly wider view (m, added to each side), good while the camera is this near to where it was. */
const VIEW = { margin: .5, metres: .1, turn: Math.cos(.015) };
/** More new lists than `most` within `within` draws: drawn as before for `rest` draws. */
const RESTLESS = { most: 6, within: 40, rest: 120 };
/** A material, picture or shape that changed this often is a lamp that flickers, a radiator that warms up, a screen somebody plays on: not recorded for `rest` draws (all cameras' together). */
const LIVELY = { most: 3, within: 300, rest: 1200 };

/** The material's numbers and pictures that can change without its `version` going up. */
const LOOKS = ['alphaMap', 'alphaTest', 'aoMap', 'aoMapIntensity', 'bumpMap', 'bumpScale', 'clearcoat', 'clearcoatRoughness', 'color', 'emissive', 'emissiveIntensity',
  'emissiveMap', 'envMap', 'envMapIntensity', 'ior', 'lightMap', 'lightMapIntensity', 'map', 'metalness', 'metalnessMap', 'normalMap', 'normalScale', 'opacity', 'reflectivity',
  'roughness', 'roughnessMap', 'sheen', 'sheenColor', 'sheenRoughness', 'specularColor', 'specularIntensity', 'transmission', 'version', 'visible', 'side', 'depthWrite', 'colorWrite', 'polygonOffset'];

/** What a material looked like. */
export class Look {
  private keys: string[] = [];
  private values: unknown[] = [];
  /** Where each picture lies on it: a clock moves its row of digits. */
  private places: [picture: Any, at: number[]][] = [];
  private material: Any;
  constructor(material: Any) {
    this.material = material;
    for (const key of LOOKS) if (material[key] !== undefined) {
      const v = material[key]; this.keys.push(key); this.values.push(v && !v.isTexture && v.clone ? v.clone() : v);
      if (v?.isTexture) this.places.push([v, place(v)]);
    }
  }
  same() {
    for (let i = 0; i < this.keys.length; i++) {
      const was = this.values[i] as Any, now = this.material[this.keys[i]!];
      if (was !== now && !(was && now && was.equals && !was.isTexture && was.equals(now))) return false;
    }
    for (const [t, at] of this.places) {
      if (!t.matrixAutoUpdate) { for (let i = 0; i < 9; i++) if (t.matrix.elements[i] !== at[i]) return false; }
      else if (t.offset.x !== at[0] || t.offset.y !== at[1] || t.repeat.x !== at[2] || t.repeat.y !== at[3] || t.rotation !== at[4] || t.center.x !== at[5] || t.center.y !== at[6]) return false;
    }
    return true;
  }
}
const place = (t: Any): number[] => t.matrixAutoUpdate ? [t.offset.x, t.offset.y, t.repeat.x, t.repeat.y, t.rotation, t.center.x, t.center.y] : [...t.matrix.elements];

/** Counts what happened in the last draws. */
export class Often {
  private times: number[] = [];
  private most: number;
  private within: number;
  constructor(most: number, within: number) { this.most = most; this.within = within; }
  /** It happened at draw `now`: too often? */
  hit(now: number) {
    this.times = this.times.filter((t) => now - t < this.within);
    this.times.push(now);
    if (this.times.length <= this.most) return false;
    this.times = [];
    return true;
  }
}

/** Has it stood long enough? `moved` is for good. */
export class Standing {
  private at = new Float64Array(16);
  private draws = -1;
  moved = false;
  see(matrix: ArrayLike<number>) {
    if (this.moved) return false;
    let same = true;
    for (let i = 0; i < 16; i++) if (this.at[i] !== matrix[i]) { same = false; this.at[i] = matrix[i]!; }
    if (!same && this.draws >= 0) { this.moved = true; return false; }
    if (this.draws < STILL) this.draws++;
    return this.draws >= STILL;
  }
}

/** Could it be recorded at all? */
export function plainMesh(mesh: Any) {
  const m = mesh.material;
  return mesh.isMesh && !Array.isArray(m) && !m.transparent && !m.transmission && !mesh.isSkinnedMesh && !mesh.isInstancedMesh && !mesh.isBatchedMesh && !mesh.morphTargetInfluences
    && !mesh.renderOrder && mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && !mesh.userData.noRecord;
}

interface List {
  group: THREE.BundleGroup;
  key: number;
  meshes: Any[];
  /** Where the camera was when it was recorded. */
  eye: THREE.Matrix4;
  lens: number[];
  looks: Look[];
  materials: Any[];
  /** Nodes that hold a picture (a room's reflections, the key light's shadow), and which. */
  nodes: [node: Any, value: unknown][];
  /** Every picture, as it was. */
  pictures: [picture: Any, version: number, generation: unknown, on: Set<object>][];
  /** What sends the shared numbers (camera, lights, fog, `live`) and draws the key light's shadow, once a render: with one mesh that has it. */
  before: [mesh: Any, node: Any][];
  update: [mesh: Any, node: Any][];
  after: [mesh: Any, node: Any][];
  blocks: Any[];
  /** One of its render objects was thrown away (three makes them again when the lights change, for all cameras at once), its buffers too. */
  broken: boolean;
  churn: Often;
  /** Why it was recorded again, and how often. */
  why: Record<string, number>;
  restUntil: number;
  draws: number;
}

export function createStill(renderer: THREE.WebGPURenderer, scene: THREE.Scene) {
  const r = renderer as Any, pipeline = r.drawingPipeline;
  const lists = new Map<THREE.Camera, List>(), standing = new WeakMap<object, Standing>(), lively = new WeakMap<object, { often: Often; until: number }>(), shapes = new WeakMap<object, number>(), own = new WeakSet<object>();
  /** The camera whose picture is being drawn from its list. */
  let now: List | undefined, camera: Any, open = false, recording = false, clock = 0, found: Any[] = [], key = 0;
  const mix = (n: number) => { key = Math.imul(key ^ n, 16777619) >>> 0; };
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), v = new THREE.Vector3(), z = new THREE.Vector4(), forward = new THREE.Vector3(), was = new THREE.Vector3();
  const lens = (c: Any) => [c.fov, c.aspect, c.zoom, c.near, c.far];

  const isCulled = pipeline.isCulled, project = pipeline.project, renderBundle = r._renderBundle, addBundle = r.backend.addBundle;
  const resting = (thing: object) => clock < (lively.get(thing)?.until ?? 0);
  /** It changed: if it does so all the time it is drawn as before for a while. */
  function changed(thing: object) {
    let of = lively.get(thing); if (!of) lively.set(thing, of = { often: new Often(LIVELY.most, LIVELY.within), until: 0 });
    if (of.often.hit(clock)) of.until = clock + LIVELY.rest;
  }
  /** One number for all of a geometry that can change in place. */
  function shape(g: Any) {
    let n = g.id;
    const add = (it: number) => { n = Math.imul(n ^ it, 16777619) >>> 0; };
    for (const name in g.attributes) { const a = g.attributes[name]; add(a.isInterleavedBufferAttribute ? a.data.version : a.id); add(a.version ?? 0); }
    if (g.index) { add(g.index.id); add(g.index.version); }
    add(g.drawRange.start); add(g.drawRange.count);
    const before = shapes.get(g);
    if (before !== n) { shapes.set(g, n); if (before !== undefined) changed(g); }
    return n;
  }
  pipeline.isCulled = function (object: Any, eye: Any) {
    if (!open || eye !== camera || !object.isMesh || !plainMesh(object)) return isCulled.call(this, object, eye);
    let stands = standing.get(object); if (!stands) standing.set(object, stands = new Standing());
    if (!stands.see(object.matrixWorld.elements) || own.has(object.material) || resting(object.material) || resting(object.geometry)) return isCulled.call(this, object, eye);
    if (!object.material.visible) return true;
    found.push(object); mix(object.id); mix(object.material.id); mix(shape(object.geometry)); mix(object.receiveShadow ? 1 : 0);
    return true;
  };
  pipeline.project = function (object: Any, eye: Any, order: number, renderList: Any, clipping: Any) {
    if (recording) { // a mesh of the list, without its children: they are in the list themselves
      if (object.geometry.boundingSphere === null) object.geometry.computeBoundingSphere();
      if (object.frustumCulled && !object.intersectsFrustum(frustum)) return;
      z.copy(object.geometry.boundingSphere.center as Any).applyMatrix4(object.matrixWorld).applyMatrix4(view);
      this.pushRenderItem(renderList, object, object.geometry, object.material, order, z.z, null, clipping);
      return;
    }
    if (object !== scene || !now || eye !== camera || open) return project.call(this, object, eye, order, renderList, clipping);
    open = true; found = []; key = 2166136261;
    try { project.call(this, object, eye, order, renderList, clipping); } finally { open = false; }
    if (!found.length) return;
    for (const light of renderList.lightsArray) { mix(light.id); mix(light.castShadow ? 1 : 0); mix(light.map?.id ?? 0); }
    mix(scene.environment?.id ?? 0); mix(Math.round(scene.environmentIntensity * 1e4)); mix(scene.fog ? 1 : 0);
    const list = now;
    if (stale(list, eye)) {
      list.key = key; list.meshes = found; list.eye.copy(eye.matrixWorld); list.lens = lens(eye);
      (list.group as Any).children = found; list.group.needsUpdate = true;
      view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); frustum.setFromProjectionMatrix(view, eye.coordinateSystem, eye.reversedDepth);
      for (const plane of frustum.planes) plane.constant += VIEW.margin;
      recording = true;
    }
    try { project.call(this, list.group, eye, 0, renderList, clipping); } finally { recording = false; }
  };

  function stale(list: List, eye: Any) {
    if (list.key !== key) { churned(list, 'things or lights'); return true; }
    // Not recorded yet, a pipeline was not ready, or a buffer is gone: no fault of the picture.
    if (r._bundleNeedsUpdate(list.group, r.backend.get(r._bundles.get(list.group, eye, r._currentRenderContext)))) return true;
    for (let i = 0; i < list.looks.length; i++) if (!list.looks[i]!.same()) {
      changed(list.materials[i]);
      churned(list, 'material'); return true;
    }
    for (const [node, value] of list.nodes) if (node.value !== value) { churned(list, `another picture in ${node.type} ${node.value?.name}`); return true; }
    for (const [picture, version, generation, on] of list.pictures) if (picture.version !== version || r._textures.get(picture).generation !== generation) { for (const material of on) changed(material); churned(list, `picture drawn again ${picture.name}`); return true; }
    if (list.broken) { churned(list, 'made again'); return true; }
    if (list.lens.some((n, i) => n !== lens(eye)[i])) { churned(list, 'lens'); return true; }
    const a = eye.matrixWorld.elements, b = list.eye.elements;
    if (v.setFromMatrixPosition(eye.matrixWorld).distanceTo(was.setFromMatrixPosition(list.eye)) > VIEW.metres
      || forward.set(a[8], a[9], a[10]).dot(was.set(b[8]!, b[9]!, b[10]!)) < VIEW.turn || forward.set(a[4], a[5], a[6]).dot(was.set(b[4]!, b[5]!, b[6]!)) < VIEW.turn) { churned(list, 'camera'); return true; }
    return false;
  }
  function churned(list: List, why: string) { list.why[why] = (list.why[why] ?? 0) + 1; if (list.churn.hit(list.draws)) list.restUntil = list.draws + RESTLESS.rest; }

  /** A list is broken when a render object, geometry or picture in it is thrown away: the recording points at its buffers, also if three
   *  makes new ones a moment later. */
  const users = new WeakMap<object, Set<List>>();
  function watch(thing: Any, list: List) {
    let of = users.get(thing);
    if (!of) {
      users.set(thing, of = new Set());
      const by = of, gone = () => { for (const it of by) it.broken = true; };
      if (thing.addEventListener) thing.addEventListener('dispose', gone);
      else { const before = thing.onDispose; thing.onDispose = function (this: Any) { gone(); before?.call(this); }; }
    }
    of.add(list);
  }

  /** What a fresh recording depends on, and what sends its shared numbers. */
  function learn(list: List, drawn: Any[]) {
    list.looks = []; list.materials = []; list.nodes = []; list.pictures = []; list.before = []; list.update = []; list.after = []; list.blocks = []; list.broken = false;
    const seen = new Set<unknown>(), first = (it: unknown) => !seen.has(it) && !!seen.add(it);
    // A picture or number three reads from a material's property: its node goes from mesh to mesh, so it is the material that is looked at.
    const lent = new Set<Any>(); for (const ro of drawn) for (const node of ro.getNodeBuilderState().updateNodes) if (node.node && node.isNode) lent.add(node.node);
    const on = new Map<object, Set<object>>();
    for (const ro of drawn) {
      watch(ro, list); watch(ro.geometry, list);
      if (first(ro.material)) { list.materials.push(ro.material); list.looks.push(new Look(ro.material)); }
      const state = ro.getNodeBuilderState();
      for (const node of state.updateBeforeNodes) if (first(node)) { list.before.push([ro, node]); if (node.type === 'PMREMNode') list.nodes.push([node, node.value]); }
      for (const node of state.updateAfterNodes) if (node.type !== 'VelocityNode' && first(node)) list.after.push([ro, node]);
      for (const node of state.updateNodes) {
        if (node.groupNode?.shared || node.group?.shared || node.type === 'VelocityNode' || !node.isUniformNode && node.updateType !== 'object') { if (first(node)) list.update.push([ro, node]); }
        else if (node.isUniformNode && node.updateType !== 'object' && node.updateType !== 'none' && !own.has(ro.material)) {
          // A changing number of the object's own would stand still in the recording: this material is drawn as before.
          if ((import.meta as Any).env?.DEV) console.warn(`still: ${ro.material.name || ro.material.type} has a changing number of its own (use live() of gpu/still.ts): drawn anew for every camera`);
          own.add(ro.material);
        }
      }
      for (const group of ro.getBindings()) for (const binding of group.bindings) {
        if (binding.textureNode) {
          const picture = binding.texture;
          if (picture && !on.has(picture)) { on.set(picture, new Set()); watch(picture.renderTarget ?? picture, list); list.pictures.push([picture, picture.version, r._textures.get(picture).generation, on.get(picture)!]); }
          if (picture) on.get(picture)!.add(ro.material);
          if (!lent.has(binding.textureNode) && first(binding.textureNode)) list.nodes.push([binding.textureNode, binding.textureNode.value]);
        } else if (binding.groupNode?.shared && (binding.isNodeUniformsGroup || binding.isNodeUniformBuffer) && first(binding)) list.blocks.push(binding);
      }
    }
  }
  /** The shared numbers of a list drawn as it was recorded: each once. All cameras draw with the same render objects (three finds them by
   *  mesh, material and kind of picture), whose own `camera` is that of whoever drew them last: this list's camera has to be said. */
  function send(list: List, eye: Any) {
    const nodes = r._nodes, frame = (ro: Any) => nodes.getNodeFrame(r, ro.scene, ro.object, eye, ro.material);
    for (const [ro, node] of list.before) frame(ro).updateBeforeNode(node);
    for (const [ro, node] of list.update) frame(ro).updateNode(node);
    for (const block of list.blocks) if (nodes.updateGroup(block)) { if (block.update()) r.backend.updateBinding(block); if (block.updateRanges.length) block.clearUpdateRanges(); }
    for (const [ro, node] of list.after) frame(ro).updateAfterNode(node);
  }

  // three plays recordings at the end of the pass, over the glass, blood and torch beams (they leave no depth behind): ours go first.
  // Playing one forgets what was bound, so three's note of it is cleared too.
  r.backend.addBundle = function (context: Any, bundle: Any) {
    if (!now || bundle.bundleGroup !== now.group) return addBundle.call(this, context, bundle);
    const pass = this.get(context);
    pass.currentPass.executeBundles([this.get(bundle).bundleGPU]);
    pass.currentSets = { attributes: {}, bindingGroups: [], pipeline: null, index: null };
  };
  r._renderBundle = function (bundle: Any, sceneRef: Any, lightsNode: Any) {
    const list = now;
    if (!list || list.group !== bundle.bundleGroup) return renderBundle.call(this, bundle, sceneRef, lightsNode);
    const recorded = this._bundles.get(bundle.bundleGroup, bundle.camera, this._currentRenderContext), data = this.backend.get(recorded);
    if (this._bundleNeedsUpdate(bundle.bundleGroup, data)) {
      // `learn` clears it: after an exception midway the list is recorded again.
      list.broken = true;
      renderBundle.call(this, bundle, sceneRef, lightsNode);
      learn(list, data.renderObjects);
      return;
    }
    send(list, bundle.camera);
    this.backend.addBundle(this._currentRenderContext, recorded);
  };

  return {
    /** Before a camera's picture is drawn. */
    begin(eye: THREE.Camera) {
      clock++;
      if (!SPEED.bundles) return;
      let list = lists.get(eye);
      if (!list) { const group = new THREE.BundleGroup(); group.name = 'still'; lists.set(eye, list = { group, key: -1, meshes: [], eye: new THREE.Matrix4(), lens: [], looks: [], materials: [], nodes: [], pictures: [], before: [], update: [], after: [], blocks: [], broken: false, churn: new Often(RESTLESS.most, RESTLESS.within), why: {}, restUntil: 0, draws: 0 }); }
      if (++list.draws < list.restUntil) return;
      now = list; camera = eye;
    },
    end() { now = undefined; camera = undefined; open = recording = false; },
    /** For measuring: how many of each camera's draws come from its list. */
    counts: () => [...lists.values()].map((list) => ({ still: list.meshes.length, senders: [list.before.length, list.update.length, list.blocks.length, list.materials.length, list.pictures.length].join('+'), recorded: list.group.version, draws: list.draws, why: list.why, resting: list.draws < list.restUntil })),
    dispose() { pipeline.isCulled = isCulled; pipeline.project = project; r._renderBundle = renderBundle; r.backend.addBundle = addBundle; lists.clear(); now = undefined; },
  };
}
