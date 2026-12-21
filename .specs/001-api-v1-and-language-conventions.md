---
title: API versionada (/api/v1) e convenção de idioma en-US
status: draft
created: 2026-12-21
---

# API versionada (/api/v1) e convenção de idioma en-US

> Prefixa todos os endpoints da API com `/api/v1` e formaliza que páginas, endpoints, mensagens, emails e código são escritos em en-US. É a base de rotas sobre a qual todo o fluxo de autenticação será construído.

## Contexto

Hoje a API expõe apenas `GET /` (hello world) e o cliente fala com ela via `VITE_API_URL`. O fluxo de autenticação (specs 002–008) cria dezenas de endpoints e páginas; antes disso é preciso fixar o prefixo de versão e a regra de idioma, para que nada nasça fora do padrão. `.docs/DEVELOPMENT.md` já tem uma seção "Idioma" resumida; esta spec a torna completa e aplicável.

## Objetivo

- Todo endpoint da API responde sob `/api/v1/*`.
- O cliente chama a API por caminho relativo `/api/v1/*` (mesma origem em dev via proxy do Vite), o que evita CORS e permite cookie de sessão.
- A convenção en-US está documentada de forma explícita e verificável.

## Escopo

- **Dentro:** prefixo global `/api/v1` no Nest; mover o hello world para dentro do prefixo; proxy `/api` no Vite apontando para a API; helper de cliente HTTP (`apiFetch`) com base `/api/v1`; documentação da convenção de idioma e de versionamento.
- **Fora:** qualquer endpoint de auth; i18n/tradução de UI (a plataforma é só en-US por ora); versionamento por header.
- **Adiado:** estratégia de `v2` e depreciação de versões.

## Necessidade de negócio

Evita retrabalho e quebra de contrato: um prefixo de versão desde o primeiro endpoint permite evoluir a API sem quebrar clientes, e a regra de idioma única evita mistura de PT/EN no código e na UI.

## Critérios de aceite

- [ ] `GET /api/v1` responde o hello world atual com status 200.
- [ ] `GET /` (sem prefixo) responde 404.
- [ ] O prefixo é configurado em um único ponto (`main.ts` via `setGlobalPrefix('api/v1')` ou equivalente) e usado também nos testes E2E (Supertest).
- [ ] O app em `:5173` consegue chamar `/api/v1` via proxy do Vite, sem CORS, e o `App` continua renderizando.
- [ ] `.docs/DEVELOPMENT.md` descreve: idioma en-US (rotas, endpoints, UI, emails, identificadores de código, tabelas/colunas), prefixo `/api/v1/*` e exceções aceitas (comentários de decisão e `.docs/` em pt-BR).
- [ ] `.docs/ARCHITECTURE.md` e `README.md` refletem o prefixo e as rotas `/auth/*` (público) e `/app/*` (privado) como convenção de rotas do cliente.
- [ ] `npm run code:fix`, `types:check`, `test`, `test:e2e` e `build` passam.

## O que fazer

- Configurar o prefixo global na API e ajustar controller, testes unitários e E2E.
- Configurar `server.proxy` do Vite para `/api` → `http://localhost:3000` e criar `apiFetch` com `credentials: 'same-origin'`, JSON por padrão e tipo de erro padronizado.
- Documentar a convenção de erro da API: `{ "statusCode": number, "code": "SCREAMING_SNAKE_CASE", "message": "English message" }`.
- Atualizar `.env.example` se algo mudar (`VITE_API_URL` deixa de ser usado pelo cliente).

## O que não fazer

- Não criar endpoints de auth aqui.
- Não adicionar biblioteca de i18n.
- Não manter rota sem prefixo "por compatibilidade".

## Decisões

| Decisão            | Opção escolhida                                        | Racional                                                |
| ------------------ | ------------------------------------------------------ | ------------------------------------------------------- |
| Versionamento      | Prefixo de URL `/api/v1`                               | Simples, explícito e pedido no requisito                |
| Chamada do cliente | Caminho relativo + proxy do Vite                       | Mesma origem: sem CORS e cookie HttpOnly funciona       |
| Formato de erro    | `{ statusCode, code, message }`                        | Código estável para o cliente tratar, mensagem em en-US |
| Idioma             | en-US em tudo exceto `.docs/` e comentários de decisão | Já definido em `DEVELOPMENT.md`                         |

## Dependências

- `000-foundation.md` (API Nest, cliente Vite, Supertest/Playwright).

## Riscos e trade-offs

- Proxy do Vite só existe em dev; em produção será necessário um rewrite/reverse proxy equivalente (deploy da API na Vercel é `[planejado]`). Registrado como ponto em aberto para a spec de deploy.

## Edge cases e modos de falha

- API fora do ar: `apiFetch` lança erro tipado de rede, sem quebrar a renderização do app.
- Resposta não-JSON/vazia (204): `apiFetch` trata sem lançar.

## Resultado (definição de pronto)

Todos os critérios de aceite marcados, QA verde e a convenção publicada em `.docs/`.

## Arquivos e diretórios envolvidos

- `apps/api/src/main.ts`, `apps/api/src/app.controller.ts`, `apps/api/src/app.controller.spec.ts`, testes E2E da API
- `apps/app/vite.config.ts`, `apps/app/src/lib/api.ts` (novo)
- `.docs/DEVELOPMENT.md`, `.docs/ARCHITECTURE.md`, `README.md`, `.env.example`
