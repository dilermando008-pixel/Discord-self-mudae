---
name: Api-server sync loop for bot toggle
description: How bot toggle works end-to-end: Discord bot writes DB, api-server polls DB every 5s and reconciles bot states.
---

## Architecture
The Discord bot (`/system` toggle buttons) writes `auto_giro`, `auto_claim`, etc. directly to `user_bot_status` via Drizzle ORM — no HTTP call to the api-server.

The api-server runs `syncBotStates()` every 5 seconds via `setInterval`. It reads all users' DB status and compares against in-memory running intervals, then calls `startBot` or `stopBot` as needed.

**Why:** The original approach (HTTP POST `/api/bots/internal/toggle`) returned 401 because of Express routing/middleware ordering issues that were hard to debug. Writing directly to DB and polling is simpler, more reliable, and avoids auth complexity between two local services.

**How to apply:** If a new bot type is added, add its column to `user_bot_status` and add the column name to `validBots` array in `bots.ts`. The sync loop handles it automatically.

## tsx --watch behavior
`tsx --watch src/index.ts` watches the full module graph (all imports), but may not reload if edits happen while the process is mid-restart. When in doubt, explicitly restart the Discord Bot workflow after editing `system.ts` or `api.ts`.
