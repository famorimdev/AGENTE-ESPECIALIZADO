# Agenteia

Platform for managing custom AI agents ("experts"). See `.docs/` for business, architecture and development rules.

## Layout

- `apps/api` — Nest.js API (`:3000`), all endpoints under `/api/v1/*`
- `apps/app` — React + Vite client (`:5173`); proxies `/api` to the API in dev. Client routes: `/auth/*` (public), `/app/*` (private)
- `packages/ui` — shared UI components (`@repo/ui`)
- `packages/typescript-config` — shared tsconfig presets
- `supabase/` — Supabase CLI config and versioned migrations
- `docker-compose.yml` — local LGTM observability stack (Grafana on `:3001`)

## Commands

```sh
npm install
npm run dev            # api + app
npm run code:fix       # OXLint + OXFmt
npm run types:check
npm run test
npm run test:e2e       # first run: npx playwright install chromium
npm run build
npm run infra:up       # Supabase (CLI) + LGTM — requires Docker
npm run db:migrate     # applies supabase/migrations to the local database
npm run infra:down
```

Copy `.env.example` to `.env` when needed.

> Git hooks: `npm install` runs `lefthook install`. If a global `core.hooksPath` is set, it is skipped; install manually with `npx lefthook install --force` if desired.
