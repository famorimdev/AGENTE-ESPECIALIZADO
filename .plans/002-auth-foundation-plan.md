# Plano — 002-auth-foundation

## Objetivo

Base compartilhada de auth em `apps/api`: schema (`users`, `sessions`, `auth_tokens`), `PasswordService`, política de senha, `TokenService` (hash SHA-256, uso único atômico) e `MailModule` (SMTP/nodemailer). Sem endpoints.

## Premissas (sem entrevista; decididas a partir da spec)

- Driver Postgres: `pg` (Pool), sem ORM. Conexão por `DATABASE_URL` (default Supabase local `127.0.0.1:54322`).
- Unicidade de email via índice `unique (lower(email))` + `check (email = lower(btrim(email)))` (evita depender de `citext`/schema `extensions`).
- Consumo atômico: um único `UPDATE ... WHERE used_at IS NULL AND expires_at > now RETURNING`.
- Porta SMTP local: a CLI do Supabase expõe o servidor de email (imagem Mailpit/Inbucket) em `local_smtp.smtp_port`, que estava comentada; habilitada em `54325`. HTTP/API em `54324`.
- Testes de integração usam o sufixo `.integration.spec.ts` (rodam em `npm test`, exigem `infra:up` + `db:migrate`).
- RLS habilitado nas três tabelas (a API conecta como owner, que ignora RLS; bloqueia PostgREST/anon).
- TTL padrão 24h/1h, sobrescrevível por parâmetro ou env (`AUTH_*_TTL_SECONDS`).
- Erro de token é genérico (`InvalidAuthTokenError`), sem distinguir motivo.

## Etapas

1. Migração `supabase/migrations/20261221000000_auth_schema.sql` e aplicação com `npm run db:migrate`.
2. Dependências: `pg`, `nodemailer` (+ `@types`).
3. TDD: política de senha, `PasswordService`, `TokenService` (repositório em memória), TTL, template de email, `MailService`.
4. Infra: `PgAuthTokenRepository`, `SmtpMailSender`, `DatabaseModule` (shared), módulos Nest registrados no `AppModule`.
5. Testes de integração: concorrência de `consume`, índice de sessão única, entrega no Mailpit/Inbucket.
6. `.env.example`, `supabase/config.jsonc` (smtp_port), `supabase/README.md`; ADR 002.
7. QA gates.

## Arquivos-alvo

`supabase/migrations/*_auth_schema.sql`, `supabase/config.jsonc`, `supabase/README.md`, `apps/api/src/modules/{auth,mail,shared}/**`, `apps/api/src/app.module.ts`, `apps/api/package.json`, `package-lock.json`, `.env.example`.

## Riscos / edge cases

- bcrypt trunca em 72 bytes: política limita por bytes. SMTP indisponível: `MailDeliveryError` tipado. Token de tipo trocado: rejeitado sem queimar o token.

## Critérios de aceite e QA

Conforme spec; `code:fix`, `types:check`, `test`, `test:e2e`, `build` verdes.
