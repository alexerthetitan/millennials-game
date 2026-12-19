# Decisions made while building

## 2026-12-18 · M-001
- Use one room per development process, two to four connected picks to start and no new picks after start. This matches the demo group size.
- Keep a private random token per tab. Refresh and transport reconnect recover a seat. A closed tab loses it, so restart the server to release abandoned seats. Independent tabs can simulate different phones.
- Use the host origin on port 5173 to enable start on a trusted LAN. The phone page on 5174 loads the server's own Socket.io client from port 3000. No user accounts or durable storage.
- Prefer en0 for the QR address on this Mac, with LAN_IP as an override. Scan to open the client, then type the code shown on the host.

## 2026-12-18 · M-010
- Use a single root TypeScript project, ESLint on Node's position-preserving type-stripped source and Node's native test runner. This keeps checks offline after install. Type errors and unused symbols are checked by tsc.

## 2026-12-18 · M-002
- Use +x right and +z down in the translated SVG. The 75 cm entry strip belongs to the hall and the guessed strip is a walkable runner. The unlocated front door is a continuous exterior wall. Guessed kitchen volumes are counters.
- Start players standing along the couch edge facing the TV. Players pass through each other to keep the narrow doors playable. Use an 18 cm radius and 2 m/s walk speed.
- Doors start open and retract into the frame. Reject closing across any occupied capsule, even a reserved disconnected one. Switches operate from the room side, with a second button if the door is also within reach.
- Tint each room's combined vertex-coloured geometry for the two lighting states. Use a single static mesh per room plus a shared structural mesh. No runtime shadows or baked textures.
- Leave future Hide, Inventory and Sabotage controls visibly disabled until their cards. The red thermostat is a noninteractive prop.

## 2026-12-18 · M-002 controller correction
- Xer's latest direction applies landscape only to play. Keep the original join, pick and waiting layouts in either orientation. Fit a centred 16:9 view inside all four safe-area insets. Keep action controls at lower right and the whole right half behind them available for look.
- Attempt fullscreen and landscape lock once as play starts. A remote start can lack browser user activation, so either call may fail. Portrait then covers the view and stops local motion until the phone rotates.

## 2026-12-18 · M-003
- Use a 3 × 3 grid matching the rough floor plan, with the shared HUD in the centre. Repeat the connected occupants' names on each feed so a player behind a wardrobe or in the bent hallway can still be located.
- Display elapsed server ticks as an eight-minute countdown, clamped to zero. The timestamp uses the host clock. Heat stays at zero and the watch is idle. No heat simulation, end condition or NPC is included in Run 1.

## 2026-12-18 · M-011
- Xer's full-screen request supersedes the fixed 16:9 framing. Render behind notches and inset only the controls. Keep the portrait guard exclusive to play and use the system UI font for Romanian glyphs.

## 2026-12-18 · M-012
- The first phone to claim a character leads. Pass control to a connected player on disconnect. The TV can open selection, and only the leader phone can choose a level or return the group.
- Keep two locked cards. A completed first level changes the second card to a disabled coming-soon preview. Save the achievement across rooms on the TV's browser and mirror it in the current room. Phones cannot restore progress.

## 2026-12-18 · M-004
- Cap the display and model at the target. Each switch resets fractional heating or cooling and the hold. A completed hold on the final tick wins. The thermostat is usable within one metre on the bedroom side only.
- Follow Xer's newer level flow. Results return to level selection with a second route back to the lobby, keeping the group intact.

## 2026-12-18 · M-005
- Use a 10 cm cardinal grid and player-sized horizontal collision. Sebi opens ordinary doors when he reaches them. Vision covers 90 degrees and five metres, shortened to 1.2 metres for a target in darkness. Walls, closed doors and eye-height furniture occlude it.
- Timed routines use 20–30 second windows. Resume the interrupted stop after investigating or responding. Watch thresholds fire once each per round. Compound the 10% boost on thermostat runs only. Opening bait uses base response speed.

## 2026-12-18 · M-014
- Integrate the local stick every rendered frame with shared collision and bounded speed. Replay motion after the last acknowledged input. Ease correction with a 125 ms time constant and snap over 85 cm. Cap elapsed time on resume.
- Use a 100 ms server-tick buffer for remote actors. Blend headings over the shortest angle and hold the last sample during long gaps.
- Cap the wall at DPR 1 and 1920×1080 internal pixels, preserving aspect. Keep eight simultaneous feeds until a measured rate warrants further reduction. Snapshot age measures time since the last packet reached this display.

## 2026-12-18 · M-013
- The TV origin is the admin channel on this trusted LAN. Phones receive explicit rejection for navigation, and the former start command no longer exists. Require one connected character and allow solo rounds.
- Keep locked cards focusable for controller-style browsing but inert. Back from play or results opens levels. Back from levels returns to the lobby.

## 2026-12-18 · M-015
- Preserve the exact button label USE requested by Xer. The Romanian hint describes the action. Only existing targets participate. Limit selection by room, reach, horizontal and vertical aim and rank visible control centres by distance. The server checks again at the actual position.
- Raise Sebi's base thermostat response from 2 to 2.6 m/s. Compound by 10% at 5, 10, 13, 16, 19, 22 and 23 °C. Each threshold fires once per round, including 23. After the final interruption the team can restart the hold. This preserves a win path before distractions exist.

## 2026-12-18 · M-016
- Preserve the roster of everyone who played this round, including disconnects and returning players. Exclude unused reserved seats. Solo wins get a self-hug.
- Use seven seconds and a fictional 9,999 euro bill. Host playback is local and can be skipped. Phones celebrate immediately and stay on results until the TV chooses the next action.
- Draw the cutscene on a 2D canvas, staged in apartment metres through a Three.js camera projection, instead of a WebGL scene. It is cheap on the TV and needs no models; swapping in the backlog GLB models will need a WebGL version of the same staging.
- The browser check forces the win through the live round (temperature 23 °C, hold one tick from done) on side ports, so a running dev server is left alone. Everything after that tick is the real server, host and phone code.

## 2026-12-18 · R3-0b
- Ship 960 px wide webp copies of the transparent logo originals (103 KB and 79 KB, from 1.3 MB and 4.6 MB). The logos are stickers on the cream page with one hard drop-shadow (6 px, ink); the old dark card, rounded corners and pink offset are gone. The level card keeps its yellow card, with the transparent logo on it and no extra shadow.

## 2026-12-18 · M-017
- The 15 s reservation runs on the server clock (`Room` takes an injectable clock for tests). The TV gets whole seconds left in `players[].reconnect`; the server publishes only when that number changes or a seat is freed.
- Lobby and level select share the timer. Entering either from a round or its result starts it for everyone still absent. Starting a round clears every timer: absent players keep their seat for the whole round and its result.
- A token that expired joins as a new player without a character. The phone keeps room code and token in `localStorage` and rejoins on launch; a remembered code that the server no longer knows shows the empty form, not an error.
- Two tabs of the same browser share `localStorage`, so the second tab takes over the first one's seat. Real phones are separate devices; browser checks use one context per phone.

## 2026-12-18 · M-018
- The outline is a box frame: the 12 edges of the target's box as thin unlit bars in one InstancedMesh (one draw call), drawn over the scene (no depth test) so walls never hide part of the selected target. Bar width grows with distance (1.1 cm per metre, at least 1.4 cm) so it stays a few pixels wide on a phone.
- Colours live in `shared/highlight.ts` (`OUTLINE`: green on, red off, yellow neutral) with `outlineState()`; items and hiding spots in M-006/M-007 pass `'item'`/`'hide'` and get yellow.
- Switches get a 26 × 30 cm proxy box around the 9 cm switch. Doors frame the whole doorway (open or closed).
- The action text moved to the USE button's `aria-label`; nothing is printed under the reticle.

## 2026-12-18 · M-006
- Order per Xer's playtest: ear eject first, then the lecture, then hiding. Each is its own commit with tests and a real 2-phone check.
- Ear eject: Sebi only reacts to players he *sees* standing in his room (same `sees()` cone and darkness rules as alerts). Chase 2.4 m/s, grab at 0.7 m, walk out at 1.4 m/s to the hallway point (5.1, 7.2) just outside his door. The held player follows 0.6 m behind on Sebi's own footprints, so they never end up inside a wall. Alerts and heating that come in during an eject or lecture wait until he is free; an interrupted walk to the thermostat resumes afterwards.
- The win-flow tests (round, transport) create their Room with `{ ejects: false }`: their scripted player stands at the thermostat in Sebi's room, which now gets them walked out.
- Lecture trigger: a USE that actually changes something (door, light, heating) while Sebi sees the player and the player is outside his room. Inside his room it is an eject matter. The take screen is private: the server sends `lecture` only to the lectured phone and only when it changes; public snapshots carry just `held: 'lecture'`.
- Lecture timing (all server ticks): pick 15 s (silence = wrong), right 1.5 s, full take 8 s (cannot be skipped), verdict 10 s (silence = agree), grumble 5 s. Answer order is shuffled per take.
- Takes: the 20 statements from the vault note v3 (nothing about heat or the apartment so Sebi does not guess the level); answers and full takes are placeholder guesses. A test rejects heat/thermostat words.
- Hiding: beds (3) and wardrobes (2) are USE targets within 0.7 m of the piece, outlined yellow over the whole piece. A hidden player is removed from the list Sebi gets, so he cannot see, chase, eject or lecture them. They cannot move or use anything; USE (aimed anywhere) brings them out at the same spot. More than one player may share a spot. Starting a round clears hiding.
- The TV shows a hidden player's chip dimmed with a closed-eye icon in the room feed; no 3D marker, so the TV view stays readable.
- After the subagent pass (reviewer, tester, Sebi sims): hiding needs the player in the same room as the spot (the Andrei and Marica wardrobes are back to back across a wall); a lecture is capped at 60 s (he is busy and skips alerts the whole time, so an ignored lecture could otherwise run ~99 s); alerts missed while busy count as one alert and one trip, not a burst; a dropped phone keeps its lecture (so locking the screen is no escape) but a dropped chase target is let go; result and lobby snapshots carry no `held`/`hidden`. The phone's lecture panel rebuilds only when the stage or take changes; the countdown updates in place so taps are not lost.
- `shared/data/sebi-questions.ts` is player-facing Romanian outside `shared/strings.ro.ts` on purpose: Task 06 asks for a data file that a spreadsheet export can replace. Data files under `shared/data/` are the agreed exception; UI strings stay in `strings.ro.ts`.

## 2026-12-18 · M-019
- Plan v3.5 (66 px/m, origin 73,73) is the source of truth for sizes. Where the plan and the photos disagree, the collider follows the plan and the mesh is modelled to the collider (noted per room in `tools/rooms/<room>/NOTES.md`).
- Not on the plan, added from the photos at Xer's request: the white pilaster in the living room's SE corner (x 11.03–11.41, z 4.41–4.68, full height) with the heating riser pipe in front of it (visual only, no collider). The TV-unit collider is trimmed to x 11.0 to leave it free.
- The living-room accent paints the whole TV wall plane, the 0.26 m stub and the lintel by the door included (Xer: blue over its full width). The door stays on the south wall as on the plan.
- Ceiling lights: every room's photos were checked. The hall and bath 2 photos show no ceiling fixture (hall: brass wall lamps; bath 2: the strip lamp over the mirror), so none was invented.
- Look: Blender-baked lightmaps per room, two states (light on = HDRI + room fixtures, off = HDRI only), swapped by the light switch. Phones get the same lightmaps (half size) on MeshBasic; only the post-processing (SSAO, bloom) is TV-only.
- TV quality presets high/medium/low picked automatically (step down under 45 fps once the apartment has settled), `?quality=` overrides.
- Lightmap atlas: shell surfaces first; small or island-heavy props get a single probe square (top-down light of their spot) instead of hundreds of tiny islands.

## 2026-12-18 · M-021
- Step 0, hiding: neither a logic probe over every reachable floor cell nor a real 2-phone browser run reproduced a stuck exit at any bed or wardrobe; the one reproduced "vanish" is a phone that drops off the Wi-Fi (locked screen, app switch) while hidden or standing: the TV removed dropped players from the feeds and the chips. Fixes: during a round a dropped phone's character stays drawn (greyed) with a faded chip; coming out of a spot puts the player on the spot they hid from when it is still free, else the nearest free floor in reach of the spot that is clear of other players and Sebi, on its side of the walls and in the room camera's picture (frustum for a 16:10 screen, not behind tall furniture); the phone reconnects at once when it becomes visible again; the hiding dim is a dark layer instead of a CSS filter on the WebGL canvas; a lost WebGL context reloads the phone once (the token rejoins the seat).
- Sebi still ignores dropped players (unchanged since M-017/M-006).
- Step 0, TV stutter (measured with 4 bot players, lights and doors toggling; logs/m021-stutter.ts): every frame drew ~1600 draw calls and walked the scene graph 8 times; on a 4x slower CPU the wall ran 28 fps with p95 43 ms and the auto preset cascaded high → medium → low during the round. Fixes: static meshes merged per room and material at load (TV and phones); each feed draws only its room and the rooms behind its doors; matrices updated once per frame; lightmap swaps only when a switch changes; every shader and lightmap uploaded before the round starts; the auto preset steps down on p95 frame time > 22 ms (not 20: a 50 Hz TV's vsync alone is 20 ms) or < 45 fps per 3 s window and never steps back up; `medium` and `low` draw half the feeds each frame (each camera at half the screen rate, like 30 fps security footage). `high` keeps every feed every frame.
- Step 1, mesh artifacts: `tools/blender/audit.py` is the gate (coplanar same-facing faces within 2 mm that overlap, per object pair; wall faces pointing into walls; reveal winding; lightmap island counts). Shell: each wall plane is one welded surface (vertices within 1.5 mm merged, T-junctions split), coplanar wall pieces within 3 mm are deduplicated in 2D, floors/ceilings too, thresholds fill the floor under door openings, door linings/heads/architraves and window sills sit off the wall planes. Rooms: every object 0.5–1 mm off what it stands on, open parts 1–3 mm proud, no coplanar parts. Audit 3.6k overlapping faces → 4 (two 1 mm hairlines left, listed in the report).
- The kitchen TV camera moved to the NE corner over the bench (100 % of the kitchen floor in frame at 1 m vs 86.7 %, no fridge/cabinets filling half the frame); the ship model moved off the boiler under it.
- Light-switch plates go on the nearest wall face of their own room, clamped onto it and clear of door architraves (living plate had been on the west wall, 1.07 m from its target; now 10.5 cm). Game switch targets unchanged.
- Step 2, full PBR: flat-colour materials keep their colour and get one of 11 shared, generated detail sets (`tools/textures/detail.py`: near-white albedo × the colour as baseColorFactor, the kind's roughness and OpenGL normal map, tiled every 0.5 m; `lib.pbr(kind=...)`, `extras.pbr_kind` in the GLB). Real-texture surfaces (bedding, towels, rugs, curtains, garments, wood) use CC0 Poly Haven sets. Generated tiles get grout normal + roughness maps. Albedo range for the bake: whites ≤ #e6e6e2, blacks ≥ #1c1c1c. The loader reads the kind's roughness (the factor is 1 under a roughness map) for the glossy/mirror tests. Transparent kind materials stay BLEND (not alpha-tested). Mirrors stay as they were until the reflection probes (step 4).
- Bath 2 over-bright (A7/A8/A26): the point light over the mirror became a 25 W 0.48 × 0.04 m area light tilted 30° down, tiles/ceramics/ceiling white lowered.
- Step 3, bake v2: every room bakes at 2048 px with 160 Cycles samples and is denoised with OIDN (compositor Denoise node, HDR) using guides baked into the same atlas: one flat random colour per lightmap UV island as albedo (OIDN keeps edges between albedos, so it never blurs across two islands packed side by side) and the object-space normal. The old box blur is gone. Architecture gets 65 % of the atlas (was 55 %), small "probe square" pieces at most 40 % of their old share, open drawer/door parts over 30 cm get a real unwrap, the remaining probe squares project along the piece's thinnest axis. Margin scales with the atlas (6 px per 1024). The 8-bit encode gets a ±1 LSB triangular dither with one seed for both states (no shimmer on the switch). Lightmaps ship as ETC1S q255 sRGB (UASTC was 5× bigger: 2.5 MB vs 470 KB per 2048 map). Full bake 76 min on the Mac; TV 47.5 MB, phone 15.8 MB.
- The guide bake must swap material slots in place (materials[i] = guide): `materials.clear()` resets every face's material_index, and the first full v2 export had multi-material meshes in one material (410 → 174 TV materials). Each room's own maps were baked before its guide pass, but later rooms bounced light off earlier rooms' collapsed meshes (reviewer), so the whole apartment was re-baked. Lightmap islands are now packed 10 texels apart at 2048 (FRACTION margin; 5 on the phones' 1024 maps) so the 12-texel dilation fills the gap and ETC1S blocks and mips do not mix islands; texels used 91 → 85 % in bath 2. Tester (a) on the first v2 bake: noise and blotches gone, but dark seams at joins and island edges and a near-black brick column on the phones. Cause: OIDN darkens the outer ring of Blender's dilation and edge/mip sampling reads it. Fix: the guide bake also gives each island's true coverage (EMIT, no margin); after OIDN every margin texel is refilled ring by ring from its island's edge; the albedo guide is plain white inside islands (random per-island colours are not needed once islands never touch).
- Andrei's brick column was modelled brick by brick (4.7k polygons, thousands of lightmap islands), so the bake gave it one probe value and it read as a flat near-black block after bake v2. Rebuilt as one bevelled box with the CC0 brick_wall_001 PBR set (26 polygons, 5 lightmap islands, same footprint and collider); andrei re-baked alone (8 min).
- Step 4, reflection probes (TV): each room renders a 128 px cube once at load from a spot in its biggest area (bath 2 moved off the shower cabin), with the baked lightmaps, for lights on and off; PMREM-filtered and box-projected onto the room's walls. Every baked surface reflects its own room (envMapIntensity 1, Fresnel and roughness decide how much) instead of the generic studio, so reflections go dark with the switch (A10, A21, A24, A25, A29 fixed; mirrors reflect the room). Nothing reflects while the probes are taken, the studio lights unbaked parts only in the lit pass, windows show daylight. Door leaves and other unbaked parts take diffuse light and reflections from their room's probe (a leaf: the lit one of its two rooms). Cost: +0.3 s TV load, no frame-time change (118.9 fps, p95 9.4 ms). Phones unchanged until step 6.
- Chrome and black gloss now reflect a dim real room instead of a bright studio, so they read darker (taps, rails, the gaming black wardrobe). Kept: it is what the room would show; step 5's SSR and bloom add the highlights back where the lamps are.
