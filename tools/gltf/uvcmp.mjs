// Which nodes changed their lightmap UVs between two exports: node --max-old-space-size=8000 tools/gltf/uvcmp.mjs <a.glb> <b.glb>
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; 
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); const load = async (p) => { const d = await io.read(p); const m = new Map(); for (const n of d.getRoot().listNodes()) { const me = n.getMesh(); if (!me) continue; me.listPrimitives().forEach((p, i) => { const a = p.getAttribute('TEXCOORD_1'); if (a) m.set(n.getName() + '#' + i, a.getArray()); }); } return m; };
const [a, b] = await Promise.all(process.argv.slice(2).map(load)); let bad = 0, big = []; const rooms = {};
for (const [k, u] of a) { const v = b.get(k); let d = v && v.length === u.length ? 0 : 9; if (!d) for (let i = 0; i < u.length; i++) d = Math.max(d, Math.abs(u[i] - v[i])); if (d > 5e-4) { bad++; big.push(k + ' ' + d.toFixed(4)); const r = k.replace('shell__', '').split('__')[0]; rooms[r] = (rooms[r] ?? 0) + 1; } }
console.log(a.size, b.size, 'different', bad, rooms, big.slice(0, 12));
