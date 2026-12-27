// M-049: the light on Bunica and her things: her lamp, her TV, her candle and the phone's torch, as numbers in her own
// materials. Real lamps would make every material of the flat compile again. The same sum runs on WebGL (here) and on the
// WebGPU wall (shared/gpu/granny.ts).
import * as THREE from 'three';
import { TORCH_CONE, TORCH_TINT, torchUniforms } from '../level/look.ts';
import { TORCH } from '../level/model.ts';

/** Three lamps: where they are in the flat, their colour times their strength, and what comes from everywhere. */
export interface GrannyLight { at: THREE.Vector3[]; colour: THREE.Vector3[]; fill: THREE.Vector3 }
export const grannyLight = (): GrannyLight => ({
  at: [0, 1, 2].map(() => new THREE.Vector3(0, 1, 0)), colour: [0, 1, 2].map(() => new THREE.Vector3()), fill: new THREE.Vector3(),
});
/** `wrap`: light reaches a little round the edge; `fall`: how fast it falls with the distance squared. */
export const GRANNY_LAMP = { wrap: .2, fall: .9 } as const;
export type GrannyKit = (source: THREE.MeshStandardMaterial, light: GrannyLight) => THREE.MeshStandardMaterial;
let kit: GrannyKit | undefined;
/** The WebGPU wall brings its own. */
export function useGrannyKit(it: GrannyKit | undefined) { kit = it; }

export function litBy(source: THREE.MeshStandardMaterial, light: GrannyLight): THREE.MeshStandardMaterial {
  if (kit) return kit(source, light);
  source.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { grannyAt: { value: light.at }, grannyColour: { value: light.colour }, grannyFill: { value: light.fill }, torch: TORCH, torchTint: TORCH_TINT }, torchUniforms());
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 grannyAt[3];\nuniform vec3 grannyColour[3];\nuniform vec3 grannyFill;\nuniform float torch;\nuniform vec3 torchTint;\n' + TORCH_CONE)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	vec3 grannyLight = grannyFill;
	for ( int i = 0; i < 3; i ++ ) {
		vec3 way = ( viewMatrix * vec4( grannyAt[ i ], 1.0 ) ).xyz + vViewPosition;
		float far = dot( way, way );
		grannyLight += grannyColour[ i ] * max( 0.0, ( dot( normal, way / sqrt( max( far, 1e-4 ) ) ) + ${GRANNY_LAMP.wrap} ) / ${(1 + GRANNY_LAMP.wrap).toFixed(2)} ) / ( 1.0 + ${GRANNY_LAMP.fall} * far );
	}
	// The torch, as on the walls (level/model.ts), a little softer: a face at arm's length must not burn out.
	float torchFar = length( vViewPosition );
	float torchOn = torchCone( - vViewPosition ) / ( 1.0 + 0.2 * torchFar * torchFar ) * mix( 0.35, 1.0, smoothstep( 0.3, 1.8, torchFar ) );
	grannyLight += torch * torchOn * 0.8 * torchTint * max( 0.0, ( dot( normal, vViewPosition / max( torchFar, 1e-4 ) ) + 0.3 ) / 1.3 );
	totalEmissiveRadiance += diffuseColor.rgb * grannyLight;`);
  };
  source.customProgramCacheKey = () => 'granny';
  return source;
}
