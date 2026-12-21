---
title: Sessão única e proteção de rotas (/auth público, /app privado)
status: draft
created: 2026-12-21
---

# Sessão única e proteção de rotas (/auth público, /app privado)

> Implementa o ciclo de vida da sessão (criar, validar, revogar) com a regra de uma única sessão válida por pessoa, o guard da API e o roteamento do cliente com `/auth/*` público e `/app/*` privado.

## Contexto

Sign-up (via confirmação), sign-in e reset precisam criar ou invalidar sessões, e todas as páginas fora de `/auth/*` são privadas. Esta spec entrega esse mecanismo uma vez só, para as specs de fluxo apenas o consumirem.

## Objetivo

- Criar uma sessão invalida a anterior da mesma pessoa (a última sessão é a válida).
- Rotas de API privadas exigem sessão válida; páginas `/app/*` redirecionam para `/auth/sign-in` sem sessão; páginas `/auth/*` redirecionam para `/app` com sessão.

## Escopo

- **Dentro:**
  - `SessionService`: `create(userId, meta)`, `validate(token)`, `revoke(sessionId)`, `revokeAllForUser(userId)`.
  - Cookie `session` (HttpOnly, SameSite=Lax, `Secure` em produção, expira em 7 dias).
  - `AuthGuard` global (rotas privadas por padrão) e decorator `@Public()`.
  - Endpoints: `GET /api/v1/auth/session` (usuário atual) e `POST /api/v1/auth/sign-out`.
  - Cliente: roteador (`react-router`), layouts `AuthLayout` (`/auth/*`) e `AppLayout` (`/app/*`), `SessionProvider` com TanStack Query, página home `/app` (placeholder com nome da pessoa e botão de sign-out), redirecionamento `/` → `/app`, 404.
  - Placeholders das rotas `/auth/sign-in`, `/auth/sign-up`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/confirm-account` (conteúdo real nas specs seguintes).
- **Fora:** formulários e endpoints de sign-up/sign-in/reset; refresh token; "lembrar de mim"; listagem de dispositivos.
- **Adiado:** renovação deslizante de sessão.

## Necessidade de negócio

Requisito explícito: apenas uma sessão válida por pessoa, e separação clara entre áreas públicas e privadas. Reduz risco de uso simultâneo de credenciais e define o contrato de acesso de toda a plataforma.

## Critérios de aceite

- [ ] `create` revoga (`revoked_at`) qualquer sessão ativa anterior e cria a nova numa única transação; teste prova que duas criações concorrentes deixam exatamente uma sessão ativa.
- [ ] Token de sessão (≥ 32 bytes aleatórios) vai ao cliente só no cookie; o banco guarda apenas o hash.
- [ ] `validate` rejeita token inexistente, revogado ou expirado.
- [ ] Rota sem `@Public()` retorna 401 `{ code: "UNAUTHENTICATED" }` sem cookie válido; com a sessão antiga (após novo login em outra máquina) retorna 401 `SESSION_REVOKED`.
- [ ] `GET /api/v1/auth/session` retorna `{ id, firstName, lastName, email }` com sessão válida e 401 sem ela.
- [ ] `POST /api/v1/auth/sign-out` revoga a sessão atual, limpa o cookie e retorna 204.
- [ ] Cliente: acessar `/app` sem sessão redireciona para `/auth/sign-in`; acessar `/auth/*` com sessão redireciona para `/app`; `/` redireciona conforme a sessão.
- [ ] Quando a API devolve 401 durante o uso, o cliente limpa o estado de sessão e leva a `/auth/sign-in`.
- [ ] Sign-out na home leva a `/auth/sign-in`.
- [ ] E2E (Playwright) cobre os redirecionamentos; testes de API cobrem guard, sessão única e sign-out.
- [ ] UI acessível e responsiva, tema claro e paleta de `DESIGN.md`.
- [ ] QA verde.

## O que fazer

- Carregar `frontend-design` e `web-design-guidelines` para o trabalho de UI (regra de `.docs/AGENTS.md`).
- Registrar `AuthGuard` como `APP_GUARD` global para que rotas novas nasçam privadas.
- Mensagens de erro e textos de UI em en-US.

## O que não fazer

- Não expor o token de sessão ao JavaScript (nada de `localStorage`).
- Não implementar sign-in/sign-up aqui.
- Não confiar no estado do cliente para autorização; a API é a fonte da verdade.

## Decisões

| Decisão               | Opção escolhida                                | Racional                                               |
| --------------------- | ---------------------------------------------- | ------------------------------------------------------ |
| Transporte da sessão  | Cookie HttpOnly opaco                          | Protege contra XSS; revogação imediata no servidor     |
| Sessão única          | Revogar anteriores + índice parcial (spec 002) | Regra de negócio garantida no banco                    |
| Segurança de rotas    | Guard global com `@Public()` explícito         | Seguro por padrão                                      |
| Roteamento no cliente | `react-router`                                 | Padrão do ecossistema React, suporta layouts e loaders |
| Expiração             | 7 dias fixos                                   | Simples; renovação adiada                              |

## Dependências

- `002-auth-foundation.md`; `001-api-v1-and-language-conventions.md` (proxy, `apiFetch`).
- Nova biblioteca: `react-router`; `cookie-parser` (ou equivalente do Nest).

## Riscos e trade-offs

- CSRF: `SameSite=Lax` mitiga o caso comum; proteção por token CSRF fica adiada e registrada no ADR.
- Sessão fixa de 7 dias sem renovação força novo login semanal.

## Edge cases e modos de falha

- Cookie adulterado ou token desconhecido: 401 e cookie limpo.
- Pessoa loga em duas máquinas: a primeira recebe `SESSION_REVOKED` na próxima requisição e é levada ao sign-in.
- Sign-out sem sessão: idempotente (204).
- Falha de banco ao validar: 500 sem vazar detalhes.

## Resultado (definição de pronto)

Sessão única comprovada por teste, rotas públicas/privadas protegidas na API e no cliente, home `/app` funcional.

## Arquivos e diretórios envolvidos

- `apps/api/src/modules/auth/**` (session service, guard, controller), `apps/api/src/main.ts`
- `apps/app/src/main.tsx`, `apps/app/src/routes/**`, `apps/app/src/features/session/**`, `apps/app/src/pages/**`
- `apps/api/test/**`, `apps/app/e2e/**`
