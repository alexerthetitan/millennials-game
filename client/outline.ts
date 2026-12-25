import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLORS, type Character } from '../shared/constants.ts';
import { OUTLINE, pulse, type OutlineState } from '../shared/highlight.ts';
import { isInside } from '../shared/players/parts.ts';
import type { Look } from '../shared/gpu/eyes.ts';

// The selected USE target lights up along its own shape, in two draw calls, no post-processing:
// 1. mask: the target's own shape, depth-tested against the scene, marks its visible pixels in the stencil;
// 2. rim: an inverted hull of the same shape, pushed out by a fixed number of screen pixels along the smoothed
//    normals and pulled 3 cm toward the camera (so door trims and the wall behind a switch do not
//    swallow it), drawn only outside the mask. Walls further in front still hide it. Needs a stencil buffer.
const WIDTH_PX = 2.5;
const PULL_M = .03;

// The skinning and morph lines are for a player's model (M-038, M-071); they are empty on everything else. HULL: the normals
// are the model's smoothed ones (smoothNormals), beside its own.
const vertexShader = /* glsl */ `
  #include <common>
  #include <morphtarget_pars_vertex>
  #include <skinning_pars_vertex>
  #ifdef HULL
    attribute vec3 hullNormal;
  #endif
  uniform float width;
  uniform float pull;
  uniform vec2 resolution;
  void main() {
    #include <beginnormal_vertex>
    #ifdef HULL
      objectNormal = hullNormal;
    #endif
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    #include <skinning_vertex>
    vec4 view = modelViewMatrix * vec4(transformed, 1.0);
    view.xyz += normalize(-view.xyz) * pull;
    vec4 clip = projectionMatrix * view;
    vec3 n = normalize(normalMatrix * objectNormal);
    vec2 dir = (projectionMatrix * vec4(n, 0.0)).xy;
    float len = length(dir);
    if (len > 1e-5) clip.xy += dir / len * width * 2.0 / resolution * clip.w;
    gl_Position = clip;
  }`;
const fragmentShader = /* glsl */ `
  uniform vec3 color;
  uniform float opacity;
  void main() {
    gl_FragColor = vec4(color, opacity);
    #include <colorspace_fragment>
  }`;

/** Welded copy with averaged normals so the pushed-out hull has no gaps at the corners. */
export function hullGeometry(source: THREE.BufferGeometry) {
  const plain = new THREE.BufferGeometry();
  plain.setAttribute('position', source.getAttribute('position').clone());
  if (source.index) plain.setIndex(source.index.clone());
  const welded = mergeVertices(plain, 1e-4);
  welded.computeVertexNormals();
  plain.dispose();
  return welded;
}

/** The two draw calls' materials: mark the shape's visible pixels, draw the hull around them. */
function outlineMaterials(side: THREE.Side = THREE.FrontSide, gpu?: Look['rim']) {
  const uniforms = {
    color: { value: new THREE.Color(OUTLINE.neutral) },
    opacity: { value: 1 },
    width: { value: WIDTH_PX },
    pull: { value: PULL_M },
    resolution: { value: new THREE.Vector2(1, 1) },
  };
  const STENCIL = 1;
  const maskMaterial = gpu?.mask(side) ?? new THREE.MeshBasicMaterial({
    side, colorWrite: false, depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth,
    // The mask redraws the target from CPU-side world positions; nudge it forward so it never loses the depth
    // test against the object's own pixels (a speckled mask would put rim pixels inside the shape).
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    stencilWrite: true, stencilRef: STENCIL, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, side: THREE.BackSide, transparent: true,
    depthTest: true, depthWrite: false, toneMapped: false, fog: false,
    stencilWrite: true, stencilRef: STENCIL, stencilFunc: THREE.NotEqualStencilFunc,
    stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp,
  });
  /** The rim breathes, as wide on every screen. */
  function frame(color: string, now: number, renderer: THREE.WebGLRenderer) {
    uniforms.color.value.set(color);
    if (gpu) { gpu.show(color, pulse(now), WIDTH_PX * renderer.getPixelRatio()); return; }
    uniforms.opacity.value = pulse(now);
    renderer.getDrawingBufferSize(uniforms.resolution.value);
    uniforms.width.value = WIDTH_PX * renderer.getPixelRatio();
  }
  return { maskMaterial, material, frame, dispose() { material.dispose(); if (!gpu) maskMaterial.dispose(); } };
}

/** `gpu` (M-062): a laptop's WebGPU picture has no stencil: it draws the masks alone and finds the rim on the finished picture
 *  (shared/gpu/eyes.ts). */
export function createOutline(shapes: Map<string, THREE.BufferGeometry>, gpu?: Look['rim']) {
  const { maskMaterial, material, frame, dispose: disposeMaterials } = outlineMaterials(THREE.FrontSide, gpu);
  const hulls = new Map<string, THREE.BufferGeometry>();
  const mask = new THREE.Mesh(new THREE.BufferGeometry(), maskMaterial);
  const rim = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mask.renderOrder = 10;
  rim.renderOrder = 11;
  const mesh = new THREE.Group();
  mesh.add(mask);
  if (!gpu) mesh.add(rim);
  // On the layer the mirrors do not draw: a mirror's picture has no stencil, there the whole hull was a yellow lump (M-105).
  for (const part of [mask, rim]) { part.frustumCulled = false; part.layers.set(PEOPLE_LAYER); }
  mesh.visible = false;
  let shown: string | undefined;

  /** Call every frame. `key` from shapeKey(); undefined hides the outline. */
  function show(key: string | undefined, state: OutlineState, now: number, renderer: THREE.WebGLRenderer) {
    const shape = key ? shapes.get(key) : undefined;
    mesh.visible = !!shape;
    if (!shape || !key) { shown = undefined; return; }
    if (key !== shown) {
      if (!gpu) {
        if (!hulls.has(key)) hulls.set(key, hullGeometry(shape));
        rim.geometry = hulls.get(key)!;
        // M-109: a shape that was put somewhere else (its place in `at`): its hull goes with it.
        const { at } = shape.userData as { at?: number[] }, hull = rim.geometry, was = (hull.userData.at ?? at) as number[] | undefined;
        if (at && was) { hull.translate(at[0] - was[0], at[1] - was[1], at[2] - was[2]); hull.userData.at = at; }
      }
      mask.geometry = shape;
      shown = key;
    }
    frame(OUTLINE[state], now, renderer);
  }

  function dispose() {
    for (const hull of hulls.values()) hull.dispose();
    disposeMaterials();
  }
  return { mesh, show, dispose };
}

/** One normal per place (a model's seams have several there: its hull would gape), as `hullNormal` beside the mesh's own: the
 *  outline draws the very same geometry, so the skinning and the shapes of the clothes move it with the body, and nothing
 *  is on the GPU twice. */
export function smoothNormals(source: THREE.BufferGeometry) {
  if (source.hasAttribute('hullNormal')) return;
  const at = source.getAttribute('position'), normal = source.getAttribute('normal');
  const sums: number[] = [], places = new Map<number, number>(), whole = (v: number) => Math.round(v * 1e4) + 65536;
  const place = Uint32Array.from({ length: at.count }, (_, i) => {
    // 17 bits each: one number instead of a text for each of 40,000 corners.
    const key = (whole(at.getX(i)) * 131072 + whole(at.getY(i))) * 131072 + whole(at.getZ(i));
    let to = places.get(key);
    if (to === undefined) { places.set(key, to = sums.length); sums.push(0, 0, 0); }
    sums[to] += normal.getX(i); sums[to + 1] += normal.getY(i); sums[to + 2] += normal.getZ(i);
    return to;
  });
  const smooth = new Int8Array(at.count * 4);
  place.forEach((from, i) => {
    const k = 127 / (Math.hypot(sums[from], sums[from + 1], sums[from + 2]) || 1);
    for (let c = 0; c < 3; c++) smooth[i * 4 + c] = Math.round(sums[from + c] * k);
  });
  source.setAttribute('hullNormal', new THREE.BufferAttribute(smooth, 4, true));
}

/** M-038: the layer every outline is drawn on: this phone's camera sees it, its mirrors do not. */
export const PEOPLE_LAYER = 1;
/** M-038: the player within reach lights up like an object, in their own colour. `body`: the meshes that show them now
 *  (their model's, or the capsule). The outline hangs on those meshes and shares their skeleton. */
export function createPeopleOutline(body: (who: Character) => readonly THREE.Mesh[], gpu?: Look['rim']) {
  // Both sides: the inside of a sleeve is the player's too. A set of the two per number of shapes: WebGL looks a material's
  // shader up again whenever that changes, every frame.
  type Paints = ReturnType<typeof outlineMaterials>;
  const paints = new Map<string, Paints>();
  function paintFor(mesh: THREE.Mesh) {
    const skinned = !!(mesh as THREE.SkinnedMesh).isSkinnedMesh, key = `${skinned} ${mesh.geometry.morphAttributes.position?.length ?? 0}`;
    let it = paints.get(key);
    if (!it) {
      paints.set(key, it = outlineMaterials(THREE.DoubleSide, gpu));
      if (skinned) it.material.defines.HULL = '';
    }
    return it;
  }
  const made = new Map<Character, { from: readonly THREE.Mesh[]; parts: THREE.Mesh[]; hulls: THREE.BufferGeometry[]; paints: Set<Paints> }>();
  function drop(who: Character) {
    const old = made.get(who);
    for (const part of old?.parts ?? []) part.removeFromParent();
    for (const hull of old?.hulls ?? []) hull.dispose();
    made.delete(who);
  }
  /** Ahead of the round, so the first player who comes close compiles nothing. Again when the model has come in. */
  function make(who: Character) {
    const from = body(who), have = made.get(who);
    if (have && have.from.length === from.length && have.from.every((mesh, i) => mesh === from[i])) return have;
    drop(who);
    const parts: THREE.Mesh[] = [], hulls: THREE.BufferGeometry[] = [], used = new Set<Paints>();
    for (const mesh of from) {
      const skinned = mesh as THREE.SkinnedMesh, paint = paintFor(mesh);
      used.add(paint);
      let hull = mesh.geometry;
      if (gpu) { /* the mask alone */ } else if (skinned.isSkinnedMesh) { if (!isInside(mesh)) smoothNormals(hull); } else hulls.push(hull = hullGeometry(hull));
      const add = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => {
        let part: THREE.Mesh;
        if (skinned.isSkinnedMesh) {
          const copy = new THREE.SkinnedMesh(geometry, material);
          copy.bind(skinned.skeleton, skinned.bindMatrix);
          part = copy;
        } else part = new THREE.Mesh(geometry, material);
        // The folds of the clothes as they are, not a copy of them.
        if (mesh.morphTargetInfluences) part.morphTargetInfluences = mesh.morphTargetInfluences;
        part.position.copy(mesh.position);
        part.quaternion.copy(mesh.quaternion);
        part.scale.copy(mesh.scale);
        part.renderOrder = order;
        part.frustumCulled = false;
        part.visible = false;
        part.userData.noCast = true;
        part.layers.set(PEOPLE_LAYER);
        mesh.parent!.add(part);
        parts.push(part);
      };
      add(mesh.geometry, paint.maskMaterial, 10);
      // The eyes and the mouth are inside the head: part of the shape, never its edge.
      if (!gpu && !isInside(mesh)) add(hull, paint.material, 11);
    }
    const it = { from, parts, hulls, paints: used };
    made.set(who, it);
    return it;
  }
  let shown: Character | undefined;
  return {
    make,
    /** Call every frame: who is outlined, or nobody. */
    show(who: Character | undefined, now: number, renderer: THREE.WebGLRenderer) {
      if (who !== shown && shown) for (const part of made.get(shown)?.parts ?? []) part.visible = false;
      shown = who;
      if (!who) return;
      const it = make(who);
      for (const part of it.parts) part.visible = true;
      for (const paint of it.paints) paint.frame(COLORS[who], now, renderer);
    },
    dispose() {
      for (const who of [...made.keys()]) drop(who);
      for (const paint of paints.values()) paint.dispose();
    },
  };
}
