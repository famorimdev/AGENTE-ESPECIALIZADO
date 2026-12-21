# Design System

> Status: a base em **shadcn/ui** é `[planejada]`; os componentes ainda não foram migrados. A fundação já entrega os tokens de cor da paleta (TailwindCSS v4) em `apps/app/src/index.css`.

## Base

- O design system é construído sobre a biblioteca **shadcn/ui** `[planejado]`.
- Os componentes vivem em `packages/ui` (`@repo/ui`) `[implementado]`.
- Gerar um novo componente `[planejado]`: o gerador (`generate:component`) será configurado junto à migração para shadcn/ui.

## Tokens

- Cores seguem a paleta de `DESIGN.md`.
- Todo componente deve ser **acessível** e **responsivo** (ver `DEVELOPMENT.md`).

## Convenções

- Preferir compor componentes shadcn a criar componentes customizados do zero.
- Manter unicamente o tema claro (ver `DESIGN.md`).
