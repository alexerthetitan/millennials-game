# Run 4 · closed

STATUS: DONE

## Done
Run 3 accepted. M-017 DONE: d80981c (rules + tests), 76737b1 (docs); real 2-phone check 14/14 (logs/m017-browser.log); report in the vault; card in Review (Xer).

## Done (M-018)
M-018 DONE: bc1da48, f80f167, ee8ea2d; real 2-phone check 10/10 (logs/m018-browser.log); FPS before/after in logs/m018-fps.log; report in the vault; card in Review (Xer).

## Done (M-006)
M-006 DONE: ear eject 6af69a0 + 1c36117 (6 tests, browser 5/5 logs/m006-eject-browser.log); lecture 2c11d65 + b04d20e + 5123c22 (8 tests, browser 10/10 logs/m006-lecture-browser.log); hiding f9821bd (6 tests incl. 200-check bot test, browser 8/8 logs/m006-hide-browser.log); docs 9865e69. Subagent pass (reviewer, tester, Sebi sims; Opus 5.5 medium) from M-006 on: fixes bae12df (no hiding through walls, 60 s lecture cap, one alert after busy, steady lecture buttons), tester run 32/32 (logs/m006-tester-browser.log), sims 0 stuck (logs/m006-sim-after-fix.log). npm run check passes, 101 tests. Report in the vault; card in Review (Xer).

## Next
From now on every card uses the subagents of the Codex Handoff standing plan (tester, reviewer before each commit, Sebi sims). Nothing left in this run. Wait for Xer's review of M-017, M-018, M-006. Do not start Run 5.

## Open issues
Sebi's answers and full takes in shared/data/sebi-questions.ts are placeholders until his sheet comes back. iPhone checks stay with Xer. Original assets, package-lock.json and scripts/codex-loop.sh stay untracked and untouched. Browser checks: headed Chrome on the DELL U2414H (top-left -192,-1080) via logs/harness.ts. Restart `npm run dev` before playing (an old dev server may still run).

On resume read Codex/PROGRESS.md and git status first. Never redo a committed step. Do not push. Do not start Run 5.
