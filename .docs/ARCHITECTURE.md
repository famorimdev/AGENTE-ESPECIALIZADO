# Arquitetura

> Status: `[implementado]` = já existe no repositório · `[planejado]` = parte da stack-alvo, ainda pendente.

## Monorepo

- Turborepo + npm workspaces `[implementado]`: `apps/api`, `apps/app`, `packages/ui` (`@repo/ui`), `packages/typescript-config` (`@repo/typescript-config`).
- Portas locais: API `:3000`, app `:5173`, Grafana `:3001`.

## Tooling

- OXLint `[implementado]`: lint de código (`.oxlintrc.json`)
- OXFmt `[implementado]`: formatação de código (`.oxfmtrc.json`)
- Lefthook `[implementado]`: scripts em hooks do git (`lefthook.yml`; instalação via `npm run prepare`)
- Lint-staged `[implementado]`: formata/lint dos arquivos staged

## Front-End (`apps/app`)

- React.js + Vite `[implementado]`: criação de UIs
- TypeScript `[implementado]`: tipagem
- TailwindCSS v4 `[implementado]`: estilização/CSS (tokens da paleta em `src/index.css`)
- Shadcn `[planejado]`: design system
- Date-FNS `[implementado]`: manipulação de datas (instalado)
- TanStack Query `[implementado]`: queries e mutations (provider configurado)
- TanStack Table `[implementado]`: tabelas (instalado)
- TanStack Charts `[implementado]`: gráficos (instalado, `@tanstack/charts`)
- Vitest `[implementado]`: testes unitários e de integração
- Playwright `[implementado]`: testes E2E

## Rotas e API

- Rotas do cliente `[planejado]`: `/auth/*` (público) e `/app/*` (privado).
- API: prefixo `/api/v1/*`. O cliente chama por caminho relativo via `apiFetch` (`apps/app/src/lib/api.ts`); em dev o Vite faz proxy de `/api` para `:3000` (mesma origem, sem CORS). Em produção será necessário rewrite/reverse proxy equivalente (spec de deploy).
- Formato de erro: `{ "statusCode": number, "code": "SCREAMING_SNAKE_CASE", "message": "English message" }`.

## Back-End (`apps/api`)

- Nest.js `[implementado]`: criação da API; todos os endpoints sob o prefixo `/api/v1/*` (hello world em `GET /api/v1`), configurado em um único ponto (`apps/api/src/app.setup.ts`)
- TypeScript 7 (Go) `[implementado]`: tipagem
- Supabase `[implementado]` (infra local): autenticação + banco de dados + storage
- Bcrypt `[implementado]`: hash de senhas (instalado)
- Vitest `[implementado]`: testes unitários e de integração
- Supertest `[implementado]`: testes E2E

## Infra

- Supabase CLI `[implementado]`: stack local (`npx supabase start`) e migrações em `supabase/migrations/`
- Docker Compose + LGTM (Loki, Grafana, Tempo, Mimir) `[implementado]`: observabilidade local (`docker-compose.yml`)
- Vercel `[planejado]`: deploy da API
- Supabase cloud `[planejado]`: Postgres, Auth e Storage em produção

## Banco de dados

- PostgreSQL (Supabase) `[implementado]` — migrações versionadas via Supabase CLI, sem ORM.
