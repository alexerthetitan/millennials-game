// Used by tools/players/pack.mjs and tools/adita/pack.mjs.
/** Cubic keys (Adiță's breathing) as linear ones, 30 a second: the compressor's filter takes every rotation value for a
 *  unit quaternion, and a cubic key's tangents are not (they came back as whole turns). */
export function linear(doc, sampler, rotation) {
  const times = sampler.getInput().getArray(), keys = sampler.getOutput().getArray(), size = rotation ? 4 : 3;
  const key = (i, part) => Array.from({ length: size }, (_, c) => keys[(i * 3 + part) * size + c]);
  const still = times.length === 2 && key(0, 1).every((v, c) => Math.abs(v - key(1, 1)[c]) < 1e-6) && !key(0, 2).some(Boolean) && !key(1, 0).some(Boolean);
  const length = times.at(-1) - times[0], steps = still ? 1 : Math.ceil(length * 30);
  const input = [], output = [];
  for (let s = 0, i = 0; s <= steps; s++) {
    const t = times[0] + length * s / steps;
    while (i < times.length - 2 && t > times[i + 1]) i++;
    const dt = times[i + 1] - times[i], u = (t - times[i]) / dt, u2 = u * u, u3 = u2 * u;
    const [a, out, into, b] = [key(i, 1), key(i, 2), key(i + 1, 0), key(i + 1, 1)];
    const v = a.map((x, c) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * dt * out[c] + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * dt * into[c]);
    const norm = rotation ? Math.hypot(...v) : 1;
    input.push(t);
    output.push(...v.map((x) => x / norm));
  }
  const buffer = doc.getRoot().listBuffers()[0];
  sampler.setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(input)).setBuffer(buffer))
    .setOutput(doc.createAccessor().setType(rotation ? 'VEC4' : 'VEC3').setArray(new Float32Array(output)).setBuffer(buffer));
}
