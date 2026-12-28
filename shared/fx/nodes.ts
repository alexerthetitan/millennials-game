// M-065. Injected by the lazy WebGPU kit. Keep all renderer imports out of the phone bundle.
// The water and crystals use the same offline studies and coverage as the WebGL shaders.
import type * as THREE from 'three/webgpu';
import type * as TSL from 'three/tsl';
import type { live } from '../gpu/still.ts';
import type { beam } from '../gpu/torch.ts';

type Nodes = Pick<typeof TSL, 'cameraPosition' | 'positionWorld' | 'positionGeometry' | 'normalWorldGeometry' |
  'texture' | 'pmremTexture' | 'vec2' | 'vec3' | 'vec4' | 'float' | 'smoothstep' | 'mix' | 'uv' | 'step'>;
type N = any;
type Inputs = Record<string, { value: N }>;
type Kind = 'stream' | 'bath' | 'ice' | 'frost' | 'steam' | 'wet' | 'drops';
export type FxMaterial = (kind: Kind, inputs: Inputs) => THREE.Material;

export function nodeMaterials(nodes: Nodes, Basic: typeof THREE.MeshBasicNodeMaterial, read: typeof live, cone: typeof beam): FxMaterial {
  const { vec2, vec3, vec4, float, texture, pmremTexture, step, mix, smoothstep: smooth, uv } = nodes;
  const at: N = nodes.positionWorld, own: N = nodes.positionGeometry, normal: N = nodes.normalWorldGeometry;
  const eye: N = nodes.cameraPosition;
  const pale: N = vec3(.8, .92, 1);
  return (kind, u) => {
    const m = new Basic({ transparent: true, depthWrite: false, fog: false });
    const now = (name: string): N => read(u[name].value, () => u[name].value);
    const t = now('time'), torch = now('torch'), room = now('room');
    const beam = now('tint').mul(torch).mul(cone()).mul(1.35);
    const lit = room.add(beam), view = eye.sub(at).normalize();
    const sample = (p: N): N => texture(u.map.value, p);
    const finish = (rgb: N, a: N) => {
      m.colorNode = vec4(rgb.max(0).div(a.max(.001)), a);
      return m;
    };
    const shine = (n: N, x: number, y: number, z: number, power: number) =>
      n.dot(view.add(vec3(x, y, z)).normalize()).clamp().pow(power);

    if (kind === 'frost') {
      const st: N = uv(), a = sample(st.mul(vec2(.62, .36)).mul(.95)), r = st.sub(.5).length().mul(2);
      const ice = a.b.mul(smooth(0, .14, r.negate().add(1.25).sub(a.a.sub(.3).mul(.55)))).mul(smooth(.8, 1, r).oneMinus());
      const k: N = vec3(a.r.sub(.5).mul(1.5), 1, a.g.sub(.5).mul(-1.5)).normalize();
      return finish(lit.mul(vec3(.58, .74, .86).mul(.85).add(shine(k, .1, .45, .1, 60).mul(.55))).mul(ice), ice.mul(.8));
    }
    if (kind === 'steam') {
      const st: N = uv(), p = st.mul(now('patch_')), flow = t.mul(now('flow'));
      const mask = smooth(0, .3, st.x.min(st.x.oneMinus())).mul(smooth(0, .18, st.y)).mul(smooth(.65, 1, st.y).oneMinus());
      const a = sample(p.add(flow)).bias(2).a.mul(sample(p.mul(1.9).add(flow.mul(1.7)).add(.37)).bias(1).a.mul(.75).add(.55));
      const cover = mask.mul(.48).mul(now('amount')).mul(smooth(-.15, 1.05, a)).mul(smooth(.25, .8, at.sub(eye).length()));
      return finish(room.mul(1.1).add(beam.mul(.75)).mul(vec3(.74, .85, .93)).mul(cover), cover);
    }
    // M-176: the shower's wall and drops (shower.ts has the same in GLSL).
    if (kind === 'wet') {
      const st: N = uv(), a = sample(vec2(st.x.mul(1.3), st.y.mul(.16).add(t.mul(.07)))).a;
      const mask = now('amount').mul(smooth(0, .25, st.x.min(st.x.oneMinus()).add(a.sub(.5).mul(.12)))).mul(smooth(.45, 1, st.y.add(a.sub(.5).mul(.35))).oneMinus());
      const cover = mask.mul(a.mul(.22).add(.24)), glint = mask.mul(a.pow(3)).mul(.4);
      return finish(lit.mul(cover.mul(vec3(.20, .25, .27)).add(glint.mul(vec3(.80, .92, 1)))), cover.add(glint));
    }
    if (kind === 'drops') {
      const seed: N = uv(), s = t.mul(2.1).add(seed.y.mul(7)).fract().mul(.46), way = seed.x.mul(6.2832);
      const y = seed.y.mul(5.7).fract().mul(.9).add(1).mul(s).sub(s.mul(s).mul(4.9));
      const out = seed.x.mul(3.3).fract().mul(.3).add(.14).mul(s).add(.02);
      m.positionNode = own.mul(vec3(1, 1.5, 1)).mul(seed.y.mul(.003).add(.0035)).mul(step(0, y)).add(vec3(way.cos().mul(out), y, way.sin().mul(out)));
      return finish(lit.mul(vec3(.86, .96, 1)).mul(.8), float(.8));
    }
    if (kind === 'ice') {
      const way = view.negate(), side = normal.abs();
      const p = side.y.greaterThan(side.x.max(side.z)).select(own.xz, side.x.greaterThan(side.z).select(own.zy, own.xy));
      const a = sample(p.mul(1.25).add(.31));
      const n = normal.add(vec3(a.x.sub(.5), a.y.sub(.5), a.x.sub(a.y)).mul(a.b).mul(.55)).normalize();
      const rim = normal.dot(view).clamp().oneMinus().pow(2.4);
      const away = own.xy.add(way.xy.mul(.1)).mul(vec2(1, 1.15)).length();
      const frost = smooth(.085, .20, away.sub(a.a.sub(.5).mul(.1))).mul(a.b.mul(.65).add(.35)).mul(.75);
      const milk = smooth(-.19, .02, own.y).oneMinus().mul(.5).add(smooth(.1, .24, own.mul(vec3(1, 1, .6)).length()).mul(.22)).mul(smooth(.05, .13, away));
      const back = way.reflect(n);
      const patch = smooth(.15, .75, back.y).mul(.3).add(smooth(.8, .95, back.x.abs()).mul(.35));
      const veil = sample(p.add(way.xy.mul(.09)).mul(3.1)).a.pow(3).mul(smooth(.07, .16, away)).mul(.35);
      const hits = now('cracks');
      // Ray intersections with three fracture planes. Never sample through a zero denominator.
      const sheet = (axis: N, off: number, seed: number, hit: number) => {
        const up = axis.normalize(), d = way.dot(up), edge = own.dot(up).sub(off);
        const dist = edge.negate().div(d.abs().lessThan(.0001).select(float(.0001), d));
        const q = own.add(way.mul(dist)), b = sample(vec2(q.dot(vec3(1.7, .6, .9)), q.dot(vec3(-.5, 1.9, .8))).add(seed));
        const inside: N = step(0, dist).mul(step(q.x.abs(), .185)).mul(step(q.y.abs(), .165)).mul(step(q.z.abs(), .145));
        const ragged = smooth(.30, .62, q.xy.add(vec2(seed * .2 - .1, .02)).length().mul(3.4).add(b.a.sub(.5).mul(.5))).oneMinus();
        const line: N = smooth(.0012, .0045, edge.add(b.x.sub(.5).mul(.018)).abs()).oneMinus();
        return vec2(inside.mul(ragged).mul(b.a.pow(2).mul(.9).add(.3)), line).mul(step(hit, hits));
      };
      const c = sheet(vec3(.55, .8, .25), .035, .13, 1).max(sheet(vec3(-.75, .55, .35), -.02, .57, 2)).max(sheet(vec3(.2, -.5, .85), .03, .81, 3));
      const broken = c.x.mul(.55).add(c.y.mul(.9)).clamp().mul(mix(.12, 1, smooth(.06, .10, away)));
      const dial = own.xy.add(way.xy.mul(own.z.add(.025).negate().div(way.z.max(.001)))).abs().sub(vec2(.083, .058));
      const mask = mix(.055, 1, smooth(0, .032, dial.x.max(dial.y)));
      const cover = rim.mul(.55).add(.20).add(frost.mul(.42)).add(milk.mul(.55)).add(patch.mul(.25)).add(veil.mul(.5)).add(broken.mul(.7));
      const rgb = rim.add(milk).mul(.3).add(.17).mul(vec3(.2, .46, .6))
        .add(pale.mul(frost.mul(.36).add(rim.mul(.5)).add(milk.mul(.3)).add(patch.mul(.28)).add(veil)))
        .add(broken.mul(vec3(.88, .97, 1))).add(shine(n, .15, .35, 0, 90).mul(.8));
      return finish(rgb.mul(lit).mul(mask), cover.min(.93).mul(mask));
    }
    const mirror = (n: N) => {
      const r = view.negate().reflect(n);
      const d = r.abs().max(.0001).mul(r.sign().add(.5).sign());
      const far = now('high').sub(at).div(d).max(now('low').sub(at).div(d));
      const hit = at.add(r.mul(far.x.min(far.y).min(far.z)));
      const sky: N = pmremTexture(u.sky.value, hit.sub(now('eyeAt')).normalize(), float(.08));
      return sky.rgb.mul(room.add(beam.mul(.35)));
    };
    if (kind === 'stream') {
      const size = now('size'), down = own.y.negate().mul(size.y);
      const pulse = down.mul(62).sub(t.mul(26)).add(own.x.mul(2)).sin().mul(.16).mul(smooth(.04, .22, down));
      const radius = down.mul(-9).exp().mul(.38).add(.62).mul(pulse.add(1)).add(smooth(.94, 1, own.y.negate()).mul(.35)).mul(size.x);
      const sway = t.mul(9).sub(down.mul(14)).sin().mul(.0048).mul(down);
      m.positionNode = vec3(own.x.mul(radius).add(sway), down.negate(), own.z.mul(radius));
      const a = sample(vec2(uv().x.mul(2.2), down.mul(.55).sub(t.mul(1.35))));
      const n = normal.add(vec3(0, a.y.sub(.5).mul(.9), 0)).add(normal.cross(vec3(0, 1, 0)).mul(a.x.sub(.5).mul(.8))).normalize();
      const edge = n.dot(view).clamp().oneMinus().pow(2.2), glint = shine(n, .35, .5, -.2, 26);
      const striation = smooth(.45, .75, edge).mul(smooth(.75, 1, edge).oneMinus());
      const body = now('thick').mul(a.a.mul(.3).add(.22));
      const rgb = mirror(n).mul(edge.mul(.8).add(.1)).add(lit.mul(a.a.pow(2).mul(.45).add(.06).mul(vec3(.8, .9, .95))
        .add(glint.mul(.9)).sub(striation.mul(vec3(.1, .08, .07))).add(body.mul(vec3(.66, .86, .96)))));
      return finish(rgb, body.add(edge.mul(.45)).add(.12).add(a.a.pow(2).mul(.34)).add(glint.mul(.4)).clamp());
    }

    const p = at.xz, black = now('black'), run = now('run'), depth = now('depth'), slow = t.mul(mix(1, .35, black));
    const a = sample(p.mul(1.1).add(slow.mul(vec2(.021, .013))));
    const b = sample(p.yx.mul(mix(1.9, .8, black)).sub(slow.mul(vec2(.017, .026))));
    const off = p.sub(now('hit')), d = off.length();
    const rings = run.mul(.42).mul(d.mul(95).sub(t.mul(15)).cos()).mul(d.mul(-4.5).exp()).mul(smooth(0, .05, d))
      .add(black.mul(.07).mul(d.mul(26).sub(t.mul(1.7)).cos()).mul(d.mul(-1.6).exp()));
    const slope = a.xy.add(b.yx).sub(1).mul(mix(run.mul(.22).add(.16), .06, black)).add(off.div(d.max(.01)).mul(rings));
    const n: N = vec3(slope.x.negate(), 1, slope.y.negate()).normalize();
    const fresnel = n.dot(view).clamp().oneMinus().pow(5).mul(.95).add(mix(.05, .075, black)).min(1);
    const thick = depth.div(view.y.max(.35)), cover = mix(thick.mul(-1.2).exp().oneMinus(), .97, black);
    const q = p.sub(view.xz.mul(thick).mul(.6)).mul(1.5).add(slope.mul(.16));
    const lace = sample(q.add(t.mul(.012))).b.min(sample(q.yx.mul(1.1).sub(t.mul(.015))).b.add(.25));
    const body = lit.mul(mix(vec3(.4, .62, .62), vec3(.004, .005, .007), black)).mul(cover)
      .add(lit.mul(vec3(.85, 1, .97)).mul(black.oneMinus()).mul(lace.pow(2)).mul(.055).mul(fresnel.oneMinus()));
    const foam = run.mul(smooth(0, .10, d.add(a.a.sub(.5).mul(.07))).oneMinus()).mul(a.a.mul(.55).add(.45)).mul(.75);
    const r = view.negate().reflect(n), dir = r.xz.abs().max(.0001).mul(r.xz.sign().add(.5).sign());
    const tub = now('tub'), rim = now('rim');
    const side = tub.zw.sub(p).div(dir).max(tub.xy.sub(p).div(dir));
    const seen = mix(lit.mul(vec3(.62, .62, .60)), mirror(n), smooth(rim.sub(.012), rim.add(.012), r.y.mul(side.x.min(side.y))));
    const rgb = body.mul(fresnel.oneMinus()).add(seen.mul(fresnel).mul(mix(1, 1.6, black)))
      .add(torch.mul(shine(n, 0, .55, 0, 260)).mul(vec3(.8, .85, .9)));
    return finish(mix(rgb, lit.mul(vec3(.92, .97, 1)), foam), cover.oneMinus().mul(fresnel.oneMinus()).mul(foam.oneMinus()).oneMinus());
  };
}
