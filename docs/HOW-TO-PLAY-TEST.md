# How to run a play test

You need: this laptop (on a TV if you have one), 1 to 4 phones, and one Wi-Fi network for all of them. **The game has flashing lights, sudden sounds and horror scenes. Say so before you start.**

## Start
1. Plug the laptop in, close other heavy apps, and turn off sleep.
2. Open Terminal and type:
   ```sh
   cd ~/UnityProjects/Millennials_Game
   npm run dev
   ```
   (First time on a computer: install Node.js 22.18 or newer, then run `npm install` once.)
3. It prints a **Host** address, a **Phone** address and a four-letter **Room** code. Leave this window open. **If it closes, the round is lost.**
4. Open the **Host** address in Chrome, make it full screen, press **Am înțeles**, then pick **Dă Căldura!**. That first click also lets the browser play sound.

If flashing is a problem for someone, turn on **Fără paraziți și lumini care pâlpâie** in the lobby: no full-screen static, and the lights go dim and steady instead of flickering. The horror clip on the TV sets inside the flat still has quick cuts.

## Connect the phones
1. Each phone scans the QR code on the TV, then types the four letters shown under it.
2. Pick a character, then turn the phone sideways.
3. Press **Start** on the TV. Each player presses **READY** when the button lights up. The round starts when all have pressed it.

## A phone will not connect
- **Same Wi-Fi?** Not mobile data, not a guest network, no VPN.
- **Page does not open:** type the Phone address by hand, starting with `http://`. If macOS asks whether Node may accept connections, allow it.
- **The printed address is wrong** (common with a VPN or a cable): press Ctrl+C, then `LAN_IP=<the laptop's Wi-Fi address> npm run dev`.
- **"Cod greșit":** use the code on the TV now. It changes every time the game is started.
- **The round has already started:** new players must wait for the lobby. Someone who was already in just opens the page again and gets the same character.
- **A phone froze or was locked:** unlock it and wait a few seconds, then refresh the page.

## Restart
- **Another round:** on the TV, **Joacă din nou**.
- **Pause:** Esc or **Niveluri** on the TV. **Continuă** goes on.
- **Stop a round or add a player:** the same, then **Termină runda** and back to the lobby.
- **Skip the ending:** Enter on the TV, once for the credits, again for the scene after them, again for the recap.
- **The TV looks wrong:** refresh the TV page. The round goes on.
- **Everything is stuck:** Ctrl+C in the Terminal, `npm run dev`, refresh the TV, join again with the **new** code.

## Before the guests arrive
Join with one phone, start a round, open a radiator (hold USE), listen: Sebi must be louder than the music. Lock the phone for 30 seconds, unlock it, and check that you are the same player.
