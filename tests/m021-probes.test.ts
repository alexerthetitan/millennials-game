import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { rooms, WALL_HEIGHT } from '../shared/level/apartment.ts';
import { boxProject, probeBox } from '../shared/level/probes.ts';

test('every room has a reflection probe inside its own box, below the ceiling', () => {
  for (const room of rooms) {
    const { position, min, max } = probeBox(room.id);
    assert.ok(position.x > min.x && position.x < max.x && position.z > min.z && position.z < max.z, room.id);
    assert.ok(position.y > 1 && position.y < WALL_HEIGHT && max.y === WALL_HEIGHT && min.y === 0, room.id);
  }
  // The L-shaped hall projects onto its long corridor, not the small entrance part.
  const hall = probeBox('hall');
  assert.ok(hall.max.z - hall.min.z > 5, 'hall corridor');
});

test('box projection patches the real three standard shader (reflection lookup and world position)', () => {
  const lib = THREE.ShaderLib.physical;
  const shader = { uniforms: THREE.UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  boxProject(shader, probeBox('bath'));
  assert.match(shader.vertexShader, /vProbeWorld = \( modelMatrix \* vec4\( transformed, 1\.0 \) \)\.xyz;/);
  assert.match(shader.fragmentShader, /reflectVec = probeParallax\( reflectVec \);/);
  assert.doesNotMatch(shader.fragmentShader, /#include <envmap_physical_pars_fragment>/);
  assert.ok(shader.uniforms.probeMin.value instanceof THREE.Vector3);
});

test('the parallax maths: a ray from the floor centre straight up hits the ceiling above the probe', () => {
  // Same maths as PROBE_PARALLAX, on the CPU.
  const { position, min, max } = probeBox('living');
  const p = new THREE.Vector3(position.x, 0, position.z), r = new THREE.Vector3(0, 1, 0);
  const t = Math.min(...(['x', 'y', 'z'] as const).map((k) => Math.max((max[k] - p[k]) / r[k], (min[k] - p[k]) / r[k])));
  const hit = p.clone().addScaledVector(r, t);
  assert.ok(Math.abs(hit.y - WALL_HEIGHT) < 1e-9);
  assert.deepEqual(hit.clone().sub(position).normalize().toArray(), [0, 1, 0]);
});
