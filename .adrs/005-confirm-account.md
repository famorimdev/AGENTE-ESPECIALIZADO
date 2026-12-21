# ADR 005 — Confirmação de conta com sessão imediata

## Status

Aceito (2026-12-21)

## Decisões

- **POST, não GET**: a confirmação é `POST /auth/confirm-account { token }` disparado pela página; scanners de email fazem `GET` no link e queimariam o token.
- **Ordem**: `TokenService.consume` (atômico, uso único mesmo concorrente) -> `UserRepository.confirmEmail` -> `SessionService.create` (revoga a sessão anterior) -> cookie. Sem transação única entre as etapas; se algo falhar após consumir o token, a pessoa refaz o sign-up, que reemite o token.
- **Idempotência**: `email_confirmed_at = coalesce(email_confirmed_at, now)`, então conta já confirmada com token válido apenas ganha a sessão.
- **Erro opaco**: token desconhecido, expirado, usado, de outro tipo, ausente ou malformado responde 400 `{ code: "INVALID_TOKEN", message: "This link is invalid or has expired." }`, sem cookie.
- **Sem email de nova sessão** na confirmação (conforme a spec).
- **UI**: o token é capturado no estado e removido da URL com `replace`; um `useRef` garante uma única chamada sob StrictMode; sucesso grava o usuário no cache da sessão e navega para `/app`; erro de rede oferece "Try again" com o mesmo token (nada foi consumido), erro de token oferece links para sign-in e sign-up. Estado anunciado por `role="status"`/`role="alert"`.
- **Porta**: `UserRepository.confirmEmail(userId, now)` adicionada.

## Consequências

- Quem perde o link expirado precisa refazer o sign-up (sem reenvio dedicado).
- Qualquer nova implementação de `UserRepository` (fakes de teste) precisa de `confirmEmail`.
