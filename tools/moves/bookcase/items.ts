// M-145: what is baked, in the page: every part of the chase drawn picture by picture, and both bodies read off it.
type Any = any;
export async function bake({ fps }: Any) {
  const g = globalThis as Any, { none, shots, miss, pair, heave, ramp, lerp, S, K, swing, PX, open0, tilt } = g.__b, FPS = fps;
  // What pull each miss was at: seconds of the film where the ring was, and where that pull begins again.
  const HIT = [.75, 1.6, 2.45], FROM = [0, 1.05, 1.85];
  const tiltAt = (t: number) => 5.5 * ramp(t, .75, 1) - 3 * ramp(t, 1.05, 1.4) + 7.5 * ramp(t, 1.6, 1.9) - 1.5 * ramp(t, 1.95, 2.3) + 9 * ramp(t, 2.45, 2.75);
  const slip = (n: number) => (u: number) => { const back = ramp(u, .12, .78), f = lerp(HIT[n], FROM[n], back), grip = 1 - ramp(u, .02, .16) + ramp(u, .4, .68); tilt(lerp(tiltAt(HIT[n]), tiltAt(FROM[n]), ramp(u, .05, .3))); heave(.55 + f * .84, grip, .13 * ramp(u, .05, .25) * (1 - ramp(u, .35, .68)), 1); K.light(2.8, 9.9); K.done(); };
  const shot = (i: number) => shots[i][2];
  // [name, seconds, draw, whose, where their clip's 0 is: x, z, heading]
  const items: [string, number, (t: number) => void, string, [number, number, number]][] = [
    ['Hall', 3.1, shot(0), 'KS', [5.9, 6, 0]], ['In', 4.6, shot(1), 'KS', [4, 10, 0]], ['Pull', 3.22, shot(2), 'KS', [4, 10, 0]],
    ['Slip1', .8, slip(0), 'K', [4, 10, 0]], ['Slip2', .8, slip(1), 'K', [4, 10, 0]], ['Slip3', .8, slip(2), 'K', [4, 10, 0]],
    ['Falls', 2, shot(3), 'KS', [4, 10, 0]], ['Out', 3.9, shot(4), 'KS', [5, 10, 0]], ['Shut', 3.5, shot(5), 'KS', [5, 10, 0]],
    ['Drag', 3.2, (t) => { miss(1.4 + t); }, 'KS', [4, 10, 0]],
    ['Pair', 2.65, (t) => { pair(1.1 + .55 * .95 + .81 + t * .95, 1); }, 'KS', PX],
  ];
  const out: Any = { props: {}, K: {}, S: {}, problems: [] as string[] }, round = (v: number) => Math.round(v * 1e5) / 1e5;
  for (const [name, long, draw, whose, [x, z, head]] of items) {
    const n = Math.round(long * FPS) + 1, inv = new K.holder.matrixWorld.constructor().makeRotationY(-head * Math.PI / 180).multiply(new K.holder.matrixWorld.constructor().makeTranslation(-x, 0, -z)), props: number[][] = [];
    const tracks: Any = {}; for (const w of whose) { const A = w === 'K' ? K : S; tracks[w] = { A, hips: [] as number[][], q: Object.fromEntries(Object.keys(A.bones).map((b) => [b, [] as number[][]])) }; out[w][name] = tracks[w]; }
    for (let i = 0; i < n; i++) { none(); swing.rotation.y = open0; swing.updateMatrixWorld(true); draw(i / FPS); props.push([tilt(undefined), swing.rotation.y].map(round));
      for (const w of whose) { const { A, hips, q } = tracks[w]; A.holder.updateMatrixWorld(true); const h = A.bones.Hips, m = inv.clone().multiply(h.matrixWorld), base = A.holder.matrixWorld.clone().invert().multiply(h.parent.matrixWorld).invert(), at = base.clone().multiply(m), p = h.position.clone(), r = h.quaternion.clone(), k = h.scale.clone(); at.decompose(p, r, k);
        hips.push(p.toArray().map(round)); for (const b in q) { const v = b === 'Hips' ? r : A.bones[b].quaternion; if (!Number.isFinite(v.x)) out.problems.push(`${name} ${w} ${b} ${i}`); q[b].push(v.toArray().map(round)); }
        for (const b of ['Neck', 'Head', 'LeftHand', 'RightHand']) void b; } }
    out.props[name] = props; for (const w of whose) delete tracks[w].A;
  }
  // The rest of the children of a bone that a clip moves: none (checked: only the hips have a place of their own).
  return out;
}
