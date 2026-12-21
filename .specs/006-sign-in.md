---
title: Sign-in com email e senha
status: draft
created: 2026-12-21
---

# Sign-in com email e senha

> Autentica com email + senha, cria a sessão única, envia um email de nova sessão e leva a pessoa para a home.

## Contexto

Com contas confirmadas (spec 005), é preciso permitir o retorno à plataforma. Cada novo login deve notificar a pessoa por email, e o último login invalida os anteriores.

## Objetivo

Pessoa informa credenciais em `/auth/sign-in`; se válidas e a conta estiver confirmada, é redirecionada para `/app` e recebe um email informando a nova sessão.

## Escopo

- **Dentro:** `POST /api/v1/auth/sign-in`; página `/auth/sign-in` (com links para sign-up e forgot-password); template do email "New sign-in to your account".
- **Fora:** bloqueio por tentativas, MFA, "remember me", OAuth.
- **Adiado:** rate limiting/lockout de tentativas (risco registrado).

## Necessidade de negócio

Acesso seguro e transparente: a notificação por email permite que a pessoa perceba acessos indevidos.

## Critérios de aceite

- [ ] `POST /api/v1/auth/sign-in` aceita `{ email, password }` (email normalizado) e, em sucesso, cria a sessão via `SessionService` (revogando as anteriores), define o cookie e retorna 200 `{ id, firstName, lastName, email }`.
- [ ] Credenciais inválidas (email inexistente ou senha errada) retornam 401 `{ code: "INVALID_CREDENTIALS", message: "Invalid email or password." }` com a mesma resposta e tempo de processamento comparável (compara contra hash fictício quando o usuário não existe).
- [ ] Conta não confirmada com credenciais corretas: 403 `{ code: "EMAIL_NOT_CONFIRMED", message: "Confirm your email before signing in." }`, sem sessão.
- [ ] Após sucesso, envia email en-US com data/hora (UTC), IP e user agent, avisando que sessões anteriores foram encerradas e orientando a redefinir a senha caso não reconheça o acesso (link para `/auth/forgot-password`).
- [ ] Falha no envio do email não impede o login; o erro é logado.
- [ ] Login em duas máquinas: a primeira sessão passa a receber 401 `SESSION_REVOKED` (teste de integração).
- [ ] Página `/auth/sign-in` com Email, Password, erros acessíveis, estado de carregamento; sucesso navega para `/app`.
- [ ] Pessoa já logada que abre `/auth/sign-in` é redirecionada para `/app` (spec 003).
- [ ] E2E: sign-in → `/app` e email recebido no Inbucket.
- [ ] Testes unitários, integração, E2E e QA verdes; UI acessível e responsiva.

## O que fazer

- Carregar `frontend-design` e `web-design-guidelines`.
- Marcar a rota `@Public()` e reutilizar o validador de email e o serviço de sessão.

## O que não fazer

- Não diferenciar "email não existe" de "senha errada".
- Não enviar o email de nova sessão antes de a sessão ser criada com sucesso.
- Não logar senha.

## Decisões

| Decisão              | Opção escolhida                    | Racional                                                   |
| -------------------- | ---------------------------------- | ---------------------------------------------------------- |
| Email de nova sessão | A cada sign-in; não na confirmação | A confirmação já é notificada por seu próprio email        |
| Conta não confirmada | 403 explícito                      | Só revelado com a senha correta, sem vazamento a terceiros |
| Resposta de falha    | Única e neutra                     | Evita enumeração                                           |
| Envio do email       | Falha não bloqueia o login         | Disponibilidade acima da notificação                       |

## Dependências

- `003-session-and-route-protection.md`, `005-confirm-account.md`.

## Riscos e trade-offs

- Sem rate limiting, há exposição a força bruta até a spec de proteção; registrado no ADR.
- IP atrás de proxy exige configuração de `trust proxy` para ser confiável.

## Edge cases e modos de falha

- Email com maiúsculas/espaços: normalizado.
- Senha com mais de 72 caracteres: rejeitada como credencial inválida.
- Duas tentativas de login simultâneas: a regra de sessão única garante apenas uma ativa.

## Resultado (definição de pronto)

Sign-in funcional ponta a ponta, sessão única verificada e email de nova sessão entregue, com QA verde.

## Arquivos e diretórios envolvidos

- `apps/api/src/modules/auth/**` (use case `SignIn`, template de email)
- `apps/app/src/pages/auth/sign-in/**`, `apps/app/e2e/sign-in.spec.ts`
