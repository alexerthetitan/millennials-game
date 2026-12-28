# Handover: chase 6, the bookcase, built into the game (M-128)
Written 26 Dec 2026. The clip "18 Biblioteca" is done; **the chase itself is not in the game**. Build it on card/m-128, played by the server's rules. Nothing goes into main before Xer's yes; a wish of theirs about the clip changes it, so keep every part and time in data.

## What it is (clip seconds; the way through the clip)
1. 0-3.1 inner hall: he is there, looks, the player runs, he runs after.
2. 3.1-7.1 the gaming room, one door, he stands in it. **Choice 1**: the bookcase or the bed (clip: BIBLIOTECA / PATUL).
3. 7.1-10.3 **PULL**, three times (at .75, 1.6, 2.45 s of the part); the case tilts more with each; he comes nearer the whole time.
4. 10.3-12.3 it falls on him: he raises his arms, knees give, the case rests on his thigh at about 75 degrees.
5. 12.3-15.6 out into the hall. **Choice 2**: shut the door or run on (clip: UȘA / FUGI). He works himself free meanwhile.
6. 15.6-19 the door is pulled shut, **HOLD** (1.0-2.8 s of the part) while he pulls from inside.
7. 20.2-24.8 **a miss**: he has them by the forearm and drags them off, fade.
The clip shows one way only. Not designed or filmed: what PATUL and FUGI do (write the simplest into docs/DECISIONS.md), and a miss at HOLD.

## Where things are
- The scene, every time, camera and pose: `docs/cards/M-128-biblioteca-clip.ts.txt` (a copy of `logs/m128/shot/play.ts`; it runs only on that patched copy of the game). The film: `logs/m128/check-6/18 Biblioteca.mp4`. Do not delete `logs/m128/shot`.
- How a chase is made: `docs/cards/M-128-chases.md`. The look: `docs/cards/M-142-presses.md` (words English now, one or two, never saying which is right). `HOLD` must be put back in `ChaseWord` and `chaseWords`.
- The hand round an arm: `shared/characters/clasp.ts`; the struggle (`shared/players/struggling.ts`) is the example of two bodies from the snapshot alone. M-130 and M-131 build theirs now: look at how they place bodies before inventing a way.
- The filmed clips it needs (crash, get-up, the pair, PullL) are only in the trial copy: `logs/m128/shot`, compare its shared/ and tools/ with the game's.

## Lessons paid for
- What is chosen must be in the picture when the word shows. He never stands still. A cut keeps the pose. Whoever holds or pushes a door touches it.
- The holder must follow whoever is pulled, or his arm is too short and the fingers go through theirs.
- In a chase's first picture a body may still stand elsewhere: keep nothing solved there.
- A part is known by `part + (at - since)`: `at` and `since` move every tick while a phone is away.
- All four players differ: measure each. The books' slabs and the case with its loose things: see the top of the scene file.

## Checks
- `logs/m128/tusscheck.ts` steps page and server together and runs M-135's checker (`FILM=1` also makes pictures). `TREE=<worktree> EXPOSE=1 WHO=rada bash run.sh NAME SCRIPT SECONDS`, one run at a time. It switches on the struggle with `R.mercy = false`.
- Known leftovers of clip 18: `logs/m128/check-6/FOR-CHECKER.md` (written for the clip before it).
- Rules from Xer: nothing high-pitched, nothing that announces a scare; the checker before Xer; no real chance, only choices and presses decide. Open with Xer: is this one deadly at the first miss (`DANGER`)? Default: no, the first miss brings him nearer.
