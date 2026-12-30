# Millennials: The Game

Local multiplayer browser party game. The laptop or TV shows Sebi's security cameras. One to four phones (or other laptops) join as players.

**Hosting an evening?** Read [docs/HOW-TO-PLAY-TEST.md](docs/HOW-TO-PLAY-TEST.md), it is one page.

**Warning:** the game has flashing lights, sudden sounds and horror scenes.

## Setup

Install Node.js **22.18 or newer**, then run from this folder.

```sh
npm install
npm run dev
```

The first install needs an internet connection to download dependencies. Keep the development command running during play. The development server is for a trusted LAN only.

If the printed address uses the wrong network interface, set the laptop's Wi-Fi address explicitly before starting. Replace the example address with your own.

```sh
LAN_IP=192.168.1.42 npm run dev
```

## Join a game

1. Connect the laptop and phones to the same trusted Wi-Fi network.
2. Open the printed host URL on the laptop (port **5173**).
3. Scan the host's QR code with each phone, or open the printed phone URL (port **5174**) and enter the printed **four-letter room code**.
4. Pick a character on one to four phones. Phones wait for the TV to start the round.
5. On the TV press **Start**. Everyone sees the how-to pages while the flat loads; the round begins when every player has pressed **READY** on their phone.

Before that, the TV shows a flashing-light warning (once per server start), then the mode screen: pick **Dă Căldura!**. The TV works with clicks, or with the arrow keys and Enter; Esc goes back.

**Fără paraziți și lumini care pâlpâie** (TV lobby) replaces the one-second full-screen static at 16 °C with a fade to black, and flickering room lights with a steady dim light, on the TV and on every phone. This computer remembers it. The clips on the TVs in the flat keep their quick cuts.

The jumpscares are always on: the lobby has no switch for them.

**Dificultate** (TV lobby) is how long a round lasts and how Sebi is before 16 °C: Ușor 25 minutes (default; he comes for somebody at most 3 times in 10 minutes, never in the first 2:30), Mediu 20 (at most 5), Greu 15 (at most 8). Everything else it changes is in `LEVELS` (shared/constants.ts); from 16 °C on all three are the same. The stairwell adds its 5 minutes to any of them, and the third star's limit follows.

Use the laptop's LAN address on phones, not `localhost`. The Socket.io server uses port **3000**. All three ports must be reachable on the local network.

Refreshing a player's existing tab resumes that player and their character. Keep the same tab for reconnection. Restarting the server resets the room and players. Use the newly printed room code.

## The round

Heat Sebi's apartment to **23 °C** and keep it there for **15 seconds**. You have **15 minutes**, plus 5 once the stairwell opens. The round is lost when the time runs out or when everyone is a ghost.

- **Radiators.** Hold USE for 2.5 s on a radiator to open its valve. The more are open, the faster it warms up. The thermostat must be on, on its wall and free of tape. An open window costs heat. The pace depends on how many players start (90, 125, 140 or 160 s per degree per open radiator, for 1, 2, 3 or 4 players).
- **Sebi closes them.** He also switches the thermostat off, moves it to another room and tapes it (hold USE 6 s, or use the scissors). His watch alerts him at 5, 10, 13, 16, 19, 22 and 23 °C.
- **Signs, then a hunt.** When the lights flicker (or go dim, with the switch on), hide under a bed or in a wardrobe (USE). If he checks your spot, keep your finger still on the breath circle. Running makes noise from 10 °C on.
- **Lectures.** Caught before 16 °C, you are taken by the ear to the kitchen: guess what Sebi would say about three of his takes. The others vote on the answer. The takes are in `shared/data/sebi-questions.ts`.
- **"Cine a fost?"** When he finds a radiator open, everybody votes on who did it.
- **Items.** Open drawers and cupboards, take items (5 slots), use them with USE or drop them. Some are lures. Four builds take their parts in order: a barricade on any door, from the hall (plank, nails, hammer; it holds Sebi out for 45 s, or in for 30 s), the bled living-room radiator (wrench, bucket, cloth), the jammed thermostat (coin, gum, tape; 30 s from the moment Sebi tries it), the trap under the living-room window (stockings, oil). USE with an item that does not fit says so on your phone: "nu, nu", or what is still missing.
- **A slap for a friend.** Stand next to one with nothing else to use and nothing picked: the button says SLAP. Face or back of the head, once in 20 seconds, below 16 °C. It changes nothing in the round.
- **Sebi's slap.** Below 16 °C a catch starts with his hand on the back of your head (0.8 s), then the ear or the sweater as ever.
- **The plush animals of floor 1.** Four toys on the living room sofa. Once somebody has been in Sebi's room they follow you, but only while nobody looks, and closer each time. They do nothing else.
- **Finds of the floors.** Two on each of floors 1 to 3, in its cupboards, each used once, there or at home: glitter and a unicorn cake, the Proprietara's jam and her rolling pin (USE says HIT while Sebi has you by the ear), cockroach spray and a bicycle chain (any shut door, 15 s).
- **Sebi's notebook.** Two torn pages a round lie in the furniture. TAKE one and it opens on your phone only, so read it aloud; one tap closes it. There are six, the room remembers them over **Joacă din nou**, and from the recap on everybody can read the found ones in the "?" menu.

**Acts.** Act 1 is a sitcom. From **10 °C** (act 2) Sebi gets suspicious. At **16 °C** the power goes and act 3, the horror act, begins:

1. Sebi takes the thermostat behind the **red door**. One player at a time goes in, finds three differences to break the ice and carries it out. Five objects out of ten are wrong, and another five every round.
2. Outside the red door Sebi takes the thermostat out of your hands and runs. The front door opens: **the stairwell**. Three floors with other people's flats. Look for the thermostat on each of them; every flat has something of its own going on, and one place in it where nobody could look before. The way up opens once that place was searched and every living player is on the landing. Sebi searches these floors: you hear him on the stairs for 10 seconds, then he looks into two or three rooms and a hiding place or two, and goes again. Hide, or stay out of his way; you have at least a minute until the next visit.
3. On the last landing the door of 23 stays shut: something is knocking in the lift. Press USE on it (after 40 seconds it opens by itself); the clock stands still meanwhile. Then the door opens, you go in, and it slams behind you. The flat looks like home, but not everything in it belongs there. Press USE on whatever is wrong until the door opens again, take the thermostat off Sebi's wall and go **down**.
4. On the ground floor you are home. Hang the thermostat on Sebi's wall: the finale begins.

From 16 °C on nothing cools the flat. Every finished floor (1, 2, 3 and 23) gives one degree at once, so it is 20 °C when the thermostat hangs again.

From 16 °C there are no lectures. Whoever Sebi catches is locked in **Baia 2**. Hold USE on the door to force it (8 s, what is done stays done), or have a friend do it from the hall (3 s). He hears the banging when he is near, and after 45 seconds he comes back in. Once out you are not free yet: get away from him. Caught again before that, or for the third time, or still inside when he returns, you are a **ghost** for the rest of the round. Ghosts watch the cameras, knock on radiators to lure Sebi, point out a difference in the red room, and have one way to help on each floor of the climb. If you started the round alone, you have 60 seconds in there and one second chance: he locks you in once more.

**Stars:** one for winning, a second if nobody became a ghost, and a third on top of that for a fast round (16 minutes with the stairwell) or for passing every lecture and getting out of every capture. A recap with stills follows; then **Joacă din nou**, **Alege nivelul** or **Înapoi în lobby**. **Niveluri** on the TV pauses a running round and can end it.

The numbers are in `shared/constants.ts`. Design choices are in `docs/DECISIONS.md`.

## Controls

Joining, choosing a character and waiting support portrait orientation. During play, hold the phone in landscape for an edge-to-edge view at the actual screen aspect ratio. A rotation prompt covers play in portrait. Entering play attempts fullscreen and landscape orientation lock where supported. Fullscreen remains optional.

Move with the left joystick on a phone, or use WASD or the arrow keys on a keyboard. Drag on the right side of the view to look around.

Face something usable: the nearest one in front of you gets a thin pulsing outline. The button says what it does (USE, OPEN, TAKE, HOLD, HIDE, TURN ON, DROP…). Tap it, or hold it where it says so. Push the joystick all the way to run. The bag is at the bottom: tap a slot to pick an item. **?** (top left) opens the help and "leave the room".

On a laptop: WASD, Shift to run, mouse to look, E for USE, 1-5 and G for the bag, Space to hold your breath, Esc for the menu. The TV's own browser cannot join as a player.

## Host view

The host shows eight security cameras around a central panel with the time, the temperature and what Sebi is up to. The faces at the bottom left of a camera picture say who is in that room (with a closed eye: hidden), in the colours of the strip along its top. From 16 °C the bottom middle feed is the red room's, and during the stairwell the landing's. Add `?debug` to the host URL to show NPC debug information. Use `?fps=1` on either display for frame rate, round-trip latency and time since the last snapshot. On a phone it also counts "Atingeri pierdute": touches whose end the browser never reported and the touch check had to catch.

## The apartment (M-019)

Sebi's apartment is modelled 1:1 from the plan and the photos in Blender and loads in the background while the simple blockout stays playable (a thin bar shows the download; if the files are missing the blockout stays). Light comes from baked lightmaps, two per room (light on / off), swapped by the light switches on the TV and the phones alike.

- TV: full materials, reflections, tone mapping. Quality presets `high` (ambient occlusion + bloom), `medium`, `low` are picked automatically from the frame rate (steps down under 45 fps); force one with `?quality=high|medium|low` on the host URL. Acts 1 and 2 are matched to Cycles pictures of the same flat (`tools/blender/reference.py`); `?look=old` on the TV's or a phone's address shows the look from before that. Act 3's blood and dirt are placed in `shared/decor/horror.ts` and matched to `tools/blender/horror_reference.py`; the gore set and Sebi's blood come from `gore_set.py` and `sebi_blood.py` there. `?blood=red` on the TV's address keeps blood red on the grey cameras.
- Phones: base colour + lightmaps, a lighter mesh and smaller textures, no post-processing. Download: phone about 43 MB, TV about 123 MB with everything up to the win cutscene (part of it is fetched during the first round; cached afterwards).
- Rebuild after changing a room: `tools/rooms/README.md` (one Blender script per room), then bake and pack:
  `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/bake.py -- --samples 512` (about 25 min on an M3 Max) and `node tools/gltf/pack.mjs`. Moving furniture means a re-bake.

## Dropping out

In the lobby and the level select a phone that drops out keeps its character for 60 seconds; the TV shows a countdown, then the character is free again. The loading screen waits at most 45 seconds for it; then the round starts without it, and the phone comes back into the round as the same character. During a round and on its result screen there is no limit: reopen the page or the Home Screen app and the phone rejoins with the same character and position. What it carried falls to the floor, so the others can pick it up. The TV page can be refreshed too. **The server cannot:** if it stops, the round is lost.

## Pausing

Esc or "Niveluri" on the TV page pauses the round: everything stands still on the TV and the phones, sound included. "Continuă" goes on where it stopped, "Termină runda" ends the round and opens the level select.

## Winning

The TV plays a 27-second cutscene in Sebi's living room with the players who won, then the credits (about 27 seconds), then the recap. While the credits roll everybody leaves the room; then comes a scene after the credits (28 seconds) with Adiță and a jumpscare. Enter or a click skips to the credits, a second one to that scene, a third one to the recap. If its files are missing, the credits end in the recap. The cutscene's models load while you play; if they are not ready, or the 3D fails, the TV plays the same cutscene as a video, and without the video the old drawn celebration. Phones display confetti while waiting for the TV. A timeout goes directly to the result menu.

## Checks

```sh
npm run check
npm run build
```

Run checks before committing. The build command generates the production bundles. Use `npm run dev` for local playtesting.

To see one jumpscare without waiting for it, start with its name: `SCARE=mirror/behind npm run dev`. It then comes in act 3 whenever its moment is there. Names: `mirror/behind|doorway|second|nobody`, `caught/grab|walk|ghost|silent`, `hiding/face|eye|hand|back`, `tv/tile|full|cut|normal|frozen|door`, and `shade/` with a spot from `shared/level/shades.ts` (`shade/hall-east`). `tools/scares/sounds.sh` makes their sounds from sounds of the repo.

## Troubleshooting

- **Phone cannot connect.** Confirm the same Wi-Fi and printed LAN address. Allow Node.js through the laptop firewall. Guest Wi-Fi or access-point isolation can prevent devices from reaching each other.
- **Page loads but the lobby does not connect.** Verify the server is running and port 3000 is reachable.
- **Port already in use.** Stop the other process using 5173, 5174, or 3000, then restart `npm run dev`.
- **Room code rejected after a restart.** Use the current code shown on the host and in the terminal.
- **Something odd happened during a round.** An error in the game is written to the Terminal and to `logs/server-errors.log`, and the round goes on.
- **Start unavailable.** At least one connected player must pick a character first.
- **Install or startup fails.** Check `node --version` is at least 22.18 and rerun `npm install` with internet access.

## Installing on a phone

The phone page has an **Adaugă pe ecranul principal** control with the M sticker icon. Tap it for installation guidance or the browser's install prompt when available. On iPhone, open the phone URL in Safari, tap Share, choose Add to Home Screen and launch the saved icon before joining. The standalone window can hide Safari's toolbar. A normal Safari tab may retain its controls. The LAN server still needs to be running. There is no service worker or offline game.

Sources and their licences: [CREDITS.md](CREDITS.md).
