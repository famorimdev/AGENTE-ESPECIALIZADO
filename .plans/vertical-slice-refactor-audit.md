# Auditoria: vertical slices para arquitetura em camadas (hexagonal)

Escopo: `apps/api/src/modules` (auth, mail, shared), `apps/api/src/app.module.ts`, `apps/api/src/app.controller.ts`, `apps/api/test/*.e2e-spec.ts`. Nenhum código foi alterado.

Contexto lido: `AGENTS.md` (raiz), `.docs/AGENTS.md`, `DEVELOPMENT.md`, `ARCHITECTURE.md`, `RULES.md`, `QA.md`. `DEVELOPMENT.md` ainda marca "arquitetura em camadas" e "vertical slices" como `[planejado]`.

Caminhos abaixo relativos a `apps/api/src/modules/` salvo indicação.

## 1. Resumo executivo

- O módulo `auth` tem as 4 pastas de camada (`application/ domain/ infrastructure/ interface/`), mas organizadas por módulo (layer-first). Nenhuma slice tem pasta própria. Os 6 fluxos (sign-up, confirm-account, sign-in, forgot-password, reset-password, session) estão misturados nas mesmas 4 pastas.
- Os 6 controllers já têm um `handle()` por classe, exceto `SessionController`, que tem 2 endpoints (`GET session` + `POST sign-out`). Os 5 use-cases já seguem `execute()` 1:1 com o controller, mas `SessionService` e `TokenService` são services multi-método.
- Não há class-validator/class-transformer no repositório (`grep` vazio, nem em `package.json`). Os "DTOs" são funções `parseX(body)` escritas à mão, e ficam em `auth/domain/*.dto.ts`. É o lugar errado (devem ir para `interface/`).
- A regra "application não acessa infra" é majoritariamente respeitada via ports (`UserRepository`, `SessionRepository`, `AuthTokenRepository`, `PasswordResetRepository`, `PasswordChangeRepository`). Nenhum `pg` ou SQL fora de `infrastructure/`. As violações reais são: `node:crypto` (geração/hash de token) e `process.env` dentro de application, `bcrypt` dentro de `domain/password.service.ts`, e use-cases que injetam `MailService` (classe concreta de outro módulo) em vez de uma port.
- Não há `BadRequestException`, `@Res` ou status HTTP dentro de application. A fronteira HTTP está limpa. O erro está nos controllers, que carregam mapeamento de erro, parsing de payload e cookies. Esse trabalho é legítimo da interface, mas fica inline e duplicado.
- Composition root: `auth.module.ts` registra `*Controller` + services + ports/adapters e exporta `PasswordService/TokenService/SessionService`. `app.module.ts` está correto na forma (compõe módulos).
- Classificação: 6 slices DESALINHADAS (auth: todas) e `mail` e `shared` DESALINHADOS em menor grau. Nenhuma está CONFORME. A estrutura-alvo exige mover praticamente todos os arquivos. A lógica já está bem separada, então o risco é de import/teste, não de comportamento.

## 2. Inventário

| Slice / módulo                  | Classificação              | Pontos de falha (catálogo)                                                                                                   |
| ------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| sign-up                         | DESALINHADA                | 1, 4, 6, 7, 8, 9, 10                                                                                                         |
| confirm-account                 | DESALINHADA                | 1, 3 (indireto), 4, 6, 7, 8, 9, 10                                                                                           |
| sign-in                         | DESALINHADA                | 1, 4, 6, 7, 8, 9, 10                                                                                                         |
| forgot-password                 | DESALINHADA                | 1, 4, 6, 7, 8, 9, 10                                                                                                         |
| reset-password                  | DESALINHADA                | 1, 4, 6, 7, 8, 9, 10                                                                                                         |
| session (+ sign-out, AuthGuard) | DESALINHADA (a mais grave) | 1, 2, 3, 4, 7, 8, 9, 10                                                                                                      |
| mail                            | DESALINHADA (leve)         | 1, 8 (domain exporta builders usados por auth), 10                                                                           |
| shared                          | PARCIALMENTE CONFORME      | Estrutura ok (`shared/domain`, `shared/infrastructure`); falta decidir onde ficam token/hash/password compartilhados (ver 5) |

Pontos 5 (HTTP leak no application) e o sentido estrito de 8 (application/interface importando `pg`): nenhuma ocorrência.

## 3. Detalhamento por slice

Árvore atual de `auth` (arquivos sem spec; specs ao lado do arquivo):

```
auth/
  auth.module.ts
  application/  sign-up.use-case.ts  confirm-account.use-case.ts  sign-in.use-case.ts
                forgot-password.use-case.ts  reset-password.use-case.ts
                session.service.ts  token.service.ts  emails/confirmation-email.ts
  domain/       user.ts  session.ts  auth-token.ts  token-ttl.ts  password-policy.ts
                password.service.ts  password-change.repository.ts  password-reset.repository.ts
                sign-up.dto.ts  sign-in.dto.ts  reset-password.dto.ts
                new-sign-in-email.ts  password-reset-email.ts  password-changed-email.ts
  infrastructure/ pg-user / pg-session / pg-auth-token / pg-password-reset / pg-password-change .repository.ts
  interface/    sign-up|confirm-account|sign-in|forgot-password|reset-password|session .controller.ts
                auth.guard.ts  public.decorator.ts  current-session.decorator.ts
                http.ts  session-cookie.ts
mail/  mail.module.ts  application/mail.service.ts  domain/{mail.ts,base-template.ts}  infrastructure/smtp-mail.sender.ts
shared/ domain/normalize-email.ts  infrastructure/database.module.ts
```

### 3.1 sign-up (POST /auth/sign-up)

Arquivos: `interface/sign-up.controller.ts`, `application/sign-up.use-case.ts`, `application/emails/confirmation-email.ts`, `domain/sign-up.dto.ts`, `domain/password-policy.ts`, `infrastructure/pg-user.repository.ts`, `domain/user.ts`.

- (1) Sem pasta `sign-up/`. Todos os arquivos soltos nas camadas do módulo.
- (7) `interface/sign-up.controller.ts:6` `@Controller("auth") export class SignUpController` + `handle()`; deve ser `sign-up.request-handler.ts`. Está 1:1 (1 endpoint, só `handle()`), só falta renomear.
- (6) `domain/sign-up.dto.ts:38` `export function parseSignUp(body: unknown)`; parser HTTP de request em domain. Deve ir para `sign-up/interface/sign-up.dto.ts`. `NAME_MAX_LENGTH`/`EMAIL_MAX_LENGTH` (l.4-5) e `EMAIL_PATTERN` (l.19) são regra de forma do payload; `validatePassword` (policy) continua domínio.
- (9) `domain/sign-up.dto.ts:1,45` chama `normalizeEmail` dentro do parser de interface. Normalização de email é regra de domínio (já está em `shared/domain`), então o DTO deve apenas delegar. O `sign-in.dto.ts` repete a mesma lógica (DRY).
- (4) `application/sign-up.use-case.ts:34` `await this.passwords.hash(input.password)` (hash via `PasswordService`, que vive em domain e usa bcrypt, ver 3.7). `:58` `this.tokens.issue(...)` (gera token com `node:crypto` via `TokenService`). `:59` `process.env.APP_URL`. `:60` renderiza HTML do email (`renderConfirmationEmail`) dentro de application. `:62` `this.mail.send(...)`. O acesso é indireto por serviços concretos, não por ports.
- (8) `application/sign-up.use-case.ts:2` importa `MailService` de `../../mail/application/mail.service.js` (classe concreta de outro módulo, não uma port); `:5` `PasswordService` concreto de domain; `:11` `TokenService` concreto.
- (9) `application/emails/confirmation-email.ts` é template de email no application, enquanto os outros 3 emails de auth ficam em `domain/`. Inconsistência. O texto "expires in 24 hours" (l.17) duplica `DEFAULT_TOKEN_TTL_MS.email_confirmation` e pode divergir do override por env.
- (10) `auth.module.ts:35-37,42` registra `SignUpController` e `SignUpUseCase` (nomes antigos de controller).

Classificação: DESALINHADA.

### 3.2 confirm-account (POST /auth/confirm-account)

Arquivos: `interface/confirm-account.controller.ts`, `application/confirm-account.use-case.ts`, `domain/auth-token.ts`, `domain/user.ts`.

- (1) Sem pasta própria.
- (7) `interface/confirm-account.controller.ts:30` `ConfirmAccountController` (renomear).
- (6) O parsing do body está inline no controller: `:21` `parseConfirmAccountToken(body)` + `:10` `MAX_TOKEN_LENGTH = 512`. Deve virar `confirm-account.dto.ts` em `interface/`. `INVALID_TOKEN_MESSAGE` (l.9) é exportada do controller.
- (4)/(8) `application/confirm-account.use-case.ts:5-6` importa `SessionService` e `TokenService` concretos (ambos com `node:crypto`). `:25` `this.users.confirmEmail(...)` ok (port). O use-case depende de dois services multi-fluxo (ver 3.6).
- (2/mapeamento de erro) o controller mapeia `InvalidAuthTokenError` para `BadRequestException` (`:52`), correto na camada de interface, mas repetido em `reset-password.controller.ts:9-14`.
- (10) `auth.module.ts:31,39` registra controller/use-case antigos.

Classificação: DESALINHADA.

### 3.3 sign-in (POST /auth/sign-in)

Arquivos: `interface/sign-in.controller.ts`, `application/sign-in.use-case.ts`, `domain/sign-in.dto.ts`, `domain/new-sign-in-email.ts`, `domain/password.service.ts`.

- (1) Sem pasta própria.
- (7) `interface/sign-in.controller.ts:27` `SignInController`.
- (6) `domain/sign-in.dto.ts:16` `parseSignIn(body)`. Mover para `sign-in/interface/sign-in.dto.ts`. `:2` importa `EMAIL_MAX_LENGTH`, `FieldError`, `ParseResult` de `sign-up.dto.js` (acoplamento cross-slice; esses tipos devem ir para `shared`).
- (9) `domain/sign-in.dto.ts:20` normalização de email dentro do parser (idem 3.1). `application/sign-in.use-case.ts:11` `DEFAULT_APP_URL = "http://localhost:5173"` e `:79` `process.env.APP_URL`: config de ambiente dentro de application (repetida em 4 use-cases: sign-up:15, forgot:11, reset:12, sign-in:11).
- (4) `sign-in.use-case.ts:51` `this.passwords.compare` (bcrypt via `PasswordService`), `:67` `this.passwords.hash(...)` para hash dummy, `:55` `this.sessions.create(...)` (gera token com `node:crypto`), `:81` `this.mail.send(message)`.
- (8) `sign-in.use-case.ts:2` `MailService` concreto de outro módulo; `:3` `PasswordService` de `domain/` (infra em domain); `:9` `SessionService` concreto.
- (9) `domain/new-sign-in-email.ts` constrói HTML (`renderBaseEmail`, importa `mail/domain/base-template`): apresentação dentro de domain; aceitável como builder, mas importa de outro módulo.
- (10) `auth.module.ts:33,43` registra `SignInController`/`SignInUseCase`.

Classificação: DESALINHADA.

### 3.4 forgot-password (POST /auth/forgot-password)

Arquivos: `interface/forgot-password.controller.ts`, `application/forgot-password.use-case.ts`, `domain/password-reset.repository.ts` (port), `infrastructure/pg-password-reset.repository.ts`, `domain/password-reset-email.ts`.

- (1) Sem pasta própria.
- (7) `forgot-password.controller.ts:30` `ForgotPasswordController`.
- (6) Validação do body inline no controller: `:8-9` `MAX_EMAIL_LENGTH`/`EMAIL_PATTERN` e `:11` `validateForgotPasswordBody` (e `EMAIL_PATTERN` diferente do `sign-up.dto.ts:19`: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` vs `/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/`, divergência real). Mover para `forgot-password.dto.ts` e unificar.
- (4) `application/forgot-password.use-case.ts:60` `this.tokens.issue(...)`; `:61` `process.env.APP_URL`; `:62` `this.mail.send(...)`.
- (8) `:2` `MailService` concreto; `:6` `TokenService` concreto.
- (9) `:32` `normalizeEmail` no use-case (ok, shared/domain). `:16` estado de execução em background (`inFlight`, `whenIdle()`) no use-case: preocupação de infraestrutura/ciclo de vida misturada. O e2e usa `whenIdle()` (`test/forgot-password.e2e-spec.ts:9`). O use-case tem 2 métodos públicos (`execute` e `whenIdle`), o que viola "só `execute()`".
- (10) `auth.module.ts:34,41` controller/use-case antigos.

Classificação: DESALINHADA.

### 3.5 reset-password (POST /auth/reset-password)

Arquivos: `interface/reset-password.controller.ts`, `application/reset-password.use-case.ts`, `domain/reset-password.dto.ts`, `domain/password-change.repository.ts`, `infrastructure/pg-password-change.repository.ts`, `domain/password-changed-email.ts`.

- (1) Sem pasta própria.
- (7) `reset-password.controller.ts:17` `ResetPasswordController`.
- (6) `domain/reset-password.dto.ts:24` `parseResetPassword(body)` em domain. `FieldError` duplicado (`reset-password.dto.ts:3` e `sign-up.dto.ts:7`); `PASSWORD_MESSAGES` duplicado (`reset-password.dto.ts:12`, `sign-up.dto.ts:21`).
- (9) `application/reset-password.use-case.ts:14` `InvalidResetTokenError` com `code = "INVALID_TOKEN"` e a mensagem HTTP ("This link is invalid or has expired.", l.18) no application; a mesma mensagem é repetida em `reset-password.controller.ts:13` e `confirm-account.controller.ts:9`. O erro é de domínio, o texto é de interface.
- (4) `reset-password.use-case.ts:38` `this.passwords.hash` (bcrypt), `:41` `hashToken(input.token)` (hash sha256 importado de `./token.service.js`, l.10: use-case importa função de outro service concreto), `:48` `this.mail.send`, `:53` `process.env.APP_URL`.
- (8) `:2` `MailService` concreto; `:8` `PasswordService` de domain (infra); `:10` `hashToken` de `token.service`. Um use-case de uma slice depende de arquivo de outra slice (token/session).
- (10) `auth.module.ts:36,44` controller/use-case antigos.

Classificação: DESALINHADA.

### 3.6 session (GET /auth/session, POST /auth/sign-out, AuthGuard, @Public, @CurrentSession)

Arquivos: `interface/session.controller.ts`, `interface/auth.guard.ts`, `interface/public.decorator.ts`, `interface/current-session.decorator.ts`, `interface/http.ts`, `interface/session-cookie.ts`, `application/session.service.ts`, `application/token.service.ts`, `domain/session.ts`, `infrastructure/pg-session.repository.ts`, `infrastructure/pg-auth-token.repository.ts`, `domain/auth-token.ts`, `domain/token-ttl.ts`.

- (1) Sem pasta própria; é infra transversal de auth além de slice.
- (2) `interface/session.controller.ts:13` `@Get("session") current(...)` e `:20-23` `@Post("sign-out") signOut(...)`: 2 endpoints, métodos com nomes diferentes de `handle`. Dividir em 2 request handlers: `session` (GET) e `sign-out` (POST). `sign-out` é uma slice própria.
- (3) `application/session.service.ts:21,39,52,56` `create/validate/revoke/revokeAllForUser` (4 métodos públicos). Dividir em use-cases: `create-session` (usado por sign-in e confirm-account), `validate-session` (AuthGuard), `sign-out`/`revoke-session`. `revokeAllForUser` não tem chamador na aplicação (verificado por grep: só em teste; código morto, candidato a remoção ou use-case futuro). `application/token.service.ts:22,38,43` `issue/invalidateOutstanding/consume` (3 métodos).
- (4) `session.service.ts:1,26` `import { randomBytes } from "node:crypto"` + geração de token (`randomBytes(TOKEN_BYTES)`); `:30` `hashToken(...)`. `token.service.ts:1,14,27` `createHash`, `randomBytes`. Geração/hash de token no application: deve ir para port `TokenGenerator`/`TokenHasher` (domain) + adapter em infrastructure.
- (9) `session.service.ts:24` `ttlMs: number = SESSION_TTL_MS` e `:27` `Date.now() + ttlMs` (ok), mas as regras de expiração/revogação (`:43-48`) são regra de domínio em service concreto. `domain/token-ttl.ts:3-14` lê `process.env` dentro de `domain/` (config é infra). `domain/auth-token.ts:4-10` TTLs de negócio em domain: correto (manter).
- (5) `interface/auth.guard.ts:37-41` lança `UnauthorizedException` na interface: correto, não é vazamento.
- (8) `interface/auth.guard.ts:8` importa `SessionService` concreto (application); `AuthGuard` deveria depender de um use-case `ValidateSessionUseCase`. `application/token.service.ts:11,13` exporta `TOKEN_BYTES` e `hashToken`, importados por `session.service.ts:11` e `reset-password.use-case.ts:10`: acoplamento cross-slice por helper estático. `interface/http.ts:1` e `current-session.decorator.ts:2` importam tipos de `domain/session.js` (ok).
- (7) `session.controller.ts` e `session.service.ts`/`token.service.ts` com nomenclatura antiga.
- (10) `auth.module.ts:32,45,46`: `SessionController`, `SessionService`, `TokenService`; `:48` `APP_GUARD AuthGuard`; `:51` `exports: [PasswordService, TokenService, SessionService]` (nenhum módulo externo importa esses exports hoje; ver seção 4).

Classificação: DESALINHADA (a mais crítica).

### 3.7 mail e shared

`mail/`:

- (1) Falta a pasta de slice (`mail/send-mail/...`) ou, mais simples, tratar como módulo-infra compartilhado. `application/mail.service.ts:11` `MailService.send` é um passthrough de `MailSender` que só adiciona log (`:14`): não é um fluxo com regra de negócio; candidato a virar a própria port `MailSender` injetada diretamente.
- (8) `mail/domain/mail.ts:28` `abstract class MailSender` é a port correta; `infrastructure/smtp-mail.sender.ts` é o adapter (usa `nodemailer`). Correto. Porém `domain/base-template.ts` (HTML) fica em domain e é importado por `auth/domain/*-email.ts` e `auth/application/emails/confirmation-email.ts:1`: coupling domain-auth para mail.
- (10) `mail.module.ts:6` `useFactory: () => new SmtpMailSender()` registra a port corretamente, `exports: [MailService]`.
- Sem `interface/` (esperado: módulo sem endpoint) deve levar `.gitkeep` ("vazia por design"), não pasta fabricada.

`shared/`:

- `domain/normalize-email.ts` e `infrastructure/database.module.ts` (`DATABASE_POOL`, `@Global`) estão no lugar certo. Faltam, para a refatoração: `FieldError`/`ParseResult`/limites de email (hoje em `sign-up.dto.ts`), e as portas de token/hash/senha se forem compartilhadas.
- `domain/password.service.ts` (`auth/domain`): (9) infra concreta (`import bcrypt from "bcrypt"` l.2, `BCRYPT_COST = 12` l.4, `@Injectable` l.6) dentro de domain. Deve virar port `PasswordHasher` (domain) + `BcryptPasswordHasher` (infrastructure). Usado por sign-up, sign-in, reset-password e por `test/reset-password.e2e-spec.ts:11`.

## 4. Grafo de dependências

Quem usa o quê (use-case/slice -> dependência):

| Consumidor      | TokenService / hashToken     | SessionService       | PasswordService | MailService | normalizeEmail | Repositório (pg)         |
| --------------- | ---------------------------- | -------------------- | --------------- | ----------- | -------------- | ------------------------ |
| sign-up         | issue, invalidateOutstanding |                      | hash            | send        | via dto        | UserRepository           |
| confirm-account | consume                      | create               |                 |             |                | UserRepository           |
| sign-in         |                              | create               | compare, hash   | send        | via dto        | UserRepository           |
| forgot-password | issue                        |                      |                 | send        | sim            | PasswordResetRepository  |
| reset-password  | hashToken (função)           |                      | hash            | send        |                | PasswordChangeRepository |
| session (GET)   |                              | (via guard) validate |                 |             |                | SessionRepository        |
| sign-out        |                              | validate, revoke     |                 |             |                | SessionRepository        |
| AuthGuard       |                              | validate             |                 |             |                | SessionRepository        |
| SessionService  | hashToken, TOKEN_BYTES       |                      |                 |             |                | SessionRepository        |
| TokenService    |                              |                      |                 |             |                | AuthTokenRepository      |

Quem toca `pg`: somente `auth/infrastructure/pg-*.repository.ts` (5 arquivos) e `shared/infrastructure/database.module.ts`, todos via `DATABASE_POOL` (Symbol exportado de `database.module.ts`, importado em `auth/infrastructure/pg-*.ts:3` e em 5 e2e/integração). Nenhum `pg` em application/interface.

Composição de módulos:

- `app.module.ts`: `imports: [DatabaseModule, AuthModule, MailModule], controllers: [AppController]`.
- `auth.module.ts:23` `imports: [MailModule]`; `exports: [PasswordService, TokenService, SessionService]` (ninguém fora de auth consome).
- `mail.module.ts`: `exports: [MailService]`.
- `database.module.ts` é `@Global`.

Uso fora do `auth` de AuthGuard / `@Public` / `@CurrentSession`:

- `src/app.controller.ts:2` importa `Public` de `./modules/auth/interface/public.decorator.js` (único import externo). Mover `public.decorator.ts` quebra isso e o `app.controller.spec.ts`. `AuthGuard` é global via `APP_GUARD` em `AuthModule` (não é importado fora). `@CurrentSession` só é usado em `session.controller.ts:14`.

Dependências cruzadas entre slices (precisam ir para `shared`/módulo comum ou serem portas):

- `sign-in.dto.ts:2` importa de `sign-up.dto.ts`.
- `reset-password.use-case.ts:10` e `session.service.ts:11` importam `hashToken`/`TOKEN_BYTES` de `token.service.ts`.
- `confirm-account`/`sign-in` dependem de `SessionService.create`; `sign-up`/`forgot-password`/`confirm-account` dependem de `TokenService`.

Ordem sugerida de refatoração (do que tem menos dependentes para o mais central):

1. `shared`: criar portas `PasswordHasher`, `TokenGenerator`/`TokenHasher` (ou manter dentro de `auth/shared` se só auth consome), mover `FieldError`/`ParseResult`/limites para `shared`.
2. `mail`: simplificar.
3. Slices folha sem dependentes: `forgot-password`, `reset-password`, `sign-up`.
4. `confirm-account` e `sign-in` (dependem de session).
5. `session` + `sign-out` + `AuthGuard` por último (maior número de dependentes e usado pelo e2e).
6. `auth.module.ts` e `app.controller.ts` por último, ajustando imports.

## 5. Riscos

1. Imports externos ao módulo auth que quebram ao mover arquivos:
   - `src/app.controller.ts:2` -> `auth/interface/public.decorator.js`.
   - `src/app.controller.spec.ts` (se importar o mesmo caminho; verificar).
   - e2e em `apps/api/test/`: `confirm-account.e2e-spec.ts:10-11`, `reset-password.e2e-spec.ts:9-11`, `session.e2e-spec.ts:9`, `forgot-password.e2e-spec.ts:9-11`, `sign-up.e2e-spec.ts:10`, `sign-in.e2e-spec.ts:11` importam `SessionService`, `TokenService`, `hashToken`, `PasswordService`, `ForgotPasswordUseCase`, `InvalidAuthTokenError`, `MailService`, `DATABASE_POOL` por caminho de arquivo. Renomear/dividir `SessionService`/`TokenService`/`PasswordService` obriga reescrever esses e2e (injeção via `moduleRef.get(...)` por classe).
   - `auth.module.ts` e `app.module.ts` (composition roots).
2. Testes: ~1259 linhas de specs unitárias ao lado dos arquivos (`session.service.spec.ts`, `token.service.spec.ts`, `password.service.spec.ts`, `*.dto.spec.ts`, `*-email.spec.ts`, `*-use-case.spec.ts`, `session-cookie.spec.ts`, integração `pg-*.integration.spec.ts`). Quebrar `SessionService`/`TokenService` em use-cases exige redistribuir esses specs; `vitest.config.ts` inclui `src/**/*.spec.ts` (aceita qualquer pasta) e `vitest.e2e.config.ts` `test/**/*.e2e-spec.ts`. Os testes de integração `pg-*` precisam de Supabase local (`npm run infra:up`).
3. Injeção de dependência do Nest com TS7/SWC: o `dev` usa `tsc` por causa de decorator metadata (`scripts/dev.mjs:1`). Trocar classes concretas por ports abstratas exige tokens (`abstract class` já usada, ok) e `emitDecoratorMetadata`. Qualquer import `type`-only de uma classe injetada quebra o DI silenciosamente.
4. Comportamento sensível a preservar: `forgot-password` roda entrega em background (`inFlight`/`whenIdle`) para evitar timing leak; `sign-in` usa hash dummy e `bcrypt.compare` constante; `reset-password` valida antes de queimar o token; `confirm-account` queima token antes de confirmar. Nenhum desses deve mudar na refatoração.
5. Specs 002-008 e ADRs referenciam caminhos antigos (`.adrs/002..008`, `.plans/002..008`); documentação pode ficar desatualizada (não quebra build).
6. `.docs/DEVELOPMENT.md` marca as camadas como `[planejado]`: atualizar para `[implementado]` ao final.
7. `tsconfig.build.json`/`dist` e o `scripts/dev.mjs` (untracked) não devem ser afetados, mas `git status` mostra `apps/api/package.json` e `scripts/` modificados/untracked: a refatoração precisa de branch limpa para não misturar.

## 6. Pontos de falha mais críticos

1. Estrutura ausente (catálogo 1): nenhuma slice tem pasta própria; todo o `auth` está layer-first. Todo o resto da refatoração depende disso.
2. `SessionController` com 2 endpoints (`session.controller.ts:13,20`) + `SessionService` multi-método (`session.service.ts`, 4 métodos) + `TokenService` multi-método (3): quebrar em request handlers/use-cases é o maior corte e o que mais dependentes tem (AuthGuard, e2e).
3. Infra no application: `node:crypto` (`randomBytes`/`createHash`) em `session.service.ts:1,26` e `token.service.ts:1,14,27`, e `process.env.APP_URL` em 4 use-cases; `MailService` concreto injetado em 4 use-cases (`sign-up:2`, `sign-in:2`, `forgot-password:2`, `reset-password:2`).
4. Infra dentro de domain: `auth/domain/password.service.ts:2,4` (`bcrypt`, `BCRYPT_COST`, `@Injectable`), `auth/domain/token-ttl.ts:3-14` (`process.env`) e DTOs de request em `auth/domain/*.dto.ts` (`parseSignUp`, `parseSignIn`, `parseResetPassword`). Direção da dependência invertida.
5. Acoplamento cross-slice e duplicação: `sign-in.dto.ts:2` -> `sign-up.dto.ts`; `hashToken` exportado de `token.service.ts` usado por `reset-password` e `session`; `EMAIL_PATTERN` divergente (`forgot-password.controller.ts:9` vs `sign-up.dto.ts:19`), `INVALID_TOKEN` message e `PASSWORD_MESSAGES` duplicados. Definir o que vai para `shared` antes de mover as slices.
