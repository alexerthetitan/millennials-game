# Run (2026-12-31): M-211 the scares · changes 2, 3 (hiding place only), 4, 5 DONE, in local main, not pushed; change 1 (one big scare per floor) comes with the floor cards M-212 to M-214
Xer's "ok" 12:12 UTC, with "the sounds are not loud enough". Choices: docs/DECISIONS.md, M-211. Tests: tests/m211-together.test.ts. `npm run check` green, bots 4 of 4 won. Xer kept the louder version (13:22 UTC, "ramane acum mai tare").
- Recorded in headless Chrome (hiding place, 3 pages): TV and phone about -2 in their loudest 100 ms, a friend's phone -5, all within .2 s; before the change TV -16 and .8 s late.
- For the join with M-207: give `finaleHit` `strike: true`.
- NOT seen or heard: a real phone, a real TV, by ear; the mirror, the TV's own scare and the catch were not filmed. Once the TV page of a filming run stood still and gave no sound (two runs after it were fine; not explained).

# Run (2026-12-31): M-210 her string is pulled down with the finger, on a laptop with the wheel or the trackpad · DONE, joined with main 5b56c9de, in local main on the coordinator's turn, not pushed
Xer's yes 2026-12-31 00:14 UTC. Choices: docs/DECISIONS.md, M-210. `npm run check` green; bots 5 of 5 won (they hold, they do not swipe). Code: client/cord.ts, `tugging` in server/granny.ts, tests/m119-key.test.ts, tests/m210-cord.test.ts.
- Seen in the browser: swipes on the string and on the handle, flicks, the wheel, a trackpad's swipe that runs out, E and the mouse button.
- Blind tests of the swipe (subagents, still pictures, no sound, the world stopped while they thought): the first found the gesture, but a pull begun in the green had her up, repaired; the second got the key and opened the cabinet. After that one only `KEY.full` changed (.92 to .8: its first swipe fell just short).
- Both found the set losing its station too soon (three times for one key): alone a tuned picture now holds 40 s (`AERIAL.stillTicks`, before 20 s). No blind test since; bots alone 3 of 3 won.
- NOT seen: a real phone, a real trackpad, two people in the room on the screen, by ear.

# Run (2026-12-30): M-209 degrees from finished tasks · DONE, joined with main b4667b10 (M-208), in local main on the coordinator's turn, not pushed
Branch card/m-209 (logs/.wt/m-209), on main 18289b0a; code in 0e0a802b. Xer's yes 21:18 UTC. Choices: docs/DECISIONS.md, M-209. Tests: tests/m209-degrees.test.ts.
- From 16 C on: floor 1 = 17, floor 2 = 18, floor 3 = 19, floor 23 = 20 (`earns()` in server/room.ts, `earn()` in server/thermal.ts); no cooling in act 3; a degree won stays won after a death.
- `npm run check` green after the join. Bots after the join: 14 of 15 rounds won, 20 C at every finale start; from the hanging to 23 C as long as before (middle value 4.4 to 4.5 min, unslowed).
- The 15th (2 players, seed 1) stood still on floor 2, the same on plain main: the bot leaves M-208's dial at its end (scripts/sim-run.ts, `evening`: a signal that stays the same counts as no worse, so it never turns back). Not repaired.
- Whoever chooses to undo an EARLIER death goes back before the tasks done since, with that checkpoint's degree (seen: 21 to 16). Dying on a floor keeps its degree (seen: 17 to 17, 18 to 18).
- Seen in headless Chrome, TV page and phone page: 16, then 17 C as floor 1 ends (the end of the floor was forced, not played).
- For M-207: the finale's `rush` phase now ends in its first tick, so `powerCut` and `heatRoar` (shared/cues.ts) very likely never play.
- NOT seen: a real phone, floors 2 to 23 on screen.

# Run (2026-12-30): M-208 a radio's dial on Proprietara's TV, instead of HOLD and turning about · DONE, in local main on Xer's yes to the dial (21:42 UTC), not pushed
Asked by Xer (30 Dec). Choices: docs/DECISIONS.md, M-208. client/tuner.ts (the knob), server/granny.ts (`aerial`, `drift`), `AERIAL` in shared/constants.ts.
- `npm run check` green. Bots: alone 4 of 4 won, four players 4 of 4 won. Seen in headless Chrome as a phone (touch) and as a laptop (keys, mouse).
- Two people who had never seen it (subagents, pictures only) tuned the set within a few actions of reaching it; both got stuck at the string after it: what to do with it is not said. Not touched, asked Xer.
- NOT seen: a real phone, two people in the room on the screen, how the clicks and the clearing sound are to the ear.
# Run (2026-12-30): M-206 eleven repairs from GPT Astra's audit of the new scenes · DONE, joined with main 5df19a73 (M-205), in local main after Xer's test, not pushed
Branch card/m-206 (logs/.wt/m-206), on main 91b52801. Choices: docs/DECISIONS.md, M-206. Tests: tests/m206-audit.test.ts.
- `npm run check` green. Seen in headless Chrome: a phone reloaded in the round says "loaded" only after building (6.9 s after the loss), a hidden one not before it is seen again; retry goes on into the round; the TV reloaded on the result shows the result, reloaded in the film it goes on with it.
- Seen once, not explained: "apartment: prepare failed ... _cacheIndex" on the TV just after a forced win; film and result went on. Not known whether it is older than this card.
- NOT seen: a real phone, a TV on which both the scene and the film break (test only).

# Run (2026-12-30): M-205 limits on messages, pages, wrong codes, the bag's slot, and who is the TV · DONE on card/m-205, not pushed
Asked and approved by Xer (30 Dec). Choices: docs/DECISIONS.md, M-205. Tests: tests/m205-limits.test.ts. server/bind.ts, host/claim.ts.
- Seen in a real browser with the built pages (`npm run play`'s script, in the cloud, models and sounds empty): the TV on another machine, reloaded, beside the Mac's; a second machine that waits, ALLOW; a phone that joins and reloads.
- NOT seen: a real second laptop or phone, a round played in the browser with it, bots, `npm run online` in a browser. A flood was tested against the server's code only.

# Run (2026-12-29): M-197 the finale without jumps (Xer, 17:36 UTC) · DONE, in local main on Xer's yes (18:54 UTC), not pushed
Branch card/m-197 (logs/.wt/m-197). Choices: docs/DECISIONS.md, M-197 without jumps. Film: logs/m197/m197-finala-4.mp4.
- The throws: fixed places (`PLACES`, shared/last/scene.ts), one camera until the last throw; new parts mid2, mids2, across2, back1, back2, end2, ends2, last2, backe, backe2, slip2; clips now with L/R. In the hall one clip goes over into the next (`OVER`, shared/last/bodies.ts).
- `place` is 37 ticks, `over` 26: the taking of the thermostat starts where the fall ends, same camera.
- Test: where each stands at the end of a clip and at the start of the next is less than .35 m apart, nobody faster than 6.5 m/s, nobody in the west wall. Overlaps, him with everybody too, for one pair (alex/rada): at most 9 cm, his arm at a dodging chest.
- Seen on the TV page: 4 players both ways, 3, 2 and alone, up to the fridge; the 4-player and a 2-player finale to the end. `npm run check` green. Bots: alone 4 of 4 won, four players 4 of 4 won.
- NOT seen: a real phone, a missed CATCH, the throw back and the grab in their new places (tests and measures only).

# Run (2026-12-29): M-204 the new ending: hug, walk to the music, the knock, Adiță at the party · DONE, Xer's yes; joined with main 7aeec327, not pushed
Branch card/m-204 (logs/.wt/m-204). Choices: docs/DECISIONS.md, M-204. Moves: `sh tools/moves/party/make.sh`; sound: `tools/sound/party.sh`.
- The finished films are new (128.5 s): `node tools/sound/win-film.mjs FRAMES`. The frames must be taken when Adiță's waking is loaded too (`#feeds` data-after=ready): without it the credits have another camera and he never wakes.
- The hole of M-197 hangs on the door's leaf and moves with it: seen with and without. Friends nobody plays load after the players, and a lost round does not wait for them.
- Seen in real time on a TV page and a phone page side by side, one player, headless Chrome on the Mac: within .1 s of each other to the end, no page errors. With bandages, the fridge down: stills.
- Reviewed; its finds repaired, the repairs not reviewed again. Known: arms press into clothes at places in the hug, and on the shoulder.
- NOT seen: a real phone, a weak TV with the three extra models (about 125 MB of graphics memory, reckoned).

# Run (2026-12-29): M-204 Sebi brings Adiță to the party · first step, Xer's yes; superseded by the entry above
Branch card/m-204 (logs/.wt/m-204), on main 25c3e887. Choices: docs/DECISIONS.md, M-204. Moves: `sh tools/moves/party/make.sh` (needs CMU and GLTF set).
- `npm run check` green. Seen on the TV page: 4 players, 2 with 2, the fridge up and down, with bandages. Measured with M-135's checker, 21 to 43 s.
- Known: arms and trunk of the two press up to 10 cm into each other on the shoulder, as in the game's own carry it is made from.
- NEXT: Xer's yes; then the ready-made films anew (`tools/sound/win-film.mjs`: win.mp4, win.m4a, win-cutscene.mp4 still have the party without Adiță and the old length); join with main and M-197; the coordinator gives the turn.

# Run (2026-12-29): M-197 the finale with the thermostat in hand · REDONE after Xer refused the film, NOT in main, waits for Xer's yes to the new film, then the merge turn
Branch card/m-197 (logs/.wt/m-197), joined with main 6365d18c. Choices: docs/DECISIONS.md, M-197. Tests: tests/m197-finale.test.ts.
- Scripts: `shared/last/chases.ts` (`pass`), `shared/act5/fridge/chase.ts` (`fridge`). Cameras and which clip a part plays: `shared/last/scene.ts` (`TAKES`). Server: `passPlays`, `toFridge`, `passEnds`, `fridgePlays` in room.ts. Ticks are 20 a second, clips are in seconds.
- Moves: `tools/finale/shots.ts`, baked by `tools/finale/bake.ts` (CLIPS and GLTF in the environment) from `tools/finale/bake.mjs`'s clips. `film.ts` is the first sketch, not in the game.
- Second redoing (29 Dec, after Xer: the catch, the fridge's door through whoever shuts it, the thermostat out of the fallen fridge): seen frame by frame on the TV page, 4 players by the door and 2 by the table, both to the end. Also seen: STAY QUIET, no TAP, thrown back (Sebi catches it), alone with DODGE. Not seen: a missed CATCH, a real phone. Bots not run since. No film of it accepted yet.
- Third round (29 Dec, Xer's notes on the second film, "otherwise ok"): the friend keeps clear of whoever pushes (`beside`, fall.ts), comes into the doorway only once Sebi has bent down, waves them on while they take the thermostat; hands and knees on the floor in the crawl. Measured by `APART=1 node tools/finale/bake.ts`: who is in whom, who in the floor.
- After joining M-203, phone page in headless Chrome on the Mac: both ways through the kitchen, no frame over 80 ms and no new shader during the scene; its clips are fetched from the flip on. Two small shaders are still made just before it, when the thermostat is taken in hand (once 130, once 220 ms). The hole in the door was hidden in the wood from the hall: repaired (`LEAF` in shared/last/bodies.ts). No bots after this join.
- Reviewed; its four finds are repaired (3ce972de). `npm run check` green.
- Bots, one series of 4 rounds each, before those repairs: alone 4 of 4 won (20 to 27 min), four players 3 of 4 (23 to 28 min). They hardly get past the first throw: the longer chain is covered by the tests and the TV pictures only.
- The round that never ended (4 players, all dead in the finale, played again from before 16 °C): on floor 1 `keeps` shut Sebi into the gaming room because the bookcase had been, while the bathroom was shut again and its handle lay in that room. Repaired (`keeps` waits for the bathroom's door; tests/m193-behind-the-door.test.ts); the very same round now ends, won at 44.2 min.
- Joined with main dd493ca8 (M-196, M-199, M-198): `turnOf` in shared/chases.ts knows both the finale's turns and a friend's button; only `struggle` counts towards the three catches. `npm run check` green.
- Not seen: a real phone; hiding with it in hand on a screen (tests only).

# Run (2026-12-29): M-203 the hall's mirror and the freezes on phones · DONE, in local main (29 Dec), not pushed
Branch card/m-203 (logs/.wt/m-203), joined with main c9b40ed2. Choices: docs/DECISIONS.md, M-203. Tests: tests/m203-*.test.ts. All numbers: phone and laptop pages in headless Chrome on the Mac, never a real phone.
- A phone builds the flat on the loading screen (`client/stage.ts`), and 1.5 s into the losing screen for the next try. Slowed 4 times: freezes in the first 30 s of a round 9.4 to 12.8 s before, none after. Loading 1.6 to 2.1 s before, 11.8 to 13.9 s after (not slowed: 1.0 and 7.5 s, one run each).
- After a death: picture back in 10 to 11 s before; 1.3 to 1.6 s after, if the losing screen was up for 25 s. Retry pressed after 4 s: still 5.4 to 11.5 s.
- The mirror draws only what the glass shows (`shared/level/mirrorpart.ts`, `mirror()` in shared/gpu/eyes.ts), and a phone leaves out what stands behind walls (`shared/level/behindwalls.ts`, `world.cull`). Facing it, script time a frame: phone 10.9 to 6.1 ms, laptop 16.5 to 11.3 ms (act 1). The TV has no reflection.
- `?lag=1` on a phone's address: measuring view, kept on the phone, SEND shares the file (`client/lag.ts`).
- `npm run check` green after the join; bots 2 alone and 2 with 4 players, all won. Opus review: four finds, repaired; the repairs were not reviewed again.
- **Memory (second step, on card/m-203, not in main yet):** the 17 MB a retry reported first came from the measuring (Playwright keeps the page elements it hands back); without that, script memory is the same after 4 retries (78 to 82 MB). What did stay: the old round's flat, held by `upClose` in shared/sound.ts, beside the new one on the losing screen. Let go in play.ts `heardFrom`: heap snapshot on the losing screen 782 to 516 MB. Script: logs/m203e/leak.ts (not in git).
- **Another try waits for the phones (Xer's ok, 29 Dec, 14:29; on card/m-203, not in main yet):** on the TV the buttons fill for 10 s at most and open as soon as every connected phone has said `loaded` on the losing screen. Phone page slowed 4 times, losing film skipped: open after about 7 s, then the picture in 1.3 s instead of 11 to 15 s of black. A phone that says nothing: open after 10 s. Seen on TV and phone pages at first, second and third loss; not with a laptop player. Not reviewed.
- **The deaths to choose from stand in one row** (four of them ran off a 1080p TV): 1 to 4 choices, with up to four names in one, fit at 1920x1080, 1280x720, 1280x640 and 1024x768 (logs/m203e/fit.ts, not in git).
- NEXT: numbers from Xer's phone. Then perhaps `client/lighter.ts` stepping down sooner (now only under 29 pictures a second): visible, needs Xer's yes.

# Run (2026-12-29): M-201 he looks at a hidden player, then tears them out, once in a game · Xer's ok to the clip (29 Dec); DONE, in local main (29 Dec), not pushed
Branch card/m-201 (logs/.wt/m-201), joined with main 25c3e887. Choices: docs/DECISIONS.md, M-201. Tests: tests/m201-flung.test.ts.
- The approved look through the crack first (.75 s), then the pull. The card "Te-ai ascuns în dulap" goes after 3 s, at every hiding.
- `npm run check` green after the join. Reviewed once before the look was put back; not reviewed again since.
- Bots alone, 4 rounds: all won, it came in 2 (before the join 5 of 6).
- **Several players (second step):** with 3 bots it never came. Now whoever would see him appear has the TV's film of it on their phone, and he waits while a friend is in the way. 3 bots: it came in 3 of 4 rounds, all won. Seen on a friend's phone page: the cut and the way back are clean. Not reviewed. After the join with 25c3e887: check green, bots only 1 round with 3 (won).
- Seen on a TV page and a phone page: the living room's wardrobe only (logs/m201, not in git). The sound measured, not heard. Not seen: the other hiding places, several players on screen, a real phone.
- The living room's and the hall's cameras go black for a second as he leaves the floor. The same with the scare switched off, so it is not from this card.

# Run (2026-12-29): M-200 the friends nobody plays are in the story · step 1 (the flat) built, Xer's ok (29 Dec); not in main
Branch card/m-200 (logs/.wt/m-200), on main cd1d8ac2. Choices: docs/DECISIONS.md, M-200. Tests: tests/m200-friends.test.ts. shared/friends.ts, server/friends.ts, tools/moves/friends.mjs.
- `npm run check` green. Seen on a TV page (all three places, the chair given up, gone at 16 °C) and a phone page (PC and bed).
- Phone page on the Mac, looking at two of them: 2.1 ms a frame, 1.8 without (2.7 before `THRIFT`). Not seen: a real phone, them after a checkpoint, Klax or Rada in the bed.
- Joined with main dd493ca8: check green, bots 3 alone and 2 with 4 players, all won, 21.6 to 25.7 min (before the reviewer's repairs). Opus review: three finds, repaired (the bodies load with the round, the chair's request can be given up, the first who asks has it), check green again.
- Step 1 is in local main (d5d9de36).
- Step 2 on card/m-200b: `Friends.help()` behind `helper()`, `unplayed` in server/chase.ts, `buttonOf` in shared/friends.ts; the three scenes seen on the TV page with one player.
- Check green, bots 3 alone and 1 with 4 players, all won. Not seen on a phone.
- Step 2 is in local main (25c3e887).
- Step 3, the finale, on card/m-200c from main 7aeec327: `comesIn` in shared/friendplace.ts, `Friends.finale`, `buttonOf`.
- Check green; seen on the TV page at the door and under the table, alone.
- Joined with card/m-197 d6a0215c (the repaired finale): check green, both ways seen on the TV page, bots 4 of 4 won alone. Not on a phone.
- NEXT: Xer's yes to the clip; M-197 in main; then the coordinator's turn.

# Run (2026-12-29): M-198 a friend gets a button in three chases · Xer's ok to the sketches (29 Dec); DONE, in local main (29 Dec), not pushed
Branch card/m-198 (logs/.wt/m-198), on main 2a632443, joined with M-196 and M-199 (main 70af2979). Choices: docs/DECISIONS.md, M-198. Tests: tests/m198-friend.test.ts, tests/leaving.test.ts.
- Seen on the TV page: all four as chased one or friend, saved and missed, both ways in the bathroom; KNOCK on a phone page (headless Chrome). Films: logs/m198/film.sh (not in git).
- `npm run check` green on 227bfcc1; Opus review, four small finds repaired. Bots: 4 rounds with 4 players, 3 alone, all won, 21.7 to 25.4 min.
- After the join: check green; bots 4 with 4 players, 2 alone, 3 with 4 clumsy ones (CHASE=.45), all won; there a friend was asked 5 times in all, 2 saved, 3 too late. A scripted chase does not count towards M-199's third catch (only `struggle` does).
- Not seen: a real phone; THROW and LIGHT on a phone page.

# Run (2026-12-29): M-199 caught where he catches them, the third catch kills · Xer's ok (29 Dec, 10:57); DONE, in local main (29 Dec)
Branch card/m-199 (logs/.wt/m-199), on main 2a632443, joined with M-196. Choices: docs/DECISIONS.md, M-199. Tests: tests/m199-caught-here.test.ts, tests/m128-chase.test.ts.
- Seen on a TV page and a phone page (headless Chrome, logs/m199, not in git): the hall, Andrei's, Marica's and Sebi's room, pulled out of the bathroom and of the kitchen; first, second and third catch.
- Bots, 10 rounds alone and with 4, against the game before: all won. Alone 23.3 min (before 23.3), struggles that killed 4 of 18 (before 2 of 15), returns per round 1.0 (before 0.8). With 4: 23.3 min (before 23.5), killed 8 of 34 (before 3 of 31), returns 0.2 (before 0). The run with 4 was made before the repair for checkpoints.
- One review: three finds, repaired (the red room, he stood still at the end of the pull, a false splash after a reload in a chase). After them: check green, bots 3 of 3 alone and 3 of 3 with 4; the red room and Baia 2 seen.
- Not seen: a real phone, the kitchen with its door shut, the other three players on his shoulder on little floor (measured in the tests), the sound.

# Run (2026-12-29): M-196 where a first-time player is lost, the menu in drawings, the goal to tap · Xer's ok (29 Dec, 10:33); DONE, in local main (29 Dec)
Branch card/m-196 (logs/.wt/m-196), on main 2a632443. Choices: docs/DECISIONS.md, M-196. Tests: tests/m196-first-time.test.ts.
- 17 findings of GPT Astra's audit repaired; `npm run check` green. Reviewed; its two finds are repaired (the red key's `stiff`, no change of goal during a throw).
- Bots, 3 players, 4 rounds: all won, 20.6 to 27.5 min (before those two last repairs).
- Seen on a TV page and a phone page (logs/m196, not in git): the lobby, who is missing on the stairs (up to three names), the key's holder, floor 23, the last step, the capped heat, the menu, the red room, the result.
- Second step on branch card/m-196b (on 0c50d716): "!" with the goal and a hint; seen on a phone page (living room, red door locked, floor 1) and a laptop page; the other hints only read and tested. Xer's ok 10:33.
- The menu redrawn (Xer, 29 Dec): seen on a phone page in both acts, in the lobby upright, in the laptop's menu; LEAVE puts the player out. Not seen: the notebook's button.
- tests/m039-adita.test.ts ("what he says") failed once in a full check, then passed 25 of 25 and in the next check: it rolls dice; not touched by this card.
- Not seen: a real phone, `stiff`, the note after a scene, the lecture's countdown (tests only, `stiff`'s toast not at all).

# Run (2026-12-29): M-191 his errands set the early scenes off · Xer's ok (29 Dec); DONE, in local main with M-192 (29 Dec)
Branch card/m-191 (logs/.wt/m-188). Choices: docs/DECISIONS.md, M-191. Tests: tests/m191-errands.test.ts.
- Measured on the server, 1 and 4 players: from the room's door to the scene 3.5 to 4.5 s; after the last thing undone .1 s (kitchen), after the hold begins 2.5 s.
- Bots after the last repair: 8 rounds with 4, 3 alone, all won, 22.2 to 28.0 min.
- Seen on a TV page and a phone page (logs/m191, not in git): all three steps, the thermostat on the floor and hung back. Not seen: a real phone, several players on screen.
- Joined with M-192 on d2b778e3: check green; bots 3 rounds with 4 players, 3 alone, all won, 21.4 to 25.4 min (they do not play the saxophone). A silent phone in his errands' scenes, Sebi gone after the Santas: tests/m191-seams.test.ts.

# Run (2026-12-29): M-192 the Santas heard, seen, and what stays after them · Xer's ok (29 Dec); DONE, in local main with M-191 (29 Dec)
Branch card/m-192 (logs/.wt/m-192), on main d2b778e3. Choices: docs/DECISIONS.md, M-192. tests/m192-santas-after.test.ts.
- Round 2 (Xer, 29 Dec, morning): the grating beside the building's door is gone (a wall over the cellar's steps); the saxophone plays 15.6 s at one USE, twice in a game, then lies broken. `npm run check` green on d2b778e3 with all of it.
- Seen on a TV page and a laptop page (headless Chrome): the floor by the door from five places; both uses of the saxophone with the real key, Sebi dancing beside it, the two halves on the floor. Not heard, not seen: a real phone, the saxophone on the stairs.
- Adiță takes the blood for jam: A18 to A20 (Xer's yes to the price, 29 Dec), on floor 0 once Sebi has run off. Seen on a laptop page, a phone page and the TV; the recordings were measured, not heard.
- Models and his clip: tools/santas (bake.ts, atlas.mjs, feast.ts). feast.ts must run again whenever FEAST in shared/santas/after.ts changes.
- Seen in headless Chrome: a laptop page (at the door, on the steps, on the landing), a phone page and the TV after it. Loudness measured at three distances from the real files.
- The carol starts on the laptop page and on the phone page, and never after the film. Check green on main 93d2dfdb.
- Not seen: a real phone, four players on screen.

# Run (2026-12-29): M-193 Sebi stays behind the door on floor 1, KICK on the stairs · Xer's ok (29 Dec, 08:29); DONE, in local main with M-195 (29 Dec)
Branch card/m-193 (logs/.wt/m-193), on main 04612e2e. Choices: docs/DECISIONS.md, M-193.
- tests/m193-behind-the-door.test.ts (4) and m166-stairs.test.ts for the KICK. `npm run check` green. Bots, 3 players, 4 rounds from the beginning: all won, the stairs in each.
- Seen on a TV page and a phone page: he stands in the gaming room, comes out, the kick, the fall; he lies on the half-landing on the phone, after a reload of the page as well.
- For M-192: after the bookcase he is in the gaming room of floor 1 until they set off for floor 2 (`Room.keeping`, `KEPT`); after the KICK on the half-landing between 1 and 2 (`FELLED`) until all are in the flat of 2.
- Not seen: a real phone, the bookcase and the stairs in one go on screen, others stepping over him.

# Run (2026-12-29): M-190 the phones and the connection · DONE, in local main (29 Dec)
Branch card/m-190 (logs/.wt/m-190). Choices and what is left for Xer: docs/DECISIONS.md, M-190. Tests: tests/m190-connection.test.ts, tests/m190-santas.test.ts, two in tests/m023-desktop.test.ts (all failed on the old code).
- The TV's button "Începeți fără <nume>" after 45 s is in it too (Xer's yes to both, 29 Dec, 08:29).
- Seen in Chrome (a TV page, three phone pages, logs/m190, not in git): the line dead for 2, 10 and 60 s in a scene, a reload in a scene, the phone upright in a scene (it stands still, then goes on), a second tab, the TV page loaded again in a pause and in the losing film, a download cut in the middle that goes on by itself or after a tap, a full store, a store that never opens, a page without sound device, store or graphics.
- No test that failed before: what only a page can show (the client's half of 2, 5, 16, 18's voices, 22 to 25, the losing film in 10). Of these 2, 5, 10 and 23 were seen in the browser; 16, 18, 22, 24 and 25 only read in the code.
- `npm run check` green on 93d2dfdb. Bots, 3 players, 6 rounds, all won.
- Not seen: a real phone, a real call, a locked iPhone.

# Run (2026-12-29): M-195 drawn hints for the puzzles · DONE, in local main (29 Dec)
Branch card/m-195 (logs/.wt/m-195). Choices: docs/DECISIONS.md, M-195.
- Ten drawings in place on floors 1, 2, 3 and 23; answers added to Proprietara's puzzle. tests/m195-papers.test.ts.
- Seen on a phone page and the TV page (headless Chrome, one player): every paper in its place with LOOK as the first target; two opened big and put back; HOLD green, the aerial's tremble, the string's hop (small), her turned head. Sounds were seen to play, not heard.
- Not seen: a real phone, the papers with two or more players, the papers close up on the TV.

# Run (2026-12-29): M-194 Proprietara's grab on the TV · DONE, in local main (29 Dec)
Branch card/m-194 (logs/.wt/m-194), on main 5ad59ae1 (M-189). Choices: docs/DECISIONS.md, M-194.
- shared/granny/story.ts (`telling`, `untold`), shared/world.ts, test in tests/m119-key.test.ts. `npm run check` green.
- Seen on a TV page and a phone page (headless Chrome, WebGL): woken alone and with a second player in the room, and the end of her evening. Not seen: WebGPU, a real phone.

# Run (2026-12-28, 29): M-188 the second audit, lobby to floor 1 · DONE, in local main (29 Dec)
Branch card/m-188 (logs/.wt/m-188), on main e12b7616 (M-185). Choices: docs/DECISIONS.md, M-188.
# Run (2026-12-29): M-190 the phones and the connection · IN PROGRESS, not in main
Branch card/m-190 (logs/.wt/m-190). Choices: docs/DECISIONS.md, M-190. Tests: tests/m190-connection.test.ts, tests/m190-santas.test.ts, two in tests/m023-desktop.test.ts (all failed on the old code).
- DONE: the repairs. NEXT: the TV's button to begin without a phone (own commit), browser pass, bots, vault.

# Run (2026-12-28): M-188 the second audit, lobby to floor 1 · BUILT, not in main; next: the coordinator joins it
Branch card/m-188 (logs/.wt/m-188), on card/m-185 58c030d7 (rebase onto main once M-185 is in it). Choices: docs/DECISIONS.md, M-188.
- 15 of 16 findings repaired, tests/m188-audit.test.ts (16 tests, all failed before); 7 is not a bug.
- Seen on a TV page and two phone pages (logs/m188, not in git): it cools while Alex is led to the race (stick back, race later); Rada quits in the bathroom's doorway (the scene comes, door shut); the key taken with Rada a ghost (he starts at 5.6, 5.2, which no camera shows; her page was on the living room's camera, the hall's was only seen on the TV); floor 1's handle (the door stays shut until the bookcase). Not seen: the other eleven, a real phone.
- Taken in: M-187 (07904764). After the rebase: check green; bots, 3 players, 6 rounds, all won; the start of the ankle at 23 °C seen on a TV page and two phone pages, whoever carries it running through the hall.
- Not seen: a real phone, three or four players on screen, the ghost's phone on the hall's camera when the key is taken.

# Run (2026-12-28, 29): M-185 the audit's findings, floor 1 to the ending · DONE, in local main (29 Dec)
Branch card/m-185 (logs/.wt/m-185), on main 885cb3ea. Choices: docs/DECISIONS.md, M-185. Of 21 findings 5 were repaired before (7, 8, 12, 16, 17); the other 16 are repaired here, tests/m185-audit.test.ts.
- Found while playing it through: (a) at 23 °C whoever ran to and fro between the hall and Sebi's room never got the last scene (one bot round in six stood there to the end); it now begins as soon as he is at his place and they are in the hall. (b) From the man of roaches to floor 23 the TV showed only blue: some points of the rats' models faced nowhere, which gives no colour under a lamp, and the TV's glow spread it (shared/real/skin.ts; test in tests/m105-real.test.ts).
- `npm run check` green. Bots, 3 players, 6 rounds from the beginning, after the last repair: all won, all 13 scenes in each. 4 rounds alone before it: all won.
- On screen (TV page, two phone pages, headless Chrome): the whole game from the beginning to the ending film, played by bots, before (a) and (b) were repaired; floor 3's fast exit, the watchers without buttons, the banister with a split team, back on floor 23; the man of roaches again after (b).
- Not seen: the start of the ankle after (a), a real phone, three or four players on screen.
- Left: the last one inside floor 3 dies while all others are out: no man of roaches. A carrier whose phone drops on the way down can still miss the banister. (After a banister death with one player left alive, that one can take the thermostat and the goal goes on: checked without a screen.)

# Run (2026-12-28): the joined branch for the second playtest · DONE, in local main (28 Dec), Xer's yes; next: their second test
Branch join/playtest-2 (logs/.wt/linear): main 2a7fbe4f (M-181), card/linear-story (M-182), card/playtest-28 (M-183), card/ghost-view, card/all-in-scene (M-184). Check green.
- New here: the chased one walks the last steps to a scene's mark (`cue.leads`, `led`, 3 s at most) instead of a cut. Two bot rounds, both to 23 °C: no jump at the start of bill, slipper, bath, race, thermostat, balcony, bookcase, fridge.
- Seen on a TV page and two phone pages: slipper, race, thermostat, balcony, the red door after it; slipper and bath with all four in the room.
- Scene ends, measured on the TV page (hips, last picture against the next): roach man, fridge, ankle, stairs and the snatch within .3 m; balcony within .5 m (behind the boxes there is no floor); after the fridge and the ankle Sebi lies where he lay and gets up. The banister ends in half a second of black (they run on past home), then the landing. Not measured on the page: bill, slipper, bath, race, thermostat, bookcase (the server moves nobody at their end).
- Jumps left: starts of the struggle, stairs, roach man and banister (1 to 2.5 m, left on purpose); the struggle's end about 1 m where furniture stands in the way of the last picture's place; the start of the ankle from Sebi's room is rarer (no 23 °C while the thermostat is in his room) but a throw into it can still do it.
- Joined: c9ad37a6 (kitchen doorway, bathroom camera).
- Not seen: the ending on screen, a real phone.

# Run (2026-12-28): M-181 the whole game onto the phone first · DONE, in local main (28 Dec); Xer's yes to the bar
Branch card/m-181 (logs/.wt/m-181) from main 6c13d3b2. Choices: docs/DECISIONS.md, M-181.
- Cause of the slow loading: `npm run dev` gives a phone 1,259 modules (18.9 MB) before its first screen. `npm run play` (scripts/play.ts) serves the built pages on the same addresses.
- client/download.ts: 685 files, 121 MB (126 on an iPhone), into IndexedDB; `fetch` hands them out. List: scripts/download-list.ts at build. server/gateway.ts now also serves .bin (the red bed's film was a 404 in `npm run online`).
- Measured in headless Chrome as a phone, over plain http: second visit 0.1 MB; in a started round only the texture decoder comes from the network. Scripts: logs/m181 (not in git).
- OPEN: a real phone, an iPhone above all (time, storage kept until the next evening). `npm run play` starts, serves and stops on its real ports. The flat's TV clips (webm) still stream.

# Run (2026-12-28): M-187 whoever stands in a player's own eyes dissolves · BUILT, not in main
Branch card/all-in-scene (logs/.wt/all-in-scene), on main 885cb3ea. Choices: docs/DECISIONS.md, M-187. Check green, tests/m187-near-eyes.test.ts, seen on a phone page (WebGL) and a laptop page (WebGPU) at nine distances. Not seen: a real phone.
- NEXT: onto main once M-185 is in it.

# Run (2026-12-28): M-184 the others run out of a scene's room · BUILT, not in main; next: Xer's look at the clip
Branch card/all-in-scene (logs/.wt/all-in-scene), on join/playtest-2 2284b55b. Choices: docs/DECISIONS.md, M-184.
- DONE: server/leaving.ts; the places by the wall and the reactions are gone. tests/leaving.test.ts: slipper, bath and his room as the story brings them with all four, and 13 chases won and lost. Check green.
- Seen on a TV page and a phone page through the story: his room and the bath with all four, the slipper with one other still in the kitchen; the phone of one who runs out. Not seen: the other scenes, a real phone. Pictures: logs/beside/film.ts (TOLD=1, not in git).
- `burst` keeps everybody in the hall in its film.

# Run (2026-12-28): M-182 one line through the story · DONE on its branch, NOT in main; next: the coordinator joins it, then Xer's test
Branch card/linear-story (logs/.wt/linear), with card/m-145-bed joined; main's M-181 is not in it yet. Choices: docs/DECISIONS.md, M-182.
- DONE: scenes wait for him and begin where people are; holds; bookcase on floor 1; quiet key search; Sebi in the red room's bed; watchers without buttons; 16 °C holds. Tests: tests/m182-linear.test.ts and the adapted ones; check green.
- Seen on a TV page and two phone pages: bath, red room, red door breaking, floor 1. The flow in between only by two bots (2 rounds, both to 23 °C). Not seen on screen: slipper, race, thermostat, balcony and ending with the new starts; a real phone.
- OPEN: card/all-in-scene (others in the scene, the kitchen jump) rebases on this one.

# Run (2026-12-28): M-183 Xer's first playtest, the small repairs · BUILT on card/playtest-28, not merged

- DONE, on top of join/playtest-2: Adiță on the last steps (`UP_THERE`, `CRAWL` in shared/adita/story.ts), hands on the landing; the way down past him walked in the browser.
Branch card/playtest-28 (logs/.wt/playtest-28) from main 6c13d3b2. Choices: docs/DECISIONS.md, M-183.
- Santas: one step up from floor 0 and back shut the flight down for good (Room.setOff); Room.turnBack undoes it. The flight also stays free after the film. Their saxophone is the only one (Room.horned).
- Thermostat of the living room on the bare wall beside the door; "Trebuie o cheie" at the red door and as the goal; page zoom off (client/zoom.ts); one ring for every held USE; the washing machine's film at the first opening (server/vermin.ts `late`); Adiță crawls up from the building's door and is a flight behind them on floors 1 to 3.
- Pictures: logs/pt/look.ts (not in git). Open: a real iPhone.

# Run (2026-12-28): a ghost's picture · DONE on card/ghost-view, NOT merged
Branch card/ghost-view (logs/.wt/ghost-view) from local main 6c13d3b2. People there keep their colours, the room has the cameras' night light, the torch sits in the breast pocket when both hands are full. Choices: docs/DECISIONS.md, "A ghost's picture". Pictures: logs/ghost/run.sh. Open: a real phone; speed was not measured.

# Run (2026-12-28): M-176 the shower of Baia 2 is seen from the door · DONE, in local main (28 Dec); Xer's ok
Branch card/m-176 (logs/.wt/m-176), from local main 6ea0c576.
- Shower: shared/fx/shower.ts (film in the tray, drops, wet wall, steam by the flat's temperature), wider stream in water.ts, the same in nodes.ts for WebGPU. No new files to load, no sound, Sebi unchanged.
- Tub: server/taps.ts sends `tub` (tick of the last change, level then); every page works the level out (shared/fx/level.ts).
- One browser look (WebGL and WebGPU, 60 pictures a second in the middle of every series): clear in the dark, weaker by day on the TV (white on white; the wet wall looks lit, not dark). With the door open, the TV's own camera has the door in front of the shower, as before.
- Pictures: logs/m176/run.sh through logs/slot.py; tests/m176-water.test.ts.

# Run (2026-12-28): M-148 second round, the last picture finishes (M-150, M-152) · DONE, in local main (28 Dec); Xer's yes
Branch card/m-148 (logs/.wt/m-148) from main c87c157a. Snow and frost at the windows, one's own breath in the cold, light in eyes, hair and skin. Choices: docs/DECISIONS.md, "M-148, second round".
- Speed, TV, four players and Sebi, act 1, old and new by turns: chip 4.9 to 6.1 ms old, 5.0 to 5.9 new; main thread 9.2 to 13.3 for both; 60 pictures a second. An earlier run at load 150 to 220 had one act 1 chip value of 13.7 with the new things; it did not come back in four more. Act 3 in that run: chip 6.1 old, 5.8 new. Phone page: median 16.7 both.
- The breath's strength was changed after the speed runs. Pictures: logs/m148/s1 (windows), s2 (faces, poses differ), s3 (breath). Open: a real phone.

# Run (2026-12-28): M-163 acted faces in the close-ups · DONE, in local main (28 Dec); Xer's ok
Branch card/m-163 from card/m-178 d8b7c04a. Choices: docs/DECISIONS.md, M-163.
- DONE: Sebi cries over the bill (host/win/crying.ts), the washing machine's close-up for all four (shared/vermin.ts `CLOSE`), the opening's cold shots (host/opening/afraid.ts). Tests: tests/m163-acted.test.ts, tests/m174-acted.test.ts.
- OPEN: Xer's look at the film. On joining M-159: both change host/win/shots.ts, on other lines. The phones' rendered films (client/film/win.mp4, open.mp4, host/win/win-cutscene.mp4) show the old faces until rendered again. Not checked: a real phone, the lowest preset.

# Run (2026-12-28): M-178 necks and frightened mouths · round 2, the double chins · DONE, in local main (28 Dec)
Branch card/m-178 from 97aaf94f. Choices: docs/DECISIONS.md, M-178 and its round 2.
- DONE, round 1: shared/characters/neck.ts for all four in play, in films and in Proprietara's grip; mouths close after a fright; tests/m178-necks.test.ts goes through every clip file. Xer refused the necks: double chins.
- DONE, round 2: shared/characters/throat.ts, once per model at load: the skin under the jaw stays with the head, the corner to the throat is drawn in. The model files are as they were. With the back level a shape made at load draws the throat's middle in too.
- DONE, round 4: shorter and slimmer necks made, shown and taken out again (Xer: "inainte" for all four); main joined; the back taken up in the bend at the radiator (racing.ts: 12 to 32 degrees).
- OPEN: the merge (coordinator). After it, in motion: the balcony (Rada and one without a hat: does the arm go into the cheek?) and FridgeSaved; Klax's stronger brows; a real round and a real phone.

# Run (2026-12-28): M-130 + M-130b · bill, slipper (new motion, Xer's yes) and bathroom as the first three steps of the story (M-180) · main 6ea0c576 joined, check green, 12 bot rounds: all three in every round · after 30 s of waiting the goal says where it is still cold · DONE, in local main (28 Dec)
Branch card/m-130b (logs/.wt/m-130b) from card/m-130 fec82996. Choices: docs/DECISIONS.md, M-130b. Clips: tools/moves/slipper.mjs into shared/act1/moves. Quick look without a browser: logs/m130/prev.ts.

# Run (2026-12-28, 16:00): M-130 · FINALS DONE: bill (SIT with the red face and the cry) and bathroom, all four players, phone, sound; local main 1f97ea0c joined; the slipper rests until its new film · NEXT: merge into local main by the coordinator
# Before (2026-12-28, 13:00): M-130 · Xer's answers built: no sweater line, red face and "auuu" after he is gone (SIT), the slipper rests; local main 97aaf94f joined · NEXT: look at the films of SIT, then the finals (Rada, Marica, Klax; phone; sound; start in the game; reviewer), FOR-CHECKER
# Before (2026-12-28, 10:15): M-130 · bill, slipper and bathroom PASSED the checker (Alex, TV), all three with Xer · NEXT, in a fresh session: read the vault's Codex/Notes/M-130 - Handover, act 1 chases 2026-12-28.md; join local main, then the finals
# Before (2026-12-28, 05:00): M-130 · Step 12: the slipper is held by the heel in his fist (it hung on a finger bone and went through the sole), his arm winds up clear of his head, a missed second RUN gets them hit · NEXT: slipper filmed again from frozen28, bill (frozen22) and bathroom (frozen25) in the queue; look at them, fresh viewer, FOR-CHECKER notes; then join main a0c81311
# Before (2026-12-28, 02:00): M-130 · Step 11: speeds measured (2.6 m/s at most), every chase starts with its rooms lit, hand over the mouth behind the door, second review done and repaired · NEXT: films in the queue (bill from frozen22, slipper RIGHT from frozen24, bathroom from frozen25), then FOR-CHECKER for slipper and bill, then the bathroom; join a0c81311 before the final merge
# Before (2026-12-26): M-130 the chases of act 1 · steps 1 (script, rules, starts) and 2 (cameras, words, props) built, slipper frequency mended; step 3: the bathroom in filmed movement, clip 1 failed the animation check (mouth, singing, a hand through the door, no ending), all repaired, clip 2 PASSED; after Xer's answer the bathroom is new (wooden door in the whole game, STINGE LUMINA, opera): built and reviewed, round 2 of the checker passed all but the steam, steam and the door's dark side repaired; slipper and bill repaired after a fresh viewer (grab, blanket, bill in the hand, elbows, thrown slipper), reviewed; main 87286ed joined (M-142's look, faster start); main 61bb1ea joined too (09a16ad6); what falls stays (shared/act1/left.ts); the bathroom is being filmed from 2ca1f09e (all ways, others, phone); NEXT the twelve ways of slipper and bill from here; not in main
Branch card/m-130 (logs/.wt/m-130), stands on card/m-128 62db1c5. Not pushed. Choices: docs/DECISIONS.md, M-130. How to add a chase with a place of its own: docs/cards/M-128-chases.md, "With a place of its own".
- Tests: tests/m130-act1.test.ts. Bots: `scripts/sim-run.ts`, line "act 1 chases". Real pages: logs/m130/look.sh, which waits in the numbered queue (logs/slot.py).
- Step 3, the bathroom's filmed movements and misses: built, reviewed. Real pages: `WHO=alex MEASURE=1 logs/m130/film.sh miss` (song, miss, caught, flush, flushmiss; a third argument 1: the sound). Packing: `CMU=$PWD/logs/m130/mocap GLTF=$PWD/../../../tools/gltf node tools/moves/act1.mjs`.
- The grab by the ear is M-140's (whole game). What was tried here is ef45034 on card/m-130-ear, not in this branch.
- The slipper in filmed movement: built and reviewed (`logs/m130/film.sh cut`, cutmiss, cutcaught, round, roundmiss, roundcaught), not yet seen by a fresh viewer.
- The bathroom again (Xer, 26 Dec): its door is solid wood in the whole game (`woodDoor`, shared/level/model.ts); hot water, STINGE LUMINA instead of TRAGE APA, opera.
- The bathroom again is DONE (d5804f7, 75c793c). The bill in filmed movement (`logs/m130/film.sh blanket`, blanketmiss, sit, sitmiss, sitcaught; ROOM=living): built, reviewed (shared/players/billing.ts, shared/act1/bill.ts).
- Main 6259aeea (red door) joined (c1ffff86), M-128's clearance.ts on top (04fbd10d). What falls stays (left.ts). Steam on the wooden door.
- 27 Dec: the checker's verdicts on bathroom (one shot), slipper and bill: repaired (docs/DECISIONS.md, "repairs after the checker's three verdicts"), measured on the host page. All ways filmed again from a frozen copy.
- NEXT: look at the films, hand them in scene by scene (bathroom first) with a note each; a short film with Rada, Marica, Klax and the phone; Klax's mouth when M-129 and M-139 are in main. Then delete logs/m130/out.

# Run (2026-12-28): M-168b the banister · DONE, in local main (28 Dec); Xer's yes

- Fourth pass (28 Dec): only the way down. Xer refused the third pass's descent; it is now one uncut take (114_09, 13.5 to 16.1), one foot to a step, 2.75 steps/s, also after the jump and after the second chance. Xer: "ok".
- DONE: joined with main 1f97ea0c, shared/rail, all four players, TV, phone, sounds, music, the start on the way down from floor 23 (server/room.ts, railBegins). Whoever dies of it has the injury `rail: 'leg'` (M-159). Sebi's left elbow hangs low (Xer's note).
Branch card/m-168. Begun by GPT Astra, finished by Claude. Choices: docs/DECISIONS.md, M-168.
- DONE: new filmed motion for both bodies (tools/moves/rail), his left hand on the ankle, three film rounds (the last: 4d788439, logs/m168/out/astra3). No checker on the third, Xer asked for fewer checks. Open: Xer's word.

# M-160 · The red door breaks, in the game
DONE, in local main (28 Dec). Branch card/m-160: scene, door, sounds, quiet, still body, tests (docs/cards/M-160-red-door.md). Seen in the game on the TV with each of the four carrying it. Not heard by anybody yet; not seen on a phone's page.

# Run (2026-12-27): M-128 the struggle on Sebi's shoulder · DONE, in local main (28 Dec); Xer's yes to film 37

- 28 Dec: M-145's b0a5455d is in (9ac11c3d), light fixed (bd6e1f3a), all four films made, package round 3 in logs/m128/check-shoulder/FOR-CHECKER.md. Verdict: not free PASS, free way FAIL for the knee only.
- 28 Dec, round 5: 3ab2609e: the near leg stays in his arm (round 4 passed but for the thigh through the sleeve after the first kick). All four films made again, every picture of the free way looked at. Package round 5 and Xer's film "37 Lupta de pe umar.mp4" in logs/m128/check-shoulder. Round 5 PASS; the film is with Xer. NEXT: the carry files of Rada, Marica and Klax (M-145), then their pictures in every shot; no films of them before Xer's yes.
- 28 Dec: 03e081cb: the knee stops on his chest, the broken ring fades in .5 s; his face in the way not free left out (a round of its own). `npm run check` passes. All four films made again, package round 4 in logs/m128/check-shoulder/FOR-CHECKER.md. NEXT: the checker's verdict; the coordinator hands both films to Xer; then join local main (f5399ba7 or later); M-145 still repairs Sebi's hand and the shirt's hem for the final version.
- 28 Dec: how often it comes is settled (`STRUGGLE` in shared/chases.ts, DECISIONS): 5 a round with four bots (`MERCY=0 node scripts/sim-run.ts`). Sound of both ways measured on TV and phone: nothing shrill. `mercy` stays on until all four have their clips and Xer has said yes to film 37.
- 28 Dec: M-145's repaired carry of Alex (8b1d4916) is in and the kicks are laid on it again: their pelvis is folded 53 degrees further there, so the kick's leg is turned back by that (`FOLDED`), and `HOLDS` is .4. Local main ac622f49 joined. DONE: single pictures of both ways on TV and phone (`bash logs/m128/stills.sh alex`), next to round 5 in logs/m128/check-shoulder/round6-compare.jpg (upper row round 5): knee, near leg and his arm as there. NEXT: Klax, Rada and Marica when M-145's commit comes.
- 28 Dec: Rada, Marica and Klax are in (M-145's 5b5542bd), local main 97aaf94f joined, floor and its test for all four. The kick reads each one's fold from the clip (`FITTED`), the far leg gives way to him (`GIVES`). Films one way a run: `bash logs/m128/way.sh NAME hit|miss [phone]`. OPEN with M-145: in the plain carry Rada's far knee (a little also Marica's) goes into his belly once in the loop, seen from the front only.
- 28 Dec: filmed on the TV at 279cf2a7 and looked at: Klax free and not free, Alex free; no fault that needs a repair. Package round 6 in logs/m128/check-shoulder/FOR-CHECKER.md, not complete. NEXT, after Xer's answer to film 37: Rada and Marica, free and not free, then the package goes to the checker.
- 28 Dec: M-145's knee repair 1ed4b0df is in, kicks laid on it again, floor measured. Far knee before the trunk at kick 2: Rada 20, Marica 25 cm (Alex 23, Klax 22): nothing to correct. Films of the two after Xer's answer to film 37: `bash logs/m128/last-two.sh`.
- 28 Dec: Xer said yes to film 37. Rada and Marica filmed both ways at 37cf8af2. Rada, Klax and Alex: no fault that needs a repair. OPEN: with Marica the middle of Sebi's holding arm lies inside their thigh, in the plain carry already (M-145's clip). NEXT: M-145's repair, then `struggle.mjs`, `r2/floor.sh`, `way.sh marica hit|miss`, checker, Opus review, `mercy` off as a commit of its own.
- 28 Dec: the checker's round 6 FAIL: (1) Rada free, Sebi's upper arm inside the thigh (with Marica's, M-145 repairs the carry), (2) all four, the holding hand hidden behind the thigh. For (2) the camera now stands 40 degrees from straight ahead of him (`ASIDE`), places searched again. Xer: harder each time for the same player: `STRUGGLE.times`, tested, bots with 1, 2 and 4 players (`MERCY=0 node logs/m128/times.ts ROUNDS PLAYERS`, `OLD=1` the old rule). `npm run check` passes. NEXT: single pictures of the new camera (`STILL=4 bash logs/m128/way.sh alex hit`, `rada miss`); M-145's hash, `struggle.mjs`, `r2/floor.sh`; one run of films: Rada free, Marica both ways, the holding hand once per player and way; package round 7. At the join: a struggle that ends dead calls `this.lose(player, it.id)`.
- 28 Dec, 3a31a120: the new camera seen in the game (Alex free, Rada not free): hand, kick and Sebi's face read. At the jump off it goes back .5 m (`BACKS`); 5 places left, all in the living room. M-145's arm repair fd7896d6 is in, kicks and floor done again: the near thigh covers at most 22 % of his arm (all four alike). NEXT: pictures of Marica free (`logs/m128/out/film-marica-hit`), look at the jump off; M-145's hash for Alex's sleeve, `struggle.mjs`, `r2/floor.sh`; refilm all four, package round 7; join local main (db4db881 or later), Opus review, `mercy` off.
- 28 Dec, M-128 IN THE GAME: local main c87c157a joined (9a07a7cf), `mercy` off (Xer's yes to film 37). On Xer's word fewer checks: no round 7, no Opus review; one film per player looked at once (Rada free: fine; Marica not free, Alex free, Klax not free on the joined tree). When M-159 comes in with `lose(player, id)`: the general end in `chaseEnds` (server/room.ts, `else if (player && it.dead) this.lose(player)`) passes `it.id`.
- 28 Dec: main 1f97ea0c joined too (the race, the stairs, M-166, M-170, M-179). The films of all four show nothing broken. Xer's film: logs/m128/check-shoulder/45 Lupta de pe umar, final.mp4. READY for the merge into main (the coordinator does it).
- 28 Dec: Xer said ok to film 45, with the new kick sound: `ankleKick` (M-165's, chosen after film 35) as the knee lands (4d0ab4eb, shared/shouldersounds.ts). Then main 8459aadc joined (M-159, M-161): a death in the struggle is told to the ending (`lose(player, it.id)`, injury: the eye). READY for main.
- FOR THE BIG TEST: with the struggle on, the scare after a catch no longer comes; the struggle takes its place. After a struggle he takes nobody up for 2 min: see whether he still feels dangerous.
Branch card/m-128 (logs/.wt/m-128), local main a0c81311 joined (28 Dec). Not pushed. Choices: docs/DECISIONS.md, "M-128, the struggle on his shoulder".
- DONE: the checker's four points in code (222d6c0e): knee that lands and folds him, jump off backwards, quick turn, run with free floor, he comes after them. `npm run check` passes after the join.
- DONE: films of d096fd2d, TV and phone (`bash logs/m128/film5.sh alex`, `PHONE=1`), measures; logs/m128/check-shoulder/FOR-CHECKER.md, round 2. PASSED on its own (m-135/logs/check/m-128-shoulder-2.md).
- DONE: M-145's clean carry (0be7f42d) taken, clips laid again, rings .4 s later, floor measured, check green. Seen in TV films of d86473ba: no leg snaps, no chair in the picture any more. The kick is drawn back further (`KICK.out` .85). WAITS for M-145's correction of the lift (coordinator), then `struggle.mjs`, `logs/m128/r2/floor.sh`, films TV and phone; FOR-CHECKER round 3; then Xer sees both films.
- Later, after Xer's yes: Rada, Marica, Klax (carry files from M-145 first), Opus review, `mercy` off as a commit of its own. M-145's repaired carry clip comes as a commit: then `struggle.mjs`, the floor tables, films again.

# Run (2026-12-26): M-145 the bookcase's chase (number 6) · BUILT, with the checker, not in main
- 28 Dec, branch card/m-145-bed (91313b48, from main 6c13d3b2): out of BED straight to the room's door, the case stays up (Xer's playtest). Check green, filmed once with Rada; waits for Xer's yes, then the merge.
Branch card/m-145 (logs/.wt/m-145), local main 6259aee joined (27 Dec). Not pushed. Choices: docs/DECISIONS.md, M-145.

# Run (2026-12-27): M-159 the new ending · DONE, in local main (28 Dec); Xer's yes to film 46
Branch card/m-159 (logs/.wt/m-159), main c87c157a joined. Not pushed. Choices: docs/DECISIONS.md, M-159. Report: vault Codex/Reports.
- The ending: Sebi burns, the kitchen party, the morning (host/win/before.ts, 42 s), then the old film from the bill on; the injured wear bandages by how they died last (shared/players/injury.ts, tests/m173-bandages.test.ts: a new killing chase needs its injury, and `this.lose(player, it.id)`).
- `NEW_ENDING` is on. The films made again on main f4285908 (28 Dec: necks, faces, snow, frost). The win's: `logs/m159/whole.sh NAME`, then `node tools/sound/win-film.mjs FRAMES`. The opening's: `OUT=DIR logs/m159/open.sh`, then `node tools/sound/open-film.mjs FRAMES`. About 15 minutes in all on a free Mac. The losing films stay as they were (looked at: necks fine).
- READY waits for the opening scene while the TV loads it: 25 s at most with fewer than four players, 8 s with four (they have the video); the server gives 30 s.
- Played live once from the win to the result, 40 to 60 pictures a second. Not tried: a real phone, two players in motion.

# Run (2026-12-28): M-180 the rhythm of the chases · DONE, in local main (28 Dec)
Branch card/m-180 (logs/.wt/m-180). What sets off what, the pace numbers and how later cards add theirs: docs/cards/M-180-rhythm.md.
- DONE: all eight chases that are in main have their step; `npm run check` green; 18 bot rounds (logs/m180/final-*.txt): every chase in every round.
- The banister (M-168) is in the table too, as `rail`. NEXT: bill, bath, slipper join `RHYTHM.plays` with their cards.

# Run (2026-12-26): M-145 the bookcase's chase (number 6) · DONE, in local main with BED's struggle (28 Dec); Xer's yes to film 45
Branch card/m-145 (logs/.wt/m-145), local main 97aaf94f joined (28 Dec). Not pushed. Choices: docs/DECISIONS.md, M-145.
- Step 1 DONE (75b2bc5): rules, script, places, cameras on the server; tests/m145-bookcase.test.ts.
- Step 2 DONE: the picture (what is where: docs/cards/M-145-bookcase.md), reviewed (7 findings, repaired), all four players' movement extracted and packed.
- Step 3 DONE: bots with 1, 2 and 4 players. They showed that the scene could never begin by itself (a visit's own plan, `sweep`, ruled it out); repaired, tested on a real visit. `VISIT=5 node scripts/sim-run.ts 10 2` meets it.
- Control pictures seen, all four players; elbows of the three others repaired; main 87286ed and card/m-128 970291c joined (6828b23), check green.
- Xer said yes to the clip, with two changes: (a) his catch by the hand looks odd, (b) what falls stays fallen all game.
- (b) DONE: `CASE_DOWN` in the snapshot's `closed` list, seen on the TV and a phone, walked over.
- (a) DONE: tools/moves/bookcase/catch.ts.txt with M-128's clasp.ts (bad6fb07); baked and packed for all four, seen in the game.
- 27 Dec: card/m-131 d563246d (only the red door is played: `ACT2.plays`) and main 6b4c8ad joined. What fell is in `FALLEN` (apartment.ts), `Room.fallen`.
- DONE 27 Dec: films of every way (two hand-in films in logs/m145/out/hand), measures, stays fallen on the TV after a checkpoint and a reload, stands in a new game. logs/m145/FOR-CHECKER.md is with the checker (M-135).
- 27 Dec, checker: round 1 FAILED on the catch; quick test 1 failed, quick test 2 passed its first half only (the turn after it: hands through arms). Main c948f5a4 and card/m-128 b47c2d2b joined (BED has M-128's passed struggle now).
- 28 Dec, DONE (e13d4f38): the catch is the shared carry on his shoulder, `lifted` in the room and `borne` in the hall (`TAKEN`, shared/act3/stage.ts); the HOLD at the door is slow; seen on screen.
- 28 Dec, DONE: Rada's and Marica's far knee (1ed4b0df), the door in two parts (537f83fb), all four with both hands and 3.9 m/s (0743e392), a smaller slip and the camera over the hat (64d2fa2e), a missed HOLD as its own part `again` (b505fee7, b648eb8c). Film 27 in logs/m145/out/hand, without BED; logs/m145/FOR-CHECKER.md (round 5). NEXT: the checker; then BED with M-128's struggle on the shoulder, its own short film. No merge before that.
- 28 Dec: checker, final round 2 (logs/.wt/m-135/logs/check/m-145-final-2.md): all passed but the catch in the room. DONE after it: that catch cuts to the front after .3 s (`FRONT`), Marica's jacket is dark inside in that shot (`lining`); a late let-go no longer moves the camera at the gap. Filmed with all four, logs/m145/FOR-CHECKER.md, film 45c (the whole film: 45). NEXT: the checker's word, then BED as above.
- 27 Dec, quick test 3: the catch cut in two shots, the second is M-128's pull. Klax filmed and measured; note logs/m145/FOR-CHECKER-grab.md.
- 27 Dec, test 3: the hold PASSED, the cut failed. The cut now goes by the player's face. Filmed: the catch at the case and in the hall with all four, shelf with the three others, a phone looking on while Rada and Sebi walk over the fallen case (that film showed Sebi sunk in it to the thighs: repaired in shared/sebi/rig.ts).
- 27 Dec, round 2: SHELF with the three others PASSED; the cut by the face failed, the one by a shot from behind PASSED with Klax (logs/m145/out/hand/25i). Repaired after it: the free sleeve, his arm at the hall's corner, Rada's finger, Marica's hold (wider), the step off the case. All four filmed again (logs/m145/round3.sh, films in out/v-*).
- Round 3: 26a and 26b PASS. Round 4: the end of BED (torn loose on the spot, not back into the window; test in tests/m145-bookcase.test.ts) and "after" with Sebi and Rada a metre apart.
- Round 4 PASS (27 Dec). "18 Biblioteca.mp4" is in the project files.
- 27 Dec, from the coordinator: Xer turned down the short struggle (bodies side by side, frozen while the ring closes) and wants slow motion there. M-128 builds it as a shared part of the moment machine and restages the struggle. Here: no slow motion of our own.
- 27 Dec, SKETCH (Alex only) 48c6d882, M-128's slow motion b41e1c06 joined: filmed run in and out (CMU 104_57), both hands on the case (CMU 18_06), the three pulls `slow: true`. "18 Biblioteca, schita.mp4" is with Xer; WAIT for the answer. Klax, Rada, Marica still have their OLD clips under the new timings: do not join before they are baked.
- 27 Dec, Xer: the sketch is good, but he lifts them onto his shoulder and carries them off; the struggle moves onto the shoulder (M-128). One shared part: shared/players/carrying.ts, clips in shared/players/carry, made by tools/moves/shoulder (pose, bake, pack.mjs, steps.mjs). Alex and Sebi DONE (5750688f), with the checker of M-135, round 2 (logs/check-carry2).
- 27 Dec: local main beffaeb7 joined (the sprint's seam, M-129, M-146, M-149, M-162); `Tug` laid on main's files with tools/moves/carry-over.mjs. Check green.
- NEXT: bake the shoulder for Klax, Rada, Marica (after the checker's word on Alex), then put it into the bookcase in place of the hold by the hand.
- NEXT, after Xer's yes: tools/moves/bookcase/films.mjs for the other three (logs/m145/films), bake all, pack.mjs, all four on TV and phone, checker of M-135. In the pull: knees less bent, Sebi not in front of the case in the third one. RUN in the hall has its slow motion and its sprint (done, filmed with Alex). HOLD waits for M-128's `slow` on `hold` parts, BED for its new struggle (the coordinator sends both commits). Then main (the old race goes out), the light rule, bots, report.
- 28 Dec: the shoulder carry, round 3 handed to the checker (Alex only): clip b0a5455d, film and walls.txt in logs/check-carry3/. The hall path runs down the middle (nobody within 4 cm of a wall). Next, only after it passes: Klax, Rada, Marica; then the carry goes into the bookcase scene in place of the hand hold, pull tuning, HOLD at the door, BED with M-128's struggle, whole film 18.
- 28 Dec: round 3 PASS (b0a5455d). DONE after it, seen on stills only, not with the checker: Alex repaired (8b1d4916), Klax, Rada and Marica baked (5b5542bd). NEXT, for a fresh session: the handover in the vault, `Codex/Notes/M-145 - Handover, the bookcase and the shoulder carry 2026-12-28.md` (join main first, then the carry into the bookcase).
- 28 Dec: the carry repaired for Alex, Rada and Marica (fd7896d6, bedcb3c1); card/m-128 897d94b1 joined (bed21a48); BED goes on with the struggle on his shoulder (3d93fb06, check green), filmed once with Rada and looked at once. No reviewer and no checker (Xer: fewer checks, 28 Dec). Not filmed: BED lost (`carried`), BED with the other three.

# Run (2026-12-27): M-164 chase 7, the balcony · DONE, in local main (28 Dec); Xer's yes to film 44
Branch card/m-164 (logs/.wt/m-164) from 2e4a3045, with card/m-128's slow motion and light rule picked in. Choices: docs/DECISIONS.md, M-164.
- DONE: data, stage, bodies, window and house wall (shared/balcony), clips for Alex (tools/moves/balcony.mjs). Nothing in the game starts it.
- DONE: filmed (logs/m164/run.sh, sketch.sh), measured, logs/m164/FOR-CHECKER.md.
- DONE: round 1 was a FAIL (../m-135/logs/check/m-164-1.md); its five points repaired, filmed again (run f), FOR-CHECKER.md is for round 2.
- DONE: round 2 was a FAIL (m-164-2.md there), four points repaired, filmed again (run h), FOR-CHECKER.md is for round 3.
- DONE: main b3bc3f67 joined (lights). The light in the scene has not been looked at since.
- FOR THE FINAL (film seconds): 6.0-6.1 / 22.4-22.5 right hand under the chin, holding nothing; 5.43-5.47 / 21.83-21.87 hands crowded at the pane.
- DONE (5184c573): the light looked at, good; BOXES built (climb over the stack, crouch, he looks over it); clips for the other three; sounds; the start in a real game (his second visit after 16 °C); tests/m164-balcony.test.ts.
- DONE: main f5399ba7 joined, check green; Opus review of the rules, repaired; the other three filmed (runs j-*), good; speed measured: TV 60, his phone 60 in BOXES and about 53 in WINDOW (out/speed.log).
- DONE: Sebi's forehead, the phone's speed outside (16.7 ms, measured), the climb's camera, the taller ones' duck; Opus review of the diff, its five points repaired; Alex, Rada, Marica and Klax's window filmed at 4dd809f8.
- DONE: found in those films and repaired: Rada's right elbow jumped behind the boxes (roll at its limit), GRAB lay on her hat on the TV. Main 97aaf94f joined.
- DONE: BOXES round 3 PASS; Xer said yes to it (28 Dec): that scene stays. Not a yes to merge.
- DONE: BOXES round 2 was a FAIL too (m-164-boxes-2.md there); repaired, run v filmed, FOR-CHECKER.md is for round 3.
- DONE: BOXES sketch round 1 was a FAIL (../m-135/logs/check/m-164-boxes-1.md); its points repaired, run r filmed, FOR-CHECKER.md is for round 2.
- DONE: all four filmed, the last repairs seen; one film (logs/m164/out/final), logs/m164/FOR-CHECKER.md.
- NEXT: the checker's verdict; then Xer sees the film; the merge waits for the coordinator's turn. No push.

# Run (2026-12-28): M-170 no coloured blocks on the phone's dark walls · DONE, in local main (28 Dec)
Branch card/m-170, with local main 362e98c8 joined. Choices: docs/DECISIONS.md, M-170.
- DONE: the eight `-off-lite` light maps are UASTC (tools/gltf/pack.mjs `darkmap`), tests/m170-dark-maps.test.ts. Seen on the phone page before and after, hall and Sebi's room (logs/m170/shots).
- Open: a real phone, and its load time (2.68 MB more).

# Run (2026-12-28) · M-177 · the first picture after a cut · DONE, in local main (28 Dec)
Branch card/m-177 from ac622f49. Choices: docs/DECISIONS.md, M-177.
- DONE: `world.cut()`, on the TV and the phones; the red door filmed on main and on the branch, picture by picture (logs/m177 in the worktree). The hammer's cuts as before.
- DONE: a phone page filmed too (Rada's, Alex chased): right from the first picture.
- OPEN: Alex's head after his close-up, softer: on card/m-177-head (10851504), calculated, never filmed (twice the script's fault).

# Run (2026-12-28): M-169 chase 11, the kitchen and the fridge · DONE, in local main (28 Dec); Xer's yes to film 41
Branch card/m-169 (logs/.wt/m-169), main ac622f49 joined. Xer said yes to the sketch (28 Dec); the finished film goes to the checker, then to Xer, before any merge. Choices: docs/DECISIONS.md, M-169. Vault: Handoff/Task 169.
- DONE: all four of them, saved, missed and the DOOR way (tools/moves/fridge/bake.ts, WHO=…), cameras by height, Sebi's far hand round the door's edge.
- DONE: the ending begins it (`fridgeBegins`: 21 °C, the thermostat in the kitchen, once), and after a saved run the fridge lies there until a new game (`FRIDGE_DOWN` in FALLEN). Tests: tests/m169-fridge.test.ts, with the real furniture.
- DONE: one review of the diff, its five points repaired.
- DONE: film with all four (logs/m169/fridge-final.mp4), speed 60 fps on TV and phone, notes and known faults in logs/m169/FOR-CHECKER.md.
- DONE: the checker's round 1: Rada's first camera, the fall .2 s longer. Round 2: DOOR keeps its first camera and motion (a shot of its own showed the arm bent wrongly).
- OPEN: the checker, then Xer sees the film; no merge before that.

# M-174 · Alex's acted face in the washing machine's film · DONE, in local main (28 Dec)
Branch card/m-174 from a0c81311. Checker: PASS in round 3; Xer's yes on 28 Dec. The trial page stays in tools/faces.
- DONE: measured all 24 Alex shapes, fitted one take and compared with the game's rat panic. MP4, enlarged sheet and FOR-CHECKER.md in MAIN/logs/m174.
- DONE: second pass closes both eyes at frame 26. The brows dip with the blink. Studio only, no phone or in-game cut. See docs/DECISIONS.md and tools/faces/README.md.
- DONE: third pass after the motion checker: 31 frames instead of 72, frightened in the first picture, lids open faster after the blink and stay wide. Filmed once in the real hall with his body (MAIN/logs/m174/alex-rat-hall.mp4), through a patch outside git.
- DONE: in the game, 9.00 to 10.03 s of the film, TV only, Alex only. Filmed on TV high, TV low (WebGL), Alex's phone and with Rada (MAIN/logs/m174/game-*). Not checked: a real TV or phone, by ear.

# Run (2026-12-27): M-167 chase 9, the tall man made of cockroaches · DONE, in local main (28 Dec); Xer's yes to film 31
Branch card/m-167 (logs/.wt/m-167) from 2e4a3045 with M-128's three commits. How it is built: docs/cards/M-167-roachman.md. Choices: docs/DECISIONS.md, M-167. Xer said ok to the sketch (27 Dec); that is not a yes to merge.
- DONE: all four players (clips, ways, falls), the start in a game on floor 3 (server/room.ts, `roachBegins`), phone and sound. 92 bot games past the padlock: he came in 85; after the last guard 57 of 62.
- DONE: Opus review and its repairs; a trial film of all four on floor 3 (two faults found there and repaired: Sebi spoke right after it, Rada's and Marica's heads were cut off); speed, with him and without: TV page 14.2 and 11.7 ms a picture, phone page 10.5 and 9.3, on this Mac under load; no real phone.
- DONE: joined local main f5399ba7. Checker's round 1 (Marica's jacket, the low camera, Rada's hat) repaired and filmed again (`logs/m167/film-m167-2.mp4`, logs/m167/FOR-CHECKER.md). Round 2 (Marica's hand really wipes his forearm; the run speeds up; caught standing, then down) repaired; film `logs/m167/film-m167-3.mp4`. Checker's round 3: PASS. Joined local main a0c81311. WAITS for Xer's answer to the film; the merge needs Xer's yes. The black eye belongs to M-159.

# M-065 water, ice and candle · DONE, in local main (28 Dec)
Branch card/m-065 from b3bc3f67, built by GPT Astra. Choices: docs/DECISIONS.md, M-065.
- 1. Baked candle and soft halo in Bunica’s existing load and warm-up. Original visuals with `?fx=none`.
- 2. WebGL streams at the four spouts, room probes and texture preload. WebGPU uses the original streams until step 5.
- 3. Fill and drain by round tick, black surface while the floor 23 tub is outstanding. See DECISIONS and tests/m065-water.test.ts.
- 4. Rounded WebGL ice, dial sight-line mask, frost on the dresser and low mist. All disappear together on the last blow.
- 5. WebGPU kit injects five TSL materials. The apartment loader owns the maps and supplies its existing lit probes. Compared in step 6.
- 6. WebGL phone and TV median 16.7 ms before and after in all five views. WebGPU after 16.7 ms on both. WebGPU before timed out at Ready, no retry per Xer. No physical iPhone. Evidence in MAIN/logs/m065/comparison/.
- Known, for the later sweep: on WebGPU the TV's tub can have less water than the phone's when a page stalls just as the tap opens (shared/fx/level.ts); the black water on floor 23 is hard to see on the TV. Open: a real phone.

# Run (2026-12-27): M-175 the server's ticks keep real time · DONE, in local main (27 Dec)
Branch card/m-139-turn31 on top of card/m-172. Choices: docs/DECISIONS.md, M-175.
- DONE: server/ticker.ts, tests/m175-ticks.test.ts; the check gives the tests 240 s (scripts/check.ts). A real round, TV and two phone pages: 243.6 s of game in 243.6 s, M-171's song at 0.999 to 1.000 of its speed (before: 2.5 % slow, at its 3 % limit half of the time).
- Seen once, not again: about 2 s lost in the minute after a chase, on every page at once; the song started again there. Cause not known. Open: a real phone.

# Run (2026-12-27): M-172 her TV's sound keeps up without starting again · DONE, in local main (27 Dec)
Branch card/m-172 on top of card/m-171. Choices: docs/DECISIONS.md, M-172.
- DONE: shared/granny/show-sound.ts and pace.ts, tests/m172-show.test.ts. Nothing to be seen; not heard by a person yet.

# Run (2026-12-27): M-171 the music of Proprietara's flat · DONE, in local main (27 Dec); Xer said yes to the piece
Branch card/m-171 from b3bc3f67. Choices: docs/DECISIONS.md, M-171; sources: CREDITS.md.
- DONE: the song from the first step in (shared/granny/song.ts), the chase track, tests/m171-song.test.ts. Open: a real phone, heard by a person.
# Run (2026-12-28): M-173 bandaged friends at the party · second pass on the casts DONE, waits for Xer's look
Branch card/m-173 from b3bc3f67. Choices in docs/DECISIONS.md, M-173. The ending must call bandages.settle(floor) before Body.done().
- DONE: TV props and last-death table, Vite preview in tools/bandages, switch and disposal test. No changes to the models, server or win scene.
- Reviewed MAIN/logs/m173/fit-poses.jpg (WebGL) and fit-injuries.jpg (WebGPU). The first WebGPU capture shows displaced props. The capture requested two poses within one renderer frame. Use the renderer loop for the preview and keep one pose through the capture.
- 28 Dec: moved Rada's wrap over the hat brim. Checked both casts numerically at six times per clip for all four guests, including M-159 at 843da1a0. New visual check pending. Integration lines in the vault report.
- M-159 steps 5 and 6 (28 Dec): heap, waking, walk in with the bill, bandages (`lastDeath`), kitchen with the fallen fridge, warmer smile: drawn and measured; round 4 FAIL for three small places, repaired (film logs/m159/m1.mp4), round 5 PASS, with Xer since 28 Dec 07:42 (film 43). The softer places are changed in code, not yet filmed: film 21 to 23.6, 30.1 to 42 and 46 to 50 after Xer's answer. Next: step 7 (rendered films, `NEW_ENDING`), reviewer items 8 and 9, one speed pass, report.

# Run (2026-12-27): M-148 light and shadows · DONE, in local main (27 Dec)
Branch card/m-148 (logs/.wt/m-148) from c5c7397b. Choices: docs/DECISIONS.md, M-148. Off with `?light=none`, or one by one: `?light=-haze,-torch,-window,-screen`.
- DONE: no haze by day; one form for every torch; the windows' light in the shape of the window (cast.ts); a TV that is on lights its room (screens.ts); the rooms' lamp colours in kelvin.
- LEFT OUT: softer shadows with distance (built, no difference to be seen on the TV), capsule shadows (contact discs are there). WAITS for the chase cards: the film scenes' visible lamp.
- DONE: two Opus reviews, all repaired but one rare case (cast.ts, CAST_MAP); pictures logs/m148/f1, h2 and gl1 (WebGL TV). No bots: no rule changed.
- Speed, by turns on one page: TV with four players 60 pictures a second, graphics chip +0.35 ms by day, +0.2 in the dark, main thread +0.15 and +0.05; phone page no difference (p1.out, w1.out, w2.out).
- DONE, found before the merge: by day with Sebi's lamp off the light on his bed glared, with steps in its edge. One blurred lookup now, weaker where the lamps are off; an Opus review, its three small points repaired; pictures logs/m148/r2 (all five rooms, lamp on and off) and r3 (the last code). Speed not measured again: by day one lookup instead of five.
- Open: a real phone.

# Run (2026-12-27): M-162 two small signs in act 1 · DONE, in local main (27 Dec), with Xer's ok to the scratches
Branch card/m-162 (logs/.wt/m-162) from c5c7397b. Choices: docs/DECISIONS.md, M-162.
- 27 Dec, second round, in local main: the line comes in 30 of 30 bot rounds (was 1). server/sebi.ts `parting`, `PARTING`, `tense` in server/room.ts. npm run check passes, looked at on the TV (logs/m162/d).
- DONE: the line O3 (server/sebi.ts `parting`), scratches on the left forearm (shared/sebi/scratches.ts), tests/m162-parting.test.ts.
- LEFT OUT: the pull of the sleeve, no motion fits. Pictures: logs/m162/c in the worktree.

# Run (2026-12-27): M-131, only the sprint's seam · DONE, in local main (27 Dec)
One commit of card/m-131b (3f6b9381): shared/characters/seam.ts, for all five. The rest of M-131b is not in main; the race stays off (`ACT2.plays`).

# Run (2026-12-27): M-149 surfaces that look real · DONE, in local main (27 Dec): the strong version with weaker grime by day, Xer's choice
Branch card/m-149 (logs/.wt/m-149), choices: docs/DECISIONS.md, M-149.
- Steps 1 to 5 DONE (grain with relief, large patches, wear, no shine in dark corners, clear coat). Steps 6 and 7 (rounded edges, parallax) not done, reasons in DECISIONS.
- DONE: npm run check, bots 30 of 30, Opus review (5 faults, repaired), TV speed. Pictures: logs/m149/g-*.jpg. Tools: logs/m149 (run.sh, look.ts, perf.sh, pages.sh).
- 27 Dec: Xer chose ("ultima varianta"): the strong version, grime at 40 % by day (WEAR.day); the weak version and its switch are out. Comparison: logs/m149/ab-*.jpg, chosen: c4-*.jpg. Report: vault Codex/Reports/M-149.
- Reviewed twice, bots 30 of 30, TV with M-146's torch: the graphics chip about 0.3 ms more. Pictures with the new torch: logs/m149/d1-*.jpg.

# Run (2026-12-27): M-158 the scares that did not come · DONE, in local main (27 Dec)
Branch card/m-158 (logs/.wt/m-158) from 1918a99f. Choices: docs/DECISIONS.md, M-158. Probes and bot outputs: logs/m158 in the worktree.
- DONE: the scare of the hiding place at the end of a visit (server/room.ts, server/sebi.ts), tests/m158-parted.test.ts; sim-run.ts follows the game's `mercy`.
- LEFT OUT: TV and mirror, no simple way within the minute of quiet. Open: the coordinator and Xer decide.

# Run (2026-12-27): M-141 the sound sweep · DONE, in local main (27 Dec), with the sounds Xer chose
Branch card/m-141 (logs/.wt/m-141). Choices and limits: docs/DECISIONS.md, M-141. Report: vault Codex/Reports, M-141.
- DONE: the sweep; Xer's answer to clip 22: 1, 3, 9 keep the new sound, 4, 5, 6, 8, 11 are the old ones again.
- DONE (27 Dec): Xer's picks from clip 25 are in (tools/sound/chosen.py), main c948f5a4 joined.
- DONE: main 1918a99f joined (M-129, M-146); ratSting is a named exception; M-129's roaches and rat play the chosen recordings.
- After any join: `node tools/sound/shrill.ts`, then `npm run check`.

# Run (2026-12-26): M-146 air and a real torch · DONE, in local main (27 Dec), Xer's yes to both on 27 Dec ("da, top")
Branch card/m-146 (logs/.wt/m-146) from 87286ed. Off with `?air=0`. Vault: Handoff/Task 146, "Plan - Techniques in the game 2026-12-26".
- DONE: the torch's form and its lag (shared/level/look.ts, shared/gpu/torch.ts, model.ts, person.ts, granny/light.ts), dust (shared/dust.ts); its own commit, window light (shared/shafts.ts, shared/gpu/air.ts, wall.ts). Main 61bb1ea joined. Off with `?air=0`. `npm run check` passes.
- DONE: pictures (main folder, logs/m146/look3) and TV speed (perf2.out): act 3, four players, 18.8 ms before, 19.1 after; act 1 too noisy to tell.
- DONE: the line on furniture: laptops and the TV add the window light to the finished picture, up to its depth. A phone keeps the box: faint there.
- DONE: main 6b4c8adc (M-147) joined. Pictures logs/m146/look4: no line on the bed (laptop). TV after the join (perf4.out), four players, high: 60 pictures a second; main thread act 1 8.8 ms without, 8.6 with; act 3 8.2 and 8.5; graphics chip act 1 5.5 and 5.6, act 3 4.7 and 5.2.
- Phones have no window light by day: hardly seen, and a line on the bed.
- DONE: an Opus review, ten points, all repaired (691a89e1), tests/m146-air.test.ts; main 8e2e7a85 joined after it.
- DONE: pictures after the repairs, logs/m146/look5 (phone, laptop, TV) and look5gl (WebGL TV): right.
- Open: a real phone, a slower laptop. Next cards: vault, "Plan - Techniques in the game 2026-12-26".

# Run (2026-12-25): M-129 the cockroaches once more · DONE, in local main (27 Dec) with Xer's yes
Branch card/m-129b (logs/.wt/m-129b), from card/m-129 f96d6bb. Not pushed. Choices: docs/DECISIONS.md, "M-129, the cockroaches once more".
- DONE: the motion, solved and measured without a browser (logs/m129/node: `brush.ts` the scene, `chk.ts WHO 3` the numbers, `bake.ts WHO...` the clips), REACH and the palm rule (shared/vermin/scene.ts), the scared face (shared/players/moods.ts).
- DONE: the trial film logs/m129/out/gandacii-7.mp4, FOR-CHECKER.md.
- Check round 1: FAIL, but close (legs, left hand on right forearm, ending). All three redone, film gandacii-9.mp4; npm run check 1214 pass, 1 fail (M-067, size of the packed .glb, as before).
- NOW: round 2 of the animation check (M-135); then the M-129 session packs the .glb. Xer sees the clip only after the check.
- DONE: 1c5efe8 (packed clips) joined; filmed on the real host and player pages (`logs/m129/page/film.sh`, `cut.py`), film "13 Gandacii in joc.mp4"; brushing no longer stutters between ticks. npm run check passes.
- Check round 4: FAIL by two small things (arm through the chair, last roach vanishes on his own phone). Both redone; the TV shows the brushing full screen (card/m-115a 6b34f6b joined for its light).
- DONE: film "14 Gandacii pe tot televizorul.mp4" (logs/m129/out), with 00c781f of card/m-115a picked for the eyes on the TV (7e9dc31 left out: it changes the packed clips).
- DONE: round 5 of the animation check: PASS. After it: a drawer's things are there from its first moment, two steps back from the drawer's far end, the film light of card/m-115a (34795e0, 490a90f, b99019f picked). npm run check passes. The clip for Xer: logs/m129/out/9 Gandacii.mp4.
- NOW: waits for Xer's word on the clip, then the join. Joining M-115a and M-129: the four packed .glb files have to be packed again with both the pull and the brushing. Open: the rat and the washing machine film still go by the whole tick (M-129).

# Run (2026-12-25): M-129 three small animal moments · DONE, in local main (27 Dec) with Xer's yes to all three; nobody speaks at the washing machine
Branch card/m-129 (logs/.wt/m-129), on top of card/m-115a (34ddfa2) and main 0a52f66: M-115a joins main first. Not pushed. Choices: docs/DECISIONS.md, M-129.
- DONE: rules, bar, bots, pictures, sounds, the filmed motion of all four players (packed with card/m-129b's cockroaches by tools/moves/vermin.mjs, 640 KB a player). Reviewed. Tests: tests/m129-vermin.test.ts.
- DONE: seen on the real pages: `flowTick` (everything moves in every picture), `filmLit` (the film in a dark hall), the notebook page out of the drum, the porthole knocked wide. M-115a's film light is in as 6b34f6b and 00c781f, picked one by one: that card's own join brings them again. `lamp.film` only when WET is on (shared/world.ts).
- DONE: the washing machine passed the animation check (round 6) and was filmed for Xer. M-115a's light commits 34795e0, 490a90f and b99019f are in as well, picked one by one.
- DONE: the running rat passed (round 7). The arm that lets go of the porthole is calmer (018c3b9), all four players packed again.
- DONE: the arm (round 8 passed on all four), Klax's shirt under both arms, one perf pass, the TV's stops at the film's cuts.
- NOW: Xer's two changes (2026-12-26): an ordinary search in the laundry before the leap (`WasherSearch`, `CUTS.search`), no sign of the rat, no high sound (tools/sound/washer.py). Trial: logs/m129 (`bakeall.sh`, then tools/moves/vermin.mjs; DONE for all four, committed); the game's own sound: `REC=11.3` with look.ts. Clip 1 uploaded; passed the checker (round 10), waits for Xer's yes. The Opus reviewer has read this part (one bug, fixed). At the join, once the coordinator says M-115b is in main: take M-141's dropThud.m4a if M-141 is there, and run its tool for the new sounds.
- DONE (2026-12-26): main dcfde1a and card/m-129b d08adca joined, the players' .glb packed again on main's (logs/m129/motion holds every clip). Then main 350ea6d (M-142's buttons; the cockroaches' says TAP, its touch area covers ring and word, tried with real touches). NEXT: Xer's yes on the clip, then the merge turn.
- NOW (2026-12-26): Xer's third word on clip 1: no cutscene for the players, the rat in their face, a camera that stands still, a sharp sting. Built, main f8eaa25 joined (c9ae32f), reviewed (5 findings, all fixed). Choices: docs/DECISIONS.md, "the washing machine without a cutscene". Filming: `logs/m129/n1.sh` (own, tv, watch; SOUND=1 records both stings). Round 12 (2026-12-27, aefbc2cc): the rat's own close-up head, the opener's rise, the sting without its ringing; main 1667d57c joined. NEXT: the checker's word, then Xer's yes and choice of sting (1a or 1b); no join into main before that.
- NOW (2026-12-27): the rat's head passed the checker (round 14, 0e773a99). Local main 8e2e7a85 (M-147, the red door) joined; the four .glb are main's with this card's five clips laid on (tools/moves/vermin.mjs). NEXT: Xer's yes and choice of sting, then the merge turn.
- For the join with M-112: its drawers open in `snatch()` through `this.items.open`; `moments` is the same field in both.

# Run (2026-12-25): M-131 the chases of act 2 · the RED DOOR is DONE, in local main (27 Dec), Xer's yes on 26 Dec ("ok 19 usa rosie"); the RACE (chase 3) DONE, in local main (28 Dec), Xer's yes to film 24
Branch card/m-131 (logs/.wt/m-131), with card/m-128 62db1c5 (M-123, main 0a52f66) joined. Not pushed. What is where: docs/cards/M-131-act2.md. Choices: docs/DECISIONS.md, M-131.
- Step 1 DONE: scripts, places, rules, tests, reviewed, bots, seen on the TV and a phone (logs/m131/out).
- The race DONE in code (shared/act2/racing.ts): filmed, measured for all four players, reviewed; its film goes to the checker next. The red door, round 5, waits for the checker.
- Step 2, part 1 DONE: cameras, words, rhythm by number 6's rules; the filmed motions are chosen (table in docs/cards/M-131-act2.md), not built in.
- Step 2, part 2 DONE (26 Dec): the red door with filmed motion, both misses, sounds; card/m-128 daa948f joined. Films: `logs/m131/film30.sh NAME SCENES WHO` (30 a second, TV and phone, CHECK=1 with M-135's body.ts), sound `mix.py`. Waits for the checker (logs/m131/FOR-CHECKER.md).
- Step 2, part 3 DONE (26 Dec, aee7ab1): round 2 of the red door after the checker's FAIL (round 3, fd7b003, passed, then taken back: the whole film is judged in round 4): the hand under the bed (not found, found), the curtain torn aside, a missed HUSH that is seen, Sebi's walk from M-138 (8983453: grounded.ts, stances.ts, standing.ts as they are there). At the join with M-138 the line `Object.assign(TREADS` in shared/sebi/rig.ts goes out: its setoff.ts plants his feet when he turns.
- Step 2, part 4 DONE (26 Dec): round 4 of the red door: his fist stays on the edge of the cloth until the cut with a straight wrist, the cloth keeps its bulge while he tears; a hidden player keeps both hands at their mouth to the end; Sebi does not talk with his hands in a chase of act 2 (`handsBusy`). Tool: film30.ts stops the pages before it holds the server (else everybody stutters for seconds). The film is made by logs/m131/xer19.sh; waits for the checker (logs/m131/FOR-CHECKER.md). Round 5: the checker failed only the getting up after "bed, not found" (his arm through his knee): he is .22 s further up when he turns (`AHEAD`, bodies.ts); film logs/m131/out/x/19 Usa rosie 5.mp4. NEXT: the race the same way (begun: shared/act2/racing.ts, tools/moves/race.mjs).
- The red door PASSED (round 5). The race: round 2 failed on two short moments (his hand through the living room door, a fist at the catch); both repaired, and his knee on the rug.
- 26 Dec: main 350ea6d (M-142's new look) joined.
- After the join the player turned round in one picture where a scene's pose takes over from the run: repaired (SlapPose.eased, setoff.ts `fades`); the red door filmed again, as good as before. Then main 87286ed (M-142b, M-144) joined.
- 27 Dec, branch card/m-131b: sketch 2 of the race in Xer's order (docs/cards/M-131-act2.md, last section), film "24 Cursa, schita 2.mp4" (logs/m131/n.sh, sketch.sh). Reviewed (Opus), repaired in 760b801e. Checker round 1 FAIL (five faults), repaired; round 2 PASS as a sketch (logs/.wt/m-135/logs/check/m-131-sketch2-2.md). Film r5, with the one picture of Alex's back gone (shared/players/actor.ts), is with Xer. NEXT: Xer's word, then a fresh thread by the vault's Codex/Notes/M-131 - The race, handover 2026-12-27.md. Open: `costs: 3` in `leap` is a fixed number, `steps` grows by 1 after a return (cannot happen before 16 °C today); feet in the sofa's front on the lap.
- 27 Dec, evening: Xer does not like the run round the table; new order: opposite sides of it, KICK, he goes over it. SKETCH 3 is in the code on card/m-131b (docs/cards/M-131-act2.md, last section; film logs/m131/round.sh, logs/m131/FOR-CHECKER.md). Round 2 (28 Dec): the kick passed the checker, the missed way was repaired (his near arm holds the shirt, he hauls, a camera of its own; the slow part keeps moving; the hole in the trousers). Round 3 (28 Dec): his fist stays in the shirt, their first run takes about 3 steps a second. Round 4 (28 Dec): his hips face them with his chest (RaceReach, a filmed forward bend, instead of the side step). Round 5 (28 Dec): the table has his legs and he tips over it for half a second, by the roll's own filmed entry (racing.ts FALLS, LEAD). Round 5 passed the checker; the film (k25) is with Xer. NEXT: Xer's word, then the final. For the final: the speck of skin at Sebi's shorts, the jumps in Alex's legs and the sliding feet in the first run, the broken ring, arms less parallel in the reach, Alex hiding Sebi at 10.1 s, the other three players, the phone; port TABLE_SHOVED, SHOVED, FALLEN and swept from e93559bc (what is moved stays moved); join main. For the final: the table and what fell off it stay (from e93559bc), join main b3bc3f67, all four players, the phone, the Opus review, the trousers of Rada, Marica and Klax (waist.ts touches every scene).
- 28 Dec: Xer approved sketch 3 ("24 e bomba"; the catch must not play twice). THE FINAL is built: main 97aaf94f joined, one haul, the table and what fell off it stay, starts gather speed, the ring fades, the race is on in the game (ACT2.plays), Opus review done (its finding, the table in the win scene, repaired; not seen on screen). All four players filmed. Film: logs/m131/final.sh, logs/m131/FOR-CHECKER.md. The checker passed it (logs/.wt/m-135/logs/check/m-131-final.md); the film is with Xer. Then main c87c157a joined (balcony, bookcase, ankle, man of cockroaches, fridge; the race's old words and TABLE/LIGHT parts are gone), the catch camera higher for Rada and Marica, his hand clear of the bowl; the win film after a kicked table seen on screen, right. NEXT: Xer's yes, then the join into main (not done, not pushed).
- 27 Dec: "24 Cursa.mp4" and the short film (839eb3f, logs/m131/out/race7) with the checker, FOR-CHECKER.md round 3.
- 27 Dec: main f8eaa25 (hammer, ear, stopping) joined. tools/moves/filmed.mjs is the one library (tug.mjs hands it on); after pack.mjs: shove, fall, door, race. The moves files are main's with this card's eight clips laid on again, the same to the last number; their limit in tests/m067-moves.test.ts is 610 KB (Rada's: 600).
- 27 Dec: the red door filmed in the joined game: as before. The race, round 3: FAIL for one shot (Sebi's shorts from behind at the radiator): filmed from before him now, to be shown again.
- 27 Dec: the curtain he tears stays torn (`CURTAIN_TORN`, `FALLEN`). `ACT2.plays`: only the red door until the race has passed. Main 61bb1ea (the saxophone) and fe9acd93, then 6b4c8adc (speed, the fallen chair) joined, the eight clips laid on again (door.mjs, race.mjs).
- 27 Dec: Xer does not like the race with the light and the shoved table: both are out. New idea (theirs): round the table, a FEINT of a shove, Sebi jumps for nothing, radiator on, RUN. Branch card/m-131b from main c948f5a4; the old race stays on card/m-131 (e93559bc).
- SKETCH DONE (27 Dec): "24 Cursa, schita.mp4" (logs/m131/n.sh RUN films, sketch.sh RUN NAME joins), Alex only, not shown to the checker.
- 27 Dec: card/m-128 b41e1c06 joined, its slow motion in place of the sketch's own (`slow` on FAKE and RUN; his flight: `slow: [7, 26]` on a watch part, new in shared/slowmo.ts). Filmed again: as before.
- NEXT: Xer's answer to the sketch. Then: all four players, he must not pass through them in the dive, the player moves while RUN closes, phone, the checker; join main (6421cbf2 and M-146) at the hand-in. The race stays off (`ACT2.plays`).

# Run (2026-12-27): M-147 speed, the TV's main thread at half · DONE, in local main (27 Dec, joined from 4010c42c as a repair with the same picture)
Branch card/m-147 (logs/.wt/m-147). Not pushed. Numbers, switches and the rule for new materials: docs/frame-budget.md. Choices: docs/DECISIONS.md, M-147.
- New: shared/gpu/still.ts, shared/speed.ts, `stepDown` in shared/quality.ts. Tests: tests/m147-speed.test.ts.
- Tools (not in git): logs/m147: run.sh NAME perf (frame times), run.sh NAME cmp (pictures before and after; needs a second worktree of the old main).

# Run (2026-12-27): M-115c the kitchen chair stays fallen, and M-115d it no longer jumps to its last place · DONE, in local main (27 Dec), Xer's own wish of 26 Dec
Branches card/m-115c (from main f8eaa25) and card/m-115d (from a7f8192f). Not pushed. Choices: docs/DECISIONS.md, M-115c. `CHAIR_DOWN` in the snapshot's `closed` list. Joins with card/m-145 (same list, same line in `Room.again`).

# Run (2026-12-27): M-143 the snatch films without dark bands · DONE, in local main (27 Dec), Xer's yes on 26 Dec ("top")
Branch card/m-143 (logs/.wt/m-143). Not pushed. Tools and pictures: logs/m143 (not in git); all.py makes every film again.
- DONE: causes; the hall's mirror on the cameras (GLASS_NIGHT); one film with the checker's PASS and Xer's yes ("top", 26 Dec); then all 32 made from main f8eaa25 and each looked at, 24 pictures a film. Main 61bb1ea joined after that.
- The films are silent videos, as before; the game plays shared/snatch/sound with them. card/m-141 (not in main yet) brings softer versions of those 16 sounds.

# Run (2026-12-25): M-126 the saxophone as an item · DONE, in local main (27 Dec), Xer: Ok. From 16 °C on it is only a loud noise; any moment (chase, hammer, door, PC) ends the tune and the dance
Branch card/m-126 (logs/.wt/m-126), main d448034 joined. Not pushed. Choices: docs/DECISIONS.md, M-126.
- Rules: `playSax`, `saxTick` in server/room.ts, `dance` in server/sebi.ts, `ITEMS.sax*`. Picture: shared/players/saxing.ts, catching.ts, client/hand.ts. Sound: shared/saxsound.ts. Tests: tests/m126-sax.test.ts.
- Clips: `tools/sax/play.ts` (players), `tools/sax/dance.ts` (Sebi) → `tools/sax/pack.mjs`; sources in logs/m126/src (project files design/santa-cutscene/sax-item). Checker without a browser: logs/m126/nodecheck.ts. Joining: main's move files first, then `node tools/sax/pack.mjs logs/m126/clips`. Without a browser: logs/m126/sim.ts (the rig and saxing.ts, pictures and M-135's numbers). Film in the real game: `logs/m126/film.sh WHO film 600`.
- Before publishing: replace the carol recording (CREDITS.md).
# Run (2026-12-26): M-140 the ear catch · DONE, in local main (4af2e29), Xer's yes on 26 Dec
Branch card/m-140 (logs/.wt/m-140), local main 87286ed joined. Choices: docs/DECISIONS.md, M-140.
- What is where, tests, how to film it: docs/cards/M-140-ear.md.

# Run (2026-12-26): M-144 the TV's loading, 33 s to 9 s · DONE
Branch card/m-144 (logs/.wt/m-139) from 350ea6d. Repairs 1 and 2 of docs/tv-loading.md, numbers there; `shared/gpu/wall.ts`, `host/monitor.ts`. Opus reviewer read it: warm-up's pictures and matrices repaired after it.

# Run (2026-12-26): M-115a the hammer scene again: push him or take it · 5dbdc2d: main 350ea6d (M-142, the new look) joined, movement passed by the animation checker; DONE, in local main (9359ef9), Xer's yes to clip 17 on 26 Dec
Films and note of round 5: logs/m115/send/up, logs/m115/pose/FOR-CHECKER.md. Filming: logs/m115/film17.sh through slot.py, then cut17b.py.
Main dcfde1a (red room, PC, door) joined on 26 Dec: the hammer keeps its own `moment` with a `chase` in it (`chaseOf` in shared/moment.ts gives either); PULL as card/m-128 9e0028c. Waits for the checker's PASS, Xer, and the coordinator's turn.

The scene before this one is commit ccf5ec1 (complete; can go to main by itself). New: server/hammer.ts, shared/chases.ts + chase.ts + chasebar.ts + chase.css (copied from card/m-128, `hammer` added), shared/players/wrestling.ts, tools/moves/shove.mjs. How: docs/cards/M-115-moment.md. Next: checker's PASS, Xer's yes, then main on the coordinator's turn.
**Now (26 Dec, noon):** main 40b7579 (M-123) joined; review done, its seven findings repaired; hands kept out of him, the fall's camera past the cooker's hood. Bots: docs/DECISIONS.md, last entry (`logs/m115/end2.mjs`). Films: logs/m115/clip18.sh, cut18.py.

# Run (2026-12-25): M-117 the red room, the hammer and the body in the bed · IN PROGRESS
Branch card/m-117 (logs/.wt/m-117), main d448034 and card/m-128 5e833a6 (with M-123, M-115a a3b9275) joined. Not pushed; into main only on the coordinator's word. Card: vault Handoff/Task 117. Choices: docs/DECISIONS.md, M-117.
Xer refused the first clip (neck, anatomy); repaired: head and back in shared/bedlook.ts (limits of a neck, never fast), hands on the thighs, stands up all the way, new blanket (tools/redbed). Clips in real time: main folder, `logs/m117/films.sh NAME klax:me:.28:0 klax:tv:0:0`. Round 4 failed on Alex's sway, the head while bending and the last pose; all three repaired (DECISIONS). Round 5 failed on the TV clip (a shadow and the blanket at a cut), repaired; M-115a's film light up to 490a90f joined. Round 6 asked for.
- DONE, step 1, the rules: shared/possessed.ts, shared/level/red.ts, server/bed.ts, `visiting()`/`caughtInRed()` in server/room.ts, bots. Tests: tests/m117-redroom.test.ts.
- DONE, steps 2 and 3, the pictures: shared/redbed.ts (tools/redbed), `possessed()` in shared/moment.ts, the black (`blackOut`), `hammerModel`/`carry` in shared/players/hammering.ts, client/hand.ts. Tests: tests/m117-redbed.test.ts. Real pages: main folder, `logs/m117/run.sh NAME room|live|perf SECONDS 23900` (`WHO=`, `LAP=1`, `FLEE=1`, `BODY=1`).
- DONE, step 4, checks: Opus review (9 findings, all fixed), bots 20 rounds each with 1 to 4 players (no round stuck; in and out with the thermostat in 35 s, 55 s at worst; sim-run's own walk to the bed place repaired).
- Checker's round 7: PASS (all of it). The pages' clock repaired for the whole game (`timeline()` in shared/interpolation.ts); an ordinary walk filmed with it (main folder, `logs/m117/run.sh NAME walk 400 24900`), bots 120/120 and 20/20.
- NEXT: the coordinator looks at the clips; then join M-115a's last commit, into main on the coordinator's word; report.
# Run (2026-12-25): M-115b the ending's door · IN PROGRESS, not in main
Branch card/m-115b (logs/.wt/m-115b), card/m-128 (5e833a6) joined. Not pushed; nothing goes into main before Xer has said yes to the look (the old clip was withdrawn; the new movement passed the check with one, the clip with four comes next). What is where: docs/cards/M-115b.md. Choices: docs/DECISIONS.md, M-115b. Tests: tests/m115b-door.test.ts.
- DONE: rules, bodies, camera, lamp, bar, sounds, sensor, bots' taps.
- DONE since: new filmed movement (pushing.ts), the TV's wall no longer burnt out, m-137 (trousers; main d448034 with it) joined. The Santas' film stays seen after a return to a checkpoint.
- DONE since: reviewer, palms by their own skin, card/m-137 4f03c8c joined, all 15 line-ups of the game measured (logs/m115b/every.sh).
- DONE since: the door shut in the first picture, a blow that hits and dies away, film pictures drawn every time on a slow TV; card/m-115a's 00c781f, 34795e0, 490a90f picked (eyes, scalp, Sebi's skin after a film).
- card/m-115a 6b34f6b joined: the TV's shot has the shared film light (FILM); the door's own lamp (HOLD) is only for ghosts' phones now.
- NEXT: the film from the real TV page is made (logs/m115b/real/all.sh, picture by picture, with sound): animation checker round 7, Xer's yes, report. Never film for Xer on the stage (shoot2.mjs): its materials are not the game's.

# Run (2026-12-25): M-128 chases with choices · the machine and the short struggle are built, not in main
27 Dec: the short struggle PASSED the checker's round 3 (code e17eb5ba; logs/.wt/m-135/logs/check/m-128-8.md). Since then only the red door's light in filmed scenes (005b00aa) and main 6259aeea joined (10768b03): check passed, bots 24 of 24, the hall filmed with all four players.
- Done: bodies from filmed clips (struggling.ts: the drag wound back at a hit, Tug to sit back, Tug and Reel to tear loose), his grip (clasp.ts, `past`), he is thrown back as they tear loose, camera going along (`gone`, `clear` in shared/level/struggle.ts), `before` in ChaseView, PULL beside the hands, sounds of hit, miss, the end and the escape. Opus review: four bugs, repaired in 17251c87.
- Films: `bash logs/m128/film5.sh [names]`, `PHONE=1` for the caught player's phone, with sound. Package: logs/m128/check-struggle/FOR-CHECKER.md.
- Round 3: shared/level/clearance.ts (9424119e, a commit of its own for other cards: no head or hand of a clip in a wall, pane, door or tall furniture), its paths from tests/clip-path.ts; `away` in clasp.ts (fingers open, palm lifts off, then back to the film); the camera keeps both faces free of walls (`clear`). `WHERE=hall` for film5.sh films another room; logs/m128/sheets.sh makes the sheets; logs/m128/cover.ts counts the places by room.
- Next: Xer's yes to "26 Lupta scurta v2.mp4" (project files; its thud is M-129's 861c272f, the game gets that file with M-129); then `mercy` in server/room.ts. Nothing into main before that. Later, small: a little more light from the camera's side on the face on the phone (Rada's is dark under the hat).
- Places (e17eb5ba, all doors open): the whole drag only in the living room; the short one in Sebi's, Andrei's, the gaming room and the hall; caught in a bath or the kitchen it is played next door. It stays switched off (`mercy = true`, server/room.ts) until Xer says yes. Number 6 (the bookcase) is only a clip; M-145 builds it from docs/cards/M-128-6-handover.md and reads logs/m128/shot: keep that folder. M-130, M-131 and M-145 use the grab (shared/characters/clasp.ts).
- 27 Dec: Xer said no to clip 26 (reads as holding hands, the bodies stop and go, Rada's face glows). New plan: (1) slow motion that never stops, shared, DONE (docs/cards/M-128-slow-motion.md); (2) one rule of light for all filmed scenes; (3) restage: facing each other, Sebi above, camera closer; (4) sketch to the coordinator; (5) the place check with the window boards, in the new staging.
- 27 Dec, later: the coordinator stopped the restaged pull at the arm (sketch 26; Xer reads a held arm as a broken hand). The struggle will happen ON HIS SHOULDER (kick at each ring, he staggers; won: slides off and runs; lost: he walks off with them), on M-145's lift and carry, once its commit is here; word KICK. The arm version is put away in logs/m128/arm (all.patch, not in git). Films for it (CMU): kicking 126_06, staggering 104_13, sliding down 01_11, up from all fours 140_01. A carried body gets through the doors of the living room, kitchen, Sebi's and Andrei's room if it is at most .7 m across; bath and gaming .6, bath 2 .5. Slow motion also on `hold` parts and stretches of `watch` parts: DONE. One rule of light for filmed scenes (docs/DECISIONS.md): DONE.
Branch card/m-128 (logs/.wt/m-128), card/m-123 (de8fc99) joined: goes into main right after it. The struggle took the place of `Room.mercy`; after a return it is easier (`returns` in server/chase.ts). Not pushed. What is where, how to add one: docs/cards/M-128-chases.md. Choices: docs/DECISIONS.md, M-128. Plan of all twelve: vault Codex/Notes/Plan - Chases with choices 2026-12-25.
- Real pages: `WHO=rada TREE=$PWD bash logs/m128/run.sh tussle tussle 400`, pictures in logs/m128/out/tussle.
- NEXT: a new trial clip of number 6 (Xer: the movement needs work, no high-pitched sound; logs/m128/shot, play.ts). Number 6 goes into the game only after Xer's yes to the clip.
# Run (2026-12-25): M-125 Marică's PC, a retro game and one scare · BUILT AND CHECKED, waits for the coordinator's turn
Branch card/m-125 (logs/.wt/m-125), main 3c87259 (with M-112) joined. Not pushed. Merge only on the coordinator's word. Choices: docs/DECISIONS.md, M-125.
- The little game: shared/arcade (`game.ts` rules, `draw.ts`, `sound.ts`), on the player's page in client/pc.ts, on the monitor in the room in shared/pc.ts. The three tips and server/pc.ts are gone.
- When: server/haunted.ts, `haunting()` in server/room.ts; 45 s apart by `room.moments`. In the snapshot: `haunted`, `smashed`.
- On every page: shared/arcade/film.ts (the full page, and `createFingers`), used by client/play.ts and host/main.ts.
- Tests: tests/m125-arcade.test.ts. Real pages: `logs/m125/run.sh NAME wired 420 31000` from the main folder. Bots: scripts/sim-run.ts prints how often it came.
- The gaming chair has no back in the picture of who sits on it (shared/seat-back.ts, tests/m125-seat-back.test.ts).
- NEXT: Xer hears the film without scream and hit (whispers with the fingers, the glass stays), Xer's yes, then the merge. Film: `logs/slot.py M-125 timeout 600 node logs/m125/clip.ts` (ROOT, OUT, PORT_SHIFT=31000), then `logs/m125/cut.py OUT.mp4` in its folder. The clips' tools: tools/arcade.

# Run (2026-12-25): M-115a the ending, first half: hammer, chase, throw · DONE, waits for its turn to join main
**Round 3 of the repairs (26 Dec).** The checker's round 2 said FAIL (the pull, both endings, the TV's light). Done since 2b35c2b: a filmed pull with both hands (CMU 18_06) in heaves, filmed steps back (76_11, clip `Reel`) after a win and one after a loss, a visible loss (he drags it back, the camera follows, the blow comes 17 ticks later, the picture stays 1.5 s), one real light for every film picture on the TV (`lamp.film`), cracks and a flicker with each blow, Sebi off the cupboard (`STAND`).

**Now:** the animation checker said PASS on 6f47d6a; main d448034 is joined after it (f45eaef), check and bots done (docs/DECISIONS.md), Xer's clip "17 Ciocanul.mp4" is with the coordinator (films: logs/m115/clip17.sh, cut17.py). Waits for Xer's yes, then the coordinator's turn, before M-123. The last review's findings are all repaired and looked at in the real pages (logs/m115/look8.sh). Then the TV's burnt out cameras from 16 to 20 °C (found by M-139): `CAMERA_LIT` in shared/level/look.ts; stills: logs/m115/light.sh.

Branch card/m-115a (logs/.wt/m-115a), main d448034 (M-056b, M-109b, M-112, M-127, M-136) joined. Not pushed, not in main yet. 26 Dec: light 6b34f6b, 00c781f, 34795e0 (M-115b, M-117, M-128, M-129 take them); after it the bigger heaves, the wreck, the smooth clock. Review, bots, measurements of all eight cases (logs/m115/check/r4-all.txt) and films (logs/m115/send/r4) are done; the checker's full round failed by three things in the pull (it flew to the hands, the loser looked at the ceiling, Sebi's grip), repaired; a short round on these is asked for. After PASS: join main, check, one look in a browser, last clips to the coordinator, vault report; merge only on the coordinator's turn. Before: round 2 of the animation checker (logs/m115/pose/FOR-CHECKER.md), then Xer on the new clip, then the coordinator gives the turn. Choices: docs/DECISIONS.md, M-115a.
- DONE: rules (shared/finale.ts, server/finale.ts, `ending()` in server/room.ts and server/sebi.ts, shared/level/throw.ts), phone, TV, sounds, texts, bots (`finale()` in scripts/sim-run.ts). Tests: tests/m115-finale.test.ts. Bots, the ending only: `node logs/m115/end.mjs ROUNDS PLAYERS`.
- The hammer is a full-screen moment with taps (shared/moment.ts, server/moment.ts, shared/momentbar.ts): docs/cards/M-115-moment.md. Real pages and clips of it: `logs/m115/look3.sh`. The filmed pull: tools/moves/tug.mjs (again after pack.mjs).
- Reviewed, findings fixed. Pictures: `logs/m115/look.sh` (its copy of the game: logs/m115/shot; `fit.sh` fits the blow). Report: vault Codex/Reports/M-115a - report.md.
- NEXT, M-115b: the door goes into `home()` in server/room.ts, as a second moment.

# Run (2026-12-26): M-138 standing and setting off · steps 1 and 2 DONE, waiting for the animation check (logs/m138/FOR-CHECKER-5.md)
Branch card/m-138 (logs/.wt/m-138), from card/m-137 2965d21. Not pushed, not joined. Choices: docs/DECISIONS.md, M-138.
- Step 1, arms down in the standing clip of Sebi and Rada: shared/characters/standing.ts, tools/moves/hang.ts, tests/m138-standing.test.ts.
- Step 1b DONE, Rada's hand to his hat (`IdleHat`) begins and ends with the same hanging arms: `CLIPS` in the same file. Then taken out of the game (DECISIONS): Rada no longer plays it.
- Step 2, no more turning on the spot in three frames: shared/characters/setoff.ts, called from both rig.ts; tests/m138-setoff.test.ts.
- Step 2b, stops as in main (three tries at a last step failed the check), and no flash on the TV's wall of cameras (shared/players/actor.ts).
- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 2d, the other stances (Idle02, IdleF01, IdleArms, Sebi's IdleWatch) upright on Idle01's feet: `shared/characters/stances.ts`.
- Step 2e, Sebi at a corner: covered by `setoff.ts` already, a test added, no game code changed. Films and `logs/m138/FOR-CHECKER-6.md` are with the checker; then Xer's yes and the merge turn.
- Step 2f, folded arms fold in 0.55 s; the players' MxPoint1, MxShrug and MxDisappointed stand on Idle01's feet (`feet` in `stances.ts`); MxArgue1 and MxNo are out of the vote. The checker has passed the rest.
- Step 2g, Sebi's Walk comes down to the floor at load: `shared/characters/grounded.ts`, called in `shared/sebi/rig.ts`. When M-131 joins: leave out its `close`. Next: the checker, Xer's yes, the merge turn, right after M-137.
- Step 2h (branch card/m-138-stop, on 8983453): a player's stop no longer turns the walk round or shortens it in one frame: `back` in `shared/players/actor.ts`, `stepping` in `shared/players/rig.ts`. Test: tests/m138-stopping.test.ts.
- Step 3 (the lap when getting up from the back): not done, not cheap: M-137 found that drawing the shirt over the trousers makes it worse, so it needs the clip or the clothes changed.
- Real page films: `bash logs/m138/film.sh stand|hat|sebi|go film now` in the worktree.
# Run (2026-12-26): M-112 the house's own events · BUILT, waits for Xer's yes to the ceiling clip, then the merge turn
Branch card/m-112 (logs/.wt/m-112), main d448034 joined. Not pushed. Merges on the coordinator's turn, after Xer's yes to the clip. The drawers open in server/room.ts `snatch`, in `items.open`. Choices: docs/DECISIONS.md, M-112. Moments: vault Codex/Notes/M-112 - The house's own events 2026-12-25.
- 26 Dec: he hangs on the ceiling as they come home from floor 23 (`back`, server/house.ts; the slam: `slammed`, server/room.ts). Bots: `logs/m112/come/count.sh TREE ROUNDS PLAYERS [1: they look at what they see]`.
Ceiling, fourth repair: life in the corner (`LIFE` in shared/sebi/haunter.ts, `cling(walked, eye, t, gone)`), a longer shirt for this figure (shared/sebi/hem.ts), feet 3 cm further in. The timing is in shared/level/house.ts (`run`, `LEAF.shut`). card/m-137 2b1e4f0 joined: merges after it. Fifth check passed; then the legs' turning capped (`TURN`). Waits for Xer's yes to the clip and for its turn to merge.
- DONE: the shape at the frame, the eyes, Sebi on the ceiling (server/house.ts, shared/level/house.ts, shared/house.ts, shared/sebi/haunter.ts, client/house.ts, tests/m112-house.test.ts), a minute between moments (server/moments.ts), the first knock at 10 °C.
- DONE too: the scares and silhouettes at fixed moments (server/scares.ts, server/shades.ts), the drawers (room.ts `snatch`), the eyes of the last act (`PACK`), sim-run prints the house's events.
- DONE again (Xer, 19:29, and the animation check's round 1): Sebi hangs in the hall's corner, goes only when somebody looks up, over the ceiling and out by the front door; a filmed crawl (tools/sebi/crawl.mjs, shared/sebi/crawl.json).
- NEXT: the stricter check, Xer's yes, the TV's full page (M-115a's shared/moment.ts, once in main), then the merge on the coordinator's turn.
- Real pages: `EJECTS=1 TAP=1 logs/m112/slot.sh clip3.ts 900`, then `logs/m112/cut3.sh` (without EJECTS=1 the house does not tick).

# Run (2026-12-25): M-137 trousers no longer through the shirt · DONE
Branch card/m-137 (logs/.wt/m-137). Not pushed, not joined. Choices and what is left: docs/DECISIONS.md, M-137. Test: tests/m137-waist.test.ts.
- What: shared/characters/waist.ts, called from `dress()` and `patch()` in shared/characters/person.ts, `PersonMaterial.deeper` in shared/gpu/person.ts, `Standing.tucked` in shared/characters/light.ts. No .glb touched: it reads each model when it is loaded, so changed model files join as they are while their meshes keep their names (`Alex_Trousers`, `Klax_Jeans`, `Rada_Shorts`, `*_Tee` …).

# Run (2026-12-25): M-127 the film of the Santas at the building's door · DONE, joined into main
Branch card/m-127 (logs/.wt/m-127). Choices: docs/DECISIONS.md, M-127.
- Times, door, black parts: shared/santas/story.ts. Playing: shared/santas/film.ts. The door's look: shared/santas/door.ts. Rules: `carol`, `skipCarol` in server/room.ts. Files: shared/santas/film. Tests: tests/m127-santas.test.ts.
- Real pages: `logs/m127/run.sh film.ts` in the worktree (`PHONE=1`, `MODE=calm|spared`, `TIMES=`, `AGAIN=1`: reload, pause, skip).
- Not checked: a real phone, the sound by ear, bots.

# Run (2026-12-25): M-136 Sebi's screech out of the whole game · DONE
Branch card/m-136 (logs/.wt/m-136), from main c434868. Not pushed. What and where: docs/DECISIONS.md, M-136. Test: tests/m136-screech.test.ts. An older branch that joins main: take main's files for every sound the test names, and `sebiGrowl` for the old name.

# Run (2026-12-25): M-119 Proprietara's game, the key in her lap · DONE, joined into main
Branch card/m-119 (logs/.wt/m-119), main 4fda60e (M-105b) joined. Not pushed. Choices: docs/DECISIONS.md, M-119.
- Server: `Adverts` in server/granny.ts (`aerial`, `pull`, `open`, `watch`, `vanish`, act `lurk`), holds in server/room.ts. Numbers: `AERIAL`, `KEY`, `EVENING`. Picture and sound: shared/granny (act, parlour, furniture, sound). Tests: tests/m119-key.test.ts.
- Real pages: main folder, `logs/m119/run.sh game game 420 27000` (perf: `MEASURE=1 … perf perf 200`). Bots: `scripts/sim-run.ts`, line "Bunica per round".
- New end (Xer, 2026-12-25): everybody taken at once, the TV as a film scene (shared/granny/story.ts). Real pages: `logs/m119/run.sh end end 300 26000`, clip: `run.sh clip clip 420 26000`.
- For M-115a: its `shotOf` (shared/moment.ts) can take over story.ts and its part in host/monitor.ts. The clock of the climb is 7 minutes.

# Run (2026-12-25): M-105b cockroaches over the player's own face, a rat's head in the corner · DONE, joined into main
Branch card/m-105b (logs/.wt/m-105), main 2f840a4 joined. Not pushed. When: client/crawl.ts (`CRAWL`), pictures: shared/crawlers.ts, sounds `faceRoach`, `faceRat`. Choices: docs/DECISIONS.md, M-105b.
- Real pages: `ONLY=crawl logs/m105/run.sh NAME look 580`; frame times: `WHAT=perf CARVE=1`.

# Run (2026-12-25): M-123 checkpoints instead of the clock · BUILT AND CHECKED, main d448034 joined, goes in right behind M-115a (which it contains, at a3b9275)
Branch card/m-123 (logs/.wt/m-123), card/m-115a (a3b9275) joined. Not pushed, Part A not in main. Plan: vault Codex/Notes/Plan - Checkpoints instead of the clock 2026-12-25.md. Choices: docs/DECISIONS.md, M-123.
- Part 0 (in main): `host/skip.ts`, the losing scene whole every time with "Încearcă din nou". Films again: main folder, `logs/m123/all.sh`, then `encode.sh`.
- Part A: server/deaths.ts (who died, from where on), `mark()` and `again()` in server/room.ts, `lockup.used`, `LEVELS` by act, server/notebook.ts, the choice on the TV in shared/levels.ts. Tests: tests/m123-story.test.ts. Reviewed, findings fixed.
- Bots: `scripts/sim-run.ts` returns after a loss from the first death. Logs: logs/m123/p*-*mercy.log.
- A minute at home after the power cut (9685575): `REDROOM.homeTicks`, `quietTicks`, `homeMost`; `quietTill` in server/sebi.ts. Tests: tests/m123-home.test.ts. Bots: logs/m123/home1.log, home2.log, home4.log. Not tied to M-112's and M-125's moments: whoever joins second does that.
- NEXT: when the coordinator sends M-115a's last commit (the hammer passed, Xer's yes): join it, `npm run check`, bots, then the merge turn. Never before M-115a: this branch brings its ending along.
- After the trial join (M-139): phones stay dark on going on until the flat and the bodies are in (`waking`, client/play.ts); the Santas test checks that nothing moves during the film. At the real merge also take logs/.wt/m-139/logs/m139/again.patch (`again()` left the thermostat broken after a hammer loss).
- Bots on the join: logs/m123/join*-mercy.log, join*-deaths12.log.
- Real pages checked (TV and two phones). The TV keeps its wall over a loss; a disposed round leaves nothing in the phone's memory.
- Open: a real phone. The door of the ending is M-115b.

# Run (2026-12-25): M-110 ten items, one job each; everybody's torch seen by everybody · DONE, joined into main
Branch card/m-110 (logs/.wt/m-110), main aa11cad joined. Not pushed. Choices: docs/DECISIONS.md, M-110.
- Rules: shared/level/items.ts, shared/level/picked.ts, `useItem`/`place` in server/room.ts. Seen and heard: shared/reactions.ts, shared/players/handlamp.ts, `BEAM` in shared/level/look.ts, shared/cues.ts. Tests: tests/m110-items.test.ts.
- Bots: logs/m110/before-*.txt, after-*.txt (`THINGS=0`: nobody uses the wrench and the oil). Pages: `logs/m110/page/run.sh items.ts` (`MODE=phone`, `ONLY=cheie,ulei`), `beams.ts`.

# Run (2026-12-25): M-115a the ending, first half: hammer, chase, throw · DONE, waits for its turn to join main
Branch card/m-115a (logs/.wt/m-115a), main aa11cad (M-105, M-122b) joined. Not pushed, not in main yet: waits for Xer's yes. Choices: docs/DECISIONS.md, M-115a.
- DONE: rules (shared/finale.ts, server/finale.ts, `ending()` in server/room.ts and server/sebi.ts, shared/level/throw.ts), phone, TV, sounds, texts, bots (`finale()` in scripts/sim-run.ts). Tests: tests/m115-finale.test.ts. Bots, the ending only: `node logs/m115/end.mjs ROUNDS PLAYERS`.
- The hammer is a full-screen moment with taps (shared/moment.ts, server/moment.ts, shared/momentbar.ts): docs/cards/M-115-moment.md. Real pages and clips of it: `logs/m115/look3.sh`.
- Reviewed, findings fixed. Pictures: `logs/m115/look.sh` (its copy of the game: logs/m115/shot; `fit.sh` fits the blow). Report: vault Codex/Reports/M-115a - report.md.
- NEXT, M-115b: the door goes into `home()` in server/room.ts, as a second moment.

# Run (2026-12-25): M-122b icons instead of "Calorifere" and "Geamuri" · DONE, joined into main
Branch card/m-122b (logs/.wt/m-122b), main 313799d (M-105) joined. Not pushed. Choices: docs/DECISIONS.md, M-122b. Real pages: logs/m122b/run.sh.

# Run (2026-12-25): M-105 real animals, burning anomalies, floor 23 · DONE, joined into main. Added: floor 3's digits are carved and burnt in (shared/carved.ts), one bathroom place moved off the towel rail.
Branch card/m-105 (logs/.wt/m-105), main 1b66f21 joined. Not pushed. Card: vault Handoff/Task 105. What is where: docs/cards/M-105.md. Choices: docs/DECISIONS.md, M-105.
- Done: code, tests, digit places and walks (unchanged). Pictures and frame times: `logs/m105/run.sh NAME look SECONDS` in the worktree (`ONLY=` views, `WHAT=perf`).

# Run (2026-12-25): M-118 the story pieces · DONE, joined into main
Branch card/m-118 (logs/.wt/m-118), main 922a0ae (M-109) joined. Not pushed. What is where: docs/cards/M-118.md. Choices: docs/DECISIONS.md, M-118. Vault: Handoff/Task 118.
- Seen on real pages (laptop and TV): `logs/m118/run.sh look2.ts`, pictures in logs/m118/shots. Not done: a phone page, the knock by ear.
- Xer: ok. Proprietara's remote (item `bunica`) is out. `pieces.man` shows only in the lamp's red. Real pages: `logs/m118/run.sh` with look2.ts, red.ts, papers.ts, sebi.ts. Nothing to resume.

# Run (2026-12-25): M-109 the coloured lamp on floor 1 · DONE, joined into main
Branch card/m-109 (logs/.wt/m-109), base d68d452. Not pushed. Xer said yes to the merge. Card: vault Handoff/Task 109. Choices: docs/DECISIONS.md, M-109.
- Rules: `Lamp` in server/puzzles.ts, LAMP in shared/constants.ts, shared/level/lamp.ts (places, ways, marks). Pictures: shared/lamp.ts; its light is LANTERN in shared/level/look.ts (WebGL) and `lantern()` in shared/gpu/kit.ts (WebGPU). Steps of the animals: shared/plush/steps.ts. Bots: `lamplight()` in scripts/sim-run.ts. Tests: tests/m109-lamp.test.ts.
- Real pages: `logs/m109/run.sh NAME look SECONDS` (ONLY=regex of views), bots: `logs/m109/bots.sh NAME ROUNDS PLAYERS`.
- M-118's `pieces.man` (shared/story/pieces.ts) shows only in the red light.

# Run (2026-12-25): M-116 horror sound for the whole game · DONE, ready to join into main (main 8a21b04 is in it)

# Run (2026-12-25): M-122 one burger button, sound switch in its menu · DONE, joined into main
Branch card/m-122 (logs/.wt/m-122), main a122c3f (M-100) joined. Not pushed. Choices: docs/DECISIONS.md, M-122.
- `helpButton`, `helpSheet` in client/help.ts; `startSound`, `soundSwitch` in client/soundbutton.ts. No `.sound-button` any more.
- Real pages: logs/m122/run.sh.

# Run (2026-12-25): M-100 kitchen switch, fridge and door, drawers · DONE, joined into main
Branch card/m-100 (logs/.wt/m-100), main 332c18a (M-116) joined. Not pushed. Choices: docs/DECISIONS.md, M-100.
- Built: shared/level/kitchen.ts, shared/drawer.ts, shared/players/turning.ts, `fridgeAndDoor()` in server/room.ts, `piece`/`cut` in shared/level/items.ts. Tests: tests/m100-kitchen.test.ts.
- Report: vault Codex/Reports/M-100 - report.md. Real pages again: `logs/m100/run.sh NAME shots 540`. Xer: ok on the clip. Nothing to resume.

# Run (2026-12-25): M-116 horror sound for the whole game · DONE, joined into main (332c18a)
Branch card/m-116 (logs/.wt/m-116), base main 7f445ea. Not pushed. What is where: docs/cards/M-116.md. Choices: docs/DECISIONS.md, M-116.
- Done: Part A, Part C (players, Sebi, live filmed scenes), review, levels on real pages (logs/m116/r4), 1082 tests, recording for Xer (logs/m116/xer). Xer: ok on both recordings.
- Main 8a21b04 (M-108, M-114, M-106) joined; Proprietara has steps. Part B and all the films are built, reviewed and recorded (logs/m116/demo_b.py makes the clip for Xer).
- M-105, M-110 and M-109 join onto this one: steps go through `step(shoeOn(shoe, point), db, spot)`, the plushes' own are shared/plush/steps.ts.

# Run (2026-12-25): M-106 Proprietara's attack · DONE, joined into main
Branch card/m-106 (logs/.wt/m-106), main 8bdee1a (M-108, M-114) joined. Not pushed. Choices: docs/DECISIONS.md, M-106.
- DONE: server (server/granny.ts `attack`, `grab`, `hold`, `thrown`, `clearOut`), pose, face and moments (shared/granny/attack.ts, grapple.ts, head.ts, motion.ts), the caught player's screen (client/throat.ts), sound (beats.ts, sound.ts; chase slot: shared/granny/audio/chase.m4a, no file yet). Tests: tests/m106-attack.test.ts, tests/m106-picture.test.ts.
- Real pages: main folder, `logs/m106/run.sh NAME SCRIPT SECONDS` from the worktree (look2: phone and laptop caught in turn).
- Review done, findings fixed. Clip from the real pages: `logs/m106/run.sh film film 1200`, then `cut.py`. Open: the chase's track, how it sounds to Xer.

# Run (2026-12-25): M-108 Sebi comes in visits · DONE, joined into main
Branch card/m-108 (logs/.wt/m-108), main b2d08f8 joined. Not pushed. Card: vault Handoff/Task 108 - Sebi comes in visits.md. Choices: docs/DECISIONS.md, M-108.
- Done: the visits (server/visits.ts, `Haunt` in server/sebi.ts, shared/haunt.ts, `HAUNT` in shared/constants.ts), sounds, doors, TV. Tests: tests/m108-visits.test.ts.
- Bots: `logs/m108/all.sh NAME ROUNDS`; base of the comparison in logs/m108/base. Pictures: `logs/m108/run2.sh` (a copy of the game in logs/m108/shot). Report: vault Codex/Reports/M-108 - report.md. Nothing to resume.

# Run (2026-12-25): M-121 both TVs with USE, no remote · DONE, joined into main
Branch card/m-121 (logs/.wt/m-121), main 096d5e9 joined. Not pushed. Choices: docs/DECISIONS.md, M-121. Vault: Handoff/Task 121.
- `tvs()` in shared/level/motion.ts, `livingScreen()` in shared/level/apartment.ts, USE kind `tv` in server/room.ts, shared/tvs.ts. Tests: tests/m092-tv.test.ts. Browser: `logs/m121/run.sh NAME SCRIPT` (after.ts, slow.ts). Nothing to resume.

# Run (2026-12-25): M-103 bugs from the playtest, then the test sweep · PART 1 DONE, joined into main
Branch card/m-103 (logs/.wt/m-103), main dca6bf8 (M-113) joined. Not pushed. Card: vault Handoff/Task 103. Choices: docs/DECISIONS.md, M-103.
- Seen on real pages: the chain, the hall's mirror, Adiță (`tools/adita/sofa.mjs`, after every `tools/moves/pack.mjs adita`), the 13 items that stay, floor 3's digit places (`tools/decor/digits.ts check`, then `tools/decor/walks.ts`).
- WAITS: part 2, the sweep, once the fixes are in main. It starts from the handover in the card's note.

# Run (2026-12-25): M-113 darker horror for players · DONE, joined into main
Branch card/m-113 (logs/.wt/m-113), base 5a94d52. Not pushed. Card: vault Handoff/Task 113. Choices: docs/DECISIONS.md, M-113.
- B, Xer's pick: `EYES_NIGHT` in shared/level/look.ts. Test: tests/m113-dark.test.ts. Reviewed, findings fixed.
- The torch lights Sebi too (`TORCH_ON_HIM`, shared/characters/person.ts), Xer's yes. Main 7f445ea joined.
- Pictures: main folder, `logs/m113/run.sh NAME look SECONDS`, `ONLY=` spots, `SET='name:{"room":.5}|…'` tries numbers live.

# Run (2026-12-25): M-104 quest path, lives, no anomaly hints · DONE, joined into main
Branch card/m-104 (logs/.wt/m-104), base main 5a94d52. Not pushed. What is where: docs/cards/M-104.md. Choices: docs/DECISIONS.md, M-104.
- Seen with staged lives on phone, laptop and TV (`logs/m104/run.sh NAME lives 420 24000`). Main e600923 (M-098, M-101, M-102) joined. Nothing to resume; M-115 changes the end of the path (`questStep`).

# Run (2026-12-25): M-102 climb the stairs yourself · DONE, joined into main
Branch card/m-102 (logs/.wt/m-102), main d68d452 (M-098) joined. Not pushed. Choices: docs/DECISIONS.md, M-102. Report: vault Codex/Reports/M-102 - report.md.
- Done: rules (server/room.ts `setOff`, `walking`, `land`, `enter`; shared/level/stairs.ts `lanes`, `heightOn`), stairwell (shared/stairwell.ts `shaft`, `other`), bots (scripts/climb.ts), tests/m102-climb.test.ts.
- Checked: review, bots (logs/m102/base-*.txt before, sim-4.txt and sim2-*.txt after), real phone and TV pages (`logs/m102/run.sh NAME`, `FLOOR=0..4`, `STILL=1`: one stays behind), draw calls. Not done: a real phone.

# Run (2026-12-25): M-098 sound and the laptop's screen · DONE, joined into main (d68d452)
Branch card/m-098 (logs/.wt/m-098), main 7682b49 (M-101) joined. Not pushed. Choices: docs/DECISIONS.md, M-098. Report: vault Codex/Reports/M-098 - report.md.
- Where: shared/tv-sound.ts, shared/granny/door.ts (`heardAtDoor`), shared/cues.ts, `onlyMusic()` in shared/sound.ts, `.play.desktop` in client/style.css. Tests: tests/m098-*.test.ts, tests/m092-tv.test.ts.
- Real pages again: `logs/m098/run.sh`. Nothing to resume.

# Run (2026-12-24): M-095 Sebi snatches the thermostat · DONE, joined into main (fecc877)
Branch card/m-095 (logs/.wt/m-095), main 4ad2179 joined. Not pushed. Choices: docs/DECISIONS.md, M-095. Report: vault Codex/Reports/M-095 - report.md.
- Game: `snatch()`, `snatched` in server/room.ts; shared/snatch/story.ts (who, when), film.ts (player); client/dark.ts (`fell`), host/lids.ts. Tests: tests/m095-snatch.test.ts.
- Films again: tools/snatch (scene.ts on a dev TV page, `__takenStage`), sound: tools/snatch/sound.py. Local scripts: `logs/m095/up.sh`, `render.py`. A real round, recorded: `logs/m095/round.sh NAME`, then `sheet.sh NAME seconds…`.

# Run (2026-12-24): M-096 cracking screens, Proprietara at the door · DONE, joined into main (4ad2179)
Branch card/m-096 (logs/.wt/m-096), main 414ec53 joined. Not pushed. What is where: docs/cards/M-096.md. Choices: docs/DECISIONS.md, M-096. Bots, floor 2 after a slammed visit and phone perf are done (logs/m096/bots.out, floor2.out, perf.out). Not done: a real phone.

# Run (2026-12-24): M-089 Sebi per level, and heat · DONE
Branch card/m-089 (logs/.wt/m-089), base ce71125. Not pushed. Plan: vault Codex/Notes/Plan - After the playtest 2026-12-24.md. Choices: docs/DECISIONS.md, M-089.
- `LEVELS` in shared/constants.ts; `keen`, `level` in server/sebi.ts; `spawnsFor()` in server/items.ts. Tests: tests/m089-levels.test.ts. Bots: `logs/m089/all.sh NAME ROOT ROUNDS` (results logs/m089/before.*, after.*). Report: vault Codex/Reports/M-089 - report.md. Main with M-090 is joined into the branch. Nothing to resume.

# Run (2026-12-23): night/horror joined into main · DONE
Not pushed. `main` before it: tag `main-before-horror-2026-12-23`; branch night/horror is kept. Choices: docs/DECISIONS.md, "Joining M-033 and M-070". Report: vault Codex/Reports/Join horror into main - report.md.
- shared/sebi/rig.ts has both sides: `blood` in PARTS, `soakedPart()`. Blood pictures for M-070's Sebi: tools/blender/sebi_blood.py, shared/sebi/{tv,phone}/blood.webp. shared/sebi/double.ts runs driver.ts.
- Merge bdb0670, fixes after the review e3b28b8. Checked: 80 bot rounds, all scares, silhouette, win scene and catch slap on real pages, one perf pass (`logs/join/perf.sh`, results logs/join/perf-*.txt). Nothing to resume.

# Run (2026-12-23): M-070 Sebi's final model · DONE
Card: vault Handoff/Task 70 - Sebi final head in game.md. Base commit 8a6d794. Not pushed. Report: vault Codex/Reports/M-070 - report.md. Choices: docs/DECISIONS.md, M-070. `logs/m070/c.sh "message"` checks and commits.
- Pack: `node tools/sebi/pack.mjs model` (from the SSD, `SRC=` for another place), `node tools/players/pack.mjs catch`. Budgets: tests/m031-sebi.test.ts.
- Clothes, twist bones: shared/sebi/driver.ts, called last in `update()` of shared/sebi/rig.ts and every frame of the win scene. Materials: `PARTS` in rig.ts.
- M-059 follow-up (darker heaps in dark rooms): `HEAP_DIM` in shared/clothes/pile.ts.
- Tests: tests/m070-driver.test.ts. Real pages: `logs/m070/run.sh NAME look|talk|win|catch|scenes|perf|floor PORT SECONDS`; `ROOT=<checkout of 8a6d794>` for before. Nothing to resume.

# Run (unattended night run, 2026-12-22/23): M-033 part B, blood, scare director, jumpscares, silhouette · PARTLY DONE (all built; scares come more seldom than the card wants)
Card: vault Handoff/Task 33 - Realistic horror look and jumpscares.md. Base commit 5758f53, branch night/horror. Not pushed. Report: vault Codex/Reports/M-033 - report.md. Choices: docs/DECISIONS.md, M-033 part B. `logs/m033b/c.sh "message"` checks and commits.
- Blood at a catch: 8d9e444 (client/blood.ts). Director: 75b437b (server/scares.ts, `stage()` in server/room.ts, SCARES in shared/constants.ts, event `omen`, lobby switch `#scares`). Pictures: 8207654 (client/omens.ts, host/omens.ts, shared/sebi/double.ts, shared/level/mirrors.ts, tools/scares/sounds.sh).
- Silhouette: 37a5467 (server/shades.ts, shared/level/shades.ts = the spots, client/shades.ts, host/shades.ts, event `shade`). Review fixes: 3884ff8, 0c96d6f.
- Dev: `SCARE=mirror/behind npm run dev`, `SCARE=shade/hall-east` (names in README). Phone pages need no switch.
- Tests: tests/m033-scares.test.ts, tests/m033-shades.test.ts (200 rounds each). Real pages: `logs/m033b/run.sh NAME phone|tv|fades|shade|shadetv|real 940 SECONDS`. Bot rounds print "scares in" and "silhouettes in" lines (scripts/sim-run.ts).
- To make scares more frequent: `gap` in SCARES, and `mark('catch')` in server/scares.ts (a catch restarts the gap). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-033 part A, realistic horror look · DONE (part B: above)
Card: vault Handoff/Task 33 - Realistic horror look and jumpscares.md. Base commit 8a6d794, branch night/horror. Not pushed. Report: vault Codex/Reports/M-033 - report.md. Choices: docs/DECISIONS.md, M-033. `logs/m033/c.sh "message"` checks and commits.
- Steps 1 and 2 (the flat): 5a9bb89. shared/decor/horror.ts (HOME_MARKS, TONES), `WET` and `NIGHT_CAP` in shared/level/look.ts, `wetPatch()` and `TORCH_SHINE` in shared/level/model.ts, `torch()` in shared/level/keylight.ts.
- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 3 (red room, floor 3): b83e499. RED_MARKS and RED_SET in horror.ts, GORE_FLOOR in floors.ts, `goreShape()` in dresser.ts, tools/blender/gore_set.py.
- Step 4 (Sebi) and `?blood=red`: a380f20. `soakedShader()` in shared/characters/person.ts, host/gpu/person.ts, host/redblood.ts, tools/blender/sebi_blood.py.
- Review fixes: de1f4de, 74bd862. `setLook(horror, dark, night)`: night false = the old dark (win scene, probes); `setCleanFloor()` = the climb's floors without blood.
- For part B: Sebi's blood follows `SOAKED_NOW`, the rooms follow `WET`; both are 0 with ?look=old. A new scare goes into `busy()` in shared/level/slap.ts.
- Tests: tests/m033-look.test.ts. Real pages: `logs/m033/run.sh NAME look|perf|win PORT SECONDS` (look: ONLY=regex, TV=1 ZOOM=1 WHERE=room, EMPTY=1, Q='?blood=red'; perf: WHO=phone|tv; an old checkout as ROOT must be under /private/tmp, not /tmp).

# Run (unattended night run, 2026-12-22): M-061 Sebi slaps you when he catches you · PARTLY DONE (his own slap sound is not in the repo)
Card: vault Handoff/Task 61 - Sebi slaps you when he catches you.md. Base commit ef07665. Not pushed. Report: vault Codex/Reports/M-061 - report.md. Choices: docs/DECISIONS.md, M-061. `logs/m061/c.sh "message"` checks and commits.
- Clips: `node tools/players/pack.mjs catch` (shared/players/catch/, shared/sebi/catch.glb). Server: `CATCH_SLAP` in shared/constants.ts, `catch()`, `slapped()`, `slapping` in server/sebi.ts, `held: 'slap'` and `sebi.slap` in the snapshot. Picture: shared/players/catching.ts. Phone: `createTilt()` in client/hits.ts.
- Missing: copy catch_slap.m4a to shared/audio/sfx/catchSlap.m4a and add `file: sfx('catchSlap')` to `slap` in shared/sound.ts.
- For M-033 B: the horror act's catch is untouched; `onCaught()` fires on `held: 'ear'` only.
- Tests: tests/m061-*.test.ts. Real pages: `logs/m061/run.sh NAME look|real PORT SECONDS` (look: ME, WHO, TIMES, FAR, TURN). Nothing else to resume.

# Run (unattended night run, 2026-12-22): M-059 clothes on the floor · DONE
Card: vault Handoff/Task 59 - Clothes on the floor.md. Base commit acd87a2. Not pushed. Report: vault Codex/Reports/M-059 - report.md. Choices: docs/DECISIONS.md, M-059.
- shared/clothes/: models.ts (files, one material), pile.ts (`createPile()`, `heapOf()`), tv/, phone/. `useClothes()` in shared/world.ts, `haine` in shared/items/models.ts, `clearSpot()` in client/hand.ts.
- Tests: tests/m059-clothes.test.ts. Real pages: `logs/m059/run.sh NAME look|perf|drawer PORT SECONDS` (look: PART=floor|hand, W=667 H=375; perf: MODE=phone|tv; BLOCK='clothes/.*\.(glb|webp)$' = the old look). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-058 slap a friend · DONE
Card: vault Handoff/Task 58 - Slap a friend.md. Base commit e60a5a1. Not pushed. Report: vault Codex/Reports/M-058 - report.md. Choices: docs/DECISIONS.md, M-058. `logs/m058/c.sh "message"` checks and commits.
- Clips: e1aef80 (`node tools/players/pack.mjs slap`, shared/players/slap/, slaps.ts). Rule and server: a4269ef (`SLAP` in shared/constants.ts, shared/level/slap.ts, `slap()` and `slapping()` in server/room.ts, `slaps` in the snapshot). Bodies and feel: aa95efc (shared/players/slapping.ts, `overlay()` in rig.ts, `createNudge()` in client/hits.ts). Review fixes: 11434ed.
- For M-033 B: a new scare goes into `busy()` in shared/level/slap.ts, so nobody slaps during it.
- Tests: tests/m058-*.test.ts. Real pages: `logs/m058/run.sh NAME look|real|solo PORT SECONDS` (look: ME, PAIRS=klax>marica, TIMES, ANGLE, CARRY=1; real: EJECTS=1). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-060 repaired player faces · DONE
Card: vault Handoff/Task 60 - Repaired player faces.md. Base commit 8242945. One commit, not pushed. Report: vault Codex/Reports/M-060 - report.md. Choices: docs/DECISIONS.md, M-060.
- The four players come from `Players-M060` (tools/players/pack.mjs), TV and phone packed again; Marică's head is its own mesh now, no game code had to change. Adiță's file is the same. Nothing to resume.
- Pictures from the game: `logs/m060/faces.ts` (ME, WHO, BEFORE=1 the old files, CLIPS=1, TILES=1), `logs/m060/sheet.sh OUT COLS W H files...`.

# Run (unattended night run, 2026-12-22): M-056 plush animals that stalk you · DONE
Card: vault Handoff/Task 56 - Plush animals that stalk you.md. Base commit b87b94e. Not pushed. Report: vault Codex/Reports/M-056 - report.md. Choices: docs/DECISIONS.md, M-056. `logs/c.sh "message"` checks and commits.
- Server (steps 2, 2b, 3, 4): DONE, d16f526. server/plush.ts, `stalk()` in server/room.ts, shared/level/plush.ts (places, `inPicture()`, `darkRooms()`), PLUSH in shared/constants.ts.
- Look and sound (step 1, 2b, 3): DONE, 4311f4b, ee390ad. shared/plush/: toys.ts (the patterns), model.ts (poses), gaze.ts (what a phone holds), steps.ts (sound).
- Opus review fixes: fd6876b (`pitch` in the input, glass doors, mirror, Sebi at the doorway).
- Tests: tests/m056-plush.test.ts (SIM_MINUTES=200). Scripts: logs/m056/sim200.sh; `logs/m056/run.sh NAME look|real|perf PORT SECONDS` (ONLY=sofa,empty,near,peek,door,tv,mirror for look; ports 20 apart). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-055 locked in Baia 2 · PARTLY DONE (all built, two bot targets missed)
Card: vault Handoff/Task 55 - Horror lecture, keep him in sight.md. Base commit 10bbda2. Not pushed. Report: vault Codex/Reports/M-055 - report.md. Choices: docs/DECISIONS.md, M-055. `logs/c.sh "message"` checks and commits.
- Steps 1 and 2 (server: lock-up, watch, light, hunt; plain phone texts and FORCE): DONE. server/lockup.ts, `guarding()` in server/sebi.ts, `lockIn()` in server/room.ts, LOCKUP in shared/constants.ts. Tests: tests/m055-lockup.test.ts.
- Step 4 (checks): DONE. Bots `escape()`, `rescue()` in scripts/sim-run.ts; `logs/m055/fast.sh NAME`: 20 rounds for 1 to 4 players in 20 s; `ser.sh NAME DIR`: 60 rounds for 2 to 4. Wins 20/16/14/15 (main: 20/17/16/18), 60 rounds 17.3/15.7/16.7 of 20 (main: 17.0/16.3/18.7). 85 % of first captures end free without help (target 60 to 70): the bots' 65 % of earlier was a bot standing 1 cm out of reach of the wardrobe. LOCK='{"spareTicks":..}' tries other numbers. f200d99.
- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 3 (look and sound): DONE. shared/torchlight.ts, shared/sill.ts, `cower` and `listen` in shared/sebi/rig.ts, `Spot` in shared/sound.ts, client/hits.ts, tools/sebi/screech.sh. Tests: tests/m055-look.test.ts. Real page: `logs/m055/run.sh NAME look|pose PORT SECONDS`.
- Real pages: `logs/m055/run.sh NAME both|look|pose|perf|stereo PORT SECONDS` (both = a TV and two phones). Opus review fixes: 3aca290. For M-033 B: `onCaught()`, `onGhost()` in client/hits.ts are empty. Nothing to resume.

# Run (unattended night run, 2026-12-22): M-054 item hints and item fixes · DONE
Card: vault Handoff/Task 54 - Item hints and item fixes.md. Base commit a1650eb. Not pushed. Report: vault Codex/Reports/M-054 - report.md. Choices: docs/DECISIONS.md, M-054. `logs/c.sh "message"` checks and commits.
- Step 1 (who gets PLACE): DONE, 5ec87f7. Step 2 (private hints): DONE, b79acc2. Step 3 (barricade on any door, jam, one Zara, no sweater item): DONE; its model leaves the GLB with step 5's rebuild; e9c9dd1. Step 4 (sweater over the head): DONE, client/sweater.ts; `cold` in the snapshot from 16 °C; stills and fps: logs/m054/wool/, logs/m054/wool.out (run.sh NAME SCRIPT PORT).
- Step 5 (six finds): DONE. `FINDS`, `canChain()` in shared/level/items.ts, `finds` in shared/level/stairs.ts, `halt()`, `hit()`, `shake()`, `boiler()`, `treated` in server/sebi.ts, `sprayed()` in server/room.ts, `chain`, `unlock()` in server/items.ts; models: tools/items/build.py. Tests: tests/m054-finds.test.ts. b4803d4.
- Step 6 (lines of bank v3): DONE. Pools and `FOURTEEN` in server/sebi.ts. Tests: tests/m054-lines.test.ts. 7705e66.
- Step 7 (checks): DONE. Sims: logs/m054/sims2.txt, sim-sebi2.txt. Real pages: `logs/m054/run.sh NAME look|look3|wool PORT SECONDS`. Found there: bff6f62. Opus review fixes: d29267b.
- For M-055: `hit()` in server/sebi.ts works in the horror act while he holds somebody by the ear; G1 to G4 are recorded and not said yet. Nothing to resume.
- Code: shared/level/picked.ts (what USE does with the picked item), server/hints.ts, `itemHints` in shared/strings.ro.ts, `takeHint()` in server/room.ts, event `hint`. Tests: tests/m054-hints.test.ts.
- Barricade: `placeId()`, `shutBy()` in shared/level/items.ts; `boarded()`, `unboard()`, `fiddle()`, `unjam()` in server/items.ts; `shut()`, `shutOn()` in server/room.ts; `cut()`, `imprisoned()`, `freed()`, `banging()` and the state `Locked` in server/sebi.ts; `shut`, `bang` in the snapshot. Tests: tests/m054-barricade.test.ts.

# Run (unattended night run, 2026-12-22): M-057 Sebi's possessed voice, new style · DONE
Card: vault Handoff/Task 57 - Sebi's possessed voice, new style.md. Base commit 88ab8a2. Not pushed. Report: vault Codex/Reports/M-057 - report.md. Choices: docs/DECISIONS.md, M-057.
- Steps 1 to 3 (files, lengths, moments; one commit, they only work together): 15a5fcb. Opus review fixes: cc45af5.
- Code: LINE_SECONDS, HORROR_SECONDS, `isPossessed()`, `lineSeconds(id, horror)` in shared/voice-lines.ts; `say.horror` in the snapshot = the take every page plays; TALK.horrorQueueTicks; `taped()` and `queued.line` in server/sebi.ts; `begin(wait)` in server/lecture.ts. Tests: tests/m057-voice.test.ts.
- For M-054 and M-055: the 27 new lines (bank v3) have files, subtitles and lengths; only W01 is said so far. S1 to S3 have no mouth cues and no possessed take. M-055, when the midnight lecture goes: `begin(wait)` goes too.
- Scripts and raw logs: logs/m057/ (sims.sh NAME: 20 rounds with 4 bots, lines per act, 15 s; real.ts: a TV and a phone, recorded sound, mouth). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-053 Sebi searches the floors · DONE (the optional step 3 is left out)
Card: vault Handoff/Task 53 - Sebi searches the floors.md. Base commit 54bfab5. Not pushed. Report: vault Codex/Reports/M-053 - report.md. Choices: docs/DECISIONS.md, M-053.
- Steps 1 and 2 (the visit, fair on every floor; one commit, they are one state machine): 4c4e51e. Bots and first visits by floor: dbd6de2. Louder steps: c39a609. Opus review fixes: 5c1e5a4.
- Code: SWEEP in shared/constants.ts; `patrol()`, `enter()`, `nextRoom()`, `sweeping()`, `leaveFloor()`, `goDown()`, `about` in server/sebi.ts; `search()`, `hers` in server/room.ts; `sweep` and `steps` in the snapshot; `stairStep` in shared/sound.ts. Tests: tests/m053-sweep.test.ts.
- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 3 (the chase down): built, failed two rounds of sims, not in the repo. It is kept as logs/m053/chase-down.patch (git-ignored, this Mac only).
- For M-033: `sebiNear()` is gone from server/room.ts; the director's `hunting` is true from the warning until his steps are gone.
- Scripts and raw logs: logs/m053/ (fast.sh NAME: 20 rounds for 1 to 4 players in about 15 s; run.sh NAME real PORT SECONDS with FLOORS=1|2|3 or N=1: real pages; walks.ts: ways to the hiding places). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-051 new floor puzzles and floor 23 · PARTLY DONE (all built, two balance targets missed)
Card: vault Handoff/Task 51 - New floor puzzles and floor 23.md. Base commit 51dd7b3. Not pushed. Report: vault Codex/Reports/M-051 - report.md. Choices: docs/DECISIONS.md, M-051.
- Step 1 (no secrets, a ghost's help per floor): DONE, 1f33022.
- Step 2 (floor 1, the rainbow floor): DONE. `Rainbow` in server/puzzles.ts, RAINBOW in shared/constants.ts, shared/rainbow.ts and shared/rainbow-floor.ts (the look), shared/announce.ts (the big line on every screen).
- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 3 (floor 3, cockroaches and rats): DONE. `Lock` in server/puzzles.ts, ROACHES and RATS in shared/constants.ts, shared/level/digits.ts (where, who lights it), shared/roaches.ts (the look, the torches).
- Steps 4 and 5 (Sebi takes the thermostat, the hiding places, floor 23, one commit): DONE. `snatch()`, `taking()`, `searched()`, `slamTop()`, `breaks()`, `last()` in server/room.ts, `snatch()` in server/sebi.ts, SNATCH, SEARCH, LAST in shared/constants.ts, shared/level/hideouts.ts and shared/hideouts.ts (the three places), ANOMALIES in shared/level/stairs.ts and shared/wrong.ts (the wrong things). The round's clock gets 5 min for the climb (was 3).
- Step 6 (the opening messages, the small line that stays): DONE. `hello` in shared/strings.ro.ts, `playing()` and `announce()` in shared/announce.ts, `stay` in client/play.ts.
- Step 7 (bots, balance, real pages): DONE. Real run: logs/m051/real.ts (N=2 or 1), perf: logs/m051/perf.ts, sims: logs/m051/final1..4.txt against logs/m051/base/. Opus review fixes: 87ad0e8 (`outside()`, `bringIn()` in server/room.ts). Left open: a 4-player round is 3.2 min longer than before (limit 2), floors 1 and 3 take the bots 54 and 34 s (target 60 to 90). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-052 Adiță in the lift before floor 23 · DONE
Card: vault Handoff/Task 52 - Adita in the lift before floor 23.md. Base commit 99deacc. Not pushed. Report: vault Codex/Reports/M-052 - report.md.
- Steps 1 and 7 (old scare out, new pack): e97067e. Steps 2 to 5 (lift, server, screens, fallbacks) with the tests: 12e352d. Light on the TV: a26bfcc. Bots, docs: b8d1490. Opus review fixes: 2e07e91. Choices: docs/DECISIONS.md, M-052.
- Code: shared/adita/story.ts (LIFT = the timetable in seconds from the press; doors, light, thuds, shake, cameras as pure functions), show.ts (what each screen does), sound.ts (LIFT_MIX), model.ts (`scene()`), the lift in shared/stairwell.ts, `press()`, `lifting()`, `makeWay()` and `openTop()` in server/room.ts, `shot` in host/monitor.ts. Tests: tests/m052-lift.test.ts.
- For M-051: `openTop()` is the one place that opens the door of 23, once per climb. For M-033 B: the comment at the top of server/scares.ts (places, `held`).
- New pack: `LIFT=<folder of Adita-M052> node tools/adita/pack.mjs`.
- Scripts and raw logs: logs/m052/ (run.sh NAME SCRIPT PORT SECONDS: look.ts stills with CALM, Q, BLOCK, BLOCKON, TIMES; round.ts with N=4|1 and SLOW: the hit's spread and long frames; none.ts; audio.ts loudness). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-050 decor of the stair floors · DONE
Card: vault Handoff/Task 50 - Decor of the stair floors.md. Base commit db020fb. Not pushed. Report: vault Codex/Reports/M-050 - report.md.
- Steps 1 to 3 (floors 1, 2, 3; one commit, they are one table over the same code): 6840bc8. Step 4 (rats, cockroaches): 274bb60. Step 5 (sofa, padlock, portrait, white strip): bedaa23, which failed `npm run check`; fixed in 4e87e75. Pictures freed at home: 4695b37. Opus review fixes: 80f71d5. Choices: docs/DECISIONS.md, M-050.
- Code: shared/decor/ (decor.ts what the stairwell uses, floors.ts the three floors as data, dresser.ts the hands, surface.ts geometry on baked surfaces, shapes.ts small things, sofa and padlock, pictures.ts, critters.ts, walks.ts), coat() and surfaces() in shared/level/model.ts, SOFA and VISITORS in shared/level/stairs.ts, stairPoints.arriveTop, seatVisitors() in server/navigation.ts (was seatGranny()). Tests: tests/m050-decor.test.ts.
- After a new bake or layout: `node --disable-warning=ExperimentalWarning tools/decor/walks.ts` (11 s) lays the rats' and cockroaches' paths again into shared/decor/walks-data.ts.
- For M-051: rat(), roach() and createHerd() in shared/decor/critters.ts (clear, set, show). For M-052: SOFA in shared/level/stairs.ts; it is solid while its id is in `closed`.
- Packed geometry holds 16-bit fractions: use loose() (surface.ts) before moving a copy of it.
- Scripts and raw logs: logs/m050/ (run.sh NAME SCRIPT PORT: look.ts with FLOOR, LIGHT, ONLY; top.ts; trip.ts with COUNT=1; perf.ts with WHO; lost.ts). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-049 Bunica turns at the adverts · DONE
Card: vault Handoff/Task 49 - Bunica turns at the adverts.md. Base commit cb9680d. Not pushed. Report: vault Codex/Reports/M-049 - report.md.
- Step 3 and 4, the rules on the server (with the packed assets): 2aefd3b. Steps 1 and 2, model, chair, TV, films: 9f7b421. Sound: the commit after it. Bots: the one after that. Torches in the blink: d084a07. Opus review fixes, decisions: c23c32d. Choices: docs/DECISIONS.md, M-049.
- Code: server/granny.ts (her evening as a state machine; `Parlour` = what she may do to the flat, built in server/room.ts with putOut, shutOut, bolted), GRANNY_TIMES and GRANNY_FILMS in shared/constants.ts, GRANNY in shared/level/stairs.ts, shared/granny/ (act.ts pure: clip, lamp, torch, film second; light.ts and host/gpu/granny.ts the light in her materials; model.ts; parlour.ts; sound.ts), useGranny() and the queue in warm() in shared/world.ts. Assets: tools/granny/pack.mjs. Tests: tests/m049-granny.test.ts.
- The secret of floor 2, "Reclame! Nu mișcați" and the block figure of M-042 are gone. M-051 adds the opening message and the goal line. M-033 finds her model in shared/granny/model.ts.
- A new video screen needs `DECODE_VIDEO_TEXTURE` in its defines (parlour.ts), or WebGL shows it washed out. shared/tvs.ts still has that fault.
- Scripts and raw logs: logs/m049/ (run.sh NAME SCRIPT PORT: round.ts TV and two phones, look.ts with PART=a|b|c, seat.ts, blink.ts, hear.ts with WHO=tv, film.ts, compile.ts, perf.ts alone; sims.sh NAME DIR). Never leave a copy of the repo's tests under logs/: `npm run check` runs them. Nothing to resume.

# Run (unattended night run, 2026-12-22): M-048 doors swing on their hinges · DONE
Card: vault Handoff/Task 48 - Doors swing on their hinges.md. Base commit 4c36374. Not pushed. Report: vault Codex/Reports/M-048 - report.md.
- The lead's patch and the first fixes: bcc9e38. Opus review fixes (nobody stuck in or behind a leaf): the commit after it. Choices: docs/DECISIONS.md, M-048.
- Code: shared/level/swing.ts (hinge, side, angle, `tuck`, `short`), shared/doors.ts (the swing on both screens), leafBox() and stepAside() in shared/level/motion.ts, NO_DOORS (ghosts), swing(), inTheWay() and slamDoor() in server/room.ts, ahead() in server/sebi.ts, STUCK_MS in client/prediction.ts, BATH in shared/stairwell.ts. Tests: tests/m048-doors.test.ts.
- `room.slamDoor(id)` is for Bunica (M-033): nothing calls it yet.
- Scripts and raw logs: logs/m048/ (stuck.ts: every start position in a leaf's way, 1 s; ab.ts stutter and stills, c.ts leaf against scene, e.ts and e3.ts phone feel, f.ts red door). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-047 the phone's stick lets go · built, NOT PROVEN until Xer's test on a real iPhone
Card: vault Handoff/Task 47 - Phone stick lets go.md. Base commit de9a04f, one commit. Not pushed. Report: vault Codex/Reports/M-047 - report.md.
- Code: client/hold.ts (createHolds: the stick, #look, USE and the breath circle in client/play.ts), `lost` in shared/metrics.ts ("Atingeri pierdute" on a phone with ?fps=1). Tests: tests/m047-hold.test.ts. Choices: docs/DECISIONS.md, M-047.
- Scripts and raw logs: logs/m047/ (touch.ts: real multi-touch in Chrome, pointer events withheld on demand). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-040 realistic look, PART B · PARTLY DONE (a few B2 and B3 details left out)
Card: vault Handoff/Task 40 - Realistic look, normal game.md. Base commit d058efb. Not pushed. Report: vault Codex/Reports/M-040 - report.md.
- B1 and B2 (reflections, doors, people): d4cc043. B1 floors (stairwell pictures): 0dc9d23. B3 and B5 (TV): 9499507. B4 (phones): 0a2834c. Possessed Sebi fix: 4715075. Opus review fixes: 7f32623. Choices: docs/DECISIONS.md, M-040 part B.
- Code: shared/characters/ (light.ts and light-data.ts = Cycles' light at 165 spots and both sides of the doors, person.ts = the one material setup, WebGL), host/gpu/person.ts (the same on WebGPU), probeGain and LAMP in host/gpu/kit.ts, `others` in host/quality.ts (feeds out of focus at half rate), wallSheet() and PICTURE in shared/stairwell.ts, grainTexture() in shared/level/model.ts, DETAIL and GLOSS in look.ts, client/lighter.ts (slow phones), aimProbes() and NEW_SPOT in probes.ts. Tests: tests/m040-*.test.ts.
- A person's WebGPU material reads its own `map` and `color` through nodes: whoever changes a material's picture must check both renderers (the possessed Sebi was lost that way during this run, fixed in 4715075).
- New light data after a new bake or layout: `node tools/light/points.ts > points.json`, then tools/light/bake.py (one minute).
- Scripts: logs/m040b/ (all.sh NAME: every view beside the reference in 70 s; who.sh NAME: people; floors.ts, close.ts, round.out, perf/). Pictures before part B: logs/m040/b0.
- Left out: eye highlights, cloth normal maps, a 2048 shadow map, doors as shadow casters (reasons in DECISIONS). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-040 realistic look, PART A only · DONE
Card: vault Handoff/Task 40 - Realistic look, normal game.md. Base commit b19bd9d. Not pushed. Report: vault Codex/Reports/M-040 - report.md, status PARTLY DONE (part B missing).
- Textures: 75652e4, fixed in 3a0461e. A1 and A2 (references, exposure): a774064. A4 (window view): 17ba3cc. A3 (new bake, Opus review fixes): 808852d. Phone doors: aa9322f. Choices: docs/DECISIONS.md, M-040.
- Code: TONE, fill(), DOOR_LIGHT, setOldLook() in shared/level/look.ts; shared/level/tone.ts (AgX or the old curve, WebGL) and the same mix in host/gpu/wall.ts (WebGPU); ShadedByKey and view() in host/gpu/kit.ts; shared/level/view.ts (window photo); SHEEN, KEY_SHADE, lookFrom() in model.ts; probe state `old` in probes.ts. `?look=old` = the old picture. Tests: tests/m040-look.test.ts.
- Bake: tools/blender/bake.py joins a room into one object (2 to 4 min a room at 512 samples). tools/out is the new bake; the one before it is in logs/m040/backup/. A new export needs a matching bake: never pack one without the other (tools/gltf/uvcmp.mjs compares two exports).
- Scripts: tools/blender/reference.py; logs/m040/ (shoot.ts, shootall.sh OUT here|ROOT, measure.mjs REF A B, ref/ Cycles, before/ old game, final/ now, hitch.ts, fuse.ts, shadow.ts, perf/). For a "before" run, make a git worktree of 3a0461e and pass it as ROOT.
- Part B followed in its own run (above).

# Run (unattended night run, 2026-12-22): M-041 leftovers and the full round · DONE
Card: vault Handoff/Task 41 - Leftovers and final round.md. Base commit 01fce46. Not pushed. Report: vault Codex/Reports/M-041 - report.md.
- Step 1 (leftovers): 6aaace5. Step 2 (full rounds): no blocker found, no code changed. Step 3 (README, HOW-TO): the commit after it. Choices: docs/DECISIONS.md, M-041.
- Code: occupants() and closedEye() in host/overlay.ts, SMILEYS and `pictures` in shared/redroom.ts (files in shared/redroom/), the phone's vote strip in client/style.css, `calm` in shared/howto.ts and setCalm() in client/help.ts. Tests: tests/m041-leftovers.test.ts.
- Scripts and raw logs: logs/m041/ (round/round.ts: a whole won round with bots, 15 min, SEED=n; lose.ts PART=ghosts|back; solo.ts; two.ts: three rounds on one TV page; perf.ts; look.ts, room.ts, red.sh: stills). Run nothing beside round.ts or perf.ts. Nothing to resume.

# Run (unattended night run, 2026-12-22): M-046 evening safety fixes · DONE
Card: vault Handoff/Task 46 - Evening safety fixes.md. Base commit 58c9666. Not pushed. Report: vault Codex/Reports/M-046 - report.md.
- Step 1 (lecture answers): 34f7da2. Step 2 (phones that lock): 1829ef3. Step 3 (pause): 4c74794. Step 4 (errors): 389f111. Step 5 (ghosts know the stair secrets): 2e6d6cc. Opus review fixes, decisions, README: ccc09ba. Choices: docs/DECISIONS.md, M-046.
- Code: client/awake.ts (screen on), shared/pause.ts (the pages' round clock: use roundNow/roundTimeout for anything a pause must hold), host/pause.ts (panel), `pausing` in server/bind.ts, server/errors.ts, ghostLine in shared/highlight.ts, LOADING_MS beside RESERVE_MS. Tests: tests/m046-evening.test.ts, late.test.ts.
- Not proven until a real iPhone was tried: the screen staying on and the sound after a lock.
- Scripts and raw logs: logs/m046/ (PART=A|B|C|D run.sh NAME round PORT: loading, lecture and pause, act 3 and the dark, ghosts; about a minute each). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-045 the scene after the credits · DONE
Card: vault Handoff/Task 45 - Post-credits scene with Adita.md. Base commit 92a5f1c. Not pushed. Report: vault Codex/Reports/M-045 - report.md.
- Step 1 (everybody leaves): c5842ed. Steps 2 to 5 (Adiță, scare, "The End", skips, switches): 049e34b. Opus review fixes, decisions, README: eb31405. Sebi clear of the table, checkpoint: the commit after it. Choices: docs/DECISIONS.md, M-045.
- Code: host/win/leave.ts (who leaves when, which way), after.ts (the picture from the cut on), wake.ts (his model, two looks), wake/ (clip, sounds, data.ts; made by tools/adita/post.mjs), AFTER in timeline.ts, wakeUp() in score.ts, silence() in shared/sound.ts, Room.scaredAfter(), Snapshot.noScares. Tests: tests/m045-post.test.ts.
- `canvas.dataset.after` on #feeds: loading, ready or none (then the credits end as M-037's).
- Scripts and raw logs: logs/m045/ (look.ts held shots beside the preview, flow.ts one win in real time with the speakers recorded, loud.mjs loudness of such a run, five.ts memory, way.ts walks). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-044 Sebi's notebook pages · DONE
Card: vault Handoff/Task 44 - Story notebook pages.md. Base commit 877f0da. Not pushed. Report: vault Codex/Reports/M-044 - report.md.
- Step 1 (rules): 1ab41a9. Step 2 (reading): 9c108e6, whose check failed (three tests), fixed in ce2d8bb. Step 3 (recap, "?" menu, bots): 80da22f. Opus review fixes, decisions, README: 3ce2c7a. Choices: docs/DECISIONS.md, M-044.
- Code: server/notebook.ts (order and memory), Items.hide/takePage, Room.takePage/reading/fold/pageView/pagesView, private events `page` and `pages`, client/page.ts and page.css, the pages tab in client/help.ts, scrap() in host/overlay.ts, NOTEBOOK in shared/constants.ts, tests/m044-notebook.test.ts.
- Scripts and raw logs: logs/m044/ (run.sh NAME SCRIPT PORT; round.ts: TV and two phones through all six pages in 67 s, Sebi's tick stubbed; look.ts stills; geo.ts; perf.ts; fix.ts: item and page on one spot, vote over the page; items.ts; final.sh, sims.sh and sims4*.sh beside base/ = 877f0da). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-042 a puzzle on each stairwell floor · DONE
Card: vault Handoff/Task 42 - Stairwell floor puzzles.md. Base commit c43c983. Not pushed. Report: vault Codex/Reports/M-042 - report.md.
- Steps 1 and 2 (private `secret` event, mistake rule, toys): f07308c. Step 3 (Bunica): 69dd657. Step 4 (padlock, keypad): a7b2d33. Step 5 (bots, tuning): 0126275. Opus review fixes, decisions, README: 1632010. Choices: docs/DECISIONS.md, M-042.
- Code: server/puzzles.ts (one floor's puzzle), Room.confide/slip/unlock/secretView, shared/puzzles.ts (what it looks like), client/keypad.ts, PUZZLE in shared/constants.ts, tests/m042-puzzles.test.ts.
- Scripts and raw logs: logs/m042/ (sims.sh NAME: 20 rounds for 1-4 players beside the base in 15 s, round.ts: TV and two phones through the floors, WHO=alex for the carrier's reload, look.ts stills with FLOOR=n, perf.ts). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-043 the red room changes every round · DONE
Card: vault Handoff/Task 43 - Red room changes every round.md. Base commit 97d772d. Not pushed. Report: vault Codex/Reports/M-043 - report.md.
- Step 1 (draw, rules, sims, tests): 5fdf796. Step 2 (the ten looks): b749873. Step 3 (checks, Opus review fixes, decisions): the commit after it. Choices: docs/DECISIONS.md, M-043.
- Code: shared/level/red.ts (pool, drawClues), RedState.drawn, shared/redroom.ts (looks: real and wrong meshes per id; carve() cuts an object out of the copy's merged meshes). Tests: m024-reddoor, m043-redlook.
- Scripts and raw logs: logs/m043/ (look.ts stills with DRAWN=<ids>, pair.sh normal beside wrong, pass.ts two rounds in a row, compile.ts, perf.ts, sim*.out). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-039 Adiță on the stairs and the mega jumpscare · DONE
Card: vault Handoff/Task 39 - Adita on the stairs and the mega jumpscare.md. Base commit ad3dc1c. Not pushed. Report: vault Codex/Reports/M-039 - report.md.
- Step 1 (pack, model, face stage): f559d75. Steps 2 to 5 (landings, scare, endings, switches): 6ec1f71. Then the tuning and the fixes after the picture and Opus reviews. Choices: docs/DECISIONS.md, M-039.
- Code: shared/adita/ (story = timetable, model, sound, show = one screen's scare), server/adita.ts (lines, endings), server/scares.ts (the hook for M-033), Room.scare(), world.useAdita(). Packer: tools/adita/pack.mjs (reads the SSD).
- A screen without his files plays the climb as before; if no screen has him there is no hold. `.adita-cover` has `dataset.hit`, the time of its last hit.
- Scripts and raw logs: logs/m039/ (part.sh PART PORT TAG: round.ts with A B C D solo missing drop calm sound fix; land.ts and side.ts stills; face.ts the hit's frames; audio.ts loudness; perf.ts). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-038 the players' 3D models in the round · DONE
Card: vault Handoff/Task 38 - Player 3D models in game.md. Base commit b7a6170. Not pushed. Report: vault Codex/Reports/M-038 - report.md.
- Step 1: 39423fd. Steps 2 and 3: 2ce1be3. Step 4: d6819e1. Step 5 (rounds, perf, Opus and image reviews, fixes): bfd247c. Choices: docs/DECISIONS.md, M-038.
- Code: shared/players/ (models, moves, rig, actor), shared/sebi/body.ts (shared with Sebi), world.usePlayers(), createPeopleOutline in client/outline.ts. Packer: tools/players/pack.mjs.
- A missing file leaves that player the capsule. Dev only: `__players` on the page shows each rig's state.
- Scripts and raw logs: logs/m038/ (lib.ts stages any pose through the snapshot, look1-6.ts, late.ts slow downloads, perf.sh, round/round.ts the full round, BLOCK=<regex> removes files).
- Known: the TV page still grows by about 250-300 MB per round (older than M-037). Nothing to resume.

# Run (unattended night run, 2026-12-22): M-037 3D win cutscene and credits · DONE
Card: vault Handoff/Task 37 - 3D win cutscene and credits.md. Base commit 0865fa0. Not pushed. Report: vault Codex/Reports/M-037 - report.md.
- Steps 1-6, tests, perf pass, Opus review and its fixes: DONE. Choices: docs/DECISIONS.md, M-037. Code: host/win/, monitor.film(), world.strike(), rig.puppet().
- Fallbacks: scene → video at the same second → drawn film. `canvas.dataset.cast` on #feeds says when the scene can play.
- Models: tools/players/pack.mjs → shared/players/tv, table in shared/players/models.ts.
- Scripts and raw logs: logs/m037/ (scene.ts held shots against the reference, flow.ts one win in real time, break.ts breaks the scene mid-film,
  perf.ts, shots26.ts, five.ts memory, phone.ts). To compare with an old commit: a git worktree inside logs/, then ROOT=<it>.
- Known, older than this card: the TV page grows by about 250-300 MB per round, and WebGPU freezes for 3.5 s and 7 s at the start of a round. Nothing to resume.

# Run (unattended night run, 2026-12-22): M-034 solo second chance · DONE
Card: vault Handoff/Task 34 - Solo second chance.md. Base commit 8023187. Not pushed. Report: vault Codex/Reports/M-034 - report.md.
- Code, tests, README, decisions: one commit ("M-034: solo second chance ..."). Tests: tests/m034-solo.test.ts. Choices: docs/DECISIONS.md, M-034.
- Solo sims 18/20 (M-032: 6/20; target 12-17): reported, not tuned, as the card says. Real-stack solo round lost twice: all checks passed.
- Scripts and raw logs: logs/m034/ (solo.ts the browser round, sim2-*.txt the sims). `FROM=<n>` on scripts/sim-run.ts splits a series over processes.
Nothing to resume.

# Run (approved by Xer 2026-12-22): M-036 evening fixes + full round on the new UI · DONE
Card: vault Handoff/Task 36 - Evening fixes and full round on the new UI.md. Base commit 2f71bc8. Not pushed. Report: vault Codex/Reports/M-036 - report.md.
- Steps 1-3: 647cc8f, a2bdb90, 391c659. Xer's additions: 0e043c6 (sofa cushions), fc2e6dd (act 3 objective on phones). Choices: docs/DECISIONS.md, M-036.
- Scripts and raw logs: logs/m036/ (tour.ts every screen, round/round.ts the 4-phone round, flicker/run2.ts, cush.ts, quest.ts, cushions.mjs patches the packed GLB).
- logs/m036/out-apartment-before-cushions.glb (433 MB) is the old tools/out/apartment.glb; safe to delete once the cushions are accepted. Nothing to resume.

# Run (asked by Xer 2026-12-22): M-035 follow-up, the TV's horror wall in glass · DONE
Replaces "the TV wall stays" below. host/overlay.ts: act 3 labels, chips and centre panel in dark red glass (the paper is gone); 8 px rows
in the centre panel in every act. New art: shared/brand/centre-horror.jpg, logo-da-caldura-blood.webp. The TV's vote card
and "Niveluri" button in act 3 are red glass too (host/style.css). The midnight lecture is untouched. Scripts and shots: logs/m035/tvglass/ (fit.ts measures every line of the panel).
Report: vault Codex/Reports/M-035 - report.md, last section. Nothing to resume.

# Run (asked by Xer 2026-12-22): M-035 menus, tutorial, glass HUD · DONE
Card: vault Handoff/Task 35 - Menus, tutorial and glass HUD.md. Base commit 4d2c4dc. No push. Raw logs, scripts: logs/m035/.
Reference (read only): /Volumes/Xer/Millenials/Ress/Art/UI/Redesign-M035/. The TV's horror wall (.monitor.horror) and the midnight
lecture stay as they are, except the dimmed strip and name pill on the wall. Nunito approved by Xer (shared/brand/fonts).
- Step 1 (tokens, avatars, font): DONE.
- Extra from Xer: the gaming room's name is "Camera lui Marică": DONE (no voice line says "gaming"; vault lines for the lead in Codex/Notes, at the end).
- Step 2 (intro, mode select, lobby, menus): DONE 7977f0e. Step 3 (tutorial): DONE cbdb639. Step 4 (glass HUD: client/glass.css, client/blur.ts, TV centre and vote): DONE.
- Shots: logs/m035/shots.ts (scenes), sheet.ts (contact sheets), fps.ts.
- Steps 5-6 on the TV (strips, name pills, dimmed in act 3): DONE f2756ff. Changed by Xer 2026-12-22 02:08: the phone's
  pill says only the room, on the player's colour; the phone HUD in act 3 is dark red glass (TV wall and midnight lecture stay): DONE.
- Perf pass, Opus review and its fixes: DONE. Report: Codex/Reports/M-035 - report.md. Nothing to resume; waits for Xer (iPhone check).
- STATUS: ALL_DONE (M-035)

# Run (asked by Xer 2026-12-22): M-009 step 0 and part A only · DONE
Card: vault Handoff/Task 09 - Playtest pass.md. Base commit 851d1d1. Raw logs: logs/m009/.
- Step 0 6a9f663 · blocker fix b977ad7 (stale lecture sheet after a lock) · README and guide 7d4093c.
- 4-phone round won (13.7 min) and lost, party accidents, fps: see vault Codex/Reports/M-009 - report.md.
Nothing to resume. Parts B-D are Xer's. M-034 (solo second chance) is not built.

# Run (asked by Xer 2026-12-21): M-032 "Scara blocului", the stairwell loop, and M-032b · FINISHED (M-032 PARTLY DONE)
Card: vault Handoff/Task 32 - Stairwell loop.md. Main session writes the code; one Opus review of the full diff at the end.
Base commit 248c3fb. Raw logs: logs/m032/. Design choices: docs/DECISIONS.md, M-032.
- Rules of steps 1, 3, 4, 5, 6 (server, shared, tests/m032-stairs.test.ts): DONE, npm run check passes. Nothing drawn yet.
- Landing, stairwell camera, front door leaf, floor looks, anomalies, phone + TV text: DONE (shared/stairwell.ts,
  host/floorsign.ts); shots looked at: logs/m032/look/*.jpg (script stairs.ts).
- Real-stack round with 2 phones: WON, every scripted check passed (logs/m032/round/). Fps (phone page, CPU 4x, on battery):
  landing 240, floor 3 173, act 3 at home 111.
- Bot sims: 2 series run (49bd535, logs/m032/sims/): 1p 6/20, 2p 15/20, 3p 19/20, 4p 16/20; sim-sebi 20/20. Solo is under
  M-030's 11/20 in both series: reported and left (token budget), a question for Xer.
- M-032b (sounds, clips, montage, English buttons): DONE (a4ad775), shots logs/m032/look/clip-*.jpg.
- Opus review of 248c3fb..a2416d6: DONE, 10 findings, all fixed (41a5aad).
- Report: vault Codex/Reports/M-032 - report.md; Codex/PROGRESS.md updated. PARTLY DONE only for the solo win rate.
Nothing to resume. Waiting for Xer's review; do not start another card.

# Run (asked by Xer 2026-12-20): M-030 playtest-1 fixes → M-031 Sebi 3D model · DONE

STATUS: DONE. Nothing to resume. M-030 committed (last d09c96a), M-031 committed (3 commits, see git log),
reports in the vault: Codex/Reports/M-030 - report.md and Codex/Reports/M-031.md; Codex/PROGRESS.md updated.
Waiting for Xer's review; do not start another card.

## M-157: no thigh skin through Sebi's shorts (2026-12-27): DONE, in local main (27 Dec) with Xer's yes
Branch card/m-157 from main c948f5a4. shared/sebi/thighs.ts, one call in shared/sebi/rig.ts, tests/m157-thighs.test.ts. Details: docs/DECISIONS.md, M-157.

## Working notes from the run (history, not a to-do)

Lead: Claude Code, Opus 5.5 · high. Keep `public/levels/apartment-layout.json` (Xer's F2 layout, 776a144) intact.
Reports: vault `Codex/Reports/M-030 - report.md`, then `M-031 - report.md`. On "continue": resume at the first step
below that is not DONE; never redo a DONE step.

## M-030 · Playtest 1 fixes
- Step 1 DONE (7bfc387): PACE [90,125,140,160]; sims logs/m030/step1/final-*.txt, tune*.txt; reviewer fixes in
  (solo 90, DECISIONS entry). Solo 10/20 (lecture ghosts), 2–4 players in range.
- Steps 2–6 DONE in one commit (they share client/play.ts): hold, thermostat label, menu (client/help.ts, Room.quit),
  drop button, first-round hints + TV pace line. Two reviewers, all findings fixed. Tester runs on that commit in a
  worktree (logs/m030/tester-26/); fix its findings in a follow-up commit.
- Steps 2–6 tester (logs/m030/tester-26/): all PASS; fixes committed fca448f (leave buttons, Esc sheet).
- Step 7 DONE (commit after this line's commit: 'M-030: step 7'); shots logs/m030/step7/sheet-1/2.png; reviewer 1–4 fixed.
  Shot script: logs/m030/look/furniture.ts (OUT, PREFIX, PORT_SHIFT, ONLY env); sheet.ts makes contact sheets.
- Steps 8–9 IN PROGRESS (uncommitted: apartment.ts colliders, items.ts shoeCabinet2, tools/layout/apartment.json,
  bake.py apply_layout + AO, model.ts bakedIn + 'hall' mirror, world.ts mirror facing, hall/kitchen build.py).
  Full v3 bake running (started 23:46, slow under load) → logs/m030/step9/bake.log → tools/out/. When it ends:
  "before" shots of every room from the OLD pack first (git stash nothing: shoot with HEAD's shared/apartment, e.g.
  a worktree), then `node tools/gltf/pack.mjs` → shared/apartment/, "after" shots, mirror reflecting a player,
  the two new pieces, reviewer, commit "M-030: steps 8-9".
- Steps 10–11 DONE (d7704c9, one commit: shared play.ts/main.ts). Reviewers (2 passes) + tester-11 findings fixed.
  Shots logs/m030/step10/, step11/, tester-11/. Tests m030-flow, m030-flow-rules, m030-hint-words.
- Done-when runs: real-stack solo WON 9.2 min 3★ (logs/m030/round1), 2p WON 10.8 min 3★ (round2) (seed 7, FLOW=1,
  layout). Sims with layout: 1p 11/20 · 2p 17/20 · 3p 19/20 · 4p 18/20; sim-sebi (now with layout) 20/20.
  Uncommitted: scripts/sim-sebi.ts loads the layout (commit with 8–9).
- Steps 8–9 (02:30): first bake (bake.log) was WRONG: tools/layout/apartment.json had been re-exported in game
  (widened) numbers → shell double-widened. Fixed (export.ts unwiden, lib.unwiden, hall mirror u(), bake.py stamps
  riders + unwiden, model.ts stamped shift + mirror regex, world.ts mirror facing/target size, test m030-widen).
  RE-BAKE DONE 04:09 (bake2.log, all 8 rooms), packed (pack2.log), after-shots taken and looked at (cmp-*.png,
  after-pieces.png, after-cab2.png, after-rest.png): all good. Review patch logs/m030/step9/review.patch → reviewer
  done (2 important: mirror target → screen shape FIXED; cube shelf across band → no visible diff, logged; stamp test added). M-030 COMMITTED d09c96a; report + PROGRESS written. M-031: perf GO created (perf agent measuring → logs/m031/perf/); then M-031 commits + report. M-030-only world.ts = scratchpad world-m030.ts (rebuild: HEAD + mirror open()/walls + target size).
  Was, when done: node tools/gltf/pack.mjs; rooms.ts PREFIX=after-, mirror.ts PREFIX=after-,
  furniture.ts ONLY=shoeCabinet2 PREFIX=after-; compare with before-*; reviewer; commit (world.ts: M-030 hunks only —
  mirror facing/target in world.ts are M-030; see logs/m031/m030-world.patch + new hunks); report; then GO for perf.
- Steps 8–9 still IN PROGRESS: "before" shots taken (logs/m030/step9/shots/before-*.png, look/rooms.ts). Bake slow
  (living 30 min under load; kitchen running at 00:42). After bake: pack, after-shots (same script PREFIX=after-),
  mirror + player shot, the two pieces, reviewer, commit, then the report.

## M-031 · Sebi 3D model · IN PROGRESS (built while the M-030 bake runs; commit only after M-030 is committed + reported)
- Uncommitted, NEW files: tools/sebi/pack.mjs → shared/sebi/{tv,phone}/sebi.glb + possessed-*.ktx2 (face UASTC, rest
  ETC1S) + shared/sebi/lipsync-{normal,horror}.json; shared/sebi/{rig,talk,actor}.ts; tests/m031-sebi.test.ts.
- Uncommitted EDITS that are M-031's (not M-030's): shared/world.ts (useSebi, sebi getter, thermostat in his hands,
  prepare uploads possessed maps; M-030's own world.ts hunk is saved as logs/m031/m030-world.patch: for the M-030
  steps 8–9 commit use `git apply --cached logs/m031/m030-world.patch` instead of `git add shared/world.ts`),
  shared/level/loading.ts (await useSebi before prepare), shared/voice.ts (onStart), host/monitor.ts (heard),
  host/main.ts + client/main.ts (prefetchSebi, voice onStart), client/play.ts (voice onStart).
- Checked (logs/m031/look/*.ts scripts, PORT_SHIFT=300): idle/walk/run/sprint; foot slide ≤0.1 m/s at 1.4/1.7/2.6/3.25
  (gait.ts); lecture mouth = Rhubarb cue (talk.ts), mouth timed from the page's sound; possessed + horror lipsync;
  carry on TV (hands), ear walk (arm back to the held player), ceiling zoom (upside down, faces lens), far end of the
  living room on the wall reads (no rim light needed so far); capsule fallback when sebi.glb fails (fallback.ts).
- Since: diff reviewer (logs/m031/review, 12 findings) all fixed: bones restored before the mixer (chest drift),
  keylight recast + noCast, possessed maps copy the glTF sampler, KTX2 loader disposed after load, skeleton/maps
  disposed, disposed-world guard, 10 s Sebi wait in loading.ts, gait hysteresis (2.15/3.0 ±.15), say() timing.
  Image-reviewer round 1 fixes: contact-shadow disc, camera-wall lift .16, posture, ceiling nod. Red room, recap
  still (recap-recap.png, real round) DONE. DECISIONS updated. npm run check passes.
- Image reviewer round 2 (logs/m031/review/images-2.md) fixed: ceiling face white = WebGPU kept the head's old
  emissive texture after a slot swap (head emissiveMap now fixed on the glow map; TV glow ×12); washed out under
  lamps = key light near his head (world.ts `near` dimming, keylight.lampAt); disc tinted by fog (fog:false).
  Ceiling scene now uses the real flip (scenes.ts). Sim-sebi 20/20 (logs/m031/sim/sim-sebi-2.txt). Check passes.
- Perf agent RUNNING in background, waiting for logs/m031/perf/GO (brief logs/m031/perf/brief.md): create GO only
  after the bake is done AND `node tools/gltf/pack.mjs` + the M-030 after-shots are finished.
- TODO: M-030 steps 8–9 (see above) → commit → M-030 report; then GO for perf; then M-031 commits (small: pack+assets,
  rig/talk/actor+tests, world/loading/voice wiring), report Codex/Reports/M-031.md with images, PROGRESS.md
  (vault Codex/PROGRESS.md + repo Codex/PROGRESS.md).
---

# Fun-pass run (unattended): M-026 → M-027 → M-028 → M-029 · ALL DONE (nothing to resume)

Prompt: Opus 5.5 lead, subagents Opus 5.5 · medium (tester TV + 2 phones + 1 laptop, reviewer per commit, Sebi sims).
Reports go to vault `Codex/Reports/M-02x - report.md`; at the end append `STATUS: ALL_DONE` to Codex/PROGRESS.md (vault and
repo copy). Briefs: `logs/m026/tester-brief.md`, `logs/m026/reviewer-brief.md`; screenshot harness `logs/m026/look/`.

## M-026 · Core loop v3 · DONE
- Steps 1+2 DONE (commit 27f1f95): radiators + thermostat master switch; voice files/durations/subtitles for the 41 v2
  lines copied (wired in step 8). Tester-12 all PASS (valve 2.50 s, 600/1800 ticks a degree with 3/1 open, alert→off
  0.9–2.3 s, untape 6.0 s); reviewer 3 findings fixed. Sim-sebi 20/20.
- Step 3 DONE (commit 0222d39): radiator lure (seen fresh / noticed after 45 s), closes in 2 s, rest 12 s, R5,R1,R3,R2,R4.
  Tester-3 PASS (line→closed 1.95 s, unseen pulled at 44.95 s, rest 12.0 s, flip closes Andrei's); reviewer fixes in.
  Sim 20/20, 277 opened / 122 closed over 20 rounds. Phones have no subtitles (only the TV caption): unchanged.
- Step 4 DONE (commit 09deb93): Sebi's rhythm calm → signs (flicker + H line + TV banner) → hunt (fast, sight = catch,
  act 3 cameras lose him) → tea (safe, "liber N s"). Sim 20/20 with cycle checks (signs 3.0–7.7 s, hunts 20.4–54.6 s
  without a catch, tea 30.1–42.0 s, 0 tea catches). Reviewer fixes in (tea safe from pranks, Andrei's room huntable in
  acts 1–2). Tester-4 was still running at commit: read `logs/m026/tester-4/` and fix what it found in a follow-up.
- Step 5 (lecture cap) DONE (commit below; reviewer fixes in: no re-catch in his room, carrier drops the thermostat): second catch of an act = 20 s sweater (HABIT.capSweaterTicks), L09, spared 20 s.
  Sim: 0–3 lectures he chose per round (mean 2.3), 0 second lectures, 36 sweaters. Test tests/m026-cap.test.ts.
- Step 6 DONE (chase music, shared/chase.ts + createChase in shared/sound.ts; recorded in Chrome: about -27 dB RMS at
  full level, peak -8.5 dB, 3 s fade; `logs/m026/step6/`). Reviewer fixes in.
- Tester-4 (step 4) all PASS: signs 6.1 s standing still, hunt 21.5 s, tea 34 s, flicker -33% / -51% dips on TV and
  phone (10/40 frames), act 3 TV hides him in a hunt, laptop caught like a phone. Noted: on the phone, Sebi's name tag
  can sit behind the top temperature pill when he is close.
- Step 7 DONE (thermostat moves + tape, acts 2–3; TV names the room only for 2 s). Sim 20/20, 0–4 moves a round, 0 bad.
- Tester-57 (steps 5–7) all PASS: sweater 0.48× speed, L09, 20 s spared; chase gain .349 at 2 m → .089 at 10 m, TV .4×,
  fade 3.0 s; 11 moves valid, untape 6.0 s (touch and E). Weak: the carried thermostat is hard to see on the TV feeds.
- Step 8 DONE (voice kinds talk/news/urgent, pools with escalation, ambience beds; flip + door fixes). Sim 20/20.
- Step 9 DONE (pacing): sim-run bots play radiators with a player's knowledge; HEAT.degreeTicks 150 s, alert speed
  cap ×1.25; kitchen radiator reach 1.9 m; open window beats the radiator under it. 20 rounds: 15 won, flip 7.1 min,
  win 12.3 min, 14 inside 10–14. Sebi sim 20/20.
- Full browser round (tester-full): all 8 items PASS; its 2 bugs fixed (kitchen radiator closed from the hall, lost
  tea line). Report written: Codex/Reports/M-026 - report.md. M-026 DONE.
- NEXT was M-027.

## M-027 · Items, inventory, co-op builds, TV video · DONE (report written)
- Steps 1–5 DONE (commit d140467), step 6 TV video DONE (commit cc6b681; reviewer-2 fixes in: blank map first, play()
  back-off, prepare()). Tester-2 re-check (logs/m027/tester-2/): 0 console errors in 11 runs; shut/full bag/bag/TV PASS;
  stale USE label after unpicking fixed in the M-028 steps 1–2 commit. Visual notes for the report (not fixed): fridge
  inside panel + door photos, balcony box open tray too wide, fuse box behind the temperature pill from a stand, TVs not
  visible on any camera feed, "USE" in English when the bag is full, trap tag reads like a bag count.
- Still to do: Codex/Reports/M-027 - report.md (spawn table from SPAWNS; fps re-measure quietly with logs/m027/look/fps.ts).

## M-028 · Blame vote, stars, recap · DONE (report written)
- Steps 1–2 (vote + group lecture advice) DONE (commit "M-028: steps 1-2"). Reviewer-1 8 findings: 1–5, 7 fixed, 6 is a
  question (stars with no lectures), 8 minor. Sims after the fixes: sebi 20/20; run 17/20 wins, flip 6.7, win 12.1, polls
  8.6/round, stars 1★×12 2★×5. Look shots logs/m028/look/a-*, b-* (laptop card re-shot after the CSS fix).
- Step 3 DONE (commit "M-028: step 3"): stars on the result screen (rules list) and the best on the level card. Reviewer-2
  checked it with step 4 (no step 3 bug; 3 stars with no lectures stays a question for Xer).
- Step 4 DONE (commit "M-028: step 4"): host/recorder.ts + host/recap.ts. Reviewer-2: 1 bug (the last ghost of a lost
  round) fixed + vote id + empty text + whole-frame timing (capture frame 10.10 ms vs mean 10.79 ms; the copy 0.20 ms).
  Look runs logs/m028/look/r-*, r2-*. M-028 tester running in the worktree scratchpad/m028-t (logs/m028/tester/ there).
- Tester: 6/6 PASS; its laptop lock-hint note is fixed in client/style.css (lands with the M-029 commit).

## M-029 · Systemic horror · DONE (b0b5a83 steps 1–5, 4ed916c tester fixes; report written)
- Steps 1–5 in the working tree: server/horror.ts (Director), fake voice (sebi.fake), red one-at-a-time + TV inset
  (host/inset.ts), Sebi on the ceiling (state 'Ceiling', snapshot sebi.ceiling, client pose in shared/world.ts), horror
  talk (short lines first in act 3, a synthesised breath after his lines on phones in act 3).
- check passes; sims: sebi 20/20 (ceilings 1–2 a round, fakes 0–2), run 17/20, win 12.2 min.
- Look runs logs/m029/look/d-*, r2-*, c2-* (looked at). Reviewer + tester launched on the whole diff.
- Reviewer: 1 important (a dropped phone locked the red room) + minors fixed before the commit. Sims after: sebi 20/20,
  run 16/20, win 11.9 min.
- Tester: 6/6 PASS, 0 console errors; its 3 issues fixed in 4ed916c (red frame over its own tile, no director change
  while he is on a ceiling or in his room). Reports M-026…M-029 written; STATUS: ALL_DONE appended; worktrees removed.

## Audio files available (added by Claude lead, 2026-12-20, between runs)
- SFX in `shared/audio/sfx/<cue>.m4a`, already wired in `shared/sound.ts` (17 of 21 cues): powerCut, teethGrind, footstep,
  doorCreak, redDoorCreak, redDoorHum, iceCrack, iceBreak, wrongTouch, dropThud, waterRun, heartbeat, ghostTurn, ghostPing,
  radiatorKnock, clothesDrop, thermostatHang. Still synth: staticBurst, windowOpen, thermostatRip, earGrab (Xer is looking).
- Ambience beds, NOT wired yet (`createMusic` in `shared/sound.ts` still synthesises): `shared/audio/ambience/room-act1.m4a`
  (calm room tone, 60 s), `tension-act2.m4a` (dark noise drone, 64 s, seamless loop), `horror-act3.m4a` (deep rumble, 60 s,
  seamless loop). All mono AAC at -16 LUFS: play them at low gain under the voice and loop with a short crossfade.
- No music in the packs (no loopable comedy bed, no chase stems): the sitcom bed and any chase layer stay synthesised.
- All files are sound-library previews for private play only (Xer's decision); replace before any public release.

# M-025 · Lighting and atmosphere pass + F2 layout editor · BUILT (step 2 waits for Xer)

STATUS: DONE except step 2 (unattended run, 2026-12-20, one Opus 5.5 lead; brief `logs/m025/brief.md`)

## Plan (one commit each, `npm run check` before each, tester + reviewer before each commit)
0 F2 layout editor (dev only) · 1 ambient down · 3 cheap real-time shadows · 4 warm focused lights + bloom ·
5 atmosphere (fog per act, window shafts, palette) · 6 TV GPU budget + context-loss restore. Step 2 (lightmap
re-bake v3) is SKIPPED: it waits for Xer's furniture layout. Everything M-024 added must keep working; normal/horror
settings switch with uniforms only (no shader compile at the flip).

## Done
- "Before" look shots from HEAD 1de0f42: `logs/look-M-025/before-*` (script `logs/m025/look/shots.ts`).
- Step 0 (F2 editor): `shared/level/layout.ts`, `server/layout.ts`, `host/editor.ts`, `scripts/layout-endpoint.ts`,
  `host/vite.config.ts`; layout file `public/levels/apartment-layout.json` (not committed; none = the flat as before).
  Tester (logs/m025/tester-0/): 10 unit tests, browser all pass (drag, R, arrows, Ctrl+Z, Del, G, save, walk blocked
  at the moved table, hide in a moved bed, F2 x5 no leak, restart applies it, F2 from the lobby), no editor or
  endpoint in the production build. Reviewer: 11 findings, 1–7 and 10–11 fixed, 8–9 left as known limits.

- Step 1 (ambient down): `shared/level/look.ts` lightmap curve per room, fill lights lower. Tester-1: no new
  shader or program at the flip on phone and TV WebGL; TV WebGPU builds 5 pipelines at the flip (door_oak, door_metal,
  3 MeshBasic) exactly as HEAD did (~190 ms frame, pre-existing). Longest flip frame TV 183–191 ms (HEAD 185–192),
  phone 42–58 ms (HEAD 51–75).

- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 3 (shadows): `shared/level/keylight.ts`. Tester-3: shadows and pools per feed, phone catcher, mirrors and red
  room fine, 0 errors; flip +3 WebGPU pipelines (HEAD +5), switch +0, first caster mid-round +0; longest flip frame TV
  242–250 ms vs 200–225 at step 1 (noisy, to watch); TV act 1 fps 74–76 vs 86–88.

- Step 4 (pools, bloom .35, glowing windows on WebGPU). Tester-4: +0 compiles at a switch, flip +3 (same as step 3),
  0 errors; WebGL haze found and fixed (sky gain WebGPU only). TV fps noisy that run: Xer's own Chrome was busy.

- Step 5 (fog per room, palette; no window shafts). Tester-5: per-feed fog proven, +0 compiles at a switch, flip +3
  (as before), 0 errors, TV fps same as step 4 (63–65 vs 62–63; Xer's Chrome and Blender busy on the Mac).

- Step 6 (TV GPU budget): `host/focus.ts` picks the focused feed (Sebi's room 3, each player 1, held 2.5 s); it
  draws the preset's full graph (GTAO + SSR + TAA), the other seven a cheap graph (TAA, bloom, grade). The red room
  is drawn at load. Tester-6: flip builds 0 WebGPU pipelines (step 5: 3, M-024: 5); longest frame within 3 s of the
  flip TV 18 ms (step 5: 257–259, M-024: 191–200), phone 10–18 ms; TV act 1 on high 79–81 fps (step 5: 72–74,
  M-024: 97–98); focused vs cheap picture differs by ~2/255 on average. Context loss: phone 4 in a row restore
  (115–238 ms, no reload); TV 5 in a row restart (WebGL 2 from the second, 3.7–11.7 s). 10-minute run (TV high +
  one phone, act 3 from 300 s through the server room object): 0 context losses, 0 errors, TV min 51.9 / median
  81.1 fps in act 1, 76.9 / 89.5 in act 3, phone ≥ 99.9 (median 120). The Mac was on BATTERY (AC never came back).
  Tester bug fixed after: each feed's first focus built its SSR + GTAO pipelines (10 since load); now the first 2
  loop frames draw every heavy graph, and a re-run (logs/m025/step6/fix/) built 0 pipelines since load (focus walk,
  flip, act 3), 0 warnings (the empty red-room cracks draw at load is gone), flip frame TV 25 ms, phone 10 ms.

## M-130 (card/m-130), 2026-12-26
- DONE: script, starts, rules (58ffac9); cameras, words, rhythm, props of the three chases; takes chosen (docs/DECISIONS.md).
- WAITS for Xer's word on number 6 (M-128): the filmed movements on the bodies, every miss (`caught`), the M-135 check.

## Next
- Report written (vault `Codex/Reports/M-025 - report.md`); after shots in `logs/look-M-025/after-*`, pairs in
  `logs/look-M-025/pairs/`. Next is Xer: arrange the furniture with F2, then the step 2 re-bake; re-run the
  10-minute GPU check on AC power / the real TV.

# M-024 · Gameplay v2 (+ M-023 laptop players) · BUILT, in review

STATUS: IN PROGRESS (unattended run, 2026-12-19: M-024 + M-023 by the lead, then M-025 by one subagent)

## Plan (Task 24's 11 steps, one commit each, `npm run check` before each)
1 acts + flip · 2 Sebi per phase · 3 lures · 4 lectures · 5 ghosts · 6 red door · 7 apartment changes ·
8 horror UI · 9 Sebi's voice · 10 sound placeholders · 11 M-023 laptop players. Then reports, then M-025.

## Done
- Step 1 (acts, hold-to-heat, the 16 °C flip): `server/thermal.ts` (hold-to-heat, acts latched on the highest
  temperature, floor 16 after the flip, 15 min clock), `server/room.ts` (holders() from the held USE in the input
  stream, flip(): all dark, switches dead, sting), `server/sebi.ts` (World object, Stare), `shared/static.ts`
  (1 s shader static), `shared/sound.ts` (placeholder synth), phone torch + fog (`shared/level/model.ts`,
  `shared/world.ts`), TV night look, GPU context-loss recovery on phone and TV. Tester (logs/m024/tester-1/):
  static spread 0–3 ms over TV + 2 phones, hold 6.0 s/°C (2 holders 4.0 s), win after 15.2 s hold, 3 context
  restores without reload, reload after 4.08 s without restore, phone 72–120 fps. Reviewer: 3 fixes applied.

- Step 2 (Sebi per phase): `server/routines.ts` (anime, letters, cooking, gas bill = 10 s safe window, air = opens a
  window, clothes, mirror; lights off when he leaves), `server/sebi.ts` (act 2: skips/returns early, hears running,
  checks one hiding spot per room with the hold-your-breath check; act 3: Hunt, every spot, faster in the hall,
  4 s spare after a release), `server/room.ts` (windows, breath, burned spots, sweater), phone breath circle and
  chips, TV watch row + Sebi subtitles. Tester (logs/m024/tester-2/): 13 new tests, sims 20/20 rounds no stuck
  (checks per act 0/51/133), browser checks a–e pass, phone 120 fps. Reviewer: 5 fixes applied.

- Step 2c, Rada, Klax and Marica stand upright, Klax without his bow: standing.ts `UPRIGHT`, solved by tools/moves/upright.ts.
- Step 3 (lures): clothes from Sebi's dresser, running water in both bathrooms, a light he sees; `Distracted` state,
  30 s per-kind cooldown from the pull, 8 s gap, lures still work in the act 3 hunt. Tester (logs/m024/tester-3/):
  13 new tests, sims 20/20 no stuck (74 lures fixed, 33 dropped for an alert or the flip, none left open), browser
  21/21, phone 94–120 fps. Reviewer: 4 fixes applied.

- Step 4 (lectures): every catch = chase → ear → walk to the kitchen → lecture there; "Ia-l la vorbă" (USE on Sebi);
  before 16 °C time + sweater only; from 16 °C the midnight lecture (3 takes from the 20-topic deck, 8 s each;
  3/3 Sebi stuck 15 s, 2/3 free, 0–1 ghost; all ghosts = lost). Tester (logs/m024/tester-4/): 19 new tests, sim
  20/20 (99 grabs, none unended, longest ear walk 7.5 s), browser a/c/d pass, phone 108–120 fps. Reviewer: 6 fixes;
  tester's 3 bugs fixed (captive jump after the grab, "time ran out" text on an all-ghost loss, TV hint while stuck).

- Step 5 (ghosts): a ghost's phone shows the room cameras with two jobs (knock on a radiator, show a red-room clue);
  ghosts are no bodies; any living win is everyone's. Tester (logs/m024/tester-5/): 12 new tests, sim 20/20 with
  scripted knocks (52, 8 followed, never stuck), browser 17/17, ghost view 68–112 fps. Reviewer: 2 fixes here, 3 more
  land with step 6 (they need the red door).

- Step 6 (red door): Sebi's errand (rip, carry, ice), the red room (copy of his room 30 m east, 5 differences +
  3 ordinary objects, his looks every 40/34/28/22 s, hide + breath, exit hold 3 s), carry back, hang, heat.
  Tester (logs/m024/tester-6/): 17 new tests, sim 20/20 (67 timed looks all on time, never stuck), browser pass
  with screenshots of every part; phone 68–74 fps in the red room; flip hitch up to 317 ms on the TV. Reviewer: 8
  fixes; tester's 8 bugs fixed. Known weak: thermostat in Sebi's hands is tiny on the TV, clock plate floats.

- Step 7 (apartment): hall divider about 0.6 m thick (`WIDEN` in the level data, `widenModel` + `sliceAt` on the
  loaded GLB), black murk in that passage in horror, real mirror reflections in both bathrooms on phones (own body
  shown). Tester (logs/m024/tester-78/): 9 new tests, collision along the wall exact, 8 TV feeds framed as before,
  sim 20/20; mirror costs about 20 fps facing it on the emulated phone (120 → 100), nothing elsewhere.
  Known weak: the divider's end face and the cube shelf's baked shadow are smeared (needs Blender + re-bake).
- Step 8 (horror UI): `.horror` skin for the phone HUD, the midnight lecture sheet and the TV wall (paper centre
  panel, torn tags). Tester: HUD boxes equal to the normal ones within 2 px (paper tilt aside), lecture sheets fit
  844×390 and 667×375 in every stage, horror CSS costs ≤ 3 fps. Gaps against the locked pictures are in the report.

- Step 9 (voice): 27 recorded lines (normal + possessed takes, Ogg + AAC) in `shared/audio/sebi`, `shared/voice.ts`,
  the server's `say {id, n, tick}` with a quiet window per line length. Step 10 (sound placeholders): 19 synth cues
  in `shared/sound.ts`, fired from snapshot differences by `shared/cues.ts`. Step 11 (= M-023): laptop players
  (`client/device.ts`, desktop mode in `client/play.ts`, TV browser refused in `server/bind.ts`).
  Tester (logs/m024/tester-911/): 31 new tests; 40 lines over 3 runs each played once per page, start 6–18 ms after
  the snapshot, spread over TV + 2 phones ≤ 81 ms; every cue once per page; laptop walk/run speeds equal the
  phone's within 2 %, key → moved snapshot 8–34 ms, laptop 115 fps (70 in horror). 5 bugs fixed after the run
  ("found you" was dropped, phones never said the win line, frozen pages played old sounds, a page with no tap
  queued 30 sounds, wrong touch was silent). Nobody has listened to any of it: all audio results are measured.

- Pacing: 20 s per degree for one holder, the partial degree is kept on release; `scripts/sim-run.ts`. Final tester
  (logs/m024/tester-final/): full round through TV + 2 phones + laptop pages won in 13.36 min (flip 8.69) with
  every milestone seen, but with a shortcut from minute 11.0 (Sebi could not catch): before the partial-degree
  fix heating stalled at 16–17 °C. Static spread 9.6 ms over 4 pages; phones 74–100 fps, laptop 75–98, TV 111;
  10 min TV + phone: 0 context losses; forced loss on the phone restored 3/3 in about 0.2 s, reload after 4.4 s
  without restore. Open: rematch click hung once for 30 s on the TV after the long round (not reproduced).

- Re-run after the partial-degree fix (logs/m024/tester-final/try3/): a legit win in 12.04 min through TV + 2 phone
  pages + laptop page, flip at 6.62, 0 console messages, rematch clean.
- Reports written: vault `Codex/Reports/M-024 - report.md` and `M-023 - report.md`.

## Next
- M-025 (lighting and atmosphere) by one subagent, brief in `logs/m025/brief.md`: steps 0, 1, 3, 4, 5, 6;
  step 2 (lightmap re-bake) waits for Xer to arrange the furniture with the F2 editor.

- M-129 cockroaches, round 3: return to standing blended over .45 s, one last roach on the left sleeve. Movement film gandacii-12 is from the trial page. NEXT: the M-129 session packs `logs/m129/motion/*-Brush*.baked.json`, then the whole scene is filmed on the real host and player pages.

## M-142 (choices and presses in glass): minimal look, Xer's yes (2026-12-26, 15:51); ready to merge
- DONE: shared/press.ts + press.css, used by chasebar.ts and momentbar.ts; docs/cards/M-142-presses.md says how another card takes it over.
- Checked on the real pages with the minimal look: phone, laptop, TV, bright (act 1) and dark (act 3): choice, chosen, ring, hit, HOLD, the door's TAP, the old hammer's TAP; the laptop's picture squeezed to 350 kbit/s stays readable. No page errors, no word over the picture before the cut.
- A miss was reached on the real page (its state was there), but no still caught the cracked glass in this look; its picture is from the look page.
- Frame time, emulated phone, a choice up: 3.70 ms with blur, 3.55 without, 3.55 with nothing. No real phone yet.
- Bots, 6 rounds each with 1, 2, 4 players: none lost. (Nothing on the server changed.)
- Not in main, not pushed.
- 27 Dec, struggle on his shoulder: SKETCH in the game with Alex, check green at 14327ed8; the checker FAILED round 1 (wall, kick, way down, afterwards). Goes on in a fresh thread: vault, Codex/Notes, "M-128 - Handover, the struggle on his shoulder". mercy stays on; not in main, main not joined.

## M-168 (chase 10, the hand through the banister): a sketch on card/m-168 (2026-12-27)
- DONE: the filmed scene for both bodies on the real steps, baked; the game's code (shared/act4, `Room.rail`), tests, `npm run check` green (2ed95619). Contacts measured without a browser.
- DONE: filmed twice; Sebi shown, light kept on, the hand closes (the leg is measured with the cloth already tight). After the second film: his arm no longer flips in the haul, fall camera, no PARTER sign, seen right in f3.
- DONE: whole-body check in the real room against walls, steps, bars and each other (logs/m168/node/whole.sh); fighting while a press waits; sounds; the hand closed through the haul (2419e34a).
- DONE: film f4 with sound, looked at; handed to the checker (`logs/m168/FOR-CHECKER.md`, weak points listed there).
- DONE: the haul on the steps, black at the end, the head in the first shot (899fb73e), film f5 looked at.
- DONE: the checker's round 1 (FAIL, six points) repaired (b76a33e1, 8adcf4a5), film f7 looked at.
- DONE: round 2 (FAIL, only Alex's left wrist, on the rail and in the haul) repaired (1569ff99), film f8 looked at.
- DONE: round 3 PASS; the sketch film (saved, then missed) is with Xer. Local main f5399ba7 joined, `npm run check` green.
- Xer refused the sketch (2026-12-28): the run is too fast, being pulled through the banister makes no sense.
- DONE: the new sketch after Xer's own idea (Sebi trips them; kick and over the railing, or a fall): scene baked, chase data, cameras, sounds, KICK, tests; `npm run check` green. Whole scene measured for all three ways (logs/m168/node/whole.sh).
- DONE: filmed three ways (logs/m168/out/new3), looked at; cameras moved so the bars cut no head; both kicks now reach his face (82faa00c). Handed to the checker: `logs/m168/FOR-CHECKER.md`.
- DONE: the checker's round 1 on it (FAIL, seven points) worked on: new vault, he falls further off, closer shot on the ground kick, run 3.5 a second, no drag at the end (a969c8b9, ce0084a8). Filmed (logs/m168/out/new5), looked at, `npm run check` green. Handed over for round 2: `logs/m168/FOR-CHECKER.md`.
- DONE: the checker's round 2 (FAIL, two points: the landing hidden behind his knee; the getting up skipped) worked on: the landing seen from below, a new part `up` (bbe91618), a planted foot no longer slides in the run (27c40d06). `npm run check` green. Films and the joined one for Xer in logs/m168/out/new7. Handed over for round 3: `logs/m168/FOR-CHECKER.md`.
- DONE: the checker's round 3 (FAIL, two points: the fall, the thermostat jumping into the hand) worked on (1cb09170). `npm run check` green. Films in logs/m168/out/new8.
- DONE: round 4 PASS as a sketch; the film of it (38, logs/m168/out/new8) is with Xer. After it three small things, measured and seen in grey pictures only, not filmed: the thermostat is thrown from the hand and no longer hangs in the air, the hand knocks it away in `taken`, lying they look back at Sebi.
- Xer does not like the animation of film 38 (2026-12-28): GPT Astra makes it anew. Handover in the vault: Codex/Notes/M-168 - Handover, the banister.
- NEXT: GPT Astra. Other players, phone and sound only after Xer's yes; at the end use `spare` instead of `leaveBe`.
- Not in main, not pushed.
## M-166 (chase 8, the stairs): the final · DONE, in local main (28 Dec), Xer's yes to the film
- Xer, 28 Dec: the run (film 36) is approved, LIGHT is out. DONE: LIGHT removed, all four bodies, start and death in the game, phones, sounds, main ec9d3459 joined (`npm run check` passes).
- DONE: filmed through the real start and looked at, all four on TV and phone; the review's points repaired; speed on TV and phone as on the stairs before it; main c87c157a joined, `npm run check` passes.
- Not filmed: the code after the last join (c87c157a), and the drunk's silence (only a test). Nobody has listened to the sounds.
- NEXT: the coordinator's merge batch. Nothing else here.

## M-165 (chase 12, held by the ankle): DONE, in local main (28 Dec); Xer's yes to film 35, his KICK sound is B
- DONE: the scene of both bodies baked (`tools/moves/ankle`), the grip, chase data, cameras, bodies, server part; `npm run check` passes.
- DONE: filmed saved and missed (logs/m165/ankle-*.mp4), looked at close, movement check clean but for the cut into the scene.
- Round 1 of the checker: FAIL (logs/.wt/m-135/logs/check/m-165-1.md). Round 2 DONE, filmed (logs/m165/ankle-*-2.mp4) and at the checker:
  - The scene stands outside the bathroom (ANKLE x 5.7, z 6.78), they run out of its door; nobody is in a wall. Cameras moved with it.
  - The KICK's leg goes by its ring; the hit is seen (HITS in stage.ts), the miss lands short. On KEEP his hand draws the thermostat in.
  - Checks without a browser: `zsh logs/m165/both.sh`; on a film: logs/m165/node/film-skin.ts.
- Round 2 of the checker: FAIL, four short things. Round 3 DONE, filmed (logs/m165/ankle-*-3.mp4), at the checker. A cut now takes the players from the older snapshot too (shared/interpolation.ts), for every film.
- Round 3: PASS as a sketch.
- NEXT: wait for Xer's word on the sketch, then the final, by the vault's `Handoff/Task 165 - Handover for the final.md`. Not in main, not pushed.
- Round 4 (27 Dec, after Xer's word that the arm looks broken): elbow down, arm nearly straight, the held leg at a slant; filmed (logs/m165/ankle-arm-4.mp4, out/f10), npm run check passes, at the checker. NEXT: join main b3bc3f67 or newer, then the other three players, thermostat at KEEP, sounds, what begins it in a game.
- Round 5 (27 Dec, checker's m165-4): the cut on the kick after picture 253, the arm's roll at the release cured; main f5399ba7 joined; filmed (logs/m165/ankle-arm-5.mp4, r5-cut, out/f11), npm run check passes, at the checker. Next: thermostat at KEEP; no film of the four before Xer's yes to the arm.
- The arm passed the checker (m-165-5); Xer has the clip (34 Glezna, bratul reparat.mp4), answer awaited. Since then: KEEP's grip, Rada, Marica, Klax baked, begun in the ending (`ankleBegins`), sounds, jolt, tests/m165-ankle.test.ts. NEXT: bodies in each other for the other three (logs/m165/skins.sh), the checker's three small ones (thumb nearer, trouser pinch, shoe over the wrist), a look at KEEP in the page, speed, Opus review; the film of the four only after Xer's yes.
- 28 Dec 00:26, Xer: "ok, better": the arm stays. Opus review repaired (4880c36b), speed fine, all four filmed with sound after the grip fix (f835280f); at the checker (logs/m165/FOR-CHECKER.md, round 6). NEXT: checker and coordinator pass, then the film to Xer. Not in main, not pushed.
- 28 Dec, final round 1 of the checker: two repairs (the grip through the hit, Rada and the brim) and Klax's shoe, done in c2712da9; main ac622f49 joined; cuts of the red door and the hammer and the start in the real ending filmed (logs/m165/out/i-cuts), at the checker, round 2: the drag's end failed (left arm folds, his free hand before his shorts). Done in ad84ce79: the drag is 31 ticks, his free arm out to the side; round 3 PASSED; Xer: film 35 ok, only the sound of the kick must be natural. Two recorded ones (tools/sound/ankle.py A|B), Xer chose B, it is in. NEXT: the merge turn (after the light, M-164 and M-145): join the newest main, check, merge. Before: the pass, then the film to Xer. Found on the way, also in main: the red door chase shows Alex upright for one picture after its cut in.

**M-167 round 1 of the check: FAIL (2026-12-27), the main question is a yes. Round 2 not begun in code: only read, nothing changed since e9c241e4.** Verdict: `logs/.wt/m-135/logs/check/m-167-1.md`. To do, all in one round:
1. The fall: face in the radiator. `shared/roachman/bodies.ts` TWIST, DRAGS, DOWN; search again with `logs/m167/node/twist.ts`, giving the head its real size (the old search used joints with a 5 cm margin).
2. LIGHT: the torch model exists, `shared/players/handlamp.ts` (follow()); `shine()` in `shared/world.ts` leaves it out for whoever is in a scene (`state.moment?.who`). It must point where the raised arm points; `beam` in `stage.ts` lights the shot.
3. The burst: `falls()` in `shared/roachman/man.ts` clamps x to HALL.left/right in the air, hence the upright line. Let them reach the real walls, or fall and run off. LANDS clamps z the same way.
4. Caught: cover hair and neck too, the head last (`onto` in man.ts `update`; the head's joint sits inside the hair).
5. Sound in the film: `logs/m167/film30.ts` steps the page, so sound can't be recorded live as it is. A way to record what reaches the speakers: `logs/.wt/m-140/logs/m140/clock.js`; a stepped film with sound: `logs/.wt/m-128/logs/m128/tusscheck.ts`.
6. Before handing in: whole-body skin check on Alex both ways (`tools/check/body.ts` in m-135; used in a film in `logs/.wt/m-131/logs/m131/film30.ts`), contacts.ts, moves.mjs, then FOR-CHECKER.md and its path to the coordinator.

**M-167 round 2 handed to the check (2026-12-27).** All five points of round 1 are done: the fall, the torch, the burst, the covered head, sound. Film `logs/m167/sketch-m167-2.mp4` and the measurements in `logs/m167/FOR-CHECKER.md` (worktree m-167). Open: the skin check still finds faults in the filmed fall and in RUN's arms (listed there); no real phone measured. Chosen: he holds the torch unlit until LIGHT; the rustle is heard only once the man has been seen.

**M-167, while Xer looks at the sketch (film "31 Omul din gandaci, schita.mp4"; the check passed round 2, 2026-12-27).** Repaired in code, NOT filmed yet (one film after Xer's answer): he is darker in the hall and only those in the torch's beam are lit; the hand with the torch goes up without the jump and is a closed fist; when he bursts a third of them run off along the wall, and at the door they do not gather again (that shot is half a second longer). Left alone: the right leg folded for five pictures in the fall (it is the filmed fall). To look at first in the next film: the colour, it was set by calculation.

**Xer said "ok" to the sketch (2026-12-27, 22:05).** The scene stays as it is; now the repaired film, then the other players, the phone, the swollen eye.

Handover for the finished version: vault, Handoff/Task 167 - Handover.md

## M-179 (background, chase music, choice and heartbeat) · DONE, in local main (28 Dec)
- DONE: built, joined with main 362e98c8 (slow motion), reviewer's findings repaired, `npm run check` passes. docs/cards/M-179-music.md says what each waiting chase needs.
- DONE: film with sound, `MAIN/logs/m179/M-179-sunet-1.mp4` (filmed on card/m-179-film, a trial join with card/m-128, never for main). Report in the vault.
- Xer said ok to the film (28 Dec). Joined with main c87c157a: the balcony, the bookcase, the ankle, the man of cockroaches and the fridge have music, heart and click too (parts in hiding: `STILL`).
- NEXT: goes into main by the merge thread. Not pushed.

## M-161 (choices that come back later): DONE, in local main (28 Dec); Xer's ok
- DONE: `server/memories.ts`, hooks in room.ts and sebi.ts, the blanket in the red room, the slow song, tests/m161-memories.test.ts.
- When M-130 is joined: nothing to hook up (`bill`, `bath` are read by themselves), but in act 3 leave `left.blanket` out of the snapshot if `memories.covered`: it lies in the red room then. tests/m024-cues counts one sound more.
- Not in main, not pushed.

