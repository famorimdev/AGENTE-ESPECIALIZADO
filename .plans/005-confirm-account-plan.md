# Plano — 005 Confirmação de conta e criação de sessão

## Objetivo

`POST /api/v1/auth/confirm-account` consome o token `email_confirmation`, confirma o email, cria a sessão (cookie) e responde o usuário; a página `/auth/confirm-account` dispara a chamada uma única vez e leva a `/app`.

## Escopo

Dentro: endpoint `@Public()`, caso de uso `ConfirmAccount`, `UserRepository.confirmEmail`, página, testes (unit, integração, e2e API, e2e browser). Fora: reenvio, email de nova sessão, página dedicada de token expirado.

## Premissas (sem entrevista; decididas pela spec)

- O token é consumido primeiro (atômico, `TokenService.consume`); só então o email é confirmado e a sessão criada. Falha entre consumir e criar a sessão deixa a conta sem sessão: a recuperação é novo sign-up (reemite token) ou forgot-password. Aceito: manter tudo numa transação exigiria acoplar os repositórios.
- Confirmação idempotente: `coalesce(email_confirmed_at, now)` preserva o timestamp original.
- Corpo ausente, malformado ou token longo demais (> 512) respondem o mesmo 400 `INVALID_TOKEN`.
- Usuário inexistente após consumir o token também vira `INVALID_TOKEN`.
- Cliente: o token é capturado em estado local e removido da URL (`replace`) logo após disparar a chamada; guarda por `useRef` evita dupla chamada no StrictMode. Retry só para falha de rede (o token não foi consumido).
- Sucesso grava o usuário em `SESSION_QUERY_KEY`, sem refetch, e navega com `replace`.

## Etapas

1. Domínio: `UserRepository.confirmEmail`; `PgUserRepository`.
2. Aplicação: `ConfirmAccountUseCase`.
3. Interface: `ConfirmAccountController`; wiring em `auth.module.ts`.
4. Cliente: `confirm-account.api.ts`, `confirm-account-page.tsx`, rota.
5. Testes e QA.

## Arquivos-alvo

- `apps/api/src/modules/auth/**` (domain/user, application/confirm-account.use-case, infrastructure/pg-user.repository, interface/confirm-account.controller, auth.module)
- `apps/api/test/confirm-account.e2e-spec.ts`
- `apps/app/src/pages/auth/confirm-account/**`, `apps/app/src/routes/routes.tsx`, `apps/app/e2e/confirm-account.spec.ts`

## Riscos e edge cases

- Chamadas concorrentes com o mesmo token: um 200, os demais 400.
- Sessão anterior é revogada por `SessionService.create`.
- `auth.module.ts` e `routes.tsx` são compartilhados com a spec 008: edições cirúrgicas.

## Critérios de aceite

Os da spec 005.

## Checklist de QA

- [x] `code:fix` (oxlint + oxfmt nos meus arquivos) · [x] `types:check` · [x] `test` · [x] `test:e2e` · [x] `build`
- Manual: cadastrar em `/auth/sign-up`, abrir o link do email em `http://127.0.0.1:54324`, cair em `/app` logado; reabrir o link e ver o erro.
