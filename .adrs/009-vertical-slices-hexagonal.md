# ADR 009 — Vertical slices em camadas (hexagonal) no módulo auth

## Status

Aceito (2026-12-21)

## Decisões

- **Uma pasta por slice** (`sign-up`, `confirm-account`, `sign-in`, `forgot-password`, `reset-password`, `session`, `sign-out`), cada uma com `application/ domain/ infrastructure/ interface/`. Camada sem conteúdo leva `.gitkeep` ("vazia por design"). O `auth.module.ts` único é o composition root (sem módulo Nest por slice).
- **1 endpoint = 1 request handler (`handle()`) = 1 use-case (`execute()`)**. Exceção documentada: `GET /auth/session` não tem use-case, pois o `AuthGuard` já validou a sessão via `ValidateSessionUseCase`; o handler só projeta o usuário.
- **Dependências**: `interface → application → domain`; `infrastructure → domain`. Nenhuma slice importa outra; o que é comum fica em `auth/shared` (usuário, token, sessão, política de senha, cookie, `@Public`) e `modules/shared` (cross-módulo: validação, URL do app, tarefas em background).
- **Ports como `abstract class`** (token de DI em runtime; nunca `interface`/`import type` para algo injetado): `PasswordHasher`, `TokenGenerator`, `TokenHasher`, `TokenTtlResolver`, `AppUrlProvider`, `BackgroundTasks`, além dos repositórios. Adapters: bcrypt, `node:crypto`, SHA-256, env, em memória. Nenhum `bcrypt`, `node:crypto`, `process.env` ou `pg` em `application`/`domain`.
- **`TokenService`/`SessionService` viram serviços de domínio** (`AuthTokenManager`, `SessionManager`) reutilizados por vários fluxos, em vez de use-cases (evita use-case chamando use-case e quebra do 1:1). Só `ValidateSessionUseCase` e `SignOutUseCase` são novos.
- **Parsers de request** (os "DTOs", escritos à mão) vão para `<slice>/interface/`; os tipos de input (`SignUpInput` etc.) passam a ser definidos no use-case.
- **`ForgotPasswordUseCase.whenIdle`** saiu do use-case: o trabalho em background passa pelo port `BackgroundTasks` (`InMemoryBackgroundTasks`).
- **Zero mudança de comportamento**: rotas, status, códigos e mensagens idênticos; asserções dos e2e inalteradas (só imports e `app.get`). Preservados de propósito: os dois padrões de email (o do forgot-password é mais frouxo), o texto "24 hours" do email de confirmação e os helpers duplicados de URL de forgot-password.
- `MailService` e o módulo `mail` ficaram como estavam; `exports` do `AuthModule` removidos (ninguém fora do módulo os consumia).

## Consequências

- Novos fluxos seguem o mesmo molde de slice; mover um símbolo exige atualizar o `auth.module.ts` e, nos e2e, os imports por caminho.
- Os specs que usam `{} as never` no construtor escondem mudanças de ordem de parâmetros; revisar ao alterar construtores.
- Unificar os padrões de email ou derivar o "24 hours" do TTL efetivo seria mudança de comportamento e fica para spec própria.
