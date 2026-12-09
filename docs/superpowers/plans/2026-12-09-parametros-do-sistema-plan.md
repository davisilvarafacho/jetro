# Parâmetros do sistema Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tabela `Parameter` (código, descrição, valor) populada pelo `pnpm seed`, tela `/configuracoes` para editar o valor, e os limites de carga de serviço (`LOAD_GOAL`, `LOAD_DANGER`) lidos dela em vez de constantes.

**Architecture:** Catálogo e leitura em `src/lib/parameters.ts` (servidor, usa Prisma). `src/lib/service-load.ts` continua puro (roda no navegador): `loadLevel` e `loadRanges` passam a receber `LoadLimits`. Páginas do servidor leem `getLoadLimits()` e repassam; o aviso de sobrecarga recebe os limites junto com a carga em `loadServiceLoad`.

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, Mantine 9, Prisma 7 + SQLite, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-09-parametros-do-sistema-design.md`

## Global Constraints

- Códigos: `LOAD_GOAL` (padrão `'2'`) e `LOAD_DANGER` (padrão `'4'`). Nada de parâmetros técnicos (página, sessão, drawer).
- Descrições: `LOAD_GOAL` = `Meta de carga de serviço: até quantos ministérios e células uma pessoa pode liderar ou servir sem aviso.`; `LOAD_DANGER` = `Limite de perigo da carga de serviço: a partir de quantos ministérios e células liderados ou servidos a sobrecarga é considerada perigosa.`
- `value` é `String` no banco; código `@unique`. A tela só edita o valor; não cria nem exclui parâmetros.
- O seed nunca sobrescreve `value` de uma linha existente.
- Interface em português; modelo e código em inglês (`Parameter`, `code`, `description`, `value`).
- Dependências só via pnpm. Este plano não precisa de dependência nova.
- **Não commitar.** A árvore tem trabalho não commitado de outras sessões nos mesmos arquivos (`schema.prisma`, `seed.ts`, `lookups.ts`). Commits só quando o usuário pedir.
- O projeto não tem framework de testes. "Teste" = `pnpm exec tsc --noEmit`, `pnpm lint`, scripts de verificação no scratchpad (`pnpm exec tsx --env-file=.env <caminho absoluto>`, rodados da raiz do repo) e conferência no navegador. Scripts restauram o que alteram no banco.

## Review Focus

- Valor digitado `'3.5'`, `'-1'`, `''`, `'abc'`, `'1e2'` → erro "Informe um número inteiro maior ou igual a 0", nada gravado; `' 3 '` é aceito como `'3'` (teste na Task 1).
- `LOAD_DANGER` igual ou menor que a meta atual, ou `LOAD_GOAL` igual ou maior que o perigo atual → erro no campo citando o outro valor (teste na Task 1).
- Banco com valor inválido, linha ausente ou par incoerente (perigo ≤ meta, editado à mão) → telas usam 2 e 4, sem erro (teste na Task 1).
- `danger = goal + 1` (ex.: 2 e 3) → não existe faixa "aviso"; o aviso de sobrecarga não mostra degrau vazio nem "3–2" (teste na Task 2).
- `goal = 0` → faixa "Meta" aparece como `0`, não `0–0` (teste na Task 2).

---

### Task 1: Tabela, catálogo, leitura, validação e seed

**Files:**
- Modify: `prisma/schema.prisma` (novo `model Parameter`)
- Create: `prisma/migrations/<timestamp>_parametros_do_sistema/` (gerada)
- Create: `src/lib/parameters.ts`
- Modify: `src/lib/service-load.ts` (só adicionar `export type LoadLimits = { goal: number; danger: number }`; o resto muda na Task 2)
- Modify: `scripts/seed.ts`

**Interfaces:**
- Produces (em `src/lib/parameters.ts`):
  - `PARAMETER = { LoadGoal: 'LOAD_GOAL', LoadDanger: 'LOAD_DANGER' } as const`; `type ParameterCode = 'LOAD_GOAL' | 'LOAD_DANGER'`
  - `PARAMETERS: readonly { code: ParameterCode; description: string; defaultValue: string }[]` (ordem: LOAD_GOAL, LOAD_DANGER)
  - `isParameterCode(value: unknown): value is ParameterCode`
  - `type ParameterRow = { code: string; description: string; value: string }`
  - `listParameters(): Promise<ParameterRow[]>` — linhas do banco, ordenadas por `code`
  - `getLoadLimits(): Promise<LoadLimits>`
  - `parseParameterValue(code: ParameterCode, raw: string, current: LoadLimits): { value: string } | { error: string }` — pura, sem banco
- Produces (em `src/lib/service-load.ts`): `type LoadLimits = { goal: number; danger: number }`

- [ ] **Step 1: Escrever** `<scratchpad>/check-parameters.ts`, que faz assert de:
  - `parseParameterValue` com `current = { goal: 2, danger: 4 }`:
    - `('LOAD_GOAL', ' 3 ')` → `{ value: '3' }`; `('LOAD_GOAL', '0')` → `{ value: '0' }`
    - `'3.5'`, `'-1'`, `''`, `'abc'`, `'1e2'` → `{ error: 'Informe um número inteiro maior ou igual a 0' }`
    - `('LOAD_DANGER', '2')` → `{ error: 'O limite de perigo precisa ser maior que a meta (2)' }`
    - `('LOAD_GOAL', '4')` → `{ error: 'A meta precisa ser menor que o limite de perigo (4)' }`
    - `('LOAD_DANGER', '3')` → `{ value: '3' }`
  - `isParameterCode('LOAD_GOAL') === true`; `false` para `'PAGE_SIZE'`, `''`, `null`
  - Banco (salvar os valores atuais antes e restaurar no `finally`):
    - com as linhas `'2'`/`'4'`: `getLoadLimits()` → `{ goal: 2, danger: 4 }`
    - `LOAD_GOAL = 'abc'` → `{ goal: 2, danger: 4 }`
    - `LOAD_GOAL = '5'`, `LOAD_DANGER = '4'` (incoerente) → `{ goal: 2, danger: 4 }`
    - `LOAD_GOAL = '1'`, `LOAD_DANGER = '6'` → `{ goal: 1, danger: 6 }`
    - linha `LOAD_DANGER` apagada → `danger: 4` (recriar no `finally`)
- [ ] **Step 2: Rodar e ver falhar** (módulo não existe).
- [ ] **Step 3: Implementar.**
  - Schema: `model Parameter { id Int @id @default(autoincrement()); code String @unique; description String; value String; createdAt DateTime @default(now()); updatedAt DateTime @updatedAt }`, com comentário dizendo que o catálogo fica em `src/lib/parameters.ts`. Rodar `pnpm db:migrate --name parametros_do_sistema` e `pnpm exec prisma generate`.
  - `parameters.ts`: valor aceito = `trim()` casando `/^\d+$/`. `getLoadLimits` lê as duas linhas numa consulta; valor ausente ou inválido usa o `defaultValue`; se o resultado tiver `danger <= goal`, devolve os dois padrões.
  - Seed: `seedParameters()`, primeira chamada em `main`: `upsert` por `code` com `create: { code, description, value: defaultValue }` e `update: { description }`. Log `Parâmetros: N conferidos`.
- [ ] **Step 4: Rodar `pnpm seed`, depois o script.** Deve passar.
- [ ] **Step 5: Idempotência.** `UPDATE Parameter SET value='3' WHERE code='LOAD_GOAL'` (via script ou `sqlite3 dev.db`), rodar `pnpm seed` de novo, conferir que continua `'3'` e que há exatamente 2 linhas; restaurar `'2'`.
- [ ] **Step 6:** `pnpm exec tsc --noEmit` e `pnpm lint` limpos.

---

### Task 2: Limites lidos do banco em todas as telas de carga

**Files:**
- Modify: `src/lib/service-load.ts`
- Modify: `src/app/(app)/lookups.ts` (`loadServiceLoad`)
- Modify: `src/components/service-load-warning.tsx`
- Modify: `src/app/(app)/membros/[id]/page.tsx` (~linhas 18, 174, 235)
- Modify: `src/app/(app)/ministerios/[id]/page.tsx` (~linhas 15, 68-69, 126, 189)
- Modify: `src/app/(app)/ministerios/[id]/people-views.tsx` (~linhas 10, 97-105, 139-142, 194, 218)

**Interfaces:**
- Consumes: `LoadLimits`, `getLoadLimits()` (Task 1)
- Produces:
  - `loadLevel(count: number, limits: LoadLimits): LoadLevel` — `count >= danger` → `'perigo'`; `count > goal` → `'aviso'`; senão `'meta'`
  - `loadRanges(limits: LoadLimits): Record<LoadLevel, string | null>`
  - `LOAD_GOAL` e `LOAD_DANGER` deixam de existir em `service-load.ts`
  - `loadServiceLoad(...)` passa a devolver `Promise<{ items: ServiceLoadItem[]; limits: LoadLimits }>`
  - `PeopleViews` ganha a prop `limits: LoadLimits`

- [ ] **Step 1: Escrever** `<scratchpad>/check-load.ts`, que faz assert de:
  - com `{ goal: 2, danger: 4 }`: `loadLevel(2)` → `'meta'`, `loadLevel(3)` → `'aviso'`, `loadLevel(4)` → `'perigo'`; `loadRanges` → `{ meta: '0–2', aviso: '3', perigo: '4+' }`
  - com `{ goal: 2, danger: 6 }`: `loadRanges` → `{ meta: '0–2', aviso: '3–5', perigo: '6+' }`
  - com `{ goal: 2, danger: 3 }`: `loadLevel(3)` → `'perigo'`; `loadRanges` → `{ meta: '0–2', aviso: null, perigo: '3+' }`
  - com `{ goal: 0, danger: 2 }`: `loadRanges` → `{ meta: '0', aviso: '1', perigo: '2+' }`; `loadLevel(0)` → `'meta'`
- [ ] **Step 2: Rodar e ver falhar** (`loadRanges` não existe).
- [ ] **Step 3: Implementar.**
  - `service-load.ts`: atualizar o comentário do topo (os limites vêm dos parâmetros).
  - `loadServiceLoad`: `Promise.all([getServiceLoad(...), getLoadLimits()])`.
  - `service-load-warning.tsx`: guardar `limits` no estado `Warning`; `LEVELS` vira só chave + rótulo, com a faixa vinda de `loadRanges(limits)`; degrau com faixa `null` não é renderizado; "A meta é até {limits.goal}".
  - As duas páginas chamam `getLoadLimits()` (junto com as consultas que já fazem, via `Promise.all` quando der) e passam `limits` para `loadLevel`, para os textos "meta é até …" e para `PeopleViews`.
- [ ] **Step 4: Rodar o script, `pnpm exec tsc --noEmit` e `pnpm lint`.** Tudo limpo; `grep -rn "LOAD_GOAL\|LOAD_DANGER" src` só encontra `src/lib/parameters.ts`.
- [ ] **Step 5: Conferir no navegador** (`pnpm dev`): pôr `LOAD_GOAL = '1'` e `LOAD_DANGER = '3'` no banco; o painel de um ministério mostra "mais de 1 grupos" e a lista de pessoas "A meta é até 1"; no drawer de um ministério, escolher como líder alguém que já lidera/serve em 1 grupo abre o aviso com faixas `0–1`, `2`, `3+`. Restaurar `'2'`/`'4'`.

---

### Task 3: Tela /configuracoes

**Files:**
- Create: `src/app/(app)/configuracoes/page.tsx`
- Create: `src/app/(app)/configuracoes/actions.ts`
- Create: `src/app/(app)/configuracoes/parameters-view.tsx` + `parameters.module.css`
- Create: `src/app/(app)/configuracoes/parameter-drawer.tsx` + `parameter-drawer.module.css`
- Modify: `src/components/app-shell.tsx` (item de menu)
- Modify: `FUNCIONALIDADES.md` (seção curta sobre Configurações/parâmetros)

**Interfaces:**
- Consumes: `listParameters`, `ParameterRow`, `isParameterCode`, `parseParameterValue`, `getLoadLimits` (Task 1)
- Produces:
  - `type ParameterFormState = { ok?: boolean; errors?: { value?: string } }`
  - `saveParameter(prev: ParameterFormState, formData: FormData): Promise<ParameterFormState>` — campos `code` e `value`

- [ ] **Step 1: Implementar `saveParameter`** no molde de `cursos/actions.ts`: `requireUser()`; código fora do catálogo → `{ errors: { value: 'Parâmetro desconhecido' } }` sem gravar; `parseParameterValue(code, value, await getLoadLimits())`; erro → `{ errors: { value } }`; senão `prisma.parameter.update({ where: { code }, data: { value } })` e `revalidatePath('/configuracoes')`.
- [ ] **Step 2: Implementar a tela.**
  - `page.tsx` (servidor) → `<ParametersView rows={await listParameters()} />`.
  - `parameters-view.tsx`: título "Configurações", tabela com colunas Código, Descrição e Valor, no visual de `cursos/courses-view.tsx` (sem busca, paginação, botão "novo" nem exclusão); clicar na linha abre o drawer; lista vazia mostra "Nenhum parâmetro cadastrado".
  - `parameter-drawer.tsx`: no molde de `cursos/course-drawer.tsx` (`useResizableDrawer`, `useActionState`, campo controlado, erro some ao editar). Código e descrição em texto só leitura; `TextInput` "Valor" com `inputMode="numeric"`; `code` em campo oculto; sucesso → notificação "Parâmetro salvo" e fecha.
  - Menu: `{ href: '/configuracoes', label: 'Configurações', icon: <IconSettings size={21} stroke={1.75} /> }`, por último na lista.
- [ ] **Step 3: `pnpm exec tsc --noEmit` e `pnpm lint`** limpos.
- [ ] **Step 4: Conferir no navegador** (`pnpm dev`):
  - `/configuracoes` lista as 2 linhas; o item do menu fica ativo.
  - Editar `LOAD_DANGER` para `2` → erro "O limite de perigo precisa ser maior que a meta (2)" no campo; o banco continua `'4'`.
  - Editar para `abc` → erro de inteiro.
  - Editar para `5` → notificação, a tabela mostra 5, o banco tem `'5'`, e o aviso de sobrecarga mostra `0–2`, `3–4`, `5+`.
  - Enviar o formulário com `code` adulterado para `PAGE_SIZE` (via script chamando `saveParameter`, ou alterando o campo oculto no DevTools) → "Parâmetro desconhecido", nada criado.
  - Restaurar `LOAD_DANGER = '4'`.
