---
title: Sign-up com email de confirmação
status: draft
created: 2026-12-21
---

# Sign-up com email de confirmação

> Permite criar conta com first name, last name, email e senha e envia um email com link de confirmação contendo token.

## Contexto

O cadastro é a porta de entrada da plataforma. A conta só passa a valer depois da confirmação por email (spec 005). Esta spec cobre a criação da conta pendente e o envio do email.

## Objetivo

Uma pessoa preenche `/auth/sign-up`, a conta é criada como não confirmada e ela recebe um email com link `APP_URL/auth/confirm-account?token=<token>`.

## Escopo

- **Dentro:** `POST /api/v1/auth/sign-up`; página `/auth/sign-up`; template do email de confirmação; estado de sucesso na UI ("check your email").
- **Fora:** confirmação do token (005), sign-in (006), reenvio do email de confirmação.
- **Adiado:** reenvio de confirmação, captcha, rate limiting.

## Necessidade de negócio

Captar novas contas garantindo que o email é válido e pertence à pessoa.

## Critérios de aceite

- [ ] `POST /api/v1/auth/sign-up` aceita `{ firstName, lastName, email, password }` e valida: nomes não vazios (máx. 80), email válido, senha conforme a política da spec 002.
- [ ] Sucesso retorna 201 `{ message: "Check your email to confirm your account." }`, sem dados da conta e **sem criar sessão nem cookie**.
- [ ] Cria `users` com `email_confirmed_at = null`, senha com bcrypt e email normalizado em minúsculas.
- [ ] Gera token `email_confirmation` (24h, uso único) e envia email em en-US com o link `APP_URL/auth/confirm-account?token=...`; o email tem versão HTML e texto.
- [ ] Email já cadastrado e **confirmado**: retorna a mesma resposta 201 neutra, não cria conta e não revela a existência (resposta idêntica em corpo e status).
- [ ] Email já cadastrado e **não confirmado**: retorna a mesma resposta 201 neutra e reemite o token (invalidando o anterior) com novo email.
- [ ] Payload inválido retorna 400 `{ code: "VALIDATION_ERROR", errors: [{ field, message }] }`.
- [ ] Falha no envio do email: a conta fica criada, a API retorna 201 e o erro é logado (sem token em claro); a pessoa pode se recadastrar com o mesmo email para reemitir o token.
- [ ] Página `/auth/sign-up` com campos First name, Last name, Email, Password, botão de submit com estado de carregamento, erros por campo, link para `/auth/sign-in` e tela de sucesso.
- [ ] Teste de integração prova que o token do email consome corretamente (via `TokenService`) e que nenhum token/senha em claro vai para log ou banco.
- [ ] Testes unitários, de integração, E2E (formulário → email no Inbucket) e QA verdes; UI acessível (labels, foco, `aria-describedby` nos erros) e responsiva.

## O que fazer

- Carregar `frontend-design` e `web-design-guidelines`.
- Validação de entrada com um único schema reutilizável (DTO) e mesma política de senha da spec 002 refletida na UI.
- Marcar a rota com `@Public()`.

## O que não fazer

- Não criar sessão no sign-up.
- Não revelar se o email já existe.
- Não logar senha nem token.

## Decisões

| Decisão              | Opção escolhida                                    | Racional                                              |
| -------------------- | -------------------------------------------------- | ----------------------------------------------------- |
| Email duplicado      | Resposta neutra idêntica                           | Evita enumeração de contas                            |
| Reemissão            | Re-sign-up de conta não confirmada reemite o token | Cobre email perdido sem criar endpoint de reenvio     |
| Falha de email       | Conta criada, erro logado                          | Não bloquear cadastro por falha transitória           |
| Confirmação de senha | Não há campo na tela de sign-up                    | Requisito lista apenas nome, sobrenome, email e senha |

## Dependências

- `002-auth-foundation.md`, `003-session-and-route-protection.md` (rotas/layouts públicos).

## Riscos e trade-offs

- Resposta neutra piora a UX de quem já tem conta; aceito em favor de segurança.
- Sem reenvio dedicado, a reemissão depende do re-sign-up.

## Edge cases e modos de falha

- Email com maiúsculas/espaços: normalizado.
- Duplo clique: o banco (email único) evita conta duplicada; a segunda chamada se comporta como email existente.
- Senha com mais de 72 caracteres: 400.

## Resultado (definição de pronto)

Fluxo sign-up → email recebido no Inbucket com link válido, comprovado por E2E, com QA verde.

## Arquivos e diretórios envolvidos

- `apps/api/src/modules/auth/**` (controller, use case `SignUp`, template de email)
- `apps/app/src/pages/auth/sign-up/**`, `apps/app/e2e/sign-up.spec.ts`
