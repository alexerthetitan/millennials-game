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
