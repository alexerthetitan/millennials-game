// M-040 B2: the one material setup of everybody in the game: Sebi, the players, Adiță. dress(model) right after a model
// is loaded, then light.at(...) every frame (light.ts). In acts 1-2 a person is lit by the measured light of the spot
// they stand on, the lamp's share of it cut by the key light's shadow; in act 3 and with ?look=old everything is as it
// was (TONE, a number: nothing compiles at the flip).
//   skin    found by its colour: the light wraps around it, red furthest (as under real skin), and a soft shine
//   cloth   rough, a little light caught at its edges
//   hair    (what is nearly black on a head, dark cloth too) hardly any shine
import * as THREE from 'three';
import { TONE, torchUniforms, TORCH_TINT, SOAKED_NOW, SOAKED_SKIN } from '../level/look.ts';
import { TORCH, TORCH_SHINE } from '../level/model.ts';
import { createStanding, type Standing } from './light.ts';
import { deeperVertex, tuck, type Deeper } from './waist.ts';

export const PERSON = {
  /** How much of the light's direction is left in skin, per colour: order 1 and order 2 of the nine. */
  wrap1: [.86, .96, 1], wrap2: [.45, .8, 1],
  /** The edge of a shadow on skin: below 1 the light reaches further into it. */
  edge: [.6, .95, 1.1],
  /** Roughness: skin (its dark and its light parts), hair and black cloth, everything else. */
  skin: [.62, .46], hair: .92, cloth: .86,
  /** Light caught at the outline, times the light there. */
  sheen: { cloth: .1, skin: .05 },
  /** Their texture is a puzzle of small patches: the small mipmaps mix neighbours (blue shirt on bare legs, from afar). */
  mips: -1.5,
  /** The key's shadow is looked up 2.5 cm off a surface; on a head that is outside the hat, and the forehead was lit. */
  offset: .2,
  /** How steeply the key light comes down (1: from right above) where its shadow begins and where it is whole: at the
   *  edge of its cone nobody knows what is in shadow, and a hard line ran across a face. */
  cone: [.47, .7],
  /** M-062: how much of the studio's reflections a player sees on the others. On the TV's small tiles they round a body off; at arm's
   *  length they lay a grey veil over black cloth and faces. */
  near: .2,
} as const;
/** M-150: small lights on a person, from where the measured light of their spot comes, as strong as it is there. Acts 1 and 2, on what a
 *  player sees and on the wall; not in a film picture (world.ts: GLOSS_ON): Xer approved the light there as it is.
 *  `eye`: a lamp in the eyeball, how sharp and how strong; `hair`: a streak across the locks; `skin`: a weak, narrow second shine. */
export const GLOSS = { eye: [420, 2.2], hair: [70, .1], skin: [38, .05] } as const;
export const GLOSS_ON = { value: 1 };
export type Glossy = 'eye' | 'hair' | 'skin';
export const glossOf = (material: string): Glossy => /Eye(?!lid)/.test(material) ? 'eye' : /Hair/.test(material) ? 'hair' : 'skin';
/** The studio's reflections on people on this page: 1 on the TV. */
export const STUDIO_ON = { value: 1 };

/** M-033, act 3: the possessed Sebi. `map`: his blood in his own texture layout; `part`: where a material finds its share
 *  of it, and whether it is skin. A layer over his approved maps, worked in the shader by SOAKED_NOW, so it comes with the flip. */
export interface Soaked { map: THREE.Texture; /** What the camera wall's lift through a skin's colour is divided by under blood. */ unlit: { value: number }; part: (material: string) => SoakedPart | undefined }
export interface SoakedPart { channel?: 'r' | 'g' | 'b'; skin: boolean; eyes: boolean }
export const SOAKED = {
  /** The blood's colour, thin and thick (linear), and its roughness. */
  thin: [.13, .011, .008], thick: [.034, .0028, .0022], rough: .2,
  /** A film of sweat: the skin's roughness, on what is lighter than hair. The eyes: a wet ball. */
  damp: .34, eyes: .07,
  /** How much of the torch's own reflection skin gives back beside blood and eyes. */
  shine: .4,
} as const;

/** M-083, the losing scene: frost on whatever looks up of the people who were dressed with some. 0: none (and nothing is worked out). */
export const FROST = { value: 0 };
/** `up`: from where to where a surface takes it, by how much it looks up; `most`: there; `rime`: a thin coat everywhere.
 *  `cold`: what the colours under it are multiplied with. */
export const RIME = {
  skin: { up: [.1, .95], most: .82, rime: .13 }, hair: { up: [-.25, .75], most: .95, rime: .2 },
  cold: [.7, .86, 1.08], colour: [.8, .9, .98], rough: .55,
} as const;
/** How the frost lies on a material: nowhere on an eyeball or in a mouth. */
export const rimeOf = (material: string) => /Eye(?!lid)|Mouth|Lens/.test(material) ? undefined : /Hair/.test(material) ? RIME.hair : RIME.skin;

/** The WebGPU wall's node material for a person (shared/gpu/person.ts); set before any model loads. */
export type PersonKit = (source: THREE.MeshStandardMaterial, light: Standing, soaked?: Soaked, frost?: number) => THREE.MeshStandardMaterial;
let kit: PersonKit | undefined;
export function usePersonKit(it: PersonKit | undefined) { kit = it; }

/** Every material under `model`, dressed; the light they stand in. `frost`: how much of it they can take (M-083); it lies there as
 *  FROST says. */
export function dress(model: THREE.Object3D, soaked?: Soaked, frost?: number): Standing {
  const light = createStanding(), done = new Map<THREE.Material, THREE.Material>();
  // M-137: the trousers under the shirt.
  light.tucked = tuck(model);
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    // The key light's shadow falls on them too (a chin on a neck, one on another).
    mesh.receiveShadow = true;
    const source = mesh.material as THREE.MeshStandardMaterial;
    if (!source.isMeshStandardMaterial) return;
    if (!done.has(source)) {
      if (kit) done.set(source, kit(source, light, soaked, frost));
      else { patch(source, light, soaked, frost); done.set(source, source); }
    }
    mesh.material = done.get(source)!;
    if ((mesh.material as THREE.Material).userData.unshaded) mesh.receiveShadow = false;
  });
  model.userData.light = light;
  return light;
}

const f = (n: number) => n.toFixed(3);
const v3 = (v: readonly number[]) => `vec3( ${v.map(f).join(', ')} )`;
const PARS = /* glsl */`
uniform vec3 bodyRest[ 9 ];
uniform vec3 bodyLamp[ 9 ];
uniform float bodySeen;
uniform float newLook;
uniform float studioOn;
uniform float glossOn;
vec3 bodyLight( const in vec3 c[ 9 ], const in vec3 n, const in vec3 k1, const in vec3 k2 ) {
	return max( c[ 0 ] + k1 * ( c[ 1 ] * n.x + c[ 2 ] * n.y + c[ 3 ] * n.z )
		+ k2 * ( c[ 4 ] * n.x * n.y + c[ 5 ] * n.y * n.z + c[ 6 ] * ( 3.0 * n.y * n.y - 1.0 ) + c[ 7 ] * n.x * n.z + c[ 8 ] * ( n.x * n.x - n.z * n.z ) ), vec3( 0.0 ) );
}
/** 1 on skin: red over green over blue, neither grey nor a red shirt. */
float skinOf( const in vec3 c ) {
	float rg = c.r / max( c.g, 1e-3 ), gb = c.g / max( c.b, 1e-3 );
	return smoothstep( 1.25, 1.6, rg ) * ( 1.0 - smoothstep( 3.6, 5.0, rg ) ) * smoothstep( 1.05, 1.3, gb ) * smoothstep( 0.02, 0.07, c.r );
}
`;

/** M-187: players walk through each other, and nobody is ever seen from the inside. From `whole` metres between their middle and a player's
 *  own eyes they begin to dissolve, at `gone` they are not drawn. Who stands next to somebody (LEAVES.apart, .55) is all there. */
export const NEAR_EYES = { gone: .34, whole: .54, storey: 1.2 } as const;
/** `eye`: a player's own eyes; `at`: where the other stands, both with the floor under them as `y`. */
export function seenFrom(eye: { x: number; y: number; z: number } | undefined, at: { x: number; y: number; z: number }) {
  if (!eye || Math.abs(eye.y - at.y) > NEAR_EYES.storey) return 1;
  return THREE.MathUtils.smoothstep(Math.hypot(eye.x - at.x, eye.z - at.z), NEAR_EYES.gone, NEAR_EYES.whole);
}
/** Grains, not glass: nothing to sort, and one uniform, so nothing compiles when somebody comes near. */
const DISSOLVE = `
	if ( bodySeen < 1.0 && bodySeen <= fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;`;

/** WebGL: the phones and the TV without WebGPU. */
function patch(material: THREE.MeshStandardMaterial, light: Standing, soaked?: Soaked, frost?: number) {
  const part = soaked?.part(material.name), rime = frost ? rimeOf(material.name) : undefined, deeper = material.userData.deeper as Deeper | undefined;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { bodyRest: { value: light.rest }, bodyLamp: { value: light.lamp }, bodySeen: light.seen, newLook: TONE, studioOn: STUDIO_ON, glossOn: GLOSS_ON });
    shader.vertexShader = personVertex(shader.vertexShader);
    if (deeper) {
      shader.uniforms.tucked = { get value() { return light.tucked?.() ?? 1; } };
      shader.vertexShader = deeperVertex(shader.vertexShader, deeper);
    }
    shader.fragmentShader = put(personShader(shader.fragmentShader, glossOf(material.name)), '#include <clipping_planes_fragment>', DISSOLVE);
    if (rime) {
      shader.uniforms.frostOn = FROST;
      shader.vertexShader = frostVertex(shader.vertexShader);
      shader.fragmentShader = frostShader(shader.fragmentShader, rime, frost!);
    }
    if (!part) return;
    Object.assign(shader.uniforms, { wet: part.skin || part.eyes ? { get value() { return SOAKED_NOW.value * SOAKED_SKIN.value; } } : SOAKED_NOW, torch: TORCH, torchOnHim: TORCH_ON_HIM, torchTint: TORCH_TINT, bloodMap: { value: soaked!.map }, unlit: soaked!.unlit }, torchUniforms());
    shader.fragmentShader = soakedShader(shader.fragmentShader, part);
  };
  material.customProgramCacheKey = () => glossOf(material.name) + '-' + (deeper ? `deeper-${deeper}-` : '') + (part ? `person-soaked-${part.channel}-${part.skin}-${part.eyes}` : rime ? `person-frost-${rime === RIME.hair}-${frost}` : 'person');
}

const put = (text: string, at: string, after: string) => {
  if (!text.includes(at)) throw new Error(`person: no ${at}`);
  return text.replace(at, at + after);
};
/** M-083: the frost, in the world's own space: it lies still on somebody who does. */
export const frostVertex = (vertex: string) => put(put(vertex, '#include <common>', '\nvarying vec3 vFrost;'),
  '#include <project_vertex>', '\nvFrost = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
export function frostShader(fragment: string, { up, most, rime }: NonNullable<ReturnType<typeof rimeOf>>, amount: number) {
  return put(put(fragment, '#include <common>', `
uniform float frostOn;
varying vec3 vFrost;
float frostHash( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float frostNoise( const in vec3 at ) {
	vec3 i = floor( at ), f = fract( at );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( frostHash( i ), frostHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( frostHash( i + vec3( 0, 1, 0 ) ), frostHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( frostHash( i + vec3( 0, 0, 1 ) ), frostHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( frostHash( i + vec3( 0, 1, 1 ) ), frostHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`), '#include <normal_fragment_maps>', `
	if ( frostOn > 0.0 ) {
		float frostN = frostNoise( vFrost * 38.0 ) * 0.5 + frostNoise( vFrost * 110.0 ) * 0.32 + frostNoise( vFrost * 330.0 ) * 0.18;
		float frostUp = smoothstep( ${f(up[0])}, ${f(up[1])}, transformNormalByInverseViewMatrix( normal, viewMatrix ).y + ( frostN - 0.5 ) * 0.95 );
		float frostK = ${f(amount)} * frostOn * clamp( frostUp * ${f(most)} + ${f(rime)} + 0.22 * smoothstep( 0.5, 0.72, frostN ), 0.0, 0.95 );
		diffuseColor.rgb = mix( diffuseColor.rgb * mix( vec3( 1.0 ), ${v3(RIME.cold)}, frostOn * 0.75 ), ${v3(RIME.colour)}, frostK );
		roughnessFactor = mix( roughnessFactor, ${f(RIME.rough)}, frostK );
	}`);
}

/** M-113, act 3, a player's own torch on Sebi: times his own colours, softer than on a wall (as on Bunica, granny/light.ts), and it
 *  reaches a little round his edge. A uniform: nothing compiles when it changes. */
export const TORCH_ON_HIM = { value: 1.2 };
/** The layer on top of personShader()'s result. */
export function soakedShader(fragment: string, { channel, skin, eyes }: SoakedPart) {
  let out = put(fragment, '#include <common>', `\nuniform float torch;\nuniform float torchOnHim;\nuniform vec3 torchTint;\nuniform sampler2D bloodMap;\nuniform float unlit;\n${TORCH_SHINE}`);
  out = put(out, '#include <color_fragment>', `
	float bloodOn = ${channel ? `wet * texture2D( bloodMap, vMapUv ).${channel}` : '0.0'};
	float dampOn = ${skin ? 'wet * smoothstep( 0.02, 0.08, dot( diffuseColor.rgb, vec3( 0.3333 ) ) )' : '0.0'}, eyeOn = 0.0;
	diffuseColor.rgb = mix( diffuseColor.rgb, mix( ${v3(SOAKED.thin)}, ${v3(SOAKED.thick)}, smoothstep( 0.45, 0.95, bloodOn ) ) * diffuse${skin ? ' * unlit' : ''}, bloodOn );${eyes ? `
	#ifdef USE_EMISSIVEMAP
		eyeOn = wet * smoothstep( 0.05, 0.3, texture2D( emissiveMap, vEmissiveMapUv ).r );
	#endif` : ''}`);
  out = out.replace('#include <lights_physical_fragment>', `roughnessFactor = mix( mix( mix( roughnessFactor, ${f(SOAKED.damp)}, dampOn ), ${f(SOAKED.rough)}, bloodOn ), ${f(SOAKED.eyes)}, eyeOn );\n#include <lights_physical_fragment>`);
  // The camera wall lifts him with his own colours: not through the blood.
  if (!eyes) out = put(out, '#include <emissivemap_fragment>', '\n\ttotalEmissiveRadiance *= 1.0 - 0.85 * bloodOn;');
  return out.replace('#include <opaque_fragment>', `if ( wet * torch > 0.0 ) {
		vec3 torchAt = - vViewPosition;
		float torchFar = length( torchAt );
		vec3 torchHere = torchTint * torch * torchCone( torchAt ) / ( 1.0 + 0.2 * torchFar * torchFar );
		outgoingLight += torchHere * diffuseColor.rgb * torchOnHim * mix( 0.35, 1.0, smoothstep( 0.3, 1.8, torchFar ) )
			* max( 0.0, ( dot( normal, vViewPosition / max( torchFar, 1e-4 ) ) + 0.3 ) / 1.3 );
		outgoingLight += torchHere
			* max( max( bloodOn * 0.6, eyeOn ), dampOn * ${f(SOAKED.shine)} ) * torchShine( torchAt, normal, roughnessFactor );
	}
	#include <opaque_fragment>`);
}

export function personVertex(vertex: string) {
  const chunk = THREE.ShaderChunk.shadowmap_vertex, bias = 'spotLightShadows[ i ].shadowNormalBias';
  if (!chunk.includes(bias)) throw new Error('person: three changed its shadow chunk');
  return vertex.replace('#include <common>', '#include <common>\nuniform float newLook;')
    .replace('#include <shadowmap_vertex>', chunk.replace(bias, `${bias} * mix( 1.0, ${f(PERSON.offset)}, newLook )`));
}

/** GLSL, after the lights: GLOSS on this kind of material. */
const glossShader = (kind: Glossy) => {
  const [sharp, strong] = GLOSS[kind].map(f);
  return `
	if ( glossOn * newLook > 0.0 ) {
		vec3 lit0 = bodyRest[ 0 ] + bodyLamp[ 0 ], glossFrom = vec3( dot( bodyRest[ 1 ] + bodyLamp[ 1 ], vec3( 0.3333 ) ), dot( bodyRest[ 2 ] + bodyLamp[ 2 ], vec3( 0.3333 ) ), dot( bodyRest[ 3 ] + bodyLamp[ 3 ], vec3( 0.3333 ) ) ) + vec3( 0.0, 1e-4, 0.0 );
		vec3 glossHalf = normalize( normalize( ( viewMatrix * vec4( glossFrom, 0.0 ) ).xyz ) + geometryViewDir );
		${kind === 'hair' ? `vec3 lock = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz + geometryNormal * ( 2.0 * bodyLuma - 0.1 ) );
		float along = dot( lock, glossHalf ), shine = pow( sqrt( max( 0.0, 1.0 - along * along ) ), ${sharp} ) * smoothstep( 0.0, 0.5, dot( geometryNormal, glossHalf ) );
		vec3 glossTint = 0.06 + 2.0 * diffuseColor.rgb;`
    : `float shine = pow( saturate( dot( geometryNormal, glossHalf ) ), ${sharp} )${kind === 'skin' ? ' * skin' : ''};
		const vec3 glossTint = vec3( 1.0 );`}
		reflectedLight.indirectSpecular += lit0 * glossTint * ( shine * ${strong} * glossOn * newLook * mix( 0.4, 1.0, keySeen ) );
	}`;
};
export function personShader(fragment: string, kind: Glossy = 'skin') {
  const chunk = THREE.ShaderChunk.lights_fragment_begin, maps = THREE.ShaderChunk.lights_fragment_maps;
  const info = 'getSpotLightInfo( spotLight, geometryPosition, directLight );', apply = /RE_Direct\( directLight,[^;]*;/;
  const sun = 'getDirectionalLightInfo( directionalLight, directLight );', spotAt = chunk.indexOf('( NUM_SPOT_LIGHTS > 0 )');
  const spotEnd = chunk.indexOf('( NUM_SUN_LIGHTS > 0 )'), radiance = 'vec3 radiance = vec3( 0.0 );', ibl = 'iblIrradiance += getIBLIrradiance( geometryNormal );';
  const spot = chunk.slice(spotAt, spotEnd);
  if (spotAt < 0 || spotEnd < spotAt || !spot.includes(info) || !apply.test(spot) || !chunk.includes(sun) || !chunk.includes(radiance)
    || !maps.includes(ibl) || !maps.includes('radiance += iblRadiance;')) throw new Error('person: three changed its light chunks');
  const lights = (chunk.slice(0, spotAt)
    // The key light: its shadow and its highlight; its diffuse light is in the measured light.
    + spot.replace(info, `${info}\n\t\tvec3 keyColor = directLight.color;\n\t\tfloat keyFull = dot( keyColor, vec3( 0.3333 ) );`).replace(apply, (call) => `
		vec3 keyFrom = transformDirectionByInverseViewMatrix( directLight.direction, viewMatrix );
		keySeen = keyFull > 1e-5 ? mix( 1.0, dot( directLight.color, vec3( 0.3333 ) ) / keyFull, newLook * smoothstep( ${f(PERSON.cone[0])}, ${f(PERSON.cone[1])}, keyFrom.y ) ) : 1.0;
		// Act 3's look: nobody has a shadow on them, as before (the win scene's torch).
		directLight.color = mix( keyColor, directLight.color, newLook );
		vec3 beforeKey = reflectedLight.directDiffuse, beforeShine = reflectedLight.directSpecular;
		${call}
		reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, beforeKey, newLook );
		// Its highlight is as strong as the measured lamp, not as the spot, which burns a head right under it.
		float keyShare = min( 1.0, PI * dot( bodyLight( bodyLamp, keyFrom, vec3( 1.0 ), vec3( 1.0 ) ), vec3( 0.3333 ) ) / max( keyFull, 1e-5 ) );
		reflectedLight.directSpecular = mix( reflectedLight.directSpecular, beforeShine + ( reflectedLight.directSpecular - beforeShine ) * keyShare, newLook );`)
    + chunk.slice(spotEnd))
    .replace(sun, `${sun}\n\t\tdirectLight.color *= 1.0 - newLook;`)
    .replace(radiance, `${radiance}
	vec3 bodyN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
	vec3 seen3 = mix( vec3( keySeen ), pow( vec3( keySeen ), ${v3(PERSON.edge)} ), skin );
	vec3 bodyK1 = mix( vec3( 1.0 ), ${v3(PERSON.wrap1)}, skin ), bodyK2 = mix( vec3( 1.0 ), ${v3(PERSON.wrap2)}, skin );
	vec3 onBody = bodyLight( bodyRest, bodyN, bodyK1, bodyK2 ) + bodyLight( bodyLamp, bodyN, bodyK1, bodyK2 ) * seen3;
	irradiance = mix( irradiance, onBody * PI, newLook );
	// What a rough surface sends back of the room at its outline.
	float rim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 4.0 );
	reflectedLight.indirectSpecular += onBody * newLook * rim * mix( ${f(PERSON.sheen.cloth)}, ${f(PERSON.sheen.skin)}, skin );
	// The TV's studio reflections, as bright as the room.
	float roomLevel = mix( 1.0, min( 1.0, dot( bodyRest[ 0 ] + bodyLamp[ 0 ], vec3( 1.2 ) ) ) * studioOn, newLook );`);
  const map = 'texture2D( map, vMapUv )', mapped = THREE.ShaderChunk.map_fragment.replace(map, `texture2D( map, vMapUv, newLook * ${f(PERSON.mips)} )`);
  if (!THREE.ShaderChunk.map_fragment.includes(map)) throw new Error('person: three changed its map chunk');
  return fragment
    .replace('#include <common>', '#include <common>\n' + PARS)
    .replace('#include <map_fragment>', mapped)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	float skin = skinOf( diffuseColor.rgb ) * step( metalness, 0.5 );
	float bodyLuma = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
	float bodyRough = mix( mix( ${f(PERSON.hair)}, ${f(PERSON.cloth)}, smoothstep( 0.02, 0.06, bodyLuma ) ), mix( ${f(PERSON.skin[0])}, ${f(PERSON.skin[1])}, smoothstep( 0.1, 0.45, bodyLuma ) ), skin );
	if ( metalness < 0.5 && roughness > 0.45 ) roughnessFactor = mix( roughnessFactor, bodyRough, newLook );
	float keySeen = 1.0;`)
    .replace('#include <lights_fragment_begin>', () => lights)
    .replace('#include <lights_fragment_maps>', () => glossShader(kind) + '\n' + maps.replace(ibl, 'iblIrradiance += getIBLIrradiance( geometryNormal ) * ( 1.0 - newLook );')
      .replace('radiance += iblRadiance;', 'radiance += iblRadiance * roomLevel;'));
}
