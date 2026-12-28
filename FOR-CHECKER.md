# M-159, the new beginning of the win film (rough film, beats 1 to 4): round 2

- **Film:** `logs/m159/g10.mp4` (42 s, 1260 frames at 30/1, 1280x720, with sound). Every frame: `logs/m159/g10.mp4.check/sheet-*.jpg`.
- **Which page:** the game's own TV win scene (`host/win/scene.ts`), driven picture by picture by `logs/m159/win.sh`. Faces, materials and light may be judged here.
- **Code:** branch `card/m-159`, the last commit. Switched off in the game (`NEW_ENDING = false`, `shared/film.ts`). Not pushed, not joined.
- **Cuts (s):** 0, 1.9 Sebi burns · 4.2 flight · 5.8 the friends in his room · 10, 13 party · 15.6 door creaks · 17.2 · 19.2 · 20.05 they turn · 21 Sebi in the front door · 23.6 he comes in · **25.3 the friends as he sees them (new)** · 26 his face · 28.6 pulled into the dance · 30.9 cake · 34.5 · 38 morning (to 42).

## The five points of round 1
1. He burns: from the moment the light is on, glowing cracks in blackened skin, holes that smoulder in the shirt, smoke, soot and embers; the smoke stays behind him in the hall (0 to 5.8).
2. Cheer (5.8 to 10): three new takes, a different part for each. The old one is gone.
3. The pull (28.6 to 30.9): a filmed pair. Alex takes his arm, turns, walks, and Sebi's feet follow.
4. The bucket hat (10.0, 30.9): his clip starts later, he is dancing when the picture comes.
5. A picture of the friends (25.3 to 26) between bloody and clean Sebi.
Also: the front door flies open as he reaches it and stays open. No laser dot on his face at 26 to 28.6.

## New: the acted face (26 to 28.6; please look at face and neck enlarged)
Head, eyes and lids are the acted track of M-163. Changed by me: the brows a little up (they looked angry on this face), the track's mouth shapes at a quarter, and the smile from about 28 s is the face's own shape, because the track's hardly showed. Back to his plain face softly in the pull.

## Where the motion comes from
CMU motion capture (free to use), list in `tools/moves/ending.mjs`: Burn 76_05, HeadHung 142_05, Pulled/Pull 19_05/18_05 (one pair), Chicken A/B 20_01/21_01 (one pair), Twist, Circle, Steps 15_04, Arms 14_17, Fists 80_43, Laugh 13_14. Walking on, idling, Scared: clips the game already had.
By code on top: arms lifted out of trunks, heads and furniture (`host/win/clear.ts`), head at most 62 degrees from the chest, upper body only for some cheers, places and turning.

## Numbers
`moves.mjs` (g10.moves): one F, a false alarm by my reading: Rada's left upper arm "stands and steps" at 20.10 s. The two steps are at 15.63 and 20.10, each just behind a cut, where the frame at the cut counts as standing. Ten w, feet that slide while planted: 4.2 to 8.5 cm in the first half; Klax 15.0 (28.47), Sebi 12.4 (34.07), Rada 11.9 (28.10), Marica 8.4 (27.43), Alex 5.2 (28.57). Those between 26 and 28.6 s are out of the picture.
Sebi's flight: 4.1 m/s.
Body checker, five bodies against 82 solids (`g10n.txt`), everything over 5 cm:
- Sebi burning: right foot in the washing machine 7.2 (0 to 0.67), 6.4 (1.67), 10.4 with the shin 6.2 (3.90); left hand in his own body 5.1 (0).
- Marica's hand in Alex 6.8 (13.00, one frame at the cut); Alex's hand in his own body 5.6 (15.9).
- The pull: Alex's right hand in Sebi's arm 5.0 (29.27 to 29.93, the grip); Rada's thigh in the kitchen table up to 8.6 (29.27 to 30.60, behind the table); Sebi's hanging forearms in his shirt 5.1 to 5.5.
- Klax in the fridge, behind the others: trunk 9.7, thigh 7.8, shin 6.1 (36.17 to 37.83).
- One frame: Klax's forearm jumps 5.2 cm at 13.47 (max 5). Heads that shake 3.1 to 4.1 (max 3): Klax 14.00, Rada 30.0 to 30.5 and 35.5.
- Upper arm rolled 115 to 123 degrees (max 110) in Circle, friends. Sebi's right elbow 40.6 degrees the wrong way at 0.57 (max 40).
- False alarms: `wall39` is the open front door he goes through; `livingSofa` from 38 s is sitting on it.

## Sound (`tools/check/sound.mjs`)
Loudest -1 dB at 36.18 s. Two short high tones, both inside the song: 20.72 to 20.82 s (4.1 kHz, -28 dB), 28.04 to 28.10 s (2 kHz, -30 dB).

## Known, still there
- 34.5 to 38: the bucket-hat friend's head is cut at the top and he covers part of Sebi.
- 21 to 23.5: the pale ragged patch of light on the purple wall left of the door.
- 38 to 42: the friends sit side by side and alike; the sleeping heap is step 5 of the card. Bandages (M-173) join after this round.

## Not looked at
- **Nobody with fresh eyes has seen g10; only I have**, in single pictures and contact sheets, not as a running film.
- No comparison beside real footage. Two players instead of four; the phones; speed on the real TV, with the smoke.
