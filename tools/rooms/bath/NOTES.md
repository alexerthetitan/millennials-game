# bath (main bathroom, "Baie")

Built from rooms/bathroom/bathroom-4-views.jpg, bathroom-entrance.jpg and reference-frames/video-bath1/2.jpg.
Second pass (quality bar): everything is lofted/curved sanitary ware, tubes and Poly Haven models; no plain boxes.
~33.6k triangles. Views: `door` (doorway → tub), `tub` (tub end → door, sink/mirror/toilet on the left),
`sink` (east wall: sink, mirror, toilet).

Inventory (Bathroom (big)):
- Bathtub + white shower curtain: enamel shell with rim and hollow, tiled apron (shell wall tile material), drain,
  wall mixer (eccentrics, cross knobs, curved spout, diverter), hose + hand shower in the tub, rubber duck (Poly Haven)
  on the rim, pleated curtain gathered at the east end (children of `bath__bathtub`). Rail with flanges and 12
  curtain rings is decor at 2.0 m.
- Pedestal sink + arched mirror: basin with rim, back ledge and bowl, pedestal, single-lever mixer with curved spout,
  drain; arched frameless mirror with bevelled edge, glass shelf on chrome brackets with toiletries (decor).
- Toilet: bowl with trap and water, neck, cistern with lid and push button; `bath__bathToilet__open_seat` and
  `__open_lid` (open_kind lid, open_axis y, origin on the hinge line, open_max 95/100°, closed). Plunger (Poly Haven)
  inside the toilet footprint.
- Bath mat (grey fleece, 1.5 cm), pedal bin with lid and pedal, cleaner bottle (Poly Haven) inside the sink
  footprint; toiletries: toothbrush cup with brushes, soap pump, bottle, soap bar, shower caddy (wire baskets,
  bottles, sponge) on the west wall, toilet roll holder.
- Ceiling batten + bare bulb (decor) and `bath__light__0` (point, 60 W, warm).
- Imported Poly Haven materials: only math/mix nodes the glTF export drops are removed in `model()`; the packed roughness route (Separate Color) stays.

Collider notes: bathtub collider (4.97..6.65) leaves 4.5 cm at both walls; the tub runs wall to wall within the
±3 cm tolerance. bathSink/bathToilet colliders now sit against the east wall (no gap any more).
