# Millennials: The Game

Local multiplayer browser party game. The laptop or TV shows the host view. Phones join as players.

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
5. On the TV use **Start**, then **Dă Căldura!**. Click, or use the arrow keys and Enter. Esc goes back.

Use the laptop's LAN address on phones, not `localhost`. The Socket.io server uses port **3000**. All three ports must be reachable on the local network.

Refreshing a player's existing tab resumes that player and their character. Keep the same tab for reconnection. Restarting the server resets the room and players. Use the newly printed room code.

## Levels and heating

The TV controls navigation. **Niveluri** returns everyone to level selection during play. After the round use **Joacă din nou**, **Alege nivelul** or **Înapoi în lobby**. Winning reveals level 2 as a disabled **În curând** card, with that unlock saved on the TV. Level 3 stays locked.

In **Dă Căldura!**, move within reach of the red thermostat in Sebi's bedroom and use Interact to toggle the heating. Temperature starts at 0 °C. With heating on it rises by 1 °C every 3 seconds. With heating off it falls by 1 °C every 10 seconds, down to a minimum of 0 °C. Reach 23 °C and keep the heating on for 15 seconds to win. The round is lost after 8 minutes.

## Sebi and watch alerts

Sebi follows one of two routine variants, cycling between his bedroom, the kitchen, the bathroom and the hall. Darkness shortens his vision range. The first time heating starts, he immediately heads to the thermostat to switch it off. After each intervention, turn the heating back on to keep progressing.

The watch triggers once at 5, 10, 13, 16, 19, 22 and 23 °C. The last alert sends Sebi directly to the thermostat. His response starts at 2.6 m/s and compounds by 10% per alert. Restart heating if he interrupts the final hold.

Debate and distracted states are stubs. Prank items are not available yet.

## Getting caught and hiding

- **In Sebi's room.** If Sebi sees you in his bedroom, he runs at you (2.4 m/s), grabs you by the ear within 0.7 m and walks you out to the hallway by the door. Your phone shows "Sebi te-a prins în camera lui!" and the stick does nothing until he lets go. He gives up if you leave his room first or he loses sight of you for 2 s.
- **Pranking in front of him.** If you switch a light, a door or the heating while Sebi sees you (outside his room), he walks over and lectures you. You are frozen. Your phone, and only yours, shows 3 of his hot takes: pick what Sebi would say. Right: next take. Wrong: his full take (8 s, cannot be skipped), then "De acord" / "Nu". "Nu" makes him grumble for 5 s. No answer in 15 s counts as wrong. After one minute Sebi gives up whatever stage he is in. Locking your phone does not end it: you come back to the same take.
- **Hiding.** Look at a bed or a wardrobe up close (yellow frame) and press USE. You cannot move, but Sebi never sees you, not even standing right in front of the bed. Press USE again to come out where you went in. Other phones do not draw you; the TV keeps your name tag, dimmed, with a closed-eye icon. Hiding is also how you shake him off when he is chasing you in his room.
- The takes live in `shared/data/sebi-questions.ts` (`id, topic, take, answerSebi, answerOther, fullTake`). The 20 takes come from the vault note; the answers are placeholders until Sebi's sheet comes back. Replace the array with an export of the sheet, no code change needed.

## Controls

Joining, choosing a character and waiting support portrait orientation. During play, hold the phone in landscape for an edge-to-edge view at the actual screen aspect ratio. A rotation prompt covers play in portrait. Entering play attempts fullscreen and landscape orientation lock where supported. Fullscreen remains optional.

Move with the left joystick on a phone, or use WASD or the arrow keys on a keyboard. Drag on the right side of the view to look around.

Face a nearby door, light switch, the thermostat or a hiding spot: the nearest usable object in front of you gets a thin pulsing outline on its own shape (green = on, red = off, yellow = no on/off). There is no reticle. Tap **USE** to act on it; at a hiding spot the button reads **Ascunde-te**, and **Ieși** while hidden. The top bar shows the current temperature and the 23 °C target. Doors start open and all room lights start on. Door and light changes are shared by everyone.

Inventory and sabotage are reserved for later cards.

## Host view

The host shows eight security cameras around a central HUD with temperature, round progress and watch alerts. Add `?debug` to the host URL to show NPC debug information. Use `?fps=1` on either display for frame rate, round-trip latency and time since the last snapshot.

## The apartment (M-019)

Sebi's apartment is modelled 1:1 from the plan and the photos in Blender and loads in the background while the simple blockout stays playable (a thin bar shows the download; if the files are missing the blockout stays). Light comes from baked lightmaps, two per room (light on / off), swapped by the light switches on the TV and the phones alike.

- TV: full materials, reflections, tone mapping. Quality presets `high` (ambient occlusion + bloom), `medium`, `low` are picked automatically from the frame rate (steps down under 45 fps); force one with `?quality=high|medium|low` on the host URL.
- Phones: base colour + lightmaps, a lighter mesh and smaller textures, no post-processing. Download: phone about 13 MB, TV about 36 MB (cached after the first load).
- Rebuild after changing a room: `tools/rooms/README.md` (one Blender script per room), then bake and pack:
  `/Volumes/Blender/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/bake.py -- --samples 192 --size 1024` (about 35 min) and `node tools/gltf/pack.mjs`. Moving furniture means a re-bake.

## Dropping out

In the lobby and the level select a phone that drops out keeps its character for 15 seconds; the TV shows a countdown, then the character is free again. During a round and on its result screen there is no limit: reopen the page or the Home Screen app and the phone rejoins with the same character and position.

## Winning

The TV plays a seven-second living-room celebration. Press Enter or click the scene to skip to the result menu. Phones display confetti while waiting for the TV. A timeout goes directly to the result menu.

## Checks

```sh
npm run check
npm run build
```

Run checks before committing. The build command generates the production bundles. Use `npm run dev` for local playtesting.

## Troubleshooting

- **Phone cannot connect.** Confirm the same Wi-Fi and printed LAN address. Allow Node.js through the laptop firewall. Guest Wi-Fi or access-point isolation can prevent devices from reaching each other.
- **Page loads but the lobby does not connect.** Verify the server is running and port 3000 is reachable.
- **Port already in use.** Stop the other process using 5173, 5174, or 3000, then restart `npm run dev`.
- **Room code rejected after a restart.** Use the current code shown on the host and in the terminal.
- **Start unavailable.** At least one connected player must pick a character first.
- **Install or startup fails.** Check `node --version` is at least 22.18 and rerun `npm install` with internet access.

## Installing on a phone

The phone page has an **Adaugă pe ecranul principal** control with the M sticker icon. Tap it for installation guidance or the browser's install prompt when available. On iPhone, open the phone URL in Safari, tap Share, choose Add to Home Screen and launch the saved icon before joining. The standalone window can hide Safari's toolbar. A normal Safari tab may retain its controls. The LAN server still needs to be running. There is no service worker or offline game.
