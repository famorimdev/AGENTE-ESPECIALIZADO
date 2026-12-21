# Plano de orquestração — specs 002–008

## Range resolvido

| Spec | Arquivo                               | Status                         |
| ---- | ------------------------------------- | ------------------------------ |
| 002  | `002-auth-foundation.md`              | pendente (sem ADR, sem commit) |
| 003  | `003-session-and-route-protection.md` | pendente                       |
| 004  | `004-sign-up.md`                      | pendente                       |
| 005  | `005-confirm-account.md`              | pendente                       |
| 006  | `006-sign-in.md`                      | pendente                       |
| 007  | `007-forgot-password.md`              | pendente                       |
| 008  | `008-reset-password.md`               | pendente                       |

Todas as 7 existem; nenhuma está implementada. `001` está fora do range e já implementada (ADR 001 + commits), logo a dependência de 002/003 nela está satisfeita.

## Grafo de dependências

- 002 → (001, satisfeita)
- 003 → 002
- 004 → 002, 003
- 007 → 002, 003
- 005 → 003, 004
- 008 → 002, 003, 007
- 006 → 003, 005

## Ondas

| Onda | Specs    | Paralelismo   |
| ---- | -------- | ------------- |
| 1    | 002      | 1 subagent    |
| 2    | 003      | 1 subagent    |
| 3    | 004, 007 | 2 em paralelo |
| 4    | 005, 008 | 2 em paralelo |
| 5    | 006      | 1 subagent    |

Cadeia crítica: 002 → 003 → 004 → 005 → 006. Sem ciclos.

## Subagents

Um por spec pendente (7), em background, spawnados na mesma mensagem dentro de cada onda e assim que as dependências concluem.

## Riscos

- **Colisão de arquivos na mesma onda.** As ondas 3 e 4 tocam `apps/api/src/modules/auth/**` (module, controller, templates de email). Mitigação: cada subagent faz `git add` apenas de caminhos explícitos e roda `git pull --rebase` antes do commit. Colisão real em `auth.module.ts` / controller: o segundo a commitar relê o arquivo do disco antes de editar e faz edição cirúrgica, sem sobrescrever. O working tree é compartilhado, então as edições dos dois coexistem. O risco é um QA gate falhar por código meio-pronto da spec irmã. Se isso acontecer, o subagent reexecuta o gate depois de alguns instantes. Não serializo por padrão.
- **Árvore suja.** Há mudanças não commitadas que não pertencem a nenhuma spec (`.specs/*` renomeados/novos, `.adrs/000`, `.plans/000`, `.claude/`). Os subagents NÃO podem commitá-las.
- **Migrações.** Os specs usam migrations SQL do Supabase (`supabase/migrations/`), não Drizzle. Só a 002 cria migração, então não há concorrência. O passo de `db:migrate` por leva do orquestrador não se aplica.
- **Dependências npm concorrentes** (`package.json` / lockfile): 003 e 004+ podem instalar libs na mesma onda. Mitigação: `bun add` com o lockfile relido, sem editar o lockfile à mão.
- **Falha de subagent.** Conforme a regra do projeto, as demais specs continuam. Dependentes diretos da spec que falhou ficam bloqueados e são reportados.
- **Caminho da skill.** A skill está em `.claude/skills/implement-me/SKILL.md` (o prompt-modelo cita `.agents/skills/`, que não existe). Os subagents recebem o caminho correto.
- **Trailer de co-author.** A skill pede `Co-authored-by: OpenCode Agent <agent@opencode.ai>`. Eu sigo a skill (instrução do projeto) e não o trailer padrão do Claude Code.

## Estratégia de commit

Um commit Conventional por spec, feito pelo próprio subagent, com `git add <caminhos explícitos>` (nunca `-A`), validado por `printf '%s\n' "$msg" | bunx commitlint`. Desvio consciente do `git add -A` do `/commit-and-push`: isso evita commitar o trabalho de specs paralelas. Eu não faço push.

## Critérios de aceite do range

- 7 specs concluídas, cada uma com ADR e plano.
- QA gates de `QA.md` passando por spec.
- Um commit Conventional por spec com o trailer de co-author, contendo só arquivos da spec.
- Relatório final consolidado, com falhas explícitas se houver.
