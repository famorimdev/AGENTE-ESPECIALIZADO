# ADR 000 — Foundation

- Status: accepted
- Date: 2026-12-21
- Spec: `.spec/000-foundation.md`

## Decisions

1. **npm instead of bun.** The spec mentions bun, but the repo (lockfile, `devEngines`, `QA.md`) uses npm 11 and bun is not installed. Every `bun run X` criterion is satisfied as `npm run X`.
2. **Starters removed.** `apps/web`, `apps/docs` and `packages/eslint-config` deleted; `@repo/ui` kept and consumed by `apps/app`.
3. **OXLint + OXFmt** replace ESLint + Prettier (`code:fix` = `oxlint --fix . && oxfmt .`); Lefthook + lint-staged for pre-commit.
4. **API:** Nest.js 12 as ESM (`NodeNext`), compiled with TypeScript 7 (`tsc`). TS 7 emits decorator metadata for the build; tests use `unplugin-swc` so Vitest also emits it for Nest DI.
5. **Client:** React + Vite + Tailwind v4 with the pastel palette as CSS tokens; light theme only.
6. **Migrations:** Supabase CLI only (`supabase migration up` against the local DB, files in `supabase/migrations/`). The spec cites `db push`; `migration up` is the local-DB command in the installed CLI (3.x), where `--local` no longer exists. No ORM.
7. **Infra:** LGTM in `docker-compose.yml` (`grafana/otel-lgtm`, Grafana on `:3001`); Supabase via CLI (it manages its own containers). `scripts/infra.mjs` checks Docker/DB state and prints actionable errors; `up` is idempotent.
8. **Lefthook `prepare`** is non-fatal: a global `core.hooksPath` makes `lefthook install` refuse, and we do not touch user-global git config.
9. **Charts:** `@tanstack/charts` (the TanStack chart package that exists on npm).

## Consequences

- Playwright needs a one-time `npx playwright install chromium`.
- Supabase CLI 3.x uses `supabase/config.jsonc` (not `config.toml`).

## Addendum — local Supabase

- `analytics` (Logflare) and its `vector` dependency are disabled in `supabase/config.jsonc`: the analytics container was OOM-killed on a 14 GB dev machine and is not needed for the foundation. Observability comes from LGTM.
