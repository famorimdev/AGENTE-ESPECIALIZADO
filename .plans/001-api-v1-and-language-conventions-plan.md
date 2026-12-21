# Plano — 001-api-v1-and-language-conventions

## Objetivo

Prefixar a API com `/api/v1`, chamar via proxy do Vite com `apiFetch`, e documentar a convenção en-US.

## Escopo

Conforme `.specs/001-api-v1-and-language-conventions.md`. A spec é precisa; entrevista dispensada.

## Etapas

1. `apps/api/src/app.setup.ts` (`API_PREFIX`, `configureApp`) usado em `main.ts` e no E2E.
2. E2E: `GET /api/v1` → 200, `GET /` → 404.
3. Vite: `server.proxy` `/api` → `:3000`; `apps/app/src/lib/api.ts` + testes.
4. Docs: DEVELOPMENT, ARCHITECTURE, README, `.env.example` (remove `VITE_API_URL`).

## Riscos

Proxy só em dev; produção depende da spec de deploy.

## Checklist de QA

`code:fix`, `types:check`, `test`, `test:e2e`, `build`.
