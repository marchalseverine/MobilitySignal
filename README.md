# Mobility Signal Intelligence

Automotive market-intelligence dashboard — **Vue 3 + TypeScript + Vite** frontend on a
**100% Supabase** backend (Postgres + Edge Functions). Four panels: Signal Feed,
Partnership Tracker, AI Brief Generator, and an on-demand Intelligence Agent.

## Architecture

- **Data** (partnerships, signals, run history, agent config) lives in **Postgres**,
  read directly from the frontend via `supabase-js` (RLS: public read).
- **AI features** (brief generation, partnership extraction, the manual agent run) and
  **news ingestion** run as **Supabase Edge Functions** (Deno), keeping LLM/API keys server-side.
- If Supabase isn't configured, the app falls back to a **static demo dataset** so the
  UI stays fully usable with no backend.

There is no server to host — see **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)** for the one-time deploy.

## Run locally

```bash
# 1. Frontend
npm install
cp .env.example .env        # fill VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (optional)
npm run dev

# 2. (optional) full Supabase stack locally
supabase start              # Postgres + Edge Functions on localhost
supabase db push            # apply migrations + seed
```

Without the Supabase env vars, `npm run dev` still works — the dashboard renders on the
bundled fallback data.

## Deploy

- **Frontend** → Netlify / Vercel. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
  in the host's environment variables, then build (`npm run build`).
- **Backend** → Supabase (`db push` + `functions deploy` + `secrets set`). Full steps in
  **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)**.

## Project layout

```
src/                     Vue app
  services/              supabase-js data access + Edge Function calls
  data/*.fallback.ts     static demo dataset (no-backend fallback)
supabase/
  migrations/            Postgres schema + seed
  functions/             Edge Functions (brief, extract-partnership, enrich-scan,
                         agent-run, sync-sheet, signals-refresh)
```

---

Vue 3 SFC `<script setup>` + TypeScript. See the [Vue](https://vuejs.org/guide/typescript/overview.html) and
[Vite](https://vitejs.dev/) docs.
