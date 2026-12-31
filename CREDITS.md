# Credits and licences

Sources that must be named, or that limit what may be done with the game. They are not shown on the screen (Xer, 2026-12-24).

## The characters' motion
- Motion: "The 100STYLE Dataset" by Ian Mason, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed to fit our characters.
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. (Also Adiță getting up and walking after the credits, and the friend lying on the bed: take 113_08.)
- The banister (M-168b) uses the same free CMU motion data, retargeted and trimmed from the [BVH conversion](https://github.com/una-dinosauria/cmu-mocap). Takes 114_08, 114_09, 104_13, 74_05, 127_26, 90_16, 23_03, 90_18, 140_01, 77_16, 81_08, 111_03, 22_02, 22_03 and 79_72. The game contains derived clips only.
- The finale with the thermostat in hand (M-197): the same CMU motion data, takes 111_03, 22_01, 23_01, 33_01, 34_01, 34_02, 14_24, 13_27, 133_01, 81_10, 115_01, 18_06 and 69_73; derived clips only. The one held by the neck and struggling: tracked with MediaPipe Pose (Apache 2.0) from [Hand to Hand Combat in Three Parts](https://archive.org/details/HandToHandCombatInThreeParts), US Navy, 1942 (Public Domain Mark 1.0); only the directions of the limbs are kept, in tools/finale/takes.json, nothing of the picture. Sebi's hand through the door: the same way from Night of the Living Dead (George A. Romero, 1968, public domain in the USA, published without a copyright notice); directions of the hand only.
- Adiță waking up after the credits: made from Mixkit video 6250, for personal use only. **Replace it before the game is published.**
- Sebi's two dances to the saxophone: from footage by TvEuroFolk, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Changed to fit him.
- The sway of whoever plays the saxophone: made from Mixkit video 43779. **Check its licence before the game is published.**
- The saxophone's tunes (shared/audio/sfx/sax*.m4a): made from the carol "Măruț, mărgăritar" by Cipri Popescu, a commercial recording. **Private play only: license or replace it before the game is published.**

## The aria in the shower (shared/audio/sfx/showerAria.m4a, M-130)
- Melody: "Ah! mes amis" from Gaetano Donizetti's opera "La fille du régiment" (1840), public domain.
- Recording: "lowpitchTenor.wav" by carloso_ubuntu, https://freesound.org/s/329775/, CC0 1.0. Its public preview; cut, pitched and given a bathroom's echo.

## The film of the Santas (M-127, shared/santas/film)
- The dance: motion read from footage of Călușari, archive.org, "Video by TvEuroFolk", CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Changed to fit our characters.
- The killing and the eating: mocap.cs.cmu.edu, as above.
- The carol is a commercial recording and some of the sounds are library previews: for private play only. **Replace them before the game is published.**

## The Santas at the building's door and after their film (M-192, shared/santas)
- audio/carol_far.m4a and carol_near.m4a: phrases of the same carol, for private play only. **Replace them before the game is published.**
- sebi.glb (he kneels, looks up and rises): made from CMU take 23_03, as above. The bodies and the silhouettes are the film's own models.

## The scare's hit, hammer, ghosts' signal, glitter, rats and roaches (M-141)
- shared/audio/horror/hit.m4a, hit-now, hit-mirror, hit-lens and hit-catch, sfx/hammerSmash, hammerBlow, ghostPing, ratRun, ratPatter, and the hit in the lost game's film: library previews, for private play only. **License or replace them before the game is published.**
- sfx/glitter, faceRoach, skitter, bugRustle: made with Magnific.

## The song behind the red door (shared/audio/sfx/redSong.m4a, M-161)
- Melody: "Ah! mes amis" from Gaetano Donizetti's opera "La fille du régiment" (1840), public domain.
- Recording: "lowpitchTenor.wav" by carloso_ubuntu, https://freesound.org/s/329775/, CC0 1.0. The bathroom song of M-130, slowed to six tenths and dulled.

## The song of Proprietara's flat (M-171)
- shared/granny/audio/song-tv.m4a and song-phone.m4a: "TRAVEL IN TIME ♪ Dark Piano Song Royalty Free", a file Xer sent on 27 December 2026, made into a loop. Source, from Xer: https://www.youtube.com/watch?v=9b4rd8SF6Mk. Xer says it is free to use; its page could not be opened by us, so author and terms are not read yet. **Before the game is published: read them there, name the author, or replace it.**
- shared/granny/audio/chase.m4a, her chase: "Right Behind You" (faster version) by David Robson, https://www.fesliyanstudios.com/royalty-free-music/download/right-behind-you/2864, 26 seconds of it made into a loop. Terms (https://www.fesliyanstudios.com/policy, read on 27 December 2026): allowed in games; free while the game earns nothing, and they ask to be credited; **a donation buys the licence if it ever earns money.** YouTube may mark videos of the game; the uploader can dispute it. No livestreams on YouTube with it.

## Alex's fright at the washing machine (M-174)
- shared/players/alex-rat.json, marica-rat.json, rada-rat.json and klax-rat.json, host/win/cry.json, host/opening/afraid.json: the movement of a face, read as numbers from [The Last Man on Earth (1964)](https://archive.org/details/lastmanonearth-1964), Internet Archive, item `lastmanonearth-1964`, marked Public Domain by its uploader; the rights outside the US are not checked. No picture, sound or likeness of the actor is in the game. Tools and the exact seconds: [tools/faces/LICENSES.md](tools/faces/LICENSES.md).

## Water, ice and candle
- Baked textures and shader adaptations from [glsl-studies](https://github.com/gokayfem/glsl-studies), © 2026 Gökay Aydoğan, MIT. See [notices and additional credits](shared/fx/textures/NOTICES.md) and [licence](shared/fx/textures/LICENSE-glsl-studies.txt).

## Background, choice and heartbeat (M-179)
- shared/audio/music/calm1.m4a, calm2.m4a and shared/audio/horror/choice.m4a, made by tools/sound/calm.py from library previews in Xer's Soundspack (highrise-19th-floor-apartments-01, atmo-pads-hope-01, atmo-drone-cool-fear-01, ui-click-code-room-02): for private play only. **License or replace them before the game is published.** The chase music and the heartbeat are the ones the game already had.

## The heel in chase 12 (M-165)
- shared/audio/sfx/ankleKick.m4a (tools/sound/ankle.py, B: a hit, a sleeve and a short grunt): library previews, for private play only. **License or replace them before the game is published.**
