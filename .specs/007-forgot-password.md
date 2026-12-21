---
title: Esqueci minha senha
status: draft
created: 2026-12-21
---

# Esqueci minha senha

> Permite pedir a redefinição de senha por email; se o email existir, a pessoa recebe um link para a página de reset.

## Contexto

Quem esquece a senha precisa de um caminho de recuperação seguro. Esta spec cobre o pedido e o envio do link; a troca de senha é a spec 008.

## Objetivo

Pessoa informa o email em `/auth/forgot-password`; se houver conta confirmada, recebe um email com o link `APP_URL/auth/reset-password?token=<token>`.

## Escopo

- **Dentro:** `POST /api/v1/auth/forgot-password`; página `/auth/forgot-password`; template do email "Reset your password"; tela de confirmação neutra.
- **Fora:** a redefinição em si (008), perguntas de segurança, recuperação por SMS.
- **Adiado:** rate limiting de pedidos.

## Necessidade de negócio

Reduz suporte e abandono de contas, mantendo a segurança contra enumeração e abuso.

## Critérios de aceite

- [ ] `POST /api/v1/auth/forgot-password` aceita `{ email }` (normalizado) e **sempre** retorna 200 `{ message: "If an account exists for this email, you will receive reset instructions shortly." }` para qualquer email bem formado, exista ou não.
- [ ] Email malformado: 400 `VALIDATION_ERROR`.
- [ ] Se existe conta **confirmada**: emite token `password_reset` (1h, uso único), invalida tokens de reset anteriores ainda abertos da mesma pessoa e envia o email com o link para `/auth/reset-password?token=...`.
- [ ] Se a conta existe mas **não está confirmada** ou não existe: nenhum email é enviado e a resposta é idêntica (corpo, status e ordem de grandeza de tempo).
- [ ] Falha no envio do email é logada e não altera a resposta.
- [ ] Página `/auth/forgot-password` com campo Email, estado de carregamento, tela de sucesso com a mensagem neutra e link de volta para `/auth/sign-in`.
- [ ] E2E: pedir reset → email chega no Inbucket com link para `/auth/reset-password?token=...`; email inexistente exibe a mesma tela de sucesso e não entrega email.
- [ ] Testes unitários, integração, E2E e QA verdes; UI acessível e responsiva.

## O que fazer

- Carregar `frontend-design` e `web-design-guidelines`.
- Marcar a rota `@Public()`; processar o envio de forma que o tempo de resposta não revele a existência da conta.

## O que não fazer

- Não indicar na resposta se o email existe.
- Não incluir a senha atual ou dados pessoais além do primeiro nome no email.
- Não criar sessão.

## Decisões

| Decisão              | Opção escolhida              | Racional                               |
| -------------------- | ---------------------------- | -------------------------------------- |
| Resposta             | Sempre 200 neutra            | Evita enumeração de contas             |
| Token anterior       | Invalidado ao emitir um novo | Só o link mais recente funciona        |
| Conta não confirmada | Sem email de reset           | A posse do email ainda não foi provada |
| TTL                  | 1 hora                       | Janela curta para reduzir risco        |

## Dependências

- `002-auth-foundation.md`, `003-session-and-route-protection.md`.

## Riscos e trade-offs

- Sem rate limiting, o endpoint pode ser usado para spam de emails; registrado no ADR e adiado.

## Edge cases e modos de falha

- Múltiplos pedidos seguidos: apenas o último token é válido.
- SMTP indisponível: resposta continua neutra; erro logado.

## Resultado (definição de pronto)

Pedido de reset entrega o email com link válido apenas quando cabível, sem vazar a existência da conta, com QA verde.

## Arquivos e diretórios envolvidos

- `apps/api/src/modules/auth/**` (use case `ForgotPassword`, template de email)
- `apps/app/src/pages/auth/forgot-password/**`, `apps/app/e2e/forgot-password.spec.ts`
