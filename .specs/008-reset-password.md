---
title: Redefinição de senha
status: draft
created: 2026-12-21
---

# Redefinição de senha

> Página e endpoint para definir uma nova senha a partir do token recebido por email, com confirmação de senha, email de sucesso e redirecionamento para o sign-in.

## Contexto

Conclui o fluxo iniciado na spec 007: o link do email leva a `/auth/reset-password?token=...`, onde a pessoa define a nova senha.

## Objetivo

Trocar a senha com um token válido, encerrar todas as sessões ativas, avisar por email e levar a pessoa a `/auth/sign-in`.

## Escopo

- **Dentro:** `POST /api/v1/auth/reset-password`; página `/auth/reset-password` (token da query, campos New password e Confirm password); template do email "Your password was changed".
- **Fora:** login automático após o reset; troca de senha logado (fluxo de configurações); histórico de senhas.
- **Adiado:** bloqueio de reuso de senhas antigas.

## Necessidade de negócio

Permitir recuperação segura da conta, notificando a pessoa para detectar trocas indevidas.

## Critérios de aceite

- [ ] `POST /api/v1/auth/reset-password` aceita `{ token, password, passwordConfirmation }`; `password` e `passwordConfirmation` devem ser iguais, senão 400 `VALIDATION_ERROR` no campo `passwordConfirmation`, e a senha segue a política da spec 002.
- [ ] Token deve ser `password_reset`, válido, não expirado e não usado; caso contrário 400 `INVALID_TOKEN` ("This link is invalid or has expired.").
- [ ] Sucesso: atualiza `password_hash` (bcrypt), consome o token, **revoga todas as sessões da pessoa**, não cria sessão nova, retorna 204 e envia o email de sucesso en-US (com data/hora UTC e link para `/auth/forgot-password` caso não tenha sido a pessoa).
- [ ] O token não pode ser reutilizado, inclusive em chamadas concorrentes (só uma tem sucesso).
- [ ] A conta confirmada continua confirmada; reset não confirma conta não confirmada (essa só recebe token via fluxo da 007, que não o emite, portanto o caso é rejeitado com `INVALID_TOKEN`).
- [ ] Página `/auth/reset-password` lê `token` da URL e exibe os campos New password e Confirm password com validação de coincidência no cliente (e mensagens vindas da API), indicador da política de senha, estado de carregamento.
- [ ] Sucesso na UI navega para `/auth/sign-in` com aviso de que a senha foi alterada; token ausente ou inválido mostra erro com link para `/auth/forgot-password`.
- [ ] Falha no envio do email de sucesso não desfaz a troca; erro logado.
- [ ] E2E completo: forgot-password → email → reset → sign-in com a nova senha funciona e a antiga falha.
- [ ] Testes unitários, integração, E2E e QA verdes; UI acessível e responsiva.

## O que fazer

- Carregar `frontend-design` e `web-design-guidelines`.
- Marcar a rota `@Public()`; executar troca de senha, consumo do token e revogação de sessões em uma única transação.
- Remover o token da URL após carregar a página (`replace` no histórico) sem perdê-lo do estado do formulário.

## O que não fazer

- Não logar a pessoa automaticamente.
- Não aceitar o token na query string da API (apenas no corpo).
- Não vazar o motivo exato da invalidez do token.

## Decisões

| Decisão              | Opção escolhida              | Racional                                          |
| -------------------- | ---------------------------- | ------------------------------------------------- |
| Sessões após reset   | Todas revogadas              | Se a senha vazou, o acesso do atacante também cai |
| Pós-sucesso          | Navegar ao sign-in           | Requisito explícito                               |
| Confirmação de senha | Validada no cliente e na API | Nunca confiar só no cliente                       |
| Atomicidade          | Transação única              | Evita token consumido sem senha trocada           |

## Dependências

- `007-forgot-password.md`, `003-session-and-route-protection.md`, `002-auth-foundation.md`.

## Riscos e trade-offs

- Token na URL pode aparecer em histórico/logs de proxy; mitigado por TTL curto, uso único e remoção da URL após carregar.

## Edge cases e modos de falha

- Senhas diferentes: erro no campo de confirmação, nenhuma chamada consome o token.
- Token expirado enquanto a pessoa digita: API retorna `INVALID_TOKEN` e a UI oferece novo pedido.
- Nova senha igual à antiga: aceita (sem histórico de senhas por ora).

## Resultado (definição de pronto)

Fluxo completo de recuperação funciona ponta a ponta, sessões antigas encerradas e emails entregues, com QA verde.

## Arquivos e diretórios envolvidos

- `apps/api/src/modules/auth/**` (use case `ResetPassword`, template de email)
- `apps/app/src/pages/auth/reset-password/**`, `apps/app/e2e/reset-password.spec.ts`
