# ADR 001 — API versionada em /api/v1 e idioma en-US

## Status

Aceito (2026-12-21)

## Decisões

- Prefixo global `api/v1` definido em um único ponto (`apps/api/src/app.setup.ts`), reutilizado em `main.ts` e nos testes E2E. Sem rota legada sem prefixo (404).
- Cliente chama a API por caminho relativo (`apiFetch`, base `/api/v1`); em dev o Vite faz proxy de `/api` → `:3000`. Mesma origem: sem CORS e cookie de sessão HttpOnly funciona. `VITE_API_URL` removida.
- Erros no formato `{ statusCode, code, message }` (code estável SCREAMING_SNAKE_CASE, message em en-US); falha de rede vira `ApiError` com `NETWORK_ERROR`.
- Idioma en-US em tudo, exceto `.docs/` e comentários de decisão.

## Consequências

- Produção precisa de rewrite/reverse proxy equivalente ao proxy do Vite (tratar na spec de deploy).
