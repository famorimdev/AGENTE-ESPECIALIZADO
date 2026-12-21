# Plano — 003-session-and-route-protection

## Objetivo

Ciclo de vida da sessão (criar, validar, revogar) com sessão única por pessoa, `AuthGuard` global na API e roteamento no cliente com `/auth/*` público e `/app/*` privado.

## Premissas (sem entrevista; decididas a partir da spec)

- Cookie `session` opaco (32 bytes base64url), HttpOnly, SameSite=Lax, `Secure` só com `NODE_ENV=production`, expira em 7 dias; banco guarda só o SHA-256 (reuso de `hashToken`).
- Sem `cookie-parser`: leitura do header `Cookie` por helper próprio (`session-cookie.ts`); escrita via `res.cookie`/`res.clearCookie` do Express. Menos dependências; sem `@types/express` (tipos HTTP mínimos locais).
- Sessão única: advisory lock transacional por usuário (`pg_advisory_xact_lock`) + `update revoked_at` + `insert`; o índice parcial da spec 002 permanece como rede de segurança.
- `validate`: token ausente/desconhecido/expirado -> `UNAUTHENTICATED`; revogado -> `SESSION_REVOKED`. O guard limpa o cookie em ambos.
- `POST /auth/sign-out` é `@Public()` para ser idempotente (204 sem sessão).
- `GET /` (hello world) marcado `@Public()` para manter o comportamento atual.
- Cliente: `react-router` (data router), `SessionProvider` sobre TanStack Query (`["session"]`), `QueryCache/MutationCache.onError` trata 401 limpando a sessão; layouts fazem os redirecionamentos. `/` redireciona para `/app` (que redireciona a sign-in sem sessão).
- E2E (Playwright) mocka `/api/v1/auth/session` e `/auth/sign-out` com `page.route` (independe da API/DB; a API é coberta por testes próprios).
- Removidos `App.tsx`, `App.test.tsx` e `e2e/home.spec.ts` (hello world substituído pelo roteador).

## Etapas

1. Domínio/porta `session.ts`, `SessionService`, `PgSessionRepository` (TDD com repositório em memória + integração).
2. `AuthGuard` global (`APP_GUARD`), `@Public()`, `@CurrentSession()`, `SessionController` (`GET /auth/session`, `POST /auth/sign-out`).
3. Testes e2e da API (guard, 401 codes, sessão antiga, sign-out, rota privada por padrão).
4. Cliente: `react-router`, `features/session/**`, `routes/**`, `pages/**`, `main.tsx`.
5. Testes de rota (Vitest) e E2E Playwright.
6. ADR 003 e QA gates.

## Arquivos-alvo

`apps/api/src/modules/auth/{domain/session.ts,application/session.service*.ts,infrastructure/pg-session.repository*.ts,interface/**,auth.module.ts}`, `apps/api/src/app.controller.ts`, `apps/api/test/session.e2e-spec.ts`, `apps/app/src/{main.tsx,routes/**,features/session/**,pages/**,components/**}`, `apps/app/e2e/session-routes.spec.ts`, `apps/app/package.json`, `package-lock.json`.

## Riscos / edge cases

- Cookie adulterado: 401 + cookie limpo. Duas máquinas: a primeira recebe `SESSION_REVOKED`. Falha de banco: 500 genérico (erro não-`SessionError` propaga). CSRF: apenas SameSite=Lax (token CSRF adiado). Sem renovação deslizante (7 dias fixos).

## Critérios de aceite e QA

Conforme spec; `code:fix`, `types:check`, `test`, `test:e2e`, `build` verdes.
