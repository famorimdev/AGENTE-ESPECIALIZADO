# ADR 007 — Esqueci minha senha (resposta neutra e entrega em segundo plano)

## Status

Aceito (2026-12-21)

## Decisões

- **Resposta sempre 200 neutra** para qualquer email bem formado; email malformado devolve 400 `VALIDATION_ERROR`. Sem sessão nem cookie.
- **Anti-enumeração por tempo**: o use case só aguarda a busca da conta. Emissão do token e envio SMTP rodam em segundo plano (`whenIdle()` serve a testes e shutdown). Falhas de lookup/entrega são logadas sem token nem link e nunca alteram a resposta.
- **Só conta confirmada** recebe email (a posse do email ainda não foi provada nas demais).
- **Um link válido**: tokens `password_reset` abertos são invalidados (`used_at`) antes de emitir o novo (TTL 1h, via `TokenService`). Não é atômico: dois pedidos simultâneos podem deixar dois links válidos até o uso; risco baixo, aceito.
- **Repositório dedicado** (`PasswordResetRepository`) em vez de ampliar `UserRepository`/`AuthTokenRepository`, evitando acoplamento com a spec 004 em paralelo.
- **Validação manual** do email (sem biblioteca nova); formato de erro compatível com o da 004.
- **Email** en-US com `renderBaseEmail`, apenas o primeiro nome. Link montado com `APP_URL`.
- **E2E**: o Playwright passa a subir também a API real, a partir do build (`tsx` não emite metadata de decoradores e quebra a DI do Nest). O teste semeia usuário com `pg` (devDependency do app) e lê o Mailpit da Supabase CLI.

## Consequências

- Rate limiting dos pedidos segue adiado: o endpoint pode ser usado para spam de emails.
- A spec 008 consome o token com `TokenService.consume(token, "password_reset")`.
- `npm run dev` da API (tsx) não funciona com a DI atual; fora do escopo desta spec.
