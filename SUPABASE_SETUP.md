# Mobility Signal Intelligence — Supabase backend setup

The backend is **100% Supabase**: Postgres (data) + Edge Functions (LLM / news ingestion).
There is no server to host. The Vue frontend talks to Supabase directly via `supabase-js`.

> Until you set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, the app runs on its
> static fallback dataset — the UI works, but data is read-only and AI actions are disabled.

## Architecture

| Concern | Where it lives |
|---|---|
| Partnerships, signals, run history, watchlist config | Postgres tables (`supabase/migrations/`) |
| Read access | Direct from the frontend via `supabase-js` (RLS: public read) |
| AI features — brief, partnership extraction, manual agent run | Edge Functions (hold the LLM key) |
| News ingestion (NewsData / GNews) | `signals-refresh` Edge Function |
| Google Sheet import | `sync-sheet` Edge Function |

Edge Functions: `brief`, `extract-partnership`, `enrich-scan`, `agent-run`, `sync-sheet`, `signals-refresh`.

## One-time deploy

```bash
# 1. Create a project at https://supabase.com (free tier is enough), then:
supabase login
supabase link --project-ref <your-project-ref>

# 2. Apply the schema + seed data (6 tables, 20 signals, demo partnerships)
supabase db push

# 3. Set the Edge Function secrets (server-side keys — never in the frontend)
supabase secrets set OPENAI_API_KEY=sk-...
supabase secrets set LLM_PROVIDER=openai
# optional — live news ingestion + Claude provider:
supabase secrets set NEWSDATA_API_KEY=...   GNEWS_API_KEY=...
supabase secrets set CLAUDE_API_KEY_ENRICHMENT=sk-ant-...

# 4. Deploy all Edge Functions
supabase functions deploy

# 5. Point the frontend at the project (Settings → API in the dashboard)
#    Local: create .env from .env.example
#    Netlify/Vercel: set the same two env vars in the dashboard
#    VITE_SUPABASE_URL=https://<ref>.supabase.co
#    VITE_SUPABASE_ANON_KEY=<anon public key>
```

Rebuild/redeploy the frontend (`npm run build`) so the Vite env vars are baked in.

## Notes

- **RLS / auth**: this is a public portfolio demo, so the demo tables allow anonymous
  writes (import/delete/approve). In production you would gate writes behind
  authenticated policies. See the `-- DEMO:` comments in `0001_schema.sql`.
- **Agent**: the autonomous weekly cron + email/Slack delivery from the original
  Express backend was intentionally dropped. The Intelligence Agent now runs
  **on demand** (the "Run" button → `agent-run` Edge Function).
- **Local dev**: `supabase start` runs the whole stack locally (Postgres + functions);
  `supabase functions serve` runs functions against your linked project.
