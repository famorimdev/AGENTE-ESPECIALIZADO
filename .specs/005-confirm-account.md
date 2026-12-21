---
title: Confirmação de conta e criação de sessão
status: draft
created: 2026-12-21
---

# Confirmação de conta e criação de sessão

> Ao clicar no link do email, o token é validado, a conta é confirmada, uma sessão é criada e a pessoa é levada para a home.

## Contexto

Fecha o fluxo de cadastro iniciado na spec 004: o link enviado leva a `/auth/confirm-account?token=...`, que precisa confirmar a conta e já autenticar a pessoa.

## Objetivo

Confirmar a conta por token de uso único e redirecionar para `/app` com sessão ativa.

## Escopo

- **Dentro:** `POST /api/v1/auth/confirm-account`; página `/auth/confirm-account` (lê o token da query, dispara a confirmação, mostra estados de carregamento/erro, redireciona).
- **Fora:** reenvio de confirmação; email de "new session" (a confirmação não o dispara).
- **Adiado:** página dedicada para token expirado com reenvio.

## Necessidade de negócio

Validar a posse do email e reduzir atrito, já que a pessoa entra logada sem digitar a senha de novo.

## Critérios de aceite

- [ ] `POST /api/v1/auth/confirm-account` recebe `{ token }`; o token precisa ser `email_confirmation`, válido, não expirado e não usado.
- [ ] Sucesso: define `email_confirmed_at`, consome o token, cria sessão via `SessionService` (revogando qualquer sessão anterior), define o cookie e retorna 200 `{ id, firstName, lastName, email }`.
- [ ] Token inválido, expirado, usado ou de outro tipo: 400 `{ code: "INVALID_TOKEN", message: "This link is invalid or has expired." }`, sem criar sessão.
- [ ] Segunda chamada com o mesmo token falha (uso único), inclusive em chamadas concorrentes.
- [ ] Conta já confirmada com token válido ainda não usado: confirma de forma idempotente e cria a sessão.
- [ ] Página `/auth/confirm-account` dispara a confirmação uma única vez (inclusive sob React StrictMode), mostra "Confirming your account…", e em sucesso navega para `/app`; em erro mostra mensagem e link para `/auth/sign-in` e `/auth/sign-up`.
- [ ] Ausência do parâmetro `token` mostra o erro sem chamar a API.
- [ ] E2E: sign-up → ler email no Inbucket → abrir link → chegar em `/app` logado.
- [ ] Testes unitários, integração, E2E e QA verdes; UI acessível (estado anunciado via `aria-live`) e responsiva.

## O que fazer

- Carregar `frontend-design` e `web-design-guidelines`.
- Marcar a rota como `@Public()`; usar `POST` (não `GET`) para a mutação, evitando confirmação por pré-busca de scanners de email.
- Remover o token da URL após o uso (`replace` no histórico).

## O que não fazer

- Não confirmar via `GET`.
- Não enviar o email de nova sessão aqui.
- Não vazar o motivo exato da invalidez do token.

## Decisões

| Decisão               | Opção escolhida              | Racional                                            |
| --------------------- | ---------------------------- | --------------------------------------------------- |
| Método HTTP           | `POST` disparado pela página | Scanners de email fazem `GET` e consumiriam o token |
| Sessão na confirmação | Criada automaticamente       | Requisito explícito                                 |
| Erro de token         | Mensagem única               | Não diferencia expirado de inválido                 |

## Dependências

- `003-session-and-route-protection.md`, `004-sign-up.md`.

## Riscos e trade-offs

- Quem perde o link expirado precisa refazer o sign-up para reemitir (sem reenvio dedicado).

## Edge cases e modos de falha

- Pessoa já logada em outra aba abre o link: sessão substitui a anterior (regra de sessão única).
- Falha de rede na página: mostra erro com opção de tentar novamente, sem consumir o token duas vezes.

## Resultado (definição de pronto)

Link do email confirma a conta, inicia sessão e leva a `/app`, comprovado por E2E, com QA verde.

## Arquivos e diretórios envolvidos

- `apps/api/src/modules/auth/**` (use case `ConfirmAccount`)
- `apps/app/src/pages/auth/confirm-account/**`, `apps/app/e2e/confirm-account.spec.ts`
