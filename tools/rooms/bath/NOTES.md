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

## M-021 step 1 (mesh artifacts)

Audit overlaps with `bath__*`: 3 → 0.
- Mixer eccentric links started on the flange back plane (coplanar end caps): links now start 3 mm inside the flanges.
- Curtain rail tube ended on the wall plane, coplanar with the flange backs: tube now ends 4 mm inside each flange.
- Sink pedestal is joined into `bath__bathSink`; toilet cistern, cistern lid and neck are joined into `bath__bathToilet`
  (cistern top raised 5 mm into the lid, no more coincident lid/cistern faces). Reason: each part alone was smaller
  than bake.py's 0.6 m PROBE_MAX, so basin, bowl, cistern, lid and neck each got ONE lightmap texel (a flat
  colour on the phone: the M-019 "flat taupe" note). Joined, sink and toilet are lightmapped pieces (~14k texels/m²
  at 1024, same density as the tub; texel density within 0.68-1.13 of the mean, 32/54 islands, nothing stretched).
- Ceramic `#f3f3f1` r .12 → `#f5f6f6` r .10, enamel `#f1f2f0` r .10 → `#f3f5f5` r .08 (near white, a hair cool so the
  2700 K bulb does not turn it cream). Metal 0, no textures (flat, glazed).
- Floor items lifted 1 mm (pedestal, toilet, apron, bath mat, bin base, plunger, cleaner); duck 1 mm above the rim.
- Known, left: the wall mixer flanges stand 1.8 cm off the west wall (x 4.943 vs wall 4.925) because the bathtub
  collider starts at x 4.97 and its children must stay within 3 cm; moving them onto the wall fails check.json.
  Fix needs the collider (shared/level/apartment.ts) to reach the wall, then `tx = WALL_W + .001`.
- Open-boundary meshes by design: tub shell (bottom hidden in the apron), cup, seat ring, water surface, curtain,
  curtain rings, caddy rims; Poly Haven plunger/cleaner/duck as imported.

## M-021 PBR todo (flat materials: no base-colour texture or no normal/roughness maps)

50 objects. Materials: bath_ceramic, bath_enamel, bath_chrome, bath_mirror, bath_mirror_edge, bath_curtain, bath_water,
bath_black/white/pink/teal/blue_plastic, bath_yellow_sponge, bath_bin_steel, bath_bin_green, bath_glass, bath_bulb,
tiles_wall_4x3 (colour image only).
- bathtub, bathtub_apron, bathtub_curtain, bathtub_drain, bathtub_diverter, bathtub_hose, bathtub_flange_a/b,
  bathtub_mixer_body, bathtub_mixer_link_a/b, bathtub_knob0/1 (+ _x, _y), bathtub_spout, bathtub_shower_handle,
  bathtub_shower_head
- bathSink, bathSink_drain, _tap, _spout, _lever, _cup, _brush0-2, _brush0-2_head, _soap, _soap_pump, _bottle, _soapbar
- bathToilet, bathToilet__open_seat, bathToilet__open_lid, bathToilet_hinge0/1, bathToilet_button, bathToilet_water
- decor: mirror, mirror_shelf, caddy, paper, bin, ceiling_lamp, curtain_rail
Full PBR already: bath mat (polar_fleece), duck, plunger, cleaner (Poly Haven).

## M-021 PBR done (step 2)

Flat materials 21 → 0 own (2 left, not mine: see below). Every flat colour now has a lib detail kind
(near-white albedo × colour as baseColorFactor, the kind's roughness + normal maps; verified in the exported GLB):
- ceramic: bath_ceramic `#e4e6e6` (sink, toilet), bath_enamel `#e3e5e5` (tub)
- metal_brushed + metallic 1: bath_chrome (taps, mixer, hose, shower, rail, brackets, caddy, paper holder, buttons),
  bath_bin_steel
- plastic_gloss: bath_white_plastic `#e2e2de` (seat, lid, hinges, rings, lamp, brushes, bottles), black, pink, teal, blue
- plastic_matte: bath_curtain `#e4e4e1` (PVC shower curtain), bath_bin_green
- rubber: bath_yellow_sponge
- glass: bath_glass (shelf, alpha .35), bath_water, bath_mirror_edge, bath_bulb (emission kept)
- Poly Haven: bath_mat_grey (polar_fleece), duck, plunger, cleaner (own maps)
Left as is: bath_mirror (mirrors are step 4); tiles_wall_4x3 on the tub apron is the shell's tile material (same
name, built by shell.py) — it follows whatever the main session gives the shell tiles.
Note: run.py's check now lists every kind material as "nodes the glTF export drops" (Mapping/Mix/TexCoord) — a
false positive from the checker; the GLB has baseColorFactor + base/normal/metallicRoughness textures with
KHR_texture_transform.
