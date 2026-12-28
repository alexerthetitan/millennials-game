# M-159, the new beginning of the win film (rough film, beats 1 to 4): round 3

- **Film:** `logs/m159/g12.mp4` (42 s, 1260 frames at 30/1, 1280x720, with sound). Every frame: `logs/m159/g12.mp4.check/sheet-*.jpg`.
- **Which page:** the game's own TV win scene (`host/win/scene.ts`), driven picture by picture by `logs/m159/win.sh`. Faces, materials and light may be judged here.
- **Code:** branch `card/m-159`, the last commit. Switched off in the game (`NEW_ENDING = false`, `shared/film.ts`). Not pushed, not joined.
- **Cuts (s):** 1.9 Sebi burns · 4.2 flight · 5.8 the friends in his room · 10, 13 party · 15.6 door creaks · 17.2 · 19.2 · 20.05 they turn · 21 Sebi in the front door · 23.6 he comes in · 25.3 the friends as he sees them · 26 his face · 28.6 the pull · **30.1 (was 30.9)** and 34.5 everybody dances · 38 to 42 the old morning, a stand-in.

## The points of round 2
1. **The burnt shirt.** Soot and holes are laid on by the place on the body at rest, from the front, the sides and above, blended by the way the cloth faces (`laid()` in `host/win/fire.ts`), no longer by the texture's coordinates. The cracks in the skin still use the skin's own texture.
2. **He becomes himself again (30.1 to 38).** Nobody stands between him and either camera. One new filmed take over both pictures (`Joins`, CMU 15_04, 131.2 to 139.2 s): he stands, looks at the others, turns and starts to dance, small and late. Smile with the lips nearly closed, the lids lower, his head up.
3. **The pull.** Alex's right hand closes (the game's own grip clip) on Sebi's left forearm. The picture ends at 30.1, before the fingers came out in front of the belly.
4. **The red thing** is a small ceramic figurine on Sebi's chest of drawers (`tools/rooms/sebi/build.py`, `dresser()`). The camera stands further in and it is out of the picture; the friends stand further back.
5. **Silence.** A low hiss and crackle from 0.1 to 6.3 (computed, `tools/ending/hiss.mjs`, nothing over 2 kHz), and his steps in the flight. 23.2 to 28 is meant to be quiet.
6. **His face at 26:** eyes on the floor first, brows of a sorry man, they come up after about a second, then the smile.
Also: the black strip in the flight is out of the picture; he runs 3.4 m/s with 3.3 steps a second (was 4.1 and 4).

## Please look at
- 33.0 to 33.9: his own hand passes in front of his mouth, in the film's dance.
- 31.0 to 32.1: the bucket hat leans towards Sebi and his arm goes into the jacket friend behind him (6.1 cm).
- 35 to 38: is the smile warm enough? A bigger one shows the teeth again.

## Where the motion comes from
CMU motion capture (free to use), list in `tools/moves/ending.mjs`: Burn 76_05, HeadHung 142_05, Pulled/Pull 19_05/18_05 (one pair), Chicken A/B 20_01/21_01 (one pair), Twist, Circle, Steps, Joins 15_04, Arms 14_17, Fists 80_43, Laugh 13_14. Walking on, idling, Scared and Sprint are the game's own clips.
By code on top: arms lifted out of trunks, heads and furniture (`host/win/clear.ts`), head at most 62 degrees from the chest, Alex's right arm drawn to Sebi's forearm in the pull (`grips()`), Sebi's head lifted in the dance, upper body only for some cheers, places and turning.

## Numbers
`moves.mjs` (at the end of `g12n.txt`): no F. Five w, feet that slide while planted: Sebi 15.3 cm at 31.83 (he turns on the spot; his feet are behind the table), Klax 15.0 at 28.47, Rada 11.8 at 28.10, Marica 8.5 at 15.30, Alex 5.8 at 34.47.
Fastest: Sebi's right upper arm 38 degrees a frame at 4.70, in the flight.
Body checker, five bodies against 82 solids (`g12n.txt`), everything over 5 cm:
- Sebi burning: right foot in the washing machine 7.2 (0 to 0.67), 6.4 (1.67), 10.4 with the shin 6.2 (3.90); left hand in his own body 5.1 (0).
- Marica's hand in Alex 6.8 (13.00, at the cut); Alex's hand in his own body 5.6 (15.9); Rada's arm in Marica 6.1 (31.77 to 32.10); Rada's thigh in the kitchen table 5.2 (29.27 to 29.93, behind the table).
- Sebi's forearms in his own shirt 5.0 to 6.3 (22.3, 28.6 to 30.1, 33.4 to 37.8).
- One frame: Klax's forearm jumps 5.2 cm at 13.47, Rada's hand 5.1 at 34.83 (max 5). Rada's chest turns to and fro 9.6 degrees at 33.63 (max 9).
- Upper arm rolled 115 to 123 degrees (max 110) in Twist; ankle 79 to 80 degrees (max 60) at 15.5 (Klax) and 37.3 (Rada); Marica's right upper arm behind his back 61.8 (max 60) at 34.6; Sebi's right elbow 40.6 the wrong way at 0.57 (max 40).
- Skin contact in the pull: Alex's right hand in Sebi's arm about 3 cm (29.27 to 29.93), the grip.
- False alarms: `wall39` is the open front door he goes through; `livingSofa` from 38 s is sitting on it.

## Sound (`tools/check/sound.mjs`)
Loudest -1 dB at 36.18 s. Two short high tones, both inside the song: 20.72 to 20.82 s (4.1 kHz, -28 dB), 28.04 to 28.10 s (2 kHz, -30 dB).

## Known, still there
- 21 to 23.5: the pale ragged patch of light on the purple wall left of the door.
- 38 to 42: the friends sit side by side and alike; the sleeping heap is step 5 of the card. Bandages (M-173) join after this round.

## Not looked at
- **Nobody with fresh eyes has seen g12; only I have**, in single pictures and contact sheets, not as a running film. I have not listened to the hiss, only measured it.
- No comparison beside real footage. Two players instead of four; the phones; speed on the real TV, with the smoke; the kitchen with the fallen fridge.
