# Plano: refatoração das vertical slices para arquitetura em camadas (hexagonal)

Base: `./.plans/vertical-slice-refactor-audit.md` e `.claude/skills/refactor-slices/SKILL.md` (Arquitetura-alvo). Este documento não altera código; é o plano para aprovação.

Caminhos relativos a `apps/api/src/modules/` salvo indicação. Specs/e2e: `apps/api/src` e `apps/api/test`. Gerenciador de pacotes: **npm** (não bun). Persistência: repositórios `pg-*` (sem Drizzle). "DTOs" são parsers escritos à mão (não há class-validator) e vão para `interface/`.

## 1. Objetivo

Reorganizar `auth` (layer-first hoje) em vertical slices, cada uma com `application/ domain/ infrastructure/ interface/`:

- controller -> request handler (1 endpoint = 1 classe, método `handle()`);
- fluxo -> use-case (1 fluxo = 1 classe, método `execute()`), 1:1 com o handler;
- infra (`bcrypt`, `node:crypto`, `process.env`, SQL, fila em memória) fora de `application`/`domain`, atrás de ports (`abstract class`);
- parsers de request em `interface/`.

Restrição central: **zero mudança de comportamento** (rotas, status, códigos de erro, mensagens, timings anti-enumeração).

## 2. Escopo

Dentro: slices `sign-up`, `confirm-account`, `sign-in`, `forgot-password`, `reset-password`, `session` (+ `AuthGuard`, `@Public`, `@CurrentSession`), `sign-out`; módulo `mail`; `shared`; `auth.module.ts`, `app.module.ts`, `app.controller.ts`; specs unitárias/integração e e2e (`apps/api/test`) afetados; atualização de `.docs/DEVELOPMENT.md` (`[planejado]` -> `[implementado]`) e ADR 009.

Fora: mudanças de comportamento (ver decisões D8 a D11), frontend, migrações de banco, novas features.

## 3. Arquitetura-alvo

### 3.1 Convenções

- `modules/shared/`: o que é **cross-módulo** (hoje: auth, mail). `modules/auth/shared/`: o que é **comum às slices de auth** (usuário, token, sessão, hash de senha, cookie, `@Public`).
- Portas = `abstract class` (token de DI em runtime; nunca `interface` nem `import type` para algo injetado: o DI do Nest com SWC/`emitDecoratorMetadata` quebra em silêncio).
- Imports mantêm extensão `.js` (ESM).
- Dependência: `interface -> application -> domain`; `infrastructure -> domain`. Slice não importa de outra slice; importa só de `auth/shared` e `modules/shared`.
- `TokenService` e `SessionService` **não viram use-cases** (são blocos reutilizados por vários fluxos; use-case chamando use-case quebraria o 1:1). Viram **serviços de domínio** em `auth/shared/domain` (`AuthTokenManager`, `SessionManager`) que dependem só de ports. Só `ValidateSessionUseCase` (guard) e `SignOutUseCase` são use-cases novos.

### 3.2 Árvore final completa

```
apps/api/src/
  app.module.ts                         # inalterado (compõe DatabaseModule, AuthModule, MailModule)
  app.controller.ts                     # alterado: import de Public
  app.controller.spec.ts                # inalterado
  modules/
    shared/
      application/.gitkeep              # vazia por design
      domain/
        normalize-email.ts (+ .spec.ts)             # inalterado
        app-url.provider.ts                         # port AppUrlProvider { get(): string }
        background-tasks.ts                         # port BackgroundTasks { run(task, onError): void; whenIdle(): Promise<void> }
      infrastructure/
        database.module.ts                          # inalterado
        env-app-url.provider.ts (+ .spec.ts)        # process.env.APP_URL ?? "http://localhost:5173", lido a cada chamada
        in-memory-background-tasks.ts (+ .spec.ts)  # Set inFlight, whenIdle
      interface/
        validation.ts                               # FieldError, ParseResult, EMAIL_MAX_LENGTH, EMAIL_PATTERN, LENIENT_EMAIL_PATTERN
    mail/
      mail.module.ts                    # inalterado (default D4)
      application/mail.service.ts (+ .spec.ts)      # inalterado (default D4)
      domain/mail.ts, base-template.ts (+ .spec.ts) # inalterados
      infrastructure/smtp-mail.sender.ts (+ integration spec)  # inalterado
      interface/.gitkeep                            # vazia por design (sem endpoint)
    auth/
      auth.module.ts                    # composition root único (D3)
      shared/
        application/.gitkeep            # vazia por design
        domain/
          user.ts                       # tipos (UserRecord, ConfirmedUser, UserCredentials, NewUser)
          user.repository.ts            # port UserRepository
          password-policy.ts (+ .spec.ts)
          password-hasher.ts            # port PasswordHasher { hash, compare }
          token-generator.ts            # port TokenGenerator { generate(): string }
          token-hasher.ts               # port TokenHasher { hash(token): string }
          token-ttl-resolver.ts         # port TokenTtlResolver { ttlMs(type): number }
          auth-token.ts                 # AUTH_TOKEN_TYPES, DEFAULT_TOKEN_TTL_MS, ConsumedAuthToken, InvalidAuthTokenError
          auth-token.repository.ts      # port AuthTokenRepository
          auth-token-manager.ts (+ .spec.ts)   # ex-TokenService: issue / invalidateOutstanding / consume
          session.ts                    # SESSION_TTL_MS, tipos, SessionError
          session.repository.ts         # port SessionRepository
          session-manager.ts (+ .spec.ts)      # ex-SessionService: create / validate / revoke / revokeAllForUser
        infrastructure/
          bcrypt-password-hasher.ts (+ .spec.ts)          # ex-PasswordService (BCRYPT_COST = 12)
          crypto-token-generator.ts (+ .spec.ts)          # randomBytes(32).toString("base64url")
          sha256-token-hasher.ts (+ .spec.ts)             # ex-hashToken
          env-token-ttl-resolver.ts (+ .spec.ts)          # ex-token-ttl.ts (process.env)
          pg-user.repository.ts (+ .integration.spec.ts)
          pg-auth-token.repository.ts (+ .integration.spec.ts)
          pg-session.repository.ts (+ .integration.spec.ts)
        interface/
          http.ts                       # HttpRequest/HttpResponse/CookieOptions
          session-cookie.ts (+ .spec.ts)
          public.decorator.ts
          password-messages.ts          # PASSWORD_MESSAGES (unificado: era duplicado)
          invalid-token.exception.ts    # invalidTokenException() + INVALID_TOKEN_MESSAGE (400 INVALID_TOKEN)
      session/
        application/validate-session.use-case.ts (+ .spec.ts)
        domain/.gitkeep                 # vazia por design (tipos/ports vivem em auth/shared)
        infrastructure/.gitkeep         # vazia por design
        interface/
          session.request-handler.ts    # GET /auth/session
          auth.guard.ts                 # APP_GUARD global
          current-session.decorator.ts
      sign-out/
        application/sign-out.use-case.ts (+ .spec.ts)
        domain/.gitkeep
        infrastructure/.gitkeep
        interface/sign-out.request-handler.ts   # POST /auth/sign-out
      sign-up/
        application/sign-up.use-case.ts (+ .spec.ts)    # exporta SignUpInput
        domain/confirmation-email.ts (+ .spec.ts)       # ex application/emails/
        infrastructure/.gitkeep
        interface/sign-up.request-handler.ts, sign-up.dto.ts (+ .spec.ts)
      confirm-account/
        application/confirm-account.use-case.ts (+ .spec.ts)
        domain/.gitkeep
        infrastructure/.gitkeep
        interface/confirm-account.request-handler.ts, confirm-account.dto.ts (+ .spec.ts novo)
      sign-in/
        application/sign-in.use-case.ts (+ .spec.ts)    # exporta SignInInput
        domain/sign-in.errors.ts, new-sign-in-email.ts (+ .spec.ts)
        infrastructure/.gitkeep
        interface/sign-in.request-handler.ts, sign-in.dto.ts (+ .spec.ts)
      forgot-password/
        application/forgot-password.use-case.ts (+ .spec.ts)
        domain/password-reset.repository.ts, password-reset-email.ts (+ .spec.ts)
        infrastructure/pg-password-reset.repository.ts
        interface/forgot-password.request-handler.ts, forgot-password.dto.ts (+ .spec.ts novo)
      reset-password/
        application/reset-password.use-case.ts (+ .spec.ts)   # exporta ResetPasswordInput
        domain/invalid-reset-token.error.ts, password-change.repository.ts, password-changed-email.ts (+ .spec.ts)
        infrastructure/pg-password-change.repository.ts
        interface/reset-password.request-handler.ts, reset-password.dto.ts (+ .spec.ts)
```

Diretórios antigos removidos ao final: `auth/application`, `auth/domain`, `auth/infrastructure`, `auth/interface` (`mail/application` permanece).

## 4. Mapa de arquivos atuais -> alvo

| Atual                                                                     | Alvo                                                                                                                           | Ação                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `auth/domain/user.ts`                                                     | `auth/shared/domain/user.ts` + `user.repository.ts`                                                                            | mover e separar (tipos / port) |
| `auth/domain/auth-token.ts`                                               | `auth/shared/domain/auth-token.ts` + `auth-token.repository.ts`                                                                | mover e separar                |
| `auth/domain/session.ts`                                                  | `auth/shared/domain/session.ts` + `session.repository.ts`                                                                      | mover e separar                |
| `auth/domain/password-policy.ts` (+spec)                                  | `auth/shared/domain/`                                                                                                          | mover                          |
| `auth/domain/password.service.ts` (+spec)                                 | `auth/shared/domain/password-hasher.ts` (port) + `auth/shared/infrastructure/bcrypt-password-hasher.ts`                        | extrair                        |
| `auth/domain/token-ttl.ts` (+spec)                                        | port `token-ttl-resolver.ts` + `infrastructure/env-token-ttl-resolver.ts`                                                      | extrair                        |
| `auth/application/token.service.ts` (+spec)                               | `auth/shared/domain/auth-token-manager.ts`; `hashToken`/`TOKEN_BYTES` -> adapters                                              | extrair                        |
| `auth/application/session.service.ts` (+spec)                             | `auth/shared/domain/session-manager.ts`; `validate` exposto também por `ValidateSessionUseCase`; `revoke` por `SignOutUseCase` | extrair                        |
| `auth/infrastructure/pg-user\|pg-auth-token\|pg-session.*`                | `auth/shared/infrastructure/`                                                                                                  | mover                          |
| `auth/infrastructure/pg-password-reset.repository.ts`                     | `auth/forgot-password/infrastructure/`                                                                                         | mover                          |
| `auth/infrastructure/pg-password-change.repository.ts`                    | `auth/reset-password/infrastructure/`                                                                                          | mover                          |
| `auth/domain/password-reset.repository.ts`                                | `auth/forgot-password/domain/`                                                                                                 | mover                          |
| `auth/domain/password-change.repository.ts`                               | `auth/reset-password/domain/`                                                                                                  | mover                          |
| `auth/domain/*-email.ts` (3) + `application/emails/confirmation-email.ts` | `<slice>/domain/` (sign-in, forgot-password, reset-password, sign-up)                                                          | mover (texto idêntico)         |
| `auth/domain/{sign-up,sign-in,reset-password}.dto.ts` (+spec)             | `<slice>/interface/<slice>.dto.ts`                                                                                             | mover                          |
| `auth/interface/*.controller.ts` (6)                                      | `<slice>/interface/<slice>.request-handler.ts`                                                                                 | renomear + extrair parsing     |
| `auth/interface/session.controller.ts`                                    | `session/interface/session.request-handler.ts` + `sign-out/interface/sign-out.request-handler.ts`                              | dividir                        |
| `auth/interface/auth.guard.ts`, `current-session.decorator.ts`            | `auth/session/interface/`                                                                                                      | mover                          |
| `auth/interface/http.ts`, `session-cookie.ts`, `public.decorator.ts`      | `auth/shared/interface/`                                                                                                       | mover                          |
| `auth/application/*.use-case.ts` (5)                                      | `<slice>/application/`                                                                                                         | mover e limpar                 |
| `shared/` itens novos                                                     | ver 3.2                                                                                                                        | criar                          |

## 5. Ondas e execução

### Veredito de execução: EM SÉRIE pelo orquestrador, sem executores paralelos

Motivos: toda slice edita `auth.module.ts`; `session`/`token`/`password` são consumidos por 5 slices e por 6 e2e; os e2e e specs importam por caminho; cada commit precisa deixar `types:check` e testes verdes (mover arquivos e atualizar imports é atômico). O ganho de paralelismo seria pequeno (o trabalho é mecânico) e o custo de colisão/merge é alto. Um commit por passo, gates ao fim de cada onda.

### Onda 0 — Fundação (shared + auth/shared + ports/adapters)

Pré: branch limpa (D12), `npm run infra:up`, baseline verde (todos os gates antes de tocar em qualquer coisa).

Passos (um commit cada, `auth.module.ts` atualizado em cada um para manter verde):

0.1 `modules/shared`: criar `interface/validation.ts` (mover `FieldError`, `ParseResult`, `EMAIL_MAX_LENGTH`; `EMAIL_PATTERN` estrito e `LENIENT_EMAIL_PATTERN` do forgot-password, ambos preservados, ver D8); criar ports `AppUrlProvider`, `BackgroundTasks` e adapters `EnvAppUrlProvider`, `InMemoryBackgroundTasks`; `application/.gitkeep`. Registrar os dois adapters em `AuthModule`.
0.2 `auth/shared/interface`: mover `http.ts`, `session-cookie.ts`(+spec), `public.decorator.ts`; criar `password-messages.ts` (única cópia de `PASSWORD_MESSAGES`) e `invalid-token.exception.ts` (400 `INVALID_TOKEN`, mensagem "This link is invalid or has expired."). Atualizar imports em controllers antigos, `auth.guard.ts` e **`src/app.controller.ts:2`** (`Public`).
0.3 Ports/adapters de crypto e senha: `PasswordHasher` + `BcryptPasswordHasher`; `TokenGenerator` + `CryptoTokenGenerator`; `TokenHasher` + `Sha256TokenHasher`; `TokenTtlResolver` + `EnvTokenTtlResolver`. Mover os specs correspondentes.
0.4 `auth/shared/domain` + `infrastructure`: mover/separar `user`, `auth-token`, `session`, `password-policy`; criar `AuthTokenManager` (ex-TokenService) e `SessionManager` (ex-SessionService) usando os ports acima, mesma lógica, mesmas assinaturas (`create(userId, meta = {}, ttlMs = SESSION_TTL_MS)`, `issue(userId, type, ttlMs?)` com default via `TokenTtlResolver`). Mover `pg-user`, `pg-auth-token`, `pg-session` e integration specs. Remover `token.service.*`, `session.service.*`, `password.service.*`, `token-ttl.*`.
0.5 Atualizar todos os consumidores antigos (use-cases ainda em `auth/application`) para `PasswordHasher`/`AuthTokenManager`/`SessionManager`, `hashToken(...)` -> `TokenHasher.hash(...)`. Atualizar e2e (ver seção 7.2). Wiring de `AuthModule` com `{ provide: PasswordHasher, useClass: BcryptPasswordHasher }` etc.

Gate: `code:fix`, `types:check`, `test`, `test:e2e`, `build`. Só segue com tudo verde.

### Onda 1 — Mail

Default (D4): `MailService` fica como está; só criar `mail/interface/.gitkeep`. Sem alteração de código nem de e2e. Gate rápido (`types:check`, `test`).
Se o usuário escolher remover `MailService` (D4-B): injetar `MailSender` direto nos 4 use-cases, mover o log "Email sent" para `SmtpMailSender`, trocar `overrideProvider(MailService)` por `overrideProvider(MailSender)` em `test/sign-in.e2e-spec.ts`, remover `mail.service.*`, trocar `new MailService(sender)` por `sender` nos specs de sign-in/sign-up.

### Onda 2 — Session core + sign-out

2.1 `session/application/validate-session.use-case.ts` (`execute(token)`, delega para `SessionManager.validate`; lança `SessionError`). `session/interface/auth.guard.ts` passa a injetar `ValidateSessionUseCase`; mover `current-session.decorator.ts`.
2.2 `session/interface/session.request-handler.ts`: `@Controller("auth")`, `@Get("session")`, método `handle(@CurrentSession() session)` devolvendo `{ id, firstName, lastName, email }`. **Sem use-case** (a sessão já foi validada pelo guard): exceção documentada à regra 1:1 (D2).
2.3 `sign-out/application/sign-out.use-case.ts`: `execute(token: string | undefined)`: `SessionManager.validate` + `revoke(session.id)`, captura só `SessionError` (idempotente). `sign-out.request-handler.ts`: `@Public() @Post("sign-out") @HttpCode(204)`, lê o token via `readSessionToken`, chama o use-case e **depois** `clearSessionCookie` (erro que não seja `SessionError` propaga sem limpar cookie, como hoje).
2.4 `AuthModule`: trocar `SessionController` por `SessionRequestHandler` + `SignOutRequestHandler`; providers `ValidateSessionUseCase`, `SignOutUseCase`; `APP_GUARD` mantido. Remover `session.controller.ts`.

Gate completo (e2e `session`, `sign-in`, `confirm-account`, `reset-password` exercitam o guard).

### Onda 3 — Slices de fluxo (uma por vez, nesta ordem)

Ordem: `forgot-password`, `reset-password`, `sign-up`, `confirm-account`, `sign-in` (folhas antes; sign-in por último por ter mais specs e e2e). Cada uma: um commit, `AuthModule` atualizado, gates de `types:check` + `test` por slice e `test:e2e` + `build` ao fim da onda (ou por slice se o tempo permitir).

Colisões: `auth.module.ts` (toda slice) e e2e de `forgot-password`/`reset-password` (importam `TokenService`, `PasswordService`, `ForgotPasswordUseCase`); resolvido por serialização.

### Onda 4 — Fechamento

Remover pastas antigas vazias; `AuthModule` final (D3/D7: `exports` removido); atualizar `.docs/DEVELOPMENT.md` (camadas e vertical slices `[implementado]`); escrever `.adrs/009-vertical-slices-hexagonal.md` (camadas por slice, 1:1 handler/use-case, managers de domínio, exceção do GET session); re-auditar com o catálogo; gates finais; commit + push + PR (D13).

## 6. Passo a passo por slice (Ondas 2 e 3)

Regras comuns de cada handler: `@Controller("auth")` + um método `handle()`; mesmos decorators (`@Public()`, `@HttpCode`), mesmos status e corpos de erro; parsing em `<slice>.dto.ts`; chama exatamente um use-case; mapeia erro de domínio -> exceção HTTP. Tipos de input (`SignUpInput` etc.) passam a ser definidos no **use-case** (application) e importados pelo DTO (interface -> application), nunca o contrário.

### 6.1 sign-up (POST /auth/sign-up, 201)

- `interface/sign-up.request-handler.ts` (ex-`SignUpController`): parse -> 400 `VALIDATION_ERROR` "Validation failed" com `errors` -> `execute` -> `{ message: SIGN_UP_MESSAGE }`. `SIGN_UP_MESSAGE` ("Check your email to confirm your account.") sai do use-case e vai para o handler.
- `interface/sign-up.dto.ts`: `parseSignUp` (ex-`domain/sign-up.dto.ts`); importa `FieldError`/`ParseResult`/`EMAIL_MAX_LENGTH`/`EMAIL_PATTERN` de `shared/interface/validation`, `PASSWORD_MESSAGES` de `auth/shared/interface/password-messages`, `validatePassword` de `auth/shared/domain`. Mantém `normalizeEmail` (delegação).
- `application/sign-up.use-case.ts`: `SignUpInput` definido aqui; dependências `UserRepository`, `PasswordHasher`, `AuthTokenManager`, `AppUrlProvider`, `MailService`. Sem `process.env`, sem `DEFAULT_APP_URL`. Mantém: hash primeiro, `create`, reenvio para pendente, log só com `userId`/nome do erro.
- `domain/confirmation-email.ts` (+spec): conteúdo e texto idênticos ("24 hours" preservado, D10).
- Remover: `auth/interface/sign-up.controller.ts`, `auth/domain/sign-up.dto.*`, `auth/application/sign-up.use-case.*`, `auth/application/emails/`.
- Testes: `sign-up.use-case.spec.ts` (troca `PasswordService`/`TokenService` por doubles de `PasswordHasher`/`AuthTokenManager` e `AppUrlProvider` fixo), `sign-up.dto.spec.ts`, `confirmation-email.spec.ts` migram junto. E2E `sign-up.e2e-spec.ts`: `app.get(TokenService)` -> `app.get(AuthTokenManager)`.

### 6.2 confirm-account (POST /auth/confirm-account, 200)

- `interface/confirm-account.dto.ts`: `parseConfirmAccountToken(body)` + `MAX_TOKEN_LENGTH = 512`; lança `invalidTokenException()` (de `auth/shared/interface`).
- `interface/confirm-account.request-handler.ts`: parse -> `execute(token, { userAgent, ip })` -> `setSessionCookie` -> `{ id, firstName, lastName, email }`; `InvalidAuthTokenError` -> `invalidTokenException()`. Exporta `INVALID_TOKEN_MESSAGE` hoje; passa a vir de `invalid-token.exception.ts` (ninguém importa de fora, verificado por grep).
- `application/confirm-account.use-case.ts`: dependências `AuthTokenManager`, `UserRepository`, `SessionManager`; ordem preservada (consome token -> confirma e-mail -> cria sessão).
- Testes: `confirm-account.use-case.spec.ts` migra (construtor com `AuthTokenManager`/`SessionManager`); criar `confirm-account.dto.spec.ts` (novo, cobre o parser que hoje não tem spec). E2E `confirm-account`: `TokenService`->`AuthTokenManager`, `SessionService`->`SessionManager`.

### 6.3 sign-in (POST /auth/sign-in, 200)

- `interface/sign-in.dto.ts`: `parseSignIn` (usa `shared/interface/validation`, sem importar de `sign-up`).
- `interface/sign-in.request-handler.ts`: mapeia `InvalidCredentialsError` -> 401 `INVALID_CREDENTIALS` e `EmailNotConfirmedError` -> 403 `EMAIL_NOT_CONFIRMED`; constantes `INVALID_CREDENTIALS_MESSAGE`/`EMAIL_NOT_CONFIRMED_MESSAGE` ficam no handler.
- `domain/sign-in.errors.ts`: `InvalidCredentialsError`, `EmailNotConfirmedError` (mensagens idênticas).
- `domain/new-sign-in-email.ts` (+spec): mover.
- `application/sign-in.use-case.ts`: `SignInInput` aqui; dependências `UserRepository`, `PasswordHasher`, `SessionManager`, `AppUrlProvider`, `MailService`. Preservar: compare sempre executa (hash dummy cacheado em `dummyHash`), `tooLong` por `Buffer.byteLength`, e-mail de novo login após a sessão e sem bloquear em falha.
- Testes: `sign-in.use-case.spec.ts` (167 linhas, usa `new MailService(sender)` e `SessionService`) e `sign-in.dto.spec.ts` migram. E2E `sign-in`: sem mudança em D4 default (`overrideProvider(MailService)` continua válido).

### 6.4 forgot-password (POST /auth/forgot-password, 200)

- `interface/forgot-password.dto.ts`: `validateForgotPasswordBody` (400 `VALIDATION_ERROR` com `errors: [{ field: "email", ... }]`), usa `LENIENT_EMAIL_PATTERN` e `MAX_EMAIL_LENGTH = 254` (padrão frouxo preservado, D8). Retorna e-mail apenas trimado (a normalização continua no use-case).
- `interface/forgot-password.request-handler.ts`: sempre 200 `{ message: FORGOT_PASSWORD_MESSAGE }` (constante vai para o handler).
- `application/forgot-password.use-case.ts`: **um só método público `execute`**. `inFlight`/`whenIdle` saem para `BackgroundTasks` (port em `shared/domain`, adapter `InMemoryBackgroundTasks`); `execute` faz o lookup `await`ed (try/catch com log "Forgot-password lookup failed") e delega a entrega a `background.run(() => this.deliver(user), onError)` com o mesmo log "Forgot-password delivery failed". "Resolve após o lookup apenas" não muda.
- `domain/password-reset.repository.ts` (port), `infrastructure/pg-password-reset.repository.ts`, `domain/password-reset-email.ts` (+spec): mover.
- Testes: `forgot-password.use-case.spec.ts`: troca `useCase.whenIdle()` por `background.whenIdle()` com `InMemoryBackgroundTasks` real. E2E `forgot-password`: `app.get(ForgotPasswordUseCase).whenIdle()` -> `app.get(BackgroundTasks).whenIdle()`; `app.get(TokenService)` -> `AuthTokenManager`; `hashToken(token)` -> `app.get(TokenHasher).hash(token)`.

### 6.5 reset-password (POST /auth/reset-password, 204)

- `interface/reset-password.dto.ts`: `parseResetPassword` (validação dos campos primeiro; token ausente = `INVALID_TOKEN`; senha nunca ecoada), usa `PASSWORD_MESSAGES` e `FieldError` compartilhados.
- `interface/reset-password.request-handler.ts`: `INVALID_TOKEN` -> `invalidTokenException()`; `InvalidResetTokenError` -> idem.
- `domain/invalid-reset-token.error.ts`: `InvalidResetTokenError` (`code = "INVALID_TOKEN"`, mensagem idêntica).
- `application/reset-password.use-case.ts`: `ResetPasswordInput` aqui; dependências `PasswordChangeRepository`, `PasswordHasher`, `TokenHasher`, `AppUrlProvider`, `MailService`. Ordem preservada: hash fora da transação -> `resetPassword` atômico -> e-mail best effort.
- `domain/password-change.repository.ts`, `infrastructure/pg-password-change.repository.ts`, `domain/password-changed-email.ts` (+spec): mover.
- Testes: `reset-password.use-case.spec.ts` (usa `{ hash } as never` posicional: ajustar à nova ordem do construtor), `reset-password.dto.spec.ts`. E2E `reset-password`: `TokenService`, `SessionService`, `PasswordService` -> `AuthTokenManager`, `SessionManager`, `PasswordHasher`.

## 7. Testes

### 7.1 Specs unitárias/integração

| Spec atual                                                                     | Destino                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `application/token.service.spec.ts` (132 l.)                                   | `auth/shared/domain/auth-token-manager.spec.ts`                                                                                                                                                                                        |
| `application/session.service.spec.ts` (110 l.)                                 | `auth/shared/domain/session-manager.spec.ts` + `session/application/validate-session.use-case.spec.ts` (parte de `validate`) + `sign-out/application/sign-out.use-case.spec.ts` (revoke/idempotência)                                  |
| `domain/password.service.spec.ts`                                              | `auth/shared/infrastructure/bcrypt-password-hasher.spec.ts`                                                                                                                                                                            |
| `domain/token-ttl.spec.ts`                                                     | `auth/shared/infrastructure/env-token-ttl-resolver.spec.ts`                                                                                                                                                                            |
| `domain/password-policy.spec.ts`                                               | `auth/shared/domain/`                                                                                                                                                                                                                  |
| `interface/session-cookie.spec.ts`                                             | `auth/shared/interface/`                                                                                                                                                                                                               |
| `domain/*.dto.spec.ts` (3)                                                     | `<slice>/interface/`                                                                                                                                                                                                                   |
| `domain/*-email.spec.ts` (3) + `application/emails/confirmation-email.spec.ts` | `<slice>/domain/`                                                                                                                                                                                                                      |
| `application/*.use-case.spec.ts` (5)                                           | `<slice>/application/`                                                                                                                                                                                                                 |
| `infrastructure/pg-*.integration.spec.ts` (3)                                  | `auth/shared/infrastructure/`; `new SessionService(repo)` -> `new SessionManager(repo, new CryptoTokenGenerator(), new Sha256TokenHasher())`; `new TokenService(repo)` -> `new AuthTokenManager(repo, generator, hasher, ttlResolver)` |
| `mail/**` specs, `normalize-email.spec.ts`, `app.controller.spec.ts`           | inalterados                                                                                                                                                                                                                            |

Specs novas (pequenas, justificadas por lógica extraída): `in-memory-background-tasks.spec.ts`, `env-app-url.provider.spec.ts`, `crypto-token-generator.spec.ts`, `sha256-token-hasher.spec.ts`, `sign-out.use-case.spec.ts`, `confirm-account.dto.spec.ts`, `forgot-password.dto.spec.ts`.

### 7.2 E2E (`apps/api/test`)

Asserções e rotas **não mudam**; só imports e `app.get(...)`:

| E2E                           | Imports a trocar                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session.e2e-spec.ts`         | `SessionService` -> `SessionManager`                                                                                                                                 |
| `confirm-account.e2e-spec.ts` | `SessionService`, `TokenService` -> `SessionManager`, `AuthTokenManager`                                                                                             |
| `reset-password.e2e-spec.ts`  | `SessionService`, `TokenService`, `PasswordService` -> `SessionManager`, `AuthTokenManager`, `PasswordHasher`                                                        |
| `sign-up.e2e-spec.ts`         | `TokenService` -> `AuthTokenManager`; `MailSender` override (inalterado)                                                                                             |
| `forgot-password.e2e-spec.ts` | `ForgotPasswordUseCase.whenIdle` -> `BackgroundTasks.whenIdle`; `TokenService, hashToken` -> `AuthTokenManager`, `TokenHasher`; `InvalidAuthTokenError` novo caminho |
| `sign-in.e2e-spec.ts`         | `MailService` (inalterado no default D4); `DATABASE_POOL` (inalterado)                                                                                               |
| `app.e2e-spec.ts`             | nenhum                                                                                                                                                               |

Os e2e acessam por caminho de arquivo: cada passo da Onda 0/2/3 que move um símbolo atualiza o e2e **no mesmo commit**.

## 8. Riscos e edge cases

1. **DI do Nest + SWC**: ports como `abstract class`; nenhum `import type` para classes injetadas; `emitDecoratorMetadata` precisa ver a classe em runtime. Falha aparece como "Nest can't resolve dependencies" só no e2e/boot. Mitigação: `test:e2e` ao fim de cada onda e de cada slice da Onda 3.
2. **Ordem posicional de construtores nos specs** (`new ResetPasswordUseCase(repository, { hash } as never, { send } as never)` etc.): `as never` esconde erro de tipo. Revisar cada construtor de spec manualmente.
3. **`@Injectable` em classes de domínio** (`AuthTokenManager`, `SessionManager`) é só metadata do Nest, sem importar infra; aceito. Alternativa: factory providers (não recomendada).
4. **Comportamentos sensíveis** (não mudar): forgot-password responde após o lookup e entrega em background; sign-in sempre faz `bcrypt.compare` (hash dummy); reset-password valida campos antes de queimar token e faz hash fora da transação; confirm-account consome token antes de confirmar; sign-up faz hash antes de `create`; `clearSessionCookie` só após sucesso/`SessionError` no sign-out.
5. **Rotas/status**: `@Controller("auth")` + mesmos `@Get/@Post/@HttpCode`; prefixo `/api/v1` vem de `app.setup.ts`. Dividir `SessionController` em 2 classes não altera as rotas. Conferir pela lista de e2e.
6. **`app.controller.ts` -> `Public`** (único import externo à pasta `auth`): atualizado na Onda 0.2; `app.controller.spec.ts` só importa o controller.
7. **Testes `pg-*` integração e e2e exigem Supabase local** (`npm run infra:up`, `npm run db:migrate`). Sem infra, só `types:check` e unit rodam; **não declarar concluído sem rodar integração/e2e**.
8. **Working tree sujo** (`apps/api/package.json`, `apps/api/scripts/`, `.plans/`, `.adrs/` modificados): decidir antes de criar branch (D12).
9. **`bunx commitlint` do SKILL**: neste repo usar `npx commitlint` (npm). Trailer de co-autoria conforme instrução da sessão.
10. **Imports quebrados**: `git mv` para preservar histórico; após cada passo, `npm run types:check` (cobre `src` e `test`) + `grep -rn "auth/application\|auth/domain\|auth/interface\|auth/infrastructure" apps/api` ao final (deve vir vazio).
11. **Docs/ADRs 002-008 e planos antigos** citam caminhos antigos; não atualizar (histórico). Só `DEVELOPMENT.md` e novo ADR 009.
12. **`oxlint`/`oxfmt`** (`code:fix`) pode reordenar imports; rodar antes de commitar para não gerar diff no CI.

## 9. Critérios de aceite

- Cada slice tem as 4 pastas (`.gitkeep` onde vazia, anotado como "vazia por design"); nenhum arquivo solto em `auth/application|domain|infrastructure|interface`.
- 1 request handler = 1 endpoint = método `handle()`; 1 use-case = `execute()`; exceções documentadas: `GET /auth/session` sem use-case (D2).
- Nenhum `node:crypto`, `bcrypt`, `process.env`, `pg` em `application` ou `domain` (grep).
- Nenhum DTO/parser em `domain`; nenhum import entre slices (só `auth/shared` e `modules/shared`).
- Nenhum `BadRequestException` etc. em `application`/`domain`.
- Rotas, status, códigos e mensagens idênticos (e2e verdes sem alterar asserções).
- `diff` de e2e restrito a imports/`app.get`.
- Todos os gates verdes; `DEVELOPMENT.md` atualizado; ADR 009 criado.

## 10. Checklist de QA (ordem de `.docs/QA.md`)

Pré: `npm run infra:up` e `npm run db:migrate`.

- [ ] `npm run code:fix`
- [ ] `npm run types:check`
- [ ] `npm run test` (unit + integração `pg-*`)
- [ ] `npm run test:e2e`
- [ ] `npm run build`
- [ ] grep de higiene (criterio 9) e re-auditoria rápida pelo catálogo (pontos 1 a 10)
- [ ] Teste manual rápido: sign-up -> confirm-account -> sign-out -> sign-in -> forgot-password -> reset-password via `npm run dev`

## 11. Decisões e premissas para aprovação

| #   | Decisão                                                                                               | Default proposto                                                                                                 | Alternativa                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Onde ficam itens comuns                                                                               | `modules/shared` (cross-módulo) + `modules/auth/shared` (comum a auth)                                           | Tudo em `modules/shared`                                                                                                         |
| D2  | `GET /auth/session` sem use-case (a sessão vem do guard; `@CurrentSession`)                           | Exceção documentada ao 1:1                                                                                       | Criar `GetCurrentSessionUseCase` de passagem (não recomendado)                                                                   |
| D3  | Composition root                                                                                      | Um único `auth.module.ts` (slices sem módulo Nest próprio)                                                       | Um módulo por slice (exigiria exportar managers, ports e `APP_GUARD`)                                                            |
| D4  | `MailService`                                                                                         | Manter como está (A)                                                                                             | B: injetar `MailSender` direto, mover log "Email sent" para `SmtpMailSender`, e2e sign-in passa a `overrideProvider(MailSender)` |
| D5  | `TokenService`/`SessionService`                                                                       | Serviços de domínio `AuthTokenManager`/`SessionManager` com ports de crypto                                      | Use-cases separados (use-case chama use-case)                                                                                    |
| D6  | `ForgotPasswordUseCase.whenIdle`                                                                      | Extrair `BackgroundTasks` (port + adapter em memória)                                                            | Manter `whenIdle` como exceção ao "só execute()"                                                                                 |
| D7  | `exports` de `AuthModule` (`PasswordService`, `TokenService`, `SessionService`; ninguém fora consome) | Remover                                                                                                          | Manter exportando os novos equivalentes                                                                                          |
| D8  | Dois `EMAIL_PATTERN` divergentes (forgot-password mais frouxo)                                        | Preservar ambos em `shared/interface/validation.ts`                                                              | Unificar (mudança de comportamento: rejeita e-mails aceitos hoje)                                                                |
| D9  | `revokeAllForUser` (código morto na app; usado só em teste)                                           | Manter em `SessionManager` e no port/adapter                                                                     | Remover                                                                                                                          |
| D10 | Texto "expires in 24 hours" do e-mail de confirmação (ignora override por env)                        | Preservar                                                                                                        | Derivar do TTL efetivo                                                                                                           |
| D11 | Helpers duplicados `buildForgotPasswordLink`/`buildForgotPasswordUrl`                                 | Preservar                                                                                                        | Unificar num helper                                                                                                              |
| D12 | Branch e working tree sujo (`apps/api/package.json`, `scripts/`, `.plans/`, `.adrs/`)                 | Branch `refactor/vertical-slices-hexagonal` a partir de `main`; usuário commita/stasha antes ou autoriza incluir | Outro nome / worktree separado                                                                                                   |
| D13 | Entrega                                                                                               | Um commit por passo (Conventional Commits, `npx commitlint`), push e PR contra `main` ao fim                     | Squash                                                                                                                           |
| D14 | Execução                                                                                              | Série pelo orquestrador (sem executores paralelos)                                                               | Paralelo (desaconselhado, ver seção 5)                                                                                           |
