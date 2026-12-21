# Plano — 000-foundation

## Objetivo

Materializar a fundação do monorepo: `apps/api` (Nest.js) e `apps/app` (React + Vite), tooling OXLint/OXFmt/Lefthook, testes (Vitest/Supertest/Playwright), infra local (Supabase CLI + LGTM) e docs consistentes.

## Decisões de refinamento (entrevista)

- **Gerenciador: npm** (não bun). A spec cita bun, mas o repo, lockfile e `QA.md` usam npm 11 e bun não está instalado. Todos os critérios `bun run X` valem como `npm run X`.
- **Supabase CLI** como devDependency raiz, chamado via `npx supabase`.
- Idioma do código: en-us (`DEVELOPMENT.md`).

## Escopo

Conforme `.spec/000-foundation.md` (dentro/fora/adiado inalterados).

## Etapas

1. Remover `apps/web`, `apps/docs`, `packages/eslint-config`; ajustar `packages/ui` (sem ESLint, tsconfig react-library).
2. `packages/typescript-config`: adicionar `nestjs.json` e `vite.json`; remover `nextjs.json`.
3. Raiz: `package.json` (scripts, devDeps), `turbo.json` (tasks `types:check`, `test`, `test:e2e`, outputs `dist/**`), `.oxlintrc.json`, `.oxfmtrc.json`, `lefthook.yml`, `lint-staged` config, `.env.example`, `.gitignore`.
4. `apps/api`: Nest, `GET /` → `{ message: "Hello World" }`, porta 3000, Vitest (unit) + Supertest (E2E).
5. `apps/app`: Vite + React + Tailwind v4 (tokens da paleta), `/` com `<h1>`, consumindo `@repo/ui`, Vitest + Testing Library (smoke), Playwright (smoke).
6. Infra: `docker-compose.yml` (LGTM `grafana/otel-lgtm`), `supabase/config.toml` + `supabase/migrations/` (migração smoke), scripts `infra:up/down`, `db:migrate` com mensagens claras.
7. Atualizar `.docs/` (status, npm, Supabase CLI no lugar de drizzle) e criar ADR `.adrs/000-foundation.md`.
8. Rodar portões de `QA.md`.

## Riscos / edge cases

- TypeScript 7 (Go) pode não suportar `emitDecoratorMetadata` → DI do Nest com `@Inject()` explícito; testes usam SWC se necessário.
- Docker/Supabase indisponível na máquina de CI → `infra:*` e `db:migrate` com pré-checagem e mensagem clara.
- Portas 3000/5173/3001(Grafana)/543xx ocupadas.

## Critérios de aceite

Os da spec (adaptados a npm).

## Checklist de QA

`code:fix` → `types:check` → `test` → `test:e2e` → `build`; verificação manual de `infra:up`, `db:migrate`, `infra:down`.
