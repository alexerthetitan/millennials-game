// M-062: a laptop player's picture on WebGPU: the TV wall's own pipeline (wall.ts: GTAO, reflections, bloom, TRAA) with one
// camera over the whole screen, and what only a player has: the torch (torch.ts), mirrors, the outline of what USE would act on.
// The hand, the sweater and the blood are WebGL (client/): they are drawn on a clear canvas over this one, under the HUD.
import * as THREE from 'three/webgpu';
import { cameraPosition, diffuseColor, float, length, materialColor, max, min, mix, normalWorldGeometry, positionWorld, perspectiveDepthToViewZ, positionView, reflector, screenUV, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { usePersonKit } from '../characters/person.ts';
import { SHAPE } from '../covers.ts';
import { useGrannyKit } from '../granny/light.ts';
import { MIRROR, useEyesKit, type EyesKit } from '../level/eyes.ts';
import { cornersOf, mirrorPart } from '../level/mirrorpart.ts';
import type { createWorld } from '../world.ts';
import { QUALITIES } from '../quality.ts';
import { grannyKit } from './granny.ts';
import { gpuKit, lantern } from './kit.ts';
import { letGo } from './letgo.ts';
import { personKit } from './person.ts';
import { EYES, torchLight } from './torch.ts';
import { createGpuRenderer, createGpuWall } from './wall.ts';

type AnyNode = any;
const now = (read: () => number): AnyNode => uniform(0).onRenderUpdate(read);

/** Every level is its own number: materials that share a build would share it (kit.ts has the same note). */
let plains = 0;
class PlainMaterial extends THREE.MeshBasicNodeMaterial {
  level: () => number = () => 1;
  mark = plains++;
  customProgramCacheKey() { return super.customProgramCacheKey() + '|plain:' + this.mark; }
  setupLighting(builder: THREE.NodeBuilder) {
    const own: AnyNode = super.setupLighting(builder);
    return own.mul(now(this.level)).add(torchLight(false)).add(lantern(positionWorld, normalWorldGeometry).mul((diffuseColor as AnyNode).rgb));
  }
}

/** Reflector.js's own mix of the picture and the glass's colour. */
const overlay = (base: AnyNode, glass: AnyNode): AnyNode => mix(base.mul(glass).mul(2), base.oneMinus().mul(glass.oneMinus()).mul(2).oneMinus(), base.greaterThanEqual(.5));

const kit: EyesKit & { mirrors: Set<AnyNode> } = {
  mirrors: new Set(),
  plain(options, level) {
    // Its light is its colour: no lamp is on it.
    const material = new PlainMaterial({ ...options, lights: false } as THREE.MeshBasicMaterialParameters);
    material.level = level;
    return material as unknown as THREE.MeshBasicMaterial;
  },
  sill(n) {
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const at: AnyNode = uv(), up = at.y.oneMinus();
    const spill = up.pow(3).add(up.pow(1.3).mul(.5)).mul(smoothstep(0, .08, at.x)).mul(smoothstep(1, .92, at.x));
    const off = at.x.sub(now(() => n.feet.value)).mul(n.wide.value), soft = at.y.mul(.07).add(.05);
    const shoe = (side: number): AnyNode => smoothstep(soft.mul(.6), soft.mul(1.5), off.add(side).abs()).oneMinus();
    const feet: AnyNode = (max as AnyNode)(shoe(-.1), shoe(.1));
    material.colorNode = vec3(.86, .72, .5).mul(spill).mul(now(() => n.light.value)).mul(feet.mul(now(() => n.shade.value)).mul(.96).oneMinus());
    return material;
  },
  cloth(options, shape) {
    const material = new THREE.MeshBasicNodeMaterial({ fog: false, ...options });
    const x = now(() => shape.him.x), tall = now(() => shape.him.y), z = now(() => shape.him.z), wx = now(() => shape.way.x), wz = now(() => shape.way.y), soft = now(() => shape.soft);
    const eye: AnyNode = cameraPosition, ray = (positionWorld as AnyNode).sub(eye);
    const t = x.sub(eye.x).mul(wx).add(z.sub(eye.z).mul(wz)).div(ray.x.mul(wx).add(ray.z.mul(wz)).max(.02));
    const side = eye.x.add(ray.x.mul(t)).sub(x).mul(wz).sub(eye.z.add(ray.z.mul(t)).sub(z).mul(wx)).abs(), up = eye.y.add(ray.y.mul(t));
    const parts = SHAPE.map(([middle, wide, high, r]): AnyNode => {
      const dx = side.sub(wide - r), dy = up.sub(tall.mul(middle)).abs().sub(tall.mul(high)).add(r);
      return (length as AnyNode)(vec2(dx.max(0), dy.max(0))).add(dx.max(dy).min(0)).sub(r);
    });
    const inside = smoothstep(soft.negate(), soft, parts.reduce((a, b) => (min as AnyNode)(a, b))).oneMinus();
    material.colorNode = (materialColor as AnyNode).mul(inside.mul(now(() => shape.strength)).oneMinus());
    return material as unknown as THREE.MeshBasicMaterial;
  },
  mirror(geometry, around) {
    const picture: AnyNode = reflector({ bounces: false }), base = picture.reflector;
    // The whole mirrored view, its long side MIRROR.laptop.
    base._updateResolution = (target: THREE.RenderTarget, renderer: THREE.WebGPURenderer) => {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2()), share = MIRROR.laptop / Math.max(size.x, size.y, 1);
      target.setSize(Math.max(64, Math.round(size.x * share)), Math.max(64, Math.round(size.y * share)));
    };
    const draw = base.updateBefore.bind(base);
    // M-203: only the part of it the glass shows is drawn, pixel for pixel the same (the phones': webglMirror in world.ts).
    const corners = cornersOf(geometry);
    base.updateBefore = (frame: { renderer: THREE.WebGPURenderer }) => {
      let done;
      const { renderer } = frame, render = renderer.render;
      renderer.render = (what, eye) => {
        // Its own drawing alone: a lamp's shadow map is drawn from inside it, the same way.
        renderer.render = render;
        const target = renderer.getRenderTarget()!, { width, height } = target;
        const part = base.forceUpdate ? undefined : mirrorPart(corners, glass.matrixWorld, eye, width, height);
        // (Counted from the top here.)
        if (part) { target.viewport.set(part.x, height - part.y - part.h, part.w, part.h); target.scissor.copy(target.viewport); target.scissorTest = true; eye.projectionMatrix.premultiply(part.crop); }
        try { return render.call(renderer, what, eye); } finally { target.viewport.set(0, 0, width, height); target.scissor.set(0, 0, width, height); target.scissorTest = false; }
      };
      try { around(() => { done = draw(frame); }); } finally { renderer.render = render; }
      return done;
    };
    const material = new THREE.MeshBasicNodeMaterial({ fog: false });
    const seen: AnyNode = picture.rgb, tint = uniform(new THREE.Color(MIRROR.tint));
    material.colorNode = vec4(overlay(seen.r, tint.r), overlay(seen.g, tint.g), overlay(seen.b, tint.b), 1);
    const glass = new THREE.Mesh(geometry, material);
    glass.add(picture.target);
    kit.mirrors.add(base);
    return { glass, dispose() { kit.mirrors.delete(base); picture.dispose(); letGo(glass); geometry.dispose(); material.dispose(); } };
  },
};

/** Undefined when this browser has no WebGPU after all. After `use()` every material made is one of this page's (the flat is
 *  loaded ahead of the round), until `close()`. */
export async function openEyes() {
  const canvas = document.createElement('canvas');
  const renderer = await createGpuRenderer(canvas);
  if (!(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend) { renderer.dispose(); return undefined; }
  let left = false, used = false;
  return {
    renderer, canvas, kit: gpuKit,
    lost: (renderer.backend as { device?: { lost?: Promise<{ reason?: string }> } }).device?.lost,
    look: (world: ReturnType<typeof createWorld>, camera: THREE.PerspectiveCamera, layer: number) => createLook(renderer, world, camera, layer),
    use() {
      used = true;
      EYES.on = true;
      usePersonKit(personKit);
      useGrannyKit(grannyKit);
      useEyesKit(kit);
    },
    /** The page goes back to WebGL (or to the lobby). */
    close() {
      if (left) return;
      left = true;
      renderer.dispose();
      if (!used) return;
      EYES.on = false;
      (EYES.flat as AnyNode).setLights([]);
      usePersonKit(undefined);
      useGrannyKit(undefined);
      useEyesKit(undefined);
    },
  };
}
export type Eyes = NonNullable<Awaited<ReturnType<typeof openEyes>>>;

/** The outline: `R` where its target is seen, `G` its whole shape; the rim is what lies next to the one and outside the other. */
function createRim(layer: number) {
  const target = new THREE.RenderTarget(1, 1, { depthBuffer: false });
  const texel = uniform(new THREE.Vector2()), colour = uniform(new THREE.Color()), level = uniform(0), width = uniform(1);
  const camera = new THREE.PerspectiveCamera();
  camera.layers.set(layer);
  const materials: THREE.Material[] = [];
  return {
    target, texel, colour, level, width, camera,
    mask(depth: AnyNode, side: THREE.Side) {
      const material = new THREE.MeshBasicNodeMaterial({ side, depthTest: false, depthWrite: false, fog: false, transparent: true, lights: false } as THREE.MeshBasicMaterialParameters);
      Object.assign(material, { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
      const behind: AnyNode = (perspectiveDepthToViewZ as AnyNode)(depth.sample(screenUV).r, now(() => camera.near), now(() => camera.far));
      // 3 cm of grace: the shapes are not quite the drawn ones.
      material.colorNode = vec4((positionView as AnyNode).z.add(.03).greaterThan(behind).select(float(1), float(0)), 1, 0, 1);
      materials.push(material);
      return material;
    },
    /** Over the finished picture. */
    over(seen: AnyNode): AnyNode {
      const at: AnyNode = screenUV, near = (r: number, a: number): AnyNode => texture(target.texture, at.add(vec2(Math.cos(a) * r, Math.sin(a) * r).mul(texel).mul(width))).r;
      let edge: AnyNode = float(0);
      for (let i = 0; i < 12; i++) edge = (max as AnyNode)(edge, near(i % 2 ? 1 : .55, i * Math.PI / 6));
      const rim = edge.mul(texture(target.texture, at).g.oneMinus()).mul(level);
      return mix(seen, colour, rim.clamp());
    },
    dispose() { target.dispose(); for (const material of materials) material.dispose(); },
  };
}

function createLook(renderer: THREE.WebGPURenderer, world: ReturnType<typeof createWorld>, camera: THREE.PerspectiveCamera, layer: number) {
  const { scene } = world, rim = createRim(layer);
  (EYES.flat as AnyNode).setLights([world.keyLight]);
  scene.matrixWorldAutoUpdate = false;
  const wall = createGpuWall(renderer, scene, [camera], { over: rim.over });
  const depth = wall.depth(0), masks = new Map<THREE.Side, THREE.Material>();
  const maskOf = (side: THREE.Side) => { if (!masks.has(side)) masks.set(side, rim.mask(depth, side)); return masks.get(side)!; };
  let whole = true, asked = false;
  /** A round left while its shaders compile still comes to its first draw (as in wall.ts): nothing of it may run again. */
  let left = false;
  function outline() {
    const { background } = scene;
    camera.updateMatrixWorld();
    rim.camera.near = camera.near;
    rim.camera.far = camera.far;
    rim.camera.projectionMatrix.copy(camera.projectionMatrix);
    rim.camera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    rim.camera.matrixWorldAutoUpdate = false;
    rim.camera.matrixWorld.copy(camera.matrixWorld);
    rim.camera.matrixWorldInverse.copy(camera.matrixWorldInverse);
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(rim.target);
    renderer.render(scene, rim.camera);
    renderer.setRenderTarget(null);
    scene.background = background;
  }
  function draw() {
    if (left) return;
    scene.updateMatrixWorld();
    wall.draw(0, whole);
    if (asked) outline();
    rim.level.value = asked ? rim.level.value : 0;
    asked = false;
    wall.present();
  }
  return {
    draw,
    /** `width`, `height`: the drawing's pixels. */
    resize(width: number, height: number) {
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      rim.target.setSize(width, height);
      rim.texel.value.set(1 / width, 1 / height);
      wall.configure(QUALITIES.high, [{ x: 0, y: 0, w: width, h: height }], width, height);
    },
    /** False: without the reflections and the corner shadows (both graphs are built at the start). */
    set whole(on: boolean) { whole = on; },
    /** outline.ts: what it draws its targets with, and how the rim looks in this frame. */
    rim: {
      mask: maskOf,
      show(colour: string, level: number, width: number) {
        asked = true;
        rim.colour.value.set(colour).convertLinearToSRGB();
        rim.level.value = level;
        rim.width.value = width;
      },
    },
    /** Every shader of the round, behind the loading. */
    async prepare() {
      const loop = (renderer as AnyNode)._animation.getAnimationLoop();
      await renderer.setAnimationLoop(null);
      try {
        await world.prepare(renderer, camera, null, () => wall.warm(), () => {
          if (left) return;
          // The mirrors draw everything too, whichever way they face.
          const culled: THREE.Object3D[] = [];
          scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
          for (const mirror of kit.mirrors) mirror.forceUpdate = true;
          wall.draw(0, true);
          wall.draw(0, false);
          // The outlines are hidden until somebody or something is in reach, and WebGPU builds nothing for what is hidden.
          const hidden: THREE.Object3D[] = [], only = 1 << layer, stand = new THREE.Mesh(new THREE.PlaneGeometry(.01, .01), maskOf(THREE.FrontSide));
          stand.layers.set(layer);
          stand.frustumCulled = false;
          scene.add(stand);
          stand.updateMatrixWorld();
          scene.traverse((o) => {
            if (o.layers.mask === only) for (let at: THREE.Object3D | null = o; at; at = at.parent) if (!at.visible) { hidden.push(at); at.visible = true; }
          });
          outline();
          for (const o of hidden) o.visible = false;
          stand.removeFromParent();
          stand.geometry.dispose();
          wall.present();
          for (const o of culled) o.frustumCulled = true;
        });
      } finally { if (!left && loop) await renderer.setAnimationLoop(loop); }
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    },
    dispose() { left = true; wall.dispose(); rim.dispose(); },
  };
}
export type Look = ReturnType<typeof createLook>;
