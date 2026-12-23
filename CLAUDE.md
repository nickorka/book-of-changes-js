# CLAUDE.md

Guidance for AI coding agents working in this repository.

## Project

Book of Changes (I Ching) divination app with AI analysis. Migrated from
Streamlit to **Next.js 15 (App Router) + React 19 + TypeScript**, running as a
single Node.js process (pages + API routes on port 3000). All data and AI calls
go to **Snowflake** via the official `snowflake-sdk` (Cortex `AI_COMPLETE`,
`AI_TRANSLATE`, `SNOWFLAKE.CORTEX.TRANSLATE`).

## Commands

```bash
npm install
npm run dev        # dev server on http://0.0.0.0:3000
npm run typecheck  # tsc --noEmit — run after any TS change
npm run build      # standalone build (.next/standalone)
npm run start      # node .next/standalone/server.js
curl localhost:3000/api/health   # -> {"status":"ok"}
```

No test runner or linter is configured for the JS code (ESLint is skipped
during builds). `db/tests/` contains Python tests for the SQL functions only.

## Layout

- `app/` — App Router pages (`/`, `about`, `policy`, `ask`, `analysis`,
  `signs`, `login`, `logout`, `settings`) and API routes in `app/api/*/route.ts`
  (`health`, `i18n`, `languages`, `signs`, `reading`, `translate`).
- `app/layout.tsx` — root layout: sidebar, language selector, `BocProvider`,
  page metadata (title, favicon = `/assets/donation.png`).
- `app/globals.css` — Tailwind v4 + the Streamlit-style background/translucent
  pane styling.
- `src/server/` — server-only code; never import from client components.
  - `config.ts` — fail-fast `.env` validation
  - `snowflake.ts` — single shared lazy connection with reconnect
  - `i18n.ts`, `signs.ts`, `reading.ts` — SQL / Cortex logic
- `src/lib/` — client state (`boc-context.tsx`, replaces `st.session_state`)
  and shared types + hexagram coin-toss / changing-line logic (`types.ts`).
- `src/components/` — UI pieces (hexagram drawing, sidebar nav, donate, …).
- `src/instrumentation.ts` — startup hook; exits the process if config is invalid.
- `public/assets/` — static images (backgrounds, yin/yang, donation icon).
- `db/` — Snowflake DDL, SQL functions, seed data/scripts. Excluded from the
  TS build; treat as the source of truth for table schemas.

Path alias: `@/*` → `src/*`.

## Conventions

- Client components use `"use client"`; DB-touching API routes export
  `dynamic = "force-dynamic"`.
- SQL was ported 1:1 from the Python app — preserve query semantics (including
  the auto-translate `INSERT … SELECT` backfills and `BOC_READINGS` logging).
  Use bind parameters, never string-interpolate user input into SQL.
- The AI prompt is built in Russian and the answer is translated to the user's
  language; keep the Russian original for re-translation on language switch.
- Language is stored in the `curr_lang` cookie (cookie → browser locale →
  `APP_FALLBACK_LANG`, default `ru`).
- Snowflake failures must surface as UI error banners, not crashes.
- Match existing style: explanatory block comments referencing the original
  Streamlit module where relevant, Tailwind utility classes for styling.

## Configuration & secrets

Credentials live in `.env` (see `.env.example` and README for the full table):
`SNOWFLAKE_ACCOUNT`, `SNOWFLAKE_USERNAME`, plus `SNOWFLAKE_PASSWORD` **or**
inline `SNOWFLAKE_PRIVATE_KEY` (key-pair/JWT). Optional: role, warehouse,
database, schema, `SF_CONNECTION_JSON`, `APP_DEBUG`, `APP_FALLBACK_LANG`.

- Never commit `.env`, private keys, or `.p8` files; never print secret values.
- When adding a new env var, update `src/server/config.ts`, `.env.example`, and
  the README table.
