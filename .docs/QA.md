# QA

Portões de qualidade para qualquer alteração de código. Rode na ordem abaixo antes de declarar uma mudança concluída.

> Status: `[implementado]` = scripts existentes no repositório.

## Ordem de verificação

1. Lint + formatação (`code:fix`)
2. Tipagem (`types:check`)
3. Testes unitários + integração (`test`)
4. Testes E2E (`test:e2e`)
5. Build (`build`)

## Comandos

### Lint + formatação `[implementado]`

```sh
npm run code:fix
```

### Tipagem `[implementado]`

```sh
npm run types:check
```

### Testes unitários + integração `[implementado]`

```sh
npm run test
```

### Testes E2E `[implementado]`

```sh
npm run test:e2e
```

### Build `[implementado]`

```sh
npm run build
```

## Infra local (requisito para db:migrate e testes integrados)

```sh
npm run infra:up      # sobe Supabase local (Supabase CLI) + LGTM (Grafana)
npm run infra:down    # derruba a infra local
npm run db:migrate    # aplica migrações no banco local (supabase migration up)
```
