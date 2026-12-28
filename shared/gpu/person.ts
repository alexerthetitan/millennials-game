// The WebGPU wall's side of shared/characters/person.ts (M-040 B2): the same light, skin, cloth and hair as node material.
import * as THREE from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, cameraWorldMatrix, diffuseColor, dot, float, floor, Fn, fract, If, materialEmissive, materialRoughness, mix, normalView, normalViewGeometry, normalWorld, positionView, positionViewDirection, positionWorld, property, screenCoordinate, smoothstep, texture, uniform, uniformArray, vec2, vec3, vec4 } from 'three/tsl';
import { FROST, GLOSS, GLOSS_ON, glossOf, PERSON, type Glossy, RIME, rimeOf, SOAKED, TORCH_ON_HIM, type PersonKit } from '../characters/person.ts';
import type { Light, Standing } from '../characters/light.ts';
import { AWAY, type Deeper } from '../characters/waist.ts';
import { TONE, SOAKED_NOW, SOAKED_SKIN } from '../level/look.ts';
import { EYES, torchOnGranny, torchOnWet } from './torch.ts';

type AnyNode = any;
const look = (): AnyNode => uniform(0).onRenderUpdate(() => TONE.value);
const wet = (): AnyNode => uniform(0).onRenderUpdate(() => SOAKED_NOW.value);
const wetSkin = (): AnyNode => uniform(0).onRenderUpdate(() => SOAKED_NOW.value * SOAKED_SKIN.value);
const frosty = (): AnyNode => uniform(0).onRenderUpdate(() => FROST.value);
const rgb = (c: readonly number[]): AnyNode => vec3(...c as [number, number, number]);
const luma = (c: AnyNode): AnyNode => dot(c, vec3(.2126, .7152, .0722));

/** 1 on skin (person.ts skinOf). */
const skinOf = (c: AnyNode): AnyNode => {
  const rg = c.r.div(c.g.max(1e-3)), gb = c.g.div(c.b.max(1e-3));
  return smoothstep(1.25, 1.6, rg).mul(smoothstep(3.6, 5, rg).oneMinus()).mul(smoothstep(1.05, 1.3, gb)).mul(smoothstep(.02, .07, c.r));
};
const falling = (c: AnyNode, n: AnyNode, k1: AnyNode, k2: AnyNode): AnyNode => c.element(0)
  .add(k1.mul(c.element(1).mul(n.x).add(c.element(2).mul(n.y)).add(c.element(3).mul(n.z))))
  .add(k2.mul(c.element(4).mul(n.x.mul(n.y)).add(c.element(5).mul(n.y.mul(n.z))).add(c.element(6).mul(n.y.mul(n.y).mul(3).sub(1)))
    .add(c.element(7).mul(n.x.mul(n.z))).add(c.element(8).mul(n.x.mul(n.x).sub(n.z.mul(n.z)))))).max(0);

/** M-083: person.ts frostShader, the same numbers. */
const hash = (at: AnyNode): AnyNode => { const p: AnyNode = fract(at.mul(.3183).add(.1)).mul(17); return fract(p.x.mul(p.y).mul(p.z).mul(p.x.add(p.y).add(p.z))); };
const noise: AnyNode = Fn(([at]: AnyNode[]) => {
  const i = floor(at).toVar(), u = fract(at).toVar(), k: AnyNode = u.mul(u).mul(float(3).sub(u.mul(2))).toVar();
  const corner = (x: number, y: number, z: number) => hash(i.add(vec3(x, y, z)));
  const side = (z: number) => mix(mix(corner(0, 0, z), corner(1, 0, z), k.x), mix(corner(0, 1, z), corner(1, 1, z), k.x), k.y);
  return mix(side(0), side(1), k.z);
});
/** How much of it lies here: worked out with the colour, read again by the roughness. */
const lying = (): AnyNode => property('float', 'frostLying');
/** The colour under it: skin is told from cloth by this one, as in WebGL. */
const under = (): AnyNode => property('vec3', 'frostUnder');
const frosted = (base: AnyNode, { up, most, rime }: NonNullable<ReturnType<typeof rimeOf>>, amount: number): AnyNode => Fn(() => {
  const out: AnyNode = vec4(base).toVar(), on = frosty(), k = lying();
  k.assign(0);
  under().assign(out.rgb);
  If(on.greaterThan(0), () => {
    const n: AnyNode = noise(positionWorld.mul(38)).mul(.5).add(noise(positionWorld.mul(110)).mul(.32)).add(noise(positionWorld.mul(330)).mul(.18)).toVar();
    const high = smoothstep(up[0], up[1], normalWorld.y.add(n.sub(.5).mul(.95)));
    k.assign(high.mul(most).add(rime).add(smoothstep(.5, .72, n).mul(.22)).clamp(0, .95).mul(on).mul(amount));
    out.rgb.assign(mix(out.rgb.mul(mix(vec3(1), rgb(RIME.cold), on.mul(.75))), rgb(RIME.colour), k));
  });
  return out;
})();

class PersonModel extends THREE.PhysicalLightingModel {
  seen: AnyNode = null;
  rest: AnyNode;
  lamp: AnyNode;
  /** The colour that says skin or cloth. */
  own: AnyNode;
  kind: Glossy;
  constructor(rest: AnyNode, lamp: AnyNode, own: AnyNode, kind: Glossy) {
    super();
    this.kind = kind;
    this.own = own;
    this.rest = rest;
    this.lamp = lamp;
  }
  direct(data: AnyNode, builder: AnyNode) {
    const { lightNode } = data, newLook = look(), from: AnyNode = data.lightDirection.transformDirection(cameraWorldMatrix), one = vec3(1);
    // The key light alone has a shadow: how much of it arrives (kit.ts ShadedByKey).
    if (lightNode?.baseColorNode) {
      const mean = (c: AnyNode) => dot(c, vec3(1 / 3)), full: AnyNode = mean(lightNode.baseColorNode);
      this.seen = full.greaterThan(1e-5).select(mean(lightNode.colorNode).div(full.max(1e-5)).clamp(0, 1), float(1));
      this.seen = mix(float(1), this.seen, smoothstep(PERSON.cone[0], PERSON.cone[1], from.y)).toVar();
      // Act 3's look: nobody has a shadow on them, as before (the win scene's torch). kit.ts ShadedByKey has the same trick.
      const own = lightNode.colorNode;
      lightNode.colorNode = lightNode.baseColorNode;
      const bare = lightNode.setupDirect(builder).lightColor;
      lightNode.colorNode = own;
      data = { ...data, lightColor: mix(bare, data.lightColor, newLook) };
    }
    const { directDiffuse, directSpecular } = data.reflectedLight, before = directDiffuse.toVar(), shine = directSpecular.toVar();
    super.direct(data, builder);
    directDiffuse.assign(mix(directDiffuse, before, newLook));
    // Its highlight is as strong as the measured lamp (person.ts).
    const share = dot(falling(this.lamp, from, one, one), vec3(Math.PI / 3)).div(dot(data.lightColor, vec3(1 / 3)).max(1e-5)).min(1);
    directSpecular.assign(mix(directSpecular, shine.add(directSpecular.sub(shine).mul(share)), newLook));
  }
  indirect(builder: AnyNode) {
    const { irradiance, iblIrradiance, radiance, reflectedLight } = builder.context, newLook = look();
    const skin = skinOf(this.own).toVar(), seen: AnyNode = this.seen ?? float(1), one = vec3(1);
    const k1 = mix(one, vec3(...PERSON.wrap1 as unknown as [number, number, number]), skin), k2 = mix(one, vec3(...PERSON.wrap2 as unknown as [number, number, number]), skin);
    const lit = mix(vec3(seen), vec3(seen).pow(vec3(...PERSON.edge as unknown as [number, number, number])), skin);
    const on: AnyNode = falling(this.rest, normalWorld, k1, k2).add(falling(this.lamp, normalWorld, k1, k2).mul(lit)).toVar();
    irradiance.assign(mix(irradiance, on.mul(Math.PI), newLook));
    iblIrradiance.mulAssign(newLook.oneMinus());
    radiance.mulAssign(mix(float(1), dot(this.rest.element(0).add(this.lamp.element(0)), vec3(1.2)).min(1).mul(EYES.on ? PERSON.near : 1), newLook));
    super.indirect(builder);
    const rim: AnyNode = normalView.dot(positionViewDirection).clamp().oneMinus().pow(4);
    reflectedLight.indirectSpecular.addAssign(on.mul(newLook).mul(rim).mul(mix(float(PERSON.sheen.cloth), PERSON.sheen.skin, skin)));
    // M-150: person.ts glossShader.
    const [sharp, strong] = GLOSS[this.kind], all = (i: number): AnyNode => this.rest.element(i).add(this.lamp.element(i)), mean = (i: number): AnyNode => dot(all(i), vec3(1 / 3));
    const to: AnyNode = vec3(mean(1), mean(2).add(1e-4), mean(3)).normalize().transformDirection(cameraViewMatrix), half: AnyNode = to.add(positionViewDirection).normalize().toVar();
    let shine: AnyNode, tint: AnyNode = vec3(1);
    if (this.kind === 'hair') {
      const lock: AnyNode = vec3(0, 1, 0).transformDirection(cameraViewMatrix).add(normalView.mul(luma(diffuseColor.rgb).mul(2).sub(.1))).normalize(), along: AnyNode = lock.dot(half);
      shine = along.mul(along).oneMinus().max(0).sqrt().pow(sharp).mul(smoothstep(0, .5, normalView.dot(half)));
      tint = diffuseColor.rgb.mul(2).add(.06);
    } else shine = normalView.dot(half).clamp().pow(sharp).mul(this.kind === 'skin' ? skin : float(1));
    const on2: AnyNode = uniform(1).onRenderUpdate(() => GLOSS_ON.value);
    reflectedLight.indirectSpecular.addAssign(all(0).mul(tint).mul(shine.mul(strong).mul(on2).mul(newLook).mul(mix(float(.4), 1, seen))));
  }
}

class PersonMaterial extends THREE.MeshStandardNodeMaterial {
  standing!: Standing;
  /** M-083: it can wear frost. */
  frosted = false;
  /** M-062, a player's page: how wet he is for their torch. */
  soaked?: AnyNode;
  /** M-137: trousers and the shirt's inside, drawn a little deeper around the waist (characters/waist.ts). */
  deeper?: Deeper;
  setupModelViewProjection(): AnyNode {
    const at: AnyNode = cameraProjectionMatrix.mul(positionView);
    if (!this.deeper) return at;
    const tucked: AnyNode = uniform(1).onRenderUpdate(() => this.standing.tucked?.() ?? 1);
    let by: AnyNode = (attribute('deeper', 'float') as AnyNode).mul(tucked);
    if (this.deeper === 'inside') by = by.mul(smoothstep(...AWAY, dot(normalViewGeometry, positionView.negate().normalize())).oneMinus());
    const far: AnyNode = cameraProjectionMatrix.mul(vec4(positionView.xy, positionView.z.sub(by), 1));
    return vec4(at.xy, far.z.mul(at.w).div(far.w), at.w);
  }
  setupLighting(builder: THREE.NodeBuilder) {
    const light: AnyNode = super.setupLighting(builder);
    if (!this.soaked) return light;
    // M-113: and his own colours in the beam (person.ts TORCH_ON_HIM).
    const him = torchOnGranny(normalView, wet().mul(uniform(0).onRenderUpdate(() => TORCH_ON_HIM.value))).mul(diffuseColor.rgb);
    return light.add(torchOnWet(this.soaked)).add(him);
  }
  /** Its light and its picture are in its nodes: two people never share a build. */
  customProgramCacheKey() { return super.customProgramCacheKey() + '|person:' + this.uuid; }
  setupLightingModel() {
    const nodes = (light: Light): AnyNode => (uniformArray as AnyNode)(light, 'vec3');
    return new PersonModel(nodes(this.standing.rest), nodes(this.standing.lamp), this.frosted ? under() : diffuseColor.rgb, glossOf(this.name));
  }
}

export const personKit: PersonKit = (source, light, soaked, frost) => {
  const rime = frost ? rimeOf(source.name) : undefined;
  const material = new PersonMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(material as unknown as THREE.MeshStandardMaterial, source);
  material.standing = light;
  // M-115a: the wall's lamp has shadow texels as wide as an eye: a lid's shadow made the whole eyeball black, and the teeth.
  if (!EYES.on && /_(Eye|Mouth)\b/.test(source.name)) material.userData = { ...material.userData, unshaded: true };
  material.deeper = source.userData.deeper as Deeper | undefined;
  // The material's own map and colour every time it is drawn: Sebi's changes to the possessed one at the flip, and a
  // room's darkness and a caught player's grey are colours (rig.ts paint). Both held
  // here: the shadow pass draws these nodes with a stand-in material that has neither.
  const part = soaked?.part(source.name), mask: AnyNode = part?.channel && (texture(soaked!.map) as AnyNode)[part.channel];
  const soak = part?.skin || part?.eyes ? wetSkin : wet;
  const unlit: AnyNode = part?.skin ? uniform(1).onRenderUpdate(() => soaked!.unlit.value) : float(1);
  if (source.map) {
    const own: AnyNode = (texture(source.map) as AnyNode).bias(look().mul(PERSON.mips)).onObjectUpdate(() => material.map).mul(vec4(uniform(material.color), 1));
    // M-033: the blood over whichever map he wears (person.ts soakedShader).
    material.colorNode = mask ? vec4(mix(own.rgb, mix(rgb(SOAKED.thin), rgb(SOAKED.thick), smoothstep(.45, .95, mask)).mul(uniform(material.color)).mul(unlit), mask.mul(soak())), own.a) : own;
  }
  material.frosted = !!rime;
  // M-187: a player's own page: who stands where their eyes are (person.ts DISSOLVE). Their shadow stays.
  if (EYES.on) {
    const seen: AnyNode = uniform(1).onRenderUpdate(() => light.seen.value), grain: AnyNode = fract(fract(dot(floor(screenCoordinate.xy), vec2(.06711056, .00583715))).mul(52.9829189));
    material.maskNode = seen.greaterThan(grain);
    material.maskShadowNode = seen.greaterThan(-1);
  }
  if (rime) material.colorNode = frosted(material.colorNode ?? uniform(material.color), rime, frost!);
  // The wall lifts him with his own colours: not through the blood.
  if (mask && !part!.eyes) material.emissiveNode = (materialEmissive as AnyNode).mul(mask.mul(soak()).mul(.85).oneMinus());
  if (source.metalness < .5 && source.roughness > .45) {
    const own: AnyNode = rime ? under() : diffuseColor.rgb, l = luma(own), skin = skinOf(own);
    const rough = mix(mix(float(PERSON.hair), PERSON.cloth, smoothstep(.02, .06, l)), mix(float(PERSON.skin[0]), PERSON.skin[1], smoothstep(.1, .45, l)), skin);
    let all: AnyNode = mix(materialRoughness, rough, look());
    if (part?.skin) all = mix(all, SOAKED.damp, soak().mul(smoothstep(.02, .08, dot(diffuseColor.rgb, vec3(1 / 3)))));
    if (mask) all = mix(all, SOAKED.rough, soak().mul(mask));
    if (part?.eyes) all = mix(all, SOAKED.eyes, soak().mul(smoothstep(.2, 1, (materialEmissive as AnyNode).r)));
    material.roughnessNode = all;
  }
  if (rime) material.roughnessNode = mix((material.roughnessNode ?? materialRoughness) as AnyNode, RIME.rough, lying());
  if (EYES.on && part) {
    const blood: AnyNode = mask ? mask.mul(.6) : float(0), eyes: AnyNode = part.eyes ? smoothstep(.05, .3, (materialEmissive as AnyNode).r) : float(0);
    const damp: AnyNode = part.skin ? smoothstep(.02, .08, dot(diffuseColor.rgb, vec3(1 / 3))).mul(SOAKED.shine) : float(0);
    material.soaked = blood.max(eyes).max(damp).mul(soak());
  }
  return material as unknown as THREE.MeshStandardMaterial;
};
