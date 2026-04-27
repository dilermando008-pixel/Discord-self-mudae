# Mudae Auto Claim Dashboard

## Overview

A full-stack automation dashboard for the Mudae Discord bot. Users can manage and toggle automation bots (Auto Claim, Auto Giro, Auto KL, Auto React/Kakera), configure their Discord token, and manage accounts (admin only).

## Admin: Server Claim Control (new)

- New tab **"Servidores"** (admin-only) in the dashboard
- Admins can add Discord server IDs to a block list
- When a server is blocked, the Auto Claim bot ignores ALL claims from that server (regardless of user wishlist)
- Toggle on/off per server without removing from the list
- Changes take effect **immediately** on all active bots via `updateClaimReactBotConfig`
- DB table: `server_claim_blocks` (serverId PK, label, blocked, createdAt)
- Admin API routes: `GET/POST /api/admin/server-claim-blocks`, `PATCH/DELETE /api/admin/server-claim-blocks/:serverId`

## Anime Streaming

- **AniList GraphQL** for browse/search/seasonal (`https://graphql.anilist.co`)
- **AllAnime GraphQL** (`https://api.allanime.day`) for episode stream sources
  - Encrypted `--` URLs decoded server-side via XOR with byte 56
  - `Yt-mp4` (type `player`, priority 7.9) → CDN URL at `tools.fast4speed.rsvp/media9/videos/{showId}/sub/{ep}?v=22`
  - Backend proxy: `GET /api/anime/video-proxy?url=...&token=...` — adds `Referer: allanime.day`, supports Range requests (206 Partial Content for seeking)
  - `<video>` tag used for proxy sources; `<iframe>` for legacy embed sources

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Frontend**: React + Vite + TailwindCSS v4 + shadcn/ui
- **Routing**: Wouter
- **Database**: PostgreSQL + Drizzle ORM (currently unused; state is in-memory)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle for API server)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port 8080, path /api)
│   │   └── src/
│   │       ├── bots/
│   │       │   └── klBot.ts         # Discord selfbot for KL automation
│   │       └── routes/
│   │           ├── auth.ts           # Login/logout/me + HMAC token auth
│   │           ├── bots.ts           # Bot toggle, status, settings
│   │           ├── config.ts         # Discord token config
│   │           ├── users.ts          # Admin user management
│   │           └── health.ts         # GET /api/healthz
│   └── mudae-dashboard/    # React + Vite frontend (port 25041, path /)
│       └── src/
│           ├── pages/
│           │   ├── dashboard.tsx     # Main dashboard (bots, config, accounts tabs)
│           │   └── login.tsx         # Login page
│           ├── components/
│           │   └── layout.tsx        # App shell
│           └── lib/
│               └── auth.tsx          # Auth context + hooks
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Workflows

- **Mudae Dashboard**: `PORT=25041 BASE_PATH=/ pnpm --filter @workspace/mudae-dashboard run dev` → port 25041 (webview)
- **API Server**: `PORT=8080 pnpm --filter @workspace/api-server run dev` → port 8080 (console), served at `/api`

## Authentication

Custom HMAC-based token auth (no JWT library). Default admin account: `Ban` / `Ban123`.

The `TOKEN_SECRET` environment variable can be set to customize the signing secret.

## Bot Types

1. **autoClaim** — Auto-claims characters from the wishlist via Discord messages
2. **autoGiro** — Sends a configurable roll command on an interval (default `$wa` every 40s)
3. **autoKL** — Sends `$kl <number>` to kakera-lock characters, handles confirmation and cooldown
4. **autoReact** — Kakera Chaos + auto `$dk` daily

## Key Environment Variables

- `PORT` — Server port (required)
- `TOKEN_SECRET` — HMAC signing secret for auth tokens
- `USER_KEY` — Default Discord user token (can also be set per-user in the UI)
- `DATABASE_URL` — PostgreSQL connection (required by db package but not used yet)

## Development

- Run codegen: `pnpm --filter @workspace/api-spec run codegen`
- TypeCheck: `pnpm run typecheck`
- DB push: `pnpm --filter @workspace/db run push`

## Character Theme System

12 selectable character themes, each changing colors, background, and watermark:
- **SAO**: Kirito (black), Asuna (red), Sinon (teal), Alice (gold), Yuuki (purple), Eugeo (blue)
- **Other SAO**: Arisu Sakayanagi (rose-red)
- **Eminence in Shadow**: Delta (violet/gold)
- **Apothecary Diaries**: Maomao (pink/lavender)
- **Oshi no Ko**: Aqua Hoshino (gold/star/idol)
- **Tensura**: Rimuru Tempest (ice-blue/magenta)
- **Quintessential Quintuplets**: Itsuki Nakano (rose-pink/gold)

Theme persists per-user in DB (`user_configs.theme`). Character PNG watermarks in `public/images/`, all with transparent backgrounds.

## User Accounts

Accounts use plain text passwords. Users: Ban (admin), Aline, Black, Arisu, Delta, Maomao, Aqua, Rimuru, Itsuki + others.

## User Preferences

- Dashboard language is Portuguese (Brazilian)
- Cyberpunk / neon dark theme with glowing card effects
