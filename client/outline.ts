import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLORS, type Character } from '../shared/constants.ts';
import { OUTLINE, pulse, type OutlineState } from '../shared/highlight.ts';

// The selected USE target lights up along its own shape, in two draw calls, no post-processing:
// 1. mask: the target's own shape, depth-tested against the scene, marks its visible pixels in the stencil;
// 2. rim: an inverted hull of the same shape, pushed out by a fixed number of screen pixels along the smoothed
//    normals and pulled 3 cm toward the camera (so door trims and the wall behind a switch do not
//    swallow it), drawn only outside the mask. Walls further in front still hide it. Needs a stencil buffer.
const WIDTH_PX = 2.5;
const PULL_M = .03;

// The skinning lines are for a player's model (M-038); they are empty on everything else.
const vertexShader = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  uniform float width;
  uniform float pull;
  uniform vec2 resolution;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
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
function outlineMaterials(side: THREE.Side = THREE.FrontSide) {
  const uniforms = {
    color: { value: new THREE.Color(OUTLINE.neutral) },
    opacity: { value: 1 },
    width: { value: WIDTH_PX },
    pull: { value: PULL_M },
    resolution: { value: new THREE.Vector2(1, 1) },
  };
  const STENCIL = 1;
  const maskMaterial = new THREE.MeshBasicMaterial({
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
    uniforms.opacity.value = pulse(now);
    renderer.getDrawingBufferSize(uniforms.resolution.value);
    uniforms.width.value = WIDTH_PX * renderer.getPixelRatio();
  }
  return { maskMaterial, material, frame, dispose() { material.dispose(); maskMaterial.dispose(); } };
}

export function createOutline(shapes: Map<string, THREE.BufferGeometry>) {
  const { maskMaterial, material, frame, dispose: disposeMaterials } = outlineMaterials();
  const hulls = new Map<string, THREE.BufferGeometry>();
  const mask = new THREE.Mesh(new THREE.BufferGeometry(), maskMaterial);
  const rim = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mask.renderOrder = 10;
  rim.renderOrder = 11;
  const mesh = new THREE.Group();
  mesh.add(mask, rim);
  for (const part of [mask, rim]) part.frustumCulled = false;
  mesh.visible = false;
  let shown: string | undefined;

  /** Call every frame. `key` from shapeKey(); undefined hides the outline. */
  function show(key: string | undefined, state: OutlineState, now: number, renderer: THREE.WebGLRenderer) {
    const shape = key ? shapes.get(key) : undefined;
    mesh.visible = !!shape;
    if (!shape || !key) { shown = undefined; return; }
    if (key !== shown) {
      if (!hulls.has(key)) hulls.set(key, hullGeometry(shape));
      rim.geometry = hulls.get(key)!;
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

/** The same mesh with one normal per place (a model's seams have several there: its hull would gape). Shares every
 *  other attribute, the skinning with it, so the hull moves with the body. */
export function smoothHull(source: THREE.BufferGeometry) {
  const hull = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) if (/^(position|skin)/.test(name)) hull.setAttribute(name, attribute);
  hull.setIndex(source.index);
  const at = source.getAttribute('position'), normal = source.getAttribute('normal');
  const sums = new Map<string, THREE.Vector3>(), n = new THREE.Vector3();
  const keys = Array.from({ length: at.count }, (_, i) => {
    const key = `${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`;
    let sum = sums.get(key);
    if (!sum) sums.set(key, sum = new THREE.Vector3());
    sum.add(n.fromBufferAttribute(normal, i));
    return sum;
  });
  const smooth = new Float32Array(at.count * 3);
  keys.forEach((sum, i) => n.copy(sum).normalize().toArray(smooth, i * 3));
  hull.setAttribute('normal', new THREE.BufferAttribute(smooth, 3));
  return hull;
}

/** M-038: the layer the players' outlines are drawn on: this phone's camera sees it, its mirrors do not. */
export const PEOPLE_LAYER = 1;
/** M-038: the player within reach lights up like an object, in their own colour. `body`: the meshes that show them now
 *  (their model's, or the capsule). The outline hangs on those meshes and shares their skeleton. */
export function createPeopleOutline(body: (who: Character) => readonly THREE.Mesh[]) {
  // Both sides: the inside of a sleeve is the player's too.
  const { maskMaterial, material, frame, dispose: disposeMaterials } = outlineMaterials(THREE.DoubleSide);
  const made = new Map<Character, { from: readonly THREE.Mesh[]; parts: THREE.Mesh[]; hulls: THREE.BufferGeometry[] }>();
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
    const parts: THREE.Mesh[] = [], hulls: THREE.BufferGeometry[] = [];
    for (const mesh of from) {
      const skinned = mesh as THREE.SkinnedMesh;
      const hull = skinned.isSkinnedMesh ? smoothHull(mesh.geometry) : hullGeometry(mesh.geometry);
      hulls.push(hull);
      for (const [geometry, paint, order] of [[mesh.geometry, maskMaterial, 10], [hull, material, 11]] as const) {
        let part: THREE.Mesh;
        if (skinned.isSkinnedMesh) {
          const copy = new THREE.SkinnedMesh(geometry, paint);
          copy.bind(skinned.skeleton, skinned.bindMatrix);
          part = copy;
        } else part = new THREE.Mesh(geometry, paint);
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
      }
    }
    const it = { from, parts, hulls };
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
      for (const part of make(who).parts) part.visible = true;
      frame(COLORS[who], now, renderer);
    },
    dispose() {
      for (const who of [...made.keys()]) drop(who);
      disposeMaterials();
    },
  };
}
