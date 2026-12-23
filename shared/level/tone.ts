// M-040: tone mapping of the WebGL pages (the phones, and the TV without WebGPU). Acts 1-2 use AgX at the reference
// pictures' exposure; act 3 and `?look=old` keep what each page had (none on phones, ACES on the TV). Both live in one
// shader, three's empty CustomToneMapping, and the sign of the exposure picks: the flip compiles nothing.
// The WebGPU wall does the same in shared/gpu/wall.ts.
import * as THREE from 'three';
import { EXPOSURE, TONE } from './look.ts';

/** Before anything is drawn or compiled. `was`: the page's tone mapping before M-040. */
export function useTone(renderer: THREE.WebGLRenderer, was: 'none' | 'aces') {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment, custom = /vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/;
  if (!custom.test(chunk)) throw new Error('tone: three changed CustomToneMapping');
  // ACES multiplies by the exposure (-1 then): the minus signs cancel out to exposure 1.
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(custom, `vec3 CustomToneMapping( vec3 color ) {
	if ( toneMappingExposure > 0.0 ) return AgXToneMapping( color );
	return ${was === 'aces' ? 'ACESFilmicToneMapping( - color )' : 'color'};
}`);
  renderer.toneMapping = THREE.CustomToneMapping;
  tone(renderer);
}

/** Before every frame. */
export function tone(renderer: THREE.WebGLRenderer) {
  renderer.toneMappingExposure = TONE.value ? EXPOSURE : -1;
}
