# Notices for the ice, water and candle textures and shaders

Adapted from [glsl-studies](https://github.com/gokayfem/glsl-studies), Copyright (c) 2026 Gökay Aydoğan, MIT (LICENSE-glsl-studies.txt). Used:

- `thermal/lib/04_laminar_to_turbulent_candle_flame.glsl`: baked into `flame*.webp`
- `materials/animated/09_frost.glsl`: baked into `frost*.webp`
- `liquids/lib/12_deep_water_swell.glsl`: the Fresnel and the rings, rewritten
- `showcases/water/fn-209-causticLace.glsl` (Shader Skills, MIT, Copyright (c) 2026 gokayfem): the idea of the lace, rewritten to tile

Keep this file and the licence next to the shipped textures.

## David Hoskins — Hash without Sine

Variants of this hash appear in the sculpt and material common layers, the fur, fibre, leaf and terrain studies identified in the per-file credits, and the following study-union shaders. These are mechanical 11, construction 01–09, textiles 05–14, wear 10–16, liquids 01–15, ice 01–11, plants 01–16 and animal 01–02, plus 136 standalone studies across the expansion collections (`deformation` 04–10, `skin`, `ceramics`, `food`, `granular`, `thermal`, `metals`, `foams`, `electronics`, `fungi_marine`, `urban`, `vfx_palette`, `vfx_stylized`, `vfx_realistic`, and `vfx_animated`) and [`volumes/lib/41_sparse_fog_sun_shaft.glsl`](credit.md#shader-volumes-lib-41-sparse-fog-sun-shaft). The [per-file credits](credit.md) identify each use. [Original shader](https://www.shadertoy.com/view/4djSRW) · [Published copy with notice](https://github.com/dartmouth-vcl/sparse-conv-gpis-shadertoy/blob/master/hash.glsl)

```text
Copyright (c)2014 David Hoskins.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Quadratic distance blends

The material and sculpt common layers mix signed distances using Quilez’s quadratic smooth minimum and maximum. The per-shader entries identify local versions of these blends. Microsoft’s sample publishes the polynomial forms with Quilez’s MIT notice. [DirectX source and notice](https://github.com/microsoft/DirectX-Graphics-Samples/blob/35f6060f2e1884c9807a965a265fa5c6b0326995/Samples/Desktop/D3D12Raytracing/src/D3D12RaytracingProceduralGeometry/SignedDistancePrimitives.hlsli) · [Per-shader credits](credit.md#code-adapted-from-published-snippets)

### Voronoi edges

The common layers’ `voronoi2` and `voronoi3`, the citrus study’s `citrusVoronoi`, and `leaves/lib/11_curled_leaf.glsl`’s `areoleNet` use Quilez’s nearest-cell and bisector search. Cycles identifies the original Voronoi shaders and records Quilez’s 2013 MIT grant for them. [Original Voronoi edges shader](https://www.shadertoy.com/view/ldl3W8) · [Cycles attribution and SPDX notice](https://github.com/blender/blender/blob/c7fc78b81ecb8beb332d064f572d8e2ed9219717/intern/cycles/kernel/svm/voronoi.h#L8-L23)

### Round cone and ellipsoid

The wax study uses Quilez’s round cone between two sphere centers. The kelp study, `plants/lib/17_weathered_hollow_seed_capsule.glsl`, and fur studies 01–03 and 05–10 use his ellipsoid distance bound. A published copy of his primitives demo includes both functions and the original MIT notice. [Original primitives shader](https://www.shadertoy.com/view/Xds3zN) · [Copy with the original notice](https://codepen.io/kynd/pen/dyxzyjV)

The following MIT notice covers the Quilez helpers identified above.

```text
MIT License
Copyright(c) 2013 Inigo Quilez

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files(the Software), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished
to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS
OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```


## Krzysztof Narkowicz — ACES Filmic Tone Mapping Curve

The eleven fibre studies, eleven leaf studies, fur studies 01–09, mechanical studies 01–10, plant studies 16–17, 143 standalone studies across the expansion collections, and [`volumes/lib/41_sparse_fog_sun_shaft.glsl`](credit.md#shader-volumes-lib-41-sparse-fog-sun-shaft) use Narkowicz’s five-coefficient fit. The author offers the implementation under CC0 or MIT. GLSL Studies uses this curve under the [CC0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). [Author’s publication and terms](https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/)
