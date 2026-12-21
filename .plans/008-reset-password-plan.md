# Plano 008 — Redefinição de senha

Spec: `.specs/008-reset-password.md`. Dependências: 002 (PasswordService, política de senha, TokenService, MailModule), 003 (guard global `@Public()`, SessionService, layouts) e 007 (link `/auth/reset-password?token=...`).

## Objetivo

`POST /api/v1/auth/reset-password` (`{ token, password, passwordConfirmation }` -> 204) troca a senha de forma atômica, consome o token e revoga todas as sessões; envia o email "Your password was changed". Página `/auth/reset-password` com campos New/Confirm password, indicador da política, loading e erro de link inválido.

## Escopo

Dentro: endpoint, use case, porta/repositório transacional, template do email, página, testes (unit, e2e API, componente, Playwright). Fora: login automático, troca logado, histórico de senhas.

## Premissas (sem entrevista; decididas pela spec)

- Transação única em um repositório próprio (`PasswordChangeRepository`): consome token (`UPDATE ... WHERE used_at IS NULL AND expires_at > now`), atualiza `password_hash` só de conta confirmada e revoga sessões. `TokenService.consume` não serve porque usa o pool fora da transação.
- Hash bcrypt calculado antes de abrir a transação (não segura conexão) e também antes de saber se o token é válido (evita diferença de tempo token válido/inválido).
- Validação de campos antes do consumo: confirmação divergente ou política violada devolve 400 `VALIDATION_ERROR` sem queimar o token. Token ausente/vazio = `INVALID_TOKEN`.
- Conta não confirmada com token `password_reset` (não deveria existir): rollback e `INVALID_TOKEN`; reset nunca confirma conta.
- Email de sucesso enviado após o commit, aguardado com try/catch: falha só é logada.
- Sucesso na UI: `navigate("/auth/sign-in", { replace, state: { passwordChanged: true } })`; o aviso visual será renderizado pela spec 006 (hoje sign-in é placeholder).
- Token sai da URL com `navigate(pathname, { replace: true })` e fica em estado do componente.

## Etapas

1. `domain/reset-password.dto.ts`, `domain/password-changed-email.ts`, `domain/password-change.repository.ts`.
2. `infrastructure/pg-password-change.repository.ts`.
3. `application/reset-password.use-case.ts`, `interface/reset-password.controller.ts` (`@Public()`, 204), registro em `auth.module.ts`.
4. Cliente: `pages/auth/reset-password/*` e rota em `routes.tsx`.
5. Testes: unit (dto, email, use case), e2e API (`test/reset-password.e2e-spec.ts`), componente, Playwright (`e2e/reset-password.spec.ts`).

## Arquivos-alvo

`apps/api/src/modules/auth/**` (arquivos acima), `apps/api/test/reset-password.e2e-spec.ts`, `apps/app/src/pages/auth/reset-password/**`, `apps/app/src/routes/routes.tsx`, `apps/app/e2e/reset-password.spec.ts`.

## Riscos e edge cases

Concorrência no mesmo token (só um 204), token expirado durante digitação (INVALID_TOKEN -> oferece novo pedido), senhas diferentes (nenhuma chamada), nova senha igual à antiga (aceita), token na query da API (ignorado, INVALID_TOKEN).

## Critérios de aceite e QA

Os da spec. Checklist: `npm run code:fix`, `types:check`, `test`, `test:e2e`, `build`.
