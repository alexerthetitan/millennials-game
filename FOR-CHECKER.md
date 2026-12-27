**NOT READY TO HAND IN: film and numbers below are of g4, before the last repairs. Film g5 first.**

# M-159, the new beginning of the win film (rough film, beats 1 to 4): for the animation check

- **Film:** `logs/m159/g4.mp4` (42 s, 1260 frames at 30/1, 1280x720, with sound). Every frame: `logs/m159/g4.mp4.check/sheet-*.jpg`.
- **Which page:** the game's own TV win scene (`host/win/scene.ts`), driven picture by picture by `logs/m159/win.sh`. Faces, materials and light may be judged here.
- **Code:** branch `card/m-159`, 91a41952. Switched off in the game (`NEW_ENDING = false`, `shared/film.ts`). Not pushed, not joined.
- **Cuts (s):** 0, 1.9 Sebi burns · 4.2 flight · 5.8 the friends in his room · 10, 13 party · 15.6 door creaks · 17.2 · 19.2 · 20.05 they turn · 21 Sebi in the front door · 23.6 he comes in · 26 his face · 27.4 pulled into the dance · 30.9 cake · 34.5 · 38 morning (to 42).

## Where the motion comes from
CMU motion capture (free to use), list in `tools/moves/ending.mjs`: Burn 76_05, HeadHung 142_05, Pulled/Pull 23_05/22_05 (one pair), Chicken A/B 20_01/21_01 (one pair), Twist, Circle, Steps 15_04, Cheer 79_69. Walking on, idling, Scared: clips the game already had.
By code on top: arms lifted out of trunks and heads (`host/win/clear.ts`), head at most 62 degrees from the chest, upper body only for Cheer, places and turning. Not posed by hand.

## Numbers
Body checker (`body.ts`), all five bodies, against 82 solids (furniture and walls): `logs/m159/g4n.txt`. `moves.mjs`: no F for anybody, five w (feet sliding, 5 to 10.6 cm; the list is at the end of g4n.txt).
Overlaps over 5 cm that are left:
- Sebi burning: right foot in the washing machine 10.4 (3.90 s), right hand in a wall 6.8 (3.23), in a wall 7.3 (4.20, fleeing).
- Alex: left hand in his own body 5.6 (8.47 to 9.80), forearm in the wall 5.2 (10.00).
- 13.00: Marica's hand in Alex 6.8, Klax's hand in the fridge 5.4. 20.40: Rada's hand in the counter 6.8. 29.40: Marica's hand in the counter 10.0.
- Sebi's hanging forearms in his own shirt 5.3 to 6.1 (27.4 to 30.7, max 5).
- Klax in the fridge: trunk 9.7, thigh 7.8, shin 6.1 (36.17 to 37.83); forearm in the wall 5.2.
Upper arm rolled 112 to 122 degrees (max 110) in Cheer and Circle, friends, 17 stretches; Marica's right arm behind the back 61.8 (max 60) at 34.57.
False alarms: `wall39` at 5.2 and 21 to 22.7 s is the open front door he walks through; `livingSofa` from 38 s is sitting on it.

## Sound (`tools/check/sound.mjs`)
Loudest -1 dB at 36.18 s. Two short high tones, both inside the song: 20.72 to 20.82 s (4.1 kHz, -28 dB), 28.04 to 28.10 s (2 kHz, -30 dB).

## Fresh eyes (Opus, saw only g4)
PLAIN findings, repaired AFTER g4 and so far seen only in 18 single pictures (`logs/m159/h1/`), not filmed or measured: his leg through the half open front door (21.0); hands through walls (2.1, 3.2); a stiff side kick (1.1); the deep bend in the pull (27.4).
PLAIN, still there: blood gone at the 26.0 cut (wanted by the card); lumpy shoulders in Cheer (8.4 to 9.3); arms out flat (8.0); hands hovering at chest height in the chicken dance; Klax in front of Sebi at the cake (32 to 38); Marica hidden behind Klax (14 to 19); the four alike on the sofa (step 5).

## Not finished on purpose
- 38 to 42 s: the friends sit side by side; the sleeping heap is step 5 of the card.
- 26 to 27.4 s: Sebi's face is the plain one; the acted face (M-163) comes in the next round, the shot gets longer then.

## Not looked at
- No comparison beside real footage: the pull at 27.4 s is where hands should touch him.
- Two players instead of four; the phones; speed on the real TV.
