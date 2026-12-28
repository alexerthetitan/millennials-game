// M-130: the filmed movements of act 1's chases (CMU, free to use; the files: github.com/una-dinosauria/cmu-mocap), laid on Sebi and the four
// players like tug.mjs lays the pull. The bathroom: `Knock` (82_16: on tiptoe, both fists on the door, right and left in turn), `Croon` (120_04)
// and `Sing` (26_04: somebody singing "I'm a little teapot" with all its gestures), `Fume` (his own MxAngryPoint: narrow enough for a doorway, from his model's file: the layer reads only this one), `Bathe` (02_10: bent over the water, up at the knock), `Flush`
// (111_17: down to it with the right hand). The slipper: `Lift` (111_17: up from the floor with something in the right hand), `Toss` (111_33:
// a step and an overhand throw), `Duck` (77_09: down in a crouch, hands up), `DuckRun` (127_37: running, bent low under something).
// The bill: `Flush` again (all the way to the floor and up), `Spread` (79_30: both arms thrown out before them, twice), `Perch` (13_01: down on a high seat, the
// hands behind on its edge, and up from it again). He: `Lift` and `Fume`.
// In each the body looks along its front at MIDDLE, the hips over the floor's 0 there. Run it again after pack.mjs.
// Run: CMU=<folder with the .bvh files> GLTF=<tools/gltf with node_modules> node tools/moves/act1.mjs
import { join } from 'node:path';
import { ahead, film, EXTMeshoptCompression, io, lay, repo } from './filmed.mjs';

/** The front, in filmed.mjs's terms: there the line is the model's x. */
const front = (actor, middle) => ahead(actor, middle) - Math.PI / 2;
const takes = {
  Knock: { of: '82_16', FROM: 3.4, TO: 8, MIDDLE: 5, spread: .36 },
  Croon: { of: '120_04', FROM: 2.2, TO: 9.2, MIDDLE: 5.9, spread: .22 },
  Sing: { of: '26_04', FROM: 1, TO: 8, MIDDLE: 3, fps: 20, roll: true, left: .15 },
  Bathe: { of: '02_10', FROM: 4.2, TO: 5.4, MIDDLE: 5.2, fps: 20 },
  Flush: { of: '111_17', FROM: .4, TO: 2.8, MIDDLE: 3.4, fps: 15 },
  Spread: { of: '79_30', FROM: .8, TO: 3.2, MIDDLE: 1, fps: 15 },
  Perch: { of: '13_01', FROM: 3, TO: 8.6, MIDDLE: 5, fps: 12 },
  Lift: { of: '111_17', FROM: .2, TO: 3.2, MIDDLE: 3.4 },
  Toss: { of: '111_33', FROM: 1, TO: 3, MIDDLE: 1.2 },
  Duck: { of: '77_09', FROM: 1.5, TO: 3.66, MIDDLE: 1.5, fps: 15 },
  DuckRun: { of: '127_37', FROM: 1.3, TO: 2.75, MIDDLE: 1.4, spot: true, fps: 20 },
}, HIS = ['Knock', 'Croon', 'Lift', 'Toss'];
for (const [name, { of, ...how }] of Object.entries(takes)) {
  const actor = film(of), way = { ...how, line: front(actor, how.MIDDLE) };
  if (HIS.includes(name)) await lay(actor, 'shared/sebi/phone/sebi.glb', 'shared/sebi/moves.glb', name, way);
  else for (const who of ['alex', 'rada', 'marica', 'klax']) await lay(actor, `shared/players/phone/${who}.glb`, `shared/players/moves/${who}.glb`, name, way);
}

/** A clip his model has, as it is, for the layer too. */
const from = (await io.read(join(repo, 'shared/sebi/phone/sebi.glb'))).getRoot().listAnimations().find((clip) => clip.getName() === 'MxAngryPoint');
const his = await io.read(join(repo, 'shared/sebi/moves.glb')), root = his.getRoot(), buffer = root.listBuffers()[0];
for (const old of root.listAnimations()) if (old.getName() === 'Fume') { for (const x of [...old.listChannels(), ...old.listSamplers()]) x.dispose(); old.dispose(); }
const fume = his.createAnimation('Fume');
/** In whole numbers (floats): the packing below makes them small again. */
const plain = (a) => { const n = a.getElementSize(), out = new Float32Array(a.getCount() * n), one = []; for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, one), i * n); return his.createAccessor().setType(a.getType()).setArray(out).setBuffer(buffer); };
for (const channel of from.listChannels()) {
  const node = root.listNodes().find((x) => x.getName() === channel.getTargetNode().getName()), path = channel.getTargetPath();
  // The fingers have a layer of their own (shared/characters/fingers.ts).
  if (!node || path === 'scale' || path === 'translation' && node.getName() !== 'Hips' || /Proximal|Intermediate|Distal/.test(node.getName())) continue;
  const sampler = his.createAnimationSampler().setInput(plain(channel.getSampler().getInput())).setOutput(plain(channel.getSampler().getOutput())).setInterpolation(channel.getSampler().getInterpolation());
  fume.addSampler(sampler).addChannel(his.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
}
// Where the filming lost an arm for one frame (over 20 degrees, and 3.5 times the frames beside it): spread over the five frames round it.
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((sum, v, i) => sum + v * b[i], 0)))) * 180 / Math.PI;
for (const animation of root.listAnimations().filter((x) => ['Knock', 'Croon'].includes(x.getName()))) for (const channel of animation.listChannels()) {
  if (channel.getTargetPath() !== 'rotation') continue;
  const out = plain(channel.getSampler().getOutput()), key = (i) => out.getElement(i, []), step = (i) => i > 0 && i < out.getCount() ? angle(key(i - 1), key(i)) : 0;
  let jumps = 0;
  for (let i = 3; i < out.getCount() - 2; i++) {
    if (step(i) < 20 || step(i) < 3.5 * Math.max(step(i - 1), step(i + 1))) continue;
    const a = key(i - 3), b = key(i + 2), near = a.reduce((sum, v, k) => sum + v * b[k], 0) < 0 ? -1 : 1; jumps++;
    for (let k = 1; k < 5; k++) { const q = a.map((v, c) => v * (1 - k / 5) + b[c] * near * k / 5), long = Math.hypot(...q); out.setElement(i - 3 + k, q.map((v) => v / long)); }
  }
  if (jumps) { console.log(animation.getName(), channel.getTargetNode().getName(), jumps); channel.getSampler().setOutput(out); }
}
for (const accessor of root.listAccessors()) if (accessor.listParents().every((x) => x === root)) accessor.dispose();
his.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(join(repo, 'shared/sebi/moves.glb'), his);
