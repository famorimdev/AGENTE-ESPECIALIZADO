# Plano — 004 Sign-up com email de confirmação

## Objetivo

`POST /api/v1/auth/sign-up` cria a conta pendente (`email_confirmed_at = null`) e envia por email o link `APP_URL/auth/confirm-account?token=...`; página `/auth/sign-up` consome o endpoint.

## Escopo

Dentro: endpoint, DTO único de validação, caso de uso `SignUp`, repositório de usuários, reemissão de token, template de email (HTML + texto), página, testes (unit, integração, e2e API, e2e browser). Fora: confirmação do token (005), sign-in (006), reenvio dedicado, captcha e rate limiting.

## Premissas (sem entrevista; decididas pela spec)

- Email já existente (confirmado ou pendente) responde 201 idêntico; conta pendente reemite token e **não** sobrescreve senha/nome (evita sequestro de conta pendente por terceiro).
- A senha é hasheada antes de qualquer consulta, para equalizar o tempo de resposta (mitiga enumeração por timing).
- Sem biblioteca de validação nova: um parser tipado (`parseSignUp`) é o schema único; a UI espelha a política (apps/app não importa de apps/api).
- Falha de envio: erro logado só com `userId` e nome do erro; 201 mantido.
- `APP_URL` com fallback `http://localhost:5173`.

## Etapas

1. Domínio: `user.ts` (porta `UserRepository`), `sign-up.dto.ts` (schema/DTO).
2. Infra: `PgUserRepository` (`insert ... on conflict (lower(email)) do nothing`), `invalidateOutstanding` em `AuthTokenRepository`/`PgAuthTokenRepository`/`TokenService`.
3. Aplicação: template `emails/confirmation-email.ts`, `SignUpUseCase`.
4. Interface: `SignUpController` (`@Public()`, 201, 400 `VALIDATION_ERROR`); wiring em `auth.module.ts`.
5. Cliente: `ApiError.errors`; `sign-up.schema.ts`, `sign-up.api.ts`, `sign-up-page.tsx`; rota.
6. Testes e QA.

## Arquivos-alvo

- `apps/api/src/modules/auth/**` (domain/user, domain/sign-up.dto, application/sign-up.use-case, application/emails, infrastructure/pg-user.repository, interface/sign-up.controller, auth.module, auth-token port/repo/service)
- `apps/api/test/sign-up.e2e-spec.ts`
- `apps/app/src/pages/auth/sign-up/**`, `apps/app/src/lib/api.ts`, `apps/app/src/routes/routes.tsx`, `apps/app/e2e/sign-up.spec.ts`

## Riscos e edge cases

- Duplo clique/concorrência: o índice único decide; o perdedor segue o caminho "email existente".
- Email com maiúsculas/espaços: normalizado. Senha > 72 bytes: 400.
- Arquivos compartilhados com a spec 007 (`auth.module.ts`, `routes.tsx`): edições cirúrgicas.

## Critérios de aceite

Os da spec 004 (todos os itens), incluindo "token do email consome via `TokenService`" e "nenhum token/senha em claro em log ou banco".

## Checklist de QA

- [x] `code:fix` (oxlint + oxfmt) · [x] `types:check` · [x] `test` · [x] `test:e2e` · [x] `build`
- Manual: abrir `/auth/sign-up`, cadastrar, ver o email em `http://127.0.0.1:54324`, repetir o email e comparar respostas.
