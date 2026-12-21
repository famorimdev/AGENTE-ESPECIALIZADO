# Plano 007 — Esqueci minha senha

Spec: `.specs/007-forgot-password.md`. Dependências: 002 (PasswordService/TokenService/MailModule) e 003 (guard global, layouts).

## Objetivo

`POST /api/v1/auth/forgot-password` sempre responde 200 neutro; se existir conta confirmada, invalida tokens `password_reset` abertos, emite um novo (1h, uso único) e envia o email com o link `APP_URL/auth/reset-password?token=...`. Página `/auth/forgot-password` com estado de carregamento e tela de sucesso neutra.

## Escopo

Dentro: endpoint, use case, repositório, template do email, página, testes (unit, integração/e2e API, componente, E2E Playwright). Fora: a troca de senha (008), rate limiting (adiado).

## Premissas (sem entrevista; decididas pela spec)

- Envio assíncrono (fire-and-forget): o endpoint aguarda só a busca da conta; emissão do token e SMTP rodam em segundo plano. Assim o tempo de resposta é o mesmo para conta existente, inexistente ou não confirmada.
- Repositório próprio (`PasswordResetRepository`) para buscar conta confirmada e invalidar tokens abertos, sem tocar em `UserRepository`/`AuthTokenRepository` (especificação 004 em paralelo evita colisão).
- Validação do email manual (sem lib nova): string, trim, máx. 254, formato simples. Erro 400 `{ statusCode, code: "VALIDATION_ERROR", message, errors: [{ field, message }] }`.
- `APP_URL` com default `http://localhost:5173`.
- Race entre dois pedidos simultâneos pode deixar dois links válidos (invalidar e emitir não são atômicos); aceito e registrado no ADR.

## Etapas

1. `domain/password-reset.repository.ts` (porta) + `infrastructure/pg-password-reset.repository.ts`.
2. `domain/password-reset-email.ts` (template en-US "Reset your password", só primeiro nome).
3. `application/forgot-password.use-case.ts` (lookup síncrono, entrega em background, erros logados sem token).
4. `interface/forgot-password.controller.ts` (`@Public()`, 200) e registro em `auth.module.ts` (importa `MailModule`).
5. Cliente: `pages/auth/forgot-password/*` e rota em `routes.tsx`.
6. Testes: unit (use case, email), e2e API (`test/forgot-password.e2e-spec.ts`), componente, Playwright (`e2e/forgot-password.spec.ts`).
7. Playwright sobe a API real (build + start) além do Vite.

## Arquivos-alvo

`apps/api/src/modules/auth/**` (arquivos acima), `apps/api/test/forgot-password.e2e-spec.ts`, `apps/app/src/pages/auth/forgot-password/**`, `apps/app/src/routes/routes.tsx`, `apps/app/e2e/forgot-password.spec.ts`, `apps/app/playwright.config.ts`, `apps/app/package.json` (devDeps `pg`, `@types/pg` para semear usuário no E2E).

## Riscos e edge cases

Múltiplos pedidos (último link vale), SMTP indisponível (resposta neutra, erro logado), email com caixa/espacos (normalizado), email malformado (400), sem sessão criada.

## Critérios de aceite e QA

Os da spec. Checklist: `npm run code:fix`, `types:check`, `test`, `test:e2e` (API e app, com infra local), `build`.
