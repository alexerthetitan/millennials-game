# AGENTS.md: Millennials: The Game

Browser party game, local multiplayer: phones are first-person controllers, the laptop/TV shows security cameras. Level 1: "Dă Căldura!" (Sebi's apartment, get the heating to 23 °C).

## You are the worker
Claude (chat) is the lead: it writes the cards and reviews your work. Xer decides. You build.

## Start of every session
1. Read `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Millennials - Codex Handoff.md` (your rules + the run marked **NEXT**)
2. Read `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Board/Millennials - Board.md` and the task note of each card in the run (`/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Handoff/`)
3. Read `docs/checkpoint.md` here. If it says a run is in progress, resume there

## Commands from Xer
- **"ready"**: do the run marked NEXT, card by card, then stop
- **"continue"**: resume from `docs/checkpoint.md` after a usage reset; never redo finished work

## Hard rules
- The vault is **read only**, except `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Codex/` (your `Reports/` and `Notes/`)
- Never move cards or edit design notes; report, and Claude moves them
- Run `npm run check` before every commit; commit per step with the card ID (`M-002: …`)
- Keep `docs/checkpoint.md` current after every step
- Unclear design → simplest option that fits the design note, logged in `docs/DECISIONS.md` and in your report under "Questions for Xer"
- Two failed tries at the same step → stop, report PARTLY DONE
- Code, comments, docs, reports in English. Player-facing text in Romanian, only from `shared/strings.ro.ts`
- Free/open licences only, no paid services, no deploys
- Subagents: per the task note's *Subagent plan*. You write all game code; subagents test, measure, screenshot and do chores, return results only (raw logs → `logs/`). Never two agents editing the same files at once
- Final message to Xer: max 10 lines (each card's status, the weakest result, what to try on his phone)

## Key files
- Design: `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/Millennials The Game.md`
- Milestone 1 spec: `/Users/xer/Desktop/Brain/Xer/Prompts/Millennials - Demo build prompt (Codex).md`
- Floor plan: `/Users/xer/Desktop/Brain/Xer/Projects/Millennials/sebi-apartment-plan-v2.svg` (100 units = 1 m)
