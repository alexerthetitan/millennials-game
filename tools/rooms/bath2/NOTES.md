# bath2 (small bathroom, "Baia 2")

Built from rooms/bathroom-2/* and reference-frames/video3-bath2-*.jpg on the plan v3.5 colliders. Second pass
(quality bar): curved sanitary ware, tubes, Poly Haven bleach bottle; no plain boxes. ~14.2k triangles (budget 40k).
Views: `door` (just inside the doorway → south), `toilet` (NW corner → toilet, tray, vanity), `back` (shower corner
→ door, towel and corner shelf).

Inventory (Bathroom 2 (small)):
- Open shower tray (15 cm, SE corner) with drain; wall mixer with red/blue knobs, curved spout, diverter, feed pipes
  down the wall, hose and hand shower lying in the tray (children of `bath2__bath2Shower`). Bleach bottle in the tray.
- Sink on a blue-and-white vanity: bowed light-blue cabinet with recessed plinth, basin with hollow, black tall mixer,
  soap pump, bottle; `bath2__bath2Sink__open_door` = white curved door on the west half (as seen in the photos),
  hinge on its west edge (open_kind hinge, open_axis z, open_max 100°, 3 mm gap), chrome knob.
  Arched mirror (bevelled edge) and fluorescent bar with emissive tube above it (decor); `bath2__light__0` 45 W.
- Toilet (beige seat): bowl, rear foot, `bath2__bath2Toilet__open_seat` / `__open_lid` in cream (lid hinges on y,
  95/100°, closed). The real cistern hangs on the wall with a flush pipe: wall decor `bath2__decor__cistern`.
- Corner glass shelf with chrome gallery rail and toiletries (NE corner above the toilet, 14 cm deep), towel rail on
  the west wall with a draped beige towel (folds), toilet roll holder by the door.

Collider notes: none wrong. The tray is the full 15 cm (a furniture piece now, not flat decor).

Ceiling light check (M-019 mid-run addition 8): no ceiling fixture added. The photos never show one. The ceiling
strips visible in bathroom-2-4-views (above the shower corner and above the door) are bare. The room's only light is
the fluorescent bar over the arched mirror, which is modelled as `bath2__decor__strip_lamp` with `bath2__light__0`
(45 W, warm). The centre of the ceiling is out of frame in every photo, so a fixture there cannot be ruled out
completely. Xer to confirm. `preview/sbs_ceiling.png`: the photo's top row above the `door` and `toilet` renders.

## M-021 step 1: mesh artifacts

Audit (logs/m021/audit-rooms-before.json → re-audit of a bath2-only GLB): 3 bath2 overlaps → 0.
- `bath2__bath2Shower_link0/1` vs `_flange0/1`: the link tube's back cap sat on the flange's back plane (both at the
  tile face). Flanges now 1 mm off the tiles (6 mm deep), links start 4 mm inside the flange.
- `bath2__decor__strip_lamp` (self): the fluorescent tube's east end cap was flush with the pull switch's west face
  and the tube ran through the switch. Switch moved to x = bcx2 + .245..+.265 (clear of the tube, inside the housing
  ends).
- Toilet seat (`__open_seat`) was an open profile with a slit along its underside (non-manifold, light leak in the
  bake, see-through when lifted): closed back to the first loop and merged.
- Resting contacts 1 mm, per the brief: toilet, shower tray and vanity bottoms 1 mm above the floor; tap, soap and
  bottle 1 mm above the basin rim; shelf bottles 1 mm above the glass; hand shower and hose end lifted 2 mm (handle
  dipped 1 mm into the tray floor); towel-rail and paper-holder flanges 1 mm off the tiles, towel posts start inside
  the flanges.
- Checked on the pre-export meshes: no degenerate faces, all closed solids have positive volume (normals out).
  Left as is: `bath2__bath2Toilet_water` is a single upward water surface (open on purpose);
  `bath2__decor__bleach` (Poly Haven model) has 32 open edges around its cap, not visible.
- Not mine: `shell__bath2__frame_bath2_b` vs `shell__bath2__switch` still overlap (shell).

## M-021 PBR todo

40 of 41 objects have at least one flat material (only `bath2__decor__bleach` is full PBR; the towel cloth is, its
chrome rail is not). Flat materials: bath2_ceramic, bath2_chrome, bath2_hose, bath2_knob_red, bath2_knob_blue,
bath2_vanity_blue, bath2_white_plastic, bath2_teal_plastic, bath2_soap_yellow, bath2_black_tap, bath2_seat_cream,
bath2_water, bath2_glass, bath2_pink_plastic, bath2_mirror, bath2_mirror_edge, bath2_tube.
Objects (material list):
- `bath2__bath2Shower`: bath2_ceramic
- `bath2__bath2Shower_diverter`: bath2_chrome
- `bath2__bath2Shower_drain`: bath2_chrome
- `bath2__bath2Shower_feed0`: bath2_chrome
- `bath2__bath2Shower_feed1`: bath2_chrome
- `bath2__bath2Shower_flange0`: bath2_chrome
- `bath2__bath2Shower_flange1`: bath2_chrome
- `bath2__bath2Shower_handle`: bath2_chrome
- `bath2__bath2Shower_head`: bath2_chrome
- `bath2__bath2Shower_hose`: bath2_hose
- `bath2__bath2Shower_knob0`: bath2_knob_red
- `bath2__bath2Shower_knob1`: bath2_knob_blue
- `bath2__bath2Shower_link0`: bath2_chrome
- `bath2__bath2Shower_link1`: bath2_chrome
- `bath2__bath2Shower_mixer_body`: bath2_chrome
- `bath2__bath2Shower_spout`: bath2_chrome
- `bath2__bath2Sink`: bath2_vanity_blue
- `bath2__bath2Sink__open_door`: bath2_white_plastic
- `bath2__bath2Sink_basin`: bath2_ceramic
- `bath2__bath2Sink_bottle`: bath2_teal_plastic, bath2_white_plastic
- `bath2__bath2Sink_door_knob`: bath2_chrome
- `bath2__bath2Sink_drain`: bath2_chrome
- `bath2__bath2Sink_lever`: bath2_black_tap
- `bath2__bath2Sink_pump`: bath2_white_plastic
- `bath2__bath2Sink_soap`: bath2_soap_yellow
- `bath2__bath2Sink_spout`: bath2_black_tap
- `bath2__bath2Sink_tap`: bath2_black_tap
- `bath2__bath2Toilet`: bath2_ceramic
- `bath2__bath2Toilet__open_lid`: bath2_seat_cream
- `bath2__bath2Toilet__open_seat`: bath2_seat_cream
- `bath2__bath2Toilet_back`: bath2_ceramic
- `bath2__bath2Toilet_hinge0`: bath2_seat_cream
- `bath2__bath2Toilet_hinge1`: bath2_seat_cream
- `bath2__bath2Toilet_water`: bath2_water
- `bath2__decor__cistern`: bath2_chrome, bath2_white_plastic
- `bath2__decor__corner_shelf`: bath2_chrome, bath2_glass, bath2_pink_plastic, bath2_soap_yellow, bath2_teal_plastic, bath2_white_plastic
- `bath2__decor__mirror`: bath2_mirror, bath2_mirror_edge
- `bath2__decor__paper`: bath2_chrome, bath2_white_plastic
- `bath2__decor__strip_lamp`: bath2_chrome, bath2_tube, bath2_white_plastic
- `bath2__decor__towel`: bath2_chrome

## M-021 over-bright check (for the bake step; nothing changed here)

`bath2__light__0`: POINT 45 W, (1, .93, .84), soft size .10, at game (5.545, 11.966, 1.86): 14 cm off the south
wall, 1 cm under the bar, 27 cm from the west wall → hot spot on the west wall / ceiling corner (door.png, top right).
45 W on 2.79 m² = 16 W/m² (bath 12, sebi 3.5). Base colours (sRGB mean / linear): ceiling paint .97 / .94, wall
tiles .905 / .80, ceramic .953 / .90, white plastic .925 / .84, floor .76 / .54: a closed white box, inter-reflection
gain ~1/(1−ρ) ≈ 7–10×.
Proposal: AREA 0.48 × 0.04 m at the tube (5.545, 12.016, 1.875), tilted 30° down facing north, 25 W, (1, .95, .88)
(or POINT 25 W, soft .25, 25 cm off the wall); ceiling ≤ .85 sRGB, tiles mean ≈ .83, ceramic #e0e0dc, plastic #dcdcd6.
