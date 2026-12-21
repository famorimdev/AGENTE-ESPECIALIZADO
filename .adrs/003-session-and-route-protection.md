# ADR 003 — Sessão única em cookie opaco e proteção de rotas (guard global + layouts)

## Status

Aceito (2026-12-21)

## Decisões

- **Cookie `session` opaco** (32 bytes, base64url; HttpOnly, SameSite=Lax, `Secure` em produção, 7 dias). O token nunca vai ao JavaScript; o banco guarda só o SHA-256.
- **Sessão única**: `SessionRepository.replaceActive` revoga a sessão ativa e insere a nova numa transação serializada por usuário com `pg_advisory_xact_lock`; o índice parcial `sessions_one_active_per_user` (ADR 002) é a rede de segurança. Criações concorrentes resultam em exatamente uma sessão ativa (teste de integração).
- **`AuthGuard` global** (`APP_GUARD`): rotas privadas por padrão, `@Public()` explícito para exceções (`GET /`, `POST /auth/sign-out`). Erros: 401 `UNAUTHENTICATED` (ausente/desconhecida/expirada) ou `SESSION_REVOKED`; o cookie é limpo em ambos.
- **Sem `cookie-parser`**: leitura do header `Cookie` em helper próprio; escrita com `res.cookie`. Evita dependência e `@types/express`.
- **Sign-out idempotente** (`@Public()`, 204 sempre).
- **Cliente**: `react-router` com layouts `AuthLayout`/`AppLayout` que redirecionam conforme `SessionProvider` (TanStack Query, chave `["session"]`). 401 em qualquer query/mutation limpa o cache e a sessão, levando a `/auth/sign-in`. A API segue como fonte da verdade da autorização.

## Consequências

- Specs de fluxo (sign-up/in, reset) só chamam `SessionService.create/revokeAllForUser` e definem o cookie com `setSessionCookie`; novas rotas nascem privadas.
- Sessão fixa de 7 dias (renovação deslizante adiada). CSRF mitigado apenas por SameSite=Lax; token CSRF adiado.
- Lock advisory serializa criações do mesmo usuário (custo desprezível).
