# ADR 002 — Fundação de autenticação própria (Postgres, bcrypt, tokens hash, SMTP)

## Status

Aceito (2026-12-21)

## Decisões

- **Driver `pg`** (node-postgres) com `Pool` direto, sem ORM, injetado via `DATABASE_POOL` (`modules/shared`). Escolhido pela maturidade, tipos oficiais (`@types/pg`) e por ser o driver de referência das ferramentas Supabase/Postgres; `postgres` (porsager) foi descartado por não trazer ganho que justifique a diferença.
- **Tokens opacos** (32 bytes, base64url); só o SHA-256 é persistido. Consumo por `UPDATE ... WHERE used_at IS NULL AND expires_at > now AND type = ... RETURNING`: atômico, sem race. Erro único e genérico (`InvalidAuthTokenError`).
- **Sessão única** garantida por índice único parcial `sessions(user_id) WHERE revoked_at IS NULL`.
- **Email**: unicidade por `unique (lower(email))` e `check` de forma normalizada; aplicação normaliza com `normalizeEmail`. Sem `citext`.
- **Senha**: bcrypt custo 12; política única (8–72 bytes, letra e número) em `password-policy.ts`.
- **Email**: porta `MailSender` + `SmtpMailSender` (nodemailer); `MailService` loga só o assunto, nunca o corpo. Local: servidor de email da Supabase CLI com SMTP em `54325` (HTTP `54324`).
- RLS habilitado nas tabelas; a API acessa como owner.

## Consequências

- Specs seguintes só compõem `PasswordService`, `TokenService`, `MailService` e criam repositórios de `users`/`sessions`.
- Provedor de email de produção segue em aberto: basta nova implementação de `MailSender`.
- Testes de integração exigem `npm run infra:up` e `npm run db:migrate`.
