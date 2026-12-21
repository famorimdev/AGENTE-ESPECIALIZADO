---
title: Fundação de autenticação (schema, tokens, senha e email)
status: draft
created: 2026-12-21
---

# Fundação de autenticação (schema, tokens, senha e email)

> Entrega a base compartilhada por todas as features de auth: tabelas, serviços de senha e de token, módulo de email e a política de senha. Sem endpoints públicos.

## Contexto

Sign-up, confirmação, sign-in, sessão, forgot e reset password dependem das mesmas peças: usuário, sessão, tokens de uso único, hash de senha e envio de email. Centralizá-las evita duplicação (DRY) e permite que as specs seguintes sejam pequenas. A auth é própria (Postgres + bcrypt), com o Supabase local apenas como banco.

## Objetivo

Prover, em `apps/api`, o módulo `auth` (camadas `domain`/`application`/`infrastructure`) e `mail`, com migração aplicável via `npm run db:migrate` e serviços cobertos por testes.

## Escopo

- **Dentro:**
  - Migração SQL com `users`, `sessions` e `auth_tokens`.
  - `PasswordService` (bcrypt, custo 12) e política de senha.
  - `TokenService` (gera token opaco, guarda apenas o hash SHA-256, verifica expiração e uso único).
  - `MailModule` com `MailService` (nodemailer/SMTP), templates en-US base (layout comum) e SMTP local via Inbucket do Supabase.
  - Variáveis de ambiente: `APP_URL`, `MAIL_*`.
- **Fora:** endpoints, páginas, guard e cookie (spec 003), conteúdo específico dos emails de cada fluxo (cada spec cria o seu template).
- **Adiado:** provedor de email de produção (em aberto), rate limiting, MFA.

## Necessidade de negócio

Segurança e consistência: senhas e tokens armazenados corretamente desde o início, e uma única implementação de email e token reutilizada em todos os fluxos.

## Critérios de aceite

- [ ] Migração `supabase/migrations/<timestamp>_auth_schema.sql` aplica com `npm run db:migrate` sem erro.
- [ ] `users`: `id uuid pk`, `first_name`, `last_name`, `email` (único, case-insensitive via `citext` ou índice em `lower(email)`), `password_hash`, `email_confirmed_at timestamptz null`, `created_at`, `updated_at`.
- [ ] `sessions`: `id uuid pk`, `user_id fk`, `token_hash` único, `expires_at`, `revoked_at null`, `user_agent`, `ip`, `created_at`; **índice único parcial em `user_id` onde `revoked_at is null`**, garantindo no banco uma única sessão ativa por pessoa.
- [ ] `auth_tokens`: `id uuid pk`, `user_id fk`, `type` (`email_confirmation` | `password_reset`), `token_hash` único, `expires_at`, `used_at null`, `created_at`.
- [ ] `PasswordService.hash/compare` usa bcrypt; teste prova que o hash não contém a senha e que `compare` aceita/rejeita corretamente.
- [ ] Política de senha implementada em um único validador reutilizável: mínimo 8 e máximo 72 caracteres (limite do bcrypt), ao menos uma letra e um número.
- [ ] `TokenService.issue(userId, type, ttl)` retorna o token em claro (≥ 32 bytes aleatórios, base64url) e persiste somente o hash; `consume(token, type)` falha para token inexistente, expirado, já usado ou de tipo diferente, e marca `used_at` de forma atômica (consumir duas vezes concorrentemente só tem sucesso uma vez).
- [ ] TTLs padrão configuráveis: confirmação 24h, reset 1h.
- [ ] `MailService.send({ to, subject, html, text })` entrega no Inbucket local; teste de integração verifica o recebimento.
- [ ] `.env.example` documenta `APP_URL`, `MAIL_FROM`, `MAIL_SMTP_HOST`, `MAIL_SMTP_PORT`.
- [ ] Nenhum token ou senha em claro aparece em logs.
- [ ] QA (`code:fix`, `types:check`, `test`, `test:e2e`, `build`) verde.

## O que fazer

- Seguir TDD: testes dos serviços antes da implementação.
- Estruturar `apps/api/src/modules/auth` e `apps/api/src/modules/mail` em camadas conforme `DEVELOPMENT.md`; lógica realmente compartilhada em `modules/shared`.
- Acesso ao banco via cliente Postgres direto, sem ORM (alinhado a `ARCHITECTURE.md`); a escolha do driver (`pg` ou `postgres`) é registrada em ADR.
- Confirmar a porta SMTP do Inbucket em `supabase/config.jsonc` e documentá-la em `supabase/README.md`.

## O que não fazer

- Não armazenar token de sessão ou de email em claro.
- Não criar controllers nem rotas.
- Não usar o Supabase Auth.

## Decisões

| Decisão                | Opção escolhida               | Racional                                       |
| ---------------------- | ----------------------------- | ---------------------------------------------- |
| Auth                   | Própria (Postgres + bcrypt)   | Controle da regra de sessão única e dos emails |
| Armazenamento de token | Hash SHA-256 do token opaco   | Vazamento do banco não expõe tokens válidos    |
| Sessão única           | Índice único parcial no banco | Garantia atômica, imune a race condition       |
| Hash de senha          | bcrypt custo 12               | Já instalado e previsto na stack               |
| Email                  | nodemailer via SMTP           | Agnóstico de provedor; Inbucket em dev         |
| Case do email          | Normalizar para minúsculas    | Evita contas duplicadas                        |

## Dependências

- `001-api-v1-and-language-conventions.md`.
- Supabase local (Postgres + Inbucket), `bcrypt`, `nodemailer` (nova), driver Postgres (novo).

## Riscos e trade-offs

- Provedor de email de produção indefinido: o `MailService` é uma abstração fina para permitir trocar sem mudar chamadores.
- bcrypt trunca senhas acima de 72 bytes: tratado com limite máximo na política.

## Edge cases e modos de falha

- SMTP indisponível: `MailService` lança erro tipado; cada fluxo decide se falha ou ignora (definido nas specs seguintes).
- Emails com maiúsculas/espaços: normalizados (`trim` + minúsculas) antes de qualquer consulta.
- Token com tipo trocado (ex.: usar token de reset para confirmar): rejeitado.

## Resultado (definição de pronto)

Migração aplicada, serviços testados (unidade + integração com banco e Inbucket) e documentação de variáveis atualizada.

## Arquivos e diretórios envolvidos

- `supabase/migrations/*_auth_schema.sql`, `supabase/README.md`
- `apps/api/src/modules/auth/**`, `apps/api/src/modules/mail/**`, `apps/api/src/modules/shared/**`
- `apps/api/package.json`, `.env.example`
