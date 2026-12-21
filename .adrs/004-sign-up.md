# ADR 004 — Sign-up com resposta neutra e reemissão de token

## Status

Aceito (2026-12-21)

## Decisões

- **Resposta neutra**: `POST /auth/sign-up` sempre responde 201 `{ message }` para email novo, pendente ou confirmado. Sem sessão e sem cookie. Evita enumeração de contas.
- **Criação atômica**: `insert ... on conflict (lower(email)) do nothing returning`; `null` significa "email já existe". O índice único (ADR 002) resolve corridas e duplo clique sem lock extra.
- **Equalização de tempo**: o bcrypt roda antes de qualquer consulta, então a latência não revela se o email existe.
- **Conta pendente**: re-sign-up reemite o token (`TokenService.invalidateOutstanding` + `issue`) e **não** altera senha nem nome, para que um terceiro não assuma uma conta ainda não confirmada.
- **Falha de email**: a conta fica criada, o erro é logado só com `userId` e nome do erro (sem token, link, senha ou email), e a API responde 201. Recuperação: novo sign-up com o mesmo email.
- **Validação**: um parser tipado (`parseSignUp`) é o schema único do payload, reutilizando `validatePassword` da spec 002; erro é 400 `{ code: "VALIDATION_ERROR", errors: [{ field, message }] }`. Sem biblioteca nova (zod adiado até haver mais DTOs).
- **UI**: política de senha espelhada em `sign-up.schema.ts` (o `apps/app` não importa de `apps/api`); a API segue como fonte da verdade e os erros do servidor são mapeados por campo (`ApiError.errors`).
- **Porta `UserRepository`** (`create`, `findByEmail`) nova em `auth/domain`; `AuthTokenRepository.invalidateOutstanding` adicionado.

## Consequências

- A spec 005 consome o token com `TokenService.consume(token, "email_confirmation")` e marca `email_confirmed_at`.
- Sem endpoint de reenvio: a reemissão depende de novo sign-up (aceito na spec).
- Duplicação da política de senha entre API e UI até existir um pacote compartilhado.
- O e2e de browser exige API em `:3000` e infra local; o script `dev` da API (`tsx`) não emite metadata de decorators, então o DI do Nest falha com ele (fora do escopo desta spec).
