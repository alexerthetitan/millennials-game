# AGENTS.md: Millennials: The Game

Browser party game (Vite + Three.js + TypeScript + Socket.io, not Unity). Phones are first-person controllers, the TV shows the security cameras. Level 1: "Dă Căldura!" (Sebi's apartment, heat it to 23 °C).

## Roles
Claude (chat) is the lead: it writes the cards and reviews the work. Xer decides. You build.

## Start of every session
- One card per session: start fresh (`/clear` or a new `claude`), never chain cards in one session.
- Read `docs/checkpoint.md`. If a run is in progress, resume there and never redo a DONE step.
- Read the card's Handoff note: `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Handoff/Task NN - ….md`. Read other vault notes (design, Codex Handoff `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Millennials - Codex Handoff.md`) only by the section you need (grep the heading), never whole.

## Hard rules
- The vault is read only, except `…/Millennials/Codex/` (your Reports and Notes). Never move cards or edit design notes.
- Run `npm run check` before every commit. Commit per step, with the card ID (`M-0NN: …`). Keep `docs/checkpoint.md` current after every step.
- If the design is unclear, pick the simplest option that fits, log it in `docs/DECISIONS.md` and under "Questions for Xer" in the report. If the same step fails twice, stop and report PARTLY DONE.
- Code, comments, docs and reports are in English. Player text is Romanian, only from `shared/strings.ro.ts`, except the action buttons, which are English (USE, TAKE, DROP, HOLD, HIDE, READY…).
- Free or open licences only, no paid services, no deploys. Keep `public/levels/apartment-layout.json` (Xer's layout).
- Final message to Xer: at most 10 lines (each card's status, the weakest result, what to try on the phone).

## Subagents (always pass `model`)
- Opus 5.5: you (the main session) and the diff reviewer before each commit.
- Sonnet 5.5 (`model: "sonnet"`): tester, browser and screenshot checks, sims, perf, Blender agents.
- Haiku 5.5 (`model: "haiku"`): file search, asset scans, reading logs.
- You write the game code unless the card says an orchestrator/worker setup. Subagents return results only (raw logs go to `logs/`). Never two agents editing the same files.

## Token budget
- At most 2 test rounds per step, and one perf pass (before/after, one series per preset). No repeated series to confirm.
- Screenshots only at the end of a step, JPEG at most 1280 px wide.
- Small tasks: effort medium, no reviewer or sims, one screenshot check at the end.

## Key files
Design: `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Millennials The Game.md` · floor plan v3.5: `…/Millennials/Sebi apartment plan v3.5.png` (plan v2 is outdated) · reports: `…/Millennials/Codex/Reports/`.
