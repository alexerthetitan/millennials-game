# M-129, the cockroaches on Klax: for the animation check

- **Film:** `logs/m129/out/gandacii-7.mp4` (11.6 s, 348 frames, 30 fps, with sound). Every frame: `logs/m129/out/gandacii-7/sheet-01..10.jpg`.
- **Beside real people:** `logs/m129/out/gandacii-7/side.jpg` (row 1 real shoulder brushing, row 2 ours; row 3 real arm brushing with a brush, row 4 ours).
- **Views:** TV 0 to 2.6, 3.8 to 6.2 and from 8.77 s; his own eyes 2.63 to 3.8; another player 6.2 to 8.77. The four cuts are the only jumps the film tool finds.
- **Code:** branch `card/m-129b` (from `card/m-129` f96d6bb). Not pushed, not joined.

## The old faults
| Old clip | Now |
|---|---|
| look into an empty shirt | the camera sees arm, sleeve and floor |
| brushing the air beside the legs | palms are solved onto the cloth of each body, both thighs |
| stiff claw | fingers close onto what they touch, loose while they travel |
| calm face | new mood `panic`, then `worried` once they are off |
| planted feet | filmed small steps (CMU 15_05), a step back (76_11) |
| head far to the shoulder | he leans it away from the shoulder, as the real man does |
| hands rub without touching | replaced: shoulder once more, a shudder, a look at his hands |

## Where the motion comes from
- Feet: CMU motion capture 15_05 and 76_11 (free to use). Start: the game's own Interact clip.
- Strokes: worked out by us on each body's skin, NOT captured. Rhythm, fingers and head follow free Pexels videos 8377756, 7663684, 8371167 and 8458660, watched only; nothing of them is in the game.

## Numbers (body.ts of M-135, skin every 3rd frame, all four bodies)
- **Klax (in the film):** no hard fault. Soft: right upper arm across the chest 33° (max 30) while he brushes the other shoulder; left wrist 72° (max 70), 2 frames.
- **Alex:** HARD, finger twisted, right hand 0 to 1.4 s, 39° (max 35). It comes from the approved Interact/HandsRelaxed clips, before the brushing.
- **Marica:** HARD, left hand in her own body 5.4 to 5.8 s, 5.7 cm (max 3.5), 2 frames. I think it is the loose flap of her open jacket: an earlier version (5.9 cm) looked fine from outside in close-ups. This version was not looked at again.
- **Rada:** no hard fault. Soft: right upper arm across the chest 35°.

## Fresh eyes
Two Opus reviewers who knew nothing saw the two films before this one. Their PLAIN findings, all changed since:
1. both shoes turned on the spot (up to 124° in a third of a second): other filmed steps, and a standing shoe is held in place;
2. the hand seemed to go to his mouth: the stroke starts lower, on the sleeve (hand at least 18 cm from the mouth at the 12 moments measured);
3. from the front he looked angry: head up, brows raised;
and a SMALL one, the forearms passing through each other at 7.1 s: the left arm now leaves first.

**Nobody with fresh eyes has seen this last film (gandacii-7); only I have.** That is what I ask of you.

## Weak spots I know of
- 1.3 to 1.8 s: the near shoe still turns a little as he starts back.
- 10.5 to 11 s: the bare elbow behind the sleeve looks square (the locked model).
- 18 of 35 cockroaches leave under a hand; the rest fall by themselves.
- Cockroaches in the air close to the camera look large and black.

## Not looked at
- Alex, Rada and Marica in the browser with this motion: numbers only.
- The real game pages (phone and TV): this is the trial page.
- The packed `shared/players/moves/*.glb` still hold the old clips. The M-129 session packs them from `logs/m129/motion/<who>-Brush.baked.json` and `-BrushEnd.baked.json` in this worktree.

## Before joining
- `npm run check`: 1214 pass, 1 fails: M-067, the size of the packed .glb (622 to 638 KB, limit 550), already so at f96d6bb.
- M-137 (trousers) is only patched into the trial copy `logs/m129/shot`: joining `card/m-137` conflicted in client/play.ts and docs because it brings main along. It has to come in when M-129 joins main. Klax's hem looks clean with it, in his own view and from outside.
