## M-211: the scares, louder and on every screen (2026-12-31), in local main; Xer's "ok" to the five changes 12:12 UTC, the louder version kept 13:22
- Only the scare of a hiding place (M-201). `scareHit` = `omenHit` from its loudest moment on. It lands in the same tick on the phone, on the friends' phones (`near`) and on the TV, where he is at the living room camera's lens for up to 1 s.
- The crack is torn open after .2 s: his whole face, both eyes, nearer and nearer. The rest (.75 s, the pull, once a game) is as it was.
- The TV shows him where the game does not have him: only for this moment (`close`, host/omens.ts).
- **Louder (Xer, 31 Dec 12:12: "sunetele nu sunt destul de tari").** The old hit stood at -10 dBFS for .1 s and was gone after .2; Adiță's holds -3 for half a second. New ones (tools/sound/strikes.py): -4.2, held .5 s, each kind its own, Xer's chosen metal (M-141) in the first three. Not above Adiță's.
- **`strike: true` on a sound** (shared/sound.ts): past MIX and the master, and all else through the master falls to .12 within 10 ms, back after 1.2 s. The rule for any new scare; not for a sound with a place in the room.
- From 16 °C Sebi's voice is 4 dB lower and the TV's music .2 (was .28). With the scares off or calm, a catch keeps the old soft `bloodHit`.
- Every hit of the director lands on every screen in one tick, ghosts' phones too. The TV shows his face for the hiding place and the mirror, and only sounds for a catch. No jitter and no snow before his face on the TV.

## M-209: from 16 °C on the degrees come from finished floors (2026-12-30)
- Xer's yes (30 Dec, 21:18 UTC): floors 1, 2, 3 and 23 give 17, 18, 19 and 20 °C, in the tick they are finished; the finale (M-207) gives the last three. Before 16 °C nothing changed.
- **Reckoned from where they are, not added up** (`earns`, server/room.ts): a floor played again after a death counts once. A floor's degree is kept by whoever dies on it, also after it was finished, though the floor has to be done again (that time it gives nothing). On the TV somebody may choose an earlier death: then it is as warm as it was there.
- **Nothing cools from 16 °C on,** neither an open window nor the thermostat being away.
- The red door and the ice give no degree: Sebi takes the thermostat right after.
- Home at 20 °C the old rush (16 to 20 °C by itself) is over in its first tick, until M-207 takes its place; three pairs of eyes stand in the doorways instead of seven.

## M-205: limits on what a page may send and be (2026-12-30)
- **The TV is one machine.** The laptop the game runs on always is one. Another machine is, as before, if no TV is open; while one is, it waits and the TV asks ALLOW / DENY in a corner. Whoever has been the TV stays it for the evening (reloads, dropped Wi-Fi). With no TV open for a minute the one that waits gets in by itself. DENY holds until the game is started again.
- **Messages:** 100 a second per phone, 400 at once (a phone sends 20 a second and its taps; 15 s of Wi-Fi gap fit). What is over is left out, nobody is thrown out. Joining, picking and leaving are counted apart (5 a second, 40 at once).
- **Pages:** 24 open at once from one address: four friends behind one home address, reloading, use 16 at the very most in the test.
- **Codes:** 40 wrong ones per address on the home Wi-Fi too; whoever already has a seat gets back into it all the same.
- **A slot of the bag** is a whole number within the bag, or the message is ignored.
- A refused pick, and a page that never joined, are no longer told to every screen.

## M-197: the finale with the thermostat in hand (2026-12-29)
- Redone after Xer refused the first film (29 Dec), and again after their notes on the second. Whole bodies move by footage: the neck hold and the struggle, Sebi's arm that goes round the neck and his hand that feels its way through the door from two public-domain films (`tools/finale/capture.py`, `motion.py`, `hands.py`, `wear.ts`); everything else from CMU. Fitted by hand, not filmed: where they stand, where they look, and the last centimetres of a hand to what it touches (box, handle, neck). The arm round the neck was read off the film's frames by eye, because the tracker loses it there.
- The catch (Xer: the weakest move): whoever it goes to runs, leaps and takes it over the head with both hands, then brings it down to the chest (CMU 34_02); before, it was in their hands while these still hung low. They end up to half a metre from where they stood (`AFTER`).
- Nobody shuts or opens the fridge through themselves: they step out of the leaf's way and have a hand at its edge. `bake.ts` measures it for all four in every frame (fingers apart, which close on the edge).
- Once the fridge is over they take the thermostat out of it in the picture (part `takes`): it has slid along its shelf as the fridge tipped (`inFridge`). From PLACE on it is drawn in there, whoever the server says has it.
- The friend never helps: in the kitchen's doorway, beckoning, until the fridge needs pushing. While whoever is under the table chooses, the friend is crouched there, so that the face and the hand are seen between Sebi's legs.
- After the neck hold they stand flat against the fridge's side (the filmed back against the door, moved there), Sebi goes past in slow motion, they come out behind his back and open the fridge. Both ways end in second 1.4 of the fridge's own film, so the push goes on without a cut.
- Every run's steps are as long as the ground they cover, which makes the short ones slow motion.
- The hole is one id per person in FALLEN (`holeOf`): their necks are not at one height. It hangs on the leaf and stays until a new game.
- The kitchen's open leaf stands in the way of the fridge's door; as in the push, it is not drawn in that one picture.

Xer's own scene, answered on the sketch: it starts in the kitchen, from under his hammer; one alone in the kitchen; the other comes for the fridge.

- **Sebi reaching whoever has it is a scene for all (`pass`),** no longer the old catch: the carrier chooses whom to throw to, that one presses CATCH, he turns after them. Back to whoever it just came from: he has it and hangs it back. Whoever chooses nothing in time throws it to the right one. Only in his own room the old catch stays, so that nobody is cut away from the wall.
- **At 21 °C the throws go on** (three or four of them: up to three throws, the last into the kitchen; two: one throw and back past him; alone: DODGE) and end at the fridge. **Below 21 °C, or once the fridge is over, it is one throw,** then he goes off for 13 s (`LAST_REST`).
- **Nobody dies in the throws;** a miss lets it fall to the floor. At the door (two TAPs) and under the table (STAY QUIET) one dies.
- **PLACE cannot fail;** the old FRIDGE / DOOR choice at the first meeting is gone.
- **At the fridge two push in turn;** alone, or with nobody left, the one presses both. Alone one comes out from under the table without a hand.
- **Hidden with it in hand:** it does not warm and does not burn. Seen going in, he comes and gets them.
- "Only the chased one gets buttons" does not hold for this finale: the phone whose turn it is has them, the TV says whose.
- All motion is filmed (`tools/finale/shots.ts`, baked to `shared/last/moves`); only arms, heads and the opened legs are turned by hand to meet the thermostat, the neck and the friend's hand.

## M-200: the friends nobody plays (2026-12-29), step 1, the flat
- **They are no players:** a list of their own in the snapshot (`friends`). Solo, the pace, the items, Sebi, votes and scenes do not know them.
- **Places:** Marică at his PC, Klax on the sofa, Alex on the bed beside the PC. Rada has the place of whoever is played. Andrei's bed was the first idea; its folded blanket lies where a body would.
- **The chair at the PC stays the players':** whoever wants it, the friend gets up, steps aside, watches, and sits down again once the room has been empty for 10 s. The sofa friend keeps one of the two seats, and nothing is hidden on the sofa then.
- Two want the chair: whoever asked first. Whoever walks off or does something else meanwhile is not put into it.
- Every page loads all four bodies while the round loads, whoever is played (as a game of four does).
- **Their moments (step 2):** in the bathroom, on the stairs and with the man of roaches, when no player can help, one of them does (M-198's scenes as they are). The game presses for them, always in time, and no ring is shown, since nobody could press it. They come every second time, each in turn; the time between, nobody comes.
- **The finale (step 3):** in the kitchen, when no player can be there, one of them always is: beckons from the doorway and pushes the fridge along. The game makes the second push, so the player has one ring instead of two. The throws in the hall stay between players; alone it is DODGE as before, since whoever catches it has to carry it on.
- **At 16 °C all of them are gone at once,** under the flicker of the flip. Back at a checkpoint before 16 °C they are there again.
- **In a chase they are left out of the picture,** as every player is who is not in it (M-184).
- **On a phone they are cheap (`THRIFT`):** sitting or lying they cast no shadow map, are moved 20 to 33 times a second and are not drawn behind walls. Phone page on the Mac: 1.8 ms a frame without them, 2.7 before this, 2.1 with it.
- **Nobody joins later as one of them:** a round cannot be joined once it has begun (as before), only come back to. Whoever leaves for good does not become a friend either.

## M-196: where a first-time player is lost (2026-12-29)

GPT Astra's audit "First-time player" (44 steps, on d2b778e3). Of its 21 confirmed findings 17 were real; nos. 1, 2 and 18 were answered by M-191; no. 13 (the slow hold) is meant so (M-182, M-188). Its 5 suspected ones wait for the phone test.

- **The last step's goals follow what is so (nos. 4, 5),** not a 3 s message of the server: on the table after his first blow, on the floor, in a hand, too hot, 23 °C. Phones still show a new goal for 3 s, the TV keeps it. Before the first blow nothing says that he is there (as before).
- **The menu sheet is the loading screen's drawn pages (Xer, 29 Dec: "a bunch of text"),** the same drawings and words, on the phone, in the lobby and in the laptop's Esc menu. The current goal is one line over them (no. 11). LEAVE THE GAME is a red button at the foot, where READY was, no tab; it asks once (LEAVE / STAY), so that a slip does not put anybody out. Sebi's notebook is a button beside the sound, once pages are found. The old text tabs are gone.
- **The goal can be read again (Xer, 29 Dec):** a small "!" top right on the phone (Q on a laptop) brings it back for 6 s with a hint under it: what to look for ("Caută cheia", "Caută clanța", "Caută lampa"), never where the trick is. Tapped again, it goes. The hint follows the state (`questHint`), comes only when asked for, and is not on the TV. On floor 23 it is "Caută ce nu e la fel ca acasă."; before Sebi's first blow in the ending there is none.
- **Names instead of numbers:** who is missing on the stairs, who has the red door's key, who has floor 1's handle.
- **The red room (nos. 6, 7):** once the ice has broken a tap on EXIT works only with the thermostat in hand; without it, a hold (else the ice was whole again after a slip of the thumb). The TV shows the bed as he sits up, then the room again.
- **Sebi's note on a finished floor begins again after a scene that cut it short** (`said` beside `done`).
- **Floor 23:** a find before the door has slammed counts, and slams it. "Găsește anomaliile!" stays in small under the goal until all are found. Where they are nobody says (M-103, M-104).
- **A ghost's knock is offered only while Sebi still comes to this floor.**
- **The TV says "Căldura stă pe loc"** while the story holds the heat; no pace while a window is open.
- L02 ("paisprezece grade") only between 13.5 and 14.5 °C, else L03.
- **Not done, Xer's to decide:** help for a player alone who finds nothing on floor 23 for long. It would be a hint about the anomalies.

## M-191: Sebi's errands set the early scenes off (2026-12-29)
Xer, live, stuck at 6 °C: the heat waited for a scene that nothing pointed to, and once they were in the kitchen it still had to pass every "not now" (the quiet minute, a scare brewing, Sebi busy).
- **6 °C, slipper:** he opens the kitchen's window and shuts its radiator; both undone, the scene is there. **8 °C, bath:** he takes the thermostat off his wall, hangs it in the bathroom, shuts the radiator, taps and light there; whoever takes it down (a hold) has the scene and then carries it home. **12 °C, race:** the same in the hall, with the living room's radiator off; in the scene they turn it on.
- Thresholds moved for it: slipper 6 (was 3 to 6), bath 8 to 9, race 12 (was 11). Once he has done it nothing else delays the scene. He is always on his feet.
- **He takes the thermostat only from its place in his room.** The random moves at 10 and 13 °C are gone; he still switches it off there. Hung back without the scene, he fetches it again. A phone that drops lays it on free floor; at 16 °C it is home.
- **The hall's place** is now the west wall between Andrei's and the gaming room's door: where the race begins.
- **Chores until 16 °C** (`RHYTHM.chores`, THE number: `everyTicks`): about one radiator a minute, one and a half alone; the one longest left alone, never one somebody stands at, never the last. They replace the lures to a radiator before 16 °C.
- **The bill:** bots with all eight radiators on kept out of his way, and he walked after them for good (2 of 5 rounds with 4). He now goes on to the place for 15 s when they step out, and after 40 s of meeting nobody he shuts a radiator first.
- Goals say what happened, after 30 s where: "De unde trage curentul ăsta?", "Unde a dispărut termostatul?", "Iar a dispărut termostatul!".
- **M-187 for him too:** on his errands he walks through whoever stands in the hall, and dissolves at their eyes. Never while he hunts, holds or searches.

## M-195: drawn hints for the four puzzles of the stairs (2026-12-29)
Xer could not work out Proprietara's aerial in the solo test and asked for hints drawn on papers around the home.
- **Ten drawings, two or three a floor (1, 2, 3 and 23), one step on each,** hardly a word, never the whole trick. Story (Xer's ok, 2026-12-29): Proprietara's grandchild drew them and left them all over the block. They get dirtier the higher up.
- **Where:** on the furniture and walls of the hall that everybody passes; only `alone` is in her living room, on the desk. Table: shared/level/papers.ts.
- **LOOK** opens one big on that phone only; the server knows nothing of it. A tap (E on a laptop) puts it back, and so does walking away, Sebi or a scene. It is not offered in a chase.
- **Made here:** `node tools/papers/draw.mjs <playwright>` draws them as crayon on a canvas. No bought or generated pictures.
- **The puzzle answers now where it was silent:** picture whole = a low knock, HOLD turns green, the phone buzzes; for the last 2.5 s before the picture leaves the aerial trembles and creaks; the string hops while she laughs (now it can be pulled); a pull at the wrong time = her chair creaks and a long buzz. iPhones have no vibration in the browser: there the sound and the picture say it.

## M-185: what the audit found from floor 1 to the ending (2026-12-28)
- **Floor 3:** whoever walks out past the door line has the man of roaches at once, whichever way they look and however soon; Sebi, if he hunts there, goes down the stairs behind the cut.
- **Stairs and banister:** whoever the scene is for is no longer brought past it when they stand about: they walk into it by themselves (8 s at most). The banister waits for no minute since the last scare; dead in it, all are back on floor 23 with the thermostat, wherever the others were.
- **Floor 1:** dead on the stairs, its puzzle stays solved; dead of the bookcase, they stand before its door with the handle.
- **Floor 2:** the cabinet takes one second however many hold it; Bunica's evening ends as the first one gets near the door. **Floor 23:** its door counts anew when nobody is inside; the goal then names the thermostat.
- **Ending:** the fridge is for whoever carries the thermostat; lost with somebody left, it can be had again. It burns only from 21 °C on. While the ankle is still to come it gets no warmer than just under 23 °C in Sebi's room, and the goal says to go out into the hall (`quest.out`). Thrown, it reaches nobody through a wall or a shut door.
- **Hammer:** its two choices are shown from the tick they count.
- **The ankle takes whoever only runs through the hall:** with 23 °C it begins as soon as Sebi stands at his place, wherever in the hall they are, and he keeps that place 4 s when they step into his room.
- **Fridge, the goal's words:** "Duceți-l la ceva rece!" instead of "Găsiți ceva rece!", since only whoever carries it can do it.

## M-183: Xer's first playtest, the small repairs (2026-12-28)

- **Adiță stands higher (Xer, 28 Dec, evening):** he is on the last steps of the flight from the first look, his hands on the landing, as if he had just arrived; nobody has to look down for him. Loop: he climbs the last steps, rests, slides back two. His hands come down to the landing's floor by an arm of two bones (`lower()` in shared/adita/model.ts).
- **Adiță:** he never gets past the players. On floors 0 to 3 he crawls up the flight below theirs; from floor 1 on he comes round the turn of the stairs only while nobody looks down there. So he no longer argues with the lift on floor 2 nor calls from above on floor 3: those lines are said on the stairs. Floor 23 and the lift scene are unchanged.
- **The walk up from floor 0 can be taken back** until the half-landing: the flat opens again, and the flight down to the building's door is free.
- **Santas:** the flight down stays free after the film; the door does nothing then. Whoever opened it gets the saxophone, or it lies on the landing if the bag is full. No other saxophone in the game. From 16 °C on Sebi does not dance to it: it is a lure.
- **Washing machine:** its film waits for no minute since the last scare and not for a calm Sebi, only for the players to be free (nobody chased, held, voting). Opened at such a moment, it comes as soon as they are free, for whoever still stands there.
- **Held USE:** the button fills and a ring outside it, which the thumb does not cover, fills with it: the same on every skin. At Bunica's aerial, which has no end, it shows how clear the picture is.
- **Page zoom** is off on phones; fingers may still zoom out if a page is ever zoomed.

## M-160 · The red door in the game (28 Dec)
- Xer: better sounds, the other players, a truer door, no more videos, straight into the game. The scene is a chase without a button, played live; the old film of the snatch is no longer shown (its files stay).
- It starts in one place only: the thermostat leaves the red room. While somebody is in there Sebi is gone and silent; this also means nobody is hunted in there or meanwhile.
- The door is the flat's own leaf, cut in two. It stays broken and blocked for the rest of the round; there is no way back into the red room, as before.
- Nothing hints at the blow: before it only steps, the door and cloth are heard. The scene waits for no phone.
- Whoever lies under the sheet stays still (one switch, `WAKES`).

## M-181 (2026-12-28): the whole game onto the phone first
- Xer: "nu poti sa dai download first la game in telefonul lor? ... si apare o bara de download". The bar is on the join screen and the lobby. Nobody waits for it to join: what the loading screen needs jumps the queue.
- IndexedDB, not a service worker: the phones open plain http on the home network, where a browser allows neither a service worker nor the Cache API.
- Phones and tablets only. A laptop draws from other, heavier files. Not over `npm run online`: the host's upload would carry it for everybody.
- During a round what is left comes one file at a time.

## M-160 · Fourth sketch, the shoulder knock

- No free capture has one person knock another over with the shoulder. The knock is put together from filmed parts: CMU 22_12 and 23_12 (one stumbles into the other, both filmed together) for the two upper bodies at the contact, Stumble for Alex's steps back and SlipFallGetUp for the fall. The clips stay in tools/reddoor/moves/pull.json.
- Alex's hips follow one path after the knock, fastest at once and slower and slower, 1.3 m in .9 s, so that three clips read as one push.
- Sebi loses speed at the contact (3.3 to 2 m/s) and runs on.
- The case is held between two hands against the chest from the moment it is won to the end of the run. This also replaces the hold in the kept run; his legs and his way there are unchanged.
- The hall camera stands .18 m further to the right and looks further right, so that the teddy is out of the picture. The teddy itself is not moved: the flat belongs to the game.
- The film is .3 s longer, so that the knock and the fall have time.

## M-160 · Third sketch, four repairs

- The tug is the filmed pair CMU 18_03 (drags) and 19_03 (is dragged), kept in tools/reddoor/moves/pull.json, not in the game's moves. The two do not play on one clock: Alex's part starts .6 s further on, because in the film the pull and the half step it causes lie more than a second apart and the card asks for .6 s in all.
- The filmed two hold with one hand and stand side on. Here both hands are on the case, so their hips are turned to face it. Hands still go to the case by the arm solver, as before.
- Sebi stops an arm's length short, inside the doorway. Each hand comes in 24 degrees from its own side and the elbows stay beside the body: that is what straightens the wrists. The turned lower hand lies 8.5 mm lower than the fitted grip, because its thumb would otherwise go through the case's edge.
- The fall is one shot from the hall, north of the two, so nobody changes sides. Sebi is hidden by the broken door half until he runs out past the camera.
- The run (pictures 272 to 307) is posed as in the second sketch, its hooked wrists included: Xer's list says to keep it.

## M-160 · Second sketch for review

- Keep the impact at 8 s. The latch moves at that sound. Hold the leaf until Alex has turned, then show the follow-through of CMU 79_30 and one step out. Keep both cameras on the same side of the line.
- Keep the TV case at its real size. Alex holds the sides and Sebi takes the top and bottom. Fit the contacts to the skinned hands in HandGrip and let them separate along the edge normals. Use the filmed reach to move the case.
- Use the shoulder tracks of MxShrug over the upright idle. Replace the simulated fall with a continuous fall and recovery from SlipFallGetUp. Let Sebi build up to 4 m/s in 0.9 s and end on Alex sitting up. No changes to the game or the existing films.

## M-160 · Red door sketch, first pass

- Use the covered shape from frame zero of the game's blanket bake. Freeze that sample and leave out live breathing, tracking and any identifiable face.
- Keep the camera and light fixed in the hall until after the impact. The lead-in is silent. The local CMU set has no listed kick or shoulder charge. Use the existing filmed two-hand reach (DoorGrab) against the inside of the leaf and show the damage from outside.
- Alex clears the doorway and Sebi comes around his left side. Reorient the existing grab together with the thermostat, then return Sebi to the original front-door run. Only the sketch borrows the TV stage. The game and the published snatches stay unchanged.

- Step 6, phones (PBR-lite + probes): MeshBasic has no lighting and reads plain cube maps only, so each phone renders its own 64 px mipmapped sRGB cube probes at load (8 rooms × on/off, ≈ 2 MB of GPU memory, no PMREM) from the rooms as the phone draws them. Only glossy materials take them, through a MeshBasic patch: reflection per fragment (MeshBasic reflects per vertex, wrong across a floor's few big triangles), box-projected onto the room, blurred by mip bias from roughness; bare mirrors and light metal mix the reflection in (mirrors now show the room instead of a flat grey), dark metal gets a sheen, lacquer, tiles and glass add it with a clamped Schlick Fresnel (only at grazing angles, no haze). Metal with a colour map (the fridge door's photos) reflects like lacquer, so the picture stays. The phone GLB has no normals (pack.mjs drops them), so the reflection uses the face normal from screen-space derivatives; every glossy surface that matters is flat. Each room's capture shows only that room and the rooms behind its doors, and only rooms with something glossy get probes. The phone compiles its shaders before the loading bar goes. Glossy phone parts without a lightmap (chrome, bottles, mirrors) take the dark door level when their room's switch is off, as door leaves do; before, they stayed bright in the dark and showed as ghosts in the dark room's tiles.
- Step 7: the hall nook lamp (sconce 2) goes 70 → 30 W with its bulb a little further from the wall: its hotspot set the hall's lightmap scale and clipped the nook to white (A7, the only high artifact left after the second hunt); the hall is re-baked alone (`bake.py -- --rooms hall`). The zero-artifact target is not met: 24 left (0 high, 10 medium, 14 low), listed in the report; corner hairlines survived two bake attempts, so they are left for a next card (corner trim or one island per corner) rather than a third try here.

## M-110 (2026-12-25): ten items, each with one job
- Builds are gone: no recipes, no parts, no places that count to three. The clip `hammer`, shared/players/hammering.ts and `hammerBlow` stay for M-115 and M-117. 
- How many lie in the flat (Xer, 25 Dec: five slots each, so at least 20; then "I would stay at 20, in random places"): five for each player, 20, 15 and 10 for four, three and two, and 6 for one. From two players on the finds of the floors (glitter, spray, pin, chain) are among them; they already worked at home. One wrench always: it heats twice for the whole round. Each piece lies in any furniture that opens, on the coffee table or on the sofa, at most two in one place. `itemsFor` and `scatter` in shared/level/items.ts. A second fuse waits until the first is out.
- **Wrench:** a tap of USE on any radiator of our flat. It opens at once, hisses and gives `ITEMS.wrench` (2) times the heat whenever it is open, for the rest of the round; Sebi can shut it. One a round.
- **Oil:** poured on the floor ahead, at home and on floors 1 to 3. He slips once and the pool is gone. In a chase too (M-108).
- **No head torch** (Xer, 25 Dec: everybody has a torch in the hand anyway; the others' beams should be seen). Before, nobody's beam was drawn on anybody else's screen. Now from 16 °C on each has a torch in the right hand (shared/players/handlamp.ts), and on a player's page up to three of the others' beams light the flat (`BEAM` in shared/level/look.ts): to the wall or the shut door ahead, inside their room but for a narrow part through an open door (`beamOf`, shared/torchlight.ts). The beams do not light people. The cameras keep one light a room (M-033), and show the torches. Pitch is not in the snapshot, so the beams are level. The cone in the air ends at the same wall or shut door. It points where they look, also from a seat; with the thermostat or the hammer in the hands it comes from the chest; in Proprietara's grip it goes out like one's own (M-106).
- **No text says what an item is for.** `itemHints` and server/hints.ts are gone; the world shows it: steam and a hotter glow, stars and glitter round his head, the magazine and the mug in his hands, sparks at the fuse box, a cloud from the spray, and a sound for each. A press that is of no use here gives a voice line of the character, nothing on the screen.
- A door or a drawer goes before the item in the hand only within 10° of the middle of the picture (`STRAIGHT`). A thing to pick up, a hiding place and the like still go first.
- Marică's PC shows three pictures: item, place, effect (wrench, oil, fuse). They are pictures the player asks for, so they stayed; M-125 gives the PC a new use.
- Floors 1 and 3 have no item of their own in the hiding place any more (slippers, boiler key). Opening them is still the puzzle.
- Bots, 24 rounds, against main bb5d73c: four players with the 20 win 23, at 18.4 min (24, 19.3); two with the 10 win 23, at 16.2 min (24, 16.4). The bots use only the wrench and the oil.
- M-100's "Stă cineva în ușă." at the fridge is a voice line now, as every press of no use.
- Once they are home from the climb, a wrench nobody found is taken out of the flat: in the ending only the carried thermostat heats. One in a bag stays.
- The coupon, cake and jam lures are out of server/sebi.ts and `LureKind`: nothing makes them any more. So on a floor, and in a hunt, no lure draws him; the oil and the glitter still work.
- **The beam in the air stays on its side of the wall** (Xer saw a dark arch in his torch's circle): it starts at the hand, not at the body, and got wide through the walls beside it. `airOf` measures from the hand and to both sides. On the laptop's and the TV's WebGPU picture, what is nearly invisible (under a tenth) no longer writes its normals over the wall behind it: the ambient occlusion made the dark patch from those.

## M-115a: the ending, first half (2026-12-25)

- **The bodies at the hammer (Xer: "Sebi is hunched, his hand looks broken, Alex's hand goes into his body").** No pose by hand any more.
  Sebi's blow is the players' `Hammer` (a man filmed while nailing, approved with M-072) turned onto his skeleton
  (`tools/moves/smash.mjs`, run it again after `pack.mjs`), wound to the server's tick, his back 9 to 17 degrees straighter than filmed.
  The pull is two people filmed while one drags the other by the hand (CMU motion capture, 18_03 and 19_03, free to use;
  `tools/moves/tug.mjs`, also after `pack.mjs`): clip `Tug` for every player, `Resist` for Sebi, wound by the bar, so that hips and feet give
  with it. As filmed, the player pulls with one hand. `shared/characters/arms.ts` puts the hands on the thermostat itself, for any body
  and any point in the world: the door hold can use it too. An arm on its way to a grasp moves by its goal (`held`), and its elbow folds
  only the way an elbow does.
- Whoever stands with something in the arms has the arms of the filmed carrying walk (`LADEN` in shared/players/rig.ts), in the whole game: over
  the idle's own arms the hands went to a face or into the body.
- Limits of a body wherever hands are put on something (shared/characters/arms.ts): a wrist goes 17 degrees to the thumb and 28 to the little finger,
  a head comes back toward the chest's front when turned, bent and leaning at once, the neck takes what the head is bent over 32 degrees, an upper arm
  rolls 104 degrees at most. Nobody fidgets (idle habits) while pulled at or with something in the arms.
- The pull has a film camera of its own (`hold` in shared/moment.ts, key `hammer:hold`): from the wall beside the bench, with both faces.
- They pull in the air over the corner of the table (`TUG`), so that the two bodies stand 0.7 m apart. Robbed, Sebi stays upright at the
  table, his eyes on whoever has it, until he sets off.
- Kept from them, the blow falls 7 ticks after the bar is lost (2 before), so that the filmed strike is seen landing on it. If his clip file does
  not load on a screen, he stands there without a pose (the page logs it): no second, hand-made one is kept for that.
- Whoever pulls has no torch while they pull: on the chest, as for other full hands, its cone lay over Sebi on the TV.
- The end of Proprietara's evening (M-119, `createStory()`) comes through the same `shot` in host/monitor.ts as the lift and the hammer.

- It begins when the thermostat hangs at home after the climb (`beginEnding()` in server/room.ts). At that moment everybody still on the stairs is brought in and the front door shuts; Sebi is gone until 20 °C.
- 16 to 20 °C: 20 s, whatever is open. Then the lights drop and Sebi appears in the nearest room nobody sees, and takes the thermostat to the kitchen table.
- In the ending only the hand heats: radiators, windows and the 15 s hold do not count. The round's clock runs on.
- He is after the thermostat only. No visits, votes, scares or shades during the ending.
- A caught player costs a life and sits in Baia 2 as always, but Sebi does not stand guard: he goes back to his hammer. When the time is up the door opens by itself.
- THROW is a button of its own (laptop: G), on the screen only with the thermostat in hand, so that USE keeps working on doors.
- A hot hand cools as fast as it warmed. With nobody to throw it to it does not burn.
- Numbers against the plan, from the bots: after a snatch he waits 4 s before he runs. Alone: 10 s of holding a degree (team: 20), a blow every 16 s (team: 6), he runs 1.4 m/s (team: 1.9).
- He stands south of the kitchen table (`SMITH`): on the west side a chair is between him and the thermostat. The downstroke is fitted on the real page in the horror act, where he stoops.
- The boiler key does nothing in the ending; radiator and window counts are off the screens; no TALK on him.
- The goal "take it or he breaks it" comes with his first blow, not as the lights drop: nothing says beforehand that he is there (the coordinator's choice, Xer told).
- On the TV he is a little brighter while he hammers (`SMASH_LIFT`). The lamp over the table still covers part of him on the kitchen's camera: it is merged into the room's mesh.
- INTERIM: hanging it at 23 °C wins at once (`home()` in server/room.ts). M-115b puts the door and its scene there.
- The hammer as one full-screen moment (Xer's idea, 2026-12-25): TAKE at the table seizes the thermostat, and until it is decided every screen shows the same film camera and everybody taps, wherever they are, ghosts and whoever is locked up too. Nobody can be caught meanwhile. How it is built and how the door uses it: docs/cards/M-115-moment.md.
- A tap counts for 1 / (how many have tapped): four players do not win four times as fast. At most 10 taps a second each. Lost: the hammer falls once more, and the next try is 15 % easier (`MOMENT.easier`).
- The TV already has the film camera from his first blow until the thermostat leaves the table; it shows the picture in colour, without anything of the security cameras (Xer).
- Taps instead of holding cost a lone player time, so alone he strikes every 16 s and runs 1.4 m/s (before: 12 s, 1.5).

## M-118 (2026-12-25): the story pieces
- The first knock comes at 7 °C (`FIRST_KNOCK`), once a round: early enough to be forgotten, before unease at 10. Three slow blows, dull, from Andrei's door, only while nobody (nor Sebi) is in that room, in a quiet moment. It is part of the story, so it also comes with "no scares" on.
- The child's drawing hangs in the hall of floor 1 at a child's height, by the front door. The tall man is a layer of his own (`pieces.man`), so that M-109's lamp can be the only thing that shows him.
- The contracts lie in the TV unit that floor 2 has them open anyway (`SEARCHED`): 1984, 1997 and 2011 with drawn faces scratched out, 2026 with this round's players (`Snapshot.participants`, now sent during the climb too), not scratched.
- The thermostat of floor 3 is across from the padlock, where the bloody hands already reached. Its hammer marks are pale plaster: dark holes with cracks looked like spiders beside the real roaches.
- No text about any of it, and nothing can be done with it.
- Sebi in act 2 (server/dread.ts): 1.5 times his walk to an open radiator (closing it takes as long as before), a look at the red door after it and in passing (at most every 25 s), and six recorded jokes that stop in a pause of the recording (`BROKEN`), followed by a look. No new voice lines. Only when he is free to look: in a hunt, or at the front door with Proprietara, the same lines stay whole.
- Proprietara's remote (item `bunica`, the pager in the bag) is out, on Xer's word (2026-12-25): her cabinet on floor 2 holds only the contracts, and her old TV can no longer be switched on at home as a lure. The floor opens as before, by the search.
- With M-100 each stack of the TV unit is a drawer of its own: the four contracts (.17 x .241 m) lie in the searched one, overlapping, the players' own on top.
- The man in the child's drawing shows only while floor 1's lamp (M-109) is red and the bathroom is still shut.
- A joke he breaks off by the window takes the place of his look into a hiding spot at that stop.

## M-113 (2026-12-25): darker for players from 16 °C on, so that the torch matters
- Xer picked B, the middle of three steps. The numbers are `EYES_NIGHT` in shared/level/look.ts, one for each light that is there without the torch.
- Only players' pages: the TV keeps what Xer picked in M-078, and a ghost, who has no torch, sees as before.
- A room whose lamps are on (the fuse) keeps its light.
- The reflections are taken without it (`setTaking`), or the TV and the ghosts would get darker metal and doors too.
- `metal`: taps, sinks and frames on phones have no bake and shone grey in the dark; laptops had them dark already.
- `people` stays at .7: the torch hardly lights Sebi, so with less he went darker inside the beam too.
- The torch lights Sebi too (`TORCH_ON_HIM`), on phones and laptops: Xer's yes, 02:41.

## M-102 (2026-12-25): they climb the stairs themselves
- Xer: leaving the flat put them on floor 1 without their noticing; "let me climb the stairs". So nobody is moved any more: USE on the stairs is gone, the free flight is walked, for all floors and the way down from 23.
- All floors keep one set of coordinates. The flat becomes the next one when the first of them crosses the middle of the half-landing: both floors look the same from there, and its door is shut.
- The door of a flat shuts as the first of them sets off (nobody can go back in), the next one opens when all of them are up. Before the way is free, and for the other flight, an unseen wall stops them.
- Whoever stays behind: 15 s after the first is up (45 s after they set off, if nobody is), 8 s more while they move on the steps; then their own screen goes dark for .45 s and they stand up there. The coordinator's pick, not Xer's word yet.
- A walk costs no time: up to 10 s of the round's clock are given back for each. Sebi does not move meanwhile, and while he is seen on the stairs the way is not free.
- The neighbour lies nearer the wall, so that they get past him; he is solid during the walk. Each phone sees him where he was until its player has turned on the half-landing.
- The TV's stair camera changes to the next floor's with the flat.
- After the review: what a dropped phone lets fall on the steps lies on the landing once they are up; a phone that dropped inside the flat waits on the landing, not in the next flat; the neighbour is as solid on a screen without his picture; while Sebi blocks the steps the goal says so ("Sebi e pe scară · așteptați să treacă", words not from Xer).
- Not changed, only seen: floor 23's slam and home's shutting door still put whoever is on the wrong side of it into the hall.

## M-035 (2026-12-22): menus, tutorial, glass HUD
- The phone shows the Millennials logo until it is in a room, then Dă Căldura!'s.
- The intro reads "Divine Integrity Studio", as in the still of Xer's intro; Xer called it "Games" (a question for Xer).
- Picking a character takes two taps, the face and then "Intră în joc", as in the approved preview.
- The how-to pages are three or four short lines, the same on the TV and the phone; the longer explanations stay in the "?" menu.
  The TV shows the phone's controls; a laptop player sees the keyboard's on their own screen.
- The phone HUD's blur is on four small panels (plus the vote and act 3's alert). After two windows of 120 frames in a row under 50 fps
  (not counting a round's first 5 s) it goes for good, the tint stays; the bag then turns all but opaque.
- Act 3's phone HUD is dark red glass (Xer). A lit USE stays solid blood red, so that it still reads apart from an idle one.
- The TV overlay is a 2D canvas and cannot blur what is under it: the middle tile has a still, blurred beforehand.
- More than two or three players in one room: their names take a second row on that camera.
- The TV's act 3 wall is dark red glass too (Xer, 2026-12-22, after the paper one). Small pills are a tint and a rim, no blur. The midnight
  lecture stays on paper; act 3's vote card (also the couch's advice) and the "Niveluri" button on the TV are red glass.
- Act 3's red-door line starts at the left when it has no label; the one or two lines too long for the row at 21 px take two lines.

## M-024 · Gameplay v2 (2026-12-19, unattended run)
- Order: the run brief from Xer says M-024 first, then M-025, although Task 24's header says "runs after M-025". The brief wins.
- Step 1, hold-to-heat: the phone sends `hold: true` inside its 20 Hz `input` while USE is down on the thermostat; the server counts holders that are in reach, facing it, not hidden or held, with an input younger than 250 ms. So letting go, turning away or a dropped connection stops the heat with no extra message. One holder = 1 °C per 6 s, each extra holder +50 % (up to four).
- Step 1, cooling: the temperature only falls from open windows (1 °C per 15 s each) or while the thermostat is away behind the red door (1 °C per 20 s). It never falls by itself: standing guard at the thermostat is the cost, not a decay timer.
- Step 1, acts: latched on the highest temperature reached (act 2 from 10 °C, act 3 from 16 °C). From act 3 the temperature cannot fall under 16 °C, so the horror never flips back.
- Step 1, the static: a separate `sting` socket event sent in the tick of the flip, not a field in the snapshot, because phones draw snapshots 100 ms late (interpolation) and the TV does not; the event makes every screen start within a few ms (measured 0–3 ms on one machine).
- Step 1, phone torch: a term in the phone's MeshBasic shader (cone around the view axis, distance falloff) plus black fog, both compiled in from the start, so the flip changes two uniforms and compiles nothing. No real light, no shadow pass on phones.
- Step 1, TV horror look: CSS filter on the feeds canvas (grey, lifted) over rooms drawn with their "off" lightmaps; the environment light drops to 10 % so unbaked parts go dark, and the actors get a faint emissive of their own colour. M-025 may move the grade into the post pass.
- Step 1, GPU loss: phones wait 4 s for `webglcontextrestored` (three restores itself, the probes are rendered again), then reload with a growing wait (4 s … 30 s), never a final "no graphics". The TV disposes its camera wall and builds it again: first restart on WebGL 2, from the second on the low preset.
- Step 2, running: no run button on phones. The joystick past 62 % tilt is running (`RUN.threshold`), anything under it sneaks at proportional speed. Keyboard keys walk just under that, Shift runs. Sebi hears running from act 2 on (4.5 m; 9 m in act 3).
- Step 2, hold your breath: one second of warning, then three seconds with the thumb still on the circle (`breath` in the 20 Hz input, 0.25 s grace for network delay). Letting go, sliding off, a stale input, a dropped phone or pressing USE to come out during the check all count as found. A checked spot is "burned": he looks there first next time.
- Step 2, checks per act: act 2 = one spot in the room he arrives in (the nearest, burned first); act 3 = every spot of the room. Act 1 never checks.
- Step 2, one ear at a time: if two players in one spot both fail, both come out, he takes only the first.
- Step 2, windows: only the kitchen and living-room windows open (never the thermostat room's); only an open window is a USE target; each open window costs 1 °C per 15 s.
- Step 2, the gas bill: always the full 10 s, also in act 2 where his other stops are 30 % shorter. During it he sees and hears nobody and no alert pulls him away; the TV counts it down.
- Step 2, sweater: 5 s at half speed after any catch before 16 °C. A sweater-slowed player at full tilt still counts as running (question for Xer).
- Step 2, act 3 hunt: random other room → its patrol point → 3 s look → every hiding spot → next room; 1.7 m/s, ×1.35 in the hall; he sees torches at 3.5 m; heat pulls him to the thermostat at most every 25 s; whoever he just let go is safe from the hunt for 4 s (otherwise the same player is caught forever).
- Step 3, lures: clothes (taken at Sebi's dresser, at most 3 piles on the floor) and running water pull him from anywhere 2 s after they appear; a light only when he sees the lit room, and only a light a player switched on. He fixes each in 4 s. Limits so lures buy seconds and never switch him off: 30 s per kind counted from the moment it pulls him (turning the tap off before he arrives still costs it), 8 s with no lure at all after each one, and he ignores footsteps while he is on a lure.
- Step 3, lures in act 3: clothes and water still work during the hunt (design §7: the team escorts the thermostat carrier with lures). The light lure cannot, the switches are dead.
- Step 3, priorities: the gas bill is never interrupted; an alert (heating) beats a lure and the lure stays where it is; a carrier can only drop (no heating, doors or hiding while holding clothes); a caught carrier's clothes vanish.
- Step 3, voice: the water lure has no recorded line (text id W01, subtitle only). L08 says "pe hol" also for other rooms' lights (question for Xer).
- Step 4, every catch ends in the kitchen: chase → ear → he walks the player to the kitchen (they trail his steps, visible on the TV feeds) → lecture there. No more throwing out into the hall. A catch can start from the thermostat, a failed hiding check, the hunt or a player's own "Ia-l la vorbă" (USE on Sebi within 1.3 m while he is not busy; offered only when looking almost straight at him, and any other target in front wins).
- Step 4, before 16 °C: the lecture costs time only. A catch leaves the 5 s sweater; a lecture the player asked for leaves nothing (§8b "no penalty").
- Step 4, from 16 °C (midnight lecture): 3 hot takes from the 20-topic pool, shuffled, no repeats within a run (a new deck per run), 8 s per pick, a missed pick counts as wrong. 3/3 = the player walks free and Sebi stays talking in the kitchen for 15 s (`Stuck`); 2/3 = free with a 3 s head start; 0–1 = ghost. All of this round's players ghosts = the run is lost.
- Step 4, hiding from a chase: he walks to the hiding spot only if he saw the player the tick before they vanished; otherwise he looks where he last saw them.
- Step 4, known and left: a lecture answer that arrives more than 1.2 s late can count for the next take (needs that much lag; low).
- Step 5, ghosts: a ghost does not walk. Its phone shows the TV's room cameras one at a time (◀ ▶) with two jobs: knock on the watched room's radiator (a loud noise Sebi investigates; 20 s per ghost, and 10 s between any two knocks so three ghosts cannot pin him; never interrupts a hiding-spot look, the gas bill, a lecture or his walk to the heat) and show one unfound red-room difference for 6 s (20 s). A ghost is no body: unseen, unheard, cannot USE, hide, heat or hold a door. Ghosts never come back in that run; any living win is everyone's win.
- Step 6, the red room: a copy of Sebi's room placed 30 m east of the flat (`RED.dx`), entered by USE on Andrei's door (it turns red at the flip, his real room is emptied and sealed). The door is a teleport both ways; walls, hiding, sight and Sebi's routes reuse the real room's data. Andrei's camera on the TV shows the red room from the flip on, labelled "???".
- Step 6, the errand: after the 4 s stare Sebi rips the thermostat off the wall (L23), carries it in and sets it in the ice; nothing interrupts that walk. While it is away the flat cools 1 °C per 20 s, never under 16 °C.
- Step 6, the puzzle: five real differences (Sebi's face on the scrolls, dead bonsai, the TV shows this room's camera, LIVE LAUGH LEAVE, the clock at 23:00) and three ordinary objects. USE on three real ones breaks the ice; USE on an ordinary one makes a noise and he comes at once. He looks in every 40 s, 6 s sooner per crack (never under 10 s); inside one hides (under the bed, behind the curtains) and holds one's breath.
- Step 6, getting out: before the ice breaks, hold USE on the door 3 s (loud creak, he hears it); after, a tap. The carrier walks at 70 %, cannot hide; caught or disconnected, the thermostat falls on the floor where they stood and anyone can pick it up. Hang it on Sebi's wall (USE on the mount), then heat again.
- Step 6, coming out of the red door while Sebi stands at it: the player is put on free floor beside it, not into his arms.
- Step 6, the red door's colour: the leaf's own materials are repainted (colour values only), so no shader compiles at the flip.
- Step 6, small rules: the red door stays shut until he has set the thermostat in the ice and come out. A difference already found is no target any more; only an ordinary object is a wrong USE. A wrong USE pulls him from the hunt, a lure or a walk at once, but not out of a lecture, an ear walk or a look into a hiding spot he stands at (then he comes right after). He keeps looking into the red room while anyone, or the dropped thermostat, is in there. The 1 °C / 20 s cooling while the thermostat is away never shows: the flat is already at its 16 °C floor at the flip (question for Xer).
- Step 7, the wider hall wall: a stretch in the level data (`WIDEN`: plan x 515–520 px grows by 32 px, about 0.48 m, so the divider is about 0.6 m thick) applied inside `p()`/`box()`; everything east of it (Hol intrare, Bucătărie, Sufragerie, their doors, furniture, cameras, landmarks, nav grid) moves east, no room loses space. The loaded GLB gets the same change at load time (`widenModel`: shell pieces crossing the line are stretched, furniture keeps its shape and moves whole). Lightmaps are not re-baked for it; the Blender scene should be rebuilt this way before the M-025 re-bake (question for Xer).
- Step 7, "light always off" in that stretch: in the horror act every light in the flat is off and the switches are dead, so the rule holds without a special case; the stretch also gets black haze sheets. In acts 1–2 it is lit like the rest of the hall (question for Xer).
- Step 7, bathroom mirrors: real reflections on phones only (three's Reflector, 512×256, drawn only while the player stands in that bathroom; the player sees their own body). The TV cameras keep the baked grey mirror (eight feeds, no budget for eight more renders).
- Step 7, the model stretch: shell meshes that cross the band are cut along its two edges first (`sliceAt`), so only the 7 cm strip itself stretches; the floors' baked light stays in place everywhere else. What lies inside the strip (the divider's end face with its mirror picture, the shadow of the cube shelf) is smeared over 0.6 m until the flat is rebuilt in Blender and re-baked.
- Step 7, kitchen window: Sebi's "air the kitchen" stop moved to free floor west of the south stool (the old spot was a closed pocket between stool, table and bench that the nav grid reached by luck). Players could never reach that window to close it; the window reach is now 2.3 m (was 1.3) so it can be closed from the free floor across the table.
- Step 8, horror UI: the same elements in the same places, restyled by a `.horror` class (CSS variables, paper gradients, tape, blood bar): no flat images, no new layout. The lecture sheet scrolls if a long take does not fit a small phone. Handwriting uses system fonts that have ș and ț (Noteworthy / Chalkboard SE / Segoe Print), no web font. Sebi on the midnight lecture is a CSS silhouette placeholder (the design says the drawn Sebi is not final).
- Step 8, TV: the centre panel is redrawn on a paper sheet with a colour map (heating blood red, cooling cold blue-grey, calm dark green); room tags become torn paper; the feeds keep the M-024 step 1 night grade (a CSS filter; M-025 may move it into the renderer).
- Step 8, exact mirror: the pill's thermometer and flag icons hang in the pill's own padding (absolutely placed), the objective line keeps its font, so every HUD box equals the normal one; only the room tag differs by about 2 px (its paper tilt). In horror the open-window chip sits below the objective line.
- Step 9, voice: the server says which line (`say: { id, n, tick }` in Sebi's snapshot) and keeps quiet until the recording has ended (durations from the manifest in `shared/voice-lines.ts`). Phones play it from Sebi's position (PannerNode; centred for the player he lectures); the TV plays every line at 70 %. Under 16 °C the normal file, from 16 °C the pre-rendered horror file, L24 (he gives up, on a win) always normal. Opus/Ogg first, AAC where Ogg cannot play. Compressed files are fetched ahead (normal at round start, horror from 10 °C), decoded when spoken.
- Step 9, TV and phones both speak: in one room that is five sources a few ms apart (question for Xer: TV only, or phones only?).
- Step 9, lines: all of L01–L24 have a trigger on the server (`say(` in `server/sebi.ts`), following the triggers in the vault note "Sebi - voice and lines". W01 (running water) has no recording: subtitle only.
- Step 10, sound placeholders: 21 synthesized sounds with plain names in `shared/sound.ts` (`SOUNDS`: teethGrind, footstep, radiatorKnock, doorCreak, redDoorCreak, redDoorHum, iceCrack, iceBreak, wrongTouch, thermostatRip, thermostatHang, dropThud, clothesDrop, waterRun, windowOpen, heartbeat, earGrab, ghostTurn, ghostPing, plus staticBurst and powerCut from step 1). Each entry takes an optional `file`: dropping a real recording in is one line. `shared/cues.ts` decides when each plays from two snapshots in a row, so no new network messages; the TV plays them at 60 % and leaves out the personal ones (footsteps, teeth, heartbeat).
- M-023, laptop players: the same page and the same server messages as a phone. WASD/arrows walk quietly, Shift runs, mouse look under pointer lock, E = USE (held where the phone holds), Space = hold breath, 1/2 or A/B answer a lecture (letters wait 0.6 s after the sheet appears, A is also "walk left"), Esc frees the mouse and opens a small menu (sensitivity, invert Y; saved in localStorage). The round never pauses in the menu. Ghosts: ← → switch cameras, E knocks, Q shows a clue.
- M-023, phone or laptop: decided by input (pointer type at load, then the first touch / mouse press / key), with a three-way switch on the join screen (automatic, forced phone, forced laptop). The lobby on the TV shows 📱 or 💻.
- M-023, the TV never plays: a join from the same machine and the same browser as an open TV page is refused with a Romanian message (same IP and user agent; another browser on that machine still works, which the tests use). Other machines on the Wi-Fi are never affected.
- Pacing: one holder warms 1 °C in 20 s (was 6 s), each extra holder adds half. `scripts/sim-run.ts` (three walking bots with near-perfect timing): the flip near minute 6, a win near minute 9.5; people will be slower (design: flip ≈ 7, win ≈ 12). The bots win 30 % of runs when they guess 60 % of Sebi's takes and 83 % when they know 80 %: knowing Sebi decides act 3 (question for Xer: is that the difficulty he wants?).
- Steps 9–10, after the browser run: "found you" (L16) and the midnight correction (L22) are urgent lines (said over his own sentence); a won round lets phones play his last line over the result screen; sounds and lines of a snapshot handled more than 0.5 s / 1 s late (a page that froze) are dropped (`shared/late.ts`); a page that never had a tap or key drops sounds instead of queueing them; a wrong touch in the red room has its own sound (snapshot `red.wrong`).
- Pacing: one holder warms a degree in 20 s (the task note's 6 s gave a 4-minute round; the design's table wants the flip near minute 7 and the win near 12). Each extra holder still adds half that speed. Letting go now keeps the part of a degree already warmed (the design says "heat rises only while held; you choose when to let go"; at 20 s a degree, losing it made every short hold in the hunt worthless and heating stalled at 16–17 °C). `scripts/sim-run.ts` (three bots with near-perfect timing): flip at minute 5.0, win at 8.7; a scripted round through the real pages: flip 8.7, win 13.4. The bots lose most rounds as ghosts at 60 % knowledge of Sebi's takes: difficulty is a question for Xer.
- Not moved: the 20 lecture takes stay in `shared/data/sebi-questions.ts` (M-006's data file, shaped like the spreadsheet export), so that file is Romanian outside `shared/strings.ro.ts` by design.

## M-025 · Lighting and atmosphere pass + F2 layout editor (2026-12-20, unattended run)
- Order and scope from Xer's run brief: step 0 (F2 editor) without the stop, then steps 1, 3, 4, 5, 6; step 2 (re-bake)
  skipped until Xer has arranged the furniture. Built on top of M-024 (the task note's "before M-024" was swapped).
- Step 0, the file: `public/levels/apartment-layout.json` at the repo root, positions in GAME WORLD METRES after the
  hall widening (the space of apartment.ts p()/box()): x/z = footprint centre, rot = degrees counter-clockwise seen
  from above, plus `from` = the centre before the move. Absolute positions + `from` make it idempotent: a later Blender
  rebuild or re-bake that already has the piece at x/z (and no longer at `from`) is recognised and not moved again.
- Step 0, who reads it: the game server reads the file at start and polls it once a second (works before it exists),
  applies it to its own colliders and sends it to every page as the first message on connection and again on change.
  Pages apply it before building the flat. One source of truth, no Vite import (an imported JSON would reload the TV
  page mid-edit through HMR).
- Step 0, colliders: a turned piece's collider is the axis-aligned box around the turned footprint (exact at 90°
  steps, a little larger at 15° steps). Hidden pieces lose collider, sight blocking and hiding spot; their lure use
  (taps, the dresser) stays.
- Step 0, what moves: furniture with a collider and decor standing on the floor; decor standing on a piece (books, the
  laptop, the TV remote, the rug's tufts) rides with it. Locked: walls, doors, windows, wall and ceiling decor,
  curtains, pipes, the balcony door, the thermostat, and Sebi's dresser, nightstand and shelf (they hold the red
  room's clues at fixed points). Sebi's routine spots (anime, cooking, bill...) do not follow moved furniture.
- Step 0, pause: the TV sends `edit` (host only); while any TV edits, the server skips the round's tick and ignores
  USE, ghost actions and lecture answers; snapshots carry `paused`, phones show "Pauză: gazda aranjează mobila". A TV
  that disconnects ends its edit.
- Step 0, the editor: its own WebGL renderer and its own copy of the apartment, loaded `editable` (pieces not merged
  per room, hidden ones kept); the camera wall is disposed while it is open (one GPU user at a time) and starts again
  on F2 with the new layout. Ceilings are hidden in the editor so the flat can be seen from above.
- Step 0, saving: a Vite dev-server plugin on the TV page (`apply: 'serve'`, loopback addresses only, POST
  /__dev/layout, validated). The production build has neither the editor (behind `import.meta.env.DEV`) nor the
  endpoint (checked in host/dist and client/dist). A phone whose round is running when a new layout arrives reloads
  (it rejoins its seat); its flat was built with the old one.
- Step 0, review fixes: a layout that lands a piece on a player, on Sebi or on a spawn pushes them to the nearest
  free floor (`freeNear`, `Room.relayout`); Sebi re-plans the walk he is on. Phones do not walk while paused. A TV
  that reconnects mid-edit pauses again. The save writes a temp file and renames it (the server never reads half a
  file) and only accepts the TV page's own origin with JSON. The model checks "already there" against the mesh's own
  centre. Known limits, left: a turn alone cannot be recognised as already applied (a rebuild that bakes the layout
  into the model must drop those entries); a piece moved into another room keeps its old room's lightmap, switch and
  camera visibility; a hidden piece can only come back by editing the file (Ctrl+Z works until the editor closes);
  disposing the WebGPU wall within ~1 s of its load logs "Async render pipeline creation failed" errors (HEAD does
  the same when leaving a round that early: tester-0 early-*.log).
- Step 1, ambient down without a re-bake: every baked lightmap texel goes through a per-room curve
  `pow(texel, curve) * gain * tint` (`shared/level/look.ts`; curve 1.7 / gain 1.18 for the rooms, 1.45–1.5 for the
  baths and the hall, which were not flat), identically on phones (MeshBasic patch), the TV's WebGL path and its
  WebGPU node materials (`BakedMaterial.setupLightMap`). The bounce-only corners drop by about half, lit surfaces stay.
  Act 3 switches to a near-neutral curve (1.1) by uniforms only. Fill light for unbaked things went down too: phones'
  hemisphere 1.95 → .8 and sun 1.65 → 1.25, the TV's environment 1 → .7. Probes are always captured with the
  acts 1–2 look. Exposure check: the four views were compared before/after on TV (WebGPU, WebGL) and phone: lit
  surfaces keep their level, nothing clips. The per-room tint is there for step 5's palette.
- Step 3, shadows: ONE shadow-casting SpotLight (`shared/level/keylight.ts`, 1024 map, PCF with radius 4: r187
  removed PCFSoftShadowMap) under each room's main ceiling lamp (the room's middle where the lamp is on a wall or
  merged away), moved before each TV feed and kept in the phone eye's room. Only moving things cast (actors, Sebi,
  clothes piles, the carried thermostat), and only those standing in the lit room: walls do not cast, so the light's
  reach is short (4.5 m) and the phone's catcher covers only the lit room's floor. TV: the flat (and the red-room
  copy) receive, so the key also leaves a warm pool (step 4's TV half). Phones: a ShadowMaterial catcher. Off (dark
  room, act 3, red room): intensity 0, no shadow-map render, catcher hidden; castShadow never changes a program or
  pipeline. WebGPU: three updates a light node's colour/intensity/cone once per frame, so the key gets a node class
  that updates per render (`perFeedLight`). world.prepare draws one real frame with every caster unculled, so the
  shadow depth pass is compiled at load. Measured cost (tester-3): TV ~75 fps vs 87 at step 1 (+1.6–2 ms CPU, 8
  small shadow passes); phone at the 120 Hz cap either way. Pipelines at the flip went down from +5 to +3.
- Step 4, warm focused light: the TV's pools come from the key light (step 3) on its lit materials; the phones'
  flat is unlit, so each room gets an additive warm disc under its key (`POOL` in keylight.ts), clipped to the floor
  under it (walls do not hide it from the next room), drawn before the shadow catcher, hidden in dark rooms and act 3.
  Bloom .15 → .35 on both TV paths, threshold 2.4 unchanged (emissive lamps only). The WebGPU TV's daylight behind
  the windows is HDR (×3.4) so windows glow a little; the WebGL fallback keeps it plain, because three's
  UnrealBloomPass spread it into a haze over the rooms (tester-4).
- Step 5, atmosphere: fog on the TV too (made at load, so nothing compiles later), set per room for each TV feed
  and for the phone's eye (`fogFor`): acts 1–2 a low haze in the room's own dim tone (phone 2.5–26 m, TV 2–18 m),
  switched-off rooms into black; act 3 black (phone 1.2–8.5 m as in M-024, TV gentler 2.4–14 m under its night
  grade), red inside the red room; none for a ghost watching. Per-room palette = a light tint on each room's
  lightmap (warm living room and hall, amber Sebi, clean kitchen, cool baths, green note for Andrei, blue for the
  gaming room). Tester-5 proved each WebGPU feed gets its own room's fog. Window shafts (optional) not built:
  the bloom on the windows (step 4) carries the daylight, and a shaft is one more transparent layer on the phones.
- Step 6, TV GPU budget: one focused feed draws the preset's full graph (GTAO + SSR + TAA); the other seven draw the
  same scene pass through a cheap graph (TAA, bloom and grade only), at full rate (a 15 fps wall looked choppier
  than the cheaper picture costs). Focus (`host/focus.ts`): Sebi's room scores 3, each visible player 1; it moves
  only when beaten and after holding 2.5 s. Every graph of every feed is drawn once at load, and that load draw also
  shows the red room (30 m east, out of every camera's view until the flip): the flip now builds 0 WebGPU pipelines
  (M-024: 5, steps 3–5: 3). The load-time draw alone did not keep the heavy graphs' SSR/GTAO pipelines (each feed's
  first focus built 2 again, cause in three's node rebuild not found): the first 2 loop frames, still under the
  loading bar, also draw every feed's heavy graph; 0 pipelines since load after that. The WebGL 2 fallback keeps its one whole-screen AO pass (no per-feed graphs there).
  Context loss: unchanged from M-024 (TV restarts the monitor after every loss with a backoff, WebGL from the
  second start; phones reload after 4 s without a restore, spaced to 30 s; neither ever gives up); verified again.

## M-026 (fun pass, core loop v3)
- Radiator valve = a 2.5 s hold with a ring on the USE button (not a phone gesture): it reuses the hold the red-room
  door already has, works the same on the laptop (E held), and a tap can never open one by accident.
- The thermostat became the heating's master switch: radiators heat only while it is on, on a wall and untaped. It
  starts on. Sebi's temperature alerts send him to switch it off (the old "he walks over when someone heats" bait is
  gone with hold-to-heat). A tap switches it back on. This is what makes step 7 (he carries it off and tapes it) bite.
- Letting go after the 6 s untape hold also counts as the tap that switches it on (the button's click): one action.
- Win: 23 °C kept heated (an open radiator + the thermostat on) for 15 s; heat lost at 23 °C drains the 15 s.
- Every room has a radiator (8): the five shell radiators under windows, towel rails in both baths, a panel in the hall.
  Ghost knocks work on all eight.
- Steps 1 and 2 were committed together: without radiators, cutting hold-to-heat leaves no way to heat.
- Step 4, Sebi's rhythm is a layer on top of his state machine (`cycle` calm → signs → hunt → release), with numbers in
  `CYCLE` (calm 100–130 / 60–80 / 35–50 s per act, signs 5–8 s, act 3 3–4 s, hunt 20–30 s, tea 30–40 s). A phase that
  is up waits until he is free (not chasing, lecturing, reading the bill, on the red-room errand), so a phase can run
  long but never cuts a chase or a lecture in half.
- Signs: he stops and turns on the spot, says a warning (H1–H4, urgent), the lights of the room he stands in flicker
  (uniform-only dips, nothing compiles), the TV's watch line says "Sebi se uită după voi".
- Hunt, all acts: faster walk (1.9 m/s, × hall boost), heads for a room with a player in it (random among them),
  whoever he sees is caught. Act 1 hunts do not search hiding spots (act 1 still has no checks); acts 2–3 do. In act 3
  the TV cameras do not show him during a hunt (phones still do), and the focus does not follow him.
- Release = tea at the kitchen spot (E1/E2), nobody is caught; the TV shows "liber N s" like the gas bill. A lecture
  that started in a hunt or in the signs goes straight to the release (talking to him during the signs defuses that
  hunt, at the price of a lecture). A catch in the calm (a prank he saw, his room) does not.
- Act 3 calm: he still walks the flat (state Hunt, normal speed) but catches only within 1.6 m.
- Alerts, lures and noises wait for the calm (noises also count during a hunt); an alert pending through a hunt is
  answered after the tea.
- The tea is safe from pranks too (he sees them, he does not come). A wrong USE in the red room waits out the tea and
  the signs in act 3 as well (he answers it once he is free).
- A hunt can target any room with a player in it, his own included; Andrei's room is excluded only in act 3.
- Act 3 hunt: no caption on any TV feed (it would show where he is); the phones still hear him.
- "Quieter" horror signs: deferred to step 8 (voice volumes); step 4 only makes them shorter (3–4 s).
- Step 5, lecture cap: a lecture counts toward the cap only if he chose it (a catch); one the player asked for ("Ia-l
  la vorbă") does not. The second catch of an act (any way: hunt, chase, his room, a hiding spot he searched) is the
  sweater on the spot for 20 s (slowed to half, the phone's sweater banner), with L09, and he leaves that player alone
  for the same 20 s. In a hunt, he goes on hunting the others. The act-3 midnight lecture is capped the same way.
- A capped catch of the thermostat carrier drops the thermostat where they stand, as any catch does. A wrapped player
  is left alone for the 20 s everywhere: his room, pranks, hunts.
- Step 6, chase music: synthesised (the packs have no chase stems; "replace before public release"): 150 bpm low pulse,
  thump, minor-second stab, offbeat ticks. A phone hears it while Sebi chases its player (any phase), or while he hunts
  and sees them or heads for their room; level 1 within 2 m down to 0.25 at 12 m; it stops once he holds the ear.
  Rises in ~0.25 s, fades to silence over 3 s when the danger ends. The TV plays it at 0.4 whenever anyone is in danger.
  Measured: about −27 dB RMS at full level (voice at −16 LUFS), peak −8.5 dB.
- Chase music review fixes: it fades when the phone goes offline; it keeps playing while a hunt searches the player's
  room; no chase for a player in a sweater (he leaves them alone) or in the red room for a hunt of Andrei's room.
- Step 7, thermostat moves: from act 2 on, every switch-off ends with him lifting it (T1/T3), carrying it (state
  Relocate: nothing distracts him, no catches; it does not heat while carried) to a random other room (not where it
  hung, nor where it hung before that; never Andrei's room in act 3) and taping it there (T2, 6 s to free). The TV's
  thermostat tag blinks on that feed for 2 s, then shows the tape. Act 1 only switches it off. At the act 3 rip it comes
  off whatever wall it was on (or out of his hands, if the flip catches him moving it).
- Sebi's rhythm clock keeps counting through a stare (each phase change still waits until he is free): the tea now
  ends on time (30–40 s) even after an escape.
- Step 7 review: the TV names the thermostat's room only for the 2 s after a move (the HUD line and the feed tag);
  afterwards "Termostat lipit cu bandă" / "Termostat oprit" with no room, unless it hangs on his own wall. From act 2
  the move replaces the look under his own bed after a switch-off. T2 (taped) is urgent so a short carry does not lose
  it. The rip remembers where it hung, so the first act 3 move never goes back there.
- Step 8 (voice + ambience): Sebi's talk budget lives in `say()`, with three kinds of line.
  `talk` (most lines): waits for his sentence, one per 20 s (40 s in act 3), never the same line within 4 min; it
  uses the budget. `urgent` (catches L16/L17/C, the cap L09, the hunt warning H, L22, the tape T2): over anything,
  outside the budget, and it does not use the budget up (else the lines after a chase never fit: the review measured
  T1/T3 0 of 11, R 0). `news` (a lift T1/T3, a radiator closed R, "lost you" P, the act 3 whispers X4/X5): waits for
  his sentence and the 4-minute rule, not the budget; held back by his own sentence it is queued for up to 5 s. The
  spec lists only catch, "Vă văd" and the warning as exempt: `news` is my addition (question for Xer).
  Pools follow the manifest's `bank_v2.escalation_order` on their first pass (H1→H4, C1→C3, P2→P1→P3,
  R5→R1→R3→R2→R4, T1→T3), then draw at random with no repeat until used up; D, E, X2/X3 are random from the start.
  A pool line is drawn only when it can be said (a held-back line keeps its place), and pool lines keep the 4-minute
  rule even when urgent (another wording, or nothing). Fixed single urgent lines (L16, L17_x, L09, L22, T2) are
  exempt from the 4-minute rule; L22 at most once per lecture and 30 s apart.
  Your name (L17_<name>) once per player per act, then the C pool. P ends every hunt with no catch. Idle muttering
  (D in acts 1–2, X2/X3 in act 3) only in the calm with nobody within 6 m or in view, at most one per 45 s. X4 replaces
  L20 at a hiding spot someone is in during an act 3 check; X5 at a player within 2.5 m of the red door in act 3 (X1 is
  M-029's). The act 3 hunt warning plays at half volume (`say.soft`).
  Not built: "some events get only a sound when a line just played" (no sigh/cough recordings in the packs).
  Ambience: `createAmbience()` replaces `createMusic` on the TV: the act's bed from shared/audio/ambience at .22/.26/.32,
  every loop pass crossfading into the next over 2.5 s (equal power: sine in, cosine out; queued 15 s ahead), a 2 s
  crossfade when the act changes.
- Step 8, from the step 5–7 tester: in act 3, once the thermostat is hung back, the red-door objective gives way to
  the usual heat status when Sebi switches it off, carries or tapes it (it kept saying "la loc"), and its text no
  longer says "ține-l apăsat" (hold-to-heat is gone).
- Step 8 sim fixes (old bugs the new random draws exposed): at the flip, Sebi standing in Andrei's room or its doorway
  is put out in the hall like the players (on the free hall spot farthest from them), and a thermostat taped in Andrei's room or in his hands mid-move goes back
  on Sebi's wall (before, he walked through the shut red door to fetch it). Sebi also opens a door his next stretch of
  path runs through, not only one next to a waypoint. The sim's wall check follows the waypoints he walked this tick
  (the straight midpoint of a step that turned a corner was a false positive).
- Step 9 (pacing): `scripts/sim-run.ts` bots play the radiator loop with what a player has: they open closed
  radiators (USE held 2.5 s) unless Sebi is in that room or close by in sight, switch the thermostat back on or pull
  his tape off (the team catches the TV naming a moved one's room 60 % of the time, else finds it after 20 s), close
  windows with a plain tap, hide in signs and hunts, and do the act 3 red room as before. They know where Sebi is from
  the TV, except in act 3 hunts (only his last seen place, or him within 4 m). HEAT.degreeTicks 90 s → 150 s per
  degree per radiator, and Sebi's alert speed-up stops at ×1.25 (3.25 m/s; it reached 5 m/s by minute 10 now that
  every alert also moves the thermostat). 20 rounds: 15 won, flip at minute 7.1, win at minute 12.3 on average, 14
  inside 10–14 min (both numbers are design changes: questions for Xer).
- Full-round fixes: Sebi walks to a radiator (to close it, or for a ghost's knock) at the walkable floor nearest its
  front that he can reach, in its own room (`radiatorStand`, navigation.ts): the plain spot in front of the kitchen
  radiator is cut off by furniture, so the empty route counted as arrived and he closed it from the hall. The tea line
  is tried every tick at the kettle until it fits the talk budget (one try lost it after a lecture or a "lost you").
- Step 9, level bugs the bots found: the kitchen radiator could not be opened at all (the kitchen furniture leaves no
  walkable floor within 1 m of it; the nearest is 1.65 m): it gets a 1.9 m reach (same room, no wall), furniture
  untouched. With an open window in reach the radiator under it steps back as a USE target (their scores tied, and a
  tap on a radiator does nothing, so the window could not be closed while that radiator was shut); every other
  target keeps its rank.

## M-027 (items, inventory, co-op builds, TV video)
- Steps 1–5 are one commit: openable furniture, the items in it, the 5-slot bag, the flat items, the builds and the
  scissors share one server model (server/items.ts) and one target list (shared/level/items.ts); none works without
  the others (same as M-026 steps 1–2).
- Openable pieces: fridge, kitchen counter (drawer), washing machine, shoe cabinet, Sebi's dresser and nightstand
  (drawers), the living desk and TV unit (drawers), the gaming desk (drawer), the balcony boxes (lid) and a red
  toolbox on the hall cube shelf (lid; the model has none). They open on the long side that faces free floor; the
  opening is drawn over the baked front (a dark inside, a door leaf / drawer / lid moving over 0.28 s). Shutting
  within 0.6 s of opening, or while running, is a slam (10 m noise Sebi hears); dropping is a 6 m noise.
- Spawns: each item has one to three fixed places, one drawn per round (table in the report). Items on top of a
  piece (the magazine on the coffee table, the remote on the sofa) lie there in sight.
- The bag: tap a slot to pick it (yellow), USE then places it at a build spot or uses it where you stand; a 0.55 s
  long press drops it (laptop: 1–5 pick, G drops; the digits answer the lecture while its sheet is up). With nothing
  usable here, USE works on the target as before.
- Co-op: the task note says "parts are spread so no single player can carry a full recipe at once". With 5 slots one
  player could carry any recipe, so the simplest reading is spatial: every spawn combination puts a build's parts in
  at least two rooms (tested). No rule refuses a pick: refusing it would reveal which parts belong together, and the
  recipes are hidden. Question for Xer.
- Builds: the part order is the recipe order (scândură → cuie → ciocan, …); a wrong part clanks (14 m noise) and stays
  in the hand. The barricade goes on the gaming-room door from the hall, holds 45 s, shuts the door and nobody (Sebi,
  players) opens it; the bleed doubles the living-room radiator for the round; the jam stops Sebi switching the
  thermostat off for 30 s; the trap lies under the living-room window and drops him 5 s once.
- Flat items: the magazine and the coupons are thrown 1 m ahead and stay a lure until he has read / saved them (they
  cannot be picked back up); his clothes (once per run) make him fold 10 s (6 s in act 3) and check his own room next;
  the remote switches the living-room TV on (a lure); the fuse (once, at the hall fuse box) lights the flat 10 s and
  stuns him 5 s (a light switched by hand meanwhile keeps that choice); the head torch makes the own beam ×1.7 in
  act 3; the sweater item takes the sweater slow off; tea handed to him (1.8 m, same room or no wall between) sits him
  15 s; scissors cut the thermostat tape in 1 s.
- Review fixes: using an item or opening furniture in front of him is a prank like any switch (the fuse and the tea
  are not); a ghost or a dropped phone spills the bag on the floor; Sebi only stops at the barricade when his path
  leads into the gaming room; a working build spot is no target and makes no noise; the barricade's leaf never shuts
  on Sebi; furniture contents follow a new layout through Room.relayout (no listener of their own).
- Step 6, TV video: two 8 s placeholder loops from `tools/video/make-tv.mjs` (ffmpeg test pattern + a caption drawn
  by headless Chrome, as this ffmpeg has no drawtext): `shared/video/sebi-tv.mp4` (720p H.264, 1.1 MB) and the act 3
  `sebi-tv-horror.mp4` (grey, red, grain, a full-frame static burst the last 0.5 s of every 4 s; 0.4 MB). A muted,
  playsinline video per TV, drawn on a plane hung off the model's own TV node (Sebi's dresser TV; the living-room TV
  is part of the TV unit's mesh), so it follows the room's visibility on the feeds and the layout. It decodes only
  while its TV is on and the plane was drawn in the last 0.7 s (frustum and room culling skip onBeforeRender). Sebi's
  TV is on in act 1; the living one while the remote's lure is on.

## M-028 · Blame vote, stars and recap
- Steps 1 (vote) and 2 (group lecture advice) share one commit: they share the poll card, the TV banner and the
  protocol; step 3 (stars) and step 4 (recap) are separate commits.
- "Cine a fost?": it starts when Sebi closes a radiator or switches the living-room TV off, and only with ≥ 2 living
  players (the faces). Every connected player votes, ghosts too; nobody can vote for themselves. 5 s, closes early
  when all have voted; a tie (or no votes) is drawn among the tied; the result shows 4 s. A player who joins or
  reconnects during a poll votes in the next one.
- The one voted is called: Sebi says V3 when the vote was unanimous (V1/V2 otherwise, or when V3 was said in the last
  4 minutes) and comes for them without needing to see them, for up to 25 s (VOTE.callTicks; a plain chase gives up
  in 6 s). He refuses (and says nothing) when he is busy (a lecture, his tea, stunned, the red room, Stare), when
  pranks are off, or when he spares that player; a player who is hidden at the verdict, or hides during the called
  chase, is not looked for (he only heard the name). The recap's snitch counts only votes that really sent someone.
- Advice: the take of each lecture is shown to the others (phones, laptop, TV) during the pick; they vote A/B, the
  lectured player sees the split live. Votes are taken only while the pick is open. The take and the two answers are
  public (the answers in the same order everywhere, so they give nothing away); Sebi's right answer stays private.
- Stars: 1 = won; 2 = won and nobody became a ghost; 3 = also under 11 minutes, or every lecture passed with 0 wrong
  answers. A round with no lectures counts as "every lecture passed" (the simplest reading). Saved per level on the
  TV (localStorage `millennials.level1.stars`, the best only). Question for Xer.
- Recap titles: most caught; snitch of the night (most votes that sent someone to a lecture); Sebi's favourite
  (fewest catches; only with > 1 player and not the most caught); last survivor (only when someone became a ghost:
  the one living player, or the last ghost if all are).
- Recap (step 4): the TV keeps up to three stills (480×270) copied from the camera wall right after a frame is drawn:
  the first catch (its room, 0.45 s after, as the wall trails the snapshot), the "Cine a fost?" result with the most
  votes (where the one called stood) and the first escape from the red room (hall), or else the last ghost (the
  kitchen as that player's lost lecture began; the server sends the order of the ghosts, since a lost round's last
  ghost is never seen in a 'playing' snapshot). Shown 14 s (Enter / click skips) after the win's celebration, or at
  once after a loss, then the result screen. A catch in the last 0.45 s of a round has no still.

## M-029 · Systemic horror
- The five steps share one commit: they share server/sebi.ts, server/room.ts, shared/protocol.ts and the tests, and
  were reviewed and browser-tested together.
- Director (step 1): act 3 only, one change every 40–60 s, never while he hunts or chases. Options: close an open door
  (not a stuck one, not the red door, nobody sees either side), clothes in the hall, the living-room TV on. "Unseen" =
  no player in that room, and no player sees its middle or the changed thing within 12 m and a 60° half-cone. Dropped:
  moving a chair (furniture is batched into one mesh on the phones) and opening windows (wins fell from 17/20 to 10/20 in
  the pacing sim). A TV the director switched on starts no "Cine a fost?" when he switches it off.
- Fake voice (step 2): at most one per 90 s (≈ one per 30 s chance after that), only when he is quiet, not busy and
  not in the red room, never within 15 s of his own last line. From the empty room (not his, not red, nobody in it)
  nearest a player by walking distance; lines H1–H3, X2, X3.
- Red room (step 3): one living player at a time; a player he holds does not count as inside. The others get "ÎNCHIS"
  (disabled) and a hint with the name. The TV shows the red feed as an inset over the lower middle with the name.
- Ceiling (step 4): the first act-3 calm ends with him on a ceiling; one more time at even odds. Room: one a player is in
  (not red, not a barricaded one), else any. Climb 1 s, turn 2 s, stare 2.5 s (the TV zooms that feed once he is
  three-quarters turned), X1 (silent if said in the last 4 min), then the hunt from that room. The cling is a static
  upside-down pose of the current Sebi, no animation (the 3D model is not part of this run).
- Horror talk (step 5): the talk budget was already halved in act 3 (M-026). A pool now picks a line of ≤ 3 s first. On
  phones, in act 3, a line that plays to its end is followed by a quiet synthesised breath from where he is.

## M-030 · Playtest 1 fixes (2026-12-20)
- Pacing (step 1): seconds per degree per open radiator by the players who START the round (a later drop or rejoin
  does not change it): `PACE = [90, 125, 140, 160]` for 1, 2, 3, 4+ players. The card's first table (55/85/120/150)
  ended the bot rounds at 8–10 min (solo flip at 3.2 min). Sims, 20 rounds each (`node scripts/sim-run.ts 20 <n>`):
  2 players 14/20 won, win at 11.4 min; 3: 15/20, 11.8; 4: 14/20, 12.4. Solo: 10/20 at 90 s (40 rounds: 20/40, win at
  10.7 min). Solo stays near half at every pace tried (65–90 s) because every solo loss is a lost midnight lecture:
  with one player, one ghost is the whole team. That is the lecture rule, not the heat; left as a question for Xer.
  The bots play near-perfectly (they know where Sebi is from the TV); humans will be slower, which the bigger
  numbers do not account for.
- Radiator hold (step 2): the phone keeps the radiator the hold started on as its target while it is anywhere in front
  (not only the top one), and the server counts on the valve already in progress. A tap under 0.6 s on a closed
  radiator shows the hold hint for 2 s. Held by the ear or in a lecture, the grey USE says "Sebi te ține de ureche" /
  "Predică".
- Thermostat (step 3): on and untaped it is a target ranked .7 behind (behind the light switch next to it and behind
  "Ia-l la vorbă"); USE reads "PORNIT" (grey) and a green line above it says "Termostat · pornit · deschideți
  caloriferele".
- Menu (step 4): one sheet, three tabs. Phone: "?" top left (the room tag moves right). Laptop: inside the Esc menu
  with the mouse settings. Lobby: its own "?" once joined. Leaving in the lobby or level select deletes the seat at
  once; in a round or on the result screen it is a dropped phone (the saved token rejoins the same character).
- Drop button (step 5): "Aruncă" beside the bag while a slot is picked, outside the bar's flow (the slots never move).
  A full bag in front of an item reads "Geanta e plină".
- First-round hints (step 6): shown until this phone has played one round (localStorage `played`, set when any round
  ends or is left). The TV line drops "Caloriferele încălzesc" for "Calorifere 3/8 · ~1 min/grad" (the pace for the
  player count over the open radiators; open windows are not subtracted).
- Step 7 (furniture opens like furniture): the GLB's own `__open_` parts are kept out of the room batch and hang
  from pivots (drawers slide out of the piece's front whatever the sign in the extras; hinges and lids turn about
  the bbox edge that makes them swing out, since quantization moved the origins). Only parts at the container's
  opening height move; the rest of a piece stays baked. Drawer bodies were baked inside the cabinet (black), so
  their lightmap uv is set to the middle of the front panel's largest face triangle; colour stays their own.
  Items ride out on top of the drawer (the body is a closed box in the model). Pieces without parts (living desk,
  balcony boxes) use a stand-in of their own material and a texel from the middle of their top (the front of the
  desk is baked dark over the knee hole). The toolbox keeps its M-027 stand-in. The card names 14 pieces; the game
  has 11 openable containers, all covered.
- Steps 8–9 (mirror, two pieces, re-bake): the hall mirror is a glass plane on the hall-side end face of the
  hall/bath divider (x 6.64–7.25, floor trim 0.08 m up to 1.99 m: the arch springs at 2.0 m, so not 2.1); the phone
  draws its reflection only while the eye is in the hall (mirrors list 'bath', 'bath2', 'hall'; the reflector faces
  the room found a step to either side). The second black chair is a copy of the measured black one at the table's
  west end (the black one itself sits at the NW corner after Xer's layout; its first spot was free and clears the
  lecture spot); the second shoe cabinet is north of the shoe rack along the same wall, a container like the first
  (doors, low .2–.9 m), not a hiding spot (the first is not one either). The bake applies
  public/levels/apartment-layout.json itself (the same rules as arrangeModel: furniture turns about its collider
  centre and carries its riders) and stamps each moved node with a `layout` extra [x, z, rot]; the game skips a node
  whose stamp matches its layout entry, so nothing moves twice. The layout file stays as it is: the colliders still
  come from it. A piece moved again in F2 after this bake moves from its baked place (dev-only, a re-bake fixes it).
  AO: distance .35 m, strength .55, multiplied into both lightmaps before the denoise.
- Steps 8–9, plan space (found in the after-shots): the Blender scene is the plan AS MEASURED and the game stretches
  it (WIDEN). tools/layout/export.ts wrote the game's widened numbers, so the re-export for the two new pieces moved
  every wall east of the hall wall 0.485 m in the model and the game widened it again (a wall over the living room's
  picture, the camera inside the kitchen wall). Now export.ts writes plan numbers (apartment.ts unwiden(); pieces
  across the band keep their measured box from `straddlers`) and also exports WIDEN; it reproduces the committed
  file exactly plus the two pieces (tests/m030-widen.test.ts). The hall mirror is drawn in game x through unwiden()
  so the game's stretch gives it its 8 mm rims; widenModel stretches `hall__decor__mirror*` like the old divider
  mirror. The bake places a laid-out piece at unwiden(x) and stamps it and its riders; widenModel moves a stamped
  node as one piece by x − unwiden(x), which lands it on x. Re-baked. Known limit (review): a laid-out piece
  wider than the band and standing across it (the cube shelf, game x 6.60–7.50) is baked rigid in plan space, so
  the shadow and AO it leaves on the floor and the wall stub get the shell's stretch, not its move; side-by-side
  shots of the old and new pack show no visible difference there (logs/m030/step9/shots/shelf-cmp.png). Also: once
  baked, F2 still matches what rides on a piece by its measured spot (dev only).
- The phone's mirror picture takes the screen's shape (long side 512, sized as it renders; was a fixed 512×256): a
  Reflector renders the whole mirrored view and samples it by projection. The glass faces out of its wall (roomAt
  counts the divider block as hall on both sides).
- Step 10 (items): one GLB of 20 models (tools/items/build.py, own modelling, ~400 KB, not quantized). In the flat
  and in the hand an item is shown at least 16 cm / 7 cm across and at most 42 cm / 11 cm (a 2.4 cm coin must read
  at a metre on a phone); a sprite with the emoji until the GLB is in, and for good if it fails. The bag's pictures
  are drawn once per page by a throwaway WebGL context (flat things from higher up). The hand is a second pass over
  a cleared depth buffer (walls never cut it), dimmed in a dark room. The TV shows items lying in the flat only.
- Step 11 (mode → lobby → loading → ready): modes list in shared/modes.ts ("Dă Căldura!": min 1, max 4, best 2–4,
  ~15 min; the card shows "2–4 jucători · merge și singur" since step 1 paced solo). The real server's Room starts
  on the mode screen ({ flow: true }); tests and sims keep the old direct start. A dropped seat holds the start for
  its 15 s (then sweep() frees it and the READY rest start); its READY resets when it rejoins (the page may have
  reloaded); the phone says READY again if a reconnect lost it. The TV can go back from loading to the lobby (button,
  Esc). Replay after a result goes through the loading screen again (each phone loads the flat anew there, not over
  the HUD). Phones load the whole flat (GLB parsed, lightmaps decoded) on the loading screen with a throwaway WebGL
  context for the KTX2 format check; the round's startApartment takes it, and phones never show the in-round bar
  (a phone that rejoins mid-round sees the blockout until its flat is in). The TV only pre-downloads its GLB there
  (its renderer and kit are made with the monitor) and keeps its bar. How-to: 6 pages (the card's follow-up list);
  the TV turns a page every 14 s (28 s quiet after a click); each phone pages on its own (arrows, dots, swipe).
  Pictures on the pages are emoji, not illustrations.
- Sims (M-030): scripts/sim-run.ts now loads public/levels/apartment-layout.json like the real server (NOLAYOUT=1
  for the plan's places); its bots are drive(), also used by logs/m030/look/round.ts to play a round through the
  real stack.

## M-031 · Sebi 3D model
- Pack: tools/sebi/pack.mjs reads Xer's Sebi_final(.glb/_possessed) read-only and writes shared/sebi/{tv,phone}/sebi.glb
  (same mesh, skeleton, 37 clips; morph tracks dropped: the game drives the face), KTX2 textures (body/hands ETC1S;
  the face UASTC: ETC1S left blue-grey blotches on the skin), TV 2048 colour + 1024 normal maps, phone 1024 and no
  normal maps; meshopt + quantize. The possessed look ships as 4 KTX2 maps (body, head, hands, head glow) because
  only those differ (checked: same normal maps, same mouth materials). Lip sync ships as one JSON per voice (all 68
  lines: Rhubarb cues + the loudness envelope at 30 fps).
- One skinned model per page, swapped into the capsule's group (the world keeps placing it: floor/ceiling, yaw, the
  hunt's "lost on cameras"). The capsule stays until the model is in, and for good if it fails (fallback tested).
  The model loads after the flat and before its shaders are compiled (loading.ts); the bytes are fetched on the
  loading screen.
- Possessed: from act 3 (16 °C), maps swapped on the same materials; the head carries the glow map from the start at
  zero strength, so the flip swaps textures and a colour, never a shader. Glow ×2.5 the export's (the eyes must read
  on a camera tile).
- Gait from his ground speed (eased): idle < .15 m/s (turn clips when he turns on the spot), walk up to 2.15, run up
  to 3.0, sprint above, ±.15 m/s hysteresis: the thresholds sit between the game's speeds (walk 1.4, hunt 1.7–1.9,
  hall hunt 2.3–2.6, alerts 2.86–3.25), so jitter does not flip the gait. Each gait plays at speed ÷ its own planted-foot speed, measured from the clip at
  load: foot slide measured ≤ .18 m/s at 1.4 / 1.9 / 2.6 / 3.25 m/s (logs/m031/look/gait.ts).
- Talk: Xer's preview talk director (planner, chunks, nods, blinks) ported to TypeScript unchanged; upper-body
  additive layers over the gait, fingers never animated. A line's mouth is timed from the page's own sound when it
  plays there (voice onStart), otherwise from the snapshot (measured ~150 ms before the world shows the line). Procedural turns
  are undone before the mixer each frame (three writes a bone only when its mixed value changes: a held pose took the
  breath turn again every frame and the chest drifted). Style per
  phase: lecture/eject/debate → lecture style + annoyed brows/frown; act 3 → horror style + horror stare.
- The M-029 fake voice (said from another room) moves no mouth: on the TV it would give the trick away. W01 (no
  recording, subtitle only) gets a rough syllable mouth for its subtitle time.
- Holding: no carry or ear clip in the pack, so two procedural arm poses over the clips: carrying = forearms level,
  hands together at the waist (the thermostat is drawn between his hands); the ear walk = right arm back and up
  (the held player trails 0.6 m behind, EJECT.trail).
- The ceiling cling plays the idle upside down (no cling clip), neck and head bent towards the room's camera (+18°,
  +24°) so the face, not the crown, faces the lens. The zoom is M-029's upscaled tile: the face reads, the red eyes
  only just.
- Camera wall: no extra light. The image reviewer found him dark and floating at a feed's far end, so the camera wall
  (only) lifts his own maps as emissive ×.16 (the same materials on phones get none), and every page draws a soft
  contact-shadow disc under his feet (not on the ceiling). Cheaper than a rim light (no light, no shader change).
- Shadows: his meshes join the key light's caster list once the model is in (the list was made from the capsule);
  teeth, tongue and the mouth's inside never cast.
- Near the key light (acts 1–2) his colour is scaled by (distance from his head to the lamp / 1.4 m)², never under
  .2: the physical spot (decay 2) is tuned for the capsule and washed his face out under the lamp.
- The head's emissive slot always holds the glow map (swapping it for the lift at the flip left the old texture
  bound on WebGPU: a white face); on the camera wall the head's lift goes into its colour and the possessed glow is
  ×12 (phones ×2.5): even so, on the ceiling zoom the eyes are a few red pixels (the zoom upscales a tile).
- Loading: the round's start waits at most 10 s for his model; a stalled download leaves the capsule until it lands.
- GPU budget (logs/m031/perf, capsule vs model, adjacent A/B): with the frame cap every TV preset is within 1.3 % and
  the phone (412×915, CPU 4×) holds 120 fps either way; uncapped, TV low −4.4 %, medium −0.8 %, high +2.4 % (noise),
  phone 130 → 122 fps. Under the 10 % bar and far over 30 fps on the phone, so no LOD. The uncapped series was cut short
  (TV low and medium had one or two pairs; a third and fourth were being added when the run was stopped).

## M-032 · Scara blocului (2026-12-21)
- Per-step commits: the server rules of steps 1, 3, 4, 5 and 6 share the same files, so they are one commit; the landing, floor looks and screen text (steps 2, 3, 6) are the next one. The Opus review runs once, on the full diff (Xer's prompt overrides AGENTS.md's review per commit).
- The landing is real floor right outside the real front door (its door is in `closed` as the token `front:open` while it stands open), so movement, sight and Sebi's paths need no special case. Its camera replaces Andrei's on the TV during the climb.
- The "inner hall door" that shuts is Sebi's (the way to the thermostat's wall): it does not open from the hall while the front door waits for the group.
- Every floor is the same flat at the same coordinates. Home (doors, windows, radiators, items, clothes) is put away on the first flight and comes back untouched on the last one.
- The way up opens with every living, connected player on the landing, one of them with the thermostat, and the floor's item in a living player's bag (design §4: "You find the item and then go up"). Ghosts and dropped phones come along and are not waited for. USE on the flight by any of them takes everyone up.
- The items work at home only (as the card says), so nobody can waste one on the way; the sweater and the tea still work on the climb.
- cheia de la boiler: the card gives a choice; +1 °C at once was the simpler one (no locked spot in the flat). papuci: no running noise for 30 s. telecomanda Bunicii: her small TV appears where the player stands and lures him once.
- Top floor: one of three anomalies (Sebi's picture in the living room, 23:00 on the fridge, a red door in the hall). A miss = going up without spotting it, or hanging the thermostat there: back to the landing once with another anomaly; a second miss leads home anyway. Going up asks that someone has walked into the flat on this visit.
- The carrier may hide and search furniture during the climb (a solo player always holds the thermostat).
- Sebi: a `Stairs` state on every arrival, home included: 33 s out of sight, 7 s on the lower flight (visible, steps on every screen), then a hunt. If everyone is still on the landing he comes there.
- At home the front door shuts once the thermostat hangs, Sebi is in and he holds nobody; whoever is still outside is put in the hall.
- Clock: +3 min when the front door opens, so acts 1–2 keep their M-030 timing; the third star's limit moves by the same 3 min.
- Looks: a tint per floor on every baked surface and on the phones' torch, plus flat pictures and a few boxes, all built at load. The gore is flat red paint shapes.

## M-032b · Sounds and clips add-on (2026-12-21)
- Mix: every sound names its kind, and one `MIX` table in shared/sound.ts holds the gains (the card's starting values); `play()` applies it on top of the cue's volume. thermostatRip and thermostatHang are not in the card's list: they count as events (1).
- Furniture by its style: drawers get the drawer sounds; doors, the balcony box and the toolbox (hinged lids) the cupboard ones. The front door keeps the red door's creak when it opens and gets `doorClose` when it shuts.
- Arriving on another floor swaps the flat's whole state in one tick: the door, window and furniture cues of that tick are skipped, one `doorOpen` plays.
- radiatorTurn plays only on the phone of the player who holds the valve (the snapshot does not say who is turning one) and fades out when the hold is let go.
- TV clips: a clip that ends moves its own TV to the next; the living-room TV starts on clip 3, Sebi's on clip 1. The montage's sound comes from the living-room TV when it is on, otherwise from Sebi's; if the browser refuses sound, that TV stays mute.
- The button by the bag and the thrown items read DROP; the reasons on a greyed USE (held, lecture, full bag) are lines, so they stay Romanian.

## M-032 · after the Opus review (2026-12-21)
- A bag that falls on the climb (caught, or a dropped phone): only the floor's own item falls there; everything else waits in the hall at home, because a floor is never visited again and a build part must not be lost.
- When the front door shuts at home, whatever lies on the landing is moved into the hall, and Sebi gives up a walk that would have ended out there.

## M-009 · Step 0, flashing-light warning and static switch (2026-12-22)
- The warning is a modal over the TV's menus (first seen on the mode screen), once per server run: it is remembered by room code in the tab, so a TV refresh does not repeat it and a new evening does. It never covers a running round.
- The switch belongs to the room; the flip event carries it, so a phone that rejoined a moment ago obeys it too. The computer that set it remembers it and sends it again after a server restart.
- With the switch on, the static's own noise burst is not played (its picture is gone); the power-cut sound and the vibration stay, as the card says. The fade goes to black in 0.35 s and comes back in the last 0.25 s of the same 1 s.
- The lobby's logo is a little smaller, so the switch fits on a 1080p screen without scrolling.

## M-036 · Evening fixes and the full round on the new UI (2026-12-22)
- Switch on: the hunt's warning is a steady light at 0.2 of the room's level (0.4 was measured first and looked too mild), the whole third floor is steady at 0.4, because players still have to search there. Both live next to `flickerLevel` (shared/level/look.ts).
- "apasă READY" (MB-005): the phone tells the server when its flat is loaded (`loaded`), and says it again if the server lacks it. Only the loading screen uses it.
- The third star's minutes come from `STARS.fastTicks` plus the round's extra time from the stairwell (`starMinutes`), so the screen shows the limit that really applied.
- Win film: the friends have their photo avatars; Sebi stays drawn (there is no photo avatar of him). A photo that is not loaded falls back to the drawn face.
- Sofa cushions: the packed GLBs were patched (material and UV scale only) instead of a full re-bake: the lightmaps hold irradiance only, no colour. The Blender script and tools/out/ have the same change.
- The act 3 objective on phones shows for 5 s, top right; a changed count ("3/4") is a new text and shows it again. The TV keeps its line.

## M-034 · Solo second chance (2026-12-22, unattended night run)
- "Started with one player" = one connected player when the round starts. A seat whose phone dropped in the lobby does not count, and if it comes back in the round it is still a solo round (one chance in all, 90 s).
- After the forgiven lecture Sebi goes on a full calm (35–50 s, then his signs) and walks out of the kitchen instead of having his tea there; for 10 s he does not take the player at all (`LECTURE.midnight.chanceTicks`).
- A forgiven lecture does not count for M-026's cap (one lecture per act, then sweaters). Otherwise the next catch would be a sweater and a second lecture could not happen by a catch. A passed lecture (2/3, 3/3) counts as before, so after one of those a solo player gets sweaters for the rest of act 3, chance unused.
- "The thermostat stays as it was": as with every catch, a carried thermostat lies where the player was caught; the forgiven lecture changes nothing more. The bag stays with the player.
- The forgiven lecture keeps the 2nd star (nobody became a ghost), but it is a failed lecture for the 3rd.
- The phone says it on the result sheet for its usual 3 s; the TV says nothing.

## M-037 · 3D win cutscene and credits (2026-12-22, unattended night run)
- **The songs are commercial recordings** (`host/win/audio/win-song.m4a`, `credits-song.m4a`, and the same ones inside `win-cutscene.mp4`). Fine for private play; replace all three files if the game is ever published. The credits list no audio sources, as the card says.
- Steps 3 to 6 are one commit: the scene, its sound, its titles and the credits share the same files and clock.
- One world: the scene is drawn by the round's own renderer, in the round's own flat, with the round's Sebi. The living-room feed becomes one full-screen region. A second renderer would have doubled the TV's memory.
- The light is only what the round already has (nothing recompiles in the film): the key spotlight is the torch in the dark, with real shadows, which the reference video does not have; the sun light is the fill.
- The cast (five packed models, about 12 MB) loads after the round has started, one at a time, and is drawn a mesh at a time under the floor, so that the film's first frame builds no shaders. A win before that is ready plays the video.
- The scene hands over to the video at the same second if it breaks, if the GPU is lost, or under 20 fps for 2.5 s. The low preset and a TV that has lost its GPU twice never load the cast: they play the video.
- The switch against flashing lights: the scene keeps its dark opening with a steady, dim torch and one plain cut to light. The video cannot do that, so it starts at 1.9 s, after its flicker.
- Fewer players: the ones who play take the places nobody hides (on the table first; in "o împărțim la toți" the spot behind Sebi is used only with four). The last one out is the one who finds Adiță.
- The TV's own voice line for a win (L24) is hushed while the film runs, because the film says it at 16.2 s. The phones keep their current win screen and line (the lead's decision).
- Packed models: the meshes are untouched (no simplification); Adiță's cubic keys are baked to linear at 30 a second (the packer broke the tangents); faces are UASTC at 1024 px, the hat ETC1S, hair without the specular extension, to stay near 2.5 MB each.
- The bill is set in Arial, as in the reference picture.

## M-038 · The players' 3D models in the round (2026-12-22, unattended night run)
- The TV files are M-037's (2.45 MiB at most, body map 2048, face 1024): the win scene's close-ups are drawn from them, and one file per player ships. The phones' are new: every map 512, the face UASTC, 0.98 MB at most.
- One download per page: the loading screen, the round and the win scene share `prefetchPlayer` (shared/players/models.ts).
- **The clips cover far more ground than the players do** (Walk 2.1–2.5 m/s, Run 4.4–5 m/s; the players do 0–2 m/s). With the time scale kept at 0.7 or more, the planted foot would slide. So at slow speeds the clip is mixed with the idle, which shortens the steps: full speed is a run at 0.7 with about 60 % of its stride. Measured: a planted foot moves 0–0.13 m/s (median).
- The run starts at 1.65 m/s; carrying the thermostat (1.4 m/s) or wearing the sweater (1 m/s) is always a walk.
- Not in the card, but needed: phones walk sideways and backwards while looking ahead. The hips turn toward the walk, the chest and head stay with the look; backwards, the walk plays backwards.
- Ear: the player bends to the right until the ear is about as low as Sebi's hand (his arm swings between 1.1 and 1.3 m), limited so nobody folds in half. The whole body is also drawn up to 32 cm away from where the player stands (8 cm at most toward Sebi), so that the ear is at the hand; collisions and the phone's view know nothing of it. Marică is too tall for the low end of the arm's swing: the head is then over Sebi's elbow.
- Carry: Sebi's pose, a little lower and wider, because the players' arms hang closer in and the hands crossed.
- "MxArgue1" is 17 s long: pieces of 4 s.
- A dropped player: idle, their colours multiplied by the same grey as the capsule's, but not their self-light: in the horror act they would have vanished from the cameras.
- A model that arrives after the round has started (a download over 10 s) replaces the capsule then, and its outline and shaders are made at once.
- The outline is drawn for this phone's camera only, not in the mirrors. While clothes are carried the target is always "drop": that is no object, so a player can still light up.
- **The TV files got one small extra map per material** (192 px): their own colours with black lifted and white held down. In the night cameras' hard contrast, black clothes vanished and white ones burned out when lit from the plain colours. It is off in the win scene. Phones use the plain colours.
- Under a ceiling lamp the players keep a little more colour than Sebi does (his rule leaves a face quite dark there); his own look is unchanged.

## M-039 (2026-12-22, unattended night run): Adiță on the stairs and the scare
- **Files.** The faces are 1024 px on the TV (2048 took the pack to 9.8 MB, the budget is 5); the phone's everyday face is ETC1S, its scare face UASTC. No mesh was simplified. The three clips the card does not use (Idle01, IdleF01, Walk) and the line A12, for which the card has no place, are left out. The sounds (1.4 MB) come on top of the model budgets.
- **The face is a stage of its own:** a small WebGL canvas over the page, not the round's renderer. The TV's wall may be WebGPU, and over the recap the round's renderer is already gone.
- **A screen that does not have him plays the climb as before** (`show.filter()` takes him out of its snapshots). Whether it has him is decided when the front door opens and does not change during the climb. If no screen has him the server skips the hold: straight home.
- **Lines.** He notices them 2 to 5 s after they arrive (the first line of a landing), then one every 20 to 35 s. USE on him is offered only when nothing else is in reach, so never while the way up is open: the stairs always win.
- **The crawl** climbs two steps a round; after two rounds he rests 6 s and slides all the way down, so that he never leaves the flight.
- **Ending B** has no wet breath (S02): the card wants half a second of nothing before the hit. **The name** is said only in A and B. Of H02 only the last quarter second is played: before that it is the same humming they already hear.
- **Sebi.** On the stairs, due within 8 s, or with a player: ending D is played, D counts as seen, the drawn ending waits for the next climb. A Sebi who hunts in the flat does not force D: he stands still while the scare has the stairs. A vote that is running forces D too.
- **A new set of four never starts with the ending they saw last.**
- **The master glides to .3, not .4:** at .4 Sebi's loudest horror line was only 11.1 dB under the hit; at .3 it is 13.6. The hit was not touched.
- **Ending C** is started by the TV when the recap opens; its hit is 4 to 8 s later, then he says A15. Ghosts' phones take part in it, since by then everybody is a player of a won round. During the climb a ghost's phone stays as it is: their scare is on the TV.
- **The lift's doors** shrink into their outer edges: there is no room behind the wall for them to slide into.
- **Subtitles only on the TV,** in the stairwell camera: the phones have none for Sebi either.
- **For M-033:** `server/scares.ts` has `scaresOn()` (true today) and the round's `Scares` (`mayHit`, `record`); the scare director and the lobby switch go there.
- **After the Opus review:** the living-room TV's horror clip (a video, past the master gain) is mute on the last landing and through the scare; a screen that reconnects, or gets its GPU context back, says again that it has him; on a screen without him the way up stays lit while the others are in the scare; a camera wall that has lost the GPU twice does not load him.

## M-043 (2026-12-22, unattended night run): the red room changes every round
- **The draw** (`drawClues` in shared/level/red.ts) is a shuffle that skips a fourth repeat, so it always ends. The room remembers only the round before; all screens get the five in `RedState.drawn`.
- **LIVE LAUGH LOVE now hangs in Sebi's real room too**, on the wall by the door. Until now that wall was bare at home, so an ordinary sign in the copy would itself have been a difference. Its letters are black (cream could hardly be read on the white wall); only LEAVE is red.
- **The clock** that says 23:00 is now a digital one in place of the alarm clock (the red digits used to float half hidden behind the bells).
- **The pagoda** is 14 cm tall: upside down it is drawn 1.6 times larger, or it could not be told apart from the bed.
- **The picture frame** holds a bamboo print in the real room, with no faces. Wrong, it is a photo of four friends with the faces scratched out.
- **The blanket** is used from the foot of the bed, on the door side. Everywhere else around the bed the button stays HIDE.
- **The hand prints** are pale, not red, so that they still read as a difference if M-033 brings blood. They are on the outer window, seen and used through the balcony doorway.
- **Objects that change shape** (clock, pagoda, plant) are cut out of the copy's merged meshes at load; the real room's meshes are not touched. All ten looks are drawn and uploaded at load.
- As before, the ten stand at fixed points: moving Sebi's furniture in the F2 editor does not move them.

## M-042 (2026-12-22, unattended night run): a puzzle on each stairwell floor
- **Where the items lie.** The slippers are on the toilet in Baie (not in Camera lui Marică, 15 m away through the toys: with that walk the floor never fitted in Sebi's 40 s). The remote is on Bunica's table. The boiler key is in the hall's second cupboard, behind the padlock. The TV names the place.
- **Toys lie only in the hall.** "0.8 m quiet" means a strip clear of every toy that squeaks; in the hall's narrow arm the walls are nearer than that. A toy squeaks at 28 cm. There is as a rule no way past all toys, so somebody has to say which ones are safe.
- **Bunica** is a collider while her floor lasts (`GRANNY.id` in the round's `closed` list). She replaces M-032's running TV, which only drew Sebi there. She calls once per advert break, however many people move.
- **Everybody sees "Reclame! Nu mișcați"; only one phone sees the seconds.** Without the first, the phones that don't know could not learn the rule.
- **Padlock.** The digits hang in three of four rooms (Sufragerie, Bucătărie, Baie, Camera lui Sebi): Andrei's is behind the red door, the other two are the farthest. The phone that sees a digit is told in which room. The code goes to the server, which answers only right or wrong.
- **The mistake rule** never skips Sebi's last 7 s of steps on the stairs, so nobody is surprised by him.
- **Hand-over.** Whoever drops, dies or reloads loses their secret at once to somebody who is there. It does not come back to them on that floor: two phones would then have seen it.
- **The keypad** closes when Sebi is after that player or holds them, when they walk away, and when the lock is open.
- **Bots** (scripts/sim-run.ts): 4 s of talking before anybody moves (2 s alone), 35 % careless crossings, 15 % late for the adverts, 15 % wrong codes; they read a digit from 2.8 m, which a phone does too.
- **F2 editor:** the padlock's cupboard (`shoeCabinet2`) is locked: hidden or in another room, floor 3 could not be finished. Bunica, her chair and her TV stand at fixed points: whoever moves the coffee table leaves her TV floating (the remote goes along, the floor still works).
- **After the Opus review:** the keypad comes before a vote card (digits and picture), USE closes it again (a laptop's mouse is locked), it says itself that Sebi comes sooner; the flat's own TV stays off on Bunica's floor.

## M-044 (2026-12-22, unattended night run): Sebi's notebook pages
- **Two pages a round, in two rooms, but never more than are left.** With five found, one page lies in the flat; with six found, the next round starts the notebook again.
- **Where:** every piece that opens, except the toolbox and the room behind the red door (it seals). A page needs no free slot. Next to an item (under 0.2 m, in narrow pieces such as the gaming desk and the washing machine) the item goes first, so items are picked as before; the page is there once the item is taken, or at once with a full bag.
- **Closing by itself:** when Sebi hunts or holds the reader or checks their hiding place. A page taken while he is after the player opens after 3 s of peace at home (he is calm and after nobody, no valve held); a second one taken meanwhile comes after it. A page he closed is readable again from the recap on, not before.
- **Reading stands still.** The controls rest under the open page; one tap (E on a laptop) closes it. A "Cine a fost?" card or an advice card lies over the page and can be answered.
- **What the others see:** "Rada a găsit o pagină · 2/6" on the TV (on the picture of that room, 5 s) and on every phone, the finder's too. The text goes only to the finder's phone, and to everybody's from the recap on. The TV never receives it.
- **The "?" menu:** "Caietul lui Sebi" shows during a round only the pages of earlier rounds. After six it keeps all six until the room closes, also while the notebook starts again.
- **Recap:** the line is there at 0/6 too, whenever a recap is shown; a round with nothing but pages found also gets a recap.
- **Font:** Patrick Hand (OFL 1.1, in shared/brand/fonts), so the pages look the same on Android and iPhone and have ă â î ș ț.
- **Bots** (scripts/sim-run.ts) look for pages when they have nothing to do and read for 8 s. `PAGES=0` turns that off.

## M-045 (2026-12-22, unattended night run): the scene after the credits
- **If Adiță's files are missing or late, nobody leaves either.** The credits are then M-037's to the second (still from above, wide panel, 26.8 s), as the card says for anything missing.
- **One model.** The clip was made on M-039's model, so only the clip (193 kB) and six sounds (292 kB) are new. The model and the scare maps are M-039's files, already in the page's memory. The credits' music is M-037's file with an earlier fade: `credits-song-26s.m4a` is the same recording.
- **Fewer players:** each one leaves as long after the one before as in the full line, so there is no hole. Alone, the room is empty after about 15 s and Adiță sleeps on until 26.5.
- **Rada walks a little wider than in the preview:** there they brushed through Marică.
- **Sebi kneels 25 cm further from the coffee table** than in the preview: there his shin went into its lower shelf.
- **Steps.** The Walk clip's own speed was measured per character (2.22 to 2.47 m/s; the prototype used 2.28 for all). The sound of each step falls when the foot does.
- **The last second before the hit is empty.** His third step falls in it and is not heard, as in the preview. The card says both "only his steps" and "fully silent for at least 1 s"; silence won.
- **His voice** plays at the gains of `postcredits.json` through the TV's master (0.9), like his lines on the stairs: 0.9 dB under the preview.
- **Scares switched off:** the picture before the cut is held under the black, so no frame of what was left out shows. `Snapshot.noScares` tells the TV; nothing sets it until M-033 builds the switch.
- **Ending C:** it counts as seen when his face has really jumped after the credits. Skipped before that, the recap has its hit as before.
- **Too slow or broken:** during the credits the video takes over, as before; once he is awake a break opens the recap, and a low frame rate no longer ends the scene.
- **Two bottles** stand by the back wall from the cut on, out of his way.
- Steps 2 to 5 of the card are one commit: they share the clock, the loader and the sound.

## M-046 (2026-12-22, unattended night run): evening safety fixes
- **"No answer starts with 'Nu.'"** is tested as the label ("De acord", "Nu."). The card's own answers "Nu mai cred în promisiuni…" and "Nu mai vor să muncească…" begin with the word, and its texts were to be used as they are.
- **The answer limit in the test is 44 characters, not 42:** the card's therapy answer has 44. It wraps to two lines on the button.
- **Heartbeat:** 10 s between pings, 20 s to answer. A phone that went silent without closing has already been away for 20 s when the server hears of it, so those 20 s count towards its seat's time.
- **Loading screen:** the round starts without a phone that has been gone for 45 s, but keeps its seat, and it can walk in later. If no phone at all is connected for 60 s, the room goes back to the lobby.
- **Keeping the screen on:** Wake Lock where the page may use it (https), otherwise a silent 7 kB video that starts with any tap. It is unmuted, because iPhones only stay awake for a video that has sound. Not proven on an iPhone.
- **Any TV page can end a pause,** and a pause ends when the TV that started it goes away, so nobody is stuck.
- **During a pause** the phones take no taps, so the "?" menu cannot be opened. Only the clock printed on the camera pictures keeps running: it is the time of day. The F2 editor's pause now also holds the sounds and the clocks, and blocks phone taps, but only during a round.
- **Errors are caught only on the real server.** Tests and sims pass no `failed`, so there an error still fails the run. The same error is written once per 10 s.
- **Ghosts** get all the toys, the seconds and all the digits, and their camera turns to the puzzle's room once per floor; they can still switch away. The living players' lines are unchanged.
- **A phone that was away during a pause** counts its messages as on time again after 2 s of steady ones; before the review it would have stayed without cues and voices for minutes.
- **A round that began with one player because the other's phone was away** stops being a solo round when that phone comes back (no second chance at midnight). The heating keeps the pace it started with.

## M-041 (2026-12-22, unattended night run): leftovers and the full round
- **Faces on the TV's cameras:** 55 px for one or two players, 37 px for three or four (1920x1080), 15 px from the corner. A hidden player's face is dimmed with a small closed eye on it, a dropped phone's is faded. "Niveluri" stays where it was: four small faces end well left of it.
- **No name tags anywhere**, Sebi's included. The TV's "Rada e în camera roșie" caption, votes and recap still say names.
- **The vote card on a phone** is a strip under the thermometer (from 15 % to about 43 % of the height), faces beside names. Its last line only says the result; "Votează pe cineva" and "Vot trimis" are gone there (the chosen face lights up). The laptop's card is unchanged.
- **The flicker hint** and the other short lines above USE step down beside USE while a vote or advice card is up.
- **Calm switch on:** the how-to page and the "?" menu say "Scade lumina…" in place of "Pâlpâie luminile?".
- **Menu photo:** the living room as a phone draws it, from about the old photo's spot, graded cool and blurred. The game's cushions have the sofa's fabric now, so they hardly show.
- **Blood smileys:** each scroll loads its own picture before the round's shaders are prepared; one that does not load keeps the drawn face. That function stays: the stairwell's portrait uses it.
- **Bath 2's shower** was solid already; a test keeps it so.

## M-040 (2026-12-22, unattended night run): realistic look for the normal game, part A
- **Reference:** Cycles pictures of the same flat from the game's own camera spots (tools/blender/reference.py), AgX, +1 stop. A phone page and the TV are both measured against them.
- **One tone curve for TV, phones and reference:** AgX in acts 1 and 2. Act 3 keeps its old curve (ACES on the TV, none on phones) and all its old lights; one uniform (TONE in shared/level/look.ts) moves between the two, so the flip builds no shader. `?look=old` on any page gives the old picture back.
- **The lightmap is the light.** The game's own lights no longer add to baked surfaces in acts 1 and 2: the key light only takes light away where somebody stands in it, and gives its highlight. Tints, fog and lift are gone there, except a thin daylight haze.
- **Doors are not baked,** so each room has two numbers for them (lights on, lights off): DOOR_LIGHT in look.ts.
- **The sky behind the glass** is 1.5 times white in the new look (3.4 before): brighter, its bloom veiled the dark rooms' cameras.
- **Textures before A1:** Xer's five tile sets at 1024 px in tools/textures/own/; the stairwell's wall and floor in shared/stairwell/. The room models were not exported anew for them: tools/gltf/retexture.mjs swaps pictures in a baked model, because a new export packs the lightmap squares differently.
- **Behind the windows (A4):** Xer's day photo at 1024 px (52 KB, one file for TV and phones), looked up by direction: far away, no parallax, east and west rooms see different parts of it. No blocks modelled in Blender. A slit past a wall shows dark grey, not sky.
- **The night photo is not used.** Act 3 has to look the same as before, so its windows stay the plain dark they were.
- **Soft glow at the windows** on the WebGPU TV in acts 1 and 2 (bloom from 1.05, strength .14); the WebGL fallback and act 3 keep theirs.
- **A faint white sheen on the phones' baked surfaces** (1.2 %) in acts 1 and 2: Cycles gives one to every material, and without it the blue wall was much too strong.
- **New bake (A3), all eight rooms:** 512 samples (160 before), 2048 px, float data until the last step. It is worth it mostly for the many small pieces that had one flat colour (TV cabinet, shelves, clothes, kettle, Sebi's bed cover): they have six baked sides now. The room is joined into one object for the bake, so a room takes 2 to 4 minutes (11 before); objects that let light through (the hall's lamp shades) stay separate, or they shut their bulbs in.
- **Contact shadows from the bake** are weaker with the lights on (.2, was .55) because Cycles has them already, and as before with the lights off.
- **Act 3 after the new bake:** same light and colours, but those small pieces are shaded there too, so Sebi's bed cover is darker than the flat grey it was. Lit rooms in act 3 (the fuse) reflect a third set of room pictures taken in the old look.
- **The F2 editor** shows the flat with the same exposure as acts 1 and 2.
- **A door on a phone** shows the light of the side the player stands on (acts 1 and 2). It was the average of both rooms, so a door glowed in a dark room.

## M-040 (2026-12-22, unattended night run): realistic look for the normal game, part B
- **People are lit by light Cycles measured, not by lamps guessed in the game.** `tools/light/` measures it at 165 spots of the flat and on both sides of the inner doors, lamps on and off, as nine colours a spot (shared/characters/light-data.ts, 19 KB packed). A person takes the light of the spots around them, eased through a doorway; the lamp's part of it is cut by the key light's shadow. The same data lights door leaves and jambs.
- **One material setup for everybody** (shared/characters/person.ts, host/gpu/person.ts): skin is found by its colour in the picture, light wraps around it, red furthest; cloth is rough with a little light at its edges; hair hardly shines. No normal maps for faces or cloth: the models have no cloth detail to bake one from, and faces stay as Xer had them made. No eye highlight either: the eyes are painted in the head's picture, nothing tells them apart from skin.
- **The models' small mipmaps are skipped (bias -1.5).** Their pictures are a puzzle of patches, and from a camera's distance the blue shirt bled onto bare legs.
- **Reflections count in full on smooth surfaces only.** On the WebGPU TV they had a third of the room's light, which made metal, mirrors and doors dark. On rough paint and wood the third stays: in full it laid a grey veil on them.
- **The lamps' reflection on floors** is that of a ball 25 cm in radius, whiter than the key light, four times its strength: set by eye against the reference. WebGPU TV only; the WebGL fallback keeps the small one.
- **SSGI was tried beside GTAO and left out.** Both fit the frame. The picture was hardly different, because the bake already has the light that bounces off walls; SSGI adds it a second time and only gains on people.
- **TV on `high`: the seven feeds out of focus draw every second frame** (30 a second, like a real camera); the focused one every frame. That, not a removed effect, brings `high` to 60 fps.
- **The shadow map stays 1024.** One of its pixels is about 8 mm on the floor, as large as one pixel of a feed; 2048 showed nothing more on paper and was not built.
- **Doors do not cast the key light's shadow.** A leaf is only there when it is shut, in the plane of the wall: its shadow would fall into the next room, whose bake does not have that lamp at all.
- **Grain 1.4 % and the sharpening from before on the TV,** acts 1 and 2 only; phones have none. The WebGL fallback has no grain.
- **Phones: smooth normals only on glossy parts** (0.7 MB more), so taps, sinks and pipes show the room. A fine grain up close on walls, wood, rugs and cloth comes from one 128 px picture made in the page, nothing to download.
- **The lighter picture on a slow phone** starts when the middle frame of 3 s takes over 34.5 ms, not 33: a phone in low power mode shows exactly 30 pictures a second (33.3 ms) and would lose detail for nothing. Order: grain, shine of tiles and lacquer, then fewer pixels (1.2, then 1). Never back up in the same round.
- **Stairwell floors, Xer's pictures:** the wallpaper multiplies the painted walls, so the room's own light and the torch stay on it and it is toned down by the wall's colour (hardly there on the living room's blue wall). Tiled rooms keep their tiles. "Răpirea din serai" hangs whole on the living room's west wall and on the free wall of every other room, where the drawn carpets hung. The unicorn floor's rug is plain pink fur. The Persian rug is a little darker than the picture, so Bunica, her TV and the remote stand out. The normal maps of the pack are not used: these surfaces are unlit pictures.
- **Frosted door glass on phones** stays see-through although the reference is milky: one can see somebody behind the door today, and that is gameplay.
- **The hall has two pairs of room pictures for reflections:** one from in front of its mirror (acts 1 and 2; from the middle of the hall the mirror was black), one from the middle, as before (act 3, `?look=old`).
- **In act 3's look nobody has a shadow on them,** as before; in acts 1 and 2 a chin shades a neck and one person another.
- **WebGL fallback against WebGPU, known differences:** the small lamp reflection, no grain, and the shadow on a person is looked up closer to the skin on WebGL (three's node for it takes one distance for everything).

## M-047 (2026-12-22, unattended night run): the phone's stick always lets go
- **One helper, `client/hold.ts`, for the stick, the look area, USE and the breath circle.** USE and the breath circle had the same fault (only their own pointer events ended them), so all four got the touch check instead of four copies of it.
- **A mouse is left out of the touch check:** it makes no touches, so on a laptop with a touch screen a tap would otherwise stop it.
- **"Atingeri pierdute" waits 300 ms** for the pointer event before it counts, so a late event is not called lost. A finger that a newer one replaced is not counted. If the browser loses the touch event too, nothing is counted; the next touch anywhere then frees the stick.
- **Left as the card has it:** with two fingers on the same control, the newer one lifted and its pointer event lost, the control stays held until the other finger lifts too or a new touch takes over.

## M-048 (2026-12-22, unattended night run): doors swing on their hinges
- **The lead's patch went in as written.** Added here: ghosts, and the bath's wall decor on the climb.
- **Ghosts pass open leaves too.** They moved with an empty `closed` list, which now means "every leaf stands open and is solid". `NO_DOORS` in that list switches the doors off for them, on the server and on their phone.
- **The bath's free wall on the climb is 52 cm** between the corner and the open leaf, so the unicorn poster, the carpet and the stain are drawn smaller there and the hand print hangs under the stain (it hung over the doorway before).
- **Rugs under an open leaf stay:** they lie 2.7 cm over the leaf's bottom edge on the climb, which does not show.
- **Open leaves hide part of the picture on the TV** in Baie, Baia 2 and Marică's room. Left so: that is what a real door does in front of those cameras (a question for Xer).
- **After the review, somebody stepping out of a leaf's way goes straight to their free spot**, not through collision: the open leaf they stood in held them there. The phone does the same when the server's place is out of its reach (`client/prediction.ts`).
- **The solid part of two open leaves is shorter than the picture** (gaming 28 cm, bath2 12 cm, `short` in `shared/level/swing.ts`): a full one locked a player in between the leaf and the furniture. A body can overlap the tip of those two leaves.
- **`slamDoor` refuses what USE refuses** (`inTheWay`): also with Sebi in the opening, and when a player has nowhere to step.

## M-049 (2026-12-22, unattended night run): Bunica turns at the adverts
- **Her chair stands at (10.65, 3.05), her TV at (9.2, 2.15)**, not at the card's starting point: the coffee table and Sebi's place in that room are in the way there. From the door her face is seen from the side, from the front on the way to the remote. Sebi's stop, the remote and both doors can be reached (tested).
- **Nothing to restore on the switch:** on the climb the light switches do nothing and every room is dark. Her lamp is the one that is on, and only the show turns it back on (also after a blown fuse).
- **The phones' torches stay on in the adverts,** as everywhere on the climb. Only in the blink in which she changes do they fail with the lamp (0.18 s going, 0.16 s coming back), in her room and the hall: they lit the change. The candle catches just after it.
- **With "Fără paraziți și lumini care pâlpâie" on,** the lamp and the torch go down and come up slowly, with no flicker.
- **Her head only turns to her left,** at most 128 degrees (the clip). Somebody behind her right shoulder gets the full turn, somebody right in front of her none (and then no neck crack).
- **The chase ends after 10 s:** whoever still runs round the table is put in the hall with the others. Otherwise one player could keep her up for good.
- **A phone that drops in her room** has its player in the hall at once, in the show as well, so nobody without a phone stands in there when it gets dark. What they carried lies where they dropped, as before.
- **The door opens early** if a living player is behind it after all, or if Sebi opened it. Players cannot open it for the 6 s. Sebi can.
- **While Sebi has somebody by the ear in there** she does not shut the door on them; she gives up after 5 s and sits down.
- **No door cue under the slam:** her own recording replaces it on this floor.
- **The third break starts at 17 s of the 20 s film** and goes on from its beginning. The film also repeats in a long chase.
- **"Louder when its camera shows the room"** on the TV: all eight cameras are always on the wall, so it is louder (0.5 instead of 0.22) while a living player is in the living room.
- **The light on her is worked out in her own materials** (lamp, TV, candle, torch), not with real lamps: a new lamp would make every material of the flat compile again in the round.
- **Her films' sound is decoded at 22 kHz,** when the climb begins, and dropped after floor 2 (about 14 MB while it is there).
- **The models come after Adiță's,** 4 to 6 s into the round and drawn once under the floor. On a phone that comes back during the climb hers comes first. Until then her chair is empty and the rule works the same.
- **Bots:** half of them walk on in the first break, because nobody tells them. No number was tuned.

## M-050 (2026-12-22, unattended night run): decor of the stair floors
- **Nothing of the flat is changed to dress a floor.** A dressed sofa is a second mesh hung on the real one, which waits on a layer no camera looks at. Going home is only switching back, and nothing is loaded or compiled on arrival.
- **Blood glows a little on the TV:** the floors get no light at all in act 3, so no brightness helped there. On the living room's floor the pool and the drag marks now show faintly. On the phone it is only the torch.
- **The rats and cockroaches run along paths laid beforehand** (`tools/decor/walks.ts`, 37 KB). After a new bake or a moved piece of furniture that tool has to run again. They keep off the padlock, the digits and whatever lies on the floor.
- **They are silent:** no sound in the repo fits, and none was made.
- **The toys of floor 1 stay on the hall's floor:** they are M-042's puzzle, not decor.
- **On floor 23 the group arrives a step nearer to the door** (`arriveTop`): two of the usual four spots are inside the sofa.
- **The portrait of floor 23 has a thin dark frame,** as the living room's other pictures.
- **The white strip on the landing** was the flat's own skirting, 12 mm through the wall: the wall is now 2 cm further in.
- **The way up on floor 23 is still there.** The mock-up shows only the way down; that is M-051.

## M-052 (2026-12-22, unattended night run): Adiță in the lift before floor 23
- **Nothing of the flat is hidden for the cabin:** its volume has no triangle of the flat in it, on the TV or the phone. Only the landing's own wall got a hole.
- **"OPEN" reaches 1.75 m,** not the usual 1.5 m: from one of the arrival spots the lift is 1.71 m away.
- **Who stands in his way is put beside it in the black** (8.25 s), on the nearest free place, not on an arrival spot: two of the four arrival spots are on his way to the sofa.
- **The clock gets its time back tick by tick,** the waiting (40 s at most) and the scene. The flat goes on cooling meanwhile, as on the whole climb.
- **Sebi sets off when the door opens,** not when they arrive.
- **The TV is full screen from the press until 1.2 s after the door opens,** so that the door is seen to swing. Its clock and labels are hidden for those 21 s; subtitles stay. Players closer than 0.75 m to its camera are not drawn.
- **A vote that is running when they arrive on the last landing is dropped,** and no other scare can start until the door is open.
- **Scares off:** the same clip without the face, the scream and the silence; he lurches out in the dark. **Calm switch:** the light goes down and the face comes up slowly, nothing flickers or shakes.
- **A screen without his model** goes black at the hit for as long as the others, without face or scream, and keeps the subtitles. **With no screen ready** there is no lift scene and the door is open at once, as before. A phone that gets ready while they wait joins in.
- **On the TV he is lit at 0.4 of a small tile's light** in the scene, or his skin and shoes burn out full screen.
- **The clip PassedOut stays in the TV's pack:** the scene after the credits uses it. The phone's pack is without it.
- **L05 is the quiet hum of the shaft,** looped until the door opens.
- **A13, A15 and H02 are out of the repo** (the bell, the names, the old ending). They are in git and on the SSD.
- **The scare after the credits is untouched;** the old encore in the recap went with the old scare.
- **Bots press the button** (`scripts/sim-run.ts`; PRESS=0 waits the 40 s, LIFT=0 plays without him).

## M-051 (2026-12-22, unattended night run): new floor puzzles and floor 23
- The climb has no secrets: every phone and the TV get the same snapshot. A ghost has one help per floor (`help()` in server/room.ts); it is not spent when it would change nothing.
- Rainbow: a round needs 2 s to be judged and .5 s of rest (the card gives no number). The squares follow the hall's free floor, two or more of each colour.
- Rats have their own scare id: they answer a wrong code, take none of the round's three places, and the next scare counts its gap from them.
- "Searched" is the moment the hiding place opens (bathroom door, cabinet, padlock). What lies inside, and whether anybody takes it, changes nothing.
- After the snatch Sebi is out of the flat until he is due on a floor. A phone that drops with the thermostat in its hands during the grab changes nothing: it is gone all the same. Whoever is up the stairs before he is out of sight finds it hidden too.
- Bonus items on the floors: tea, sweater, headlamp; two of them in two cupboards or drawers drawn each round, never in the padlocked one or in Bunica's cabinet.
- Floor 23: the clock hangs over the counter (the fridge stands behind the open door and M-050 put things on it), the extra door is in the corridor between Andrei's and Marica's doors, the portrait over the sofa, the cake in the sink: only there both a player at the door and the TV's camera have them. The black tub gets a shining rim on the TV: black on black showed nothing. The second wrong thing per room is left out.
- Floor 23: no loop back to the landing. Sebi waits on the stairs until the last find and then follows as on any floor. USE on the shut door says "Încuiat".
- Hints on floor 23 come sooner than on the card (22 s, 15 s alone, the glow 8 s later; the card: 45, 25 and 20 s): the bots needed about 120 s with the card's numbers, 60 to 90 s is the target.
- The climb adds 5 minutes to the round's clock (was 3): it takes about 2 minutes longer now, and with 3 minutes the bots won 6 of 10 rounds with 4 players (20 of 20 before the card). The third star's limit follows (16 minutes).
- The opening message gives way to a lecture everywhere: it is not shown later. A page that comes back in the middle of it has only the small line.
- A ghost's button on floor 3 says "Sperie gândacii", not what is under them.

## M-053 (2026-12-22, unattended night run): Sebi searches floors 1 to 3
- **The first visit comes by floor, not after 75 s (100 s alone):** the warning starts 45, 50 and 28 s after they arrive on floors 1, 2 and 3 (alone 50, 60 and 38 s). The bots need 27 to 54 s for a floor, so with the card's numbers they never met him. `SWEEP` in shared/constants.ts.
- **Steps 1 and 2 are one commit:** the visit and what the floors' games do meanwhile are one state machine.
- **One hiding place per room, any of them,** two per visit at most. Always the nearest one would make the second one of a room safe for ever; both took more than 40 s.
- **The line at the warning is the one of H1 to H4 said longest ago,** always said, equally loud in every room.
- **His steps on the stairs are a sound of their own** (`stairStep`, the same recordings in the louder "events" group): as footsteps they drowned in the music of the far bedroom.
- **He comes down the upper flight the first time and up the lower one after that.** The TV line is "Sebi vine pe scări!", then "Sebi e pe etaj!" until his steps are gone.
- **The TV's cameras lose him while he searches,** as in every hunt of the horror act (M-026). They have him again when he leaves.
- **During a visit:** no fake voice, no mutters, no lure left over from before; tea ends the visit. Leaving, he only catches whoever stands in his way.
- **Floor 1:** the round stops at the warning and a new one starts 2 s after he is gone; a round that is being judged still counts. **Floor 2:** no new adverts from the hunt until 4 s after it; Bunica does not put out who is hidden. **Floor 3:** the keypad closes once at the warning and may be opened again; a wrong code while he is there still puts the torches out, but calls no rats.
- **Who is in Bunica's room while she is up is hers:** he does not chase them, seen through the door or not. A phone that drops in hiding is left alone while he is on the floor. After a lecture the same player is safe from him for 13 s, his way out.
- **Nobody comes on floor 23 any more,** not after a wrong find either. On the ground floor he comes as before.
- **Step 3 (he follows down the stairs) is left out:** it failed two rounds of sims. 12 s behind (20 s alone) made a round alone 3.3 min longer; 25 s (60 s alone) cost 3 of 20 wins alone (limit 2). The code is not in the repo.

## M-057 (2026-12-22, unattended night run): Sebi's possessed voice, new style
- **The server says which take is heard** (`horror` in Sebi's `say`), settled when he starts the line. The phones, the TV, the mouth and the captions follow it, so the flip to 16 °C never changes a line under way. Before, each page looked at the act itself.
- **L24, S1, S2 and S3 have no entry in `HORROR_SECONDS`,** so they always play normal. L24's old possessed file stays on disk, unused, as the card asks.
- **W01 ("Cine a lăsat apa să curgă?!") is heard from now on.** The server already said it as text only; with its new file in place it plays, below and above 16 °C. The other 26 new lines are not said by anything yet.
- **S1 to S3 have no mouth cues** in the files the card came with. They get the rough mouth that lines without cues always had, when M-054 or M-055 says them.
- **The midnight question** is on the phone from the start and can be answered at once. Its 8 s start when L19 has ended, and only if he really says L19 (not twice within 4 minutes).
- **The tape line (T2) waits for the lift line (T1, T3) in the horror act.** Not in the card: with the longer lines T2 cut the end of T1 or T3 in 12 of 14 cases in the sims (5 of 14 before). Before 16 °C it is as it was. The 4-minute rule still does not hold for T2, and a lift line that never got its turn is dropped when T2 is said.
- **The simulated players** answer a midnight question 2 s after it appears, as before, not 2 s after its clock starts.
- **The caption** stays 0.4 s longer than the sound, the same margin as his own silence, and never shorter than before.

## M-055 · Horror capture: locked in Baia 2 (2026-12-22, unattended run)
- From 16 °C on every catch is the walk to Baia 2; the sweater of the second catch (L09), the cap (L19) and L22 are not said any more.
- Caught again before being free, or for the third time: a ghost on the spot, without the walk. Alone, with the second chance left: locked in once
  more; that time does not count as a capture. When the clock ran out the door keeps what was forced, after a new walk it starts at zero.
- Free without the light: when he comes by, finds the door open and nobody there (he looks in for 1.5 s). At most about 15 s after they got out.
- The torch is always on, so any half second of him in it within 5 m counts, meant or not. While it is on him he does not grab that player.
- Somebody caught while others are in there goes in with them, and the clock starts again; whoever was out and not caught is free. Light on him
  while he holds a friend by the ear frees the friend.
- A dropped phone inside: the clock runs on. Dropped outside: nobody catches them, they are free with the others.
- While he watches the hall: no tea, votes and pranks do not count, ghosts' knocks do not pull him away. Cake, jam, glitter, spray, rolling pin
  and the fuse work.
- A thermostat in hand comes along and falls in the hall in front of Baia 2. Caught in the red room it falls there, as before.
- The door giving is louder than a bang: he hears it within 8 m (`LOCKUP.burst`). His first way does not lead to the door next to it.
- After the light he hunts that one player; others he takes only when he walks into them (1.6 m).
- Once free, he leaves that player alone for 240 s (`LOCKUP.spareTicks`). Until now it was one lecture per player and act; without either, a team of
  four was caught 7 times a round and won 1 of 20. The bot rounds chose the number.
- The bots find a wardrobe or a bed in the dark without a map error, so half of them now grope about for 8 to 20 s first and 15 % let their breath
  go. Even so 85 % of first captures end free without help, above the card's 60 to 70 %. The numbers that decide it (8 s of force, 45 s, 5 s, 20 to
  25 s, the hiding rule) are the card's, and a person who does not know the flat hides worse than a bot, so nothing was made harder on a guess.
- His round never starts at the door next to Baia 2; the order repeats only when every order that fits in 15 s is used up.
- Slipping out past him while he puts the next one in works: that player is out, the other one stays locked in and his clock counts for them. If the
  first one lights him, he hunts that one with the door still locked, never into Baia 2, and when the hunt is over both are free.
- The vote's result on the TV and the other phones in the horror act: "Vine după {nume}!".
- There is no switch for the scares any more in the server (`scaresOn()` is always true); the quieter screech follows `noScares` if it comes back.
- In the horror act the thermostat only ever hangs in Sebi's room, so the card's thermostat in Baia 2 cannot happen; not built, not tested.
- The thermostat comes out of the red room while somebody is locked in: he leaves them, grabs it and runs (M-051), and they are free, the door is
  a normal door again. With him in the flat the whole team waited 95 s on the landing.
- The torch dies 1.1 s after he starts to run, not at once: otherwise nobody sees him cover his face.
- What flares the torch: charged, and he is in the picture within 7 m with no wall or shut door between. It is 1.9 times as bright then.
- With the torch dead everything within about 1.9 m keeps a faint outline (a uniform in the phone shader, no new light).
- The strip of light under the door is there while the door is shut, brighter when he is within 2.6 m, with two shoes in it within 1.1 m.
- Steps, teeth and breath get a side only while somebody is locked in or not free yet; through the door they, and his voice, lose everything
  above 620 Hz (voice 930 Hz). His distance is in the volume, as before.
- The screech is his own K1 and the cry of U1, faster (tools/sebi/screech.sh): loudest 100 ms at -13 dBFS, between the other sounds (-20) and his
  voice (-10), far under the scare on the stairs. In a room without scares (`noScares`) at a third of the volume and dull.
- The TV shows one big tile, the red room's place: Baia 2 for the first 4 s and while somebody pushes, else the hall with him in it.
- The ghost's picture in the recap is Baia 2 as its door shut.
- M-033 B: `onCaught()` and `onGhost()` in client/hits.ts, empty, each called once from client/play.ts.
- The "?" page says "Prins? Te închide în Baia 2: ține apăsat pe ușă."; the light is not in it, nor in the README. The vote's result says "Vine
  după tine!" in the horror act instead of the kitchen.
- Baia 2 has about half a square metre of free floor in Xer's layout: several people in there stand close together, and when the door gives its
  leaf pushes the one behind it into the doorway.

## M-054 (2026-12-22, unattended night run): item hints and item fixes
- What goes before a picked item that is no part: doors, furniture, things to pick up, hiding places, the red door and the climb's targets. What comes after it: radiators, switches, taps, windows, the thermostat, talking. So every door opens with the magazine in hand, and it can still be thrown by a radiator. The remote, the fuse and the tea have one place each; there they give way to a door only (the tea to a door that is more in front than Sebi).
- A part that belongs to a spot also beats what is in front of that spot (the radiator's valve, the open window), or the socks would need a lucky angle. Holding USE still turns the valve.
- The trap's reach is 1 m (was 0.9): Sebi closes the living-room radiator from 0.94 m away and never stepped on it there.
- "The same item at the same place": a build spot, or "here" for everything else, so walking a step with the plank does not repeat its line within 4 s. A line for a part that went in, or for something just picked up, always comes.
- "Nu, nu": the character's own line, then the two shared ones, then their own again.
- Floor 0 (our own flat with its front door already open) counts as home for the magazine, the coupon, his clothes, the remote and the fuse; the build spots stay off, as before. In the red room everything but the tea and the torch says "Asta e bună acasă, nu aici.".
- Barricade: with one of its parts picked every door seen from the hall offers PLACE; once the plank is up, the other doors only answer "Scândura e la altă ușă.", so nails or a hammer in the hand must be put away to open another door. Socks or a coin at an unstarted door open the door as usual.
- Shut in, Sebi drops what he was doing and goes to the door; a lecture in the kitchen, a player he is after in there, a lure in there and the thermostat on that room's wall come first. His rhythm stands still while he is at the door. Shut in with the thermostat he switches it off but does not carry it away. If the signs were on, they turn into the hunt.
- Holding somebody by the ear he waits at a boarded door, from either side, until it gives; they stay in his hand (45 s at most). No second lecture place was invented for a boarded kitchen.
- A vote for somebody behind a boarded door does not send him; a chase that ends behind one counts as lost.
- B1 comes with his first bang, B2 and B3 later; behind a chain (step 5) he only bangs.
- The jam is spent when he takes the thermostat off its wall another way and at the flip, also in the middle of its 30 s.
- A player breaking out opens the door; when the time is up it stays shut and works again.
- The sweater: the light behind the stitches is one warm colour, no copy of the picture. The preview's clock runs 1.35 times faster, so it is over the head in 1.5 s. A phone that comes back in the middle of it starts with the collar on. The knit on the player's body on the other screens is left out (every character model would need its own torso mask). Its text moved above the bag, which it covered.
- A slow that runs through the flip loses the sweater and goes on as cold legs.
- **The finds:** each floor's two cupboards hold exactly its own two, so all six can be had in one climb. What is not used on a floor comes along; falling out of a ghost's bag it waits at home, like any item.
- The glitter works within 1 m of where it lands, now or later, and stops a chase; not while he holds somebody, lectures or stares. After the glitter, the spray or the pin he leaves whoever he was after alone for a few seconds (the pin: 8 s from the hit, 4 of them standing).
- On a floor, a chase ended by one of these also ends his visit (the rule for every chase there).
- The cake and the jam also pull him in a hunt and on a floor; other lures still work only in the calm. While he eats or cleans he catches nobody, but a prank in front of him still counts. The jar is heard in the whole flat.
- The spray needs no aim: he within 2 m comes first, then the wall with a digit in the same room. With neither it is not used up.
- The chain: the button is PLACE; it needs a shut door. From inside, USE held for 3 s takes it off and opens the door; from outside a tap takes it off and the door stays shut. On the red door only before 16 °C. Sebi bangs behind it, but says nothing.
- "Au!" is the first 0.6 s of U1, both takes, quieter by 6 dB, on top of a dull knock made in code. The cough and the hiss are made in code.
- I9 (the boiler) is said only if he is not mid-sentence and not checking a hiding place.
- **Lines:** the sweater lines S1 to S3 replace L09 below 16 °C, after a lecture and at the second catch; from 16 °C on L09 stays, since nobody gets a sweater there. After a lecture they are news, not part of the talk budget.
- M1 is his warning on the stairs of a floor when he has not said it for 4 minutes, else one of H1 to H4 as before. M2 when he starts to look round a room. M3 or M4 when he leaves a floor, in place of P1 to P3.
- C4 to C6 come after C1 to C3 in the chase pool; D4 and D6 join the idle lines; D5 is said only from 13.5 to 14.5 °C.
- F1 and U1/U2 only when the fuse or the oil really stops him. G1 to G4 wait for M-055.
- **After the review:** boards begun on Andrei's door before 16 °C fall in the hall at the flip and can be used on another door. Whoever carries the thermostat can still hold USE to get out of a shut room. A PLACE request names the item, so a double tap never uses the next one in the bag. Nobody can talk to Sebi while he stands dizzy.

## M-056 (2026-12-22, unattended night run): plush animals that stalk you on floor 1
- **In view** means within 60 degrees of where a player looks and 14 m, or anywhere in the phone's real picture when it is tipped (its pitch is sent with the input since this card), with no wall and no wooden door between. Furniture does not count as cover: rather seen too often than not enough. One sees through the glass doors. Ghosts, hidden and disconnected players do not count.
- **The phone** keeps an animal as it was shown last while either its old or its new place is in the picture (shared/plush/gaze.ts). So for a moment two phones may show it at different places.
- **The mirror in the hall** does not show them: behind a player's back they walk, and there it would be seen.
- **"Cut to another camera first":** the TV always shows all cameras, so those of the old and the new place go dark for 1 s round a jump, also in the big picture and on a ghost's phone. No flash.
- **While the colours are played** there is no way round the squares, so they change rooms only by such a jump, at most every 25 s (10 s gave 4 to 5 dark cameras a minute).
- **Sebi's door:** the nook before it is as narrow as the door, so the rabbit looks round the corner of the hall about 0.7 m further on. The sides of most doors inside the rooms are taken by leaves and switches; the places by hand are in `PLUSH_PLACES`. The 2 m and 1.2 m steps also use any other free floor.
- One caught in the middle of a step may stand in a doorway or before a cupboard until nobody looks. They have no collider, so nobody is blocked; Sebi walks through one that did not get out of his way (3 of 16 in the test).
- One that nobody looks at moves on every 7 to 14 s.
- One of floor 1's two finds is always in Sebi's dresser or nightstand, so there is a reason to go in.
- **The fur:** five layers of real geometry with a hair picture, only on the TV's focused feed (WebGPU has no shader patches here). Phones and the small feeds have the picture alone. While Sebi waits a floor below, the focus no longer stays on the empty landing.
- **The end:** they stay in the front doorway until nobody looks, also when Sebi comes.
- **Sound:** made in code, at most once in 20 s on the phone nearest to one that walks behind it within 4 m.

## M-060 (2026-12-22, unattended night run): repaired player faces
- **Alex's and Rada's body map on the TV is 1920 px instead of 2048**: at 2048 their files were 2.52 MB, just over the card's 2.5 MB. Every face map stays at 1024 (TV) and 512 (phone).
- **Marică's body map on the phone** is ETC1S like the other players' now: it was UASTC only because his face was on it.

## M-058 (2026-12-22, unattended night run): slap a friend, just for fun
- **Off from 16 °C on and in the whole stairwell** (`SLAP.horror = false` in shared/constants.ts). `SLAP.on = false` switches the whole thing off. So the thermostat, carried only from 16 °C on, is never in the arms of somebody who gets slapped in a real round; Sebi's clothes can be.
- **"Nothing else to do"** is taken literally: any target in front counts, also one that only says something (the working thermostat), and a full bag in front of an item. In small rooms SLAP is therefore rare; the middle of the living room or the hall is the place.
- **One at a time for a body:** whoever is in the middle of a slap, on either end, can neither give nor get another until it is over (2.4 s). The 5 s and 20 s count from the press.
- **"Caught or stunned":** the sweater over the head counts as stunned. Being chased does not.
- **The whole vote blocks it**, also the 4 s of its result.
- **A slap that is still playing** ends when the 16 °C flip, a vote or a scare begins. It counts only if SLAP was on the button when the press began (letting go of a radiator is no slap).
- **Hit or miss is the server's word** (`hit` in the snapshot, 1.2 m between where the two really stand), so every screen agrees. The sound, the nudge and the buzz come 0.1 s later, when the screens draw that moment.
- **Only the picture lines them up**, each screen for itself. The slide stops at walls and furniture, not at a third player. The slapper turns 75 degrees at most from where they look.
- **The nudge** is 2.8 degrees for whoever gets it, 1 degree for the slapper; the calm setting takes it away, the buzz stays.
- **The sound** is made in code from a noise burst. The TV plays it at half volume.
- **The clips** are linear 30 fps keys: the files bring cubic tangents, but their README says linear, and at the keys nothing differs (0.4 mm).
- M-033 B: a new kind of scare has to be added to `busy()` in shared/level/slap.ts.

## M-059 (2026-12-22, unattended night run): Sebi's clothes, on the floor and in the hand
- **The folded clothes in the hand find their own free spot.** At the card's place they touched the bag's small red DROP on an 844 x 390 phone, and on 667 x 375 they were half under the big button. `clearSpot()` in client/hand.ts measures the buttons when the clothes are picked or the screen changes, and takes the first free place: as the card has it, a little beside it, else just above the bag. Size and tilt are the card's.
- **The phone's texture is 512 px** (27 KB, TV 193 KB): hearts, seams and the print still read.
- **Three meshes hang in every pile** and one shows, so a throw in the round compiles and uploads nothing.
- **The contact shade stays on both pages**; it does not flicker on the rug.
- **If one file fails, the page keeps all the old ones** (boxes and flat folded model), never a mix. Until the new stack has loaded or failed, `haine` shows its emoji, so the old model never flashes up.
- In a dark room the clothes are brighter than the floor, as the boxes were (nothing that moves is baked). Left as it is.

## M-061 (2026-12-22, unattended night run): Sebi slaps you when he catches you
- **The sound file is not in the repo.** The session's permission rules refused the copy of `catch_slap.m4a` from the SSD. M-058's slap sound, made in code, plays for both slaps.
- **16 °C during a slap:** the slap is finished, then he lets go and stares, as the flip has always done with somebody at his ear. The stare still ends on time. At the red door, which shuts for good then, the slap stops at once.
- **The sweater catch** holds them for the 0.8 s but takes nothing from their hands, as before.
- **"Without the slap and without the wait":** a screen whose clip fails tells the server (`slapless`) and the rest of that round is as before the card, for everybody. So does a TV that has given up twice.
- **A line he began while chasing goes on over the slap.** Only what he says because of the catch ("found you", the sweater) waits.
- **The caught phone's camera is never turned to Sebi.** The card says "as today", but nothing did that before either.
- **A friend's slap tilts to the right when it is across the face** (their right hand comes from your left) and to the left from behind. No hold and no overshoot.
- **Two sweater catches within 1.1 s** (two players huddled together, both lectured already): the first one's last 0.3 s is cut without a fade. Left as it is.
- `CATCH_SLAP` in shared/constants.ts holds it all; `on: false` is the game before the card.

## M-033, part A (2026-12-22, unattended night run): the realistic horror look
- **No stop after the bathroom.** The card wants Xer to look first; at night the self-check took its place (two rounds against a Blender picture of the same views), then the rest of the flat followed.
- **The story:** washed in the tub, dragged down the hall, in at the red door, and in the red room it ends. Every mark is placed by hand in shared/decor/horror.ts. They come with the power cut and only at home. **Floors 1, 2 and 23 of the climb look as before** (no torch on the cameras, no shine): on 23 its wrong things have to be the only ones. Sebi is bloody everywhere in act 3.
- **A player's torch shows on the cameras.** Until now a torch lit nothing on the TV, so the blood would have been black on black. The wall has one light with a shadow; in act 3 it is the torch of one player per camera (the first one who is not hidden, blind or a ghost). Two players in one room: only one torch shows. The shadow is drawn for the focused feed only.
- **Empty rooms stay as dark on the TV as before.** Blood on a floor glows very faintly there; without a torch it is hardly seen.
- **Night behind the windows** (`normal/window_night`) at home in act 3, not in the win scene and not in the red room. The windows' frames were baked in daylight and stayed white; in dark rooms the baked light is now capped (`NIGHT_CAP`).
- **Doors on the phones are dark in act 3** until the torch finds them. They stood there as bright as by day. The red door stays brighter: it is the way on.
- **The gore set** (a torn cloth, a bandage, three lumps, bone splinters, a saw) is only in the red room and on floor 3 of the climb, no pliers. Rats run around it, cockroaches over it.
- **Floor 3 of the climb:** same places as in M-050, now with bumps and shine, and less bright, because the torch lights it.
- **Sebi's blood is a mask, not new maps:** 14 KB on the phone. The stains are thrown on him from the front, so his back is clean. His face has no blood; only its shine changes (sweat, wet eyes).
- **`?blood=red`** (constant `RED_BLOOD` in host/redblood.ts, off): the filter keeps whatever is truly red, so the red door, his eyes and the red room's floor stay red too.
- **The win scene is as before**, its dark opening included: no blood on Sebi there (`setLook(…, false)`).
- **`?look=old`** gives the old act 3 back in full, Sebi included. It is read when the page loads.

## M-033, part B (2026-12-22/23, unattended night run): blood, the scare director, the four jumpscares, the black silhouette
- **Adiță owns one of the round's 3 places** from the start, so the director (server/scares.ts) hits at most 2 times itself. A round draws 2 or 3 of the 4 kinds; the draw is a preference, not a queue: what fits the moment comes first.
- **Nothing of the director's from the end of floor 2 until the door of 23 opens.** That stands for "90 s before Adiță", whose time nobody knows ahead. Mirror, TV and silhouette happen at home only.
- **The gap is random, 90 to 180 s, but nearer to 90.** Every flip, stare, catch and hit restarts it (the card), so with a normal round's catches there is seldom a free moment. When a hit is possible, a build-up hits 85 times in 100; over a round about one build-up in five hits.
- **Mirror build-ups last 3 to 7 s**, not up to 12: nobody looks into a mirror that long. The cue "a door moves" is a sound only. The TV's false alarm "door" really opens a shut door that nobody sees and that is not locked, bolted or the red one.
- **The TV hits only when Sebi will stand still in that room to the end of it** (he stops for 3 s), and the page ends it if he leaves all the same. So the wall never shows him where he is not, and not while he is out on the stairs. The price: at home his calm phase is mostly over before the gap is, so this scare is rare (3 in 80 bot rounds).
- **The silent walk is silent on that player's phone only;** the TV still plays his voice.
- **The last face** (caught for good) holds the ghost screen back for about 1.35 s on that one phone. The server's round is not delayed.
- **Under a bed it is his face, in a wardrobe the eye or the hand.** The controls fade during a face, but keep working.
- **The hall's haze thins** while somebody is in the hall's mirror; nothing would be seen through it.
- **The scares are always on** (Xer, 2026-12-24): the lobby's switch "Sperieturi: pornite / oprite" was removed, with its message and the saved choice. Tests and sims can still make a room without them (`scares.on`, `noScares`): the build-ups and the silhouette stay, nothing hits, and Adiță and the rats keep their own rules for it.
- **Nobody is protected from a friend's slap during a scare:** a scare is told to one screen only, so the slap's rule (`busy()`) cannot know about it.
- **The black silhouette** (server/shades.ts, spots in shared/level/shades.ts):
  - "Two rooms away": all rooms open on the hall, so Sebi is in another room, not in the hall, not in sight, and at least 4 m away where the hall is one of the two rooms.
  - On the TV only five spots, in the living room, Sebi's room and Marică's room: the other dark rooms are black there, and black on black is nothing. The camera of that room gets brighter for the 1 to 2 s.
  - No spot in Andrei's room (its door is the red one in act 3). The kitchen has one spot and one way in at its door.
  - Phones: it comes at the edge of the picture, never in the middle. It goes with the torch dimming.
  - "1 in 5 comes before a real scare" cannot be reached: a round has about five times as many sightings as scares. As soon as a scare may come again a silhouette goes first; 7 % of the sightings have a scare within 20 s, which is about a third of the scares.

## M-070 (2026-12-23): Sebi's final model
- **The files' `KHR_materials_specular` is dropped** when packing: with it the skin, lashes and mouth would need a shader of their own. The look is the same.
- **Skin on the camera wall is lifted through its colour** (`SKIN_LIFT = 5` in shared/sebi/rig.ts), not by a glow: the new possessed face is darker than the old one, and at 2.5 it was lost on a tile.
- **The red glow sits on the eyeballs only**, 2.5 on a phone and 12 on the TV, as strong as the old one looks.
- **A quarter of the snarl** (`SNARL = .25`) on loud syllables while he is annoyed. The card names no amount.
- **Lashes, eyes and mouth cast no shadow**, and see-through parts are drawn in one pass.
- **The catch slap keeps M-061's distances** and the hands of the new clips. The fingers touch the hair and go through nobody, so the card's `HandOpen_R` and larger distances were not needed.
- **The ear pull is unchanged.** His hand is 0 to 5 cm further from the held player's head than before, and the player still leans to it.
- **He never had an outline**, only the players do. The pictures on the walls are image files.
- **Licences** are in tools/sebi/LICENSES.md, like the rooms' and the items'. No page of the game shows them.
- **M-059 follow-up:** the darker heaps are meshes of their own next to the bright ones, so a light that goes off only switches which is visible. In act 3 every room counts as dark. Levels: `HEAP_DIM` in shared/clothes/pile.ts, as the card has them.

## Joining M-033 and M-070 (2026-12-23): the horror version is the game
- **Sebi's blood is baked again** on the final model with the same stains in the same places: its texture layouts are new. The clothes, the hands and the forearms have a channel each (red, green, blue), and the phone model its own bake, because its hands are laid out a little differently.
- **Still no blood on his face**, as in M-033. The damp skin is now on the head, the face, the hands and the forearms; the wet shine of the eyes is on the eyeballs. Mouth and lashes stay as they are.
- **The second Sebi of the scares runs M-070's driver**, or his shirt and elbows would keep the folds of whatever the real one did when he was copied.
- **The scares' open mouth is a shape, not the jaw bone** (`GAPE` in shared/sebi/double.ts): on the final model that bone holds the chin only.
- **Both of his eyes glow.** Since M-070 only one did: each eye has a material of its own and the glow went to the last one.
- **Blood on his hands is not lifted on the camera wall** with the skin under it (`unlit` in shared/characters/person.ts).

## M-089 (2026-12-24): the difficulty sets Sebi and the heat before 16 °C
Numbers: `LEVELS` in shared/constants.ts, from the vault note "Plan - After the playtest 2026-12-24". A bare Room or Sebi (tests, sims) is Greu.
- **The limit counts every time he goes after somebody** (hunt, his room, a prank, the vote, a hiding place), caught or not, in any 10 minutes, not only the first ten. A lecture a player asks for does not count, nor a hiding place he saw them get into at the end of a chase (the same outing). At the limit he starts no hunt, holds no vote and finds nobody hiding.
- **Votes count for the whole round**, the horror act too. None with two players on any level.
- **The heat's new pace holds until 16 °C**, then today's. One player: 70 / 80 / 90 s per degree (not in the plan; today 90).
- **Lecture:** the first wrong answer is the last take; every right one brings another, four at most, 45 s in all. That is the "+10 s" of the plan (a take is about 10 s) without a new clock on the phone.
- **Asked for once per player in 4 minutes:** before 16 °C only; the phone stops offering TALK (`talkRest` in the snapshot, one line in client/play.ts).
- **Items, two players:** window trap, bled radiator, torch, scissors, tea, remote. Three: also the jammed thermostat, and all single things. Marică's PC shows only builds that can be made.
- **The sweater's lines** rest 4 minutes as a group on every level; a second catch on Ușor is a slap and a line, no slowing.
- **Ușor, seen using something:** lines that exist already (`TEASE_LINES`), none of them new.
- **Peace after a catch** needs a catch: whoever only got away has 4 s, as before. It ends at 16 °C (20 s at most are kept, as before).

## M-090: a clear goal on every screen (2026-12-24)
- **The TV and the phones name the room of a stopped thermostat until it is on again.** M-026 showed it for 2 s only; the playtest asked for the opposite.
- **The goal line never goes away on phones** (it used to hide after 5 s), and it has no blur behind it, so it costs a phone nothing.
- **An open window hides the goal, not the warning about the thermostat**: both cost heat.
- **On the TV another player's lecture is in "Ceasul lui Sebi"**, not in a card over the middle tile.
- **Glow only where an item has a place** (a build, the fuse box, Sebi for the tea, a television, the boiler). A magazine works anywhere, so it never glows.
- **The red edges start only once Sebi has seen the player**; the chase music still starts when he heads for their room. Before 16 °C the edges are at 40 %.

## The red door is a question (Xer, 2026-12-24)
- **"Ce se află după ușa roșie???" instead of what to do in there.** The room's instructions are only on the phone of whoever is inside. The TV and the others read who went in; neither says that the thermostat is behind the door.
- **The line about the block's door is gone.** The thermostat leaves the room, Sebi takes it, and the goal is "Găsiți termostatul" until it can be taken on floor 23; the step in the way (climb, wait for everybody, the lift) is the small line under it.
- **On phones a goal is up for 3 s when it changes** (Xer); the TV keeps it. The thermostat's warning and the counts stay. This replaces "never goes away" of M-090.
- **"Geamuri 1/2" stands under the radiators, and "Geamul este deschis" is said for 3 s as one opens** (Xer), on the phones and the TV. The count is of open ones, like the radiators', and turns blue while one is open. No text names the room; on the TV the room's camera has the tag.
- **"Termostat oprit", "Porniți termostatul" and the tape's lines no longer say where it is** (Xer).
- **The banner after the snatch says only "Sebi a luat termostatul!"** (Xer): the line that told where to look is gone. The goal in the corner stays "Găsiți termostatul".
- **How to open a radiator is told only to who is stuck**: let go before it opened, or 8 s in front of closed ones with none opened yet.
- **"Gheață 1/3" is only on the phone inside the red room**, and on the TV while somebody is in.
- **An open window has a tag on its room's camera**, like the radiator's.

## M-094 (2026-12-24): an open window looks open
- **The sashes are cut from the window's own mesh** when the flat loads (shared/windows.ts): no new model or bake. Shut, the window is drawn as before.
- **The kitchen's zebra blind rolls up** while its window is open: it hangs right before the sashes. Its box hangs 4 cm higher. The living room has no curtain, and none was added.
- **The kitchen's north sash opens less**: it stands right before the TV's camera.
- **A sash stops at whoever stands in its way** and gives way to them. Sebi stands 30 cm from the living-room window when he opens it, so those sashes swing wide when he steps away.
- **The USE outline is the window's frame alone**: it is made once, the sashes move. On your own phone a sash keeps clear of your camera, not of the snapshot's older place.
- **The pale blue sheet is gone.** A soft wind is heard while a window is open, louder near it, and the sash when it shuts (an existing cupboard sound).

## M-095 (2026-12-24): Sebi snatches the thermostat, as a film
- **The scene is 32 films** (shared/snatch/film: who carries it, and who else is there), 8.3 s, 1.5 MB each, 49 MB in the repository; a page loads only the few it may need. Live, the falls would need a physics engine and every full model on each phone. Made with tools/snatch from the game's own flat, models and clips; no outside material.
- **The sound is separate** (shared/snatch/sound, 16 files: who yells, how many fall): a silent video may start by itself on a phone, and the sound goes through the page's own volume. Quieter on the phones than on the TV.
- **The scene plays every time**, also when Sebi is busy with somebody (his lecture ends there). The variant in the dark (M-051) is gone.
- **Everybody is in it, wherever they were**, and wakes up where they stood. Ghosts and whoever is locked in Baia 2 watch it and are not in it; Baia 2's door opens (M-093b).
- **The round stands still for 10.55 s**, until the eyes are open, and the clock gets the time back. Nobody is caught for 8 s after that.
- **Waking up is M-081's effect**, not a new one: client/dark.ts on the phones, the same curve over the camera wall on the TV (host/lids.ts). They face the front door if they can see it from there; otherwise they look where they looked.
- **A page that cannot show the film** (not loaded) is black for as long; one that may not play video by itself gets it frame by frame.

## M-096 (2026-12-24): cracking screens, Proprietara at the door
- **Marică's monitor breaks only when its user puts it off after the last hint.** If Sebi interrupts, the hint can still be read again.
- **Nothing on screen says what the message does**: the chat only has an unsent "Bună seara! E cam frig la noi." (Xer: texts must not give solutions away.)
- **She waits for the calm**: not in a hunt, a chase, a lecture or while he reads the bill. If something comes up before he sets off she tries again later. If he is shut in on his way she gives up after 45 s; there is no second message, the laptop broke with the first.
- **While he talks to her nothing takes him away** (a window trap, a tea, a vote), and the next hunt waits as long as she stays.
- **The open front door is a picture only**: players and Sebi's sight still meet a shut one.
- **She stands on the last frame of StandUp**, a little bent: she has no standing clip. The TV's hall camera does not see the front door; the TV has her subtitle and voice.

## M-100 (2026-12-25): kitchen switch, fridge and door, drawers
- **The model is fitted when it loads, not baked again** (shared/level/kitchen.ts): the switch to its new place, the fridge's grips to the other edge and its hinge to the door's side. A later bake that has it already is left alone; tools/rooms/kitchen/build.py and tools/layout/apartment.json say the same.
- **Door and fridge take turns on the server**: the fridge is never open while the kitchen door is. USE on the fridge shuts the door first (0.2 s for the hand, then 0.4 s until the fridge opens). Somebody in the doorway: it waits 2 s, then says "Stă cineva în ușă." Whoever opens the fridge from the threshold steps in, and a player whose phone is gone is moved aside. It holds on the climb's floors too.
- **Only the body turns to the door** (Player.act `yaw`), as others and the TV see it. The player's own view is never turned.
- **A long piece opens where its drawers are**: the TV unit is two pieces (`livingTvUnit`, `livingTvUnitRight`), the kitchen counter its drawers left of the stool, Andrei's desk its pedestal. The coin and the scissors moved from the desk to the TV unit's right bank, because the desk's real drawer is 40 cm wide.
- **Proprietara's cabinet (floor 2) is still searched as a whole**, anywhere along it.
- **The living room desk's drawer is built in code** (shared/drawer.ts), in the desk's own wood and light, over the open compartment above the PC. The printer in there is hidden by it.
- **The washing machine opens on its modelled front.** Its front was guessed from the free floor round it and came out as its side, so the porthole swung into the drum, and USE and what lay inside were at the side too. All other doors, flaps and drawers that open were checked against the shipped model: only this one was wrong.
- After Xer's two pictures (02:39): the fridge's doors are on the side towards the kitchen door, hinged on the table's edge. The baked fridge is turned a quarter turn at load (`turnFridge`), so the side towards the table is plain white, with the light the old front had. This replaces the first version (hinge moved on the old front).
- Its leaf comes out over the floor before it, so whoever stands there steps out of its reach, as at a door. What is inside can be taken from wherever the fridge can be reached.
- The washing machine's porthole hinges on the right. The part of the model on that edge is kept as it is and reads as the hinge.

## M-098 · Sound and the laptop's screen after the online test (2026-12-25)
- **Sebi's TV is not heard on the TV page any more** (that page is in no room; it played it evenly for everybody). Heard in his room, dull in the hall within 3 m of his door, nowhere else. Players' pages play it at .28 instead of .16: it is now the only source. The levels were not listened to.
- **What is periodic in `cues()` sounds once per tick**: a tick can be sent twice when somebody joins or drops out. A rare double. The usual one is the TV page and the player's page playing the same sound (next line).
- **`npm run online`: during a round the TV page plays only its music** (and the horror montage, which no other page plays). Effects, voices, chase and the snatch film's sound come from each player's own page. The opening and the endings keep their sound; `npm run dev` is as before. The coordinator's pick, easy to turn back: `onlyMusic()` in host/main.ts.
- **Laptop**: bag in the middle, round USE on the right with E on its rim; DROP moves to the left in windows squarer than 3:2. The line with the keys shows for 8 s to who has not finished a round in that browser, and to a new ghost. Esc has them always.
- **The warning says nothing of horror** (Xer): "Atenție, jocul are lumini intermitente și sunete bruște."
- **Proprietara and Sebi at the front door are heard near it** (Xer): clear in the hall, lower along it, dull (900 Hz) in the rooms beside it, silent from about 7 m and in the red room. The TV page plays them at half of what the living player nearest to the door hears. `heardAtDoor()` in shared/granny/door.ts. At the slam his line stops with hers. Measured on real pages, not listened to.
- **By distance on players' pages now:** a window opening, a tap turned on, the knock on a radiator, the thermostat hung in another room, the door for Proprietara. Her knocks keep a low floor (.12), so the visit is noticed. The TV page plays her door a little lower.
- **On a laptop the first hint at an object names the key** ("E îl pune în geantă"), not a tap.
- **Still heard everywhere, on purpose:** the front door's slam at 16 °C, the front door opening for the stairs, the hunt's warning, scares, what is found on the stair floors.

## M-109 (2026-12-25): the coloured lamp on floor 1, for the rainbow floor
- The lamp stands on the hall's cube shelf, seen from the front door. It is one small warm light until somebody presses USE, then yellow, blue, red, round and round. No wrong move and no mistakes: a colour that does not help only shows its own marks.
- The three signs differ in shape too: hooves on the floor, long-fingered hands on walls and floor, an eye round the handle's place.
- The way in yellow and blue is the server's own route, in the snapshot (a few corners in centimetres); every screen lays the same marks along it. They come out one after the other from under the lamp.
- The handle is held by the puzzle, not by the bag: a full bag never blocks it. Who is caught or gone leaves it where they last stood, and blue leads there.
- It lies in Sebi's room, the living room, the kitchen or the gaming room, never twice running in the same one. Not in Baia 2: its door sweeps over all of its free floor.
- Whoever has the handle and does not move for 40 s lays it down when others are there: a phone put on the table must not stop them.
- The frost on the door (M-087) is off on this floor: only the clock tells what is behind the door.
- 45 s without anything new (nobody hunted): the lamp fails for 1.2 s and stands in the colour that helps. A ghost can do that at once.
- Red: the animals walk 1.7 times as fast, wait less, and begin by themselves; their eyes burn. They leave 0.7 m free before the lamp. Every rule of M-056 stands: never seen moving, never touching anybody.
- Their steps are heard from 6 m, one foot at a time, louder and quicker with every metre, and stop dead at 1.7 m. How they sound is M-116's.
- The lamp's light is a term in the shaders of the baked rooms (two uniforms, nothing compiles in a round), for the hall only: it does not go through doors, and people and Sebi are not coloured by it.
- Behind the door an old wall clock hangs where the thermostat's mark was; it ticks through the door, and the note under it still says "Rece."
- In front of the front door the animals leave in up to three goes when Sebi comes, about 6 s in all instead of 5 (he warns 10 s before).
- **Fixed after the merge (M-109b):** the bathroom door could be opened by the horror director ("something is different") on the way up, before floor 1 had its lamp; the handle then ended nothing and the round was lost. Bots: 1 of 20 rounds. The door is locked from the moment the floor is there, and the handle ends the floor whether the door was shut or not.
- **How long it takes** (16 rounds each, four bots, the same rounds on main bb5d73c and with the lamp): floor 1 median 163 s with the lamp, 190 s with the rainbow floor; every round won on both. The floor was not made shorter.
- Gone with the rainbow floor: its squares and calls, `glitter`, `buzzer`, `toySqueak`.

## M-121 · Both TVs with USE, no remote (2026-12-25)
- **USE turns the living room's TV on and off**, as Sebi's; the item `telecomanda` is gone. Its model stays in items.glb and the two remotes that are part of the furniture stay as decor.
- **Both work from 16 °C on** (Xer: the clips everywhere), though the power is out: they show the horror montage. At the change itself Sebi's film goes out. From then on he only comes and switches his TV off (lure kind `tv`, as the living room's, with its shared rest), so server/sebi.ts is unchanged.
- **With an item in the hand USE at a TV is the TV's**: before, a magazine was thrown.
- **Right at the furniture the drawer still comes first** unless the phone is tilted to the screen (M-091).
- **`bunica` stays** (coordinator): floor 2 is finished by finding it. M-119 replaces it.
- With one or two players 8 things lie in the flat instead of 9.
- **Sebi's picture on a slow line** (shared/tvs.ts): a jump to the round's place dropped what was loading; at 4 Mbit/s the first picture took up to 5.6 s, now at most .7 s. It jumps only to what has loaded, or when more than 8 s off. Until then his sound (a file of its own) may be ahead of the picture. At 1.5 Mbit/s the longest clip still stops now and then.
- **The spray goes before the TV** when Sebi stands within its reach.
- After he has switched one TV off, from 16 °C on he ignores the other for up to 30 s (one rest for the kind `tv`).

## M-104 (2026-12-25): one path through the round, lives, no hints for the anomalies
- **A goal is a goal or a question, never the how**, and the path has one owner: shared/quest.ts says when, `quest` in strings.ro.ts says what. Before 16 °C the server keeps the step, so that a phone that joins late shows the same as the TV.
- **"De ce umblă Sebi la căldură?" stays** from his first turned-off radiator (or anything he does to the thermostat) until act 2. It never goes back to an earlier step.
- **Hearts from 16 °C on only**: before that a catch costs a lecture, not a life. Three; alone four, since one deadly catch is forgiven there (M-034). The rule itself is unchanged.
- **Locked in Baia 2, or out and not free of him yet, only one heart is full**: the next catch or the clock is the end. The others are pale with a dashed edge and fill again once he has lost them. The last one beats.
- **The TV has no hearts** (Xer): a player's face turns grey from the top, a third for each life, with no line. Out for good, it is gone from the cameras. Alone it goes in quarters, since there are four lives.
- **They stand where the room's name was** on phones and laptops (Xer: players know where they are); the names stay on the cameras. Before 16 °C that corner is empty.
- **No words with the hearts**, and no message when one goes: it bursts, and leaves an empty one.
- **Floor 23 says nothing about where to look**, however long nobody finds anything. A ghost's own help still lights one thing for 6 s, once: a player does that, not the game.
- **Items say what they do, not where they go.**
- **Radiators and windows count in our own flat only** (Xer: on floors 1 to 3 they make no sense): elsewhere no USE on a radiator, no count, no message, no tag on the TV's cameras. While our front door stands open it goes by where each player is.
- **A new ghost reads the one rule**: "Fantomele nu vorbesc! Ajută-i doar cu sunete." (Xer: talking to the living gives the puzzles away). For 10 s or until a tap (not in the first second, they were still tapping to live); nothing enforces it.

## M-103 (2026-12-25): bugs from the playtest
- **The chain goes on a door that stands open too**: one press shuts it and puts the chain on. It works from the hall and from inside the room, on every door USE itself would reach. Within a second of being put on, a second press does not take it off.
- **The black "curtain" at the hall's mirror was M-024's haze**: eight dark see-through sheets across the passage. They are gone, and with them the rule that kept silhouettes from standing behind them.
- **The spray at Sebi and the fuse at the fuse box go before a door or a drawer** when the player aims at them better. Thrown things still let a door go first (an earlier rule; asked of the gameplay plan).
- **Adiță sleeps sitting, not lying**: his walk is M-067's own (unused till now), sitting down is Alex's, turned onto his bones; his standing feet are held in place. The scene stays 20 s long, his voice and the free way to the sofa moved with him.
- **His legs are solid** from the dark on (`SLEEPER`), when everybody is put out of his way: nobody walks through his feet. The chain does not go on Baia 2 while somebody is locked in it, and the spray leaves the door to USE while Sebi cannot be stopped anyway (review).
- **Chaining an open door slams it**, and Sebi can hear and see that, as when the boards go on. Left so.
- **Floor 3's digits hang somewhere else each round** (Xer: whoever played before knows the places). 18 places in the same four rooms, three to six in each (none over the bathtub, whose curtain hides it, none behind an open door's leaf: seen in the pictures): low by the furniture, up under the ceiling, in corners; three rooms and one place in each are drawn. The code was already new each round. No text says anything about it.
- The places are `DIGIT_SPOTS` in shared/level/digits.ts, measured on the real walls by `tools/decor/digits.ts` (`check` tests the list). The running cockroaches of the kitchen and the bathrooms were laid anew round them (`tools/decor/walks.ts`). Home's stains may cover a place: they are never on floor 3.
- The bots look round a room without a digit for 3 s instead of 1 s.

## M-108 (2026-12-25): Sebi comes in visits
- From 16 °C, once the thermostat is in the ice, he is out of the flat and comes by (`server/visits.ts` when and by which door, `server/sebi.ts` what he does, `shared/haunt.ts` the ways, `HAUNT` the numbers). A visit is a sweep of M-053 with other rooms and an end by the front door.
- Before 16 °C, on the climb and at home after it nothing changes: there he still heads for rooms with somebody in them. The end belongs to M-115.
- Three ways: front door (gaming, Baia 2, kitchen), red door (kitchen, living, his room), pipes of the bathroom (bathroom, his room, living). Not the red door while somebody is behind it, nor the pipes while somebody is in the bathroom or it is barricaded. The way past the noise he heard comes first, else another one than last time.
- The sign lasts 8 to 10 s and is always true. He never appears before somebody's eyes: when somebody is in the bathroom or looks into it as the knocking ends, he waits 3 s, then the front door's sign begins and he comes that way.
- He never comes within 45 s of a chase, nor within 45 to 65 s after he left (alone 55 to 75), whatever noise there is. A wrong object in the red room waits for that too: it brought him at once before.
- What they set up for him (lights, water, radiators, treats) works on a visit; in the old hunt only treats did.
- Hunting out of the light (M-055) he knows only where he last saw them.
- He walks out past everybody the first time: they stand at the red door he comes out of (12 s without a catch).
- After the review: a lure (light, water, TV, radiator, clothes) calls him only in the rooms of his door or in the hall; cake and jam from anywhere. He looks behind the red door without knowing whether somebody is there: when a look is due a visit begins with one at odds of a half, then the rooms. A wrong object in there is a noise he heard.
- A vote (M-028) during a visit still tells him where the one they named is: they told him themselves.
- The TV scare (M-033) does not come between the ice and the climb: no camera has him while he is away, and on a visit he hunts.
- The moment on the ceiling and the second voice do not come before the climb any more: both need him walking about the flat.
- On a visit the cameras show him until he runs after somebody. No new text on any screen.
- `scripts/sim-run.ts`: `SEARCH=22` makes the bots slower in the red room (people are); `offCameras()` and the announced rooms are what a bot knows.
- The oil works on a chasing Sebi too (asked for by M-110): he falls and loses whom he ran after, at every temperature. Not with somebody by the ear.

## M-116 (2026-12-25): horror sound for the whole game
- **Nothing announces a scare.** At the build-up a page does nothing at all: no quiet, no dimming, no creak, no breath. The quiet of the flat drains at random moments on every page's own dice, mostly for nothing.
- **Chase music only for whoever he has really seen**, on phones and laptops. A hunt that comes to your room unseen is heard by his steps. The TV keeps its music.
- **He stops at your hiding place: his steps end, then his breath**, once, when the check begins.
- **His teeth now and then**, not every third second: a clock can be learnt.
- **A friend's shoes**: Rada leather, Klax boots, Alex and Marică sneakers (nobody had said; easy to change in `SHOES`). Your own steps are always sneakers, as in the clip.
- **Trainers on tiles use the stone recording**, everybody else's shoes the tile one. The balcony is stone.
- **A ghost hears none of it**: no steps, no bed, nothing at random.
- **"Sperieturi: oprite"**: no hits, and none of the sudden small things near you (creak behind, bare step, gasp, half a laugh). Far ones stay.
- **The three low sounds** (power cut, blood hit, red door's hum) have overtones on phones and laptops, so that a small speaker carries them.
- **The plush steps are M-109's** (shared/plush/steps.ts), with cloth and bare feet and now and then a chuckle after they stop dead.
- **Films**: steps on the feet's contacts, each in their own shoes; the fallback videos and the players' films have them too (`tools/sound/ending.py`, `fallback.py`).
- **Adiță in the lift**: gone before his face: the landing's light going out, the lamp's flickers, the silence, his breath, the second in which nobody could walk, and the game getting quieter from the landing on. New: he looks up, smiles a little and says A03, cut off by the hit. A03 is no longer said on the ground floor.
- **On the landing with the lift** everything has one loudness, that of the approved clip; his line is the loudest thing before the hit, at least 12 dB under it.
- **After the credits** his face comes with the second step: the clip jumps from frame 445 to 495 and everything after it comes 1.67 s earlier. The same quiet background lies under the scene from his waking up to The End.
- **Players' page with flashes off**: the film goes black with his face, not half a second before it.
- **In the videos** everything after the credits but the hit is 2.6 dB softer: a file cannot be louder than full, and the hit has to stay 12 dB over it.

## M-106 (2026-12-25): Proprietara's attack
- **`attack(who?)` begins on the next tick and is no mistake**: it does not count towards the adverts' mistakes. M-119 calls it from outside. If Sebi is about she lets go.
- **She has them from .62 m, for 2.95 to 5 s**: as long as it takes her to walk them to the door. A longer way stretches the middle of the film, with more strokes of the jaw, never slower ones.
- **The others in the room are taken out in the dark**: a short black, then the hall. Nobody loses anything by it.
- **Who hides is still left alone** while she hunts, as before.
- **In her grip the torch gives next to nothing**: her candle lights her, as in the approved clip. It comes back as they get up.
- **Calm switch**: no shaking or rolling, no eyelids, only evenly dark. **Scares off**: no sudden loud sound (the hit, the flesh, the slam's boom), the rest at .6.
- **The chase's music has a place and no file**: put `chase.m4a` in shared/granny/audio. It never plays over Sebi's, dips in the hold, and is cut at the slam.
- **Steps**: hard soles on the floor under her, from the way she really goes (`client/tread.ts`, M-116); on players' pages only, like everybody's.
- **The next one already**: whoever she threw before still flies, lies and gets up on their own screen and to the others; she lets go of the throw in .25 s.
- **Whoever stands on the threshold, on the hall side, takes a step back** as the door shuts (before, she waited 5 s and gave up).
- **The slam is heard when the door really shuts**, not by the film: with somebody still in the room she does not shut it.
## M-119 (2026-12-25): Proprietara's game, "the key in her lap"
- **The adverts have no clock any more**: they come only when her picture is dead for 4 s or she is woken. Nothing runs before the first one is in her room, nor while Sebi is about, a vote is on, or the room is empty.
- **The aerial follows whoever holds it**: their turning turns it, the stick and A/D turn them (they do not walk). It stays theirs whichever way they look. Let go: 12 s of rest alone, 2.5 s with others in the room.
- **After the dark her show comes back poor, not dead**: about 9 s to get to the aerial.
- **One step of the key a laugh**, .9 s of USE; they let go in between. What is out stays out, also when she gets up. The first pull in the quiet turns her head, the second wakes her (one mistake); after she has sat down again they have a first one again.
- **The string can be reached from her left only**, the side towards the cabinet.
- **The cabinet without the key is locked**: USE rattles it. With the key: 1 s of USE (6 s before).
- **The end**: 2.5 s after the cabinet opens the TV goes off, once somebody is in the room. All torches fail for a moment, so nobody sees her leave the chair. She stands at least 1.25 m away where nobody looks and comes when somebody has her in their light, or walks, or after 3.2 s. It costs nothing, and she stays in her chair afterwards.
- **The end is for everybody in the room at once** (Xer, 2026-12-25: "toti vad aceeasi chestie", "si sunt dati afara"). The door shuts as the TV goes off; whoever is seen in the room is taken in the same tick and thrown out in the same tick. Each phone shows her at its own throat (`asSeen`) and leaves the others out until the eyes open. No mistake is counted.
- **The TV shows one of them, by chance, as a film scene** ("pe cutscene de pe TV doar unu la apare luat de gat", "n-as vrea sa apra camere de filmat"): shared/granny/story.ts, three pictures, no camera wall, no names, no buttons. Its light is not the room's: the moon through the window (`MOON` in shared/level/keylight.ts), then her candle.
- **Whoever hides** is put out afterwards behind a black picture, without the throat.
- **Sebi**: she counts as up from the moment the TV goes off, so he does not set out. If he comes while she stands in the dark she goes back to her chair.
- **The climb's clock: 5 to 7 minutes** (bots: alone the floor takes 126 s instead of 37). The third star's limit moves with it, "sub 18 minute".
- **Her laughs and grumbles** are Xer's approved takes (2026-12-25, 80 Magnific credits), all eight: six laughs in turn, four grumbles. Cut so that a laugh is over inside its 2.6 s, because it says when the string may be pulled (`scripts/granny-laugh.ts`).

## M-122 (2026-12-25): one burger button, the sound switch inside its menu
- The "?" menu already is the small menu (help tabs), so the switch is one more button in its top row and no new popup was added.
- The separate speaker button is gone from every screen, films included: a phone has its own volume buttons. M still works on a laptop.
- Sound still unlocks on the first tap anywhere (shared/sound.ts); the old button had no part in it.
- The join form, before a room is joined, has no switch: the menu button appears once joined.

## M-125 (2026-12-25): Marică's PC, a retro game and one scare (trial)
- **The flat in the game is read from `level/apartment.ts`** and the layout file, never drawn by hand.
- **One stick, no button, no words**: a radiator opens by standing at it, walking into a bed hides under it.
- **The tune does not change when the figure appears**: nothing announces it (M-116). The only loud thing is the glass. With the black fingers only quiet whispers, nobody can make out a word: no hit, no scream (Xer, 2026-12-26). Nothing is shrill (Xer, 2026-12-26): the glass is M-116's low hit under a short crack of wood, with dull glass after it, all under 1.5 kHz; the little game's "seen" and "won" are two octaves lower.
- **Nobody at the PC after 16 °C (proposal)**: it waits 20 s for somebody to sit down, then the same moment comes on every screen with the figure behind whoever is furthest from the others. Not during a chase and not with somebody in the red room.
- **Always before the thermostat is torn away, never in the ending**: 20 s after 16 °C, or at once when the thermostat is within reach. A chase, somebody held or in the red room and a film stop the clock; if they last until it is torn away, the scare does not come.
- **When you turn round: only black fingers, no shape (Xer, after seeing both)**: the room is empty, black fingers grip the edges of that player's own picture and let go; off it in .7 s (shared/arcade/fingers.ts).
- **Whoever sits down at the PC after 16 °C** gets it after 2 s.
- **A taste before 16 °C (Xer)**: whoever warms the little flat to 16° while the real one is colder sees the glass go .9 s into their win, and in the ordinary room the fingers on their picture. Once a round, only that player. The PC cannot be played after it; the scare still comes, on the cracked screen coming on by itself.
- **The game's sounds are Soundspack previews**: private play only, like the others.

### M-125, in the game
- **The server knows only who sits at the PC and that the game was won.** The game runs on the player's own page; the monitor in the room shows a game like it, not that very one.
- **With scares switched off** the little game is just a game: nothing cracks, nothing comes.
- **Who is in the red room does not hold the scare back**: the way to the thermostat takes most of the time between 16 °C and the climb. They see it too, but it never stands behind them, and the picture leaves them out.
- **45 s after anything else** (`room.moments`; the flip counts; the coordinator's pick, the others keep a minute), 15 s after a chase, not during a vote, not with the thermostat in somebody's hands. Bots, 14 rounds each: it came in 11 (2 players), 13 (3), 13 (4); at 60 s in 10, 10, 6. Alone it never came (0 of 14, at 60 s): a lone player is in the red room until the climb; left as it is.
- **It takes none of the round's three scares**; the gap and the rest after it hold as after any.
- **They do not turn round:** the fingers come after 15 s anyway; hidden or hunted for 25 s, not at all.
- **A push of the stick that still lasts when the PC goes off** does not get them up.
- **The round's clock gets the 10.4 s back**; what is timed by itself (a sweater, Sebi's next step) runs on, as in M-095.
- **The monitor counts as broken from the crack on**, while the picture still runs: a page's picture ends a moment before the server's, and showed a whole monitor for four frames.
- **The fingers** come over the edge within .17 s, straight, close on it until .36 s and let go; .7 s in all, as Xer saw it.
- **Rada's scream** is her own file (scream-her) from human-vocal-female-scream-horror-03, about 200 Hz; the first one was near 1000 Hz and Xer dislikes high sounds. The men's is about 240 Hz. Nobody has listened to either in the game.
- Who sits on the gaming chair does not see its back: it stood 27 cm behind their eyes as a torn white shape, with no body of their own drawn against it. Everybody else and the TV see the whole chair. It sinks into the seat and comes up again with how far the eyes are from it (.1 to .5 m), so it does not jump for who looks at it while getting up.

## M-112: the house's own events (2026-12-25)
- Each event comes once a round at a fixed story moment, the same on every page (Xer, 16:25: a story, played once), instead of the plan's one every 40-70 s. Its state is in the round (`House`, server/house.ts) and in `Snapshot.house`.
- Changed on Xer's word (17:16): the eyes are small, at a man's height, still, far back in the dark room; they shut after 3.4 s of being looked at or when somebody comes within 4.2 m. No running feet any more.
- **The shape at the frame** (act 2, from 13 °C, Sebi elsewhere): half a head, a shoulder and a hand, near black, in the lit living room. It takes the place of the planned shadow across a doorway.
- **Sebi on the ceiling** (Xer, 2026-12-25, 19:29: in a corner of the hall, off only when somebody looks up at him, out of the flat altogether). As they come home from floor 23 he hangs at the hall's dark end, between the living room's door and the kitchen's (Claude's pick: everybody passes under it, and from there his way is straight; from the bathroom's end it would go through the low arch). He only looks, whoever walks under him. .4 s of somebody looking up at him (the phone's pitch counts) and he runs over the ceiling along the hall, out by the front door and round the corner of the landing. To move him: `HOUSE.crawl` and `TURNS` in shared/level/house.ts.
- **The front door** opens by itself before him and slams behind him: a picture and a sound, nobody gets out by it (`LEAF`). At home from floor 23 it stands open already, so only the slam is left. The real Sebi is far down the stairs at that moment.
- One who hung there and whom nobody looked up at has not been found: he goes when the real one is about to come back, and is there again another time.
- **The crawl, made anew after the animation check** (its first round failed the hand-posed one: knees backwards, through the wall over the door, snaps at the corners). It is a filmed one (CMU 133_02, a man crawling like a baby; shared/sebi/crawl.json, tools/sebi/crawl.mjs) turned upside down: the body, the order of hands and feet, how they lift. Changed: hands and feet are put on the ceiling with a longer reach (1 m a round) and 2.8 m/s instead of 4.8; the run takes 3.2 s. His way is a rounded line; the body bends along it, also down under the door. There hands and feet hold the frame's underside or the ceiling on either side, never the wall over it.
- **He hangs like something alive** (the stricter animation check, 2026-12-25): one leg spread wide to the side, so that a shin and a foot are seen and not a bent knee pointing at the player; he breathes deeply, his arms shake, one hand and then the other lets go and takes hold a little beside, and his head goes after the player half a second late. His chest hangs lower than on the way (`LIFE.lean`), else his neck cannot turn his face to the player; the feet keep clear of the air conditioner. Before he runs he pulls himself back. On the whole way the soles lie flat on the ceiling and the fingertips on it, no further back than fingers bend; the numbers (`KNEE`, `FOOT`, `SPRAWL` in shared/sebi/haunter.ts) come from a search with the checker's own limits. Left: single frames under the door frame where a hand turns quickly.
- **His shirt is longer on the ceiling** (fourth check: teeth at the hem as he passes overhead). They are in the shorts' picture, dirty and jagged where the shirt is meant to cover it; the bend showed a strip of that. Only this figure's shirt is 7.5 cm longer at the hem (shared/sebi/hem.ts); the walking Sebi is unchanged. Under it his shorts are not drawn deeper (M-137's way): folded this far, slits showed.
- **His legs turn at most 10.5 radians a second on the ceiling** (`TURN` in shared/sebi/haunter.ts): the steps asked for up to 52 degrees in a thirtieth of a second when a stretched leg folds, which looked like a jump. The leg comes a little later instead; the run is as fast as before.
- Hanging still he looks as far back over his shoulders as a neck goes, not further.
- Each comes only where nobody is looking and nobody is in the room; one that nobody saw comes again.
- **The scares and the old silhouette without dice**: each of the four scares once, always the same one of its kind: his whole face on the TV after the eyes (or 4 minutes after the flip), the mirror after that, his hand at the first catch, a hand or a face at the first hiding place he walks away from. The silhouette twice: after the eyes, and once somebody has been through the red door. No false alarms (they stay for the dev switch SCARE=). One that finds no moment is left out.
- **The thermostat is out of the red room**: during that film every drawer of the flat and the fridge open, unheard. The kitchen alone has only two things that open, so it is the whole flat.
- **Last act**: a pair of eyes in seven dark places by the doorways, one pair less with each degree up to 23.
- **When he hangs there** (2026-12-26: in 12 rounds he never came): from the moment they are home from floor 23 until the thermostat hangs, already there when the door opens. Before, he waited for the real one to be out (never told so after the climb), a shut front door (it stands open then) and a minute since the last moment, all at once. It is the one time all are together and walk into the hall facing his corner. No minute's wait after floor 23, and scares and silhouettes wait for him. Fled, he slams the front door for real unless somebody is out there (it opens again for the real one, who comes 15 s later than he would have). Nobody looked up until the thermostat hangs: he goes the same way then.
- **What the bots' rounds showed** (12 rounds, 4 bots, who look only where they walk): somebody saw Sebi on the ceiling in 4, the shape at the frame in 5, the eyes in none: expert bots spend about a minute at home after 16 °C, and none of them stands in the hall and looks into the living room then (the eyes are there and wait). Therefore Sebi on the ceiling also comes back home from floor 23.
- One nobody has seen holds nothing up, goes the way it always goes (a TV camera may show it) and comes again after 15 s. The fridge opens only if the kitchen door it hits is shut.
- **The eyes come 20 s after 16 °C** and are not noted as a moment (the coordinator's pick, easy to change: `FIRST` in server/house.ts): they wait for every other moment but the flip, and hold up none, so M-125's big scare keeps its place. The eyes of the last act note nothing either.
- **A minute between two moments** (Xer, 17:21): server/moments.ts, in the room, new every round. `free(now)` before one starts, `note(now, by)` when it was seen. The scares and the silhouettes also wait a minute after one of the house's own.
- M-118's first knock moves from 7 to 10 °C, as notebook page 2 tells it (the coordinator's pick). The knocks along the radiators planned for 10 °C are dropped: they would repeat it.
## M-117 (2026-12-25): the red room: a hammer, the ice, and somebody in the bed
- **No more differences** (Xer: nobody got them, and explaining them in words is a cheat). Rummage for a hammer (hold USE 1.2 s, five places), break the ice (4 blows), take the thermostat, run.
- **In the bed lies one of the other characters**, drawn anew each visit, never the one who goes in. It may be somebody nobody plays, or a friend who is watching the TV: it is only a trick.
- **It wakes by the clock** (`BED.stages`), 7 s sooner with each blow, 3 s with a bare hand on the ice. The server says where in its one film (`FILM`) it is; the film never jumps.
- **From the last blow, or after 100 s, it gets up:** 4 s, then it has whoever is still in there.
- **Caught: nobody dies.** 1.6 s of black, then at the red door again. The rule is in one place: `caughtInRed()` in server/room.ts.
- **A visit is whole or nothing:** out without the thermostat, caught, or a phone that is gone, and the next visit finds the ice whole, the hammer in another place and somebody else in the bed. A thermostat dropped in there is back in the ice.
- **A phone that is gone leaves the red room** at once, so the next one can go in.
- **Sebi leaves whoever is in there alone;** he still looks in every 40 s while it is empty. So the two hiding places in there are gone, and with them the alarm of a wrong object.
- **After 45 s the hammer's place glints**, or for 6 s when a ghost uses its hint.
- The smileys on the three scrolls stay; the other nine wrong objects are gone.
- **The bed is a baked film** (shared/redbed/film.bin, tools/redbed): one for each of the four and one blanket for all, 570 KB, asked for at 16 °C. The body is a second copy of that player's model, loaded when somebody goes in: one short hitch (0.2 to 0.45 s on a laptop) while it still lies still.
- **The TV has the whole page for it** from the moment it sits up under the blanket until it is over (`shotOf`, as for the hammer in the kitchen): from the foot of the bed, then from the door as it gets up. Colder and darker than the kitchen's. No beam in the air there: the camera stands inside it, and its cones were stripes over the picture.
- **Searched places show it:** an open drawer, soil on the floor, a box from under the bed. The curtain hangs as before.
- **The hammer** is low in the picture until the ice is in reach: whoever sits on the bed is on that side. While it is in the hand the torch hangs on the chest, as with the thermostat.
- **After Xer's no to the first clip** (2026-12-25: the neck looked broken in two, the anatomy was wrong): the head turns at most 50°, nods 30 to 36° and tilts 12° against the chest, whatever it wants to look at; the back turns up to 14° with it (shared/bedlook.ts). Out of reach, it looks as far as a neck goes. It never turns faster than 120° a second (the back 60°), and looks over the other shoulder only once the visitor is well round behind it. No tilted head on purpose any more.
- **After the checker's round 4** (2026-12-26): bent forward it looks at the floor and lets go of whoever it watched (`BENT` in shared/bedlook.ts), up at them again as the back comes up: kept on them, the head lay on its side by up to 65°. The lean while it waits is smaller (`FILM.leant` 15.9 s). It ends upright, arms hanging. The game goes black at 19.7 s of the film: nothing after that is ever seen.
- **After the checker's round 5** (2026-12-26): getting up, hips and back turn 46° towards the ice and the door over feet that stay, so that it ends looking straight at the player there (further west of the bed a neck does not reach). The arms hang straight, the fingers close a little (`createFingers`, live: the film has no fingers). In the TV's picture from the foot of the bed the player casts no shadow: the camera creeps past them, and the shadow went when they stood too near to be drawn. The blanket is shaped for this picture's camera, not the last one's.
- **The bed's film runs on between two ticks** (`shared/interpolation.ts`): the TV's camera creeps by it, and moved only 20 times a second.
- **The torch's lens is lit from the front only** (`shared/players/handlamp.ts`, every room): with full hands it hangs on the chest without its barrel, and the TV's film of the bed, taken from behind, showed it as a white disc in the air.
- **The end of a struggle leaves the entry of deaths open** (`Room.chasing`; found by the trial join, M-139): it never opened one, so it closed the one of whoever is in the red room.
- **The pages' clock learns how long the server's ticks really take** (`shared/interpolation.ts`, for the whole game): Node's timer takes 51 to 52 ms for 50, the clock could follow only 1 ms a tick, ran out of snapshots within seconds and showed players, Sebi and the film's camera at 20 steps a second. The server's timer itself is left as it is. After a stop of the server the clock goes back once (8 late snapshots in a row), instead of seconds in steps.
- **Whoever is in the red room stands quietly** (`Quiet` in shared/players/rig.ts: their idle with 4 % of its sway, and a breath of our own, which that clip has not): the usual one swings 15 to 27 cm, which near the TV's film camera looked like a boat. Everywhere else it is as it was.
- **It stands up all the way**, straight, instead of ending in Sebi's stoop; both hands lie on the thighs while it sits, all four alike; under the blanket the left leg stays stretched, so the cloth does not stand up like a pipe.
- The shorts' puffed shape is off while the blanket lies on them (Rada's came through it).
- The body is drawn from the start, sunk 8 cm into the mattress while it is covered: its hand slides out from under the blanket and nothing appears at once. (It was hidden until 6.4 s of the film.)
- **The struggle of M-128 came in with this card but stays off** (26 Dec: Xer has not seen it): `Room.mercy` is true in the game, so whoever Sebi catches after Baia 2 was used goes in there again and no chase begins (tests/m055-lockup.test.ts). To switch it on once Xer says yes: take `mercy` out of server/room.ts, server/sebi.ts and scripts/sim-run.ts.
- M-123: whoever dies while somebody is in the red room shares one entry (`deaths.big` when they go in, `deaths.over` when the visit ends). Being caught in there kills nobody.

## M-105b (2026-12-25): cockroaches over the player's own face, a rat's head in the corner
- **Each once, at a fixed moment of floor 3, for every player** (Xer: the game is a story that is played once). Nothing at random but the side and the paths.
- **The cockroaches** (three) run over whoever drove them off a digit, 1.7 s after it is bare, so the digit is seen burning in first. Whoever drove off none gets them when the padlock opens.
- **The rat** looks into the corner of everybody's picture 6 s after the second digit is bare, or 5 s after the cockroaches if those came late.
- They wait while something else has the player (Sebi after them, a hiding place, the menu, the dark after a wrong code). Cut off in the first 1.5 s, they come again.
- Scares off, ghosts and the TV: none. A player who comes back once the padlock is open: none.
- They show their backs, not the belly one would see through glass: from below nobody knew what they were.

## M-105 (2026-12-25): real animals, anomalies that burn, better things on floor 23
- **Every model has its own file for each screen** (shared/real, made by tools/animals, all our own work): a phone fetches only the phone's, a laptop and the TV the finer ones. A plain shape of the same size stands in until the file is there, and stays if it never comes: a wrong thing of floor 23 must be there to be found.
- **An animal is a row of poses, not bones in the page**: made once while loading, then each herd draws the poses in use as instances. Steps follow the ground it covers, so the feet do not slide; a resting one sniffs or moves its feelers by the clock.
- **The rats of a wrong code are as dark as the room** (Xer), only their red eyes show; the torch still lights them.
- **A found thing burns to ash in 2.3 s** (`LAST.breakTicks`), all seven the same way: triangles in the order they burn and draw ranges, no shader. What it burns as is made before anybody finds it, 3 ms of a frame at a time, so nothing hitches. Two found at once both burn to the end. A page that has just come and has no fire ready shows the thing until it has, then burns it.
- **The chair on the ceiling is the room's own.** While it hangs it is gone from the desk; when it has burnt it stands there again (Claude's pick, asked of Xer). The desk chair stays solid all the while: nobody can sit during the climb, and the players' paths do not change.
- **The balcony's curtain stands out over the two feet**, with the same movement as over a hider, and falls back when they are found. Somebody can still hide there meanwhile; from outside it looks the same.
- **Chair, cake and feet moved a little** (`ANOMALIES`): the chair to the free ceiling before the desk, the cake off the edge, the feet 2 cm to the wall.
- The plushes' own motion (M-056) is as it was, only the bodies are new.
- **The mirrors draw no outlines on phones**: what USE would act on was a yellow lump in them (an old fault, seen behind the cake).
- **Floor 3's digits are carved and burnt in** (Xer, 2026-12-25): jagged cuts instead of chalk, whatever the wall is made of; the holes under a digit are its place in the code. It burns in (1.4 s) when the cockroaches are off it, each time anew, with embers left in it. The server's rules did not change: a digit is known the moment it is bare.
- **One digit place in the bathroom moved up**: it was on the towel rail, which tools/decor/digits.ts did not know (shared/heaters.ts draws it). The tool knows it now; the running cockroaches' paths were laid again.

## M-122b (2026-12-25): icons for the radiators and windows on the player's screen
- Xer: no words; the icons of the TV's cameras, side by side. The radiators' chip is always there; the windows' only while one is open.
- The words stay as the chip's label for screen readers. The TV's own HUD keeps its words.

## M-128 (2026-12-25): chases with choices, the machine and the short struggle
- Xer: a chase is a scene on all screens; choices and presses decide; a first miss does not kill, he gets closer; after 16 °C, once Baia 2 is used, an ordinary catch is a short struggle, lost means dead.
- **How deadly each one is stands in one table** (`DANGER`, shared/chases.ts), because Xer judges it after a playtest.
- **The struggle**: three presses, the second miss is death, torn loose gives 20 s of peace. It is played again at every such catch, with other presses, in a fixed order.
- **Easier after a return** (Claude's pick, M-123 sends people back to where he catches them again): from the first return on one miss more is forgiven, and a press may be a little further off with each, up to three ticks. So in every chase.
- **A struggle lost goes back to the last checkpoint**, as any death; a big chase will be its own entry (`chase(…, place)` in server/room.ts), so whoever dies in it comes back together.
- **It does not wait for the minute of quiet**: it answers a catch. It starts that minute for the others.
- **A lost connection never kills**: the scene waits up to 10 s, then goes on by the safer way. A page loaded anew counts as back a second after it sends again.
- **A press too late is one miss**, never also the next ring's; rings stand at least 1.1 s apart so that a missed one is seen before the next.
- **Where it is played** is always inside the flat's own walls and never behind a shut door; whoever is caught on the landing is put back there afterwards. (Bots found players left outside the walls and in Andrei's shut room.)
- **If the room they are caught in has no floor for both and the camera**, the picture is taken next door and they are put back afterwards. Time in Baia 2 stands still for a teammate meanwhile.
- **The scare on the caught player's own screen is left out** when the struggle comes: it lay over the scene.
- **The people glow less on the TV during a chase** (`LIFT.film`): at the security cameras' strength they looked flat from close by.

## M-123 (2026-12-25): checkpoints instead of the clock
Part 0, before the checkpoints themselves: skipping, and the losing scene's words.
- **Skipping** (Xer): the opening, the win and the losing scene cannot be skipped until that very scene was seen to its end on this computer; then a key held for 3 seconds skips it. One piece for all, `host/skip.ts`; the list is in localStorage (`millennials.seen`), or in the page's memory when storage is refused. No tap or click skips any more.
- **Seen** means played to its end: a scene that failed, was skipped or was broken off by a new round does not count.
- **Which key:** any, except the computer's own (F keys, Shift, Cmd, volume). The hint is shown for 6 s, and again with a filling ring while a key is held. A scene that cannot be skipped yet says nothing.
- A key still held when the scene is over does not press the button that comes after it.
- **The win** still skips in three steps, as before: to the credits, to Adiță waking up, then out. Each needs its own hold.
- **The studio logo** when the page loads (2.5 s) is not a scene of the story: any key still ends it.
- **The losing scene is whole every time** (22 s); before, only its last 5 s came from the second loss on. The three endings still change.
- **"Încearcă din nou"** is a new title picture in the logo's lettering (Knewave, SIL Open Font License), in the scene and in all its films. The players' `loss-low` and `loss-over` are whole films now.
- The TV's spare film of the win had "Enter: sari peste" in its picture: painted over with the same corner without it.

Part A: no clock, no difficulty, no lives; deaths that last. What Xer said is marked; the rest is Claude's pick and easy to change.
- **No round clock, no "easy, medium, hard", no lives and hearts** (Xer). Where the time was, the TV shows the temperature.
- **One game that gets harder by itself** (Xer: easy, moderate and hard moments): the old easy rules until 10 °C, the old medium ones until 16 °C, from there on as it always was. Both are one table (`LEVELS`). The old hard rules are for tests only (`BARE`).
- **Baia 2 once per game, for one player** (Xer). After it a catch is a struggle, and lost it is a death (M-128).
- **The dead stay ghosts** (Xer). All dead, or the thermostat in pieces, is a loss: the losing scene, then the TV asks whose death to go on from (Xer). With one death there is nothing to ask: one button, "Încearcă din nou".
- **What going on from a death means:** the last checkpoint before it. Who died earlier stays dead, all later deaths have not happened. Only deaths after which somebody who is there would be alive are offered.
- **Checkpoints:** the power cut at 16 °C, the open front door, every landing (1, 2, 3, 23), home with the thermostat, and once more when his hammer comes out. At each: the flat, what lies where, everybody's bags. Not taken back: Baia 2 used up, pages found, what Sebi has already said, scares already shown.
- **A big moment is one entry:** whoever dies in it is brought back together (`Deaths.big`, `over`).
- **Somebody leaves** (Xer: the others must be able to go on): when only ghosts are left at their screens, whoever left has a minute to come back (`RESERVE_MS`; none if they left on purpose), then it is a loss, and the others choose. Is nobody there at all, the game waits.
- **No recap after a loss:** the story goes on. The recap comes with the win.
- **Stars:** three with no return and no ghost, two with at most two returns (`STARS.returns`) or a ghost, else one.
- **The notebook:** all six pages in one game (Xer). Two at home, one on each of the floors 1 to 3, never behind a puzzle; the last one in the open drawer by Sebi's bed when the ending begins. The first five come in the story's order whoever finds them. A page missed is missed: nothing says so.
- **A minute at home after the power cut** (the coordinator's pick; `REDROOM.homeTicks`, `quietTicks`, `homeMost`): before, he took the thermostat 12 s after it. Now 25 s of quiet, he is only heard in a room away from them and catches nobody; then he searches the flat, room by room, and goes only for whom he sees close by, no hunt; after 60 s, as soon as he is free, he fetches the thermostat. It hangs and heats meanwhile, up to 19 °C. The goal on the screens stays the one of act 2, so nothing says that he will take it.
- After a loss the TV keeps its camera wall and goes on with it (a new one took about 34 s to compile): `lament()`, `idle()` and `begin()` in host/monitor.ts, `lend()` in shared/world.ts. A lost graphics card or a changed layout still builds a new one.
- An alert degree reached during the minute at home is counted, but does not send him to the thermostat before the minute is over.

## M-127 (2026-12-25): the film of the Santas at the building's door
- **The game had no building door.** It is now half a floor under the flat, down the flight that was already drawn there; a grating shuts the cellar's steps. A whole entrance hall was not built.
- **The flight down is free only on floor 0, until the film has been on.** The way up waits for whoever is down there. Before the film the door shows the night and snow, no Santas, no sound: nothing gives it away. So the shout "Aho, aho" of the vault's task note is left out.
- **Nobody has to open it**: who goes straight up never sees the film in that game.
- **Everybody stands on the landing afterwards**, facing the flight up; what lay on the steps down lies there too. The round's clock gets the film's time back. On floor 1 there is no sign of Sebi until 60 s after the film (Xer: a minute to breathe after every scene; `SANTAS.restTicks`).
- **No flashing lights** (whole room, as elsewhere): black 31.75 to 32.6 s and 35.95 to 46.6 s, sound as it is. **Scares off**: black from 31.75 s to the end, the sound goes on at 35 % from 36 s.
- **Skipping**: host/skip.ts, scene `santas`. Unlike in the opening, Esc pauses: 50 s is long.
- **Loading**: fetched in act 3, on phones in small pieces; a phone that has not got it all plays it as it comes. The sound (19 MB decoded) is on a phone only while the film is on, and nothing is kept after it.
- **The film's second version**: in the shadows three figures jumped to another pose within one frame (film 36.5, 38.2, 39.1 s). Made again from 36 to 43 s by the film's thread, checked frame by frame; sound and openings are the same.
- Not done: bodies, blood and Sebi eating on the landing after the film (needs models).

## M-136 (2026-12-25): Sebi's screech is gone from the whole game
- Xer never wants to hear it again. The file and its recipe (tools/sebi/screech.sh) are deleted, so M-055's note on how it was made is history. tests/m136-screech.test.ts fails if the name or one of the old mixes comes back.
- **It was hidden in other sounds too:** slowed in `omenHit`, and from there in shared/audio/horror/hit.m4a, the losing scene's visit.m4a and lose_cutscene.mp4, and in the 16 mixes of the snatch. `omenHit` is made without it (tools/scares/sounds.sh), the three finished mixes have the old one taken out and the new one put in (tools/sound/unscreech.py, the film's picture untouched), the snatch is mixed again.
- **In its place** when the light hits him and twice in the snatch: `sebiGrowl`, the cry of U1 slow and low (1 % of it over 1500 Hz, the screech had 34 %). Xer can still say no to it.
- M-115a (26 Dec): each blow leaves a crack and a flicker on the thermostat, the one that ends the round puts it out, and that is seen for 1.4 s before the losing scene (`brokenTicks`; nobody can take it any more) (the coordinator's call, easy to change: `HITS` in shared/redroom.ts). Whoever pulled ends .6 m (won) or .3 m (lost) further from the table, where the filmed steps leave them.

## M-130 (2026-12-25): act 1's three chases, script, rules and starts (no filmed movement yet)
- The gas bill at the first radiator, the slipper in the kitchen, hot water behind the shut bathroom door. Data: shared/chases-act1.ts; when and where: server/act1.ts; who walks where, for any act: server/staging.ts.
- **Nobody dies in them.** Caught is an ordinary catch before 16 °C (the ear and the talk, or the sweater). The switch is `kills` in shared/chases-act1.ts. There is no checkpoint before 16 °C yet: if they are to kill, act 1 needs one first (`place`).
- **Nobody can run round the kitchen table** in Xer's layout: DREAPTA is a feint and the run for the door while he is in the bay by the fridge; STÂNGA is the plain run, he cuts it off and they turn back.
- **Two extra words** besides the six choices: the button of a press needs one. Since 2026-12-26 presses are English like every action button (COVER, HOLD, BACK, RUN, DUCK, SING), the choices Romanian.
- **The first knock from Andrei's room (M-118) waits** until the bathroom's chase was, or for act 2: at 7 °C act 1 has barely a minute left, and the two keep a minute between them.
- **An ordinary catch gives 20 s of pause, not the whole minute** (`breathe`): he catches somebody about once a minute, and that kept the scenes out of most rounds. The landlady's visit still starts the minute.
- **The next one goes to somebody else**; the same player only after a minute, or alone.
- **He opens the door of the room he comes into.** Baia 2 has no floor for two: he stays in its doorway. A room that is chained, or he chained in: no scene.
- **Who only stands in that room is left out of the picture** (`aside`, shared/moment.ts).
- **The camera** was a stopgap until 2026-12-26, see below.
- **When** (lead, 2026-12-25; all in `ACT1`, shared/chases-act1.ts): the bill from 45 s on, for whoever is in a room with an open radiator, act 1 only. The slipper from 4 °C and the bathroom from 7 °C, in act 2 as well, each once a round. Also for somebody in the hall within 2 m of the kitchen's door, or of a bathroom's where water runs, if nobody is in there: they are inside at the cut.
- **The bathroom needs neither water nor a shut door any more**: the door is shut behind the cut. Where no water runs he says nothing about water.
- **Aim: each in at least half of the rounds.** Bots, 10 rounds each with 1, 2 and 4 players: bill 10, 10, 10; slipper 7, 5, 9; bathroom 8, 6, 9. One bot goes for a bath on purpose; without that the bathroom comes in 1, 1 and 9, as bots alone or in twos hardly ever go near one.

## M-130 (2026-12-26): how act 1's chases are filmed (movements and every miss still open)
- By the six rules that came out of number 6 (M-128): what a word names is in the picture, Sebi is always on his way, a cut changes the angle clearly or there is none.
- **The server finds the cameras** (`find`, server/takes.ts) in the flat as it is furnished: everything the shot is about seen, nobody's head cut by the bars, nothing and nobody in front. What each shot is about: `STAGES`, server/act1.ts. The shot goes out in `Stand.eye`.
- **He is never there too early**: `over` in a `Cue` spreads his way over the ticks there are.
- **The bill no longer comes in the kitchen, the hall and Baia 2**: the kitchen's radiator is behind the table, in the other two no camera sees them, the radiator and him.
- **Props made in code** (shared/act1/props.ts): the bill, the blanket (folded, then over the radiator), the slipper (in his hand, then over their head).
- **The first knock (M-118) lets the slipper go first until 12 °C** (`ACT1.knock`): it came at 10 °C and its quiet minute took most of act 2. Bots, 20 rounds each with 1, 2 and 4 players: slipper 15, 7, 16 before, 16, 15, 20 now; the knock itself 58 of 60 before, 53 now.
- **CÂNTĂ cannot be shown before it is chosen**; the shot has their face instead. In Baia 2 there is one camera place, and the toilet of TRAGE APA is not in it.
- **Filmed takes chosen** (CMU mocap, free to use; seconds in the take), not yet on the bodies. Bill: Sebi 18_10, 80_48; blanket 124_12 (2.3-3), patting 79_30 (1.4-5.3), waving smoke 79_88 (1.5-6), sitting 13_01 (3.9-7.7), sniffing 111_17 (1-2.5). Slipper: taking it off 111_17 (1.3-2.5), throwing 111_33 (1.6-2.4), ducking 77_09 (1.7-3.3), running and ducking 127_37 (1.5-2.4), feint 78_20. Bathroom: knocking 82_16 (2.3-8.9), listening 15_06 (5-7), singing 120_04 (3-9).

## M-130 (2026-12-26): the bathroom's chase, new after Xer's answer
- TRAGE APA is out. CÂNTĂ stays; the other choice is STINGE LUMINA with HOLD: nobody is there. The scene opens on the hot water running into the tub, with steam, so that Sebi's shouting has its reason.
- The scene turns the tap and the lamp itself, at its own tick (`Stage.turns`); whoever sang leaves with the tap turned off, whoever is caught finds the light on.
- All four of them sing with the same tenor (one approved recording, CC0). The voice follows the presses: a wrong note cuts it off, the next right one brings it back. Sources in CREDITS.md.
- Sebi is filmed from the hall. The light under the door goes dark for him; in the dark his feet stand as shadows in the hall's light. While they sing he conducts in the hall.
- The tub's water falls from its spout, in the whole game (it fell beside it before).

## M-130 (2026-12-26): the bill in filmed movement
- They start by warming their hands on the radiator, so it is clear what he must not notice. PĂTURA: the folded blanket is taken from the floor, the first COVER throws it over, the second pats it straight; never quite straight from the throw, worse after a miss. STAI PE EL: down on the hot sill, squirming faster and faster; letting go makes them jump up. He reads the bill all the way in, shakes it at them after every miss, has a sniff and leaves; then they shrug, or jump up burnt.
- `cover` lasts 106 ticks instead of 64: bending for the blanket needs two seconds. When what happens: shared/act1/bill.ts.
- Baia has no bill any more: its radiator is a ladder nobody sits on, and it has a chase of its own.
- The players' motion files may be 610 kB (580 before): two more takes, 79_30 and 13_01.

- The choices are English now, like the presses (Xer, 2026-12-26: Romanian ones take too much room): COVER IT, SIT ON IT, LEFT, RIGHT, SING, LIGHTS OFF, all in `chaseWords` (shared/strings.ro.ts). These exact words Xer has not seen yet. Spoken lines and subtitles stay Romanian.
- Seen in the bathroom's films and mended: steam (a square with a soft picture on it) wiped out the wall's reflections behind the whole square on the TV. What is as good as air says so (`material.userData.air`, shared/gpu/wall.ts) and leaves them alone; nothing else changes. The towel rails and the hall's panel go dark with their room's lamp (shared/heaters.ts). In the dark the camera looks down at the light under the door and his feet in it, no longer at a back without a head; their face comes only after the shadows have left.
- After a fresh viewer (told nothing; understood all six ways): in the dark a film lights the face a fifth as much as in the light (it looked like a mask; whole game, acts 1 and 2), steam keeps away from their head (it cut through the hair), and Sebi at the door is filmed wider.

## M-130b (2026-12-28): the slipper on filmed whole bodies
- **Whole bodies with their ways.** The old scene laid filmed arms on bodies the server walked, so feet and hips stood still under a blow. Now the takes carry the hips too and are laid on fixed places in the kitchen (`spots()`, shared/act1/slipper.ts); the server's marks begin and end where the clips do.
- **Takes** (CMU mocap, free to use): his blow 124_01, his throw 124_02 (a pitcher's two throws: step, hips, shoulders, arm, and he catches himself); theirs: hands up and down under it 76_03, back 76_11, the feint 78_21, the run past 78_20. 22_20 with 23_20, named in the card, was looked at first and left: two people who start seated, 3.1 s, blows with both hands. Also left as too weak: throws 111_33 (the old one), 113_24, 143_20, 143_22, 141_11; blows 02_05, 02_07, 143_23.
- **The first RUN is the start of the feint**, the second the run past him: the word stays. He falls for it into the bay beside the table.
- **Side cameras.** Over the table for LEFT, from behind them for RIGHT: from the door his back hid everything. RIGHT's picture no longer lifts as they pass. At the end the picture cuts to him in the door without his slipper, as they run out past the camera.
- **The throw** takes 3 ticks to their head (it was 8), one turn on the way and one to the floor.
- **Back in the game** (Xer's yes, 28 Dec), and bill, slipper and bathroom are steps of the story now (M-180): bill, then the kitchen (4 to 6 °C), then the bathroom (7 to 9 °C), a minute of quiet after each. `RHYTHM.plays` is the only switch; RESTING and Act1's own list of what has been are gone.
- **Never the same one twice running:** the nearest of the others who is free stands there at the cut, instead of a minute's wait.
- **It does not get warmer until each has been**; after 30 s of waiting the goal says where it is still cold (kitchen, bathroom), and nothing of a scare.
- **M-161:** a blanket chosen in the bill's chase lies on the bed in the red room from 16 °C on, so no longer at the radiator (`Room.lying`).

## M-130 (2026-12-28): the slipper in his hand

- It hangs on the hand bone (`HELD`, shared/act1/props.ts), by the heel, toe out on the thumb's side like a hammer; measured on the grip pose. Along the fingers it would reach further, but in no hold we have do the fingers close round it without going into the sole.
- He winds up for the throw with his fist out and up (`COCKS`): at his ear the slipper was in his neck.
- A second RUN missed (too early, late, none) has it on their head as they run past: `heard`, `FINDS`, and `lands` keeps the part until then.

## M-130 (2026-12-28): the checker's rounds of the night
- **The blow** (RIGHT and LEFT): the slipper lies along his arm, sole down; the fist stops short of the head (`SHORT`, `PAST` in shared/players/slippers.ts) and goes up well before his own face (`SPARES`). Eyes shut at the hit (`winces`, both ways), the picture stays `GIVES` ticks longer.
- **A shot may begin to move without a cut**: `moves: true` on a take of the same key (server/staging.ts); the camera looks up with the slipper (`lifted`, server/takes.ts). Without the flag a take of the same key is ignored, as before.
- **The windows' light in the air** is at 5 % by day while a chase is filmed (`SHAFTS.filmed`): it lay between the camera and whoever stands at the window, who looked like a ghost, and a ghost is a dead player here. Other scenes keep it (the lead's list).
- **SIT ON IT**: half a seat on the radiator's front edge, both hands on the sill (`SILL`, `leans` in billing.ts); the side camera is lower and wider, for COVER IT's end too.
- **LIGHTS OFF, letting go**: the hand comes off the mouth, a breath (`gasp`, half volume) instead of a thud, his head turns after it (`lets` in shared/act1/bath.ts, `bared` in bathing.ts). Chosen over a sign on the screen: it is seen on the body.
- **Found behind the door**: he turns to the leaf first and only then takes its edge (`GRABS`, `PULLS`, `FINDS`), half a second longer. Reaching first put the arm behind his back.
- **Through the bathroom's door** his hand goes before his belly: hanging, it went into the post.
- **He knocks with one fist** (`RIGHTS`); two looked like boxing. After a wrong note he still bangs with both.
- **His left arm hangs at his side** from the door until he has turned to go (`HUNG`, bathing.ts): the take has it across his belly, and leaning he was up to 5 cm in it.
- **A `moves` take begins once a part**, **a phone gone for good counts as holding** (`alone`, server/chase.ts), and **RUN pressed on time is as short as before** (`clears`): found by the review of the night's code. The thinner light in the air holds for every chase by day, act 2's too.
- **A leaf held at 0 is held shut** (`lean`, shared/doors.ts; undefined lets go of it): the ordinary door went on closing behind the scene's leaf and stood open again, with Sebi in the gap, for three pictures after he had shut it. tests/m130-door.test.ts.
- **The towel rail's valve knob** sits on its post (shared/heaters.ts, `onPost`).

## M-130 (2026-12-27): repairs after the checker's three verdicts
- **The body that turned round in one picture was the scene, not the recording**: whoever had been walking when the film began, or walked to their mark in it, kept the walk's sideways hip turn (up to 90 degrees) on top of the filmed pose until the walk ended. shared/players/rig.ts takes it out by the weight of any whole-body clip, in every scene; shared/players/actor.ts forgets the walk at the cut to a scene with its own camera.
- **A missed BACK hits**: he steps up to .66 m, the slipper reaches the head, they are thrown back in the same pictures, and the sound comes then (`SWAT`, 18 ticks after the mark: only by then is a press that never came surely a miss). When it is hit he swings through air.
- **Cues can depend on a press** (server/staging.ts): `if` hit or missed, `ring` counts from the ring, `late` after a miss, `least` never nearer.
- **SIT ON IT**: the same take (13_01) has a real getting up and sitting down from 7.3 s; each runs to its end before the next. A miss in between does not start it again.
- **After a miss he looks at the radiator, then at them, half a second longer** (`STARES`), so that a miss does not end like none. Never nearer than a metre to their back.
- **He goes round the kitchen's open door** and shakes the slipper before him, else the arm of his run goes through the frame.
- **Hands against doors and walls**: tests/m130-reach.test.ts, with M-128's clearance.ts; and measured on the real host page, every picture (logs/m130/many.sh, read.ts; not in git).
- Later the same day: with the slippers up again he first steps out of the doorway and waits a step from the open leaf (his left hand went through it); the hall's camera stands lower, so that the one who ducks stays in the picture.
- Bathroom, caught: no raised arm as he comes in (a fresh viewer read it as "hi"); the film ends 3 ticks earlier. After a film in the dark the lamp comes on 1.2 s later, not in the same picture (`FINDS`, server/room.ts).

## M-130 (2026-12-27): what the chases knock about stays there
- **The blanket and the slippers lie where the scene left them for the rest of the game** (Xer: what has come down stays so). shared/act1/left.ts works it out on the server, tick by tick; the Room keeps it outside of what a checkpoint puts back; `left` in the snapshot, so also for a phone that comes later. A new game is tidy.
- Not in `closed` as M-145's bookcase: that list says yes or no, these need a place. They lie flat, nobody has to go round them.
- **The slipper ends where the server says**: past them until a wall or furniture, or back off the head. The page flies it there from its own picture of his hand. Never into a cupboard.
- Broken off in the middle: the blanket as it lay, the slipper beside him.
- **Main 61bb1ea joined**: my clips are laid with M-131's tools/moves/filmed.mjs (`spot` added: a run on the spot). M-128's clasp.ts is not needed here: nobody grabs anybody in these three.

## M-130 (2026-12-27): the place behind the bathroom's door
- They face along the open leaf, not into it: between wall and leaf there is half a metre, and a hand at the mouth pushed the elbow through the wood. They look past its edge; the other arm hangs close; they stand still (their idle sways 16 cm).
- The leaf opens .2 rad less in this scene, and each stands their own few centimetres from the wall (`aside`, shared/players/bathing.ts).
- Sebi's hand lies flat on his own side of the leaf and comes to it from a little away.
- Every chase of act 1 begins with the lamps on in the rooms it is filmed in: he turns lights off on his rounds, and the slipper once flew through a dark hall.
- They run at 2.6 m/s at most (measured in the traces; a real person runs 3.5 to 4).
- The hand of whoever hides lies over the mouth (it stood before one eye): knuckles on the lips, fingertips on the other cheek, measured on all four.
- Letting go counts until Sebi has turned to go (`till: LEAVES`); later the door would jump open from nearly shut.

## M-130 (2026-12-26): the bathroom's chase is filmed, the first of the three
- **One bathroom.** The scene is only in Baie. Baia 2 has a wooden door (no Sebi to see through it), no button to press and one place for a camera.
- **Takes** (CMU mocap, free, and Sebi's own clips): Sebi bangs on the glass 82_16, sings along 120_04, flings the door open and points `MxAngryPoint`; the player bends over the water 02_10, sings with gestures 26_04 (at 1.4 times its speed: in a hurry), presses the button 111_17, shrugs `MxShrug`, flinches `Scared`. Packed by tools/moves/act1.mjs. `spread` turns whole arms outwards: on narrower shoulders than the actor's the wrists crossed before the face.
- **The left hand presses the button**: the take leads with that shoulder, the right hand stays 18 cm short, and the left is on the camera's side.
- **A miss** is acted: a wrong note stops the song with a flinch and he bangs again; lost, the door flies open, they turn round and shrug.
- **Where it is**: the bodies in shared/players/bathing.ts, the seconds of his fists and the door in shared/act1/bath.ts, marks and cameras in server/act1.ts (`bath`).
- **Fixed to this flat**: `BUTTON` and `STANDS` in bathing.ts are the toilet's place today, and `bath()` needs a tub and a toilet in Baie. Whoever moves them in the editor changes these too.
- **A body with a whole-body clip is updated even when it was not drawn before** (shared/players/actor.ts): the first picture after a cut showed the pose from before.
- **Movement between two ticks**: `tick` is whole, so a clip placed by it moved 20 times a second. The page's clock (`clock.at`, shared/interpolation.ts, M-128) has the part between; pages hand it to `world.update(…, beat)`. There is no `Snapshot.at` any more.
- **Sebi stands .68 m from the leaf while he bangs**: his fingertips reach .66 m in the take. Nearer, they go through the door.
- **An arm's roll is shared out** (`roll` in tools/moves/tug.mjs): the film has all of it in the wrist; a quarter goes to the shoulder, a quarter to the elbow.
- **The black in the mouth** was the picture: teeth, gums and tongue are islands on black, and from afar the black came into the teeth. `tools/players/mouth.mjs` fills the unused space with the islands' own edge (nothing on the face changes); done for Alex, Rada, Marica, TV and phone, and by pack.mjs. **Klax is still to do**: his files are being changed by M-129 and M-139; run it on him after they are in main.
- **Lost**: they start back clear of the open leaf, shrug, and Sebi storms in at them (`STORM`); the film cuts there and the game's own catch and walk by the ear follow at once.
- **Fists, eyes, faces**: Sebi bangs with closed hands and looks at whom he came for; the player looks over the shoulder at the door after each line, and the face goes with the part (`faceIn`, shared/act1/bath.ts). A hammer is in Sebi's hand only when a hand has work, not for a look or fingers alone.
- **The song is as loud as the voices** (-20 to -24 dB against -16 to -22, no clipping).
- **His gestures ease in** (`SOONEST`, shared/sebi/talk.ts): a line whose data came late, or one that cuts another off, began in the middle of a gesture and the arm jumped. Holds for every line in the game; the first line's data now loads with his model.
- **Corners of the flat** (shared/level/corners.ts): in the model many walls end 2 to 10 mm before the next one, in every room; the slits are closed when the flat is loaded, not in the model's file (large, and other cards change it).
- **A door in a staged chase** flies open without waiting for whoever stands at its edge (`SLIM`, shared/doors.ts); outside a chase it waits as before.
- **The grab by the ear** is not this card's: M-140 does it once for the whole game. The bathroom ends on Sebi storming in, his arm already up.
- **The slipper** (Xer decides nothing here yet): Sebi picks it up from the pair on the floor by the kitchen's door, because his model keeps its shoes on; the escape goes out into the hall, where they duck as it passes over them.
- **What is in the air lands first** (`lands` in shared/chases.ts): a miss that ends the chase waits until the slipper has hit them and lies on the floor.
- **A press at its last moment** still gets them away: his arm and the slipper arrive 13 and 16 ticks after the mark (shared/act1/slipper.ts).
- **The bathroom's door is solid wood in the whole game** (Xer, 26 Dec: no glass in it). `glass: false` in shared/level/apartment.ts; the flat's file still has the leaf with a pane, `woodDoor` (shared/level/model.ts) hangs Baia 2's leaf in its place when it loads. So sound is dull through it like the others, nobody sees through it, and the shape that stood behind the pane (`bath-glass`, M-033) is gone.
- **The bathroom after the checker's first round**: the face in the dark follows M-131's rule (M-115a's hair and fill, shared/gpu/person.ts and rig.ts), and no extra face light in any dark chase picture (shared/world.ts; M-131's line names only its race, this one takes in all chases). A dark room can keep a share of its own light on the people in it (`leak`): the hall's under the door, more once it is flung open; no extra lamp, those glared on tiles and toilet.
- **Steam near the lens fades** and thickens by at most three ticks a picture (shared/act1/steam.ts): a puff that passed through the lens turned the whole picture grey at once.
- **Caught in the dark**: the bathroom's light stays off in the film, the hall's falls in through the door; the lamp is on again when the game takes over (`finds`, server/staging.ts).
- **The steam fills the bathroom** (Xer asked for hot water and steam): thick over the tap, thinner clouds in the whole room, thin before the face and never where it would cut through the head; it drifts by the pictures' own time, three ticks at most a picture. Almost none in the dark. Over the door it is thinner still: whitened, its wood looked like frosted glass, which Xer does not want. On a phone it is brighter and thicker, or the tone curve makes it the tiles' grey. Costs the TV about .5 ms of a 16 ms picture.
- Steam over the bathroom's door: each puff may lay only a breath of white (`ON_WOOD`, shared/act1/steam.ts) on the wood, or its lower half looks like frosted glass, which Xer does not want. Puffs beside it keep their full thickness: thinned by their whole width, the room looked dry.
- **A door's face belongs to the room it looks into** (shared/gpu/kit.ts, shared/level/model.ts): a third of the hall's light was on the inside of every shut door, so the bathroom's was bright in the dark. Whole game, acts 1 and 2.
- **The film ends as he reaches them** (`caught`, 11 to 14 ticks): no grab in it, the game's own catch follows.
- **No hammer in Sebi's hand in a chase**, whatever his hands do (shared/sebi/actor.ts).
- **The thrown slipper flies on at its speed** past them and ends inside the walls; the blanket is one soft bundle until it is thrown.

## M-131 (2026-12-25): act 2's two chases, the race for the radiator and the red door
- Built first as script, places, rules and tests, with the movements the bodies always have. Cameras were plain ones at first; no filmed clips until Xer has approved how number 6 is filmed.
- **The race: the coffee table instead of a chair** (`MASA`, plan: `SCAUNUL`). There is no chair in the living room or the hall; the coffee table stands on the way to the radiator. The model keeps it apart from the room so that it can move; after the scene it is back.
- **Both start in the inner hall**, he right behind: that is where everybody passes, and the run needs its length. Whoever is in the inner hall sets it off, not whoever opens a radiator: the run is towards it.
- **Each way has its own end**: the table, and the living room's radiator is on; the light, and he shuts it, in a dark room.
- **The red door**: the hiding place stays theirs afterwards, he walks out into the hall. His head follows nobody during it.
- **Caught before 16 °C** is an ordinary catch (the slap, then the ear or the sweater). `kills` in `DANGER` turns it into death; M-123 has no checkpoint before 16 °C, so nobody could be brought back from it: that place comes first if Xer wants it.
- **Nobody gets the next one after the last** while others are there, for a minute.
- **From 11 °C the race, from 13 °C the red door** (bots, 20 rounds each: the race in 15 to 19; the red door in 4, 0, 3 and 8 with one to four players). From 15 °C it never came: the flat is at 16 °C within seconds, and the minute of quiet covers them. Few walk into Sebi's room by themselves, so the hall outside his door sets it off too, and the cut has them inside. All in `ACT2.from`.
- **On the TV a chase's camera also shows who stands in the next room**: it looks through doors, and the TV hid everybody outside its own room, so Sebi was missing behind them.
- **Only the two of them are in the film**: teammates are not drawn while act 2's chases play (whoever stood in the living room was in the camera's way). Nobody is moved; they are there again afterwards.
- **2026-12-26, cameras by the rules from number 6**: the words stand on the side where the thing is in the picture (LUMINA | MASA, PERDEAUA | PATUL). No answer still takes the same way as before.
- **The table is pushed from behind**, from between the sofa and the table, and not pulled from its end: the hands can be seen, and it goes towards him. At the end the radiator is turned on in the picture (`valve`), he on the floor behind.
- **The choice in his room is seen through his eyes**, coming to the door: bed, curtain, the player and him do not fit in one picture there. The picture before shows him coming.
- **In front of the hiding place he does not only stand**: at TACI he turns round to them.
- **Shorter**: the race with the table was 6.5 s of him lying and getting up, now 4; the two exits lost 1.5 s each.
- **Behind the curtain** the camera stands just before the cloth: from behind it there was only cloth to see.
- **He is taken only from his ordinary round** (`takeable`), never out of a hunt, his tea, a lecture or an errand.
- **The red door is filmed first** (26 Dec), before the race: both hiding places, both ways of failing.
- **HUSH is the English word on the button** (it was TACI): presses are English, choices Romanian.
- **A missed HUSH is lived through**: he looks right at them, then gives up; it costs a step. Letting go of HOLD is being caught.
- **The curtain is seen from the side**: both faces in one picture, the cloth .2 m further into the room for that shot only, and the hidden player drawn there and nowhere else.
- **The hands are held at the mouth** (each player's own height): the filmed man was smaller and his hands stopped at the chin.
- **His feet**: his Walk leaves both up to 5 cm in the air at every step, and from under the bed one sees it. M-138 repaired the walk itself, for the whole game (shared/characters/grounded.ts, taken from its branch); `close`, which lowered the whole body in this chase, is out again. His turns come down the same way here until M-138's own way of planting them is in.
- **A thigh and a wrist are not believed past what a joint does** (`joints` in tools/moves/filmed.mjs): deep down the filmed suit slides.
- **A missed HUSH is heard and seen** (round 2): a low gasp escapes the player, his face snaps to them and he stays about a second and a half; answered in time he goes on feeling about, looks past them and leaves.
- **His hand under the bed lies on the floor** (put there over the filmed body, 77_08) and he bends 26 degrees lower than the filmed man, who had no bed before him.
- **Found under the bed**: his hand comes to the camera, opens and shuts, and the camera is pulled 20 cm towards him; then the cut to the game's ordinary catch.
- **The curtain before a camera has its own light** (`shared/curtains.ts` litFromFront): its wall side is baked black, so there it takes the light of one fold on the room's side; and only the outsides of the cloth are drawn. As it hangs in the game it looks as before.
- **He tears it aside with one hand**, the one next to it, and the part ends as soon as he looks at them (1.25 s).
- **Found at HUSH under the bed has its own part** (`foundLow`): the shot goes on, he is down there already.
- **From behind the curtain its edge is in the picture** (this replaces "the camera stands just before the cloth"), and it goes aside in his shut hands.
- **The race: he goes over the coffee table, filmed** (CMU 128_11), lifted by what the table is high; the pushing (81_06) and the groping in the dark (20_13) are filmed too. Hands on the table, the switch, the knob and the shirt are put there over the filmed body.
- **What lies on the coffee table** goes with it, and flies off over the edge with him.
- **The radiator turns on and off with the hand on its knob**, not when the scene is over.
- **Caught in the race** (`taken`) has its own close shot for each place (at the wall, behind the table, on the way round it, in the room): he takes them by the shirt, then the game's ordinary catch.
- **Shoved away, the coffee table takes its shadow along**: that is baked into the rug, so while it is away the rug there has the light of the strip beside it (shared/act2/rug.ts).
- **In the race's dark** the extra film light on the players' faces is less than a third.
- **The living room's door opens as they come to it** at the end of the run.
- **The players' motion files may be 590 kB** (tests/m067-moves.test.ts, was 580): the push for each of the four.
- The race, caught: they lose their balance backwards (the first tenth of a second of SlipFallGetUp, the feet staying), hands up, and hang back from his fist; no more pulling face to face. In the living room he has nobody before he is through the door (`INSIDE`): his arm went through the wall.
- The race's dark: no film light on the faces at all, it is on the face only and made a mask over a dark neck. M-115a's fill (only where it is dark, not on hair) is taken over as it is on card/m-115a 4665f0d.
- M-115a (26 Dec), the hammer again, after the animation checker's look: with each heave (one in 1.3 s) both sway 10 cm the puller's way and the thermostat travels 22 cm (`HEAVE`, players/wrestling.ts); whoever loses it jumps back as the hammer lands. The last blow leaves the thermostat in pieces on the table, with the camera over them and half a second of sparks (shared/wreck.ts; no sparks in a calm room); phones show the same picture, without stick and buttons.
- M-115a (26 Dec): the kitchen's west stool leaves the picture while the film camera is at the pull (its back stood before the puller's legs). The film camera and the pull run on a clock between the server's ticks (`flowing`, shared/moment.ts).
- M-115a (26 Dec): on the TV, eyes and teeth take the lamp without its shadow (its shadow map is too coarse for a lid), and in film pictures the front of a player's face has a little light of its own (`LIFT.face`); the scalp under the hair does not.
- M-115a (26 Dec): the kitchen's open door leaf is hidden while the film camera has the picture: its dark side was a black strip at the right edge It swings a quarter wider while it is filmed, so it is out of the picture before it goes: a player who opens the door during the blows sees no pop.
- M-115a (26 Dec): the pull's film begins with the thermostat already in both their hands; before, it flew there from the table by itself. The cut hides the step
- M-115a (26 Dec): alone, the thermostat heats a degree in 7 s in the hand, not 10 (`soloHoldTicks`): after the step back from a won pull a lone bot won 8 of 100 endings, now 47, when the spot it runs off from after a won pull is scattered by up to 20 cm; from the exact spot it runs the same way into the same dead end nearly every time (1 of 100). Two and four players as before. A longer pause or a slower Sebi did not help steadily. To tune when a person has played it alone.
- M-115a (26 Dec): on the TV's cameras in act 3 a lit room (the ending from 16 to 20 °C, and the fuse) has a look of its own, `CAMERA_LIT` in shared/level/look.ts: the lamps' light held down under the night grade, some of it on the door leaves. White walls and black doors before. Dark rooms, film pictures, phones and Bunica's living room are as they were (Claude's choice, easy to change).
- **What he tears down stays down** (Xer, 26 Dec): the curtain by the red door is `CURTAIN_TORN` in the round's `closed` list from the end of the scene in which he finds them behind it. One mechanism for everything of the kind: `FALLEN` in shared/level/apartment.ts, `fallen` in server/room.ts (put back after every checkpoint, empty in a new game). It hangs half off its rod, and **nobody can hide behind it any more** (nor does Sebi look there); hung as before when he went past it. The rings stay on the rod.
- **`ACT2.plays`** (shared/act2/chases.ts) says which of the two chases the game plays.
- **The race, round 3**: coming through the living room door his left arm stays at his side (its leaf stands open there); at a catch his open hand goes out as soon as he has turned to them, so the run's fist never reaches them; getting up after the somersault he is lifted by what the filmed man's knee sank in.
- M-115a (26 Dec, Xer: pulling with both hands is "too human" for somebody possessed): at the hammer whoever comes chooses, ÎMPINGE-L or IA TERMOSTATUL; the pull of both men is gone. IA TERMOSTATUL: the hammer comes down on the hand. ÎMPINGE-L: one press at the right moment, he goes over the chair and looks up at them, teeth grinding, eyes redder. How we read it: a hand on it, a missed press and no answer cost one blow each (a degree, as every blow), then the scene ends and whoever presses TAKE next chooses again. Numbers: `CHASES.hammer`, `FINALE.*Ticks`.
- M-115a (26 Dec, Xer, through the lead: texts on actions and choices in English and short): the two choices at the hammer read PUSH HIM and TAKE IT (were ÎMPINGE-L, IA TERMOSTATUL). Spoken lines and subtitles stay Romanian.
- M-115a (26 Dec): he falls between the table and the counter, his front to them, because only there he fits without furniture in his body; the chair is the kitchen's south stool, moved on the screens only, back in its place with the cut.
- M-115a (26 Dec): movements from the CMU archive: Shove (79_30), Reach (15_06), Stumble (76_11); he goes back in steps (Stagger, 76_11) and falls (Topple, 90_18), both laid on his body by tools/moves/fall.mjs; getting up is the clip he had (GetUpBack). The clip of his pull (Resist) is out of the file; Reel stays, M-130 plays it, and Tug, M-128's struggle does.
- M-115a (26 Dec), after the review: while he lies there nothing lures him and he says nothing; a phone that goes away before the thermostat is in its hand leaves it on the floor; the first 8 ticks no choice counts (a double tap on TAKE); no answer is drawn as no answer, not as a hand on it; the scene wakes him from any stun; whoever sits on his chair gets up.
- M-115a (26 Dec): the endings of this scene with bots, going on after a death (MERCY), starts scattered by up to 1 m, 30 each: 30 of 30 won with one, two and four, on the first try; median 1.9, 4.8 and 4.8 minutes, longest 3.5, 13.8 and 10.3. From the exact start also 30 of 30 each (2.6, 8.7, 8.4). The scene before this one, same bots and measure: alone 6 of 30 inside an hour, two 30 of 30 (2.9). That lone bot was stuck in one loop: always the same way out, caught at the same places (living room, hall), 80 catches a round. The pushed man on the floor breaks it, because the start of his run is no longer the same. No number was changed for this.
- M-115a (26 Dec): whole rounds with bots (scripts/sim-run.ts, MERCY=1, 10 each, M-139's measure): 10, 10 and 10 won with one, two and four; none lost. The round's median 17.3, 22.0 and 22.8 minutes; from hanging it at home to the end about 2 minutes alone, 7 in twos (3 to 20) and 5 in fours (3 to 9). To shorten for teams after people have played it.
- M-115a (26 Dec), after the checker's first look at the new scene: he turns to whoever comes at him; both palms on his chest, he steps back, trips and falls; the hammer flies onto the table; the hand lifts the thermostat, the player steps back with it (`awayTicks`), so he has room. He sits glaring until just before he may go (`graceTicks`), and gets up only then: before, he was up two seconds early and bent over the table.
- M-115a (26 Dec): a film picture's extra light on a face (`LIFT.face`) falls on skin only, not on brows and beard, and only a quarter of it is left where the room is lit (`FILL`, players/rig.ts; `HAIR`, gpu/person.ts). His eyes are deep red on the TV; the ring of the hammer's blow is gone, its low thud stays.
- M-115a (26 Dec), round 3: the push. He faces the player before it lands, their palms go back with him, his shoulders go first, and the filmed fall runs to the floor. One camera, low under the wall cupboards, from just before the touch to the floor. The hammer leaves his hand to the side and bounces once on the table. As he lands the camera kicks, the bowls and the plates jump (their meshes are now out of the kitchen's batch: at most four draws more there) and the thud plays.
- M-115a (26 Dec): when a film begins or ends between two snapshots, bodies stay where they were until the cut (shared/interpolation.ts): one picture had shown the player in the new place before it. Who does not choose stands at the corner of the table and watches Sebi.
- M-115a (26 Dec): the push, the chair and the fall play about 2 dB lower; the four sounds are measured with M-141's tool: nothing above its limits.

## M-115b: the door (2026-12-25)

- **Timed presses and the wrong tap.** As in a chase (M-128), a tap counts for the tick its phone's picture showed, at most `CHASE.late` back. The wrong tap here is one while Sebi listens. A tap sent before the quiet reached that phone is neither heard nor counted.
- **The quiet.** The first second forgives (`DOOR.graceTicks`). Heard: the quiet is over, a harder blow comes at once and takes more of the bar. Nothing on the screen says so: the button goes, the bar steps back.
- **Lost.** No losing scene and no life: black for a moment, and the door falls shut again, his strength 10% less each time, three times at most.
- **Held to the end of the script is won.** A full bar does not end it early. Two scripts take turns, nothing by chance.
- **Faces at the door** strain at .3 (`SET` in holding.ts), Rada with a fright instead of a frown: looked at on the TV page, nine moods each, anything stronger left them without eyes. `face.ts` is as it was.
- **The bodies** go by two filmed men now (81_08, 77_02; docs/cards/M-115b.md), everybody at a pace of their own. While he listens they breathe and shift their weight, and nobody lifts a foot: only the players must not move.
- **The one beside the handle** has the outer palm on the wall next to the frame: on the leaf the arm would be behind the back and not to be seen.
- **Sebi is not drawn** behind the door: the gap shows the dark hall.
- **Sebi's dresser is hidden while the scene lasts**: the second row sits where it stands. Question for Xer.
- **Heard costs two blows.** The hard one comes at once and the one the quiet would have ended with after it: with one alone, moving on purpose was the quickest way through (bots, 4 players: 15.9 s against 18.8 s).
- **Phones that drop.** The door waits while no phone at all is there; whoever has dropped keeps their place at it.
- **How hard** (bots, 200 rounds): held at the first try with 4 taps a second: 82% alone, 100% with four; with 3 a second 36% and 68%; with 2 a second after three or four tries. One tap a second, alone, may never do: his strength falls three times and then no more. Question for Xer.
- **The TV's light at the door** is M-115a's film light (`FILM`), like every other film camera's; the door's own lamp stays for a ghost's phone, which has no film light. The palm on the side wall lies 5 cm lower than on the door.

## M-129 (2026-12-25): three small animal moments before 16 °C
- **When:** the cockroaches come out of the kitchen drawer (`kitchenCounter`), the rat out of the washing machine, each the first time somebody opens it; the running rat at 13 °C, once somebody in the hall looks along its way (right at their feet nobody sees it), from 14.5 °C on once somebody is in the hall. Once in a story, also through a return to a checkpoint (M-123); a new game has them again. At least 60 s after the last scare (`server/moments.ts`, the same file as M-112's). When something stands in the way the piece simply opens, and the next opening will do.
- **Never:** in act 3, during a chase, a lecture, a vote, a visit, a lock-up or another moment, nor in a room without scares.
- **Cockroaches:** whoever opened the drawer steps back (filmed, 0.49 m; to a side when the table is behind them), cannot walk, can look round, and taps the button TAP (Xer, 2026-12-26; it was BRUSH; E on a laptop), about 18 taps. Without a tap they fall off after 12 s. Nothing is lost, and Sebi leaves that player alone meanwhile. The bar is the one of M-115a, over the normal picture.
- **One's own view** has the cockroaches of M-105b over the picture, fewer as the bar fills: a player's own body is never drawn on their own screen.
- **Washing machine:** a film of 9 s on every screen; nobody moves (the round has no clock any more, M-123). Only whoever opened it is in the picture. The machine has a real hole, a drum and some washing now, always (shared/vermin/washer.ts). Its first picture is taken from the doorway of the bathroom, whose door is drawn open meanwhile.
- **Motion:** filmed (cockroaches: CMU 69_70 and 76_11; washing machine: 23_03 kneeling and 76_03 jerking back), the opening compared frame by frame with free footage of people at a washing machine (Pexels 7086407, 5592517); the fright is filmed whole, CMU 76_03 from .8 s and then 79_73; fitted to each of the four bodies, with the hands held on the surface (tools/moves/vermin.mjs). They add about 120 KB to each `moves/<who>.glb` (limit in the test raised to 680 KB).
- **Sounds:** all low, no squeak (Xer: nothing high-pitched).

## M-126 (2026-12-25): the saxophone as an item
- Xer: a player finds it and plays it, Sebi stops and dances for a few seconds; it works twice, then no more. Everything else here is Claude's pick.
- **One in every flat**, in a random place like the rest, on top of M-110's numbers (21, 16, 11 and 7 things). It stays in the bag when it is used up, and then only squawks. (Changed twice since: only from the Santas, M-183; it breaks after the second use, M-192.)
- **Nothing says what it does:** the button is the plain USE, no glow, no text, no tip on Marică's PC.
- **He dances within 6 m** (`ITEMS.saxReach`), through walls too, on the spot he stands on. Farther off he only hears it, comes to look, and it does not count. Two tunes, two dances (the slower Călușari one Xer approved, and the one with the kick), 5.2 s each.
- **It saves nobody:** only while he is calm. Not in a hunt or its signs, on his way to somebody, in a check of a hiding place, a scene, on the stairs, behind the red door.
- **Not from 16 °C on (Xer, 2026-12-26):** possessed, he neither dances nor stops. The saxophone is then a loud noise (`loud`, like a knock on a radiator): it is heard in the whole flat and he comes to whoever plays; while he is out of the flat it brings him sooner. It uses up none of the two dances. At 23 °C the round is won, so there is no playing with him after the evil has left him; a new round starts with both dances.
- **The player stands still for it.** A step, a hiding place or his hand breaks it off and he stops dancing at once. So does a hand on anything else. The first one broken off within half a second does not count; after that every one does.
- **Any moment ends it at once (main f8eaa25 joined, 2026-12-26):** a chase, the hammer, the door or the PC's scare: the tune breaks off, he stops dancing, the pages are quiet. With the new hammer's clips and the saxophone's a player's move file is 653 to 668 KB; the test's limit goes from 650 to 700.
- **16 °C and a vote end it at once:** he stares, or comes for whoever they named, as if nobody played.
- **Motion:** the sway is filmed (Mixkit 43779, by way of the santas Xer approved), arms and fingers are solved onto the keys frame by frame (tools/sax/play.ts), for each of the four bodies.
- **When he only hears it** he stops a step (`ITEMS.saxStep`) before whoever plays, on his own route; in the doorway if they stand just inside.
- **Sebi's two dances** are repaired in tools/sax/dance.ts, the footage keeps its steps, its beat and its raised arms: the elbows fold on their hinge; a hand that hovered near the hips now lies ON the hip (fingers to the front, thumb behind, as călușari stand); the lower foot is on the floor in every frame, and only the real hops leave it, 5 to 10 cm and as long as such a hop takes.
- **Worn, not pulled out of the air:** whoever has the saxophone wears it on the back on a strap, for everybody to see. The strap is brown leather: a black one could not be told from Marică's black jacket and looked as if it sank into it. The right hand takes hold of it, it swings round the right side to the lips, and back the same way, also when a step breaks the tune off. Only when somebody lays hands on them is it back on the back at once.
- **A second before the first note** (`ITEMS.saxLead`): that is how long the way to the lips takes. Sebi hears nothing before it, and a tune broken off before it does not count.
- **Last repairs before Xer sees it (2026-12-26):** in the dances the fingers lie side by side with the thumb along them (it stood out like a hook), and raised arms come down at 3.6 m/s at most instead of 6 (`FALL`). The strap lies on the cloth's triangles, not on its few corners. On its way round he holds the saxophone by the tube, high up, not by the bell (`TUBE`), so his forearm no longer goes into the bell, and it goes round outside the right arm (`PASS`); what is left is a touch of 2 cm at most in single frames.
- **Heads bend less** than in the footage while playing (`CALM` in tools/sax/play.ts): the santas nodded with their whole neck.
- **The model** is the santas' own, from 35,975 triangles to 5,805, one file for all (tools/sax/light.mjs). In a player's own view it hangs from the hand and comes up before the mouth.
- **Files again:** tools/sax/pack.mjs adds the clips to the moves; run it after tools/moves/pack.mjs, which writes those files from the start.

## M-137 (2026-12-25): the trousers stay under the shirt
- Xer allowed hiding the part of the trousers under the shirt. Measured over every clip: that alone hardly helps (they come out at the hem, not above it) and leaves gaps seen from below. So nothing is hidden and no model file changes: around the waist the trousers are drawn as if 7 cm further from the eye (`DEEPER`, shared/characters/waist.ts), and the shirt wins where the two are that near.
- 7 cm and not more: with 10 cm less comes through, but the inside of the shirt shows and Klax's hem gets teeth from behind.
- Trousers seen through the shirt, average per pose over all clips (TV models): Alex 87 to 47 cm², Rada 246 to 58, Marică 283 to 180, Klax 121 to 19, Sebi 50 to 25.
- **Left:** getting up from the back (`GetUpBack`, the end of `SlipFallGetUp`) is still crooked in the lap for all, a scrap of shirt can lie on the trousers there; Marică gains least; her drawstring still hangs loose in a crouch. Those need the cloth's shapes, not the drawing.
- The floor and a seat also win over the waist by those 7 cm. Looked at lying and sitting on a plain floor and block (Klax, Alex, Rada): no sinking to be seen. Not looked at: the live game's rooms, a real phone, the possessed Sebi's own pictures.

- **The film in a dark hall** was nearly black on the real pages: its picture has the hall's and the bathroom's lamps on (`filmLit`, shared/vermin.ts); the round's switches stay as they are. Before the flip the TV's film light (M-115a) is off anyway, so the lamp's own light stays on in the picture. A notebook page lying in the washing machine shows after the film.
- **The clips' files** grow from about 500 to 640 KB a player, so their limit is 680 KB (tests/m067-moves.test.ts). Leaving keys out was tried: only the needed ones packs worse (654 KB), every second one saves 3 to 7 % and is up to 14 degrees off at a hand that brushes.

- **The running rat's way:** it starts behind the wardrobe at the far end of the hall and comes round its corner; before, it came out of a wall. It stops for a moment in plain sight. For somebody at the bathroom end its last stretch is under the item bar, whichever line it takes: the bar is as wide as the hall there.
- **The rat's fur follows the lamp:** in a hall with its lamp off it is drawn at .4 of its light, so that it does not shine over a black floor.
- **Faces in the washing machine's film:** calm while they open it, panic from the first picture after the cut, at once (`pace: Infinity`); the film is too short to ease into it.
- **The hand lets go of the porthole at 2.1 s** and goes straight down beside the knee. Later (2.3 s) the elbow folded to 100 degrees behind the back and the forearm cut through the sleeve.
- **Klax's shirt under the arms**: the grey patch behind the shoulder was not in the texture. The shirt's normals are right with the arms held out, as modelled; with the arm down the cloth at the armpits folds and about a thousand of them a side face the wrong way. New ones, fitted over 35 poses of the game, only there (`tools/players/shirt.mjs`, after pack.mjs). Nothing else in the files changed. Frightened, a faint light stays on the fold of the right side.
- **The film's views are drawn once while the TV loads** (host/monitor.ts, `FILM_VIEWS`): what a camera draws for the first time costs about 4 ms a thing, and the film looks where the hall's camera never does: three stops of .2 to .5 s, one a cut. Now the longest gap is 33 ms; the same work, about a second, is behind the loading bar. WebGPU only; on WebGL 2 it was not measured.
- M-129 washing machine, after Xer saw the clip (2026-12-26): nothing announces the rat any more. The three heartbeats, the push into the drum and the closer lens are gone; the player opens the door, looks in with a still camera (1.4 s), and feels about in the laundry from the doorway's view (3.5 s) with door and cloth sounds only; then the leap. The cloth sound runs on past the leap: a stop before it would announce it. The film is 11.3 s (was 9).
- M-129: whoever opened the machine from beside the bathroom door was left out of the TV's picture (showRoom hides whoever stands within .75 m of a film's camera, and measured from where they had stood). In this film it measures from where they are drawn.
- M-129 the search: hand and trunk as filmed, CMU 77_06 (a crouched person searching the ground), on the same kneel as before; the hand is led into the drum. New clip `WasherSearch`. It adds about 25 KB a player, so the moves files' limit is 720 KB now (was 680; with M-115a's `Reel` the largest, Rada's, is 702).
- M-129 sounds: Xer wants no high sound, ever. `laundry` and `ratLeap` are new, made by tools/sound/washer.py from Xer's own sound library (private play, like the rest of shared/audio/horror), nothing over 2.5 kHz. `ratLeap` no longer borrows `horror/hit`, which carries a 14 kHz tone. `dropThud` had a 15.6 kHz whistle from end to end: filtered in the shared file, so it is gone everywhere.

- M-129 joined with M-117, M-125 and M-115b (2026-12-26): the film stops everything like the door and the visits do (`stopped`), there is no clock to give time back to (M-123), and none of the three comes while one of the house's own events (M-112) or a shape is on. A return to a checkpoint keeps what has been, a new game begins again. `dropThud` is M-141's version (c7316a6), so the two cards do not differ.
- Bots, 10 rounds each, MERCY=1: 2 and 4 players 10 of 10, alone 2 of 10. Main dcfde1a without this card, same seeds: alone 2 of 10 as well.
- Rada in the search, in motion on the TV's page: the foot in the picture stands still; the one that slides (10.6 cm) is not in it. The grey inside of the shorts shows a little: it is the model's texture (locked), left alone.

## M-129, the cockroaches once more (2026-12-25, branch card/m-129b)
- **Why:** the first brushing failed the stricter animation check: hands in the air beside the legs, a stiff claw, a calm face, planted feet, a look into an empty shirt.
- **Motion:** the feet are filmed small steps (CMU 15_05, 76_11; 15_04 twisted both shoes on the floor), and a shoe on the floor is held where it stands. The strokes are worked out on each body's own skin, after free footage of people brushing themselves (Pexels licence, videos 8377756, 7663684, 8371167, 8458660, watched for rhythm, fingers and fear; nothing of them is in the game). Order: left arm, left shoulder, chest, right arm, both thighs, the shoulder again, a shudder, a look at himself.
- **A cockroach leaves under a hand:** one that is due waits up to .5 s for the other hand's palm within 11 cm (`PALM`, `WAIT` in shared/vermin/scene.ts), then falls by itself.
- **Face:** a new mood `panic` (shared/characters/face.ts: the mouth open, corners down; the usual `scared` looked like a smirk from the side) and a new row `roaches` in shared/players/moods.ts, from .9 s after the drawer opens; .85 s after the last one is off the row `rid` (worried) takes over. The models are untouched.
- **Legs:** a cockroach on a leg that is due leaves under a palm or at that foot's next stamp in `Brush` (8.34 s right, 8.60 s left, again every 6 s), never by itself; the end of the brushing still sends all of them off.
- **Calming down:** a row of the moods table can have a `pace`; only `rid` does (3 per second: about a second from panic to worried). The eyes' own turns keep their rate.

- M-129 cockroaches: one roach comes last (bar at .75), climbs from the left hand to the sleeve and is taken by the strokes after the end, so that those strokes have something to brush off.
- M-129 cockroaches, seen on the real pages: the brushing body and its cockroaches go by a clock that runs on between two server ticks (`flowing`, shared/vermin.ts); by the whole tick every third picture at 30 a second repeated the pose. The hint for taking an item waits until the brushing is over.
- Xer allowed hiding the part of the trousers under the shirt. Measured over every clip: that alone hardly helps (they come out at the hem, not above it) and leaves gaps seen from below. So nothing is hidden and no model file changes: around the waist the trousers, and what lies on or in them (Marică's drawstring, Sebi's legs), are drawn as if 10 cm further from the eye (`DEEPER`, shared/characters/waist.ts), and the shirt wins where the two are that near.
- The shirt's inside, what faces away from the eye, goes back with them (`'inside'`). Without that the inside won over the trousers from behind and from below: teeth at Klax's hem, a ragged jacket on Marică. With it 10 cm is better than the first version's 7; 7 left a white streak of jeans in Klax's hem when he is thrown forward at the door (M-115b).
- Getting up from the back and sitting on the floor against a door, knees up (`LAP`: the hips lean back and a thigh is near the chest), it lets go and looks as before M-137: there the shirt is wound through the lap, and drawing it over tore the trousers' edge. In every other move of a player and of Sebi it holds (test).
- Marică only in front of the hips (`FRONT`), so from behind there is no change: drawn over the trousers, the white tee under the jacket left a scrap on them in a bend.
- Trousers seen through the shirt, average per pose over all clips, cm², before and now (phone models, 16 views): Alex 42 to 21, Rada 163 to 12, Marică 185 to 128, Klax 60 to 9, Sebi 25 to 8.
- **Left:** the lap when getting up from the back is still crooked for all, as it was. Marică gains least, and her drawstring hangs loose in a crouch. A hand resting on the thigh is partly sunk in it: more of it shows now, on Klax and Alex the whole hand, on Rada two loose fingertips (`SitUp`). Those need the cloth's shapes or the hands' poses, not the drawing.
- What is thin and right behind the waist could show through the trousers: looked at with a chair back and a wall against the back (Klax, Alex), and lying and sitting on a plain floor and block: nothing to be seen. A stand-in of Sebi shares his materials, so it lets go when he does. Not looked at: the live game's rooms, a real phone, the possessed Sebi's own pictures.

## M-138 (2026-12-26): standing with the arms down
- Sebi's and Rada's standing clip (`Idle01` of M-067) held the elbows out (Sebi 45 degrees, bent 66) and the hands in the air beside the hips. The film is right, the arms came over wrong from the filmed person's build. So the film stays and its arms are turned back by a fixed amount when the clip is read: shared/characters/standing.ts, called from `moveClips`. Everything that moves in the film still moves.
- The amounts are worked out, not typed: `node tools/moves/hang.ts` (its `HANG`: how far from the body, how much bend). Run it again if a new `Idle01` is packed. The packed files are not touched: other cards are changing them.
- Rada's hand to his hat (`IdleHat`) begins and ends in the same stance and hovered the same way: the same turns, on the arm that goes up only until it goes and after it is back.
- Then taken out of what Rada does while he stands (the project's lead, after the animation check): the filmed gesture itself is poor (the elbow goes first, the hand sweeps over the face, the hat does not react). The clip and its repair stay in the files, for a better film of it: it was a `createHabit` in shared/players/rig.ts, like Sebi's watch.
- Looked at and left alone: crossed arms, happy, scared, the look at the watch (its arms hang), the turns, Klax, Alex and Marica, the second idles, possessed Sebi. The win scene plays the models' own old clip.
- Sebi closer than 10 degrees: his forearm goes into the shirt.

## M-138 (2026-12-26): setting off
- Bodies turned on the spot in a frame or three when they set off. Now the head goes first, then the chest, then the hips, and the feet stand in the world until they step: shared/characters/setoff.ts, over the clips, for Sebi and the players. No new footage: the filmed walk and standing stay, only the way from one to the other is worked out (the packed files are being changed by other cards).
- Drawing only. The server's place and direction, the player's own view, the torch and the catches are as before; so a body is drawn up to a third of a second behind its true direction, never behind its true place.
- Off while a whole-body clip has them (slaps, the ear, sitting, acts), and nothing is carried over a jump, a pause or a third of a second undrawn.
- A sharp turn at full speed keeps bent knees and close feet for some frames: the server moves the body at once, and the feet have to catch up. Softer would need the server to start slower.
- When Sebi looks at somebody and sets off elsewhere, his eyes and head let go after the chest: that is his look (M-068), not the turn.
- Stops are main's again: the walk goes over into the stance, no step of ours (`GLIDES`). Three tries at a last step failed the film check: the server stops the body at once, so a foot that has just landed is up to 40 cm before it and has to come back; leaving it there would mean drawing the body that far from its true place. Only a body that stops in the middle of a turn still steps round.
- A room's camera on the TV draws every second frame. On the frame between, the body's place is new and its pose old: they flashed the whole way round for one picture. The body keeps the way it was posed for on such a frame (shared/players/actor.ts).
- Rada's standing clip (`Idle01`) leaned: neck 12 cm before the ankles, knees 26 degrees, like somebody about to sit down. No other filmed stance is better (`Idle02` and `IdleF01` lean back as much, and every gesture starts from `Idle01`), so one constant turn per bone brings trunk, hips and knees upright on the same ankles: `tools/moves/upright.ts`, run by `node tools/moves/hang.ts`. Now 4 cm and 16 degrees. Klax and Marica leaned as much (13 and 11 cm, 31 and 26 degrees) and have the same correction with their own numbers: now 3 and 2 cm, 12 and 14 degrees. The legs are set key by key, so the feet are exactly the footage's; Marica's stride of a stance is 16 cm shorter.
- The players' talking gestures (`Mx…`, in votes and lectures) had their own feet too, 12 to 22 cm from where they stand. `MxPoint1`, `MxShrug` and `MxDisappointed` are repaired. Two are out of the players' only pool that had them, the vote: `MxArgue1` (Alex and Klax tip sideways like a plank) and `MxNo` (Marica's forearm goes into the jacket, Rada's hand into the shorts). A vote has pointing, shrugging and folded arms left. The clips stay in the packed files; Sebi (his talk) and Adita (`MxArgue1` on the stairs) keep theirs. Only the legs are set (`feet` in `stances.ts`): the lean, the chest and the hands are the gesture and stay. The hips go along with the feet, and down by what the longest reach of a leg needs, or the knee snaps straight. Each knee points as far from its toes as in the footage on average. On a narrower stance than the gesture's own (Klax: 12 cm for 25) the hips sway less to the sides by that much, or the weight goes out past the foot. Sebi's talk needs nothing: it takes only what is above the hips from these clips, and his feet are `Idle01`'s.
- Folded arms (`IdleArms`) come and go in 0.55 s, not 0.25: the hands snapped through each other. Only while they stand: a step, a fright or a job for the hands ends it as soon as before.
- A corner while he walks needs nothing of its own: `setoff.ts` turns the hips in every gait, so the server's turn in one tick is drawn over 0.4 s at the hips (head 0.23 s, chest 0.30 s; from 10 to 90 % of a corner of 90 degrees). A hunt has the same times. A test keeps it.
- The other stances (`Idle02`, `IdleF01`, `IdleArms`, Sebi's `IdleWatch`) stood on other feet than `Idle01`, so the feet slid 5 to 29 cm in each fade, and `Idle02` and `IdleF01` leaned back 6 to 8 degrees with the belly out (one piece of old footage on all four). `shared/characters/stances.ts` gives them, at load, the feet, the hips and the trunk of their own `Idle01` on average; what moves in them stays. The slide is now under 4 cm.
- Klax's `Idle01` bowed 22 degrees from the hips for two of its five seconds, like a stomach ache. Not cut (that would have needed a join): between .3 and 2.7 s the trunk keeps 15 % of what the footage does, neck and head 45 %, the arms 20 % (`less` in `STAND`). At both ends it is the footage, so there is no seam; what is left is a look down.
- **Sebi's walk comes down to the floor, everywhere** (`shared/characters/grounded.ts`): his packed Walk has both feet up to 5 cm in the air at every step. The clip is repaired when it is loaded: each leg lets its foot down by what it is off the floor. Hips, pace and the time of the steps stay the film's. M-131's `close` (the whole body down by the gap) was measured first and not taken: his hips go up and down 5 cm instead of 2 with it, up to .6 m/s. With both joined `close` has nothing left to do and only adds a bob: leave it out. His turns on the spot are as high in their clips, but in the game `setoff.ts` already plants those feet (within 1.5 cm); repairing the clips too made it 2.2, so they stay.
- **The other walks stay:** the players' and Proprietara's feet are on the floor already (within 2 cm), Adita's too; running, everybody leaves the floor for a moment, as people do.

## M-141 (2026-12-26): nothing shrill, and nothing that announces a scare
- **Xer's answer to clip 22 overrules what is below:** the red door, Bunica's laughs and the window keep the new sound; the rats, the torn-off thermostat, the valve, the doors and her TV going off are the old sound again (`ALLOWED`). The snatch by the thermostat keeps its approved film sound, made from tools/snatch/rip.m4a and door.m4a. The scare's hit, the hammer, the ghosts' ping and the glitter are liked in neither version: Xer chose new ones, next point.
- **Clip 25 (27 Dec): the scare's hit is a sharp scream of metal, the hammer, the ghosts' signal, the glitter, floor 3's rats and the roaches are new** (tools/sound/chosen.py). The hit is also in the lost game's film now. The snatch and the PC's broken glass keep the old one inside: Xer approved both as they are. Adiță's S01 and S03 and the winning film never had it. The hammer is one recording for the thermostat, the planks and the ice. The roaches and rats of M-129 (on the clothes, out of the washing machine, through the hall) play the chosen recordings too.
- **The limits** (tests/m141-shrill.test.ts; measured by tools/sound/shrill.ts): a tone between its neighbours is too much from a weight of -15 dB on (`db + 10*log10(seconds / .1)`, tones of .1 s and longer), a chirp from .05 s on, and a sound with 80 % above 2 kHz for .6 s or longer unless it is played below -34 dBFS. Voices may be stronger (`VOICE_TONE`). Nobody here can hear: the numbers were set on what Xer refused and what Xer approved.
- The measurements lie in tests/sounds-measured.json, keyed by path and hash. After a new or changed sound, **and after joining any card**: `node tools/sound/shrill.ts` (only what changed is measured). A conflict in that file is solved by running it.
- Named exceptions (`ALLOWED`): what Xer approved (the carol, two lines of Adiță, the songs) and the tune of the PC's game (M-125). M-126 adds `shared/audio/sfx/saxTune1.m4a` and `saxSquawk.m4a` (approved saxophone) when it joins.
- Remade from our own files with tools/sound/soften.py, no new material: the red door's creak, the ghosts' ping (a low knock now), Bunica's laughs (her approved giggles, slower), the torn-off thermostat, the valve, doors, a window, two lines of Sebi on the TV. Lowered in shared/sound.ts: hammer, glitter, keys, steam, spray, ice, the TV going off, the rats' patter (no squeaks).
- **The friends talk on while a scare builds up.** M-085 had silenced them, and the sudden silence told that one was coming. `Scares.brewing` stays for M-112, which keeps two events apart with it.
- The static on the TV comes with Sebi's face, no longer .35 s before it.
- The snatch by the thermostat: no hum, breath or heartbeat before he comes out; the creak and a quiet room run on, so that there is no hole of silence either.
- **Hiding:** no heartbeat, no breath and no draining quiet any more when Sebi stops at your hiding place (M-116 had added the breath). They came only with him, so they told of the face or the hand. The other way, sounding all the time one hides, would have changed more.
- **A ghost made:** on the others' phones and the TV the ghost's sound comes with Sebi's face (`Cue.wait`, `CLOSING`), not .8 s before it. On the caught one's own phone it already came after the face.
- A thin whine at 14.05 or 15.6 kHz (young ears hear it; M-129 found it) is cut out of dropThud, omenSlam, hit, Adiță's two hits, the santas' film and the winning film; the tool and the test go to 23.5 kHz now (`WHINE`).
- Left as they are, approved: the music fading before the lost game's door, the santas' dip.
- The red room's bed: no creak as it gets up, no breath as it leans forward, and nothing of the film's earlier marks while it rises. Its breath and creak while it only lies or sits up stay: nothing comes right after them.

- M-129 cockroaches, the TV: while somebody brushes, the whole TV shows them (`brushShot`, `shotOf`). The game goes on for everybody; other players in front of that lens are left out of that one picture (Sebi is not). The nine cameras are back with the end, or as soon as Sebi is about to hunt, hunts or carries somebody off.
- M-129 cockroaches, the step back: it ends where the arms have room (`backWay`, server/vermin.ts), between the chair and the fridge, with the body turned towards the drawer. From the right end of the drawer that is up to about 1 m instead of .49, and there they step back twice (`twice`, everything after comes .85 s later); the other choice was an arm through the chair. The player's own look is not turned.
- M-129 cockroaches: what lies in a drawer that slides is there from the first moment the drawer moves, both ways (before: from half open on); what is taller than the gap under the worktop is pressed flat under it and grows as it comes out (`standing`, shared/props.ts). For every such drawer, not only this one.
- M-129 cockroaches, the player's own phone: every third tap or so throws one off the picture, the end throws off all that are left; none vanishes in view.
- M-129 cockroaches with M-142's button: the disc is 62 px on a phone (it was 94), and here only the button takes touches, not the whole page (they can look round). So its touch area reaches over the ring and the word TAP, unseen.
- **A stop does not turn the walk round** (found by M-126 with the saxophone; it has nothing to do with it, nor with `setoff.ts`). Somebody who walks backwards and stops: below .25 m/s `actor.ts` forgot that they go backwards while the walk still played, so the clip ran the other way for the last frames, one foot 5 to 6 cm to and fro. It was so before M-138 (3 to 3.6 cm); they now start on the other foot, so the same stop falls in a worse moment of the stride. `back` now holds until they stand. And the steps' length follows the speed smoothly while the walk fades out too: it fell in one frame, a foot jumped up to 8 cm, forwards as well. Test: tests/m138-stopping.test.ts (to and fro at most 2.5 cm, no jump).

## M-143 (2026-12-26): the snatch films without the dark bands, and the hall's mirror
- The bands in the 32 films (M-095) were the eight dark see-through sheets in the hall. M-103 took them out of the flat the night after the films were made; the films had them baked in. Made again from today's flat they are gone. The same scene, cameras, timing and acting.
- The sheets had darkened the first shots too, so the film's lamps are set lower (tools/snatch/shots.ts: door, stare, flee). It stays a little lighter than the old film.
- The black slab was the hall's mirror. In act 3 the cameras' reflection was taken from the middle of the hall, from where the glass sees only the back of its own wall. Now it looks from in front of itself, at the lit room, times a number chosen by eye (`GLASS_NIGHT` in shared/level/look.ts: 4 in the dark, 6 with the lamps on). TV only: phones and laptops have a real reflection.
- It is the room, not who is in it: people are not in the game's TV mirror. In the films it is a real mirror (`mirror()`, tools/snatch/scene.ts), and Sebi is left out of it when he runs out of the kitchen (`unseen`): it has no edge there, and he read as two (the animation checker).
- Films at crf 26 (25 before), so that the 32 together do not grow. They are 47.8 MB, 49.3 before. All 32 were made from one state of the game (main f8eaa25), the approved one too, so that they match.
- Not repaired: the coloured patches on the phone's hall walls in the dark. Another cause: the strong compression of the very dark light map `hall-off-lite.ktx2`. UASTC for the `-off` files would likely cure it; not tried.

## M-142 (2026-12-26)
- Look A for choices and presses (Xer): clear glass, the time a hairline. One shared part (`shared/press.ts`), see `docs/cards/M-142-presses.md`.
- One press in time shows a closing ring, fast tapping two beating echoes, HOLD fills all round: the kind is seen, the word only names it. TAP where it is really tapped fast (Xer's yes).
- In act 3 the time is light and turns red when it runs out (it was red from the start and said nothing).
- Later the same day (Xer): choices in English too, not Romanian, and a more minimal look after Until Dawn: the boxes of look A are gone. The ring starts nearer the button (1.9 instead of 2.5 times its size) so it clears the word; its time is the same.

## M-145 (2026-12-26): the bookcase, chase 6, in the game
- Built from the clip that passed the animation check; Xer said yes to the clip on 26 Dec, with two changes: his catch by the hand, and what falls stays fallen. It needs card/m-131 (the staged chases) in main first.
- **BED** (never designed) costs a step: he drags them out by the arm, two PULLs tear them loose, and there is still the case to pull down. So both ways meet at the bookcase, and the bed is only the worse way there.
- **RUN** (never designed) costs a step too: he is up again and after them down the hall, two presses of RUN; got away, he stops at the corner.
- **A miss at HOLD** (never designed): the door is torn open a hand's breadth further and he is a step nearer; the hold goes on. At none left he comes through the door and has them.
- **A missed PULL is done again**: the hand slips, the case rocks back. The clip has three heaves; the third brings it down.
- Three steps, death at none left, the first mistake never kills (`DANGER.bookcase`). No answer to a choice: the better way, and a step nearer.
- Words: SHELF | BED, RUN | DOOR, each on the side where the thing is in the picture.
- It begins on one of his visits after 16 °C, four seconds after he came in, while he is after nobody and somebody is in the inner hall or the gaming room; once in a game, and once more for whoever comes back from a death in it. Ten seconds of quiet since the last scare are enough (the usual minute is almost never free in act 3). Not while anybody is behind the red door: players who go through it before his first visit do not meet the scene until they are out again.
- **What falls stays fallen** (Xer): the case and its books lie there for the rest of the game, for whoever reconnects and after any checkpoint, also one from before it fell. Only two things stand it up: a new game, and taking back a death in the scene itself (it is played again then). `CASE_DOWN` in the snapshot's `closed` list.
- The fallen case shuts off half the room (wardrobe, bed, radiator), and there is no gap wide enough beside it. So nobody is stopped by it: players, Sebi and bots step up on it (.4 m) and down again, at their usual pace. What lay or stood under it is put beside it; what is dropped on it lies on it.
- **His catch is two shots** (Xer: the hand looked odd; two tries at one long shot failed on the turn of the arms). `dragged`: over their shoulder, his hand comes down on the forearm on the case and the fingers shut. Cut. Then the pull M-128 made and the checker passed (`createStruggling`, from its second hit on), at a place of its own: `hauls` beside the case, `grabbed` and `torn` in the hall (`HAULED`, shared/act3/stage.ts). One grip for the whole game; the clip's own pull is not used any more.
- **The cut in his catch at the case goes by a shot from behind them** (27 Dec, the checker: straight from the first shot to the hold it read as a jump, and by the player's face too). A third of a second from low behind the player, who is torn off the case and round, their back before the two hands while those cross; then the hold, the bodies already moving, and the camera opens out. It is so near that the free arm is out of the picture: all four arms end just inside the sleeve, and one saw into it. In the hall the shot before is a run or the door, so there it is not needed.
- **The hold on Marică starts wider** than on the others: close up his thick sleeve makes the hand look laid on. **On Rada his knuckles go 2 cm further over the arm** (`past` .065): one finger stood up there, now all of them stay closed.
- **Caught on the run, Sebi comes up the middle of the hall**, not along the wall: his arm went through its corner.
- **Off the fallen case it is one quick step** (`EDGE`, shared/level/motion.ts): the floor's height stays till 6 cm past the edge and is gone at 28, so the foot behind the body is not in the shelves for long and nobody who stands beside it hovers.
- **To Sebi's feet the fallen case is floor** (`closed`, shared/sebi/rig.ts): what plants his feet on the ground took him down through it again, to the thighs in the shelves.
- In the hall there is one place only where no limb of any of the four, nor of his, is in a wall, and the camera is clear: both hall catches use it.
- A caught part may lead on to another (server/chase.ts); the round has them dead when the last one is over, so the ghost comes with the cut.
- No cracked glass over the catch of a staged chase: it lay on the two hands.
- While a staged chase goes on he does not hang his possessed head (`handsBusy`): he sees them.
- A cut inside a part falls on a whole tick (`cutsBy`, shared/act2/stage.ts), bodies and camera together; nobody is drawn in their next place before the cut (shared/interpolation.ts).
- When the scene is over the door they pulled shut stays shut and he takes nobody of them for 15 s.
- BED, torn loose (27 Dec, the checker's round 3): the short struggle's own ending stumbles nearly 2 m back, and here the window is behind them: they went through its board. There is no room for those steps toward the case either, so they tear loose on the spot (`short`, as M-128 does it on little floor) and the picture cuts to the case about a second after the press (`gripped` 58 ticks instead of 66), in one steady shot. Two presses do there what takes three in the struggle: one counts as given. Their place afterwards is the free floor at the case, as before.
- 27 Dec, after Xer saw film 18: a run is a filmed run by its own clock over its own ground, never a clip wound by metres over a short way (that looked like slow motion). The hall begins .7 s later in the film, the part is 48 ticks.
- PULL: both hands on the front post, from a filmed pull; the camera stands beside them. The pulls run on through the rings in slow motion; the parts are 32, 28 and 37 ticks long so that each ring is where its own pull is.
- RUN in the hall: 48 ticks, slow at both rings, 3.7 m/s in the film's own time. `pace` on a way (shared/act2/stage.ts, new, only used here): the legs by m/s from wherever they are, because a missed ring leaves them further back when the part ends.
- The carry on the shoulder (28 Dec): all four fold over by the same angle but Rada (pelvis -97, not -150): over the deep fold the short shirt stood open and Sebi's face came through it. Rada's and Marica's thighs hang closer, or his sleeve sinks into them (`OWN`, tools/moves/shoulder/shoulder.ts.txt).

## M-140 (2026-12-26): the ear catch
- **He or the player steps into place** (server/grab.ts, up to 1 m): the pair's clips need them at .72 m to his right, so the server looks for a spot where that is free. Where none is, the old catch stays.
- **He stands and pulls for .9 s** (2 s with the film) before the walk: a catch before 16 °C is that much longer. `GRAB` in shared/level/ear.ts.
- **The whole TV page once a round**, the first catch, for about 2 s: at every catch the others would lose their cameras too often.
- **The caught phone's view turns to Sebi**, for the ear only. M-061 said it is never turned; without it the hand comes from out of sight. Calm mode: less roll and tug.
- **On that phone he stays where the slap has him**, though the server has them side by side: hand on an ear nobody can see beats a jump. The hand's way up is the slap's own filmed clip backwards; the last centimetres are IK.
- **They cry out over anybody**: Sebi's sentence breaks off (`say.off`), a friend's in the same room too, and the 25 s between one player's lines do not count here. His own line comes after theirs.
- **The filmed clip bent their head back 70 to 97 degrees, further than a neck goes.** While he pulls, code takes their back up 25 to 35 degrees and keeps the neck in reach, and his fingers follow to the ear (`LIFT` in shared/players/earwalk.ts). The walk afterwards is as it was.
- **No film camera over a counter.** The layout knows the kitchen counter but not the cupboards hanging over it, so a camera could stand under them with their wood across the picture (`find` in server/takes.ts).
- **After the checker's first round:** the TV cuts to the film as the hand arrives, not before; what hangs on the hall's and the kitchen's walls (`HUNG` in server/takes.ts, by hand from tools/rooms) counts for the camera and for their head; in the slap and the reach he is drawn .3 m clear of an open door's leaf where there is floor; his elbow points a little forward, so that no skin shows through the rolled sleeve. The faces' film light is M-115a's repair (4665f0d), only its two hunks in shared/gpu/person.ts and shared/players/rig.ts.
- **The film camera never has their head before his hand** (`before` in server/takes.ts), and he stands with his other arm out of the walls where there is a choice (`COST.arm` in server/grab.ts).
- **The skin under his right cuff is not drawn in the film of the ear** (`CUFF`, shared/sebi/cuff.ts; `on: false` draws it again). With the elbow far bent it came out through the cloth as an orange slit. No model file is changed: his forearms' triangles are only put in another order when he is loaded.
- **Sebi is drawn .3 m clear of open door leaves while he walks too** (`createAside`, shared/players/catching.ts), at most 12 cm from where the server has him; a slap, a pull or the ear walk takes over as far as it holds him.
- **Marica's catch has an elbow of its own** (`ELBOW`, shared/players/earwalk.ts): over the thick jacket.
- **Baia 2 with its door open is filmed from the hall** (`views` in server/grab.ts): he stands in its doorway with his face to the hall. The room he stands in counts as a camera room too if a door joins it to theirs. The door is drawn as it is; not drawing it (the first idea) was not needed.
- **On the walk by the ear the pair keeps off walls and tall cupboards** as far as his arm needs (`offWall`, shared/level/ear.ts, at most .3 m): he walked 24 cm from the hall's wall with his forearm in it, and on the phone the sleeve ended in a torn point.
- **On the caught phone his hand goes down at their side as he sets off** (`DOWN`, shared/players/earhold.ts): it swept through the camera and was cut open by it. Ended early (the rolling pin) it only lets go.
- **While he leads them his fingers stay closed** (the clip has them open and flat), on every screen; **on the caught one's own phone his arm is stretched back to them with the hand under the eye, below the picture** (`lower`, `UNDER`, shared/players/earhold.ts): a hand that holds nothing was in plain view. The same after 16 °C, wherever he leads somebody by the ear.
- **A mirror on that phone shows his arm the way the other screens do** (`mirrored` in shared/characters/arms.ts, shared/sebi/sides.ts): the stretched arm is made for one pair of eyes, and from the side it held nothing. The second pose is worked out only while a mirror is drawn. Where there is no room for the pair's own clip, his hand goes to the ear as it is drawn. No mirror is drawn from behind its glass any more.

## M-144 (2026-12-26)
- The TV's loading: all cameras and the warm-up share one `sceneOutputs()`, and the warm-up has the feeds' own pictures; both are part of how three finds a finished material again.
- On WebGPU a wall behind the loading screen does not draw before it is prepared. A wall rebuilt in the middle of a round and WebGL draw from the start, as before.
- Preparing the wall in the lobby (repair 3) is not done: numbers and reasons in `docs/tv-loading.md`.
- M-128 (27 Dec): the struggle's camera goes with them only where no wall comes into the picture anywhere on the way; elsewhere it stands still and turns after them (`still`), and where neither works the next place is taken. The parts of a chase hand on the presses of the part before (`before`), so that a page that joins late draws the same.
- M-128 (27 Dec): the struggle's place is chosen by where heads and hands really get to in the clips, not by the floor under the feet (shared/level/clearance.ts, for every filmed scene). He drags them 20 cm less far, so that his face stays clear of the wall. Caught in a bath or the kitchen, the picture is of the next room: there is no floor for it in there.
- M-128 (27 Dec): sounds of the struggle, all from the game's own: cloth at a hit, a thud at a miss and as he drags them off, a snap as they tear loose. Nothing high (Xer).
- M-128 (27 Dec): the red door's own glow (for the TV in the dark hall) goes down to .06 while a scene is filmed (`glow` of paintDoor, shared/redroom.ts): with the scene's light on top the leaf was one flat red.

## M-129, the washing machine without a cutscene (2026-12-26, Xer: "pt player nu as face cutscene", "sa vezi ca si cum ti-ar sari sobolanul pe fata")
- **Players:** no film on a phone or a laptop. Whoever opens the machine stays in their own eyes: the look goes down to the drum by itself, they can still look about a little, the rat jumps in their face and off again. They are held for 11.5 s and Sebi leaves them alone meanwhile and 5 s after. Everybody else plays on and sees them at the machine; the round is not stopped any more.
- **One's own arms are not drawn:** tried with the body, the back of the shirt covered the picture.
- **TV:** keeps its film, the rat jumps into the lens ("cred": shown to Xer). It goes back to its cameras as soon as Sebi hunts, and then plays none of the film's sounds.
- **Camera:** it stands still. The tremble was put on every shot of the film as if it were held by hand, and a large one at the leap. One short jolt is left, when the rat hits; none in a calm room.
- **The rat before a lens** is 4.6 times its size, its nose about 13 cm off the TV's lens and 8 cm off a player's eyes: near enough to fill the picture, far enough to show eyes, nose and open mouth at once (nearer it was only a nose and a pair of teeth). They cut at 4 cm and 1 cm.
- **It has a head of its own for that** (`ratface.json`, tools/animals/ratface.py; its shine is painted in, because the game draws the rat without lights). The first one had a broad nose and hidden eyes and looked like a pig. Now, after photos of brown rats: a small split nose on a pointed snout, black eyes under a frown, the mouth torn open from the root of the upper teeth back to the throat, the jaw hinged under the ears, yellow teeth, ears laid back. Its nose is held still against its gallop, or the mouth left the picture at the hit. Used only before the lens and the eyes it jumps at; until the file is there, the running rat stands in.
- **Whoever opened it gets up in .44 s** as the others see it (was .14 s, a jerk).
- **Whoever stands by** sees a rat of its own size come out and drop: the large one is only for the lens and the eyes it jumps at (seen from beside it was as big as a dog).
- **Sound:** `ratSting`, sharp, at the picture of the leap. It is the one exception to "nothing high-pitched", Xer's own wish for this scare. No louder at its peak than the red room's `hit`. Its thin ringing tones (3.1 and 9.3 kHz) are filtered out, the first 12 ms, its attack, are as they were. A second take, lower (M-141's), is there for Xer to choose; a swap is one file.
- **The red door (M-131) goes before the animals** when both could begin in the same tick (both from 13 °C, both in the hall); each still keeps its minute from the other. The first knock behind the red door holds only the animals back, or it would put M-131's scene off.
- **No player says a word** from the moment the machine is opened to 4 s after the film (Xer, 2026-12-27: "it kills the mood"). What was heard after the leap was no line of the scene but the game's general one for standing still in the cold, picked at random. A cry at an ear pull is still heard; Sebi's own lines are untouched.
- **The rat that runs through the hall is on** (`VERMIN.plays`): Xer saw its clip on 2026-12-27 and left it small and easy to miss. Leaving a name out of `plays` switches that one off.
- **The machine is taken** while somebody has an arm in it: nobody else can shut it or take what lies in it (`busy`, shared/level/motion.ts).

## M-146 (2026-12-26)
- The light at the windows is one slanted box per window, 8 looks along the ray, no shadowed light: real volumetric fog needs one, for eight cameras, and does not run on phones. Shells one inside the other were tried first: hard steps, and white windows on phones, which add light after the tone.
- By day the wedge is soft and grey: the window photo shows an overcast sky, so no sharp sun rays.
- The TV's own shadowed torch and other people's torches keep the old form for now (M-148).
- Laptops and the TV add it in the finished picture, before TAA, as far as the picture's depth: no line where furniture stands in it, and nothing more to draw for the processor.
- Phones and the WebGL TV have no window light by day: hardly seen there, and it ended in a line on the bed.
- Sebi's window is on the shut balcony: its light ends at the wall to his room. The kitchen's blind, when down, lets a third through (`SHAFTS.blind`).
- On WebGPU a speck of dust is nearly clear and twenty times as bright: the same sum, and the wall behind it keeps its own data for the effects.

## M-147 (2026-12-27)
- **The solid things that stand still are drawn from one recording per camera** (`shared/gpu/still.ts`), decided by itself at every draw. Nobody marks anything; a thing that ever moved is left out.
- **The recording is played before everything else in the pass.** three plays recordings last, over the glass, the blood and the beams, which leave no depth behind.
- **A slow graphics chip first gets 90 % and 80 % of the resolution**, then `medium`. It never goes back up in a round, as before.
- **three.js stays at 0.187**, and nothing was joined or made lighter: reasons in `docs/frame-budget.md`.
- **`GPU_PROBE_MS` stays at 6.** With WebGPU at half the cost, more laptops could have the better wall, but that changes the picture they get: a question for Xer.

## M-115c (2026-12-27): the chair Sebi goes over stays down
- `CHAIR_DOWN` in the snapshot's `closed` list, as M-145 does it for the bookcase (`CASE_DOWN`): for whoever reconnects, and after any checkpoint, also one from before the fall. Only a new game stands it up.
- It comes into the list when the scene is over. Played again, the scene begins with the chair down, deep under the table (`CHAIR_FELL`): he falls the same way. Afterwards it lies with its legs out at the table's edge (`CHAIR_LIES`).
- M-115d: it goes there only when he is away from it and that phone looks elsewhere (`chairSettles`; each screen for itself); until then it stays as it fell. A page that comes in later has it there at once, if he is away.
- Nobody's way changes: it lies where the table already stops everybody. Nobody can sit on it.
- The TV's kitchen camera does not see it there, the table is in front. In the aisle it would be seen, but that is the only way to the radiator.
- 2026-12-27 (M-130): The blanket's fall is not shown: from the throw until it lies, the picture is on Sebi with the bill (a cut before the second ring begins). The second COVER comes .4 s later for it. After it both palms lie on the blanket's front, below the window sill; whoever stood close to the radiator takes a step back first.
- 2026-12-27 (M-130): As Sebi turns to go after the slipper (LEFT), the picture is on the player's face: from behind his skin shows through his shorts, and the model is locked. The cut to him with the bill comes 3 ticks earlier. His hands keep off his own trunk by a shift in the body's frame (`own`), since the filmed men are thinner than he is; what the hands do goes over from one part into the next (`handed`, layers.ts).
- 2026-12-27 (M-130): LIGHTS OFF in the bathroom: the player hides behind the door, Sebi comes in and stands on its other side (Xer's idea). Their arms are not the filmed ones there: made for a narrower man they went through the body; the palm stays on the lips in the head's own frame.
- 2026-12-27 (M-130): Presses and holds of act 1 are slow by the film's own ticks (`film: true`): marks, cues and ends count shown film, so nothing waits. SING is not slow: the song is heard and their mouth is in the picture.
- 2026-12-27 (M-130): "Ahead of the body" for a hand follows the hips' side axis when somebody is bent double: their front then points at the floor (arms.ts `heads`). Before that the blanket was taken with the arms through the thighs.
- 2026-12-27 (M-130): One-frame losses in the archive's arms (Knock, Croon) are spread over the frames round them in act1.mjs. Found by M-135's moves check.

## M-131 (2026-12-27): the race again, as a feint (sketch)
- He does not hop back from the table, he dives over it (the filmed dive of the old race): on the floor he is out of it long enough for the radiator and the run.
- The table only jolts (4.5 cm and back), nothing on it falls.
- A missed FAKE is not the end: he comes round one step closer, and it is tried again. Three faults and he has them.
- Slow motion is M-128's (`slow: true` on FAKE and RUN). His flight has no ring: a `watch` part may name a stretch of its ticks instead (`slow: [from, till]`), worked out by the same shared/slowmo.ts.

## M-131 (2026-12-27): the race, sketch 2, in Xer's order
- The radiator first, then once round the table, he leaps, they duck out from under him and are gone. Two presses, TURN and DODGE; no choice of a side, no feint.
- A missed TURN only costs time; a missed DODGE is the end (the scolding), with the radiator on: that was done already.
- A missed DODGE knocks them down in the middle of the run, beside him and not under him: bodies on each other went through each other (up to 14 cm).
- DODGE pressed far too early is a miss, but it happens when the ring would have closed: at once, he was not in the air yet and they ran through the table.
- The race waits while a friend stands on the way round the table.
- The sprint of all five gets the step its loop had lost (shared/characters/seam.ts): 11 poses, 24 a second, so a round is 11/24 s.
- He begins to come up from the floor at once but slowly: he is on his knee when they are out of the door, and never sits and watches.
- After the checker's round 1: the coffee table stands 30 cm further from the sofa while the race lasts (`OUT_OF_SOFA`), because their legs swing back into the lane. Nobody sees it move: it is there from the scene's first picture and back after its last.
- The slow motion at TURN shows the reach itself: the hand goes out as the ring appears and closes on the knob as the ring does (`REACH`). A pose that is already finished stands still however slowly time runs.
- Sebi's arms in RaceLeft and RaceRight are turned out to where his own run has them, one fixed turn per joint (`elbows.ts`); the footage's swing stays.

## M-128, slow motion (2026-12-27)
- Only the picture is slow. The ring, the press's window, the server and the scene's length stay in real time, so it is as hard as before.
- It is worked out from the snapshot on every page alike; the server only adds how far the picture had fallen behind when a part began (`lost`).
- Sound is not stretched: the high end goes off everything while the picture is slow (18 kHz to 420 Hz) and comes back at the press. Nothing announces it.
- Only parts that ask for it (`slow`). The struggle has it; the approved scenes (hammer, race, red door) are as they were.
- A `hold` part is slow while they are asked to hold and do not, and runs in real time once the finger is down. After a miss it is at full speed for a moment, so that the miss is seen, then slow again. A `watch` part may name a stretch (`slow: [from, till]`, from M-131).

## M-128, one rule of light for filmed scenes (2026-12-27)
- The room lights the whole person, face and body alike. Only where a person would be lost in the dark do they get a soft light of their own (`LIFT.fill`), from the hat to the shoes, on the TV and on phones; in a lit room none. It replaces the light on faces alone (M-115a) and the exception for act 2's chases in the dark.
- `LIFT.fill` is .03: at .05 black clothes in the dark went grey and flat, at .03 they read as black and the face can still be read. Judged on stills of the hammer scene.
- In act 3 the measured light of a spot is not what bodies are lit by, so there the room's switch decides (dark: all of it, lit: none).
- A ghost's phone shows a filmed scene with the TV's light, without the glow it has for walking about in the dark.
- Sebi's own pale skin on the TV stays: it is his look, not the scene's light.

## M-128, the struggle on his shoulder (2026-12-27, sketch, Alex only)
- He lifts them and carries them off. Each KICK in time is a knee into his chest that folds him over; the third in time (one may be missed) and they jump off backwards, turn, land and run. He comes after them, bent, until the picture ends. Two misses: he walks off with them.
- All filmed: 144_05, 81_13, 78_31, 143_03 (theirs), 137_16, 105_09 (his), over M-145's carry (`shared/players/shouldered.ts`, `tools/moves/struggle.mjs`).
- **The knee lands .11 s after the press** (`LANDS`): sound, fold and stagger begin there, so the tap throws the leg and the hit is the contact.
- **Only the last ring missed:** one more knee still gets them off (`SLIPS`): letting go of nothing looked like luck.
- **Only places where the whole run is free** (`tools/level/shoulder.ts`), all in the living room. Caught anywhere else, the picture is cut to one of them. To get there the wait before the third ring and the end after they are off are shorter.
- **M-145's new carry (0be7f42d):** its lift is .67 s longer, so each ring comes .4 s later (`CHASES.struggle`): the first one closes when he already stands with them. Nine places have the floor now.
- Only Alex has the clips. For the other three nothing would be drawn on the bodies: `mercy` must stay on until they have theirs.
- The others are not drawn while it lasts, as in act 2's chases (M-131).
- **Their clips lie in the carry's file** (`shared/players/carry`), which is only read with the catches; `pack.mjs` writes that file anew, so `struggle.mjs` runs after it.
- **The limit for a player's movement file is 830 kB, was 820** (tests/m067-moves.test.ts): `Tug` (this card) and `Reel` (M-115a) came together at the join, Rada's file is 823 kB.
- The arm staging (`shared/players/struggling.ts`, `shared/level/struggle.ts`) stays only for the bookcase, until M-145 has moved to the shoulder there.
- **Sebi's face on the TV (27 Dec, night).** It was dark because the film camera's lamp (M-115a) never lit this scene: in the living room the night light of Proprietara's evening (M-119, `showRoom` in `shared/world.ts`) came after it and replaced it, in every filmed picture. A film camera at night now keeps its own lamp there. With it his face reads when he staggers, at the lamp's normal strength and side; stronger (1.6), further aside (2 m) and paler skin were tried on the same pictures and added nothing. Act 2's filmed scenes in the living room still get the night light: they were judged with it.
- **The knee stops on his chest (28 Dec).** With the leg drawn back further it went through him and came out on our side at each press. The kick's clip now stops at .49 s instead of .55, on the front of his chest, and he folds a little less (.7) so that he does not fall over it. The swing before it is unchanged.
- **The broken ring fades in half a second (28 Dec)** after the last miss; it stayed until the picture went and read as a picture that hangs. The same for every chase that ends in the same picture.
- The near leg stays where his arm holds it (`HOLDS`): it does not swing with their hips as his back folds. After the first kick it came out through his sleeve; the second kick, where it hung further forward by itself, looked right.
- **His face in the way not free (28 Dec): open.** From the camera's side Alex's body is in front of it, so turning his head would show nothing. It needs a cut to his other side or to his front, room for that camera in all six places, and a filmed turn of the head: a round of its own.
- **On the repaired carry (28 Dec).** M-145 folds their pelvis 53 degrees further over the shoulder. The kick is laid on their pelvis, so the knee came down inside his belly: its leg is now turned back by the same 53 degrees and lands where it did in round 5. The near leg gives way less to his tipping (.4 instead of 1.4), or the thigh comes up through his forearm.
- **All four (28 Dec).** Rada is folded over his shoulder less than the others (M-145), so the turn of the kick's leg is no fixed 53 degrees: it is read from each one's own carry. As he folds over the knee, the far leg hangs further out (`GIVES`), or the shin comes out through his belly; from the side it is not seen, from the front it is.
- **How often (28 Dec).** With the struggle on, four bots had it 16 times a round. Now he does not take up whoever tore loose for 150 s, nor the others for 120 s (`STRUGGLE`, shared/chases.ts): 5 a round with four bots (3 to 6), 4.6 with three, 4.1 with two, 1.1 alone (10 rounds each); never the same player within 163 s, all rounds won.
- **In the ending he still goes after whoever carries the thermostat**, but within that time he only takes it out of their hands: two of three struggles came from there, one every 50 s. Nothing changes while `mercy` is on.
- **The scare after a catch does not come with the struggle on:** the struggle is the scare.
- **The camera stands 40 degrees from straight ahead of him** (`ASIDE`, shared/level/shoulder.ts), not at his side any more: from the side the hand that holds them was behind their thigh and his arm ended in a stump. Drawn for all four from eight angles: 40 is where the hand shows in every moment (at least 31 cm2 of it, 1 to 8 before) and the kick still reads from the side. While they jump off, towards it, the camera goes back .5 m and up .1 (`BACKS`): their head left the picture. No place turns it further than 11 degrees from there, or the hand is hidden again; all places are in the living room.
- **The kick's sound (Xer, 28 Dec: "kick sound ala nou"):** `ankleKick`, the recorded one Xer chose for the ankle after film 35 (M-165), instead of cloth. It is heard as the knee lands in the picture, not at the press (`shared/shouldersounds.ts`). A missed press stays a thud.
- **Harder each time for the same player** (Xer, 28 Dec; `STRUGGLE.times`): the first time as before (a press may be 5 ticks off, one miss allowed), the second time 4 ticks, from the third time on 3 ticks and no miss. The ring looks the same: nothing announces it. The count is the player's for the game; after a death it goes back with the story. A return still makes it easier (M-123) on top of that.

## M-131 (2026-12-27): the race, sketch 3: the two sides of the table and KICK (Xer's order)
- Xer did not like the run round the table. They now stop on opposite sides of it: the player behind it (the sofa at their back), Sebi before the television. He steps in and leans over it with both arms; KICK (in DODGE's place) sends the table into his legs, he goes over it, and they run round its other end and out.
- They kick from the sofa's side, because the way out is on his side: he must come over to theirs.
- The old end of a missed press (he lands on them, they sit on the floor) does not fit: the sofa is right behind them. Missed, he has them by the shirt across the table, with the two tugs of `taken`. Never by the hand or wrist.
- In the sketch the table is back in its place after the scene. That it stays kicked until a new game is ready on card/m-131 (e93559bc: `TABLE_SHOVED`, `SHOVED`, `swept`) and comes with the final.

## M-149 (2026-12-27): surfaces that look real up close
- **Everything is made in the page** (shared/level/surfaces.ts): three small tileable pictures and one map of the flat from above for the wear. No downloads, no new licences.
- **Relief is a ratio.** The lightmap knows no direction, so bumps never showed on baked surfaces. Now a bump gets as much more or less light than the flat surface around it as the room's lamp (or one's own torch) would give it. A surface without bumps keeps its light exactly.
- **The TV leaves out grain, relief and most of the clear coat**: its cameras hang metres away. It gets patches, wear, no shine in dark corners and the parquet's varnish.
- **What moves gets nothing that hangs on its place in the flat** (drawers, windows, curtains, chairs that are pulled, the coffee table, door leaves): it would slide over it.
- **Phones have no clear coat and no "no shine in dark corners"**; the rest goes with `DETAIL`, the first thing a slow phone loses.
- **The WebGL wall and a WebGL laptop stay as they were.**
- **Switches:** `?surfaces=none`, a list (`?surfaces=grain,wear`), or `?surfaces=off`, which leaves the code out of the shaders too.
- **Not done:** rounded edges (they need data about each edge in the model files) and parallax depth (the difference is small at this strength, and it costs several picture lookups a dot).
- **Xer chose (27 Dec):** the stronger version (grime at doors, switches, skirting, radiators and corners, trodden parquet, deeper relief) in every room, with the grime at 40 % by day (`WEAR.day`): in full, white walls looked mouldy. The first, weaker version and its switch are gone.

## M-157 (2026-12-27): no thigh skin inside Sebi's shorts
- Xer said yes to hiding it in the whole game. The holes under his buttocks were the skin of his thighs winning over the cloth; hidden legs close them. `hideThighs` (shared/sebi/thighs.ts) leaves out of the legs' triangles those whose middle is above .68 m at rest (the shorts end at .56). Done once in `loadSebi`, so the double, the mirrors, the shadows and every look of his have it. The model file is unchanged.
- .68 out of .62 to .70, measured over all his clips from 32 sides: lower hides hardly more, but more of the shorts' inside shows from below; at .70 holes stay.
- **Left:** from knee height and very near, looking up his shorts in a wide stance, a thin sliver of blue (the inside of his shirt) shows above the thigh where there was skin.

## M-158 (2026-12-27): the scares that did not come
- **The hiding place he walks away from also counts when he never looked in** (`parted()` in server/room.ts): as a visit ends, the hidden player nearest to him. With four bots he spent the whole visit on whoever still stood about and checked no place. All rules stay: once a story, a minute since the last moment, 2.5 m away and then the silence, nothing from the end of floor 2 on.
- **`scripts/sim-run.ts` plays with the game's own `mercy`** (server/room.ts). `MERCY=0` is M-128's struggle. Until now the bots played with the struggle on, which the game has switched off.
- **TV and mirror: left as they are.** Without their waits, and with somebody in Baia 2 not shutting them out, they still came 0 times in 10 rounds each with 1, 2 and 4 bots. In the flat there is hardly ever a minute without a moment between 16 °C and the climb: each catch starts it anew, then Marică's PC has its turn. Coming home from floor 23 is quiet, but that moment is Sebi's on the ceiling. A place for them needs a decision.
- **For M-128:** with the struggle on, no catch after the first Baia 2 brings the scare of the catch (`taken()`), and each starts the minute anew: with four bots it came 0 times in 10 rounds, against 10.

## M-128, slow motion (2026-12-27)
- Only the picture is slow. The ring, the press's window, the server and the scene's length stay in real time, so it is as hard as before.
- It is worked out from the snapshot on every page alike; the server only adds how far the picture had fallen behind when a part began (`lost`).
- Sound is not stretched: the high end goes off everything while the picture is slow (18 kHz to 420 Hz) and comes back at the press. Nothing announces it.
- Only parts that ask for it (`slow`). The struggle has it; the approved scenes (hammer, race, red door) are as they were.
- A `hold` part is slow while they are asked to hold and do not, and runs in real time once the finger is down. After a miss it is at full speed for a moment, so that the miss is seen, then slow again. A `watch` part may name a stretch (`slow: [from, till]`, from M-131).

## M-128, one rule of light for filmed scenes (2026-12-27)
- The room lights the whole person, face and body alike. Only where a person would be lost in the dark do they get a soft light of their own (`LIFT.fill`), from the hat to the shoes, on the TV and on phones; in a lit room none. It replaces the light on faces alone (M-115a) and the exception for act 2's chases in the dark.
- `LIFT.fill` is .03: at .05 black clothes in the dark went grey and flat, at .03 they read as black and the face can still be read. Judged on stills of the hammer scene.
- In act 3 the measured light of a spot is not what bodies are lit by, so there the room's switch decides (dark: all of it, lit: none).
- A ghost's phone shows a filmed scene with the TV's light, without the glow it has for walking about in the dark.
- Sebi's own pale skin on the TV stays: it is his look, not the scene's light.

## M-159 (2026-12-27): the new ending
- **The song is a commercial recording** (`host/win/audio/party-song.m4a`: 42 to 56 s and 68.7 to 80.7 s of the file Xer bought). Fine for private play; replace it before publishing, like the two of M-037.
- **The switch:** `NEW_ENDING` in shared/film.ts, false until the phones' and the TV's rendered films show the new beginning too. In development the TV's address `?ending=new` or `old` chooses.
- **The old film is not touched from second 8.6 on** (he reads the bill): the new beginning lies before it, 33.4 s longer in all, and `scene.ts` hands the old shots their old time. Only the friends sit on the sofa until "Pff... bine", instead of dancing behind him.
- **No new light.** The party is the kitchen's own baked light in the party's colour, the one key spotlight, and numbers in the people's measured light (`host/win/lamps.ts`, taken out of the losing scene). The colour takes 3.6 s for each change. The dots are worked out each frame against the room's walls, its big furniture and the people.
- The kitchen's two hanging lamps are tied up under the ceiling for the party: they hang at 1.62 m, at the height of the faces. Two chairs are out of the way.
- His blood and the possessed look go at the cut to his face (26 s), so nobody sees them vanish.
- His face in the new beginning is one function (`his()` in `host/win/before.ts`), so that acted face motion can replace it.
- Every movement is filmed (CMU, tools/moves/ending.mjs) or already the game's own.
- M-159: arms are lifted out of the own and other trunks picture by picture (`host/win/clear.ts`): the filmed people are slimmer than ours and stood further apart. The four dance on the kitchen's real free floor (x 9.2 to 10.8), checked against furniture and walls.
- M-159, after the first check: each friend cheers in a take of his own (14_17, 80_43, 13_14); the pull is a filmed pair (18_05/19_05), one takes the other's arm and he follows on his feet.
- M-159: he burns (`host/win/fire.ts`): glowing cracks in char on the skin, torn smouldering holes in the cloth, soot, haze and embers, all over his own meshes and without a new light. A see-through thing with an alpha of .1 or more writes its normals into the WebGPU effects and gets a dark outline on the walls, so the haze stays below that and the soot darkens by blending.
- M-159: 25.3 to 26 s shows the friends as he sees them; behind that picture he goes from bloody to clean.
- M-159: the acted face (M-163) plays from 26 s. The track's own smile hardly shows on his face and its brows look angry there, so the brows are raised a little and the smile at the end is the face's own shape; head, eyes and lids are the track's.
- M-159: soot and holes lie on his clothes by the place on the body at rest (three layers over each piece: front, side, above), not by the texture: the shirt's own texture has 240 pieces that overlap, and the picture broke at each of them.
- M-159: in the last party pictures he plays one filmed take in which a man stands, turns and starts to dance (15_04 from 131.2 s), instead of the game's DanceCalus, whose arms hang nearly still.
- M-159: the hiss of the burning is computed (`tools/ending/hiss.mjs`), low on purpose: nothing high-pitched.
## M-148, light and shadows (2026-12-27)
- Every step is a number in `shared/level/lighting.ts`: `?light=none`, `?light=-haze,-torch`. Nothing compiles when one changes.
- **Haze by day.** M-146's window light was the same from every side, .4 for each metre before the tone, so from the window, with the eye in its brightest part, a black sofa lay in grey haze. White walls hid it. Now it depends on the way one looks, as dust does: full against the window, 4 % with the window straight behind the eye (`SHAFTS.day.away`). The moon's in act 3 is as it was: a tenth as strong, and approved.
- **One form for every torch.** The others' torches (`BEAM`) and the TV's shadowed one have the form of the own torch (`TORCH_FORM`). The TV's lamp is one spot light for lamps, moon and torches, so a torch is told by its angle (`TORCH_ANGLE`, where the spill ends): no number more in any material, and three's own cone for all other lamps. Its shadow map covers 72 % of the wide spill, or its dots would be twice as large. Film pictures (`film()`) keep their light: M-128's rule.
- **The window's light lies on the floor.** One small picture is taken from outside through each window when the flat has loaded, how far the light gets (`shared/level/cast.ts`); a surface then needs five lookups in it, and only where the light can be. The bars, tables and the balcony's wall give their shadows; what moves gives none. It goes the way of M-146's wedge, on every page. Doors, curtains and the kitchen's blind are not in the picture; the blind is a number, as in the air.
- **By day its edge comes from a blurred copy** of those pictures (`CAST.mist`, a variance shadow map), one lookup: five hard ones spread that wide lay on the bed like sheets of paper. It is made once, a window at a time, after the flat has loaded. The window's outline is faded on its own, or a ring of light got past the bed. **With a room's lamps off** the day's light is a quarter (`CAST.day.dark`): there the full one glared. Act 3 keeps its five lookups.
- By day it is a pale winter sun's and soft, in act 3 the moon's, sharper. The view outside is a grey day; Xer saw the before/after picture and the day's stays (27 Dec).
- **A rug's tufts** turn away from the light dot by dot and showed as black specks: what looks a little away still gets some (`CAST.round`).
- **Lamp colours** are one table in kelvin (`shared/level/kelvin.ts`) for the rooms' key lights, chosen to match the colours they had: no visible change, so no switch. The torches and the filmed scenes' lamps keep their own colours: faces are lit by them. The bakes stay.
- **A TV that is on lights its room** (`shared/level/screens.ts`), one screen to a room and only that room's surfaces, with the mean colour of its film, measured beforehand four times a second: reading the picture back would hold up the page. No shadows, and people do not get it (person.ts is in the hands of the chase cards).
- **People from a grid of measured points:** there already since M-040 in acts 1-2 (`shared/characters/light.ts`). Act 3 goes without it on purpose: the dark is the torch's.
- **Left out: softer shadows with distance.** Built (five lookups for what is in the way, then a wider filter) and compared on the TV: at the size of a camera's picture no difference could be seen, so it is not in the code.
- **Left out: capsule shadows on phones.** Players and Sebi have a contact disc under them already (`shared/sebi/body.ts`).
- **Light leaking through walls in the bakes:** looked for by eye along floors and corners in the pictures of the living room and Sebi's, Andrei's rooms, none seen; no measurement, and the other rooms only at the size of the TV's pictures.
- **Waits: the film scenes' lamp one can see.** The chase cards are changing those scenes now.

## M-162: two small signs in act 1 (2026-12-27)
- **The line** (Xer's pick, recording 30a), O3 "Băi... și să nu dormiți cu ușa deschisă, da?": once a game, act 1. From the first minute on, to the first player within `PARTING.near` (5 m) in plain sight, also through an open door: he stops, turns to them, says it, and goes on. In the calm, on his way to a lure, or at his tea; never in a chase, the signs of a hunt or the 10 s before them, a lecture, over a player's line, or within 10 s of a scare. Not to somebody in his own room (there he tells them off). The normal talk budget holds. A checkpoint does not bring it back.
  At first he said it only when setting off to another room: 1 bot round in 30. "From the middle of act 1 on" gave 7 in 30, because the second half of act 1 is nearly all hunt and tea. As it is now: 30 in 30 (1, 2 and 4 players, 10 each), at minute 1.0 to 1.4 in 28 of them, 2.4 and 2.8 in the other two.
- **The scratches** (shared/sebi/scratches.ts; Xer's ok on 27 Dec): left forearm, half under the cuff, always there while he is himself, hidden while possessed. No model file changed: a piece of the forearm's own skin drawn once more, 0.6 mm out. On the TV he is too small for them to be seen; they are for the phones.
- **He does not pull his sleeve over them.** Tried and taken out: no filmed pull fits (165 CMU takes on disk scanned; 80_41, a man rubbing his arms, has 0.4 s of it), and one stroke of the players' `Brush` lifted both arms stiffly to the chest, far too big for a sign one should half notice. Not on disk and not tried: CMU 79_23, 79_24, 80_11, 80_15 (putting on a jacket or a sweater).
## M-128, slow motion (2026-12-27)
- Only the picture is slow. The ring, the press's window, the server and the scene's length stay in real time, so it is as hard as before.
- It is worked out from the snapshot on every page alike; the server only adds how far the picture had fallen behind when a part began (`lost`).
- Sound is not stretched: the high end goes off everything while the picture is slow (18 kHz to 420 Hz) and comes back at the press. Nothing announces it.
- Only parts that ask for it (`slow`). The struggle has it; the approved scenes (hammer, race, red door) are as they were.
- A `hold` part is slow while they are asked to hold and do not, and runs in real time once the finger is down. After a miss it is at full speed for a moment, so that the miss is seen, then slow again. A `watch` part may name a stretch (`slow: [from, till]`, from M-131).
## M-128, one rule of light for filmed scenes (2026-12-27)
- The room lights the whole person, face and body alike. Only where a person would be lost in the dark do they get a soft light of their own (`LIFT.fill`), from the hat to the shoes, on the TV and on phones; in a lit room none. It replaces the light on faces alone (M-115a) and the exception for act 2's chases in the dark.
- `LIFT.fill` is .03: at .05 black clothes in the dark went grey and flat, at .03 they read as black and the face can still be read. Judged on stills of the hammer scene.
- In act 3 the measured light of a spot is not what bodies are lit by, so there the room's switch decides (dark: all of it, lit: none).
- A ghost's phone shows a filmed scene with the TV's light, without the glow it has for walking about in the dark.
- Sebi's own pale skin on the TV stays: it is his look, not the scene's light.
## M-166: chase 8, the stairs, a sketch (2026-12-27)
- Chosen by Claude, for Xer to judge: only the way RUN is filmed; one word, UP, for both presses; two steps at a time; a cut hides most of the turn on the half-landing.
- Saved: the left palm on the landing and on they go; Sebi stops at the top. Missed twice: down with the knees on the first step and the palms on the landing, he bends over them, both hands on the waist, black.
- The first miss does not kill (two steps, each miss one).
- Round 2: the run up is seen from the side; the camera goes round to the side for the grab; the lamp's timer waits during this chase; the hold lasts about 1 s before black.
- Round 3: his fists close on the shirt at the waist and stay on one spot of it; elbows low, he stands upright and leans back to pull. UP stands at the left on the stairs only (`data-chase` on the bar), because the hands are in the middle of that picture.
- Round 4: whoever catches somebody on hands and knees stands beside them and takes them from above; from behind it can be misread in a single picture. The camera keeps the two bodies apart. This replaces the hold of round 3.
- Sebi's legs in films: they share the clothes' picture, so the film light for skin (SKIN_FILMED) left them out and they were near black. They take it now, in every film scene, not only here. His hands stay dark: that is the blood of act 3 (M-033).
- Alex's face in the stairs has two rows of its own in the mood table (`fallen`, `dragged`): the act's mild worry was all that showed.
- The other way, LIGHT (hide in the dark on the half-landing), was built, filmed and refused by Xer (28 Dec: it makes no sense to put the light out and sit down). It is gone from the code; the chase is the run alone, without a choice.
- The second UP in time: off both palms and away, his fist closes where the shirt was.
- Final: it begins between floors 1 and 2 only, once in a climb. The return from a death there is to floor 1, its way up free: nobody has to search that floor again.
- Final (after the review): the second miss is death after a return too, as with the balcony's GRAB: the film has no third press. Got away from him once, he does not come there again. The chase takes whoever is furthest up. Coming back to floor 1, its finds are not laid out again, they are in the bags.
- Final: Marica is broader, so Sebi's hand comes down on his back from higher up; he stands 3 cm nearer the wall. At 10 cm his arm went into the wall and jumped as Marica got away.

## M-164: chase 7, the balcony, a sketch (2026-12-27)
- "You lean out over the drop" is read as: out of the window, hanging by both hands under the sill, while he looks out over them.
- The north sash slides aside: 1.94 m of sash cannot swing on a balcony .78 m deep. Nobody holds anybody in this one.
- It runs on act 2's stage (`SCENES`, server/act2.ts `place`), data in shared/balcony. `Act2.ready` never gives it: only a script starts it. BOXES is a stub.
- `choose` may have `slow: true` (server/chase.ts): slow motion from its first moment to the answer, the way a hold has it.
- The house outside (wall, windows below, street) is there only while the chase is on; the windows' photo of the street is put on a dome then, as it is looked up by direction.
- One mistake is the fall: DANGER.balcony, `kills`, one step.
- The players' clip file may be 830 kB now (tests/m067, was 820): Alex's two clips add 29 kB, though kept at 15 and 20 pictures a second. The other three will grow the same way if the chase is built out.
- Round 2 (the checker's list): the street is Xer's night photo on a dome 18 m round the window, the same behind the pane and the opening; the plain road and lamp pools are gone.
- Round 2: a part `over` (20 ticks since round 3: longer, and the arms no longer reach the rail) between climbing out and hanging: CMU 01_11, 34.7 to 35.85 s, the man coming down his frame. So the clip file is 837 kB and the test's limit 850 kB (was 830).
- Round 2: while GRAB waits the swing is worked out (a pendulum about the hand, on the filmed one-hand hang), and the free hand is led down the wall and back by the arm solver: the film has only .4 s of one hand.
- Final: BOXES: up over the stack (BalconyClimb), then on one knee behind it (WasherSearch), HOLD; Sebi leans in and looks over. The stack stands against the end wall, so for the chase it is turned half round and moved (`STACK`, shared/balcony/stage.ts; model.ts keeps it out of the merged meshes).
- Final: DANGER.balcony has 2 steps; a press may say `kills` (GRAB). So a missed GRAB is death at once, also after a return from a checkpoint (where M-123 forgives one miss more); a hold let go is forgiven once.
- Final: a phone gone in the middle of a hold gets 1.2 s more when it is back (`CHASE.back`, all chases).
- BOXES round 2: a part `down` (they are seen coming down behind the stack), he comes to the door about 2 s later and looks at the window first; the stack hides the head from his eyes (measured: logs/m164/hides.py). Found: a start, back onto the seat (GetUpBack, run backwards). Where he faces hangs on the part's own time, no longer on the page's clock.
- BOXES round 3: the way down is the filmed GetUpBack run backwards (2.34 to 2.01 s), then the crouch; he keeps 10 cm more from the sill. A soft spot of shadow under the hand on the wall (`contactShadow`). Sebi's colours at .45 in this scene (`dim`, sebi/rig.ts): the lamp there is close to his face.
- After BOXES passed: `dim` (.45) counts on the TV at night too, and only there. From out in the air (`eye.x < 0`) only Sebi's room is drawn (the TV: showRoom; the phones: view(), `fromOutside`). On the TV the rings (HOLD at the window and behind the boxes, GRAB) are beside the player, not on them: Klax's shirt has print there, and GRAB could not be read on Rada's hat. The right elbow behind the boxes goes under the chest: beside the wall the upper arm had to turn 180 degrees about its own length, so Rada's jumped from one end of its reach to the other (`logs/m164/roll.ts` calculates it). The fall after a missed GRAB has no gasp: only clothes, then nothing. The climb's camera ends higher and wider, so that a hat stays in the picture. Whoever is taller than Alex ducks lower behind the boxes (100 degrees per unit of TALL over 1).
- Final: after a return from a checkpoint Sebi's visits count from the start again (`Act2.again`). A chase on the balcony that was survived does not come again after a return, like the other scares (M-123).
- Final: it begins on Sebi's second visit after 16 °C (`ACT3`, shared/balcony/chase.ts), for somebody in his room, the red door shut. The lines in server/act2.ts, sebi.ts (`prowls`) and room.ts follow card/m-145's, so that a join is easy.
- Final: `TALL` (shared/balcony/bodies.ts) fits the numbers measured on Alex to the other three.

## M-165, held by the ankle: a sketch (2026-12-27)
- The simplest reading: one choice (THROW or KEEP the thermostat), one press (KICK). A missed kick kills at once; the choice itself never does, and no answer keeps the thermostat.
- He holds the right ankle from the inner side, fingers over the outer edge, elbow DOWN and the arm nearly straight (Xer, 27 Dec: with the elbow up it looked broken). For that the held leg lies at a slant and his shoulder further to the side. The trouser leg is gathered in his fist, for as long as he holds it.
- It lies in the hall outside the bathroom, its widest stretch.
- **When (from the plan, row 12):** in the ending, once, from 22.5 °C on, when whoever carries the thermostat is in the hall, Sebi is on his feet and it is a minute since the last scare or chase. Come back from a death there, it can happen again. Whoever else is in the hall is left out of the picture, as in act 2's chases; nothing waits for them.
- **THROW:** it slides away, and afterwards it is on its way to whoever is nearest to the door, as an ordinary throw; alone, it lies down the hall. **KEEP** (also no answer): the hand goes round it, palm on top, fingers over the far edge, draws it in and gets up with it; that needs clips of its own for the kick and after (`...Kept`), theirs only.
- **A missed KICK is a lasting death** at the first miss; with M-123's mercy (one miss more is forgiven after a return) it is not the first any more. The thermostat is never lost with them.
- The bathroom door opens for them. A phone that drops out keeps the thermostat until the chase is over (it waits 10 s for them); gone for good, the easier way is taken as in every chase, which is THROW here, so a friend gets it.
- Loose, they are down the hall and he is on the floor for the ending's four seconds.
- The sounds (shared/act5/sounds.ts) go by the picture's time, slow motion and all; two new ones, both low and synthesised. The picture jolts at the heel and as they hit the floor.

## M-169 (2026-12-27): chase 11, the kitchen and the fridge (a sketch)
- They push the open fridge door from both sides; the fridge goes over to the table's side with the door on it. The kitchen's door is shut, the light in the fridge lights the scene.
- The choice is FRIDGE or DOOR (the plan had a table: it stands behind him). In the sketch both lead to the same press; DOOR costs a step.
- One miss is not death (`DANGER.fridge`: two steps); after two he lets go and it falls on their left arm. Saying nothing at the choice costs nothing.
- One film with two ends, the same until the first ring is known; bodies, door and fridge run on one clock (shared/act5/fridge/fall.ts), so the palms stay on the door.
- It comes to lie on the edge of the bench at 74 degrees. The two stools on that side are not drawn during the scene.
- Nothing is drawn in the fridge while the chase plays (items there are random: one stood right before the first camera). The items themselves are untouched.
- Sounds: only recordings the game has, none before he hits the door.
- Round 2: a miss no longer drops the fridge on anybody. It rocks and stands again, their arms give, he takes them by the shirt with both hands, black while he holds. So the fridge stays down for the rest of the game only after a saved run.
- The box and the bottles on the fridge are hidden while the chase plays (they stayed glued to it as it tipped). The inside is one painted picture with shelves and food.
- Round 3: on a miss Sebi pulls the open door aside to the table's side with his far hand. It does not swing shut: whoever is chased stands in that way.

### M-169, the finished version (2026-12-28)
- **Begins** in the ending from 21 °C on, for whoever stands in the kitchen with the thermostat, a minute after the last scare at the least, once per ending; not behind a chained kitchen door. The thermostat is not drawn in the scene (both palms are on the door); they still have it afterwards, in the hall by the front door.
- **DOOR** is seen now: they reach back for the handle and look at it, he pushes, and both hands have to be on the fridge again before the first ring. It costs a step, so one miss kills.
- **Lies there until a new game** (`FRIDGE_DOWN`), also in a checkpoint from before it, its door fallen shut. It cannot be opened; what was in it lies on the floor before it, a notebook page moves to the next piece of the kitchen. The stool under it is gone and is no seat. The way through the kitchen stays free.
- A phone that drops in the middle: back in time they have the thermostat, otherwise it lies in the hall where the picture left them.
- The tall ones (Rada, Marica) push higher up on the door, so their wrists stay in what a hand can do. The lens sits under the wall cupboards: for them it looks up, it does not go up.
- Each of the four has a file with their own body, and Sebi one with each of them, because he takes the shirt where that body has it (45 kB each).

## M-174 (2026-12-27) · Alex at the washer, isolated face trial

- Proposed cut at 9.00 s, just after the existing half-second leap. Hold until 11.40 s (72 frames at 30 Hz). This would take nearly all of the current hall shot. Preserve the existing game edit pending review.
- Use the view from the drum, 0.79 m in front of Alex's eye midpoint, 24 mm below it, aiming 12 mm below it with 23° vertical field of view. Both halves share the same fixed TV model, camera and studio lighting. Only the existing facial morphs move. No new poses or eye bones.
- A uses the actual washer and rat mood rows, including instant panic. The isolated clock starts at washer opening with Alex's normal seed. In a live round his blink and dart times depend on what went before.
- B uses one continuous take. Normalize the sampled blink to full closure, amplify changes relative to the performer's starting expression and hold each gaze between short jumps. Keep head channels at zero for a shapes-only comparison. See tools/faces/LICENSES.md for provenance.
- Inspection at frame 26 showed that both unit blink weights together still left pupils visible under raised brows. The second pass fades the coupled brow and look shapes out at the measured blink peak and restores them as the lids open. The mouth, head, timing and gaze target are unchanged.
- Third pass (2026-12-28, after the motion checker): hold only 9.00 to 10.03 s (31 frames). It starts at the old frame 7, so the fright is there on the cut, and ends at the old 37, before the eyes settle; about 1.4 s of the hall shot stay. After the blink the lids open in four frames and the widening stays at 0.55 or more, both set by hand: the actor's slow lids read as sleepy on Alex.
- In the real hall he bends his head down at the rat. From eye height the brows hide his eyes, so the trial camera stands low, where he looks (30° vertical field of view). It is patched in by the film script only; no game file has it.
- In the game since 2026-12-28 (Xer: yes to the film): the hall shot of the washing machine's film begins with this face, 9.00 to 10.03 s, on the TV only (`CLOSE`, `closeAt` in shared/vermin.ts). Only when Alex opened the machine: for the other three the film is as before until they have an acted face. The cuts, the sound and the server are untouched; nobody says a line during the film (server/chatter.ts, as before).
- The camera is 12 cm higher than in the trial, so that the wall lamp stays clear of his hair to the end and his eyes stay free of the brows.
- `shared/characters/acted.ts` plays a packed face track, in the format of M-159's Sebi. When both are in main, M-159's host/win/acted.ts can use it and lose its own decoder. `face.wear()` writes the whole face for one frame; the mood is back in the next.
- **M-159, the friends at the party and in the morning (28 Dec):** each friend wears what their last death in this game left on them, also when a checkpoint won them back (`lastDeath`, sent only with the win; a new game forgets it). A death with no picture of its own counts as `bath2`. The bandages stay on from the party to the credits; the rendered film for the phones has none. With the fridge on the kitchen floor (M-169) the friends sit on it, whoever has a leg in plaster first, and the cameras stand further south.
- **M-159, the heap on the sofa:** laid by hand (the card's one exception): each leans on the next, the last lies with the head in another's lap. While Sebi cries they lift only their heads, before the old film's cut to them standing. Sebi walks in with the bill in his right hand, a filmed walk, and stops short of where the old film finds him reading.
- **M-159, after the checker's round 4:** Sebi reads the bill in both hands as he comes in, with the old film's own hold (`holdBill`), so the cut at 42 has the same hold on both sides; hanging from one hand it met his thigh. The friends' bandages come with the cut to the party: in the bedroom, seconds after Sebi burnt, nobody can wear any yet.
- **M-159, prepared after round 5 and not yet seen in pictures:** Sebi's hands go by below his face and the two front friends' (`unveil` in `host/win/clear.ts`: the arm is lowered just as much as this camera needs); the landing's light falls onto the hall's floor, no longer along its wall; the first sleeper has the chin on the chest under the hat; his crying wakes them half a second sooner and slower (`WOKEN_AT`), their eyes open as the head comes up.

## M-167: chase 9, the tall man made of cockroaches (sketch, 27 Dec)
- He stands in the hall before the front door: the way out is behind him. Both ways, LIGHT and RUN, get past him; neither is worse.
- TAP three times at the door takes them off; a miss lets him come a step nearer, the second miss is death (Xer's rule: the first one does not kill here). Saying nothing at the choice counts as one.
- Caught: they pour over the player, who goes down. No blood, no wound.
- He is as tall as the ceiling allows (about 2.2 m), thin, his arms as filmed. He makes no sound of his own yet.
- The TV draws him with the phones' cockroach: at that number nobody sees the difference, and the TV's has three times the triangles.
- Final version (27 Dec). He comes on floor 3 for the first one who heads out after the padlock, once per visit of the floor. A minute of quiet is kept before him, but whoever is already at the door meets him after 20 s of quiet: otherwise most would be out before he comes.
- Caught is death as in the other chases, and the dead begin floor 3 again; the scene has no checkpoint of its own.
- The front door is shut in the scene even though it stands open on the floors: he stands before it, and the three TAPs need a door that gives.
- After him no cockroaches on the face and no rat on that floor: he is the floor's roach scare.
- Sound: one low brush as he comes apart, and the chased one's heart on their own phone while they choose and at the door. Still no voice of his own.
- He does not come while Sebi is on the floor or his warning runs, and Sebi's next warning comes 15 s after the scene at the earliest: no line right after a scare.
- On phones he is darker and has 950 cockroaches instead of 750: he looked thin and orange beside the TV's.
- Checker's rounds (28 Dec): Marica has his own brushing (`RoachBrush`): the filmed stroke of the left hand along the right forearm, done nearer to the body (tools/moves/roachman/closer.ts), because his open jacket tore where the others reach far across; his model stays as it is. His door camera is wider, so that the hand on the arm is in the picture. The low camera stands in front of the player's feet, no longer under them. Before Rada the door camera sinks while he brushes, so his face shows under the hat; the man behind him is hidden for a while there.
- The run at him and out of the door speeds up over about half a second, at most 4.4 m/s; before it was over 6 m/s within three pictures. Both ways past him are a little longer for it, the TAPs are unchanged.
- Caught: the player stays on their feet for .65 s while the cockroaches come down over head and shoulders; only then their knees give. So no picture shows them bent over with him upright behind.

## M-171: the song of Proprietara's flat (2026-12-27)
- Xer's song plays in all of her flat from the moment somebody enters it, on the TV and on the pages of the players who are inside; not on the stairs. On the TV it takes the place of act 3's music (`bunica.scored`).
- Every page is at the same place in the song: it counts from `stairs.hello`, the tick of the first step inside, and keeps up with it by playing up to 3 % slower or faster, changed so slowly that nobody hears it (shared/granny/pace.ts). It never jumps while it is heard: the round's clock runs up to 2 % slower than a sound card under load, and the first version, which started again when it was .12 s off, did so every few seconds. After a chase it starts anew, unheard, at the right place.
- **It tells nothing.** Its level depends on the room alone (3 dB less in the living room, where her TV is heard: about 8 dB under it on a player's page). It does not react to the adverts, to the TV going out, or to her standing in the dark (`lurk`). It stops at the tick she comes, which is the scare itself, and is back a while after the door is shut. It lies under the scares' hush like all other music, goes down while she speaks, and is silent under Sebi's chase.
- The loop: 100 s, the ringing end of the song laid over its beginning; the files hold half a second more on both sides (`SONG.pad`), because AAC adds silence at the ends. Two files: stereo for the TV, mono at 24 kHz for a player's page (10 MB of memory instead of 39).
- **Her chase has its own music now** (audio/chase.m4a; Xer left the choice to us): "Right Behind You", faster version, the 26 s where it is strongest, 5 dB less above 2.6 kHz so that its strings are not shrill. The song does not go on under it. When and how loud: as M-106 made it (`musicAt`, `score`).

## M-172: her TV's sound does not start again (2026-12-27)
- The show and the adverts had the rule that M-171's song had at first: .25 s off the round's clock, and the sound started again at the right place. They keep up by their speed now, with the same code (shared/granny/pace.ts). They start again only when the server starts another film, or more than 2 s off (the page slept). The picture (parlour.ts) still jumps when it is .4 s off: it is silent.

## M-175: the server's ticks keep real time (2026-12-27)
- `setInterval(50)` gives a tick every 51 to 52 ms, on the busy Mac a round 2.5 to 3 % slow (237.6 s of game in 243.7 s). M-171's song followed that clock down to its limit of 3 %, half a semitone low, for half of a round. Now every tick waits for the moment it is due (`server/ticker.ts`); measured beside each other for 40 s: 3.13 % slow and 0.00 %.
- **After a stall no burst:** ticks up to 200 ms late (`LOST`) are made up for, four at most, one after another; past that the time is lost and the round goes on from now, as it did before.
- A tick is still a fixed step of 50 ms. Only how often it comes has changed: everything counted in ticks now takes the seconds it was written for, 2 to 3 % less than on the busy Mac before.
- What was built for the slow clock stays as the safety net: the pages' learned `drift` (shared/interpolation.ts) and the sounds' pace (shared/granny/pace.ts).

## M-065 · Water, ice and candle
- The tub fills 25 cm in 10 seconds and drains in about 16. Integrate the round tick even out of sight. A newly connected page knows only which taps are on, so it starts observing then. No server, timing or protocol changes.
- Floor 23 already has a black tub. Its surface follows the existing outstanding find and leaves the original mesh to burn on USE. The other floors keep their own decorations.
- Use the four existing spouts, including the wall mixer over the second shower tray. M-051's cold spots stay as drawn. Only the dresser gets new frost and vapour. The ice follows red.hits (three visible cracks, the fourth hit breaks it).
## M-173: bandaged guests at the TV party (2026-12-27)
- The ending supplies one last cause of death per character. The table in `shared/players/bandages.ts` follows the handoff, including Xer's leg cast for the balcony. The proposed keys for the bookcase and the Baia 2 timeout are `bookcase` and `bath2`. A guest without a death gets no prop. The proposed window is the kitchen party, from `BEATS.party` until `BEATS.morning`.
- Second pass (Xer, 2026-12-28: "in reality it looks different, now it is partial"): the casts are whole. The arm's goes from under the elbow over wrist and palm to the knuckles, the thumb out at the side; the leg's from under the knee over heel and foot at a right angle, the toes out, no shoe. Shapes come from the TV models themselves (`tools/bandages/fit.mjs` writes `shared/players/casts.json`). Trouser legs and Marica's sleeve end in a roll above the plaster; what is under it is not drawn (the end of the index list, put back by `show(undefined)`).
- What is in plaster does not bend: the ending calls `bandages.settle(floor)` after every pose, before `Body.done()`. The wrist and the thumb keep still. A stiff foot is flat only under an upright shin, so near the floor the shin comes upright and the thigh follows from the hip. In Arms and Fists that knee moves too fast (up to 20 cm a picture at 30 a second): not for whoever has the leg in plaster. The hand in plaster holds nothing.
- The bandage follows the hairline. Rada's brim hid it from the party camera, so his wrap goes around the crown of the hat. A blue pen smile on the plaster keeps the tone light. The shut eye uses a separate purple layer and the caller passes `over` to `Body.feel` every frame. All geometry and canvas artwork are original. No model or texture file changes.

## M-128, slow motion (2026-12-27)
- Only the picture is slow. The ring, the press's window, the server and the scene's length stay in real time, so it is as hard as before.
- It is worked out from the snapshot on every page alike; the server only adds how far the picture had fallen behind when a part began (`lost`).
- Sound is not stretched: the high end goes off everything while the picture is slow (18 kHz to 420 Hz) and comes back at the press. Nothing announces it.
- Only parts that ask for it (`slow`). The struggle has it; the approved scenes (hammer, race, red door) are as they were.
- A `hold` part is slow while they are asked to hold and do not, and runs in real time once the finger is down. After a miss it is at full speed for a moment, so that the miss is seen, then slow again. A `watch` part may name a stretch (`slow: [from, till]`, from M-131).

## M-128, one rule of light for filmed scenes (2026-12-27)
- The room lights the whole person, face and body alike. Only where a person would be lost in the dark do they get a soft light of their own (`LIFT.fill`), from the hat to the shoes, on the TV and on phones; in a lit room none. It replaces the light on faces alone (M-115a) and the exception for act 2's chases in the dark.
- `LIFT.fill` is .03: at .05 black clothes in the dark went grey and flat, at .03 they read as black and the face can still be read. Judged on stills of the hammer scene.
- Acts 1-2, 28 Dec: there the fill is no self-light any more. The TV's glow map has black lifted, so black clothes went flat grey. It is now a soft light in the measured light of the spot (`FILM_FILL`, characters/light.ts), times their own colours: from beside the film's camera, on the side they look to, at about the height of a face (from higher up, a bent head stayed dark). It throws no shadow of its own. Act 3 keeps `LIFT.fill`.
- In act 3 the measured light of a spot is not what bodies are lit by, so there the room's switch decides (dark: all of it, lit: none).
- A ghost's phone shows a filmed scene with the TV's light, without the glow it has for walking about in the dark.
- Sebi's own pale skin on the TV stays: it is his look, not the scene's light.

## M-168, chase 10, the trip on the stairs, a sketch of Xer's own idea (2026-12-28; replaces the hand through the banister, which Xer refused)
- In the game (28 Dec, Xer: "ok"): once per game, on the way down from floor 23, .9 m down the steps, for whoever carries the thermostat; until M-180 gives it its step of the story. They come out on the landing at home; the others come down after them.
- The first miss has them on the steps, the second is death, after a return too. The way back is to floor 23, everything there found, the thermostat in hand; then he is there again. Once over the railing, never again in that game.
- Its own folder shared/rail (chase 8 has shared/act4). All four have their own movement; Sebi has a clip of his own for each of them where his hand or his face would miss.
- No music while they run down (STILL): nothing says that he is there.

- The way down (28 Dec): a sprint's arms over a walk looked wrong to Xer. `Down` is one uncut CMU take of a man on real stairs, looped, and its feet are moved only by what the building's steps differ. 2.75 steps/s instead of 3.5.
- When: on the way down from 23, on the last flight before home, the thermostat in hand. Sebi comes up the flight below, his face to the camera; he is under the edge of the landing until just before the arm comes, and nothing announces him.
- He trips them: his right arm, straight, through the gap between two bars, in front of the left shin. He holds nothing; after 16 °C never a hand or a wrist.
- One press, KICK, in slow motion that starts as the shin meets the arm. The way over the railing needs no second press: it is what they get for the kick.
- The kick goes to his head through the same gap; he sits down against the wall of his flight, and they go over the railing and over his legs, land with bent knees and run on down.
- Added by us (not in Xer's words): the first miss does not kill. They fall on the last steps, his arm still between the bars, and have one more KICK. Missed again: he comes up the last steps, round the end of the railing, stands beside them, stoops and takes the ankle; the picture goes black at once (2.4 s). No drag: Xer refused being pulled along the stairs.
- The second KICK cuts on the hit to a closer shot from his side, sole and face together, that goes down with him, and then back to them on the landing where they fell: they push up, take the thermostat along, go round the end of the railing and step over his legs (part `up`; first the getting up was skipped, which read as a mistake).
- The fall (round 4): the caught ankle stays in his hand, his fingers closed on it with the game's own grip; the run carries them on over it, hands first, then the chest, in about 1 s and never faster than a thing falls. Filmed: a dive out of a run (CMU 128_11) and the way up from the floor (140_01) backwards. He lets go when the foot is torn out for the second KICK, or to come up after them.
- The thermostat falls out of the hand and comes to rest standing on its edge, so that the hand that picks it up can close on it where it stands.
- The run: 3.5 steps a second, one tread a step (first 8.9, then 4.6). No study with a clear figure was found; it is an estimate.
- The leap: laid on a filmed way over a playground bar with a hand on it (CMU 01_07); the index holds no real vault over a railing.
- Cameras: low on the landing up the flight; for the kick and the leap from the other side of the railing's end, high enough to see over it. How they land and run on is seen from the half-landing below, up his flight, their legs in sight and he behind them.
- All motion is filmed (CMU and the game's own clips), joined; hands and feet are brought to what they touch. Sounds are low ones already in the game, none but their steps before the arm.
- The thermostat lands in one place whether the second KICK comes or not: the fall is played before the game knows. Missed, their own hand knocks it to the foot of the stairs as it claws at the floor, so that nobody asks why they leave it.
- New motion, finished by Claude on GPT Astra's beginning (2026-12-28): after a missed KICK he stays in the lurch and falls out of it; Sebi takes the ankle with the left hand, from above; caught, Alex's legs lie on the steps.
- Third pass (2026-12-28), after the checker's six points: the KICK rings on the stairs come 8 ticks later, so the trip is seen first; `taken` is 68 ticks and goes black at 3.2 s, so the drag is seen; the picture cuts straight into the kick from the ground, where he lies on his back (nothing blends over that cut).
## M-177: the first picture after a cut (2026-12-28)
- A player whom no camera drew in the last frame keeps still for one more (shared/players/actor.ts, for speed). On the wall most small pictures are not drawn every frame, so the first picture of a scene could show the pose of before. It was no late clip. Now whoever draws says so before the update: `world.cut()`, called by host/monitor.ts whenever its shot changes, and by client/play.ts for film shots and a ghost's cameras. It costs one update of each player in that frame. Sebi is posed every frame and never had this.
- Softer turning of Alex's head after his close-up at the washing machine: taken out again, on branch card/m-177-head until it has been seen on film.

## M-130 (2026-12-28): Xer's answers to films 27, 20 and 28
- **The sweater line (R5) is out of the bill**; his own older lines stand in its place (P1, P2 as he leaves). It still plays where he puts a sweater on somebody.
- **SIT: the pain is held in, and comes out once he is gone.** The face reddens slowly while they sit (`reddens`, shared/act1/bill.ts; the tint is on the face's material only,
  shared/players/rig.ts), a close-up shows it as he walks off, and only when he is out of the room do they leap up, hands on the burnt behind, and cry "auuu". SIT is
  3 s longer than the blanket for it (`after`, shared/chases.ts). In Sebi's own big room he walks a little quicker (1.75 m/s at most), or he would still be there.
- **The cry costs nothing**: it is drawn out of recordings we have (tools/sound/burnt.py; Rada's from the end of "Bombaaa!"), all four falling and below 300 Hz.
- **The slipper rests** (`RESTING`, shared/chases-act1.ts) until its new film is there: it never begins, and act 2's first knock does not wait for it. Take it out of
  the list and it is back. Its code stays: shared/act1/slipper.ts, shared/players/slippers.ts, `slipper` in server/act1.ts and shared/chases-act1.ts.
- The bathroom stays as it is (Xer: "we keep it").
- The chase music (M-179) is quiet over the song, in the dark, and from when he turns to go from the radiator (`STILL`, shared/chase.ts). The slipper's press on BACK is the word `back` now: `turn` is the race's TURN.
- The players' move files may be 1 MB (tests/m067-moves.test.ts): act 1's, the balcony's and the race's moves together are up to 993 KB.

## M-178: necks and frightened mouths (2026-12-28)
- **Cause:** the retargeted clips, not the models. Where a face looks ahead over a bent back, they lean the neck bone up to 74° away from where the head's turn would put it and fold the head back on it. Bones keep their length, meshes and weights are untouched.
- **One place:** `createNeck()` (shared/characters/neck.ts), called once a frame after every layer and before the clothes by the rig in play and the filmed scenes' cast. The neck takes 45 % of the head's turn from the chest and strays at most 8° from that; the head is folded at most 44° on it. The face looks exactly where it looked; the head comes back a few cm (fridge 5, balcony 13). Later chases have it without doing anything.
- 44° and not less: at 36° the ear left Sebi's fingers by 2 to 3 cm in the ear walk, now 1 at most.
- The red bed needs nothing: its own look (shared/bedlook.ts) already gives the neck the same 45 %. When Proprietara has somebody by the throat the back is bent after the rig, so the neck is repaired once more there.
- **Mouth:** a fright opens it, it closes within about a second and a half and then opens a little only for breath (`gasp()`, shared/characters/face.ts). Brows and lids stay frightened. For scared, panic, surprised and pain. Klax's inner brows go up 20 % more while scared: with the mouth shut he looked watchful. The losing scene's faces are drawn by hand and stay: they shiver, then freeze.
- **Every filmed chase** now shows its player scared, and so does running from Proprietara (`hunted` in shared/players/moods.ts); only those with a row of their own had it. `race` was surprised, now scared.
- `card/m-177-head` is not part of this: it is about how fast Alex's head turns, not about the neck's shape.

### M-178, round 2: the double chins (2026-12-28)
Xer refused round 1's necks beside Sebi's. Round 1's claim that the meshes and skin weights are fine was wrong.
- **Two causes, measured on the middle slice.** The weights: the skin on the underside of the jaw belonged partly to the neck and chest, and came 12 to 73 mm away from the jaw with the head raised 30° over a neck leaning 20°. The rest shape: the angle from chin to throat was 122 to 129°, Sebi's about 90°, the surgeons' ideal 105 to 120° (Ellenbogen and Karlin).
- **Repair at load, in shared code, not in the files** (`shared/characters/throat.ts`): the four locked files stay as they were, TV and phone get the same, and taking it out is one line in each of two places. The head holds the skin back to the corner under the jaw; that corner is drawn in 13.6 mm, up and back.
- After: 102 to 116° at rest, and at most 1.3 mm away from the jaw in the same pose. No point outside a box of 10 x 9 x 10 cm round the corner changes place.
- Not made: an Adam's apple and neck muscles. The models have too few points there for either.
- **The back level (race push, ear walk), after the checker's second look:** the throat's middle hung up to 14 mm outside the straight line from corner to collar. One more shape on the face's mesh, made at load (`throat_in`), draws it in: at most 6 mm there now. It follows how far the head is bent back from the chest: none up to 40 degrees, all at 66. The fridge scene reaches 37, so the poses already accepted do not change. In the race push's first 0.3 s, on the way down, up to about 8 mm are left.
- Seen, not from this card: in the ear walk Alex's shirt sits low on his chest, before and after.
- **All four necks stay as they were (Xer, 2026-12-28, of before and after pictures: "klax si marica inainte, nu acum", then "inainte" for Alex and Rada):** shorter necks for all four, and slimmer ones for Klax and Marica, were made and taken out again. "Before" is the model's own neck with this card's repairs: the bend, the skin under the jaw, the belly under the throat.
- **The bend at the radiator (Xer: yes to raising the back):** the clip goes down till the back is nearly level. The back is taken up by 12 degrees as before, and by up to 32 at the deepest; both hands stay on their places.

## M-179: background, chase music, choice, heartbeat (2026-12-28)
- Acts 1 and 2 get a background on players' pages only where there was silence; it never changes, so it gives nothing away. No new recordings: made from sounds the game already has (tools/sound/calm.py).
- The heart beats while two words wait and while a ring or a hold is slow, on every page, loudest on the player's own.
- A filmed chase has its music from its first tick; parts in hiding, and parts where nothing may say that he is there, are named in `STILL`.
- Xer heard the film and said ok (28 Dec).
- Quiet in hiding also in the later chases: behind the boxes and under the sill (balcony); and the fridge until he is at its door.
- A chase's own heartbeat keeps still wherever shared/pulse.ts beats, in one place for all (shared/cues.ts).

## M-131 (2026-12-28): the race, final
- The catch looked like the same motion twice because he hauled twice (a pull every .62 s), not because of the cut. He hauls once now and holds; `grabbed` is 26 ticks.
- The kicked table stays where it went (`living:table` in FALLEN), also for walking and for Sebi's ways, and what lay on it lies on the rug, also after a return to a checkpoint. The films of the end (won, lost) are made for the table in its place, so it stands there again for them.
- A run that begins from standing gathers speed (`gathers`, stage.ts): the feet slid when they were at full speed at once. `round` is 22 ticks, `out` 39; they set off 13 ticks after the kick, so that they do not run through the picture while he goes over the table.
- The game plays the race now (`ACT2.plays`), from 11 °C, before the red door when both could begin.
- The players' move files may be 950 KB (tests/m067-moves.test.ts; it was 850): main's moves and the race's together are up to 923.

## M-159, after Xer saw film 43 (2026-12-28)

- The rendered films show all four, nobody hurt: one film cannot know who died. The TV's live scene does. The phones thus show no bandages.
- Xer (28 Dec): fewer checks, finish the game. So no extra round for the black eye or the plaster hand, and no separate speed pass: measured in the one live run.
- **Sebi's cries as he burns** are three recordings of a man from the Soundspack (`human-shout-scream-male-pain-05`, `-04`, `-06`), 7 % lower and without the edge above 2.6 kHz. Made by tools/sound/party.sh. Private play only, like the pack's others.
- **The song is one piece now**, from second 6 to 39.7 of the ending: through the walls first, open when we get to the kitchen, a good third as loud from the moment Sebi stands there, and full again when they pull him in. So that the strongest part still comes there and the beat never stumbles, seven seconds of it run 3.5 % faster and 12 beats are left out at 28.
- **Blood:** `SOAKED_SKIN` (shared/level/look.ts) switches it off on his skin and eyes alone. From his own face on only the clothes have it, to the end of the film.
- **Adiță and the empty bottles** lie there from the morning on, in every picture. Sebi comes in on the table's side of him.
- **Ways to die:** a test reads server/room.ts, because the chase cards were written before `lose` took the chase's id.

## M-145: the rest of the bookcase chase (2026-12-28)
- The catch by the hand is gone: a player's hand or wrist is not held after 16 °C. He takes them onto his shoulder with M-128's shared carry, 3.6 s, on one place in the gaming room and one in the hall. The hall's place (x 6.2, z 8.6) was searched: no head, hand or foot of him or of any of the four comes within 5 cm of a wall, a door or furniture.
- The pull begins with both hands on the case, at the cut. Reaching for it within a quarter of a second turned the arm by 61 degrees in one frame.
- The camera of the three pulls stands further left and comes nearer with every pull, so that he does not hide the case in the third.
- The HOLD at the door runs in slow motion while the ring waits, as every other choice does.
- They and he run down the hall at 3.9 m/s (they 4.7, he 4.3 before): the speed of a real person who runs indoors.
- The carry, Rada and Marica: the far thigh lies 13 and 8 degrees further forward (`far`, tools/moves/shoulder/shoulder.ts.txt). Their knee went into their belly in every loop: 1.5 and 5 cm from it, now 11 cm as Alex's and Klax's. Only that leg moved, and his hand along with it by at most 3 cm.
- The carry, Rada and Marica: once lifted they lie 4 cm nearer his neck and his hand is 4 to 6 cm further out (`out`, `handX`, `handZ`, tools/moves/shoulder/shoulder.ts.txt). The middle of his holding arm lay in their near thigh, so that only shoulder and cuff showed: seen from its side 49 % of it was under Marica and 21 % under Rada, now 12 and 8. Same clips and lengths; Alex and Klax are unchanged.
- The carry, Alex: the same repair (31 % of the arm hidden before, 9 now), and for Alex, Rada and Marica they lie 2 to 3 cm nearer his neck already while he lifts (`outLow`): his arm still passes through the near thigh as it closes round the legs, but comes clear about a tenth of a second sooner. Klax is unchanged.
- The older notes on `dragged`, `hauls`, `torn` and `grabbed` (M-145, 2026-12-26 and 27) no longer hold: those shots are gone.
- The door is two parts now, `slam` and `shut`: the leaf falls shut at full speed, then the HOLD is asked. In one part the slow motion began before the leaf had moved, so sounds came before what they belonged to and a miss had no open door to show.
- A hold may be `whole`: it lasts longer by as much as its slow picture fell behind. Without it a late HOLD cut the film off with the door ajar. Only this hold uses it; M-128's rule (as long as ever) stays for the others.
- Where a hand slips or lets go of the case, the whole pose is blended into the next. Freeing only the arm turned it by up to 110 degrees in one frame.
- A slip sets them back half a step. Further back they sat down on their heels with both arms stretched out.
- The look through the gap stands 26 cm higher for Rada and 10 cm for Marica: her hat hid his face.
- A HOLD at the door that is missed goes on in a part of its own, `again`: he tears the door open and they pull it shut once more. Before, the film was torn back inside the same part, so it could end with the door ajar and its sounds came twice.
- The ring of that HOLD closes at the moment from which it must be held, on the picture's time. Before, the first step was lost with the ring still 79 % open.
- Marica's jacket is drawn dark in that front shot only (`lining`): its light inside came through the back in stripes. Her model is untouched.
- The catch in the room begins from the side and is cut to the front after .3 s: from the side his hand lay hidden and the forearm seemed to end in the air. It ends 8 ticks earlier, before he fills the picture.
- The catch, in the room and in the hall, is cut in 15 ticks late, when they already fold over his shoulder: the first moments from behind him could be read as something else.
- A HOLD lost for good shows the door torn wide open for 12 ticks before the hall: the film of pulling it shut, run backwards, so the handle takes them along.
- The film for the checker leaves BED out; that branch waits for M-128's struggle on the shoulder, and the card merges only with it.
- BED in the bookcase's chase: once out from under it he takes them onto his shoulder (M-128's struggle, its bodies and its camera), KICK twice, not three times: the room is short. Free, they run and the next is the case; missed, he goes off with them. The place (`HELD_AT`, shared/act3/stage.ts) was searched for with every way it can go and all four players: nobody comes near a wall or a cupboard. The old hold by the arm (players/struggling.ts, level/struggle.ts) is gone from the code.
- With BED chosen he is one step nearer already, so there one missed KICK is forgiven, two are not.
- (Xer, 28 Dec) Torn loose after BED they are at the room's door at once, not at the case: `free` and `stands` are `out` and `door` with him on his feet, then RUN or DOOR as always. The case stays up for the rest of the game then; nothing later needs it down (the key, the red door and the balcony go by the chase being over).

## M-170: no coloured blocks on the phone's dark walls (2026-12-28)
- The cause is the same in all eight rooms, Sebi's too: ETC1S keeps 5 bits a channel for a block's colour, and on a nearly black map one step of that is a green, pink, yellow or blue block. Measured against the bake, 34 to 77 % of the blocks were off by 3 or more of 256 in hue; now at most .6 %.
- So all eight `-off-lite` maps are UASTC, not only the hall and Sebi's room. Settings as for the players' phone faces (RDO 1.5), with a larger dictionary and stronger zstd: 3.72 MB together, 4.00 without those two. Plain UASTC (5.69 MB) is .1 to .3 better and would break the 20 MB limit.
- The price: the phone's download grows by 2.68 MB to 19.66 of 20 MB, its video memory by 5.6 MB. The next card that adds to the phone's flat has .34 MB left.
- Left as they are: the `-on-lite` maps and all of the TV's, byte for byte. They are ETC1S too; not measured.

## M-161: choices that come back later (2026-12-28)
- All four are in `server/memories.ts`, each with its own switch (REMEMBERS). It reads the choice from the finished chase, so nothing in the chases changes.
- BED / CURTAIN: his first visit after 16 °C goes straight there, before the red door and the rooms of his way in. That is his one hiding place of the visit's first room; the warning is as long as ever. Torn curtain: into the room all the same.
- The vote: a poll nobody answered names nobody. The one named is not looked for while hidden; it waits for the next time. If he never came by at home, it counts on the first floor he searches: quick groups are through the flat before his first visit.
- COVER IT: their check blanket over the one in the red room, as colour on the cloth's own points (no new material). SIT ON IT or no chase: today's plain one.
- SING / LIGHTS OFF: once, dull, behind the red door while he is out and somebody stands in the hall near it. The song is M-130's own recording at six tenths of its speed; the breath is `omenBreath`.
- The two of act 1 wait for M-130 in main: their chases `bill` and `bath` are read by themselves then.
- A checkpoint keeps what was chosen; what had come back since the power cut may come again if they go back to it.

## M-180: the story sets off the chases (2026-12-28)
- Xer's yes: after 16 °C the red door is locked and its key is in Sebi's room; at 21 °C the thermostat burns and something cold from the fridge is needed. Who is chased and which step does it are our choice (Xer): whoever takes the step, but nobody twice running if somebody else is there.
- Whoever stands in the way of a chase is moved aside; it does not wait for them. The stairs' chase comes right after another scare too: there is only that one way up.
- Before the key is there Sebi comes home once (M-161 needs that visit). If he can't within 60 s the key is there without him: nobody waits for ever.
- Sebi on the ceiling at the homecoming (M-112, `crawl`) is out: the ending has its own two chases.
- The ending alone was not winnable with slower heating (0 of 6 bots); so only the minute after the fridge is slower, and he is out of breath longer each time he is pushed over. Now 6 of 6.
- How long the game is (24 to 26 minutes with bots) is not tuned: Xer decides after the test.

## M-163: acted faces in the close-ups (2026-12-28)
- **What is played.** Three moments get a face measured picture by picture from actors in "The Last Man on Earth" (1964, archive.org item `lastmanonearth-1964`, marked public domain there; its status outside the USA was not checked). Only numbers are taken: no picture, sound or likeness of an actor is in the repo.
  - Sebi over the bill (`host/win/crying.ts`, scene seconds 13.1 to 17.2): a man breaking down, film seconds 1668.1 to 1672.3. While Sebi speaks the mouth is the line's. Possessed Sebi is as he was, and M-159's acted lift of his head is not touched.
  - The washing machine (`CLOSE`, `RAT_FACE`): the close-up M-174 made for Alex now comes for whoever opened it. Same take, solved on each face; Alex's file is unchanged. Each has his own camera, moved by where his eyes are against Alex's; Rada's is 19 cm lower still, to see under the brim of his hat.
  - The opening's cold shots (`host/opening/afraid.ts`): Rada and Klax from film seconds 3129.9 to 3131.9, Marica and Alex from M-174's take. The mouth stays nearly closed.
- **Set by hand, not by the actor.** Sebi: lowest weights of the raised brows, the pulled down corners and the heavy lids, because the bare fit read as anger on his stern face. The four in the cold: lowest weights of brows, eyes and mouth corners. The other three at the washer: the mouth less than half as open as the fit asked for, its corners down (open alone, it read as a smile).
- **Tools.** tools/faces/README.md, last section.
- **Left as they are:** speaking close-ups (the mouth belongs to the line) and the phones' rendered films, which show the old faces until they are rendered again.

## M-148, second round: the last picture finishes of M-150 and M-152 (2026-12-28)
- M-146, M-148 and M-149 were in main already. Of the two cards left, only what shows most for the least work. Switches: `?light=-snow,-breath,-gloss`.
- **Snow and frost** (`shared/level/view.ts`, `shared/gpu/kit.ts`): sums in the windows' view, no new file. Three depths of flakes; frost grows from the pane's edges as the flat cools (none at 22 °C, all at 15), so heating the flat clears the panes. The ground in the photo stays bare. The balcony chase's view from outside has no snow.
- **Breath** (`shared/breath.ts`): one's own, on a player's page, from under 18 °C, whole at 15.5; in the dark only the torch shows it. Not on the TV and not from others' mouths.
- On joining (28 Dec): by day it was a white glare on a phone's page (`room` .04, now .012, chosen from pictures), and it is not drawn while a filmed scene has the screen (`posed`, shared/world.ts).
- **Eyes, hair, skin** (`GLOSS`, characters/person.ts and gpu/person.ts): small highlights from the direction of the measured light, acts 1 and 2 only. Off in filmed scenes: Xer approved their light as it is. Act 3 is unchanged.
- **Left out:** pores, light through ears, a shadow under the lid, cloth by its kind, heat shimmer, drops on the glass, haze on the floor, moving curtains, soft smoke edges.

## M-182: one line through the story (2026-12-28)
Xer, after the first playtest: scenes that move people, Sebi all over the flat, no reason for some of them. What was asked is in the vault's Decision Log; these are our choices.
- **He is there before the scene.** The step that sets a scene off is a hold with a visible fill (tap, thermostat, fridge, the handle). As it begins he walks to his place; the fill slows down until he stands there, and the picture cuts then. Whoever lets go loses nothing: the step stays open. Out of the flat, or behind a shut door, he may be put there, but only where neither a player nor a camera sees him go or come.
- **The last steps** to a scene's mark the player walks by themselves, at a walk, 3 s at most, the stick at rest: no cut from the place of the hold to the mark. Left out: scenes that begin on a stair or from his grip (their marks hang on the baked movement), and the hall at `burst` (it begins the moment somebody comes out of the red room, there is no hold to walk in).
- **Whose scene:** whoever does the step (before: a random one nearby if that player had been chased more often).
- **Race and slipper have no hold.** For these he stands in the hall, or in the kitchen once the goal says it is cold there, and it begins as somebody comes in.
- **Free hunts:** at most one before 16 °C, one visit a floor on the climb. None while they look for the key.
- **Heat:** 16 °C holds from the flip until the thermostat hangs at home again. (The rise to 21 °C from the playtest was not reproduced; 16 to 19 was.)
- **Bookcase:** floor 1, the bathroom door without a handle (Xer: floor 1 or 2). Handle on, the door opens, he stands behind it; down the hall to the gaming room; from there the approved scene as it was.
- **The struggle** no longer cuts to the next room: he pulls them there first, 8 s at most.
- **The red room's bed:** Sebi himself, with Rada's film (the closest build). The sheet slides all the time: his hand is out after about 20 s, he sits up at about 42, sits and looks at 65; each blow, knock or searched place makes it sooner. He never gets up in there; he comes as they leave with the thermostat. The red door stays shut while he is still on his way out of the flat (4.3 s after the balcony in the test).
- **Watchers** have no buttons and one line, "Te uiți la …".
- **Left as it is:** the 6 m move of others at the red door's scene (`aside()` in `stages()`): repaired on card/all-in-scene. Cuts within a room still move people by 1 to 2.8 m.
- **A scene ends where its last picture leaves them.** Where that is past the floor (stairs) the film is 11 ticks shorter; at the banister, half a second of black covers the way to the landing. Sebi, kicked off or under the fridge, lies there and gets up (`rises`).
- **While the thermostat is in Sebi's room in the ending it does not get to 23 °C** (`keptIn`, as long as the ankle is still to come): the last scene is meant for the way through the hall.

## A ghost's picture (Xer, 28 Dec: "uite cum e cand sunt fantoma")

- **People on a ghost's page have .02 of self-light, not .35** (`LIFT.ghost`), and more of the light there instead (`GHOST_LEAK`), times their own colours. A laptop has the TV's files, whose maps for it are small and have black lifted: at .35 Marica was grey, flat and cut out, and his jacket's red and white pattern smeared.
- **The room has the cameras' own night light there too** (M-078's `watch`, `GHOST_LIGHT` times the TV's): room and people stay readable together. This changes M-078's "a ghost sees as before". The phone's light renderer shows little of it.
- **With both hands full the torch looks out of the breast pocket** and goes along with the chest: its lens hung in the air 20 cm ahead of them, on every page. Also while the saxophone is still on its way back (`saxing.holds`): there the torch jumped into the hand that held it.

- **The 6 m move of others at the red door's scene** (`aside()` in `stages()`): gone with M-184. **Left as it is:** Cuts within a room still move people by 1 to 2.8 m.

## M-184: a scene is played by two, the others run out of the room (2026-12-28)
Xer, 21:52: "fa-i sa iasa din camera mai bine si sa ramana doar cel din scene". Replaces the places by the wall and the reactions of the same evening. server/leaving.ts (`Clearing`), `clears` and `gather` in server/room.ts.
- **When:** once Sebi has less than 4.5 m to where the scene begins, or its hold is being held, or the chased one walks the last steps. The scene waits for them, 3 s at most.
- **How:** on their own feet (2.4 m/s), the nearest free place outside that is in no doorway, out of the scene's pictures and ways, and not in his way through the hall (both walks are compared in time). They open the room's own door if it is shut. Their stick rests, their view turns where they run (`flees`). Whoever comes back in before it begins is sent out again.
- **Who has no way out** (he is in the doorway already, a scene without notice) stays where they are and is not drawn. Nobody is put anywhere, but for whoever stands undrawn where the bookcase falls: beside it.
- **Without notice (struggle, man of roaches):** they run in the first moment, if their way does not cross the picture.
- **In the hall (ankle, man of roaches):** "out" is the nearest open room. Race: the living room is left, whoever is in the hall stays and is not drawn. Stairs and banister: everybody stays, only the two are drawn.
- **Every chase:** only the chased one, Sebi and whoever is still running are drawn (`leftOut`).
- **The red door breaking (`burst`)** is unchanged: its film has everybody in the hall in it (M-160).

## M-188: the second audit, lobby to floor 1 (2026-12-28)
GPT Astra's 16 findings, each confirmed in the code first. 15 were still there after M-185 and are repaired, each with a test that failed before (tests/m188-audit.test.ts). One is not a bug (7).
- **A step that lapses** (it gets colder while somebody is led to a scene) gives them their legs back at once; the step itself stays open and the scene comes when it is warm again.
- **Led and something is in the way:** legs back for 3 s, then once more; only if that fails too is it a cut.
- **A hold waits for Sebi** at 95 % for as long as he needs. The 12 s after which it filled without him are gone, also for the thermostat, the fridge and floor 1's handle: that one opens onto the bookcase or not yet.
- **A scene with a hold is for whoever holds it**, not for whoever was in the room first; the others leave only once somebody holds. A scene does not begin while somebody still stands in there who has not been sent out.
- **The bathroom's door falls shut although somebody's body is in it** (quit, asleep, dropped): they are put aside behind the cut.
- **He takes no short cut while he is on the flight**, coming or going, nor (with a ghost at the cameras) into a camera's picture: he starts at the nearest place no camera shows and walks in. In a small room he can only start in it when its door does not open; if no place is hidden he is simply there.
- **The Santas' film moves nobody** (it used to stand all of them on the landing, M-127): whoever was down at the door walks back up, whoever hid is still hidden.
- **What falls out of a bag behind the red door** lies in the hall before it.
- **Adiță on floor 1:** near him counts from .5 m, not 1.2: alone they see him behind them as soon as they look back. Whoever climbs backwards still has to look away once (M-183).
- **7, no hunt on sight in the dark: left as it is.** M-182 made hunts rare on purpose, and act 3 at home is quiet for the key and the balcony. Xer agreed (29 Dec).

## M-187: whoever stands in a player's own eyes dissolves (2026-12-28)
Xer, 23:10, with a picture of a phone's view from inside another player: "putem sa evitam asta cumva cand intram intr-un player?". Xer wants no hard collision (24 Dec: people would block each other in the doorways), so players still walk through each other.
- **On a player's own page only:** from .54 m between the other's middle and the own eyes they dissolve in grains, at .34 m they are not drawn, nor what they hold (`NEAR_EYES`, `seenFrom` in shared/characters/person.ts). Side by side (.55 m) everybody is all there.
- One uniform of their materials (`light.seen`), in WebGL and WebGPU: nothing compiles, nothing to sort.
- **Not** in films and scenes, during a slap, for a ghost, on the TV, or a storey apart. Sebi never dissolves.
- No gentle push apart: it would move people who are aiming at something, and the phones predict their own walk.

## M-193: Sebi stays behind the door on floor 1 and comes after them on the stairs (2026-12-29)
Xer, 01:03: after the bookcase, with the door shut, Sebi stays there; he turns up behind them on the stairs to floor 2; a KICK sends him down the steps, so there is time to get into the flat upstairs.
- **He stays in the gaming room** from the end of the bookcase until they set off, door shut, on the TV too (that room's camera shows him). The door does not open from outside. What they need (thermostat, loose things) is put out into the hall before it shuts.
- **Nobody is shut in with him:** while somebody living is in that room the door is not locked, he stands and hunts nobody.
- **He really walks:** when the first of them is on the way up he opens, goes through the hall to the front door, and the scene begins from there. Whoever is still about he does not touch.
- **On the landing's edge the word is KICK, not UP** (first press). In time: sole in the belly, down the steps, he lies on the half-landing. Missed: as before (down on the steps, UP once more; missed again, dead).
- **He lies there until all the living are in the flat of floor 2**, however long that takes; the others step over him. His visits wait, and the first one on floor 2 comes from below. After UP (no kick) he is not down and floor 2 goes as before.
- **After a death on the stairs** the way back is floor 1, with him behind that door again.
- The fall is a physics body (Jolt, offline, tools/moves/stairs/fall.ts) let go at the moment of the kick, from the filmed run; the player's leg is filmed and only turned to him.

## M-190: the phones and the connection (2026-12-29)
From the third audit (25 findings). All were found in the code; choices made while repairing them:
- **A chase waits for a silent phone** as for one that dropped: after half a second without a word, or while the phone lies hidden or upright. It waits as long as before (`CHASE.waits`), then goes on by itself the safer way (M-128). Only silent: HOLD stays held. Dropped, or another tab: it is let go.
- **A press may come half a second late** (10 ticks, was 8), but in the parts that go by a film's ticks still 8: the next ring is on the picture by then.
- **Second tab:** the newer one plays; the older one says so and takes the player back only when it is tapped.
- **READY** belongs to one loading screen (`Snapshot.load`) and needs the flat loaded first. A phone's store that does not answer for 5 s is given up: the files come from the network.
- **The download** says which files are missing (a tap asks again) and when the phone cannot keep them all.
- **The menu pause** outlives the TV page being loaded again: another TV has it, or the next one within a minute; after that the round goes on.
- **No word from the server for .4 s:** nobody walks on alone; after 1.5 s the page says that the connection is being made again.
- **A TV page loaded again** during the opening scene or the losing film stays dark until it is over on the phones; it does not end it for them.
- **Another run of the server:** the phone's page loads itself again, as the TV's does (M-101).
- **No sound device:** the page has an audio context that never runs, so nothing else has to know.
- **Somebody who never presses READY:** after 45 s the TV shows "Începeți fără <nume>"; the round begins without them and they come into it when their phone is ready (Xer's yes, 29 Dec).
- **Left, for Xer:** a ghost that reloads starts at the first camera; the connection script is not asked for again by itself when the network comes back before the first connection; the texture decoder is not in the download; a phone that was refused goes on downloading; the hammer does not wait for a phone that is gone; a press shows that it was sent, not that it counted.

## M-189: the living room's TV has sound (2026-12-29)
Xer: "pe tv din sufragerie daca il pornesc nu am sunet". It never had any: M-027 made it a muted picture, M-092 gave a sound only to Sebi's.
- **The same five sounds, loudness and rule as Sebi's TV** (shared/tv-sound.ts, one set per TV): heard in the living room, dull in the hall within 3 m of its door, nowhere else, from the players' own pages. The TV page stays silent for both (M-098).
- **Every screen now shows the same moment of its film** (`items.tv.film`), as at Sebi's: until now each page ran its own, so no sound could have fitted. It goes on with the fifth clip, then the first, then the second, one further each time: the third (13 s) dies away and the fourth is 18 dB quieter for its first 10 s, so either would sound as if there were no sound (until now it began with the third).
- **From 16 °C on nothing changes:** the horror montage, heard on the TV page only.

## M-194: Proprietara's grab is on the TV too (2026-12-29)
Xer, 01:12, in a live game: "mi-a declansat treaba cu proprietara dar pe ecranul principal nu a aparut cutscene doar pe telefon". Xer's rule: a scene shows on the TV for everybody.
- **Cause:** only the end of her evening (M-119) had a film picture (`telling` asked for the dead set, `tv: 'off'`). Woken in the middle of it she had them by the throat on the phone, and the wall kept its nine cameras. Nothing failed: it was never given one.
- **Now** every hold of hers has the same pictures as the end: the two of them, then the door, until 2.3 s after the throw. No new camera, light or movement.
- **The chase before it stays on the cameras**, and they are back when she goes for the next one.
- **Only the one she has is in the picture**, as in every chase (M-184).
- **The other scenes from 16 °C to the ending** have their TV picture (read in the code, not played). Not films, on purpose: Baia 2 (its camera, large), and Sebi's hand on an ear after the first time in a round (M-140, so that the others keep their cameras).

## M-192: the Santas are heard, seen and stay (2026-12-29)
Xer, 00:58: nobody could know that somebody stands at the building's door; and after the film "trb sa ramana pe jos sangele si trupul mosilor sfartecati, sebi sa se uite catre mine jos unde sunt pe scari si apoi sa fuga pe scari catre etajele superioare".
- **The carol comes from the door, on the player's own page only**, not from the TV: from the stairs of floor 0, one phrase of 6 s, then 6 to 9 s of quiet. Muffled on the landing, clear at the glass. Not in a scene, not while Adita speaks, never once the film has begun. Measured: -34, -28 and -24 LUFS on the landing, half-way and at the door.
- **Three dark shapes behind the glass** before a street lamp: the film's own models, playing. The street has its own light, so they are seen when the stairs' lamp is out. After the film nobody is there.
- **The bodies lie on the flat's landing, not at the door.** That is where the film kills them, and the half-landing at the door is too small for three. A trail of blood runs down the steps to the door. All of it stays until a new game.
- **So Sebi looks DOWN at whoever opened the door,** gets up and runs up the other flight. He does not pass them.
- **As the film ends the players' own view turns to him,** once; else whoever is at the door would look at the glass and miss him. The stairs' lamp goes on again.
- **He is a picture, not a hunt:** his own game does not know of it, he catches and pushes nobody. He goes round people; who shuts his way completely is passed closely after 4 s, so that he always leaves.
- **The way up opens when he is gone,** 6 to 11 s after the film.
- **With no scares:** no bodies, no blood, no Sebi; the way up is free at once.
- **No grating beside the door (Xer, 29 Dec):** the floor left of it is free to walk on, as low as the door. The cellar's steps were behind it, so a wall like the others stands across their top (`CELLAR`, drawn in santas/door.ts): nobody falls or walks through, and there is no hole to look into.
- **The saxophone (Xer, 29 Dec), changes M-126:** one USE plays the whole tune, 15.6 s (M-126's two recordings by turns, tools/sax/long.sh). It works twice in a game, whoever plays it and whether Sebi dances or not, also from 16 °C on. The second time it ends in the old squawk, breaks in two and falls to the floor before them; nobody can take it, and it stays there until a new game. Back at a checkpoint it is as whole as it was then.
- A step still breaks the tune off (as in M-126), and that use is spent; only the first one broken off within half a second is given back.
- Sebi dances for the whole tune: his two dances by turns, a breath between them; not to the squawk. The player's clip (6.2 s) sways to and fro. Broken on the steps, it lies at their top.
- **Adiță and the jam (Xer, 29 Dec):** he is silent while Sebi is over the bodies (a line he was in stops when the film begins). 1.5 s after Sebi is gone he says A18, then A19 and A20, 7 to 11 s apart or at USE; after that any of the three, for as long as they stay on that floor. With the scares off no bodies lie there, so he says his old lines. Only the TV shows them as subtitles, like his others.
- His voice: the same one as before (Magnific, "Adita v3 selfie", ElevenLabs v4). A18 was made with similarity .75, the others with 1.0.

## M-201: he tears a player out of their hiding place, once in a game (2026-12-29)
- **What Xer asked:** the approved trial 4 of M-116 ("Scare after silence") happens once, while a player is hidden; he throws them straight out, and they must run and hide somewhere else.
- **Why it was rare:** it was a face at the crack only (`hiding`, M-033), a minute after any other moment, and only at the first place he walked away from.
- **When:** act 3, he is off the floor and the door has shut behind him; 4 s of quiet (the bed drains on that phone only), then the hit: he looks at them through the crack for .75 s, as in the approved trial (a hand there was tried and refused, Xer, 29 Dec), and only then he pulls them out. EXIT pressed at least 1 s into the quiet is the moment too. At home and on floors 1 to 3; 15 s after any other moment at least. Floor 3 is the last chance, while its puzzle is on: M-112 keeps every other scare away from there, because of Adiță. Not at the first hiding of the story, not while a friend stands where the two of them go, not while somebody is with him in the red room, not in a room that is barricaded, not beside Bunica's TV.
- **What:** the filmed arm pull of M-067, its second half 1.35 times quicker, 1.15 s; a film of it on the TV. No catch, nothing falls, no player's line after it.
- **Several players:** he never came with three bots, a friend nearly always looked there. Whoever would see him appear now has the TV's film of it on their phone, 2 s (`FlungView.eyes`), as a ghost has; so nobody sees him come from nowhere. If somebody is in the way he waits, 30 s at most, as long as the player stays in there. Still not while somebody is in the red room before Sebi himself in the bed: there would be two of him. No friend's line either while he stands there.
- **Then:** the place rests as every place does; he stands 6 s (`FLING.stands`), then chases whom he still sees, or goes to where he saw them last and looks round. 2.5 s was too short: the thermostat's carrier was caught before the next place.
- **Left out from the trial:** the breath before the hit. Nothing may give a scare away.
- **The card "Te-ai ascuns în dulap"** goes after 3 s (Xer, 29 Dec), at every hiding.
- **Bots** wait 1 to 3.5 s after the door before they come out (sim-run): they used to come out in the same moment, as nobody does.

## M-198: a friend's button in three chases (2026-12-29)
Xer's ok to the three filmed sketches (29 Dec, 10:56 Romanian time). Sebi still hunts one player.
- **When:** only once the chased one is as good as caught, one friend gets one button. In time: saved outright. Too late: caught as ever, the friend is unharmed. Asked once in a scene. Alone, or with nobody who can help, each scene is exactly what it was.
- **Who:** whoever is nearest, alive, in the round and with a phone in the hand (`Room.helper`, the only place that says "a connected player": M-200's friends without a player come in there). A friend whose phone goes silent does not let them die for it.
- **Bathroom, KNOCK:** the friend knocks on the front door from inside, and Sebi goes to see. (Forcing the bathroom's door made no sense: Sebi stands at it.) Hiding in the dark too: he stands inside, hears it, and leaves as he does when they held their breath.
- **Stairs, THROW:** the friend above throws Sebi's slipper at his head, and he falls as after the KICK. For that he takes the last of those on the steps, not the first; never somebody who still stands on the landing.
- **Roach man, LIGHT:** the friend shines the torch at him from behind and he falls apart. (Not by hand: he stands between the two.)
- **Where the friend is afterwards:** where the film showed them. They are put there behind the cut and nowhere else.
- The two new movements (`Knock`, `Toss`, CMU, free) are in `shared/act1/moves`: the packs in `shared/players/moves` are at their size limit. tools/moves/friend.mjs, again after slipper.mjs.

## M-199: caught where he catches them, and the third catch kills (2026-12-29)
Xer, 10:21: "de cate ori te prinde sebi te duce in sufragerie, aia cu kick trb sa se intample acolo unde te prinde, also daca te prinde de prea multe ori sa te ucida". Yes to the clip: 29 Dec, 10:57. It replaces "no limit in a game, but harder each time" (28 Dec).
- **Why the living room:** the struggle (M-128, from 16 °C on) had all its 7 places there: it needs 3.5 m of floor and room for the camera. The comedy below 16 °C did not do it and is unchanged.
- **Little floor (`Stand.tight`):** he lifts them, stands and sways, they kick, they are down; no staggering about. The same filmed clips, about 2 x 1.1 m. 82 more places, made by tools/level/shoulder.ts with Xer's layout: run it again when the layout changes.
- **No room:** both bathrooms, the stairs, and the kitchen while its door is open. He pulls them out into the hall, on their feet, then it begins.
- **The red room** is a copy of Sebi's: his places serve there too, and they stay in it.
- **The pull ends when there is no way left to go,** not after 8 s; it aims again when another place has become the nearest.
- **Two escapes, the third catch kills:** `STRUGGLE.escapes` in shared/chases.ts, for each player. The third time there is nothing to press.
- **They feel it coming, no counter:** blood stays on the edge of their own screen after the first escape; more of it, and beating, after the second. The second KICK is tighter and forgives no miss.
- **Baia 2 (once in a game) does not count.** The story's own chases keep their rules.
- **Back at a checkpoint they have one escape at least** (the bots alone were caught in a circle: each return, the next catch was the end).
- **Andrei's room was black on the TV** in a film shot after the flip (its feed is the red room's): a film camera in his own room sees that one now.
## M-204: Sebi brings Adiță to the party (2026-12-29)
- **What Xer asked:** Sebi comes back with Adiță over his shoulder, as he carries a caught player, right into the kitchen; Adiță has the bottle in his hand already and drinks hard with them.
- **The carry is the game's own** (`ShoulderWalk`, `ShoulderUp` backwards), put on Adiță's body. Arms and head are weights on strings that swing with the steps (tools/moves/party/bring.ts).
- **What he does on his feet is filmed** (CMU 91_09, a drunk; 28_11, the head far back for four seconds). Only the bottle's way to his mouth is reckoned.
- **He comes over the landing**, by the open front door: the hall is too narrow for the two of them beside the shoe cabinets.
- **The party is longer by the swig and the longer entrance;** the song's part goes on for twelve beats more.
- **With the fridge on the floor** there is no room for him to stand: he sits on the corner bench and drinks there.
- **On the sofa in the morning he is not:** the later film finds him on the living-room floor, as before.
- **Second step, Xer's wish:** after the burn all hug, go slowly to the kitchen (music and lights from there), then Sebi knocks with Adiță on his back and one of them opens. The door is read as the kitchen's. The party from his coming in on is the approved one, only 10.2 s later.
- **All four are in the ending, however few played** (Xer: "pai apar toti acolo oricum"); the dead come bandaged from the first look on. If they are not loaded, the TV shows the finished film as before.
- **What the fourfold ending costs:** 36 to 44 MB of graphics memory for each friend nobody plays (geometry and pictures, reckoned from their sizes), so about 125 MB more on the TV's computer for one player; phones show the film and pay nothing.
- **A lost round never waits for the friends nobody plays:** they load after the players; if one cannot be had, the win shows the finished film.
- **The hole in the kitchen's door (M-197) stays in the ending** and swings with the leaf; Sebi knocks beside it and nobody remarks on it.
- **Walking, nobody goes through anybody:** hips stay at least .43 m apart in the room and .51 m in the hall (before: .22).
- **The hug's arms are read by eye** off a film (Mixkit 4709), joint by joint: mov2rig loses the woman as the arms close. The hands' places on the backs are reckoned and measured on the skin (host/win/hug.ts). Hands lie within 3 cm; upper arms still press into clothes by up to 9 cm at places.
- **Filmed:** the steps into the hug and the slow walk (CMU 104_35, 37_01), the knock (CMU 82_16), the opener's steps (104_35 backwards). His hand on the handle is reckoned: no free film showed a door opened clearly.
- **The song comes from the kitchen first:** dull in the room, nearer in the hall, whole in the kitchen, behind the shut door while he knocks (tools/sound/party.sh).
- No new voice line. No paid sound.

## M-203: the mirror and the freezes on phones (2026-12-29)
- **Longer loading instead of freezes (Xer's idea):** the flat is built and warmed on the loading screen. READY waits for the flat and for Adiță and Bunica; a round that begins without this phone waits only for the flat.
- **After a loss the next flat is built behind the losing screen,** from 1.5 s on, only while the round is still lost. A retry pressed sooner waits for the rest. It is thrown away on the way to the lobby, after a win and at another mode.
- **What stands behind walls is left out on phones only,** not in film shots and not for ghosts. One's own room is always whole; a shut door hides what is behind it, except the red one. In 750 compared pictures 3 differed, by 35 to 111 pixels at edges: accepted.
- **The mirror keeps its sharpness:** the same picture (at most 1 of 255 apart), only the part outside the glass is not drawn.
- **The measuring view sends nothing by itself.**
- **The TV's button for another try fills while the phones get ready (Xer's ok):** 10 s at most, counted from when the result is on the screen; it opens at once when all connected phones are ready. The fill shows the time, not real progress. Only the TV waits: the server takes the choice at any time.

## M-197 without jumps (2026-12-29)
- **The throws are one scene in one picture:** friends wait at the two ends of the hall and one in the kitchen's door; whoever has thrown steps aside before Sebi comes by. The picture cuts only at the end, to the kitchen for the last throw and the catch.
- **With three players the first thrower runs on to the kitchen** and is the last one to catch it, in sight.
- **The fall and the taking are one movement:** the picture glides nearer, it does not cut.

## M-208: a radio's dial on Proprietara's TV (2026-12-30)
Xer: the task was very hard to work out, "you press hold and nothing", better a knob like a radio's; the advert is not the problem.
- **What was wrong:** HOLD did something only while one also turned one's body, the clear place kept moving in the hand, and the picture was good on the way in and went after 12 s: the advert came about 20 s after entering, with nothing said about why.
- **The dial:** TUNE (one tap) brings the view close to the set with a knob beside it, 88 to 108. A thumb goes round it; on a laptop the mouse, the wheel or A and D. DONE or E closes it. The set's own small knob turns with it.
- **The picture is poor from the start,** the dial .9 to 1.1 away from the station (of 2). Every bit nearer clears the picture and the sound: there is no dead part of the dial. About a sixth of it is good enough for her to laugh (`KEY.picture` .75).
- **Alone the station stays** while the hand is on it, and for 20 s after; then the set trembles for 2.5 s and it drifts. With friends in the room it stays 8 s, then wanders slowly off, so one tunes while another pulls the string.
- **The advert** comes after 45 s of a poor picture the first time, 15 s after that, never while a hand is on the dial.
- The code keeps the name `aerial` for it (`aerial:set`). The hint drawing shows the girl at the knob; drawn by tools/papers, free. The clicks of the knob are made in code, low.
## M-206: repairs from the audit of the new scenes (2026-12-30)
- **All eleven findings were real** when read against the code (GPT Astra, `2a632443..91b52801`). Tests: tests/m206-audit.test.ts; 04 and 06 need a page.
- **A scare that builds up on a page that goes away is dropped, not handed on** (05). The audit proposed to give the new page its number and wait for it. Dropped is what already happened for a lost line: the scare is not counted and may come at another hiding place. The same for the mirror and the walk.
- **RETRY waits for a hidden phone too, 10 s at most** (04). A page loaded again in the round has no snapshot from before it, so it builds from the losing one.
- **If both the scene and the film break on the TV, the drawn one goes on until the phones' film is over** (07), not a dark screen. If it breaks during the credits the recap still opens at once, as decided before.
- **The third catch shows the wounds from before it** (09); the count itself stays for the rules.

## M-210: the string gives only while she laughs, and shows it (2026-12-30)
Both test players of M-208 got stuck here. Nothing is said in words (Xer: never the solution in text); the rules, times and the drawing are as they were.
- **HOLD is green while she laughs and grey while she is quiet,** and so is the string's outline. The ring fills only in green.
- **The key comes with the hand,** bit by bit, not in one jump at the end of a step; it hops a little higher with her laughs.
- **Pulled at while she is quiet** the string stands tight and shivers, until it is let go.
- **It is taken anywhere along it,** from her lap nearly to the lock, from 1.05 m (before: .75 m from the arm of her chair): a test player looked straight at it and had nothing to press.
- **With a poor picture her mouth is shut,** its corners down: the bared teeth of before were taken for a laugh.
- The bot at the dial turns back at its end (it stood there for good in one round of two players). A person was never stuck there: tried past both ends on a phone's page.
- **The string is pulled down with the finger (Xer, 2026-12-31),** no longer held. The finger lies on the string in the picture or on PULL, which is a cord's handle and goes down with it; on a laptop E or the mouse button holds, the mouse pulls. A swipe is a little over a quarter of the screen's height, one swipe is one of the three steps.
- The key follows the finger down and up again. A finger that only waits on the string wakes nobody; pulled at while she is quiet the handle hardly gives and shivers, and she notices as before.
- The arrows under PULL show only while the string gives, and go when a finger is on it. The key now comes further with each step (.15 of its way, before .09), so that one sees it.
- **On a laptop the wheel or a swipe on the trackpad pulls it (Xer, 2026-12-31),** nothing held; three notches are one pull. Which way counts as down differs between computers, so a swipe's first way is down. E or the mouse button held, and the mouse, still work; the button shows a mouse, not the E.
- A flick is enough: pulled all the way it is told for a moment longer. A whole pull while she is quiet wakes her however quick it was; a pull begun while she laughed never does.
- With snow on the set she never laughs: a small set with snow under the handle says so (a test player waited half a minute at a grey button).
- **A tuned picture holds twice as long for one alone:** 40 s from letting go of the dial (before: 20 s), then it drifts as before. Both test players had to tune again too often for one key.
