# Dă Căldura! · Milestone 1

## Layout
- `server/` runs Node and Socket.io. It owns the lobby, validates actions and advances the simulation every 50 ms.
- `host/` runs Vite and Three.js for the QR lobby and public camera wall.
- `client/` runs Vite and Three.js for each phone's join flow, first-person view, controls and later private inventory.
- `shared/` holds protocol types, constants, level data, collision and rendering helpers. All visible copy lives in `shared/strings.ro.ts`.
- `tests/` holds automated checks. Keep raw measurements and screenshots in `logs/`.

## Protocol
One in-memory room per server. The host subscribes to public state and requests start. A phone sends a four-letter code and optional private resume token to join, then picks a character. The server acknowledges or rejects each request and reserves each character once. Reconnect restores the reservation. Tokens never appear in broadcasts.
During play phones send bounded movement intent, view angles and interaction requests. The server resolves collisions, doors and switches, then broadcasts public snapshots at 20 Hz. Clients interpolate for rendering. Future inventories and questions go only to their owner.

## Sebi (planned, outside Run 1)
Routine follows a shuffled variant of timed stops. A prank leads to Investigate, then Distracted or Lecture. A trespass leads to EjectPlayer. A player can initiate Debate once. Opening bait and watch alerts interrupt with GoToThermostat. On completion, resume Routine. Vision uses a cone, line of sight and room lighting.

## Order
1. M-001 workspaces, join, exclusive picks, resume and host start. Set up M-010 with the skeleton. Run `npm run check` (types, lint, tests) and `npm run build` before each commit.
2. M-002 apartment, phone controls, collision and switches.
3. M-003 camera wall and public HUD. Stop for review.
4. Later runs only after review, in order of temperature and round flow, Sebi, lecture/ejection/hiding, items and combos, debate/sabotage/perks, then playtesting and tuning.

## Local check
From the repository root, `npm run check` checks the root TypeScript project, lints all workspace TypeScript with ESLint and runs Node's test runner. Use Node 22.18+ and name tests `*.test.ts` or `*.spec.ts`. One final line lists each result. A failure exits non-zero. Run `npm run build` separately to verify bundling.
