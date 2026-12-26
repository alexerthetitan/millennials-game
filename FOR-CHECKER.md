# M-129, the cockroaches on Klax: for the animation check

- **Film:** `logs/m129/out/gandacii-9.mp4` (11.6 s, 348 frames, 30 fps, with sound). Every frame: `logs/m129/out/gandacii-9/sheet-01..10.jpg`.
- **Beside real people (previous film; these strokes are unchanged):** `logs/m129/out/gandacii-7/side.jpg` (row 1 real shoulder brushing, row 2 ours; row 3 real arm brushing with a brush, row 4 ours).
- **Views:** TV 0 to 2.6, 3.8 to 6.2 and from 8.77 s; his own eyes 2.63 to 3.8; another player 6.2 to 8.77. The four cuts are the only jumps the film tool finds.
- **Code:** branch `card/m-129b` (from `card/m-129` f96d6bb). Not pushed, not joined.

## Round 2: your three points (logs/check/m-129b-1.md)
1. **Legs, 7.1 to 8.7 s:** he bends at hips and knees, both hands sweep from the upper thigh to the knee. The cockroach in plain view on the left thigh leaves as the hand reaches it (frames 220 to 226). Those at knee and shin that no hand reaches fall when he stamps: right foot 8.34 s, left 8.60 s. In the game the same: `STAMP` in `shared/vermin/scene.ts`.
2. **Left hand on right forearm, 6.2 to 6.95 s:** the arms ran parallel and overlapped in the picture; now the right forearm hangs forward and down and the left hand crosses it, sleeve to wrist. Deepest hand skin in the arm, every frame 6.1 to 7.1 s: Klax 0.1, Alex 0.4, Rada 0.5, Marica 0.5 cm (`node/sink.ts`, vertex to nearest vertex). Between the two strokes the hand still lifts, about 5 cm, to go back up.
3. **Ending, 10.1 to 11.6 s:** no more shudder in the air; from the shoulder the hands go straight down into the look, and sink while he looks from one to the other. The face goes from panic to worried over about a second.

**Two pictures you asked for** (our grey renderer, not the game): `logs/m129/out/spots.jpg`. Top, Alex's right hand at 0.07 s from three sides: a closed fist. Bottom, Marica's left hand at 5.8 s: the whole hand lies outside the jacket, nothing of it is hidden.

One difference between film and code: after filming, the eyes' own turns got their quick rate back during the calming (they were slowed with the face). Not filmed again.

## The old faults
| Old clip | Now |
|---|---|
| look into an empty shirt | the camera sees arm, sleeve and floor |
| brushing the air beside the legs | palms are solved onto the cloth of each body, both thighs |
| stiff claw | fingers close onto what they touch, loose while they travel |
| calm face | new mood `panic`, then `worried` once they are off |
| planted feet | filmed small steps (CMU 15_05), a step back (76_11) |
| head far to the shoulder | he leans it away from the shoulder, as the real man does |
| hands rub without touching | replaced: shoulder once more, then a look at his hands |

## Where the motion comes from
- Feet: CMU motion capture 15_05 and 76_11 (free to use). Start: the game's own Interact clip.
- Strokes: worked out by us on each body's skin, NOT captured. Rhythm, fingers and head follow free Pexels videos 8377756, 7663684, 8371167 and 8458660, watched only; nothing of them is in the game.

## Numbers (body.ts of M-135, skin every 3rd frame, all four bodies)
- **Klax (in the film):** no hard fault. Soft: right upper arm across the chest 33° (max 30) while he brushes the other shoulder.
- **Alex:** HARD, finger twisted, right hand 0 to 1.4 s, 39° (max 35). It comes from the approved Interact/HandsRelaxed clips, before the brushing.
- **Marica:** HARD, left hand in her own body 5.4 to 5.8 s, 5.7 cm (max 3.5), 2 frames. In the picture the hand is outside the jacket. Soft: both feet 4.5 cm over the floor in one frame, 8.30 s, between the bend and the stamp.
- **Rada:** no hard fault. Soft: right upper arm across the chest 35°.

## Fresh eyes
Two Opus reviewers who knew nothing saw films 5 and 6. Their PLAIN findings, all changed since:
1. both shoes turned on the spot (up to 124° in a third of a second): other filmed steps, and a standing shoe is held in place;
2. the hand seemed to go to his mouth: the stroke starts lower, on the sleeve (hand at least 18 cm from the mouth at the 12 moments measured);
3. from the front he looked angry: head up, brows raised;
and a SMALL one, the forearms passing through each other at 7.1 s: the left arm now leaves first.

**Nobody with fresh eyes has seen this last film (gandacii-9); only I have.** That is what I ask of you.

## Weak spots I know of
- 1.3 to 1.8 s: the near shoe still turns a little as he starts back.
- 10.5 to 11 s: the bare elbow behind the sleeve looks square (the locked model).
- 19 of 35 cockroaches leave under a hand; the lower ones on the legs fall at a stamp, the rest by themselves.
- Your smaller points are not worked on (chest hands, the start, the one at his mouth, the one off his hair, own view).
- Cockroaches in the air close to the camera look large and black.

## Not looked at
- Alex, Rada and Marica in the browser with this motion: numbers and grey pictures of 6.2 to 8.75 s only.
- The real game pages (phone and TV): this is the trial page.
- The packed `shared/players/moves/*.glb` still hold the old clips. The M-129 session packs them from `logs/m129/motion/<who>-Brush.baked.json` and `-BrushEnd.baked.json` in this worktree.

## Before joining
- `npm run check`: 1214 pass, 1 fails: M-067, the size of the packed .glb (622 to 638 KB, limit 550), already so at f96d6bb.
- M-137 (trousers) is only patched into the trial copy `logs/m129/shot`: joining `card/m-137` conflicted in client/play.ts and docs because it brings main along. It has to come in when M-129 joins main. Klax's hem looks clean with it, in his own view and from outside.

## Round 3 (film gandacii-12, 12.6 s, 378 pictures at 30/1, none repeated)
**Which page:** the TRIAL page (`logs/m129/film.ts`), not the game's host or player page. It shows the movement only; do not judge faces, materials or light by it. The game's pages cannot show this movement yet: `shared/players/moves/*.glb` still hold the clips from before (f96d6bb). First M-129 packs the `.baked.json` files, then the whole scene is filmed on the real host page (TV) and player page (phone).
- **Tail, 11.1 to 12.6 s:** the return to standing takes .45 s, in the game too (`pose()` in `shared/vermin/scene.ts`), then a second of standing. Head at most 61 degrees/s during the return and 85 after it. In the game the standing clip (Idle01) goes on from wherever it happens to be, so what follows the return differs each time; that clip has quick head turns of its own elsewhere (up to about 380 degrees/s), which are not part of this work.
- **Shoulder, 9.1 to 10.2 s:** a roach on the left sleeve, taken at 9.83 s with the palm 6 cm from it; the last camera stands further to his left. The roach is in the game too; there it goes when the palm is within 8 cm, or by itself .75 s after the end.
- Unchanged: Alex's finger 39 degrees, Marica's 5.7 cm (both judged fine in round 2).

## Round 4: the REAL pages (film `logs/m129/out/13 Gandacii in joc.mp4`, 40.5 s, 1215 pictures at 30/1, none repeated)
**Which page:** the game's own host page (TV) and two real player pages (phones), joined to a real room, with the clips packed at 1c5efe8. Not the trial page. Judge movement, faces and light here. The same 13.5 s are shown three times:
- **0 to 13.5 s, the phone of a friend (Alex) at the table:** the only page that shows Klax near: movement, face, hands, light. Pictures: `logs/m129/page/out/b/s-near.jpg`, `s-run.jpg`.
- **13.5 to 27 s, Klax's own phone:** he opens the drawer and brushes with the BRUSH button. By design a player never sees their own body (docs/DECISIONS.md, M-129), so there are cockroaches over the picture, the button and the bar, but no hands. The figure in purple is Alex.
- **27 to 40.5 s, the TV:** the usual wall of cameras; Klax is small in "Bucătărie", for the first two seconds partly behind the lamp.

**How it was filmed:** the pages' clock is stepped by hand, 1/30 s a picture; the server ticks 20 times a second as always. OPEN and all 19 taps on BRUSH are touches on the page. Set by hand: where Klax and Alex stand, and Sebi kept still in his room (out of the picture).
**Sound:** laid under the film afterwards, at the pictures where each page played it. Drawer and thud are the game's files; rustle and brushing are remade after the game's recipe, and the levels are mine. Not a recording; Klax's spoken line on the TV (subtitle) is missing.

**Found and repaired by this film:** body and cockroaches were posed by the server's whole tick, so every third picture at 30 a second stood still. They now have a clock that runs on between ticks (`flowing` in shared/vermin.ts). Also: the "Atinge USE" hint no longer shows while brushing.

**Not looked at:** Alex, Rada and Marica brushing on the real pages; a real phone. The rat's run and the washing machine film still go by the whole tick (the same stutter), not touched here.

## Round 5: the REAL pages (film `logs/m129/out/14 Gandacii pe tot televizorul.mp4`, 53.6 s, 1608 pictures at 30/1, none repeated)
**Which page:** the game's own host page (TV, held at high quality) and two real player pages. Filmed as in round 4; sound laid under it the same way.
- **0 to 11.6 s, a friend's phone (Alex at the table):** Klax, from 1.9 s of the scene to the end.
- **11.6 to 25.1 s, Klax's own phone:** the whole scene.
- **25.1 to 38.6 s, the TV:** new: the brushing fills the whole TV and the nine cameras are back when it ends. Its light: card/m-115a 6b34f6b and 00c781f (picked, without 7e9dc31, which changes the packed clips).
- **38.6 to 43.6 Alex, 43.6 to 48.6 Rada, 48.6 to 53.6 s Marica** brushing, 5 s each, a friend's phone.

**Your two points (logs/check/m-129b-4.md):**
1. Arm through the chair: he now steps back to the free floor between the chair and the fridge, his body turned towards the drawer. The place is worked out from wherever he stands at the drawer (`backWay`, server/vermin.ts); a test goes over all those places and keeps him over .4 m from both stools and the table. This drawer is the only place where the moment can start.
2. Last roach on his own phone: it flies off at the last BRUSH and is out of the picture 3 pictures later. About every third tap throws one off too; none walks on once the bar is full.

**Weak spots I know of:**
- From the right end of the drawer the step back is up to about 1 m instead of .49 with the same step clip, so the feet slide. In this film he starts at the drawer's middle and goes about .75 m.
- Measured on the skin of all four: while stepping back, a leg can come 4 to 10 cm into the edge of the chair's seat when he starts right of the drawer's middle; standing there afterwards 0 to 3 cm.
- The chair's back stands before his left leg on the TV.
- Not redone: fear drops to calm quickly near the end; roaches in flight are dark specks on the phones (on the TV they are now red-brown).

**Not looked at:** the TV shot with Alex, Rada and Marica; a start from the very ends of the drawer on the real pages (only measured and tested); Sebi walking before that lens; a real phone.

After round 5 (no new round asked): the movement from the drawer's middle is unchanged. A start from its right end now takes two steps back. Things in the drawer are there from its first moment; tall ones grow as they come out from under the worktop. The dark hall in Rada's part is the game: Sebi switches the hall light off after his mirror (server/routines.ts).
