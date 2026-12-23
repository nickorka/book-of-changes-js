# Book of Changes — Next.js + React + Snowflake

The I Ching (Book of Changes) web application, migrated from **Streamlit** to a
**Node.js (Next.js 15 App Router) + React 19 + TypeScript** single-container
application. All Snowflake access now uses the official Node.js
[`snowflake-sdk`](https://www.npmjs.com/package/snowflake-sdk) driver, and **all
connection credentials moved from `assets/sf_connection.json` to `.env`**.

```
┌──────────────────────────────────────────────────────────────┐
│  Node.js server (single process, port 3000)                  │
│                                                              │
│  node .next/standalone/server.js                             │
│   ├─ React 19 SPA pages (App Router, TS)                     │
│   └─ API routes (server) ──► snowflake-sdk ──► Snowflake     │
│                              AI_COMPLETE / AI_TRANSLATE      │
└──────────────────────────────────────────────────────────────┘
```

## Quick start

```bash
cp .env.example .env          # fill in your Snowflake credentials
npm install
npm run dev                   # http://localhost:3000
```

The app **fails fast** at startup if the required Snowflake variables
(`SNOWFLAKE_ACCOUNT`, `SNOWFLAKE_USERNAME` plus either password or key-pair
credentials) are missing, exiting with a clear error that lists exactly what is
missing. Runtime connection problems surface as clear error banners in the UI.

### Authentication: password or key-pair (JWT)

The old `sf_connection.json` used key-pair authentication
(`"authenticator": "SNOWFLAKE_JWT"` with a `.p8` key file). Both methods are
supported - and the private key is now stored **as a string**, not as a file:

- **Key-pair / JWT** (matches the legacy setup): store the PKCS#8 private key
  **inline in `.env`** as a string - `SNOWFLAKE_PRIVATE_KEY` accepts a
  multi-line PEM inside double quotes or a single line with `\n` escapes -
  plus `SNOWFLAKE_AUTHENTICATOR=SNOWFLAKE_JWT`. For an encrypted key add
  `SNOWFLAKE_PRIVATE_KEY_PASSPHRASE`. When a private key is configured and no
  authenticator is set, `SNOWFLAKE_JWT` is assumed. No key file is kept in
  the repo - keep the `.p8` file out of the project directory entirely.
- **Password**: set `SNOWFLAKE_PASSWORD` (basic `SNOWFLAKE` authenticator).

### Environment variables (`.env`)

| Variable | Legacy (`sf_connection.json`) | Required |
| --- | --- | --- |
| `SNOWFLAKE_ACCOUNT` | `account` | yes |
| `SNOWFLAKE_USERNAME` | `user` / `username` | yes |
| `SNOWFLAKE_PASSWORD` | `password` | password auth |
| `SNOWFLAKE_AUTHENTICATOR` | `authenticator` (`SNOWFLAKE_JWT`, ...) | no (auto = `SNOWFLAKE_JWT` when a key is set) |
| `SNOWFLAKE_PRIVATE_KEY` | `private_key` (inline PEM) | key-pair auth |
| `SNOWFLAKE_PRIVATE_KEY_PASSPHRASE` | `private_key_passphrase` | only for encrypted keys |
| `SNOWFLAKE_ROLE` | `role` | no |
| `SNOWFLAKE_WAREHOUSE` | `warehouse` | no |
| `SNOWFLAKE_DATABASE` | `database` | no |
| `SNOWFLAKE_SCHEMA` | `schema` | no |
| `SNOWFLAKE_CLIENT_SESSION_KEEP_ALIVE` | `CLIENT_SESSION_KEEP_ALIVE` | no (default `true`) |
| `SF_CONNECTION_JSON` | *whole legacy file content* | no (migration shortcut) |
| `APP_FALLBACK_LANG` | — | no (default `ru`) |
| `APP_DEBUG` | — | no (default `false`) |

> Migration shortcut: paste the whole legacy JSON into `SF_CONNECTION_JSON`
> (e.g. `SF_CONNECTION_JSON={"snowflake_connection":{...}}`) and the app picks
> it up - key-pair fields included (`authenticator`, `private_key`,
> `private_key_passphrase`, `CLIENT_SESSION_KEEP_ALIVE`). `SNOWFLAKE_*`
> variables always take precedence.

## Pages (layout and menus preserved from Streamlit)

| Route | Streamlit page | Notes |
| --- | --- | --- |
| `/` | `default/home.py` | welcome text + **Begin** button |
| `/about` | `default/about.py` | about text + donation block |
| `/policy` | `default/policy.py` | usage policy |
| `/ask` | `boc/boc_ask_question.py` | question input, **Build hexagram** (coin toss x6), **Enter hexagram** (sign id + future sign id), hexagram drawing with changing-line markers (o/x), sign info popover |
| `/analysis` | `boc/boc_analysis.py` | AI answer (Cortex `AI_COMPLETE`), auto re-translation on language switch (`AI_TRANSLATE`), copy block, disclaimer |
| `/signs` | `boc/boc_signs.py` | hexagram browser by number |
| `/login`, `/logout`, `/settings` | `account/*.py` | same UI stubs as the original |

Sidebar groups mirror `st.navigation`: *(Home, About, Policy)* and
*(Ask question, Analysis, Signs)* under the “Book of Changes” group, plus the
account pages that were defined in `app.py`. The language selector (14
languages) stays top-right, stored in the `curr_lang` cookie, defaulting to
cookie → browser locale → Russian, exactly as before.

## API routes (server side)

| Endpoint | Replaces | Behaviour |
| --- | --- | --- |
| `GET /api/health` | `/_stcore/health` | container health check |
| `GET /api/i18n?lang=xx` | `init_interface()` | interface messages + trigram names + AI model + languages; missing translations auto-inserted via `SNOWFLAKE.CORTEX.TRANSLATE` |
| `GET /api/languages` | — | `LANGUAGES` table |
| `GET /api/signs?lang=xx&ids=1,2` / `?binary=111111,000000` | `get_haxagrams_by_id()` / `get_haxagrams()` | `SIGNS_INFO` lookup with Cortex auto-translation of missing rows |
| `POST /api/reading` | `get_boc_answer()` | builds the Russian prompt from `SHORT_BOOK_OF_CHANGES`, calls `AI_COMPLETE(model => …, show_details => true)`, translates the answer, logs `BOC_READINGS` |
| `POST /api/translate` | `AI_TRANSLATE` branch in `boc_analysis.py` | re-translates an existing answer after a language switch |

All SQL from the original Python modules was ported 1:1 (including the
`INSERT … SELECT` with `SNOWFLAKE.CORTEX.TRANSLATE` backfill and the
`PARSE_JSON` reading-stats insert).

## Project layout

```
app/                    Next.js App Router (pages + API routes)
  api/{health,languages,i18n,signs,reading,translate}/route.ts
  page.tsx  about/  policy/  ask/  analysis/  signs/  login/  logout/  settings/
src/
  lib/                  client state (BocProvider replaces st.session_state)
  server/
    config.ts           fail-fast .env validation (credentials)
    snowflake.ts        snowflake-sdk connection (replaces get_sf_session)
    i18n.ts             interface texts / trigrams / languages / AI model
    signs.ts            SIGNS_INFO lookups + auto-translate
    reading.ts          get_boc_answer port (AI_COMPLETE / AI_TRANSLATE)
  components/           hexagram drawing, sidebar nav, donate, markdown, …
public/assets/          back1.jpg, yan.png, ying.png (from streamlit/assets)
db/                     unchanged Snowflake DDL + functions + seed scripts
.next/standalone/       self-contained build output (server.js + traced deps)
```

## Deployment (plain Node.js server)

No cloud-specific configuration ships with the project - it is a regular
Next.js 15 standalone server. On any host with Node.js 20+:

1. Put the Snowflake credentials in `.env` next to `package.json`
   (`SNOWFLAKE_ACCOUNT`, `SNOWFLAKE_USERNAME`, plus either
   `SNOWFLAKE_PASSWORD` or the inline `SNOWFLAKE_PRIVATE_KEY` string).
   Equivalent variables can also be exported into the environment instead.

2. Build and run:
   ```bash
   npm ci
   npm run build
   npm run start          # = node .next/standalone/server.js, 0.0.0.0:$PORT
   ```

3. Verify: `curl http://localhost:3000/api/health` → `{"status":"ok"}`;
   `GET /api/languages` returns the `LANGUAGES` table when the database is
   reachable. If Snowflake is unreachable, the pages still render and the
   DB-backed features show a clear error banner instead of crashing.

The standalone build bundles the traced dependencies, so the runtime host
needs no `node_modules` checkout - copy `.next/standalone/`, `.next/static/`
and `public/` if you deploy to a machine that only runs the build output.
Set `PORT` to override the default 3000.

## Development notes

- `npm run typecheck` — TypeScript check
- The hexagram coin-toss logic, changing lines (6/9) and future-hexagram
  derivation are ported client-side (`src/lib/types.ts`) exactly as in
  `boc_ask_question.py`; only DB lookups and Cortex calls hit the server.
- `APP_DEBUG=true` shows the Streamlit-style session-state panel in the
  sidebar (the original ran with `debug = True`).
- The Streamlit UI in the original injected a background image and
  translucent containers (`st.html` CSS in every page); this is replicated
  in `app/globals.css`.
