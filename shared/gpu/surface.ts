// M-149: shared/level/surfaces.ts as nodes, for the TV's and a laptop's WebGPU materials (kit.ts): grain with relief, large patches,
// wear, no shine in dark corners, no glitter, and a clear coat. The lightmap knows no direction, so a baked surface showed none of
// its bumps: the relief here is how much more or less of the room's lamp a bump gets than the flat surface around it.
import * as THREE from 'three/webgpu';
import {
  cameraPosition, cameraViewMatrix, float, materialColor, materialNormal, materialRoughness, mix, negateOnBackSide, normalView, normalViewGeometry, normalWorldGeometry,
  pmremTexture, positionViewDirection, positionWorld, smoothstep, texture, uniform, uv, vec3,
} from 'three/tsl';
import type { ProbeBox } from '../level/probes.ts';
import { AMBIENT, TONE } from '../level/look.ts';
import { lampOf, sheetOf, SURFACE, SURFACES_OFF, skinOf, WEAR, WORN, wornMap } from '../level/surfaces.ts';
import { shared } from './still.ts';
import { EYES } from './torch.ts';

type AnyNode = any;
const grain = shared(1, () => SURFACE.grain.value), large = shared(1, () => SURFACE.large.value), wear = shared(1, () => SURFACE.wear.value),
  shine = shared(1, () => SURFACE.shine.value), coat = shared(1, () => SURFACE.coat.value);
const newLook = shared(0, () => TONE.value), /* by day less grime, or white walls look mouldy */ dayDirt = shared(1, () => TONE.value ? WEAR.day : 1), coatLevel = shared(1, () => TONE.value ? 1 : AMBIENT.horrorEnvironment);

/** The surface without its bumps, turned to the eye on the back of a two-sided one, as three does with normalView. */
export const smoothView: AnyNode = negateOnBackSide(normalViewGeometry as AnyNode);

/** What kit.ts's materials do with a surface beside their own colour, bumps and roughness. */
export interface Surface {
  /** On the lightmap's light. */
  relief: AnyNode;
  /** On the reflections: `lit` is the lightmap's light here. */
  seen(lit: AnyNode): AnyNode;
  /** The clear layer's own reflection, added to the light. `towards`: kit.ts's box projection. */
  layer?(probe: THREE.Texture, towards: AnyNode): { light: AnyNode; probe: { value: THREE.Texture } };
}
/** Which axis a surface looks along most: the pictures lie flat on it. */
function lying(): { at: AnyNode; world(steep: AnyNode): AnyNode } {
  const n: AnyNode = (normalWorldGeometry as AnyNode).abs(), p: AnyNode = positionWorld;
  const flat = n.y.greaterThan(n.x.max(n.z)), side = n.x.greaterThan(n.z);
  return { at: flat.select(p.xz, side.select(p.zy, p.xy)), world: (s) => flat.select(vec3(s.x, 0, s.y), side.select(vec3(0, s.y, s.x), vec3(s.x, s.y, 0))) };
}

/** Changes `material` (made from `source`) and says what is left to do. `moves`: a door leaf, a drawer, a curtain, a chair: its place in the flat changes, so nothing may hang on that place. */
export function surface(material: THREE.MeshStandardNodeMaterial, source: THREE.MeshStandardMaterial, box: ProbeBox | undefined, moves = false): Surface | undefined {
  if (SURFACES_OFF) return undefined;
  // The TV draws eight cameras that hang metres away: no grain or relief there, walls and floors only get patches and wear, and
  // only the parquet its varnish. In full it cost the graphics chip some 5 ms, for what nobody sees from there.
  const its = skinOf(source), tv = !EYES.on, skin = tv && !/plaster|planks|tile/.test(its?.kind ?? '') ? undefined : its;
  // Metal and what is left out: only the glitter and the dark corners.
  // Bumps smaller than a dot of the picture make the shine wider instead of flickering (Tokuyoshi and Kaplanyan's filter).
  const calm = (rough: AnyNode): AnyNode => {
    const n: AnyNode = normalView, dx = n.dFdx(), dy = n.dFdy(), spread = dx.dot(dx).add(dy.dot(dy)).mul(.25).min(.18), a = rough.mul(rough);
    return mix(rough, a.mul(a).add(spread).min(1).sqrt().sqrt(), shine());
  };
  const seen = (lit: AnyNode): AnyNode => mix(float(1), smoothstep(0, .22, lit.dot(vec3(1 / 3))).mul(.75).add(.25), shine().mul(newLook()));
  const key = material.customProgramCacheKey.bind(material);
  if (!skin) {
    if (source.transparent || !source.normalMap) return undefined;
    material.roughnessNode = calm(materialRoughness);
    material.customProgramCacheKey = () => key() + '|calm';
    return { relief: float(1), seen };
  }
  const { kind, tile } = skin, p: AnyNode = positionWorld, near: AnyNode = smoothstep(2.5, 7, (cameraPosition as AnyNode).distance(p)).oneMinus();
  const { at, world } = lying(), sheet = sheetOf(kind, 512), fine: AnyNode = near.mul(grain());
  const texel: AnyNode = tv ? vec3(.5) : (texture(sheet, at.div(tile)) as AnyNode).toVar();
  // A door's grain would slide over it as it opens: its own coordinates, and its own fibres.
  const own = kind === 'wood' && source.map ? source.map : undefined;
  let high: AnyNode = moves || tv ? float(0) : texel.b.sub(.5).mul(2);
  if (own) {
    const spot: AnyNode = uv(own.channel), here: AnyNode = (uniform(own.matrix) as AnyNode).mul(vec3(spot.x, spot.y, 1)).xy.mul(5.3), light = (c: AnyNode) => c.rgb.dot(vec3(.3, .5, .2));
    high = light(texture(own, here)).div(light((texture(own, here) as AnyNode).level(9)).max(.02)).sub(1).clamp(-1, 1);
  }
  const patch: AnyNode = moves ? float(0) : (texture(sheet, at.mul(.13).add(.37)) as AnyNode).a.sub(.5).toVar();
  // Wear, from the flat seen from above. The red room is a copy 30 m further (apartment.ts RED), with the same materials.
  const home: AnyNode = vec3(p.x.greaterThan(29).select(p.x.sub(30), p.x), p.y, p.z), from: AnyNode = home.xz.div(WORN.metres), worn: AnyNode = (texture(wornMap(), from) as AnyNode).toVar();
  const floor: AnyNode = (normalWorldGeometry as AnyNode).y.greaterThan(.9).and(p.y.lessThan(.06)).select(float(1), 0).toVar(), smear: AnyNode = !moves ? (texture(sheet, at.mul(1.1)) as AnyNode).a.sub(.5).toVar() : float(0), noise: AnyNode = patch.mul(2.2).add(.75).add(smear.mul(2.6)).clamp();
  const hand: AnyNode = p.y.sub(WEAR.hand).div(WEAR.reach), below: AnyNode = p.y.lessThan(2).select(float(1), 0);
  // Soot over a radiator, dark corners.
  const more: AnyNode = !moves ? worn.a.mul(smoothstep(.6, .95, p.y)).mul(p.y.sub(.95).max(0).div(.45).negate().exp()).mul(WEAR.soot).add(worn.g.mul(smoothstep(.5, .65, worn.r)).mul(WEAR.corner)) : float(0);
  const marks: AnyNode = moves ? below.mul(p.y.max(0).div(WEAR.low).negate().exp().mul(WEAR.foot))
    : below.mul(p.y.max(0).div(WEAR.low).negate().exp().mul(WEAR.foot).add(worn.b.mul(hand.mul(hand).negate().exp()).mul(WEAR.hands))).add(more);
  const share: AnyNode = wear().mul(skin.wear), dirt: AnyNode = mix(marks, worn.r.mul(WEAR.dirt), floor).min(1).mul(noise).mul(share).mul(dayDirt()).toVar();
  const walked: AnyNode = floor.mul(worn.g).mul(noise).mul(share).mul(dayDirt()).toVar();

  material.colorNode = (materialColor as AnyNode).mul(high.mul(skin.grain).mul(fine).add(1)).mul(patch.mul(2 * skin.large * WEAR.large).mul(large()).add(1))
    .mul(mix(vec3(1), vec3(.42, .36, .29), dirt)).mul(walked.mul(WEAR.walked).add(1));
  if (skin.relief && !moves && !tv) {
    const steep: AnyNode = world(texel.rg.sub(.5).mul(2 * skin.relief).mul(fine));
    material.normalNode = (materialNormal as AnyNode).sub((cameraViewMatrix as AnyNode).transformDirection(steep.add(vec3(1e-6))).mul(steep.length())).normalize();
  }
  material.roughnessNode = calm((materialRoughness as AnyNode).add(high.mul(-.06).mul(fine)).add(patch.mul(.18 * skin.large).mul(large())).add(dirt.mul(.6)).add(walked.mul(.4)).add(smear.mul(.16).mul(large())).clamp(.04, 1));
  material.customProgramCacheKey = () => key() + '|surface:' + kind + (moves ? '|moves' : '') + (own ? '|own' : '') + (tv ? '|tv' : '');

  let relief: AnyNode = float(1);
  if (box && !tv) {
    const to: AnyNode = (cameraViewMatrix as AnyNode).transformDirection((uniform(lampOf(box)) as AnyNode).sub(home).normalize());
    relief = mix(float(1), (normalView as AnyNode).dot(to).max(0).add(WEAR.bend).div(smoothView.dot(to).max(0).add(WEAR.bend)).clamp(WEAR.least, WEAR.most), grain());
  }
  if (!skin.coat || tv && kind !== 'planks') return { relief, seen };
  return { relief, seen, layer(probe, towards) {
    // Looked up nearly sharp and around the smooth surface, not the bumps under the coat; worn away where people walk and hold.
    const picture: AnyNode = pmremTexture(probe, towards, float(.12)), edge: AnyNode = smoothView.dot(positionViewDirection).clamp().oneMinus().pow(5).mul(.96).add(.04);
    return { probe: picture, light: picture.mul(edge).mul(skin.coat).mul(coat()).mul(coatLevel()).mul(walked.mul(1.2).add(dirt).oneMinus().max(0)) };
  } };
}
