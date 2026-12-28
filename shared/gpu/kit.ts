// The TV's WebGPU kit (M-021 step 5): node materials for the realistic apartment and the probe capture tools,
// handed to shared/level/model.ts so the shared loader never imports three/webgpu (the phones load it too).
//   baked      lightmap for all diffuse light + reflections from its room's probe only, box-projected onto the
//              room's walls (the WebGL path does the same with onBeforeCompile in model.ts / probes.ts)
//   probeLit   unbaked parts (door leaves, pieces without a lightmap UV): diffuse light and reflections from a probe
// Probe swaps (light switches) only change a PMREMNode's texture: no shader rebuild mid-round.
import * as THREE from 'three/webgpu';
import {
  cameraWorldMatrix, materialLightMap, materialReference, normalView, normalWorld, pmremTexture, positionViewDirection, positionWorld,
  atan, cameraPosition, dot, float, mix, roughness, smoothstep, step, texture, uniform, vec2, vec3,
  Fn, If, positionView, vec4, uv, positionGeometry, normalWorldGeometry,
} from 'three/tsl';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type DoorLight, KEY_SHADE, type ThreeRenderer, type TvKit } from '../level/model.ts';
import type { ProbeBox } from '../level/probes.ts';
import { PANE, PANE_COLD, SNOW, SNOW_TIME, VIEW, VIEW_NIGHT } from '../level/view.ts';
import { leafLight, GLASS_NIGHT, AMBIENT, BEAM, BEAMS, BOUNCE, eyesNight, fill, LANTERN, LANTERN_ROOM, NIGHT_STUDIO, TONE, TORCH_ANGLE, type RoomLight } from '../level/look.ts';
import { LIGHT } from '../level/lighting.ts';
import { CAST, CAST_MAP, CAST_MIST, CAST_SOFT, CAST_TAPS, type RoomCast } from '../level/cast.ts';
import { SCREEN, type RoomScreen } from '../level/screens.ts';
import { live, shared, sharedBy } from './still.ts';
import { nodeMaterials } from '../fx/nodes.ts';
import { EYES, torchLight, spread, beam } from './torch.ts';
import { smoothView, type Surface, surface } from './surface.ts';

type Builder = { context: Record<string, unknown> };
type PMREM = ReturnType<typeof pmremTexture>;
// TSL's typings track GLSL types per node; this mixes a material reference into vector maths.
type AnyNode = any;
/** M-152: view.ts WEATHER, the same sums. */
const snowHash = (p: AnyNode): AnyNode => { const a: AnyNode = vec3(p.x, p.y, p.x).mul(.1031).fract(), q: AnyNode = a.add(dot(a, a.yzx.add(33.33))); return q.x.add(q.y).mul(q.z).fract(); };
const snowNoise = (p: AnyNode): AnyNode => {
  const i: AnyNode = p.floor().toVar(), g: AnyNode = p.fract().toVar(), u: AnyNode = g.mul(g).mul(float(3).sub(g.mul(2))).toVar();
  return (mix as AnyNode)(mix(snowHash(i), snowHash(i.add(vec2(1, 0))), u.x), mix(snowHash(i.add(vec2(0, 1))), snowHash(i.add(vec2(1, 1))), u.x), u.y);
};
const weather = (view: AnyNode, d: AnyNode, side: AnyNode, night: AnyNode): AnyNode => (Fn as AnyNode)(() => {
  const out: AnyNode = vec3(view).toVar(), on: AnyNode = live(1, () => LIGHT.snow.value), t: AnyNode = live(0, () => SNOW_TIME.value), cold: AnyNode = live(0, () => PANE_COLD.value);
  (If as AnyNode)(on.greaterThan(0), () => {
    const a: AnyNode = (vec2 as AnyNode)(atan(d.z.mul(side), d.x.abs().max(1e-4)), d.y.div(d.xz.length().max(1e-4))).toVar(), eye: AnyNode = (vec2 as AnyNode)((cameraPosition as AnyNode).z.mul(side), cameraPosition.y);
    const flakes: AnyNode = float(0).toVar();
    SNOW.layers.forEach(([cells, fall, size, solid, far], n) => {
      const b: AnyNode = a.add(eye.div(far)).add(n * 3.7).toVar(), x: AnyNode = b.x.mul(cells).add(t.mul(.6).add(b.y.mul(5)).sin().mul(.3)).toVar(), column: AnyNode = x.floor().toVar();
      const y: AnyNode = b.y.mul(cells).add(t.mul(fall * cells).mul(snowHash(vec2(column, 3)).mul(.4).add(.8))).add(snowHash(vec2(column, 7)).mul(9)).toVar();
      const c: AnyNode = vec2(column, y.floor()).toVar(), o: AnyNode = vec2(snowHash(c.add(11)), snowHash(c.add(29))).mul(.5).add(.25);
      flakes.assign(flakes.max(step(.4, snowHash(c)).mul(smoothstep(size * .3, size, vec2(x.fract(), y.fract()).sub(o).length()).oneMinus()).mul(solid)));
    });
    out.assign(mix(out, mix(vec3(...SNOW.day), vec3(...SNOW.night), night), flakes));
    const pane: AnyNode = uv(), at: AnyNode = positionWorld, reach: AnyNode = mix(float(PANE.reach[0]), PANE.reach[1], cold).toVar();
    const edge: AnyNode = pane.x.min(pane.x.oneMinus()).mul(1.3).min(pane.y.min(pane.y.oneMinus().mul(1.8)));
    const grain: AnyNode = snowNoise(at.zy.mul(9)).mul(.5).add(snowNoise(vec2(at.z.add(at.y).mul(60), at.z.sub(at.y).mul(14))).mul(.3)).add(snowNoise(at.zy.mul(130)).mul(.2)).toVar();
    const frost: AnyNode = cold.mul(smoothstep(reach.mul(.25), reach, edge.add(grain.sub(.5).mul(reach).mul(1.3))).oneMinus()).mul(grain.mul(.4).add(.6));
    out.assign(mix(out, mix(vec3(...PANE.day), vec3(...PANE.night), night), frost.mul(PANE.most)));
  });
  return out;
})();
/** M-040: 1 in acts 1-2, 0 in act 3. */
const newLookNow = shared(0, () => TONE.value);
const glassNow = sharedBy<{ value: number }>(() => 1, (glass) => glass.value === 1 ? GLASS_NIGHT.dark * BOUNCE.level.value : glass.value ? GLASS_NIGHT.lit : 1);

/** M-040: three scales a probe in a node by the scene's environment intensity, which is the studio fill of the people
 *  (look.ts): metal, mirrors and doors showed a third of their room's light. In acts 1-2 a probe counts in full, as
 *  on WebGL. A number per render: the flip compiles nothing. Rough paint and wood keep the third: in full it laid a
 *  grey veil on them that the reference pictures do not have. */
/** M-062: a player's page lets less of the studio into act 3 (look.ts NIGHT_STUDIO); the rooms' reflections stay as strong. */
const nightNow = shared(1, () => TONE.value ? 1 : AMBIENT.horrorEnvironment / NIGHT_STUDIO);
const nightGain = (light: AnyNode): AnyNode => EYES.on ? light.mul(nightNow()) : light;
const fillNow = shared(1, () => TONE.value ? 1 / fill().environment : 1);
const probeGain = (): AnyNode => nightGain(mix(fillNow(), 1, smoothstep(.4, .7, roughness)));

/** Reflections only: the environment's diffuse term goes into a throwaway variable (the lightmap is the diffuse
 *  light of a baked surface; the probe's irradiance on top lit floors twice). */
class RadianceOnly extends THREE.EnvironmentNode {
  setup(builder: THREE.NodeBuilder) {
    const context = (builder as unknown as Builder).context;
    const irradiance = context.iblIrradiance;
    context.iblIrradiance = vec3(0).toVar();
    try {
      return super.setup(builder as any);
    } finally {
      context.iblIrradiance = irradiance;
    }
  }
}

/** World-space direction from the probe to where this fragment's reflection ray leaves the room box (box
 *  projection), so reflections line up with the walls. Same as the WebGL path (PROBE_PARALLAX in probes.ts applied
 *  after three's own roughness bend): the mirror direction is bent toward the normal by roughness^4 first, so matte
 *  surfaces sample the probe around their normal, not the walls and windows along the mirror ray. */
function boxProjected(box: ProbeBox, bare = false) {
  const probe = uniform(box.position), lo = uniform(box.min), hi = uniform(box.max);
  // M-040, acts 1-2: what hangs outside the room's box (the mirror on the hall's divider) looks from the box's edge:
  // from outside it saw only the back of its own wall, black.
  const newLook: AnyNode = box.glass ? uniform(1) : newLookNow();
  const at: AnyNode = mix(positionWorld, positionWorld.clamp(lo, hi), newLook);
  // M-149, `bare`: a clear coat, smooth over the bumps.
  const mirror = positionViewDirection.negate().reflect(bare ? smoothView : normalView);
  const r = (bare ? mirror : roughness.pow4().mix(mirror, normalView)).normalize().transformDirection(cameraWorldMatrix);
  // No division by an exact zero component: |r| at least 1e-5, keeping its sign (sign(0) counts as +).
  const d = r.abs().max(1e-5).mul(r.sign().add(.5).sign());
  const far = hi.sub(at).div(d).max(lo.sub(at).div(d));
  const t = far.x.min(far.y).min(far.z).max(0);
  return at.add(r.mul(t)).sub(probe).normalize();
}

/** M-040, acts 1-2: the bake has the lamp's light already, so the key light only takes light away from a baked surface
 *  where something that moves stands in it (the WebGL path does the same: model.ts keyShades). In the old picture it
 *  adds its light, as before. `newLook` is a uniform: the flip compiles nothing. */
/** The lamps' reflection in acts 1-2: a ball of `radius` metres, `gain` times the key's candela (which was set for the
 *  floor's light, not for looking at the lamp), its warm colour `white` of the way back to white, as a bulb looks. */
const LAMP = { radius: .25, gain: 4, white: .6 };
class ShadedByKey extends THREE.PhysicalLightingModel {
  shade: AnyNode = null;
  direct(data: AnyNode, builder: AnyNode) {
    const { lightNode, lightDirection } = data;
    const newLook: AnyNode = newLookNow();
    if (lightNode?.baseColorNode) {
      const mean = (c: AnyNode) => dot(c, vec3(1 / 3));
      // The key's colour with and without its shadow. `lightColor` has the shadow in it already (0 in the middle of
      // one), so the cone and the distance are worked out again from the colour without it.
      const seen: AnyNode = mean(lightNode.colorNode).div(mean(lightNode.baseColorNode).max(1e-5)).clamp(0, 1);
      const own = lightNode.colorNode;
      lightNode.colorNode = lightNode.baseColorNode;
      const full = mean(lightNode.setupDirect(builder).lightColor);
      lightNode.colorNode = own;
      const at = full.mul(normalView.dot(lightDirection).clamp());
      const share = at.div(at.add(KEY_SHADE.half)).mul(KEY_SHADE.most);
      this.shade = float(1).sub(share.mul(newLook).mul(seen.oneMinus())).toVar();
    }
    // Its highlight stays (the lamp's reflection on a floor); its diffuse light is in the bake.
    const { directDiffuse, directSpecular } = data.reflectedLight, before = directDiffuse.toVar();
    if (!lightNode?.baseColorNode) {
      super.direct(data, builder);
      directDiffuse.assign(mix(directDiffuse, before, newLook));
      return;
    }
    // A lamp is not a point: towards the mirror ray, the nearest point of a ball LAMP.radius wide (Karis's representative
    // point), so a floor shows a soft patch as large as in the reference pictures, not a small orange dot.
    const shine = directSpecular.toVar(), to: AnyNode = lightNode.getLightVector(builder);
    const mirror = positionViewDirection.negate().reflect(normalView), off = mirror.mul(to.dot(mirror)).sub(to);
    const near = to.add(off.mul(off.length().max(1e-4).reciprocal().mul(LAMP.radius).min(1)));
    super.direct({ ...data, lightDirection: (mix as AnyNode)(to, near, newLook).normalize() }, builder);
    directDiffuse.assign(mix(directDiffuse, before, newLook));
    const alpha = roughness.mul(roughness).max(1e-3), wide = alpha.add(float(LAMP.radius / 2).div(to.length())).min(1);
    const white = mix(vec3(1), dot(data.lightColor, vec3(1 / 3)).div(data.lightColor.max(1e-5)), LAMP.white);
    const lamp = directSpecular.sub(shine).mul(alpha.div(wide).pow(2)).mul(white).mul(LAMP.gain);
    directSpecular.assign(mix(directSpecular, shine.add(lamp), newLook));
  }
  indirectDiffuse(builder: AnyNode) {
    super.indirectDiffuse(builder);
    if (this.shade) builder.context.reflectedLight.indirectDiffuse.mulAssign(this.shade);
  }
}

/** M-040, acts 1-2: what falls on a door leaf or its jamb, each side its own room's measured light (model.ts). */
const firstSide = sharedBy<DoorLight>(() => new THREE.Vector3(), (door) => door.first.value), secondSide = sharedBy<DoorLight>(() => new THREE.Vector3(), (door) => door.second.value);
const leafNow = shared(0, () => leafLight()), doorNight = sharedBy<DoorLight>(() => 1, (door) => door.night.value < 1 ? eyesNight('doors') : 1);
function doorIrradiance(door: DoorLight): AnyNode {
  const first = firstSide(door), second = secondSide(door);
  const side: AnyNode = (positionWorld as AnyNode).dot(vec3(door.plane.x, door.plane.y, door.plane.z)).add(door.plane.w)
    // M-130: a face belongs to the room it looks into: a third of the hall's light was on the inside of a shut door.
    .add((normalWorld as AnyNode).dot(vec3(door.plane.x, door.plane.y, door.plane.z)).mul(.06));
  return mix(first as AnyNode, second as AnyNode, smoothstep(-.05, .05, side)).mul(Math.PI);
}
/** M-110: the others' torches (look.ts BEAM_GLSL), on a surface that looks to them. */
const torches = Array.from({ length: BEAMS }, (_, i) => {
  const four = (of: { value: THREE.Vector4[] }) => shared(new THREE.Vector4(), () => of.value[i]);
  return { at: four(BEAM.at), way: four(BEAM.to), area: four(BEAM.area), side: shared(0, () => BEAM.side.value[i]), level: shared(0, () => i < BEAM.count.value ? 1 : 0) };
});
const formed = shared(1, () => LIGHT.torch.value);
function beamed(): AnyNode {
  const here: AnyNode = positionWorld;
  let sum: AnyNode = float(0);
  for (let i = 0; i < BEAMS; i++) {
    const torch = torches[i], at = torch.at(), way = torch.way(), area = torch.area(), side = torch.side(), level = torch.level();
    const to: AnyNode = here.sub(at.xyz), far: AnyNode = to.length(), along: AnyNode = to.dot(way.xyz);
    const form: AnyNode = spread(far.mul(far).sub(along.mul(along)).max(0).sqrt().div(along.max(1e-3))).mul(step(1e-3, along));
    const inside: AnyNode = step(area.x, here.x).mul(step(area.y, here.z)).mul(step(here.x, area.z)).mul(step(here.z, area.w));
    const round: AnyNode = (smoothstep(side.mul(.6), side.add(1e-3), far.mul(far).sub(along.mul(along)).max(0).sqrt()) as AnyNode).oneMinus().mul(step(1e-3, side));
    sum = sum.add(level.mul(at.w).mul(inside.max(round)).mul(mix(smoothstep(.82, .95, along.div(far.max(1e-3))), form, formed())).mul((smoothstep(way.w.add(.2), way.w.add(.6), along) as AnyNode).oneMinus())
      .div(far.mul(far).mul(.12).add(1)).mul((normalWorld as AnyNode).dot(way.xyz).mul(-.7).add(.3).max(0)));
  }
  return vec3(1, .95, .84).mul(sum);
}
/** The torch's bounce (look.ts BOUNCE_GLSL) as irradiance. */
/** M-109: the coloured lamp's light (look.ts LANTERN_GLSL). */
const lanternAt = shared(new THREE.Vector3(), () => LANTERN.at.value), lanternColour = shared(new THREE.Color(), () => LANTERN.colour.value);
export function lantern(at: AnyNode, n: AnyNode): AnyNode {
  const from: AnyNode = lanternAt(), colour: AnyNode = lanternColour();
  const inside = ([x, z, X, Z]: readonly number[]): AnyNode => step(x, at.x).mul(step(at.x, float(X))).mul(step(z, at.z)).mul(step(at.z, float(Z)));
  const [a, b, z] = LANTERN_ROOM.wall, across = from.x.add(at.x.sub(from.x).mul(from.z.oneMinus().add(z - 1)).div(at.z.sub(from.z).max(1e-3)));
  const shade = smoothstep(0, .1, at.z.sub(z)).mul(smoothstep(a - .08, a + .08, across)).mul(smoothstep(b - .08, b + .08, across).oneMinus());
  const to: AnyNode = from.sub(at), far: AnyNode = to.dot(to);
  return colour.mul(inside(LANTERN_ROOM.south).max(inside(LANTERN_ROOM.north))).mul(shade.oneMinus()).mul(n.dot(to).div(far.max(1e-4).sqrt()).mul(.75).add(.25).max(0)).div(far.mul(.3).add(.35));
}
const bounceAt = shared(new THREE.Vector3(), () => BOUNCE.at.value), bounceLevel = shared(0, () => BOUNCE.level.value);
function bounced(): AnyNode {
  const from: AnyNode = bounceAt(), level: AnyNode = bounceLevel();
  const to: AnyNode = from.sub(positionWorld), far: AnyNode = to.dot(to);
  return vec3(1, .95, .88).mul(level).mul((normalWorld as AnyNode).dot(to).div(far.max(1e-4).sqrt()).mul(.4).add(.6)).div(far.mul(.6).add(1)).add(beamed()).add(lantern(positionWorld, normalWorld)).mul(Math.PI);
}
/** M-148: the light of the room's window (cast.ts CAST_GLSL, the same sums). */
const castInto = sharedBy<RoomCast>(() => new THREE.Matrix4(), (cast) => cast.into.value), castLight = sharedBy<RoomCast>(() => new THREE.Color(0, 0, 0), (cast) => cast.light.value);
const castWay = sharedBy<RoomCast>(() => new THREE.Vector3(), (cast) => cast.way.value), castTile = sharedBy<RoomCast>(() => new THREE.Vector2(), (cast) => cast.tile.value), castSoft = shared(new THREE.Vector2(), () => CAST_SOFT.value);
function windowCast(cast: RoomCast): AnyNode {
  const light: AnyNode = castLight(cast), tile: AnyNode = castTile(cast), soft: AnyNode = castSoft();
  return (Fn as AnyNode)(() => {
    const sum: AnyNode = float(0).toVar();
    (If as AnyNode)(light.b.greaterThan(0), () => {
      const p: AnyNode = castInto(cast).mul(vec4(positionWorld, 1)).xyz.toVar(), facing: AnyNode = (normalWorld as AnyNode).dot(castWay(cast)).negate().add(CAST.round).div(1 + CAST.round).toVar();
      // By day: one lookup in the blurred copy (its first row is the lowest).
      const { size, edge, least, fade, leak } = CAST.mist, whole = size + 2 * edge, near: AnyNode = p.xy.mul(size).add(edge).div(whole).clamp(.004, .996);
      (If as AnyNode)(soft.x.lessThan(0).and(facing.greaterThan(0)).and(p.z.lessThan(1)), () => {
        const seen: AnyNode = (texture(CAST_MIST.value, vec2(tile.x.add(near.x.mul(tile.y)), near.y)) as AnyNode).level(0).rg.toVar();
        const past: AnyNode = p.z.sub(.5).sub(seen.r).max(0), varies: AnyNode = seen.g.sub(seen.r.mul(seen.r)).max(least);
        const on = (at: AnyNode): AnyNode => smoothstep(-fade, fade, at.sub(.5).abs().negate().add(.5));
        sum.assign(smoothstep(leak, 1, varies.div(varies.add(past.mul(past)))).mul(facing).mul(on(p.x)).mul(on(p.y)));
      });
      const wide: AnyNode = soft.y.mul(p.z).mul(CAST.far).add(soft.x).div(CAST.size).toVar();
      (If as AnyNode)(soft.x.greaterThan(0).and(facing.greaterThan(0)).and(p.z.lessThan(1)).and(p.x.sub(.5).abs().max(p.y.sub(.5).abs()).lessThan(wide.add(.5))), () => {
        for (const [x, y] of CAST_TAPS) {
          const q: AnyNode = p.xy.add(vec2(x, y).mul(wide)).toVar(), inside: AnyNode = step(vec2(0), q).mul(step(q, vec2(1)));
          // A picture taken here has its first row at the top.
          const seen: AnyNode = (texture(CAST_MAP.value, vec2(tile.x.add(q.x.clamp(.002, .998).mul(tile.y)), q.y.oneMinus())) as AnyNode).level(0);
          sum.addAssign(inside.x.mul(inside.y).mul(step(p.z.sub(CAST.bias / CAST.far), seen.r.add(seen.g.div(255)))));
        }
        sum.mulAssign(facing.div(CAST_TAPS.length));
      });
    });
    return light.mul(sum);
  })();
}
/** M-148: the light of the room's TV (screens.ts SCREEN_GLSL, the same sums). */
const screenAt = sharedBy<RoomScreen>(() => new THREE.Vector3(), (it) => it.at.value), screenWay = sharedBy<RoomScreen>(() => new THREE.Vector3(), (it) => it.way.value);
const screenLight = sharedBy<RoomScreen>(() => new THREE.Color(0, 0, 0), (it) => it.light.value), screenArea = sharedBy<RoomScreen>(() => 1, (it) => it.area.value);
function screenCast(it: RoomScreen): AnyNode {
  const area: AnyNode = screenArea(it), from: AnyNode = screenAt(it).sub(positionWorld), far: AnyNode = from.dot(from), to: AnyNode = from.div(far.max(1e-4).sqrt());
  return screenLight(it).mul(area).mul(to.dot(screenWay(it)).negate().max(0)).mul((normalWorld as AnyNode).dot(to).add(SCREEN.soft).div(1 + SCREEN.soft).max(0)).div(far.mul(Math.PI).add(area));
}
class OnDoor extends ShadedByKey {
  door!: DoorLight;
  /** A jamb's lightmap has the torch's bounce already. */
  baked = false;
  indirectDiffuse(builder: AnyNode) {
    const newLook: AnyNode = newLookNow(), { irradiance, iblIrradiance } = builder.context;
    irradiance.assign(mix(this.baked ? irradiance : irradiance.add(bounced()), doorIrradiance(this.door), newLook).add(this.baked ? 0 : doorIrradiance(this.door).mul(leafNow())).add(beamed().mul(Math.PI).mul(newLook)));
    iblIrradiance.mulAssign(newLook.oneMinus());
    // M-113: a leaf between two dark rooms, on a player's page (`night` is 1 where a lamp is on).
    if (EYES.on && !this.baked) iblIrradiance.mulAssign(doorNight(this.door));
    super.indirectDiffuse(builder);
  }
}
const onDoor = (door: DoorLight, baked = false) => Object.assign(new OnDoor(), { door, baked });

/** M-149: the clear coat over a surface, for its probe. */
function layered(m: BakedMaterial | ProbeLitMaterial, probe: THREE.Texture) {
  const box = m instanceof BakedMaterial ? m.box : undefined;
  m.coat = m.surface?.layer?.(probe, box ? boxProjected(box, true) : (positionViewDirection as AnyNode).negate().reflect(smoothView).transformDirection(cameraWorldMatrix));
}
const curveOf = sharedBy<RoomLight>(() => 1, (light) => light.curve.value), tintOf = sharedBy<RoomLight>(() => new THREE.Color(1, 1, 1), (light) => light.tint.value), capOf = sharedBy<RoomLight>(() => 0, (light) => light.cap.value);
function litOf(light: RoomLight): AnyNode {
  const texel: AnyNode = (materialLightMap as AnyNode).div(materialReference('lightMapIntensity', 'float')).max(0);
  const lit: AnyNode = texel.pow(vec3(curveOf(light))).mul(tintOf(light));
  // Reflections are built where three swaps every picture's coordinates for the reflection's direction: not this one's.
  return lit.div(lit.mul(capOf(light)).add(1)).context({ getUV: null, getTextureLevel: null });
}
class BakedMaterial extends THREE.MeshStandardNodeMaterial {
  probe: PMREM | null = null;
  box!: ProbeBox;
  light!: RoomLight;
  door?: DoorLight;
  surface?: Surface;
  coat?: ReturnType<NonNullable<Surface['layer']>>;
  /** Rooms differ only in uniforms the lightmap node reads: keep their builds apart (they would share one). */
  customProgramCacheKey() {
    return super.customProgramCacheKey() + '|look:' + this.light.id + (this.box.glass ? '|glass' : '') + (this.door ? '|door:' + this.door.plane.toArray().join() : '');
  }
  setupLightingModel() {
    return this.door ? onDoor(this.door, true) : new ShadedByKey();
  }
  /** M-062: a player's torch. */
  setupLighting(builder: THREE.NodeBuilder) {
    const own: AnyNode = super.setupLighting(builder), light: AnyNode = this.coat ? own.add(this.coat.light.mul(this.lightMap ? this.surface!.seen(litOf(this.light)) : 1)) : own;
    return EYES.on ? light.add(torchLight(true)) : light;
  }
  setupEnvironment() {
    if (!this.probe) return null;
    const bare: AnyNode = (this.probe as AnyNode).mul(probeGain()), { glass } = this.box, seen = this.surface && this.lightMap ? bare.mul(this.surface.seen(litOf(this.light))) : bare;
    return new RadianceOnly(glass ? seen.mul(glassNow(glass)) : seen);
  }
  /** M-025 step 1: the lightmap through the room's curve (look.ts), as on the phones and the WebGL path. The
   *  uniforms follow the shared values every render: the flip changes numbers, not the pipeline. */
  setupLightMap(builder: THREE.NodeBuilder): THREE.Node {
    if (!(builder as unknown as { material: THREE.Material & { lightMap?: unknown } }).material.lightMap) return null as unknown as THREE.Node;
    // As light: the lightmap's own scale is in `intensity`.
    const light: AnyNode = litOf(this.light).mul(materialReference('lightMapIntensity', 'float')).add(bounced()).add(windowCast(this.light.cast).add(screenCast(this.light.screen)).mul(Math.PI));
    return new THREE.IrradianceNode(this.surface ? light.mul(this.surface.relief) : light);
  }
}

class ProbeLitMaterial extends THREE.MeshStandardNodeMaterial {
  probe: PMREM | null = null;
  door?: DoorLight;
  surface?: Surface;
  coat?: ReturnType<NonNullable<Surface['layer']>>;
  customProgramCacheKey() {
    return super.customProgramCacheKey() + (this.door ? '|door:' + this.door.plane.toArray().join() : '');
  }
  setupLightingModel() {
    return this.door ? onDoor(this.door) : super.setupLightingModel();
  }
  setupLighting(builder: THREE.NodeBuilder) {
    const own: AnyNode = super.setupLighting(builder), light: AnyNode = this.coat ? own.add(this.coat.light.mul(this.door ? .35 : .2)) : own;
    return EYES.on ? light.add(torchLight(true)) : light;
  }
  setupEnvironment(builder: THREE.NodeBuilder) {
    return this.probe ? new THREE.EnvironmentNode((this.probe as AnyNode).mul(probeGain())) : super.setupEnvironment(builder);
  }
}

/** The source's standard properties (colour, maps, lightmap, emission...) onto a node material. */
function copyStandard<T extends THREE.MeshStandardNodeMaterial>(target: T, source: THREE.MeshStandardMaterial) {
  THREE.MeshStandardMaterial.prototype.copy.call(target as unknown as THREE.MeshStandardMaterial, source);
  if (EYES.on) target.lightsNode = EYES.flat;
  return target;
}

/** three's light nodes update their colour, intensity and cone once per frame; the wall moves its one key light
 *  (shared/level/keylight.ts) to another room before each feed's render, so this one updates per render. */
class FeedSpotLightNode extends THREE.SpotLightNode {
  constructor(light: THREE.SpotLight) {
    super(light);
    this.updateType = 'render';
  }
  /** M-148: a torch has its form (look.ts TORCH_ANGLE). */
  getSpotAttenuation(builder: AnyNode, angle: AnyNode): AnyNode {
    const cos: AnyNode = (this as AnyNode).coneCosNode, plain: AnyNode = (THREE.SpotLightNode.prototype as AnyNode).getSpotAttenuation.call(this, builder, angle);
    const form = spread(angle.mul(angle).oneMinus().max(0).sqrt().div(angle.max(1e-3))).mul(step(0, angle));
    return cos.sub(Math.cos(TORCH_ANGLE)).abs().lessThan(2e-5).select(form, plain);
  }
}
export function perFeedLight(light: THREE.SpotLight) {
  (light as unknown as { _lightNode: unknown })._lightNode = FeedSpotLightNode;
}

export const gpuKit: TvKit = {
  fx: nodeMaterials({ cameraPosition, positionWorld, positionGeometry, normalWorldGeometry, texture, pmremTexture,
    vec2, vec3, vec4, float, smoothstep, mix, uv, step }, THREE.MeshBasicNodeMaterial, live, beam),
  baked(source, box, light, door, moves) {
    const material = copyStandard(new BakedMaterial(), source);
    material.box = box;
    material.light = light;
    material.door = door;
    material.surface = surface(material, source, box, moves);
    return material as unknown as THREE.MeshStandardMaterial;
  },
  // The same lookup as view.ts's GLSL.
  view(map, dark) {
    const material = new THREE.MeshBasicNodeMaterial({ fog: false });
    const d: AnyNode = positionWorld.sub(cameraPosition);
    const west: AnyNode = d.x.lessThan(0);
    const side: AnyNode = west.select(float(-1), float(1));
    const across = atan(d.z.mul(side), d.x.abs().max(1e-4)).div(2 * VIEW.width);
    const up = d.y.div(d.xz.length().max(1e-4)).div(2 * VIEW.height);
    const h = VIEW.horizon;
    const v = up.lessThan(0).select(up.div(h).exp().mul(h), up.div(h - 1).exp().mul(h - 1).add(1));
    const at = vec2(across.add(.5).add(west.select(float(VIEW.west), float(0))), v), isNight: AnyNode = live(0, () => VIEW_NIGHT.value);
    const seen: AnyNode = mix((texture(map, at) as AnyNode).rgb.mul(VIEW.gain), (texture(dark, at) as AnyNode).rgb.mul(VIEW.night), isNight);
    material.colorNode = weather(seen, d, side, isNight);
    return material;
  },
  probeLit(source, door) {
    const material = copyStandard(new ProbeLitMaterial(), source);
    material.door = door;
    material.surface = surface(material, source, undefined, true);
    return material as unknown as THREE.MeshStandardMaterial;
  },
  setProbe(material, texture) {
    const m = material as unknown as BakedMaterial | ProbeLitMaterial;
    if (!(m instanceof BakedMaterial || m instanceof ProbeLitMaterial)) return;
    if (m.probe) { m.probe.value = texture; if (m.coat) m.coat.probe.value = texture; return; }
    // First probe: the environment node is built once (at load, before the shaders are compiled).
    m.probe = m instanceof BakedMaterial
      ? pmremTexture(texture, boxProjected(m.box))
      : pmremTexture(texture);
    layered(m, texture);
    m.needsUpdate = true;
  },
  environment(renderer: ThreeRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer as THREE.WebGPURenderer);
    const texture = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    pmrem.dispose();
    return texture;
  },
  depth() {
    const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false }), far: AnyNode = positionView.z.negate().div(CAST.far).clamp(0, 1).mul(255);
    material.colorNode = vec4(far.floor().div(255), far.fract(), 0, 1);
    return material;
  },
  tools: {
    cubeTarget: (size) => new THREE.CubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }),
    pmrem: (renderer) => new THREE.PMREMGenerator(renderer as THREE.WebGPURenderer),
  },
};
