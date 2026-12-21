# Plano — 006 Sign-in com email e senha

## Objetivo

`POST /api/v1/auth/sign-in` valida credenciais, cria a sessão única (cookie), responde o usuário e envia o email "New sign-in to your account"; a página `/auth/sign-in` consome o endpoint e leva a `/app`.

## Escopo

Dentro: endpoint `@Public()`, `SignInUseCase`, `UserRepository.findCredentialsByEmail`, template do email, página (com aviso `passwordChanged` vindo da spec 008), testes (unit, integração, e2e API, e2e browser). Fora: rate limiting/lockout, MFA, remember me, OAuth.

## Premissas (sem entrevista; decididas pela spec)

- Payload: email normalizado (trim + lower); email malformado/ausente ou senha vazia -> 400 `VALIDATION_ERROR` (só formato, sem pistas sobre credenciais). Política de senha NÃO é aplicada no sign-in.
- Sempre roda um `bcrypt.compare`: contra o hash real ou contra um hash fictício (criado uma vez, em cache) quando o usuário não existe. Senha > 72 bytes roda o compare e falha como `INVALID_CREDENTIALS`.
- 403 `EMAIL_NOT_CONFIRMED` só com a senha correta.
- O email é enviado após a sessão existir, aguardado dentro de try/catch; falha só é logada (userId e nome do erro, nunca segredos).
- IP via `request.ip`; `trust proxy` fora de escopo (risco registrado no ADR).
- Cliente: sucesso grava o usuário em `SESSION_QUERY_KEY` e navega para `/app` com `replace`. Erros 401/403 viram `role="alert"` com a mensagem da API; 400 vira erro por campo. Requisito da 008: `location.state.passwordChanged === true` exibe `role="status"` "Your password was changed. Sign in with your new password."
- `AuthPlaceholderPage` ficou sem uso e foi removida.

## Etapas

1. Domínio: `UserRepository.findCredentialsByEmail`, `sign-in.dto`, `new-sign-in-email`.
2. Aplicação: `SignInUseCase`.
3. Infra/Interface: `PgUserRepository`, `SignInController`, wiring em `auth.module.ts`.
4. Cliente: `sign-in.api/schema/page`, rota, remoção do placeholder.
5. Testes e QA.

## Arquivos-alvo

- `apps/api/src/modules/auth/**` (domain/user, domain/sign-in.dto, domain/new-sign-in-email, application/sign-in.use-case, infrastructure/pg-user.repository, interface/sign-in.controller, auth.module, fake em sign-up.use-case.spec)
- `apps/api/test/sign-in.e2e-spec.ts`
- `apps/app/src/pages/auth/sign-in/**`, `apps/app/src/routes/routes.tsx`, `apps/app/e2e/sign-in.spec.ts`

## Riscos e edge cases

- Sem rate limiting: força bruta possível até spec de proteção.
- Logins simultâneos: `replaceActive` serializa por usuário; só uma sessão ativa.
- Nova implementação de `UserRepository` precisa de `findCredentialsByEmail`.

## Critérios de aceite

Os da spec 006.

## Checklist de QA

- [x] `code:fix` (oxlint/oxfmt nos meus arquivos) · [x] `types:check` · [x] `test` · [x] `test:e2e` · [x] `build`
- Manual: criar conta confirmada, entrar em `/auth/sign-in`, ver o email em `http://127.0.0.1:54324`; entrar em outro navegador e ver a primeira sessão cair com 401 `SESSION_REVOKED`.
