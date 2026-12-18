import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OUTLINE, pulse, type OutlineState } from '../shared/highlight.ts';

// The selected USE target lights up along its own shape, in two draw calls, no post-processing:
// 1. mask: the target's own shape, depth-tested against the scene, marks its visible pixels in the stencil;
// 2. rim: an inverted hull of the same shape, pushed out by a fixed number of screen pixels along the smoothed
//    normals and pulled 3 cm toward the camera (so door trims and the wall behind a switch do not
//    swallow it), drawn only outside the mask. Walls further in front still hide it. Needs a stencil buffer.
const WIDTH_PX = 2.5;
const PULL_M = .03;

const vertexShader = /* glsl */ `
  uniform float width;
  uniform float pull;
  uniform vec2 resolution;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    view.xyz += normalize(-view.xyz) * pull;
    vec4 clip = projectionMatrix * view;
    vec3 n = normalize(normalMatrix * normal);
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

export function createOutline(shapes: Map<string, THREE.BufferGeometry>) {
  const uniforms = {
    color: { value: new THREE.Color(OUTLINE.neutral) },
    opacity: { value: 1 },
    width: { value: WIDTH_PX },
    pull: { value: PULL_M },
    resolution: { value: new THREE.Vector2(1, 1) },
  };
  const STENCIL = 1;
  const maskMaterial = new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth,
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
    uniforms.color.value.set(OUTLINE[state]);
    uniforms.opacity.value = pulse(now);
    renderer.getDrawingBufferSize(uniforms.resolution.value);
    uniforms.width.value = WIDTH_PX * renderer.getPixelRatio();
  }

  function dispose() {
    for (const hull of hulls.values()) hull.dispose();
    material.dispose();
    maskMaterial.dispose();
  }
  return { mesh, show, dispose };
}
