# Bag items (M-030 step 10)

`build.py` models the 25 bag items from scratch (no imports, no textures), exports them to
`shared/items/items.glb` and renders previews.

```
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup -P tools/items/build.py            # build + export + previews (~15 s)
$B -b --factory-startup -P tools/items/build.py -- ceai    # one item, previews only, no export
$B -b --factory-startup -P tools/items/build.py -- --no-render
```

Outputs:
- `shared/items/items.glb`: 25 root nodes named by id (`zara`, `cupon`, `haine`, `telecomanda`, `siguranta`,
  `lanterna`, `ceai`, `scandura`, `cuie`, `ciocan`, `cheie`, `galeata`, `carpa`, `banda`, `moneda`, `guma`,
  `ciorapi`, `ulei`, `foarfeca`, and the finds of floors 1 to 3 (M-054): `sclipici`, `tort`, `dulceata`, `facalet`, `spray`, `lant`). Each is one mesh (1 to 3 primitives, one per material) with identity transform,
  origin at the centre of its bottom (rests at y = 0), front towards +Z, real size in metres. All 25 sit at the
  origin; clone the node you need. Extras: `{"item": "<id>"}`. POSITION + NORMAL only (no UVs, no images),
  not quantized, materials single-sided.
- `tools/items/preview/<id>.png` (256 px) and `sheet.png` (5 x 5, same order as above).
- `logs/m030/items/stats.json` (triangles, materials, size per item) and `build.log`.

Notes:
- Small print (ZARA, 20 %, stitching, grain) is single upward-facing quads 0.1 to 0.3 mm above
  the surface; seen edge-on they disappear, which is fine at game distance.
- Metals use metallic 0.6 to 0.7 (not 1.0) so they still read without an environment map in three.js.
- Flat items (magazine, coupon, coin, scissors, socks) lie flat; for 64 to 128 px icons view them from above
  (the previews use a higher camera for those).
- Units in `build.py` are centimetres; `Item.finish()` scales to metres and recentres.
